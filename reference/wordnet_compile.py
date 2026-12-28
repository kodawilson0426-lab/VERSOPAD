#!/usr/bin/env python3
"""VersoPad WordNet thesaurus compiler (stream S1, phase 2).

Original, dependency-free Python. Downloads the Princeton WordNet 3.1
database files (dict-only tarball) from Princeton's canonical WordNet
code server, verifies the archive SHA-256 pin and the license header
embedded in the data files themselves, and compiles synonym / antonym /
related-word relations into the Word Lab lexicon interchange format
defined in src/wordlab/lexicon.ts (phase 1):

    public/wordnet.tsv
    UTF-8 lines:  word<TAB>pos<TAB>syn,syn<TAB>ant,ant<TAB>rel,rel
    pos in {noun, verb, adjective, adverb}; phrases use spaces;
    '#' comment lines carry the full Princeton copyright notice +
    disclaimer, as the license requires the notice on ALL copies
    including modifications. The same notice is written verbatim to
    public/wordnet-LICENSE.txt.

License (verified 2026-12-28 from the source itself — the header of
dict/data.noun inside the downloaded archive, and Princeton's license
page): WordNet 3.1, Copyright 2011 by Princeton University. Permission
to use, copy, modify and distribute the software and database and its
documentation for any purpose and without fee or royalty is granted,
provided the copyright notice and statements, including the
disclaimer, appear on ALL copies including modifications. The name of
Princeton University or Princeton may not be used in advertising or
publicity pertaining to distribution. This script refuses to compile
if the embedded header does not contain that grant, so an upstream
license change fails loudly instead of shipping data under unknown
terms. Full evidence: docs/lanes/S1-wordlab.md.

Relation extraction (original logic over the WordNet database format,
wndb(5WN)):
  synonyms  other lemmas of every synset the word belongs to
  antonyms  '!' pointers (lexical; source/target word numbers honored,
            00 = all lemmas of the synset), symmetrized
  related   '&' similar-to, '^' also-see, '+' derivationally related,
            '\\' pertainym, '=' attribute, '@' hypernym (broader term);
            '&'/'^' also symmetrized so a head adjective lists its
            satellites. Hyponyms/meronyms/domains are excluded: they
            flood common words with hundreds of narrow terms and are
            not thesaurus relations.
Entries with no relations at all are omitted (they can answer no
thesaurus query). Lists are deduplicated and sorted alphabetically;
entries sorted by (word, pos). Deterministic output.

Raw downloads are cached outside the repository (default:
$TMPDIR/versopad-wordnet-cache) so the 16 MB archive never enters git;
only the compiled TSV + license notice are committed.

CLI:
  python3 reference/wordnet_compile.py            # download (or reuse
                                                  # cache) + compile +
                                                  # validate, print stats
  python3 reference/wordnet_compile.py --offline  # cache only, no network
  python3 reference/wordnet_compile.py --archive PATH
                                                  # compile a local archive
                                                  # (sha pin still checked)
  python3 reference/wordnet_compile.py --check    # validate existing TSV
Options: --cache-dir DIR, --output PATH, --license-output PATH.
"""

import argparse
import hashlib
import os
import re
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

# Princeton WordNet 3.1 dict-only database archive, canonical server.
# Pinned by SHA-256 (computed 2026-12-28) for reproducibility.
WORDNET_VERSION = "3.1"
ARCHIVE_URL = "https://wordnetcode.princeton.edu/wn3.1.dict.tar.gz"
ARCHIVE_SHA256 = "3f7d8be8ef6ecc7167d39b10d66954ec734280b5bdcd57f7d9eafe429d11c22a"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = PROJECT_ROOT / "public" / "wordnet.tsv"
DEFAULT_LICENSE_OUTPUT = PROJECT_ROOT / "public" / "wordnet-LICENSE.txt"

DATA_FILES = {  # archive member -> output part of speech
    "dict/data.noun": "noun",
    "dict/data.verb": "verb",
    "dict/data.adj": "adjective",
    "dict/data.adv": "adverb",
}
POINTER_POS = {"n": "noun", "v": "verb", "a": "adjective", "r": "adverb"}
RELATED_POINTERS = {"&", "^", "+", "\\", "=", "@"}
SYMMETRIC_RELATED = {"&", "^"}

# The grant that must appear (whitespace-normalized) in the license
# header embedded in every data file, else compilation refuses.
REQUIRED_LICENSE_PHRASES = [
    "Permission to use, copy, modify and distribute this software and "
    "database and its documentation for any purpose and without fee or "
    "royalty is hereby granted",
    "WordNet 3.1 Copyright 2011 by Princeton University. All rights reserved.",
    "The name of Princeton University or Princeton may not be used in "
    "advertising or publicity",
]


def fetch_archive(cache_dir: Path, offline: bool) -> Path:
    cache_dir.mkdir(parents=True, exist_ok=True)
    cached = cache_dir / "wn3.1.dict.tar.gz"
    if cached.exists():
        return cached
    if offline:
        sys.exit(f"--offline but no cached archive at {cached}")
    print(f"downloading {ARCHIVE_URL}")
    tmp = cached.with_suffix(".part")
    with urllib.request.urlopen(ARCHIVE_URL, timeout=120) as resp, \
            open(tmp, "wb") as fh:
        while chunk := resp.read(1 << 20):
            fh.write(chunk)
    tmp.rename(cached)
    return cached


def verify_sha256(path: Path) -> str:
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != ARCHIVE_SHA256:
        sys.exit(
            f"archive SHA-256 mismatch: got {digest}, "
            f"pinned {ARCHIVE_SHA256}; refusing to compile unverified data"
        )
    return digest


def clean_lemma(raw: str) -> str:
    """WordNet lemma -> display word: underscores to spaces, strip the
    adjective syntactic markers (a)/(p)/(ip), lowercase."""
    word = re.sub(r"\((?:a|p|ip)\)$", "", raw)
    return word.replace("_", " ").strip().lower()


def parse_data_file(text: str, pos: str):
    """Return (license_header, synsets) for one data.* file.

    synsets: list of dicts {offset, pos, lemmas, pointers} where each
    pointer is (symbol, target_offset, target_pos, source_word_no,
    target_word_no) with word numbers 1-based, 0 = whole synset.
    """
    header_lines = []
    synsets = []
    for line in text.splitlines():
        if line.startswith("  "):
            # License header lines are numbered ("  1 This software...")
            # in the data files; the numbers are file line numbering,
            # not part of the license text.
            header_lines.append(re.sub(r"^\d+\s*", "", line.strip()))
            continue
        if not line.strip():
            continue
        body = line.split(" | ", 1)[0]
        fields = body.split()
        offset = fields[0]
        # fields[1] lex_filenum, fields[2] ss_type (n/v/a/s/r)
        word_count = int(fields[3], 16)
        lemmas = []
        i = 4
        for _ in range(word_count):
            lemmas.append(clean_lemma(fields[i]))
            i += 2  # lemma, lex_id
        pointer_count = int(fields[i])
        i += 1
        pointers = []
        for _ in range(pointer_count):
            symbol, target_offset, target_pos_char, src_tgt = fields[i:i + 4]
            i += 4
            pointers.append((
                symbol,
                target_offset,
                POINTER_POS.get(target_pos_char, pos),
                int(src_tgt[:2], 16),
                int(src_tgt[2:], 16),
            ))
        synsets.append({
            "offset": offset, "pos": pos,
            "lemmas": [w for w in lemmas if w and "," not in w and "\t" not in w],
            "pointers": pointers,
        })
    return " ".join(header_lines), synsets


def verify_license(header: str, member: str) -> None:
    normalized = re.sub(r"\s+", " ", header)
    for phrase in REQUIRED_LICENSE_PHRASES:
        if phrase not in normalized:
            sys.exit(
                f"license header in {member} does not contain expected "
                f"grant phrase {phrase[:60]!r}...; refusing to compile"
            )


def compile_relations(all_synsets):
    """(word, pos) -> {synonyms, antonyms, related} sets."""
    by_key = {(s["pos"], s["offset"]): s for s in all_synsets}
    entries = {}

    def entry(word, pos):
        return entries.setdefault(
            (word, pos),
            {"synonyms": set(), "antonyms": set(), "related": set()},
        )

    def target_words(pointer):
        _, target_offset, target_pos, _, target_no = pointer
        target = by_key.get((target_pos, target_offset))
        if target is None:
            return target_pos, []
        if target_no == 0:
            return target_pos, target["lemmas"]
        if 1 <= target_no <= len(target["lemmas"]):
            return target_pos, [target["lemmas"][target_no - 1]]
        return target_pos, []

    for synset in all_synsets:
        lemmas, pos = synset["lemmas"], synset["pos"]
        for word in lemmas:
            entry(word, pos)["synonyms"].update(
                w for w in lemmas if w != word)
        for pointer in synset["pointers"]:
            symbol, _, _, source_no, _ = pointer
            if symbol != "!" and symbol not in RELATED_POINTERS:
                continue
            sources = lemmas if source_no == 0 else (
                [lemmas[source_no - 1]]
                if 1 <= source_no <= len(lemmas) else [])
            target_pos, targets = target_words(pointer)
            field = "antonyms" if symbol == "!" else "related"
            for word in sources:
                entry(word, pos)[field].update(
                    w for w in targets if w != word)
            # Antonyms and similar/also-see are conceptually symmetric;
            # WordNet usually records both directions, but not always
            # (satellite adjectives point at their head, not back).
            if symbol == "!" or symbol in SYMMETRIC_RELATED:
                for word in targets:
                    entry(word, target_pos)[field].update(
                        w for w in sources if w != word)

    # A word is never its own synonym/antonym/related, and a synonym
    # listing wins over related (no duplicates across columns).
    for (word, _pos), rel in entries.items():
        rel["synonyms"].discard(word)
        rel["antonyms"].discard(word)
        rel["related"].discard(word)
        rel["related"] -= rel["synonyms"]
        rel["related"] -= rel["antonyms"]
    return {k: v for k, v in entries.items()
            if v["synonyms"] or v["antonyms"] or v["related"]}


def render_tsv(entries, license_header: str) -> str:
    lines = [
        "# VersoPad Word Lab thesaurus — compiled from Princeton "
        f"WordNet {WORDNET_VERSION} database files",
        f"# Source: {ARCHIVE_URL} (SHA-256 {ARCHIVE_SHA256})",
        "# Compiler: reference/wordnet_compile.py (original code). "
        "Format: word<TAB>pos<TAB>synonyms<TAB>antonyms<TAB>related, "
        "comma-separated lists, phrases use spaces.",
        "# The following copyright notice and disclaimer are reproduced "
        "verbatim from the WordNet data files, as the license requires "
        "on all copies including modifications:",
    ]
    # Re-wrap the verbatim notice at ~100 cols as comment lines. The
    # words are unchanged; only line breaks differ from the header.
    words = license_header.split()
    current = "#"
    for word in words:
        if len(current) + 1 + len(word) > 100:
            lines.append(current)
            current = "#"
        current += " " + word
    lines.append(current)
    for (word, pos), rel in sorted(entries.items()):
        lines.append("\t".join([
            word, pos,
            ",".join(sorted(rel["synonyms"])),
            ",".join(sorted(rel["antonyms"])),
            ",".join(sorted(rel["related"])),
        ]))
    return "\n".join(lines) + "\n"


def render_license_file(license_header: str) -> str:
    return (
        "VersoPad Word Lab thesaurus data (public/wordnet.tsv) is compiled\n"
        f"from the Princeton WordNet {WORDNET_VERSION} database.\n"
        f"Source archive: {ARCHIVE_URL}\n"
        f"Archive SHA-256: {ARCHIVE_SHA256}\n"
        "Compiler: reference/wordnet_compile.py (original code).\n"
        "\n"
        "The WordNet copyright notice, license and disclaimer below are\n"
        "reproduced verbatim from the header of the WordNet data files,\n"
        "as the license requires on all copies including modifications.\n"
        "The name of Princeton University is not used in advertising or\n"
        "publicity for VersoPad.\n"
        "\n"
        "----------------------------------------------------------------\n"
        + license_header + "\n"
    )


def validate_tsv(text: str) -> dict:
    """Spot checks + shape validation; exits nonzero on failure."""
    rows = {}
    counts = {"noun": 0, "verb": 0, "adjective": 0, "adverb": 0}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        fields = line.split("\t")
        if len(fields) != 5:
            sys.exit(f"malformed TSV line (want 5 fields): {line[:80]!r}")
        word, pos = fields[0], fields[1]
        if pos not in counts:
            sys.exit(f"unknown pos {pos!r} for {word!r}")
        counts[pos] += 1
        rows.setdefault(word, []).append(
            (pos, fields[2].split(",") if fields[2] else [],
             fields[3].split(",") if fields[3] else [],
             fields[4].split(",") if fields[4] else []))
    happy_syns = {w for _, syn, _, _ in rows.get("happy", []) for w in syn}
    if not {"glad", "felicitous"} & happy_syns:
        sys.exit(f"spot check failed: happy synonyms {sorted(happy_syns)}")
    hot_ants = {w for _, _, ant, _ in rows.get("hot", []) for w in ant}
    if "cold" not in hot_ants:
        sys.exit(f"spot check failed: hot antonyms {sorted(hot_ants)}")
    cold_ants = {w for _, _, ant, _ in rows.get("cold", []) for w in ant}
    if "hot" not in cold_ants:
        sys.exit(f"spot check failed: cold antonyms {sorted(cold_ants)}")
    return {
        "entries": sum(counts.values()),
        "unique_words": len(rows),
        "by_pos": counts,
        "happy_synonyms": sorted(happy_syns),
        "hot_antonyms": sorted(hot_ants),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--check", action="store_true",
                        help="validate existing TSV only")
    parser.add_argument("--cache-dir", type=Path, default=Path(
        tempfile.gettempdir()) / "versopad-wordnet-cache")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--license-output", type=Path,
                        default=DEFAULT_LICENSE_OUTPUT)
    args = parser.parse_args()

    if args.check:
        stats = validate_tsv(args.output.read_text(encoding="utf-8"))
        print(f"check OK: {args.output} "
              f"({args.output.stat().st_size} bytes) {stats}")
        return

    archive = args.archive or fetch_archive(args.cache_dir, args.offline)
    digest = verify_sha256(archive)
    print(f"archive {archive} sha256 {digest} (pin verified)")

    all_synsets = []
    license_header = None
    with tarfile.open(archive, "r:gz") as tar:
        for member, pos in DATA_FILES.items():
            extracted = tar.extractfile(member)
            if extracted is None:
                sys.exit(f"archive missing {member}")
            text = extracted.read().decode("ascii", errors="strict")
            header, synsets = parse_data_file(text, pos)
            verify_license(header, member)
            license_header = license_header or header
            print(f"{member}: license header verified, "
                  f"{len(synsets)} synsets")
            all_synsets.extend(synsets)

    entries = compile_relations(all_synsets)
    tsv = render_tsv(entries, license_header)
    stats = validate_tsv(tsv)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(tsv, encoding="utf-8")
    args.license_output.write_text(
        render_license_file(license_header), encoding="utf-8")
    print(f"wrote {args.output} ({len(tsv.encode('utf-8'))} bytes)")
    print(f"wrote {args.license_output}")
    print(f"stats: {stats}")


if __name__ == "__main__":
    main()

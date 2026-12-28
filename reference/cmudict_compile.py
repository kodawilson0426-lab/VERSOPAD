#!/usr/bin/env python3
"""VersoPad CMUdict compiler (M1 Lane 1).

Original, dependency-free Python. Downloads the CMU Pronouncing
Dictionary (CMUdict) and its LICENSE from the canonical cmusphinx
GitHub repository at a pinned commit, verifies the license text is
the expected permissive BSD-style grant, and compiles the raw
dictionary into the asset format fixed by docs/CONTRACT.md (M1
addendum, "Dictionary asset"):

    android/app/src/main/assets/cmudict.tsv
    UTF-8 lines:  word<TAB>PHONEME PHONEME...
    ARPABET with stress digits on vowels, lowercase words, alternate
    pronunciations as repeated lines (base word, no "(2)" suffix),
    sorted by word. Pronunciation order within a word is the upstream
    order (stable sort), so the first line for a word is upstream's
    primary pronunciation -- the analysis contract reads syllables and
    stress from the first pronunciation.

Raw downloads are cached outside the repository (default:
$TMPDIR/versopad-cmudict-cache, i.e. /tmp on this machine) so the raw
file never enters git; only the compiled TSV asset is committed.

License: CMUdict is Copyright (C) 1993-2015 Carnegie Mellon
University, redistributable in source and binary forms under a
BSD-2-Clause-style license (full text + evidence:
docs/lanes/L1-dictionary.md). This script refuses to compile if the
downloaded LICENSE does not contain the expected permissive grant,
so a future upstream license change fails loudly instead of silently
shipping data under unknown terms.

CLI:
  python3 reference/cmudict_compile.py            # download (or reuse
                                                  # cache) + compile +
                                                  # validate, print stats
  python3 reference/cmudict_compile.py --offline  # cache only, no network
  python3 reference/cmudict_compile.py --raw PATH # compile a local raw file
                                                  # (license check skipped;
                                                  # caller vouches for source)
  python3 reference/cmudict_compile.py --check    # validate existing TSV only
Options: --cache-dir DIR, --output PATH.
"""

import argparse
import hashlib
import os
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

# Pinned upstream revision (cmusphinx/cmudict master HEAD as of
# 2026-12-28). Pinning makes the compiled asset reproducible and the
# license evidence in docs/lanes/L1-dictionary.md exact.
UPSTREAM_COMMIT = "74790861f652b15e4ac49015a90074ad62a27690"
RAW_BASE = f"https://raw.githubusercontent.com/cmusphinx/cmudict/{UPSTREAM_COMMIT}"
DICT_URL = f"{RAW_BASE}/cmudict.dict"
LICENSE_URL = f"{RAW_BASE}/LICENSE"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = PROJECT_ROOT / "android/app/src/main/assets/cmudict.tsv"
DEFAULT_CACHE_DIR = Path(tempfile.gettempdir()) / "versopad-cmudict-cache"

# ARPABET inventory used by CMUdict. Vowels must carry a stress digit
# (0 = unstressed, 1 = primary, 2 = secondary); consonants must not.
VOWELS = frozenset(
    "AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW".split()
)
CONSONANTS = frozenset(
    "B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH".split()
)
PHONEME_RE = re.compile(r"^([A-Z]+)([0-2])?$")
ALTERNATE_RE = re.compile(r"\(\d+\)$")

# Markers that must all be present in the upstream LICENSE for this
# script to treat the data as permissively licensed (BSD-2-Clause
# style: redistribution in source and binary forms, with or without
# modification, subject only to retaining the notice). If upstream
# ever changes its terms, compilation stops here for human review.
LICENSE_MARKERS = (
    "Copyright (C) 1993-2015 Carnegie Mellon University",
    "Redistribution and use in source and binary forms, with or without",
    "modification, are permitted provided that the following conditions",
    "1. Redistributions of source code must retain the above copyright",
    "2. Redistributions in binary form must reproduce the above copyright",
)

# Spot-check words the compiled asset must contain (validation gate).
SPOT_CHECK_WORDS = ("cat", "rhyme", "orange", "unbelievable")


class CompileError(Exception):
    """Fatal, user-facing compilation/validation failure."""


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fetch(url: str, cache_path: Path, offline: bool) -> bytes:
    """Return file bytes from cache, downloading first if needed.

    A cached file is reused as-is (the URL is commit-pinned, so the
    content cannot drift). Downloads are written atomically.
    """
    if cache_path.is_file():
        return cache_path.read_bytes()
    if offline:
        raise CompileError(
            f"offline mode and no cached file at {cache_path} "
            f"(would download {url})"
        )
    request = urllib.request.Request(
        url, headers={"User-Agent": "VersoPad-cmudict-compile/1.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()
    except Exception as exc:  # network errors: report, never guess
        raise CompileError(f"download failed for {url}: {exc}") from exc
    if not data:
        raise CompileError(f"downloaded empty file from {url}")
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = cache_path.with_suffix(cache_path.suffix + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, cache_path)
    return data


def verify_license(license_bytes: bytes) -> None:
    """Fail unless the LICENSE is the expected permissive grant."""
    try:
        text = license_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise CompileError(f"LICENSE is not valid UTF-8: {exc}") from exc
    missing = [m for m in LICENSE_MARKERS if m not in text]
    if missing:
        raise CompileError(
            "upstream LICENSE does not match the verified permissive "
            f"text; missing markers: {missing!r}. Refusing to compile; "
            "a human must re-verify the license (see "
            "docs/lanes/L1-dictionary.md)."
        )


def validate_phonemes(tokens: list[str], where: str) -> None:
    if not tokens:
        raise CompileError(f"{where}: entry has no phonemes")
    for token in tokens:
        match = PHONEME_RE.match(token)
        if match is None:
            raise CompileError(f"{where}: malformed phoneme token {token!r}")
        base, stress = match.group(1), match.group(2)
        if base in VOWELS:
            if stress is None:
                raise CompileError(
                    f"{where}: vowel {token!r} lacks a stress digit"
                )
        elif base in CONSONANTS:
            if stress is not None:
                raise CompileError(
                    f"{where}: consonant {token!r} carries a stress digit"
                )
        else:
            raise CompileError(f"{where}: unknown ARPABET phoneme {token!r}")


def parse_raw(raw_bytes: bytes) -> list[tuple[str, str]]:
    """Parse raw cmudict.dict bytes into (word, phonemes) entries.

    Upstream format: one entry per line, `word PHONEME PHONEME...`,
    alternate pronunciations suffixed `(2)`, `(3)`, ...; `;;;` comment
    lines in older versions; some entries carry a trailing
    `# comment`. Words are lowercased and the alternate suffix is
    stripped, so alternates become repeated lines under the base word.
    Exact duplicate (word, phonemes) pairs are dropped (first wins).
    Anything unparseable is a hard error with a line number -- bad
    data must never silently enter the shipped asset.
    """
    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise CompileError(f"raw dictionary is not valid UTF-8: {exc}") from exc

    entries: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    duplicates = 0
    for lineno, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        if not stripped or stripped.startswith(";;;"):
            continue
        # Drop a trailing "# ..." comment, if present. A leading '#'
        # is part of symbol entries (e.g. "#hash"), so only treat '#'
        # as a comment marker when preceded by whitespace.
        hash_at = stripped.find(" #")
        if hash_at != -1:
            stripped = stripped[:hash_at].rstrip()
        parts = stripped.split()
        if len(parts) < 2:
            raise CompileError(
                f"raw line {lineno}: expected 'word PHONEMES...', "
                f"got {line!r}"
            )
        word = ALTERNATE_RE.sub("", parts[0]).lower()
        if not word or "\t" in word:
            raise CompileError(f"raw line {lineno}: bad word {parts[0]!r}")
        phonemes = parts[1:]
        validate_phonemes(phonemes, f"raw line {lineno} ({word})")
        entry = (word, " ".join(phonemes))
        if entry in seen:
            duplicates += 1
            continue
        seen.add(entry)
        entries.append(entry)

    if not entries:
        raise CompileError("raw dictionary contained no entries")
    # Stable sort by word only: alternate pronunciations keep upstream
    # order, so line 1 for a word stays the primary pronunciation.
    entries.sort(key=lambda entry: entry[0])
    if duplicates:
        print(f"note: dropped {duplicates} exact duplicate entries")
    return entries


def render_tsv(entries: list[tuple[str, str]]) -> bytes:
    text = "".join(f"{word}\t{phonemes}\n" for word, phonemes in entries)
    return text.encode("utf-8")


def validate_tsv(data: bytes, where: str) -> dict:
    """Validate compiled TSV bytes against the contract. Returns stats."""
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise CompileError(f"{where}: not valid UTF-8: {exc}") from exc
    if not text.endswith("\n") or "\r" in text:
        raise CompileError(f"{where}: must use LF line endings and end with LF")

    lines = text.split("\n")[:-1]  # final LF -> no trailing empty line
    if not lines:
        raise CompileError(f"{where}: empty dictionary")

    previous_word = None
    words: set[str] = set()
    alternates = 0
    vowelless = 0
    spot: dict[str, list[str]] = {w: [] for w in SPOT_CHECK_WORDS}
    for lineno, line in enumerate(lines, start=1):
        fields = line.split("\t")
        if len(fields) != 2:
            raise CompileError(
                f"{where} line {lineno}: expected exactly one TAB, "
                f"got {line!r}"
            )
        word, phoneme_text = fields
        if not word or word != word.lower() or word != word.strip():
            raise CompileError(f"{where} line {lineno}: bad word {word!r}")
        if ALTERNATE_RE.search(word):
            raise CompileError(
                f"{where} line {lineno}: alternate suffix not stripped: "
                f"{word!r}"
            )
        if previous_word is not None and word < previous_word:
            raise CompileError(
                f"{where} line {lineno}: not sorted ({word!r} after "
                f"{previous_word!r})"
            )
        if word in words:
            alternates += 1
        else:
            words.add(word)
        previous_word = word
        tokens = phoneme_text.split(" ")
        if phoneme_text != " ".join(tokens) or "" in tokens:
            raise CompileError(
                f"{where} line {lineno}: phonemes not single-space "
                f"separated: {phoneme_text!r}"
            )
        validate_phonemes(tokens, f"{where} line {lineno} ({word})")
        # Upstream has a few vowel-less interjections (hmm, shh, ...).
        # They are kept verbatim; consumers must handle a pronunciation
        # with zero syllables / empty stress without crashing.
        if not any(t[:-1] in VOWELS for t in tokens):
            vowelless += 1
        if word in spot:
            spot[word].append(phoneme_text)

    missing = [w for w, prons in spot.items() if not prons]
    if missing:
        raise CompileError(f"{where}: spot-check words missing: {missing}")

    return {
        "entries": len(lines),
        "unique_words": len(words),
        "alternate_pronunciations": alternates,
        "vowelless_entries": vowelless,
        "bytes": len(data),
        "sha256": sha256_hex(data),
        "spot_checks": spot,
    }


def print_stats(stats: dict) -> None:
    print(f"entries: {stats['entries']}")
    print(f"unique_words: {stats['unique_words']}")
    print(f"alternate_pronunciations: {stats['alternate_pronunciations']}")
    print(f"vowelless_entries: {stats['vowelless_entries']}")
    print(f"bytes: {stats['bytes']}")
    print(f"sha256: {stats['sha256']}")
    for word in SPOT_CHECK_WORDS:
        for phonemes in stats["spot_checks"][word]:
            print(f"spot {word}\t{phonemes}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--raw", type=Path,
                        help="compile this local raw cmudict.dict instead "
                             "of downloading (license check skipped)")
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR,
                        help=f"download cache dir (default {DEFAULT_CACHE_DIR})")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT,
                        help=f"output TSV path (default {DEFAULT_OUTPUT})")
    parser.add_argument("--offline", action="store_true",
                        help="use cache only; fail if cache is empty")
    parser.add_argument("--check", action="store_true",
                        help="validate the existing output TSV and exit")
    args = parser.parse_args(argv)

    try:
        if args.check:
            if not args.output.is_file():
                raise CompileError(f"no such file: {args.output}")
            stats = validate_tsv(args.output.read_bytes(), str(args.output))
            print(f"check OK: {args.output}")
            print_stats(stats)
            return 0

        if args.raw is not None:
            raw_bytes = args.raw.read_bytes()
            print(f"raw: {args.raw} ({len(raw_bytes)} bytes, "
                  f"sha256 {sha256_hex(raw_bytes)})")
            print("license: NOT checked (--raw mode; caller vouches "
                  "for the source)")
        else:
            license_bytes = fetch(
                LICENSE_URL, args.cache_dir / "LICENSE", args.offline
            )
            verify_license(license_bytes)
            print(f"license: verified permissive grant from {LICENSE_URL}")
            print(f"license_bytes: {len(license_bytes)}")
            print(f"license_sha256: {sha256_hex(license_bytes)}")
            raw_bytes = fetch(
                DICT_URL, args.cache_dir / "cmudict.dict", args.offline
            )
            print(f"source: {DICT_URL}")
            print(f"raw_bytes: {len(raw_bytes)}")
            print(f"raw_sha256: {sha256_hex(raw_bytes)}")

        entries = parse_raw(raw_bytes)
        tsv_bytes = render_tsv(entries)
        stats = validate_tsv(tsv_bytes, "compiled output")

        args.output.parent.mkdir(parents=True, exist_ok=True)
        tmp = args.output.with_suffix(args.output.suffix + ".tmp")
        tmp.write_bytes(tsv_bytes)
        os.replace(tmp, args.output)

        # Re-read what actually landed on disk and validate that.
        on_disk = validate_tsv(args.output.read_bytes(), str(args.output))
        if on_disk["sha256"] != stats["sha256"]:
            raise CompileError("output changed between compile and re-read")
        print(f"wrote: {args.output}")
        print_stats(on_disk)
        return 0
    except CompileError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

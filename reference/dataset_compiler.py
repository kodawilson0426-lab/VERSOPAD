#!/usr/bin/env python3
"""VersoPad dataset compiler core (wave 3, lane 4).

Original, dependency-free Python. This is the shared gate every
build-time dataset compiler in reference/ must pass its canonical rows
through before anything is emitted (plan §4.14/§4.16/§4.17,
docs/detailed/D-architecture-sequencing.md §2.4/§5): per-row
provenance, physical license-lane separation, fail-closed license
classification, golden word set check, and the clean-room
verification log format. Per-dataset compilers (cmudict_compile.py,
wordnet_compile.py, future OEWN/Webster/slang compilers) own fetching
and parsing their pinned source; this module owns deciding whether a
row may ship, and in which lane.

Canonical row shape (one field of one entry per row, so provenance is
per-field, never just per-entry):

    {"key": "record",                 # headword / entry id
     "field": "pronunciation",        # which field this row asserts
     "value": "R EH1 K ER0 D",        # any non-empty JSON value
     "lane": "permissive",            # declared lane (aliases below)
     "provenance": {
        "source": "cmudict",          # dataset / work the row came from
        "license": "BSD-2-Clause",    # SPDX id, "PD", or a compound
        "era": "modern",              # string, or null = explicitly unknown
        "school": "lexicography",     # tradition/school, or null
        "attribution": "...",         # required for CC-BY-family licenses
        "sourceVersion": "...",       # optional pinned upstream version
        "lastVerified": "2026-12-28", # optional ISO date
        "method": "attested",         # optional: attested|derived|
                                      #   estimated|clean-room
        "confidence": 0.95}}          # optional, 0..1

All four provenance keys {source, license, era, school} must be
present on every row. era/school may be null (honestly unknown) but
never absent or empty: completeness is 100% or the build fails.

License lanes (physically separated artifacts, never merged):

    permissive        PD/CC0/MIT/BSD/Apache/CC-BY-class data. Ships.
    share-alike-silo  CC-BY-SA / GFDL data (e.g. English Wiktionary).
                      Own artifact, own attribution, droppable without
                      breaking the app. Ships only as the silo.
    original          VersoPad-authored data (license
                      "VersoPad-Original"). Ships.
    user-local        The writer's own entries (license "User-Local").
                      Never shipped, never merged into a shipped lane.

Aliases "sa-silo"/"share_alike_silo" and "user" normalize to the
canonical lane names above.

Rejection rules (fail closed; any rejected row fails the whole
compile and nothing is emitted):

  - study-only sources (Oxford/Merriam-Webster/Cambridge/Green's/
    Urban Dictionary/Partridge/OpenStax/Wikipedia/LibreTexts and the
    rest of the §5.1 register) are rejected as a row source no matter
    what license is claimed -- provenance lies are the failure mode.
    They may appear only as a *reference* in the clean-room log.
  - GPL/AGPL/LGPL (any version), CC *-NC* (non-commercial, including
    NC-SA), CC *-ND*, proprietary / all-rights-reserved /
    permission-required / study-only / reference-only licenses, and
    any license not on the explicit allowlist are rejected outright,
    in every lane including the silo.
  - share-alike (CC-BY-SA/GFDL) declared in any lane other than
    share-alike-silo is rejected (share-alike-in-permissive).
  - the declared lane must equal the lane the license classifies to;
    a permissive row declared "original" (or vice versa) is a
    provenance mismatch and is rejected, not silently relabeled.
  - compound licenses: "A AND B" / "A + B" requires every component
    allowed and takes the most restrictive lane; "A OR B" takes the
    least restrictive allowed option (the recipient may choose it).
    An NC/GPL component poisons an AND compound; in an OR compound it
    is simply not the option taken.

Golden word set: GOLDEN_WORDS pins the hard-case headwords (heteronyms,
eye-rhymes, multisyllabic tails, dialect forms, tagged slang, recent
coinages, source-disagreement words; plan §4.16). check_golden_word_set
verifies coverage in the shipped non-silo lanes (permissive+original;
a word present only in the silo or user lane does not satisfy the
core), and, when field expectations are supplied, exact field values.
A dataset update that changes a golden field fails until a human
reviews the diff.

Clean-room verification log (plan §4.17): JSONL, one factual
verification per line:

    {"key": "yeet", "field": "register",
     "fact": "labeled informal; stressed on syllable 1",
     "reference": "Merriam-Webster", "date": "2026-12-28",
     "verifier": "editor-id", "glossOriginal": true,
     "expressionCopied": false}

Facts in, expression never: entries carrying definition/gloss/example/
citation/etymology-prose fields are rejected, the fact note is length
capped, and glossOriginal/expressionCopied must assert the workflow.
The provenance honesty string for such a field is
"fact verified against [reference], [date]; gloss original"
(verification_provenance_string). A row whose provenance method is
"clean-room" must have a matching log entry for its key+field.

Output is deterministic: rows sorted, canonical JSON (sorted keys,
LF endings), manifest with per-lane SHA-256 and generated attribution
-- no timestamps, so same input hash in, same hash out.

CLI:
  python3 reference/dataset_compiler.py ROWS.jsonl --out-dir DIR
      [--golden GOLDEN.json] [--verification-log LOG.jsonl]
      [--check-only]
  Writes permissive.jsonl, share-alike-silo.jsonl, original.jsonl,
  user-local.jsonl (user-local is emitted for separation proof only;
  manifest marks it ship:false), manifest.json, attribution.txt.
  On any rejection nothing is written and the exit code is 1.
"""

import argparse
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

FORMAT_VERSION = 1

LANES = ("permissive", "share-alike-silo", "original", "user-local")
LANE_ALIASES = {
    "permissive": "permissive",
    "share-alike-silo": "share-alike-silo",
    "share_alike_silo": "share-alike-silo",
    "sa-silo": "share-alike-silo",
    "silo": "share-alike-silo",
    "original": "original",
    "user-local": "user-local",
    "user_local": "user-local",
    "user": "user-local",
}
# Lanes whose artifacts may ship in the APK. user-local never ships.
SHIPPING_LANES = frozenset({"permissive", "share-alike-silo", "original"})

PROVENANCE_REQUIRED = ("source", "license", "era", "school")
METHODS = frozenset({"attested", "derived", "estimated", "clean-room"})

# Explicit license allowlist -> lane. Anything not listed (after
# normalization) is rejected: a source whose license cannot be
# verified does not enter, however good it is (D §5.2).
LICENSE_LANES = {
    # Public domain / dedication.
    "PD": "permissive",
    "PUBLIC-DOMAIN": "permissive",
    "CC0-1.0": "permissive",
    "CC0": "permissive",
    "UNLICENSE": "permissive",
    # Permissive software/data licenses.
    "MIT": "permissive",
    "MIT-0": "permissive",
    "0BSD": "permissive",
    "BSD-1-CLAUSE": "permissive",
    "BSD-2-CLAUSE": "permissive",
    "BSD-3-CLAUSE": "permissive",
    "BSD": "permissive",
    "ISC": "permissive",
    "ZLIB": "permissive",
    "APACHE-2.0": "permissive",
    "PYTHON-2.0": "permissive",
    # Princeton WordNet license (permissive with notice; see
    # wordnet_compile.py for the verified grant text).
    "WORDNET": "permissive",
    # Attribution-only Creative Commons.
    "CC-BY-1.0": "permissive",
    "CC-BY-2.0": "permissive",
    "CC-BY-2.5": "permissive",
    "CC-BY-3.0": "permissive",
    "CC-BY-4.0": "permissive",
    "CC-BY": "permissive",
    # Share-alike: silo only, never merged into the permissive core.
    "CC-BY-SA-1.0": "share-alike-silo",
    "CC-BY-SA-2.0": "share-alike-silo",
    "CC-BY-SA-2.5": "share-alike-silo",
    "CC-BY-SA-3.0": "share-alike-silo",
    "CC-BY-SA-4.0": "share-alike-silo",
    "CC-BY-SA": "share-alike-silo",
    "GFDL-1.1": "share-alike-silo",
    "GFDL-1.2": "share-alike-silo",
    "GFDL-1.3": "share-alike-silo",
    "GFDL": "share-alike-silo",
    # Ours / the writer's.
    "VERSOPAD-ORIGINAL": "original",
    "ORIGINAL": "original",
    "USER-LOCAL": "user-local",
    "USER-OWNED": "user-local",
}

# Licenses that require an attribution string in provenance.
ATTRIBUTION_REQUIRED_PREFIXES = ("CC-BY", "GFDL")

# Study-only source register (D §5.1): matched against the normalized
# provenance source. These may be consulted as clean-room references;
# they may never be a shipped row's source, whatever license is
# claimed for them. "webster 1913" (PD) deliberately does not match
# "merriam".
STUDY_ONLY_SOURCES = (
    "oxford",
    "merriam",
    "cambridge",
    "green's dictionary",
    "greens dictionary",
    "urban dictionary",
    "partridge",
    "openstax",
    "wikipedia",
    "libretexts",
    "subtlex",
    "brown corpus",
    "opensubtitles",
    "hunspell",
    "gcide",
    "dwyl",
    "english-words",
    "languagetool",
    "wordnik",
)

# Hard-case headwords the shipped core must cover (plan §4.16).
# Words only -- no definitions or expression from any dictionary.
GOLDEN_WORDS = {
    "heteronym": ("record", "present", "live", "wind", "bass"),
    "eye-rhyme": ("love", "move", "cough", "through", "height"),
    "multisyllabic-tail": ("unbelievable", "orange", "shining"),
    "dialect-form": ("colour", "organise", "y'all"),
    "tagged-slang": ("yeet", "cap"),
    "recent-coinage": ("selfie", "doomscroll"),
    "source-disagreement": ("can", "either", "data"),
}

# Clean-room log: fields that would mean expression crossed over.
FORBIDDEN_LOG_FIELDS = frozenset({
    "definition", "gloss", "example", "examples", "citation",
    "citations", "etymology", "etymologyProse", "quote", "text",
})
MAX_FACT_LENGTH = 240


class CompileError(Exception):
    """Fatal, user-facing compilation/validation failure."""


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_json(value) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


# ---------------------------------------------------------------------------
# License classification
# ---------------------------------------------------------------------------

def normalize_license(license_text: str) -> str:
    """'CC BY 4.0' / 'cc-by-sa-4.0' / 'Public Domain' -> canonical id."""
    text = license_text.strip().upper()
    text = re.sub(r"[\s_]+", "-", text)
    text = re.sub(r"-+", "-", text).strip("-")
    return text


def _classify_single(normalized: str):
    """(lane, None) if allowed, else (None, rejection reason)."""
    if not normalized:
        return None, "empty license"
    # Explicit traps first, so the reason names the actual problem
    # even when the id is also unknown to the allowlist.
    if "STUDY-ONLY" in normalized or "REFERENCE-ONLY" in normalized:
        return None, f"study-only license {normalized!r} never ships"
    if ("PROPRIETARY" in normalized or "ALL-RIGHTS-RESERVED" in normalized
            or "PERMISSION" in normalized or "NO-LICENSE" in normalized
            or normalized in ("NONE", "UNKNOWN", "UNLICENSED")):
        return None, f"license {normalized!r} grants no shipping rights"
    if re.search(r"(^|-)NC(-|$)", normalized) or "NONCOMMERCIAL" in normalized \
            or "NON-COMMERCIAL" in normalized:
        return None, (f"non-commercial license {normalized!r} rejected "
                      "(NC data never ships, silo included)")
    if re.search(r"(^|-)ND(-|$)", normalized):
        return None, f"no-derivatives license {normalized!r} rejected"
    if re.search(r"(^|-)(A?GPL|LGPL)(-|$|[0-9])", normalized):
        return None, (f"copyleft license {normalized!r} rejected "
                      "(GPL/AGPL/LGPL never ships, silo included)")
    lane = LICENSE_LANES.get(normalized)
    if lane is None:
        return None, (f"license {normalized!r} is not on the allowlist; "
                      "unverified licenses do not enter")
    return lane, None


# Most-restrictive ordering for AND compounds; OR takes the least.
_LANE_RANK = {"permissive": 0, "original": 1, "user-local": 2,
              "share-alike-silo": 3}


def classify_license(license_text):
    """Classify a license string to its lane.

    Returns (lane, None) or (None, reason). Supports compound
    expressions with AND / + (all components must be allowed; most
    restrictive lane wins) and OR (least restrictive allowed option
    wins; rejected options are simply not taken). Parentheses are
    accepted around components. Mixed AND/OR without parentheses is
    rejected as ambiguous rather than guessed.
    """
    if not isinstance(license_text, str) or not license_text.strip():
        return None, "license must be a non-empty string"
    raw = license_text.strip()
    has_and = bool(re.search(r"\bAND\b|\+", raw, re.IGNORECASE))
    has_or = bool(re.search(r"\bOR\b", raw, re.IGNORECASE))
    if has_and and has_or:
        return None, (f"compound license {license_text!r} mixes AND/OR; "
                      "state the exact terms instead of guessing")
    if has_or:
        parts = re.split(r"\bOR\b", raw, flags=re.IGNORECASE)
        allowed = []
        reasons = []
        for part in parts:
            lane, reason = _classify_single(
                normalize_license(part.strip(" ()")))
            if lane is not None:
                allowed.append(lane)
            else:
                reasons.append(reason)
        if not allowed:
            return None, "; ".join(reasons)
        return min(allowed, key=lambda lane: _LANE_RANK[lane]), None
    if has_and:
        parts = re.split(r"\bAND\b|\+", raw, flags=re.IGNORECASE)
        lanes = []
        for part in parts:
            lane, reason = _classify_single(
                normalize_license(part.strip(" ()")))
            if lane is None:
                return None, reason
            lanes.append(lane)
        return max(lanes, key=lambda lane: _LANE_RANK[lane]), None
    return _classify_single(normalize_license(raw.strip(" ()")))


def _license_components(license_text: str) -> list:
    parts = re.split(r"\bAND\b|\bOR\b|\+", license_text,
                     flags=re.IGNORECASE)
    return [normalize_license(p.strip(" ()")) for p in parts if p.strip()]


def normalize_lane(lane):
    """Canonical lane name or None."""
    if not isinstance(lane, str):
        return None
    return LANE_ALIASES.get(lane.strip().lower())


def _study_only_source(source: str):
    normalized = re.sub(r"\s+", " ", source.strip().lower())
    for marker in STUDY_ONLY_SOURCES:
        if marker in normalized:
            return marker
    return None


# ---------------------------------------------------------------------------
# Row validation
# ---------------------------------------------------------------------------

def _is_clean_string(value) -> bool:
    return (isinstance(value, str) and bool(value.strip())
            and not any(ord(c) < 0x20 for c in value))


def validate_row(row, index: int) -> list:
    """All rejection reasons for one row ([] = row may ship)."""
    where = f"row {index}"
    if not isinstance(row, dict):
        return [f"{where}: not an object"]
    key = row.get("key")
    if _is_clean_string(key):
        where = f"row {index} ({key.strip()}/{row.get('field')!r})"
    errors = []

    if not _is_clean_string(key):
        errors.append(f"{where}: key must be a non-empty string")
    if not _is_clean_string(row.get("field")):
        errors.append(f"{where}: field must be a non-empty string")
    value = row.get("value")
    if value is None or (isinstance(value, str) and not value.strip()) \
            or (isinstance(value, (list, dict)) and not value):
        errors.append(f"{where}: value must be present and non-empty")
    else:
        try:
            canonical_json(value)
        except (TypeError, ValueError):
            errors.append(f"{where}: value is not JSON-serializable")

    declared_lane = normalize_lane(row.get("lane"))
    if declared_lane is None:
        errors.append(
            f"{where}: lane {row.get('lane')!r} is not one of "
            f"{list(LANES)} (aliases: sa-silo, user)")

    provenance = row.get("provenance")
    if not isinstance(provenance, dict):
        errors.append(f"{where}: provenance object is required")
        return errors
    for required in PROVENANCE_REQUIRED:
        if required not in provenance:
            errors.append(
                f"{where}: provenance.{required} is required "
                "(per-row provenance {source, license, era, school})")
    source = provenance.get("source")
    if "source" in provenance and not _is_clean_string(source):
        errors.append(f"{where}: provenance.source must be a non-empty string")
    for tag in ("era", "school"):
        if tag in provenance and provenance[tag] is not None \
                and not _is_clean_string(provenance[tag]):
            errors.append(
                f"{where}: provenance.{tag} must be a non-empty string "
                "or null (explicitly unknown)")
    method = provenance.get("method")
    if method is not None and method not in METHODS:
        errors.append(f"{where}: provenance.method {method!r} not in "
                      f"{sorted(METHODS)}")
    confidence = provenance.get("confidence")
    if confidence is not None and (
            not isinstance(confidence, (int, float))
            or isinstance(confidence, bool)
            or not 0.0 <= confidence <= 1.0):
        errors.append(f"{where}: provenance.confidence must be within 0..1")
    last_verified = provenance.get("lastVerified")
    if last_verified is not None and not _is_iso_date(last_verified):
        errors.append(f"{where}: provenance.lastVerified must be an ISO date")

    if _is_clean_string(source):
        marker = _study_only_source(source)
        if marker is not None:
            errors.append(
                f"{where}: source {source!r} is study-only "
                f"(register match {marker!r}); copyrighted dictionaries "
                "are clean-room references only, never a row source")

    license_text = provenance.get("license")
    classified_lane, reason = classify_license(license_text)
    if classified_lane is None:
        errors.append(f"{where}: {reason}")
    else:
        if classified_lane == "share-alike-silo" \
                and declared_lane is not None \
                and declared_lane != "share-alike-silo":
            errors.append(
                f"{where}: share-alike license {license_text!r} declared "
                f"in lane {declared_lane!r}; share-alike ships only in "
                "the separated share-alike-silo artifact")
        elif declared_lane is not None and declared_lane != classified_lane:
            errors.append(
                f"{where}: declared lane {declared_lane!r} does not match "
                f"license {license_text!r} (classifies to "
                f"{classified_lane!r}); fix the provenance, rows are "
                "never silently relabeled")
        components = _license_components(license_text)
        if any(c.startswith(ATTRIBUTION_REQUIRED_PREFIXES)
               for c in components) \
                and not _is_clean_string(provenance.get("attribution")):
            errors.append(
                f"{where}: license {license_text!r} requires "
                "provenance.attribution")
    return errors


def _is_iso_date(value) -> bool:
    if not isinstance(value, str):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _normalized_row(row: dict) -> dict:
    """Canonical copy: trimmed key/field, canonical lane name."""
    provenance = dict(row["provenance"])
    provenance["source"] = provenance["source"].strip()
    provenance["license"] = provenance["license"].strip()
    for tag in ("era", "school"):
        if isinstance(provenance.get(tag), str):
            provenance[tag] = provenance[tag].strip()
    return {
        "key": row["key"].strip(),
        "field": row["field"].strip(),
        "value": row["value"],
        "lane": normalize_lane(row["lane"]),
        "provenance": provenance,
    }


# ---------------------------------------------------------------------------
# Clean-room verification log (plan §4.17)
# ---------------------------------------------------------------------------

def validate_verification_entry(entry, index: int) -> list:
    where = f"verification log entry {index}"
    if not isinstance(entry, dict):
        return [f"{where}: not an object"]
    if _is_clean_string(entry.get("key")):
        where = f"verification log entry {index} ({entry['key'].strip()})"
    errors = []
    forbidden = sorted(FORBIDDEN_LOG_FIELDS & set(entry))
    if forbidden:
        errors.append(
            f"{where}: fields {forbidden} would store copyrighted "
            "expression; the log records facts only")
    for required in ("key", "field", "fact", "reference", "date",
                     "verifier"):
        if not _is_clean_string(entry.get(required)):
            errors.append(f"{where}: {required} must be a non-empty string")
    fact = entry.get("fact")
    if _is_clean_string(fact) and len(fact) > MAX_FACT_LENGTH:
        errors.append(
            f"{where}: fact note is {len(fact)} chars (max "
            f"{MAX_FACT_LENGTH}); record the factual answer, not prose "
            "from the reference")
    if entry.get("date") is not None and not _is_iso_date(entry.get("date")):
        errors.append(f"{where}: date must be an ISO date")
    if entry.get("glossOriginal") is not True:
        errors.append(
            f"{where}: glossOriginal must be true (the shipped gloss is "
            "written originally from the factual note)")
    if entry.get("expressionCopied") is not False:
        errors.append(
            f"{where}: expressionCopied must be false (no definition, "
            "example, or etymology text crosses over)")
    return errors


def parse_verification_log(text: str) -> list:
    """Parse + validate verification-log JSONL. Raises CompileError."""
    entries = []
    errors = []
    for lineno, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        try:
            entry = json.loads(line)
        except json.JSONDecodeError as exc:
            errors.append(f"verification log line {lineno}: {exc}")
            continue
        errors.extend(validate_verification_entry(entry, len(entries)))
        entries.append(entry)
    if errors:
        raise CompileError("\n".join(errors))
    return entries


def render_verification_log(entries: list) -> bytes:
    """Canonical JSONL: sorted by (key, field, reference, date)."""
    errors = []
    for index, entry in enumerate(entries):
        errors.extend(validate_verification_entry(entry, index))
    if errors:
        raise CompileError("\n".join(errors))
    ordered = sorted(
        entries,
        key=lambda e: (e["key"].strip().lower(), e["field"].strip(),
                       e["reference"].strip(), e["date"]))
    text = "".join(canonical_json(e) + "\n" for e in ordered)
    return text.encode("utf-8")


def verification_provenance_string(entry: dict) -> str:
    """Provenance honesty string (§4.17 step 4) for a log entry."""
    errors = validate_verification_entry(entry, 0)
    if errors:
        raise CompileError("\n".join(errors))
    return (f"fact verified against {entry['reference'].strip()}, "
            f"{entry['date']}; gloss original")


# ---------------------------------------------------------------------------
# Golden word set (plan §4.16)
# ---------------------------------------------------------------------------

def check_golden_word_set(lanes: dict, expectations: dict = None) -> dict:
    """Golden coverage/value check over compiled lanes.

    lanes: {lane: [row, ...]}. Only permissive+original rows count:
    the golden set pins the shipped core, so a word present only in
    the share-alike silo or the user lane is missing, not covered.
    expectations: optional {word: {field: expected value}} asserted
    field-by-field; without it, every GOLDEN_WORDS headword must be
    present with at least one field. Returns a report dict; ok=False
    lists exactly what is missing or mismatched.
    """
    core = {}
    for lane in ("permissive", "original"):
        for row in lanes.get(lane, []):
            core.setdefault(row["key"].strip().lower(), {}) \
                .setdefault(row["field"], []).append(row["value"])
    missing = []
    mismatched = []
    if expectations is None:
        words = sorted({w for group in GOLDEN_WORDS.values() for w in group})
        for word in words:
            if word not in core:
                missing.append(word)
        checked = len(words)
    else:
        checked = 0
        for word in sorted(expectations):
            fields = expectations[word]
            if not isinstance(fields, dict) or not fields:
                mismatched.append(
                    f"{word}: expectations must map field -> value")
                continue
            for field in sorted(fields):
                checked += 1
                values = core.get(word.strip().lower(), {}).get(field)
                if values is None:
                    missing.append(f"{word}/{field}")
                elif fields[field] not in values:
                    mismatched.append(
                        f"{word}/{field}: expected {fields[field]!r}, "
                        f"found {values!r}")
    return {"ok": not missing and not mismatched, "checked": checked,
            "missing": missing, "mismatched": mismatched}


# ---------------------------------------------------------------------------
# Compilation
# ---------------------------------------------------------------------------

def _row_sort_key(row: dict):
    return (row["key"].lower(), row["field"],
            row["provenance"]["source"].lower(), canonical_json(row))


def render_lane(rows: list) -> bytes:
    """Canonical JSONL artifact for one lane (sorted, LF endings)."""
    ordered = sorted(rows, key=_row_sort_key)
    return "".join(canonical_json(r) + "\n" for r in ordered).encode("utf-8")


def compile_rows(rows: list, golden_expectations: dict = None,
                 check_golden: bool = False,
                 verification_log: list = None) -> dict:
    """Validate, lane-separate, and manifest canonical rows.

    Raises CompileError listing every rejection if any row fails --
    partial datasets never emit. Exact duplicate rows are dropped and
    counted; conflicting values for the same lane/key/field are kept
    (both values, both provenances) and counted for editorial review,
    never averaged away. Returns {lanes, artifacts, manifest,
    attribution} where artifacts maps lane -> canonical JSONL bytes.
    """
    if not isinstance(rows, list):
        raise CompileError("rows must be a list of row objects")
    errors = []
    for index, row in enumerate(rows):
        errors.extend(validate_row(row, index))
    if verification_log is not None:
        for index, entry in enumerate(verification_log):
            errors.extend(validate_verification_entry(entry, index))
    if errors:
        raise CompileError("\n".join(errors))

    if verification_log is not None:
        logged = {(e["key"].strip().lower(), e["field"].strip())
                  for e in verification_log}
        unlogged = [
            f"row {i} ({row['key']}/{row['field']}): provenance method "
            "is clean-room but no verification log entry covers it"
            for i, row in enumerate(rows)
            if row["provenance"].get("method") == "clean-room"
            and (row["key"].strip().lower(), row["field"].strip())
            not in logged]
        if unlogged:
            raise CompileError("\n".join(unlogged))

    lanes = {lane: [] for lane in LANES}
    seen = set()
    duplicates_dropped = 0
    for row in rows:
        normalized = _normalized_row(row)
        fingerprint = canonical_json(normalized)
        if fingerprint in seen:
            duplicates_dropped += 1
            continue
        seen.add(fingerprint)
        lanes[normalized["lane"]].append(normalized)
    for lane in LANES:
        lanes[lane].sort(key=_row_sort_key)

    # Conflicts: same lane/key/field, distinct values. Kept, counted.
    conflicts = 0
    for lane in LANES:
        values_by_field = {}
        for row in lanes[lane]:
            slot = (row["key"].lower(), row["field"])
            values_by_field.setdefault(slot, set()).add(
                canonical_json(row["value"]))
        conflicts += sum(1 for v in values_by_field.values() if len(v) > 1)

    golden_report = None
    if check_golden or golden_expectations is not None:
        golden_report = check_golden_word_set(lanes, golden_expectations)
        if not golden_report["ok"]:
            raise CompileError(
                "golden word set check failed: "
                f"missing={golden_report['missing']} "
                f"mismatched={golden_report['mismatched']}")

    artifacts = {lane: render_lane(lanes[lane]) for lane in LANES}

    manifest_lanes = {}
    attribution_lines = []
    for lane in LANES:
        sources = {}
        for row in lanes[lane]:
            provenance = row["provenance"]
            slot = (provenance["source"], provenance["license"],
                    provenance.get("attribution") or "")
            sources[slot] = sources.get(slot, 0) + 1
        source_list = [
            {"source": source, "license": license_text,
             "attribution": attribution or None, "rowCount": count}
            for (source, license_text, attribution), count
            in sorted(sources.items())]
        manifest_lanes[lane] = {
            "rowCount": len(lanes[lane]),
            "sha256": sha256_hex(artifacts[lane]),
            "ship": lane in SHIPPING_LANES,
            "sources": source_list,
        }
        for entry in source_list:
            line = (f"[{lane}] {entry['source']} ({entry['license']})"
                    f" -- {entry['rowCount']} rows")
            if entry["attribution"]:
                line += f" -- {entry['attribution']}"
            attribution_lines.append(line)

    manifest = {
        "formatVersion": FORMAT_VERSION,
        "totalRows": sum(len(lanes[lane]) for lane in LANES),
        "duplicatesDropped": duplicates_dropped,
        "conflicts": conflicts,
        "lanes": manifest_lanes,
        "golden": golden_report,
        "verificationLog": (
            {"entries": len(verification_log),
             "sha256": sha256_hex(render_verification_log(verification_log))}
            if verification_log is not None else None),
    }
    attribution = "".join(line + "\n" for line in attribution_lines)
    return {"lanes": lanes, "artifacts": artifacts,
            "manifest": manifest, "attribution": attribution}


def parse_rows_jsonl(text: str) -> list:
    rows = []
    for lineno, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError as exc:
            raise CompileError(f"rows line {lineno}: {exc}") from exc
    return rows


def main(argv: list = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("rows", type=Path,
                        help="canonical rows JSONL (see module docstring)")
    parser.add_argument("--out-dir", type=Path,
                        help="write lane artifacts + manifest here")
    parser.add_argument("--golden", type=Path,
                        help="golden expectations JSON {word: {field: value}}; "
                             "implies the golden check")
    parser.add_argument("--check-golden", action="store_true",
                        help="check GOLDEN_WORDS coverage in the core lanes")
    parser.add_argument("--verification-log", type=Path,
                        help="clean-room verification log JSONL")
    parser.add_argument("--check-only", action="store_true",
                        help="validate and report; write nothing")
    args = parser.parse_args(argv)

    try:
        rows = parse_rows_jsonl(args.rows.read_text(encoding="utf-8"))
        expectations = None
        if args.golden is not None:
            expectations = json.loads(args.golden.read_text(encoding="utf-8"))
            if not isinstance(expectations, dict):
                raise CompileError("golden file must be a JSON object")
        verification_log = None
        if args.verification_log is not None:
            verification_log = parse_verification_log(
                args.verification_log.read_text(encoding="utf-8"))
        compiled = compile_rows(
            rows, golden_expectations=expectations,
            check_golden=args.check_golden,
            verification_log=verification_log)
    except CompileError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    manifest = compiled["manifest"]
    for lane in LANES:
        info = manifest["lanes"][lane]
        print(f"{lane}: {info['rowCount']} rows sha256 {info['sha256']}"
              f"{'' if info['ship'] else ' (never ships)'}")
    print(f"totalRows: {manifest['totalRows']} "
          f"duplicatesDropped: {manifest['duplicatesDropped']} "
          f"conflicts: {manifest['conflicts']}")
    if manifest["golden"] is not None:
        print(f"golden: ok ({manifest['golden']['checked']} checked)")
    if args.check_only or args.out_dir is None:
        print("check OK (nothing written)")
        return 0

    args.out_dir.mkdir(parents=True, exist_ok=True)
    for lane in LANES:
        (args.out_dir / f"{lane}.jsonl").write_bytes(
            compiled["artifacts"][lane])
    (args.out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2,
                   sort_keys=True) + "\n", encoding="utf-8")
    (args.out_dir / "attribution.txt").write_text(
        compiled["attribution"], encoding="utf-8")
    print(f"wrote lane artifacts + manifest.json + attribution.txt "
          f"to {args.out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

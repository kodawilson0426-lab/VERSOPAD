#!/usr/bin/env python3
"""Tests for the VersoPad dataset compiler core (wave 3, lane 4).

Run: python3 -m unittest reference/test_dataset_compiler.py
     (or python3 reference/test_dataset_compiler.py)

Pins the license-lane gate: per-row provenance {source, license, era,
school}, permissive / share-alike-silo / original / user-local
separation, rejection of study-only / GPL / NC / share-alike-in-
permissive rows, the golden word set check, and the clean-room
verification log format (plan §4.14/§4.16/§4.17, D §5).
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import dataset_compiler as dc


def row(key="record", field="pronunciation", value="R EH1 K ER0 D",
        lane="permissive", source="cmudict", license="BSD-2-Clause",
        era="modern", school="lexicography", **provenance_extra):
    provenance = {"source": source, "license": license,
                  "era": era, "school": school}
    provenance.update(provenance_extra)
    return {"key": key, "field": field, "value": value, "lane": lane,
            "provenance": provenance}


def silo_row(key="record", **kwargs):
    kwargs.setdefault("lane", "share-alike-silo")
    kwargs.setdefault("source", "english-wiktionary")
    kwargs.setdefault("license", "CC-BY-SA-4.0")
    kwargs.setdefault("attribution",
                      "Wiktionary contributors, CC BY-SA 4.0")
    return row(key=key, **kwargs)


def log_entry(key="yeet", field="register", **overrides):
    entry = {"key": key, "field": field,
             "fact": "labeled informal; stressed on syllable 1",
             "reference": "Merriam-Webster", "date": "2026-12-28",
             "verifier": "editor-1", "glossOriginal": True,
             "expressionCopied": False}
    entry.update(overrides)
    return entry


class LicenseClassification(unittest.TestCase):
    def lane(self, license_text):
        return dc.classify_license(license_text)[0]

    def reason(self, license_text):
        return dc.classify_license(license_text)[1]

    def test_permissive_allowlist(self):
        for license_text in ["PD", "Public Domain", "CC0-1.0", "MIT",
                             "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0",
                             "CC BY 4.0", "CC-BY-3.0", "WordNet"]:
            self.assertEqual(self.lane(license_text), "permissive",
                             license_text)

    def test_share_alike_goes_to_silo(self):
        for license_text in ["CC-BY-SA-4.0", "cc by-sa 3.0", "GFDL-1.3"]:
            self.assertEqual(self.lane(license_text), "share-alike-silo",
                             license_text)

    def test_original_and_user(self):
        self.assertEqual(self.lane("VersoPad-Original"), "original")
        self.assertEqual(self.lane("User-Local"), "user-local")

    def test_gpl_family_rejected_everywhere(self):
        for license_text in ["GPL-3.0", "GPLv2", "AGPL-3.0-only",
                             "LGPL-2.1", "GPL-3.0-or-later"]:
            self.assertIsNone(self.lane(license_text), license_text)
            self.assertIn("GPL", self.reason(license_text))

    def test_nc_rejected_including_nc_sa(self):
        for license_text in ["CC-BY-NC-4.0", "CC-BY-NC-SA-4.0",
                             "CC BY-NC 3.0"]:
            self.assertIsNone(self.lane(license_text), license_text)
            self.assertIn("non-commercial", self.reason(license_text))

    def test_study_only_and_unknown_rejected_fail_closed(self):
        for license_text in ["study-only", "reference-only",
                             "proprietary", "all rights reserved",
                             "Some-Custom-License-1.0", "", None]:
            self.assertIsNone(self.lane(license_text), license_text)

    def test_compound_and_takes_most_restrictive(self):
        # Wiktionary dual terms: both share-alike, silo.
        self.assertEqual(self.lane("CC-BY-SA-4.0 AND GFDL-1.3"),
                         "share-alike-silo")
        self.assertEqual(self.lane("MIT + CC-BY-4.0"), "permissive")
        # An NC/GPL component poisons an AND compound.
        self.assertIsNone(self.lane("MIT AND GPL-3.0"))
        self.assertIsNone(self.lane("CC-BY-4.0 AND CC-BY-NC-4.0"))

    def test_compound_or_takes_least_restrictive_allowed(self):
        self.assertEqual(self.lane("GPL-3.0 OR MIT"), "permissive")
        self.assertEqual(self.lane("CC-BY-SA-4.0 OR CC-BY-4.0"),
                         "permissive")
        self.assertIsNone(self.lane("GPL-3.0 OR CC-BY-NC-4.0"))

    def test_mixed_and_or_rejected_as_ambiguous(self):
        self.assertIsNone(self.lane("MIT AND CC-BY-4.0 OR GPL-3.0"))


class RowValidation(unittest.TestCase):
    def errors(self, candidate):
        return dc.validate_row(candidate, 0)

    def test_valid_row_passes(self):
        self.assertEqual(self.errors(row()), [])
        self.assertEqual(self.errors(silo_row()), [])

    def test_provenance_keys_all_required(self):
        for missing in ("source", "license", "era", "school"):
            candidate = row()
            del candidate["provenance"][missing]
            self.assertTrue(
                any(f"provenance.{missing}" in e
                    for e in self.errors(candidate)), missing)

    def test_era_school_may_be_null_but_not_empty_or_absent(self):
        self.assertEqual(self.errors(row(era=None, school=None)), [])
        self.assertTrue(self.errors(row(era="")))
        self.assertTrue(self.errors(row(school="  ")))

    def test_share_alike_in_permissive_rejected(self):
        candidate = silo_row(lane="permissive")
        errors = self.errors(candidate)
        self.assertTrue(any("share-alike" in e and "permissive" in e
                            for e in errors), errors)
        # Also in original/user lanes: silo is the only home.
        for lane in ("original", "user-local"):
            self.assertTrue(self.errors(silo_row(lane=lane)), lane)

    def test_lane_license_mismatch_rejected_not_relabeled(self):
        self.assertTrue(self.errors(row(lane="original")))
        self.assertTrue(self.errors(row(
            lane="permissive", license="VersoPad-Original",
            source="versopad-authored")))
        self.assertTrue(self.errors(row(
            lane="permissive", license="User-Local", source="user")))

    def test_lane_aliases_normalize(self):
        self.assertEqual(self.errors(silo_row(lane="sa-silo")), [])
        self.assertEqual(self.errors(row(
            lane="user", license="User-Local", source="user")), [])

    def test_study_only_source_rejected_whatever_license_claimed(self):
        for source in ["Oxford English Dictionary", "Merriam-Webster",
                       "Cambridge Dictionary", "Green's Dictionary of Slang",
                       "Urban Dictionary", "Wikipedia", "OpenStax"]:
            candidate = row(source=source, license="MIT")
            self.assertTrue(
                any("study-only" in e for e in self.errors(candidate)),
                source)

    def test_webster_1913_pd_is_not_merriam(self):
        self.assertEqual(self.errors(row(
            source="webster-1913", license="PD")), [])

    def test_gpl_and_nc_rows_rejected_in_every_lane(self):
        for lane in dc.LANES:
            self.assertTrue(self.errors(row(lane=lane, license="GPL-3.0")),
                            lane)
            self.assertTrue(
                self.errors(row(lane=lane, license="CC-BY-NC-SA-4.0",
                                attribution="x")), lane)

    def test_cc_by_requires_attribution(self):
        candidate = row(source="open-english-wordnet", license="CC-BY-4.0")
        self.assertTrue(any("attribution" in e
                            for e in self.errors(candidate)))
        candidate["provenance"]["attribution"] = "OEWN, CC BY 4.0"
        self.assertEqual(self.errors(candidate), [])

    def test_shape_errors(self):
        self.assertTrue(self.errors({"key": "x"}))
        self.assertTrue(self.errors(row(value=None)))
        self.assertTrue(self.errors(row(value="")))
        self.assertTrue(self.errors(row(lane="everywhere")))
        self.assertTrue(self.errors(row(confidence=1.5)))
        self.assertTrue(self.errors(row(method="guessed")))
        self.assertTrue(self.errors(row(lastVerified="28/12/2026")))
        self.assertEqual(self.errors(row(confidence=0.9,
                                         method="attested",
                                         lastVerified="2026-12-28")), [])


class Compilation(unittest.TestCase):
    def test_lanes_physically_separated_and_manifest(self):
        compiled = dc.compile_rows([
            row(),
            silo_row(),
            row(key="yeet", field="gloss", value="original gloss",
                lane="original", source="versopad-authored",
                license="VersoPad-Original", era="2020s",
                school="slang-lexicon"),
            row(key="myword", field="gloss", value="mine", lane="user",
                source="user", license="User-Local", era=None,
                school=None),
        ])
        manifest = compiled["manifest"]
        self.assertEqual(manifest["totalRows"], 4)
        for lane in dc.LANES:
            self.assertEqual(manifest["lanes"][lane]["rowCount"], 1, lane)
            self.assertEqual(
                manifest["lanes"][lane]["sha256"],
                dc.sha256_hex(compiled["artifacts"][lane]))
        self.assertFalse(manifest["lanes"]["user-local"]["ship"])
        self.assertTrue(manifest["lanes"]["share-alike-silo"]["ship"])
        # The silo row is in the silo artifact only.
        self.assertIn(b"english-wiktionary",
                      compiled["artifacts"]["share-alike-silo"])
        self.assertNotIn(b"english-wiktionary",
                         compiled["artifacts"]["permissive"])
        # Attribution is generated from provenance, silo included.
        self.assertIn("[share-alike-silo] english-wiktionary",
                      compiled["attribution"])
        self.assertIn("Wiktionary contributors", compiled["attribution"])

    def test_any_rejection_fails_whole_compile(self):
        with self.assertRaises(dc.CompileError) as caught:
            dc.compile_rows([row(), silo_row(lane="permissive")])
        self.assertIn("share-alike", str(caught.exception))

    def test_deterministic_output_regardless_of_input_order(self):
        rows = [row(key="b-word"), row(key="a-word"), silo_row(key="c")]
        first = dc.compile_rows(rows)
        second = dc.compile_rows(list(reversed(rows)))
        self.assertEqual(first["artifacts"], second["artifacts"])
        self.assertEqual(first["manifest"], second["manifest"])

    def test_exact_duplicates_dropped_conflicts_kept_and_counted(self):
        compiled = dc.compile_rows([
            row(), row(),
            row(value="R IH0 K AO1 R D", source="other-open-source",
                license="MIT"),
        ])
        self.assertEqual(compiled["manifest"]["duplicatesDropped"], 1)
        self.assertEqual(compiled["manifest"]["conflicts"], 1)
        self.assertEqual(compiled["manifest"]["totalRows"], 2)


class GoldenWordSet(unittest.TestCase):
    def golden_rows(self):
        words = sorted({w for group in dc.GOLDEN_WORDS.values()
                        for w in group})
        return [row(key=word) for word in words]

    def test_coverage_passes_when_core_has_every_golden_word(self):
        compiled = dc.compile_rows(self.golden_rows(), check_golden=True)
        self.assertTrue(compiled["manifest"]["golden"]["ok"])

    def test_missing_golden_word_fails(self):
        with self.assertRaises(dc.CompileError) as caught:
            dc.compile_rows(self.golden_rows()[:-1], check_golden=True)
        self.assertIn("golden", str(caught.exception))

    def test_silo_only_word_does_not_satisfy_core(self):
        rows = self.golden_rows()
        moved = rows.pop()
        rows.append(silo_row(key=moved["key"]))
        report = dc.check_golden_word_set(dc.compile_rows(rows)["lanes"])
        self.assertFalse(report["ok"])
        self.assertIn(moved["key"], report["missing"])

    def test_field_expectations_asserted_exactly(self):
        lanes = dc.compile_rows([row()])["lanes"]
        ok = dc.check_golden_word_set(
            lanes, {"record": {"pronunciation": "R EH1 K ER0 D"}})
        self.assertTrue(ok["ok"])
        changed = dc.check_golden_word_set(
            lanes, {"record": {"pronunciation": "R IH0 K AO1 R D"}})
        self.assertFalse(changed["ok"])
        self.assertEqual(len(changed["mismatched"]), 1)
        absent = dc.check_golden_word_set(
            lanes, {"record": {"stress": "10"}})
        self.assertEqual(absent["missing"], ["record/stress"])


class CleanRoomLog(unittest.TestCase):
    def test_valid_entry_and_provenance_string(self):
        entry = log_entry()
        self.assertEqual(dc.validate_verification_entry(entry, 0), [])
        self.assertEqual(
            dc.verification_provenance_string(entry),
            "fact verified against Merriam-Webster, 2026-12-28; "
            "gloss original")

    def test_expression_fields_rejected(self):
        for field in ("definition", "example", "etymology", "citation"):
            entry = log_entry(**{field: "copied text"})
            self.assertTrue(dc.validate_verification_entry(entry, 0), field)

    def test_workflow_assertions_required(self):
        self.assertTrue(dc.validate_verification_entry(
            log_entry(glossOriginal=False), 0))
        self.assertTrue(dc.validate_verification_entry(
            log_entry(expressionCopied=True), 0))
        entry = log_entry()
        del entry["glossOriginal"]
        self.assertTrue(dc.validate_verification_entry(entry, 0))

    def test_fact_note_length_capped_and_date_checked(self):
        self.assertTrue(dc.validate_verification_entry(
            log_entry(fact="x" * (dc.MAX_FACT_LENGTH + 1)), 0))
        self.assertTrue(dc.validate_verification_entry(
            log_entry(date="Dec 28 2026"), 0))

    def test_log_round_trip_canonical(self):
        entries = [log_entry(key="b"), log_entry(key="a")]
        rendered = dc.render_verification_log(entries)
        parsed = dc.parse_verification_log(rendered.decode("utf-8"))
        self.assertEqual([e["key"] for e in parsed], ["a", "b"])
        self.assertEqual(dc.render_verification_log(parsed), rendered)

    def test_clean_room_row_requires_matching_log_entry(self):
        candidate = row(key="yeet", field="register", value="informal",
                        lane="original", source="versopad-authored",
                        license="VersoPad-Original", method="clean-room")
        with self.assertRaises(dc.CompileError):
            dc.compile_rows([candidate], verification_log=[])
        compiled = dc.compile_rows([candidate],
                                   verification_log=[log_entry()])
        self.assertEqual(
            compiled["manifest"]["verificationLog"]["entries"], 1)


class Cli(unittest.TestCase):
    def test_cli_writes_separated_artifacts_and_rejects_cleanly(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            rows_path = tmp / "rows.jsonl"
            rows_path.write_text(
                "".join(json.dumps(r) + "\n"
                        for r in [row(), silo_row()]), encoding="utf-8")
            out = tmp / "out"
            self.assertEqual(
                dc.main([str(rows_path), "--out-dir", str(out)]), 0)
            self.assertTrue((out / "permissive.jsonl").is_file())
            self.assertTrue((out / "share-alike-silo.jsonl").is_file())
            manifest = json.loads(
                (out / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["totalRows"], 2)
            self.assertIn("english-wiktionary",
                          (out / "attribution.txt").read_text("utf-8"))

            bad_path = tmp / "bad.jsonl"
            bad_path.write_text(
                json.dumps(silo_row(lane="permissive")) + "\n",
                encoding="utf-8")
            bad_out = tmp / "bad-out"
            self.assertEqual(
                dc.main([str(bad_path), "--out-dir", str(bad_out)]), 1)
            self.assertFalse(bad_out.exists())  # nothing emitted


if __name__ == "__main__":
    unittest.main()

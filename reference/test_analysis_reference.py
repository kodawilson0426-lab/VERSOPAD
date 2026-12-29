#!/usr/bin/env python3
"""Tests for the VersoPad analysis reference (Lane 7).

Run: python3 -m unittest reference/test_analysis_reference.py
     (or python3 reference/test_analysis_reference.py)

The golden-vector tests pin the checked-in JSON to the reference output;
the hand-computed tests pin the reference itself to docs/CONTRACT.md
semantics, so regenerating vectors cannot silently bless a regression.
"""

import json
import math
import unittest
from pathlib import Path

import analysis_reference as ref

HERE = Path(__file__).parent
DICTIONARY = ref.load_dictionary(HERE / "fixture_dictionary.tsv")


def kinds(result):
    return [(line["rhymeGroup"], line["rhymeKind"]) for line in result["lines"]]


class GoldenVectors(unittest.TestCase):
    def test_v1_vectors_match_reference(self):
        on_disk = json.loads((HERE / "golden_vectors.json").read_text("utf-8"))
        self.assertEqual(on_disk, ref.build_vectors())

    def test_v2_vectors_match_reference(self):
        on_disk = json.loads((HERE / "golden_vectors_v2.json").read_text("utf-8"))
        self.assertEqual(on_disk, ref.build_vectors_v2(DICTIONARY))

    def test_v2_case_names_unique(self):
        names = [case["name"] for case in ref.VECTOR_V2_CASES]
        self.assertEqual(len(names), len(set(names)))


class DictionaryParsing(unittest.TestCase):
    def test_fixture_loads(self):
        self.assertIn("cat", DICTIONARY)
        self.assertNotIn("yeet", DICTIONARY)  # unknown slang stays unknown
        self.assertEqual(len(DICTIONARY["can"]), 2)  # alternate kept, in order
        self.assertEqual(DICTIONARY["can"][0], ("K", "AE1", "N"))

    def test_malformed_lines_skipped_never_fatal(self):
        parsed = ref.parse_dictionary(
            "\ufeff# comment\r\n"
            "cat\tK AE1 T\r\n"
            "no-tab-here\n"
            "bad\tK ZZ9 T\n"
            "novowel\tK T\n"
            "\n"
            "CAT\tK AE1 T\n"  # duplicate pronunciation stored once
            "dog\tD AO1 G\n"
        )
        self.assertEqual(sorted(parsed), ["cat", "dog"])
        self.assertEqual(parsed["cat"], [("K", "AE1", "T")])

    def test_empty_dictionary_is_unloaded(self):
        self.assertEqual(ref.parse_dictionary(""), {})
        self.assertEqual(ref.parse_dictionary("junk\nmore junk\n"), {})


class PronunciationValidation(unittest.TestCase):
    def test_valid_forms_normalize(self):
        self.assertEqual(ref.parse_pronunciation("k ae1 t"), ("K", "AE1", "T"))
        self.assertEqual(ref.parse_pronunciation("K AE T"), ("K", "AE0", "T"))

    def test_invalid_forms_rejected(self):
        for bad in ["", "K T", "K AE3 T", "K1 AE1 T", "K AE1 ZZ", None, 42]:
            self.assertIsNone(ref.parse_pronunciation(bad), bad)


class RhymeKinds(unittest.TestCase):
    def kind(self, a, b):
        return ref.rhyme_kind_between(
            ref.parse_pronunciation(a), ref.parse_pronunciation(b))

    def test_contract_kinds(self):
        self.assertEqual(self.kind("K AE1 T", "HH AE1 T"), "perfect")
        self.assertEqual(
            self.kind("AH2 N B AH0 L IY1 V AH0 B AH0 L",
                      "K AH0 N S IY1 V AH0 B AH0 L"), "multisyllabic")
        self.assertEqual(self.kind("K AE1 T", "K AE1 S T"), "slant")
        self.assertEqual(self.kind("AO1 R AH0 N JH", "S T AO1 R AH0 JH"),
                         "slant")
        self.assertEqual(self.kind("K AE1 T", "K AE1 N"), "assonance")
        self.assertEqual(self.kind("L AH1 V", "M UW1 V"), "none")
        # Both end in a vowel, stressed vowel equal, tails differ: slant.
        self.assertEqual(self.kind("S IY1", "B IY1 T AH0"), "slant")
        # Stress digits do not break a perfect tail.
        self.assertEqual(self.kind("K AE2 T", "B AE0 T"), "perfect")


class AnalysisV2(unittest.TestCase):
    def analyze(self, text, **kwargs):
        kwargs.setdefault("dictionary", DICTIONARY)
        return ref.analyze_text_v2(text, **kwargs)

    def test_perfect_group_and_stress(self):
        result = self.analyze("the cat\nmy hat")
        self.assertEqual(result["schemaVersion"], 2)
        self.assertTrue(result["dictionaryLoaded"])
        self.assertEqual(result["rhymeGroupCount"], 1)
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])
        self.assertEqual([l["stress"] for l in result["lines"]], ["01", "11"])
        self.assertEqual([l["endWord"] for l in result["lines"]],
                         ["cat", "hat"])

    def test_strictness_gates_and_boundaries(self):
        self.assertEqual(kinds(self.analyze("cat\ncast", strictness=0.85)),
                         [(-1, "none"), (-1, "none")])
        self.assertEqual(kinds(self.analyze("cat\ncast", strictness=0.5)),
                         [(0, "slant"), (0, "slant")])
        self.assertEqual(kinds(self.analyze("cat\ncan", strictness=0.5)),
                         [(-1, "none"), (-1, "none")])
        self.assertEqual(kinds(self.analyze("cat\ncan", strictness=0.49)),
                         [(0, "assonance"), (0, "assonance")])
        # Clamping and NaN-as-default.
        self.assertEqual(kinds(self.analyze("cat\ncan", strictness=7)),
                         [(-1, "none"), (-1, "none")])
        self.assertEqual(kinds(self.analyze("cat\ncast",
                                            strictness=math.nan)),
                         [(0, "slant"), (0, "slant")])

    def test_unknown_word_estimated_fallback(self):
        result = self.analyze("yeet\nbeat")
        self.assertEqual(result["lines"][0]["estimated"], True)
        self.assertEqual(result["lines"][0]["stress"], "0")
        self.assertEqual(result["lines"][0]["syllables"], 1)
        self.assertEqual(kinds(result), [(-1, "none"), (-1, "none")])
        # Repeated unknown end words still never group.
        self.assertEqual(self.analyze("yeet\nyeet")["rhymeGroupCount"], 0)

    def test_no_dictionary_fallback(self):
        result = ref.analyze_text_v2("the cat\nmy hat", dictionary=None)
        self.assertFalse(result["dictionaryLoaded"])
        self.assertEqual([l["stress"] for l in result["lines"]], ["00", "00"])
        self.assertTrue(all(l["estimated"] for l in result["lines"]))
        self.assertEqual(result["rhymeGroupCount"], 0)
        # Syllable counts still match the M0 heuristic.
        self.assertEqual(result["totalSyllables"],
                         ref.analyze_text("the cat\nmy hat")["totalSyllables"])

    def test_overrides_win_and_invalid_ignored(self):
        result = self.analyze("yeet\nbeat", overrides={"yeet": "Y IY1 T"})
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])
        self.assertFalse(result["lines"][0]["estimated"])
        result = self.analyze("cat\nhat", overrides={"cat": "not arpabet"})
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])

    def test_multisyllabic_stress_from_first_pronunciation(self):
        result = self.analyze("unbelievable")
        line = result["lines"][0]
        self.assertEqual((line["syllables"], line["stress"]), (5, "20100"))

    def test_empty_and_blank_lines(self):
        result = self.analyze("")
        self.assertEqual((result["lineCount"], result["lines"]), (0, []))
        result = self.analyze("cat\n\n...hat!")
        self.assertEqual(result["lines"][1]["endWord"], "")
        self.assertEqual(result["lines"][1]["stress"], "")
        self.assertFalse(result["lines"][1]["estimated"])
        self.assertEqual(kinds(result),
                         [(0, "perfect"), (-1, "none"), (0, "perfect")])


class SharedTailStrength(unittest.TestCase):
    """Lane J1: shared-tail strength mirrors TS sharedTailPhonemes."""

    def shared(self, a, b):
        return ref.shared_tail_phonemes(
            ref.parse_pronunciation(a), ref.parse_pronunciation(b))

    def test_known_cases(self):
        # Identical tails share the whole tail.
        self.assertEqual(self.shared("N AY1 T", "B R AY1 T"), 2)
        # shining/grinding: AY N from the start, IH NG from the end.
        self.assertEqual(
            self.shared("SH AY1 N IH0 NG", "G R AY1 N D IH0 NG"), 2)
        # cat/cast share only the stressed vowel from either end.
        self.assertEqual(self.shared("K AE1 T", "K AE1 S T"), 1)
        # cat/zattat share AE T from the start (slant, stronger).
        self.assertEqual(self.shared("K AE1 T", "Z AE1 T AH0 T"), 2)
        # send/bed share only EH (final D is not in send's tail run
        # from the start, and N breaks the run from the end).
        self.assertEqual(self.shared("S EH1 N D", "B EH1 D"), 1)
        # Stress digits are ignored.
        self.assertEqual(self.shared("K AE2 T", "B AE0 T"), 2)


class RhymeSearch(unittest.TestCase):
    def search(self, word, **kwargs):
        kwargs.setdefault("dictionary", DICTIONARY)
        return ref.rhyme_search(word, **kwargs)

    def words(self, result):
        return [r["word"] for r in result["results"]]

    def test_sort_kind_then_shared_tail_then_closeness_then_alpha(self):
        result = self.search("love")
        self.assertEqual(self.words(result), ["dove", "glove", "above"])
        self.assertTrue(all(r["score"] == 1 for r in result["results"]))
        self.assertNotIn("love", self.words(result))  # excludes self

    def test_unknown_query_empty_honest(self):
        result = self.search("yeet")
        self.assertEqual(result, {"results": [], "dictionaryLoaded": True})
        result = ref.rhyme_search("cat", dictionary=None)
        self.assertEqual(result, {"results": [], "dictionaryLoaded": False})

    def test_filters_and_limit(self):
        self.assertEqual(self.words(self.search("love", min_syllables=2)),
                         ["above"])
        self.assertEqual(
            self.words(self.search("cat", strictness=0.4, min_length=4)),
            ["flat", "cast", "last"])
        self.assertEqual(self.words(self.search("cat", limit=2)),
                         ["bat", "flat"])
        self.assertEqual(self.search("cat", limit=0)["results"], [])

    def test_override_query_and_candidate(self):
        result = self.search("yeet", overrides={"yeet": "Y IY1 T"})
        self.assertEqual(self.words(result), ["beat", "heat", "street",
                                              "least"])
        result = self.search("cat", strictness=0.9,
                             overrides={"can": "K AE1 T"})
        self.assertEqual(self.words(result), ["bat", "can", "flat", "hat"])

    def test_stronger_tail_first_within_kind(self):
        # Lane J1 known cases (also pinned as golden vectors).
        # Slant: zattat shares AE T (2), cast/last share 1; the
        # stronger tail wins over syllable closeness and spelling.
        result = self.search("cat", overrides={"zattat": "Z AE1 T AH0 T"})
        self.assertEqual(self.words(result),
                         ["bat", "flat", "hat", "zattat", "cast", "last"])
        # Assonance: zatta shares AE T (2), dictionary assonances
        # share AE (1); slant still ranks above all assonance even
        # though cast/last share less tail than zatta (kind
        # dominates strength).
        result = self.search("cat", strictness=0.4,
                             overrides={"zatta": "Z AE1 T AH0"})
        self.assertEqual(self.words(result),
                         ["bat", "flat", "hat", "cast", "last", "zatta",
                          "cab", "can", "cap", "tag"])
        # Multisyllabic before perfect at equal score 1, even when
        # the perfect candidate is alphabetically first and closer
        # in syllables (present's two pronunciations).
        result = self.search(
            "present",
            overrides={"asent": "AH0 S EH1 N T",
                       "zpresent": "AH0 K EH1 Z AH0 N T"})
        self.assertEqual(
            [(r["word"], r["kind"]) for r in result["results"]],
            [("zpresent", "multisyllabic"), ("asent", "perfect")])


class Wave6EdgeCases(unittest.TestCase):
    """Hand-computed expectations for the wave-6 golden additions.

    These pin the reference itself (heuristic syllable counts are the
    contract's, not linguistic truth), so regenerating the vectors
    cannot silently bless a change in either implementation.
    """

    def analyze(self, text, **kwargs):
        kwargs.setdefault("dictionary", DICTIONARY)
        return ref.analyze_text_v2(text, **kwargs)

    def test_syllable_heuristic_edges(self):
        expected = {
            # Consonant+le keeps a syllable; y+le does not.
            "aisle": 2, "eagle": 2, "style": 1, "syllable": 3,
            # y is a vowel and merges into adjacent vowel groups.
            "syzygy": 3, "yoyo": 1, "yyyy": 1, "rhythm": 1,
            # -ed/-es after a vowel still subtracts (minimum 1).
            "dyed": 1, "agreed": 1, "babies": 1, "goes": 1,
            # Vowel hiatus is one group; silent-e still subtracts.
            "canoe": 1, "recipe": 2, "poem": 1, "science": 1,
            # Apostrophes drop out before counting.
            "o'clock": 2, "ma'am": 1, "y'all": 1,
        }
        for word, syllables in expected.items():
            self.assertEqual(ref.count_syllables(word), syllables, word)
        # Digits and underscores split words.
        result = ref.analyze_text("abc123def under_score")
        self.assertEqual((result["wordCount"], result["totalSyllables"]),
                         (4, 5))

    def test_transitive_grouping_and_tail_edges(self):
        # cat-can assonance + can-sun perfect (alternate) union all
        # three lines; cat/sun alone would not rhyme.
        result = self.analyze("cat\ncan\nsun", strictness=0.4)
        self.assertEqual(result["rhymeGroupCount"], 1)
        self.assertEqual(kinds(result), [(0, "assonance"), (0, "perfect"),
                                         (0, "perfect")])
        # No primary stress: tail from the last vowel.
        result = self.analyze(
            "zalpha\nzbeta",
            overrides={"zalpha": "AE2 L F AH0", "zbeta": "B AH0"})
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])
        self.assertEqual([l["stress"] for l in result["lines"]],
                         ["20", "0"])
        # Both end in a vowel, stressed vowel equal, tails differ.
        result = self.analyze("see\nbeeta",
                              overrides={"beeta": "B IY1 T AH0"})
        self.assertEqual(kinds(result), [(0, "slant"), (0, "slant")])
        # Heteronym stress from the first pronunciation; best kind
        # across alternates for the identical-word match.
        result = self.analyze("present\npresent")
        self.assertEqual([l["stress"] for l in result["lines"]],
                         ["10", "10"])
        self.assertEqual(kinds(result), [(0, "multisyllabic")] * 2)

    def test_override_and_strictness_edges(self):
        # Key normalization + lenient pronunciation parsing; the
        # missing stress digit means stress "0".
        result = self.analyze("yeet\nbeat",
                              overrides={"'YEET'": "  y iy t "})
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])
        self.assertEqual(result["lines"][0]["stress"], "0")
        self.assertFalse(result["lines"][0]["estimated"])
        # No-vowel override ignored, dictionary still applies.
        result = self.analyze("cat\nhat", overrides={"cat": "K T"})
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])
        # Strictness clamps into [0, 1].
        self.assertEqual(kinds(self.analyze("cat\ncast", strictness=1.5)),
                         [(-1, "none"), (-1, "none")])
        self.assertEqual(kinds(self.analyze("cat\ncan", strictness=-0.5)),
                         [(0, "assonance"), (0, "assonance")])
        # Unknown multisyllable fallback: one '0' per heuristic
        # syllable, and the line still groups on its known end word.
        result = self.analyze("syzygy cat\nhat")
        self.assertEqual((result["lines"][0]["syllables"],
                          result["lines"][0]["stress"],
                          result["lines"][0]["estimated"]),
                         (4, "0001", True))
        self.assertEqual(kinds(result), [(0, "perfect"), (0, "perfect")])

    def test_search_edges(self):
        def words(result):
            return [r["word"] for r in result["results"]]

        # Outer apostrophes normalize away; whitespace does not trim.
        self.assertEqual(words(ref.rhyme_search("'CAT'",
                                                dictionary=DICTIONARY)),
                         ["bat", "flat", "hat", "cast", "last"])
        self.assertEqual(ref.rhyme_search("cat ", dictionary=DICTIONARY),
                         {"results": [], "dictionaryLoaded": True})
        self.assertEqual(
            ref.rhyme_search("cat", dictionary=DICTIONARY,
                             limit=-3)["results"], [])
        self.assertEqual(
            ref.rhyme_search("cat", dictionary=DICTIONARY, min_syllables=3,
                             max_syllables=1)["results"], [])
        # Query override replaces all alternates (can loses run/sun).
        self.assertEqual(
            ref.rhyme_search("can", dictionary=DICTIONARY,
                             overrides={"can": "K AE1 N"})["results"], [])
        # Candidate override changes kind/syllables/stress in results.
        result = ref.rhyme_search("cat", dictionary=DICTIONARY,
                                  strictness=0.4,
                                  overrides={"hat": "HH AE1 T AH0"})
        self.assertEqual(words(result),
                         ["bat", "flat", "cast", "last", "hat",
                          "cab", "can", "cap", "tag"])
        hat = result["results"][4]
        self.assertEqual((hat["kind"], hat["syllables"], hat["stress"]),
                         ("assonance", 2, "10"))


if __name__ == "__main__":
    unittest.main()

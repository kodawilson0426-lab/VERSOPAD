// VersoPad native analysis core — public API.
//
// Implements the analysis contract in docs/CONTRACT.md: the M0 v1
// heuristic analysis (analyzeText/toJson, unchanged) plus the M1 v2
// dictionary-backed analysis and rhyme engine (setDictionary,
// analyzeTextV2, rhymeSearch). The Python reference implementation
// must produce identical results for the same input (golden vectors
// compare parsed JSON); semantics decisions are documented in
// docs/lanes/L2-cpp-rhyme.md.
//
// Original C++17, no external dependencies, no locale dependence:
// all character classification is explicit ASCII range checks, so
// results are deterministic on every platform and locale.
//
// Input text is UTF-8. charCount counts Unicode code points
// (UTF-8 leading bytes). Invalid UTF-8 bytes are counted
// deterministically (each non-continuation byte counts once) and
// passed through unchanged in line text; well-formed input — the
// only kind the JNI bridge produces — matches Python len(str).
#pragma once

#include <cstddef>
#include <map>
#include <optional>
#include <string>
#include <vector>

namespace versopad {

// Analysis of one line (lines are split on '\n'; see analyzeText).
struct LineAnalysis {
    std::size_t index = 0;     // 0-based position in the text
    std::string text;          // line content, without the '\n'
    std::size_t wordCount = 0; // words in this line
    std::size_t syllables = 0; // estimated syllables in this line
};

// Analysis of a whole text. Field order mirrors the JSON contract.
struct TextAnalysis {
    std::size_t lineCount = 0;
    std::size_t wordCount = 0;
    std::size_t charCount = 0; // Unicode code points in the full text
    std::size_t totalSyllables = 0;
    std::vector<LineAnalysis> lines;
};

// Analyze UTF-8 text per the contract:
//  - Lines split on '\n'. A trailing '\n' does not create an extra
//    empty line. Empty text has 0 lines and all counts 0.
//    (So "\n" is 1 empty line and "a\n\n" is lines "a" and "".)
//  - No CRLF normalization: a '\r' stays part of its line's text.
//  - Words are maximal runs of [A-Za-z'] containing at least one
//    letter (so "don't" is one word and "'''" is not a word).
TextAnalysis analyzeText(const std::string& textUtf8);

// Serialize an analysis to the contract JSON shape:
// {"schemaVersion":1,"lineCount":N,"wordCount":N,"charCount":N,
//  "totalSyllables":N,"lines":[{"index":N,"text":"...",
//  "wordCount":N,"syllables":N},...]}
// Compact (no insignificant whitespace). Strings are escaped per
// JSON rules (quote, backslash, \b \f \n \r \t, other control
// characters as \u00XX); UTF-8 bytes pass through unchanged.
std::string toJson(const TextAnalysis& analysis);

// Convenience: analyzeText + toJson. This is the entry point the
// JNI bridge calls.
std::string analyzeTextJson(const std::string& textUtf8);

// Estimated syllables for one word, per the contract heuristic:
// lowercase, keep a-z only (apostrophes and anything else dropped);
// empty -> 0; length <= 3 -> 1; otherwise count vowel groups
// (maximal runs of [aeiouy]) and apply the silent-e / -ed / -es
// adjustments, with a minimum of 1. Exposed for host tests.
int countSyllablesInWord(const std::string& word);

// Number of Unicode code points in a UTF-8 string. Exposed for
// host tests.
std::size_t countCodePoints(const std::string& utf8);

// ------------------------------------------------------------------
// M1 v2: dictionary-backed analysis + rhyme engine.
// ------------------------------------------------------------------

// Rhyme classification between two pronunciations (contract M1
// addendum). Rank order for "best kind": Multisyllabic > Perfect >
// Slant > Assonance > None.
enum class RhymeKind { None, Assonance, Slant, Perfect, Multisyllabic };

// Contract JSON name: "none" | "assonance" | "slant" | "perfect" |
// "multisyllabic".
const char* rhymeKindName(RhymeKind kind);

// rhymeSearch score for a kind: perfect/multisyllabic 1, slant
// 0.75, assonance 0.55, none 0.
double rhymeKindScore(RhymeKind kind);

// Strictness gate (contract): >= 0.85 perfect/multisyllabic only;
// >= 0.5 adds slant; < 0.5 adds assonance. Strictness is clamped to
// [0,1] (NaN counts as the 0.7 default) before gating.
bool rhymeKindAllowed(RhymeKind kind, double strictness);

// One pronunciation: normalized ARPABET tokens (uppercase; vowels
// carry a stress digit 0/1/2, consonants never do), e.g.
// {"K","AE1","T"}. syllables = vowel count (>= 1 for any valid
// pronunciation); stress = one digit per syllable, e.g. "10".
struct Pronunciation {
    std::vector<std::string> phonemes;
    int syllables = 0;
    std::string stress;
};

// Parse and validate an ARPABET pronunciation string such as
// "K AE1 T". Tokens are whitespace-separated and case-insensitive.
// A token is a known ARPABET phoneme (15 vowels, 24 consonants);
// vowels may carry one stress digit 0/1/2 (missing digit = 0),
// consonants must not carry a digit. The pronunciation must contain
// at least one vowel and at most 64 phonemes. On success returns
// true and fills `out` with normalized tokens; on failure returns
// false and leaves `out` unchanged. Never throws on bad input
// (allocation failure aside). This is the validation rule for user
// overrides and dictionary lines alike.
bool parsePronunciation(const std::string& text, Pronunciation& out);

// Convenience: parsePronunciation validity only.
bool isValidPronunciation(const std::string& text);

// Ungated rhyme classification between two pronunciations.
// Rhyme tail = phonemes from the last primary-stressed vowel (else
// the last vowel) to the end; stress digits are ignored in all
// comparisons except choosing the tail start. Perfect: tails
// identical (base phonemes). Multisyllabic: perfect and the tail
// spans more than one vowel. Slant: tail-start vowel equal and
// (final consonants equal, or both pronunciations end in a vowel)
// but tails differ. Assonance: tail-start vowel equal only.
RhymeKind rhymeKindBetween(const Pronunciation& a, const Pronunciation& b);

// Word normalization for dictionary/override lookup and endWord:
// ASCII-lowercase, strip leading/trailing apostrophes (internal
// apostrophes kept, so "don't" stays "don't"). Input is expected to
// be a word token ([A-Za-z'] run); other bytes pass through
// lowercased only if A-Z.
std::string normalizeWord(const std::string& word);

// Result of loading a dictionary.
struct DictionaryStats {
    bool loaded = false; // at least one valid entry stored
    std::size_t wordCount = 0;
    std::size_t pronunciationCount = 0;
    std::size_t skippedLines = 0; // malformed/capped lines not stored
};

// Replace the global dictionary with the parsed contents of
// `tsvBytes`: UTF-8 lines "word<TAB>PHONEME PHONEME..." (ARPABET,
// stress digits on vowels), alternate pronunciations as repeated
// lines. Robust by contract: never crashes on bad data. Blank lines
// and '#' comment lines are ignored; a UTF-8 BOM and CRLF endings
// are tolerated; malformed lines (no tab, bad word, invalid
// phoneme, no vowel, over length caps) are skipped and counted.
// Words are normalized (lowercase, outer apostrophes stripped);
// duplicate pronunciations for a word are stored once; at most 16
// pronunciations per word are kept. If no valid entry remains, the
// dictionary is unloaded (dictionaryLoaded() == false) and analysis
// falls back to the M0 heuristic. Thread-safe: the new dictionary
// is swapped in atomically; concurrent analyses keep using the
// previous one until they finish.
DictionaryStats setDictionary(const std::string& tsvBytes);

// True if a dictionary with at least one entry is currently loaded.
bool dictionaryLoaded();

// Stats of the currently loaded dictionary (all zero / not loaded
// if none).
DictionaryStats dictionaryStats();

// Unload the dictionary (tests, error recovery).
void clearDictionary();

// User pronunciation overrides: word -> ARPABET string. Keys are
// normalized like dictionary words; entries whose phoneme string
// fails parsePronunciation are ignored (never an error), so stored
// overrides can never brick analysis. Overrides win over the
// dictionary and provide a single pronunciation (no alternates).
using Overrides = std::map<std::string, std::string>;

// All pronunciations for a word: the override if a valid one
// exists, else every dictionary pronunciation in file order (first
// is the primary used for syllables/stress), else empty.
std::vector<Pronunciation> pronunciationsFor(const std::string& word,
                                             const Overrides& overrides);

struct AnalyzeOptions {
    double strictness = 0.7; // clamped to [0,1]; NaN -> 0.7
    Overrides overrides;
};

// One line of v2 analysis. Field order mirrors the JSON contract.
struct LineAnalysisV2 {
    std::size_t index = 0;
    std::string text;
    std::size_t wordCount = 0;
    std::size_t syllables = 0;
    std::string endWord; // normalized last word, "" if the line has none
    // One stress digit per syllable for the whole line, words in
    // order concatenated; heuristic (unknown) words contribute one
    // '0' per estimated syllable.
    std::string stress;
    bool estimated = false; // any word fell back to the heuristic
    int rhymeGroup = -1;    // -1 = none, else stable group id
    RhymeKind rhymeKind = RhymeKind::None;
};

struct TextAnalysisV2 {
    bool dictionaryLoaded = false;
    std::size_t lineCount = 0;
    std::size_t wordCount = 0;
    std::size_t charCount = 0;
    std::size_t totalSyllables = 0;
    std::size_t rhymeGroupCount = 0;
    std::vector<LineAnalysisV2> lines;
};

// V2 analysis. Line/word/char counts are identical to M0. Per word,
// syllables/stress come from the first pronunciation (override
// wins); unknown words use the M0 heuristic with stress 0s and mark
// the line estimated. Rhyme groups form among lines whose end word
// has a pronunciation: pairwise best kind across alternate
// pronunciations, gated by strictness, unioned transitively. Only
// groups of >= 2 lines get an id, assigned in order of first
// occurrence; a line's rhymeKind is the best gated kind connecting
// it to any other line in its group. Lines with no end word or an
// unknown end word get rhymeGroup -1 / kind none.
TextAnalysisV2 analyzeTextV2(const std::string& textUtf8,
                             const AnalyzeOptions& options);

// Contract JSON v2:
// {"schemaVersion":2,"dictionaryLoaded":B,"lineCount":N,
//  "wordCount":N,"charCount":N,"totalSyllables":N,
//  "rhymeGroupCount":N,"lines":[{"index":N,"text":"...",
//  "wordCount":N,"syllables":N,"endWord":"...","stress":"...",
//  "estimated":B,"rhymeGroup":N,"rhymeKind":"..."},...]}
std::string toJsonV2(const TextAnalysisV2& analysis);

// Convenience: analyzeTextV2 + toJsonV2. JNI entry point.
std::string analyzeTextJsonV2(const std::string& textUtf8,
                              const AnalyzeOptions& options);

struct RhymeSearchOptions {
    double strictness = 0.7; // clamped to [0,1]; NaN -> 0.7
    long long limit = 50;    // <= 0 -> no results
    std::optional<long long> minSyllables;
    std::optional<long long> maxSyllables;
    std::optional<long long> minLength; // candidate word length (chars)
    std::optional<long long> maxLength;
    Overrides overrides;
};

struct RhymeCandidate {
    std::string word;
    int syllables = 0;    // first pronunciation (override wins)
    std::string stress;   // first pronunciation
    double score = 0.0;   // per rhymeKindScore
    RhymeKind kind = RhymeKind::None;
};

struct RhymeSearchResult {
    bool dictionaryLoaded = false;
    std::vector<RhymeCandidate> results;
};

// Rhyme search over the dictionary plus override words. The query
// word is normalized; its pronunciations come from a valid override
// or the dictionary (alternates included for matching). Unknown
// query word (no override, not in dictionary) -> empty results,
// never a guess. Candidates exclude the query word itself; kind is
// the best across pronunciation pairs, gated by strictness;
// syllable/length filters apply to the candidate's first
// pronunciation and normalized word length. Sort (lane J1): kind
// rank descending (multisyllabic > perfect > slant > assonance;
// subsumes score descending and splits the perfect/multisyllabic
// score-1.0 tie), then shared-tail strength descending (tail
// phonemes shared with the query, longer of the run from the tail
// start and the run from the word end, max over pairs achieving
// the best kind), then syllable closeness to the query's first
// pronunciation, then alphabetical. Deterministic regardless of
// dictionary file order.
RhymeSearchResult rhymeSearch(const std::string& word,
                              const RhymeSearchOptions& options);

// Contract JSON: {"results":[{"word":"...","syllables":N,
// "stress":"...","score":S,"kind":"..."},...],
// "dictionaryLoaded":B} with score emitted as 1, 0.75, or 0.55.
std::string rhymeSearchJson(const std::string& word,
                            const RhymeSearchOptions& options);

} // namespace versopad

// The two contract entry points are also visible unqualified so
// host tests and other lanes can call them without the namespace.
using versopad::analyzeTextJson;
using versopad::countSyllablesInWord;

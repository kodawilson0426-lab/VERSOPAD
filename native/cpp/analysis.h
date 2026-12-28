// VersoPad native analysis core — public API.
//
// Implements the analysis contract in docs/CONTRACT.md (v1) exactly:
// the Python reference implementation must produce identical results
// for the same input (golden vectors compare parsed JSON).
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

} // namespace versopad

// The two contract entry points are also visible unqualified so
// host tests and other lanes can call them without the namespace.
using versopad::analyzeTextJson;
using versopad::countSyllablesInWord;

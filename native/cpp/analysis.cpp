// VersoPad native analysis core — implementation.
// See analysis.h and docs/CONTRACT.md. Original code, C++17,
// no external dependencies, no locale dependence.
#include "analysis.h"

namespace versopad {
namespace {

// --- Character classification (explicit ASCII, locale-free) ---

bool isLetter(char c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z');
}

// Word characters per contract: [A-Za-z']
bool isWordChar(char c) { return isLetter(c) || c == '\''; }

// Vowels for the syllable heuristic: [aeiouy] (input is lowercase a-z).
bool isVowelLetter(char c) {
    return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u' ||
           c == 'y';
}

bool endsWith(const std::string& s, const char* suffix) {
    const std::size_t n = std::char_traits<char>::length(suffix);
    return s.size() >= n && s.compare(s.size() - n, n, suffix) == 0;
}

// --- Line splitting ---

// Split on '\n'. Empty text -> no lines. A trailing '\n' does not
// create an extra empty line (the final empty segment is dropped).
std::vector<std::string> splitLines(const std::string& text) {
    std::vector<std::string> lines;
    if (text.empty()) {
        return lines;
    }
    std::size_t start = 0;
    while (true) {
        const std::size_t pos = text.find('\n', start);
        if (pos == std::string::npos) {
            lines.push_back(text.substr(start));
            break;
        }
        lines.push_back(text.substr(start, pos - start));
        start = pos + 1;
    }
    if (text.back() == '\n') {
        lines.pop_back(); // trailing newline: no extra empty line
    }
    return lines;
}

// --- JSON writing ---

void appendJsonString(std::string& out, const std::string& value) {
    static const char* const kHex = "0123456789abcdef";
    out.push_back('"');
    for (const unsigned char c : value) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    out += "\\u00";
                    out.push_back(kHex[(c >> 4) & 0xF]);
                    out.push_back(kHex[c & 0xF]);
                } else {
                    // Printable ASCII, DEL, and UTF-8 bytes pass through.
                    out.push_back(static_cast<char>(c));
                }
                break;
        }
    }
    out.push_back('"');
}

void appendJsonField(std::string& out, const char* name,
                     std::size_t value) {
    out.push_back('"');
    out += name;
    out += "\":";
    out += std::to_string(value);
}

} // namespace

std::size_t countCodePoints(const std::string& utf8) {
    // Every byte that is not a UTF-8 continuation byte (10xxxxxx)
    // starts a new code point. Exact for well-formed UTF-8.
    std::size_t count = 0;
    for (const unsigned char c : utf8) {
        if ((c & 0xC0) != 0x80) {
            ++count;
        }
    }
    return count;
}

int countSyllablesInWord(const std::string& word) {
    // Normalize: lowercase, keep a-z only (drop apostrophes etc.).
    std::string w;
    w.reserve(word.size());
    for (const char c : word) {
        if (c >= 'A' && c <= 'Z') {
            w.push_back(static_cast<char>(c - 'A' + 'a'));
        } else if (c >= 'a' && c <= 'z') {
            w.push_back(c);
        }
    }
    if (w.empty()) {
        return 0;
    }
    if (w.size() <= 3) {
        return 1;
    }

    // 1. Count vowel groups: maximal runs of [aeiouy].
    int syllables = 0;
    bool inVowelGroup = false;
    for (const char c : w) {
        if (isVowelLetter(c)) {
            if (!inVowelGroup) {
                ++syllables;
                inVowelGroup = true;
            }
        } else {
            inVowelGroup = false;
        }
    }

    const std::size_t n = w.size(); // n >= 4 here

    // 2. Silent e: ends with 'e', unless consonant + "le"
    //    (i.e. not [^aeiouy]le$), which keeps its syllable.
    if (w.back() == 'e') {
        const bool consonantLe =
            w[n - 2] == 'l' && !isVowelLetter(w[n - 3]);
        if (!consonantLe) {
            --syllables;
        }
    }

    // 3. Past-tense -ed: silent unless preceded by 't' or 'd'
    //    ("walked" 1, "wanted" 2). Words ending in "ed" do not end
    //    in 'e', so this never conflicts with step 2.
    if (endsWith(w, "ed") && w[n - 3] != 't' && w[n - 3] != 'd') {
        --syllables;
    }

    // 4. Plural/3rd-person -es: silent unless preceded by s/x/z or
    //    part of "ches"/"shes" ("makes" 1, "boxes"/"watches" 2).
    if (endsWith(w, "es")) {
        const char before = w[n - 3];
        if (before != 's' && before != 'x' && before != 'z' &&
            !endsWith(w, "ches") && !endsWith(w, "shes")) {
            --syllables;
        }
    }

    // 5. Every word has at least one syllable.
    return syllables < 1 ? 1 : syllables;
}

TextAnalysis analyzeText(const std::string& textUtf8) {
    TextAnalysis result;
    result.charCount = countCodePoints(textUtf8);

    const std::vector<std::string> lines = splitLines(textUtf8);
    result.lines.reserve(lines.size());

    for (std::size_t i = 0; i < lines.size(); ++i) {
        LineAnalysis line;
        line.index = i;
        line.text = lines[i];

        // Scan maximal runs of [A-Za-z']; a run is a word only if
        // it contains at least one letter.
        const std::string& s = lines[i];
        std::size_t pos = 0;
        while (pos < s.size()) {
            if (!isWordChar(s[pos])) {
                ++pos;
                continue;
            }
            const std::size_t runStart = pos;
            bool hasLetter = false;
            while (pos < s.size() && isWordChar(s[pos])) {
                if (isLetter(s[pos])) {
                    hasLetter = true;
                }
                ++pos;
            }
            if (hasLetter) {
                ++line.wordCount;
                line.syllables += static_cast<std::size_t>(
                    countSyllablesInWord(
                        s.substr(runStart, pos - runStart)));
            }
        }

        result.wordCount += line.wordCount;
        result.totalSyllables += line.syllables;
        result.lines.push_back(std::move(line));
    }

    result.lineCount = result.lines.size();
    return result;
}

std::string toJson(const TextAnalysis& analysis) {
    std::string out;
    out.reserve(128 + analysis.lines.size() * 64);
    out.push_back('{');
    appendJsonField(out, "schemaVersion", 1);
    out.push_back(',');
    appendJsonField(out, "lineCount", analysis.lineCount);
    out.push_back(',');
    appendJsonField(out, "wordCount", analysis.wordCount);
    out.push_back(',');
    appendJsonField(out, "charCount", analysis.charCount);
    out.push_back(',');
    appendJsonField(out, "totalSyllables", analysis.totalSyllables);
    out += ",\"lines\":[";
    bool first = true;
    for (const LineAnalysis& line : analysis.lines) {
        if (!first) {
            out.push_back(',');
        }
        first = false;
        out.push_back('{');
        appendJsonField(out, "index", line.index);
        out += ",\"text\":";
        appendJsonString(out, line.text);
        out.push_back(',');
        appendJsonField(out, "wordCount", line.wordCount);
        out.push_back(',');
        appendJsonField(out, "syllables", line.syllables);
        out.push_back('}');
    }
    out += "]}";
    return out;
}

std::string analyzeTextJson(const std::string& textUtf8) {
    return toJson(analyzeText(textUtf8));
}

} // namespace versopad

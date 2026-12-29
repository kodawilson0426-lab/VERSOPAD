// VersoPad native analysis core — implementation.
// See analysis.h and docs/CONTRACT.md. Original code, C++17,
// no external dependencies, no locale dependence.
//
// Layout: M0 v1 heuristic analysis first (behavior frozen), then
// the M1 v2 dictionary/rhyme engine. The v2 code reuses the M0
// line splitting, word scanning rules, and syllable heuristic as
// its fallback, so counts never diverge between versions.
#include "analysis.h"

#include <algorithm>
#include <cstdint>
#include <memory>
#include <mutex>
#include <unordered_map>
#include <utility>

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

// ==================================================================
// M1 v2: dictionary-backed analysis + rhyme engine.
// ==================================================================

namespace {

// --- ARPABET phoneme table ---
//
// Vowels occupy ids [0, kVowelCount), consonants the rest, so
// "is vowel" is a range check. Order is fixed forever: ids are an
// internal representation only, never serialized.
constexpr const char* kPhonemeNames[] = {
    // Vowels (15)
    "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER",
    "EY", "IH", "IY", "OW", "OY", "UH", "UW",
    // Consonants (24)
    "B", "CH", "D", "DH", "F", "G", "HH", "JH", "K", "L", "M", "N",
    "NG", "P", "R", "S", "SH", "T", "TH", "V", "W", "Y", "Z", "ZH",
};
constexpr std::size_t kVowelCount = 15;
constexpr std::size_t kPhonemeCount =
    sizeof(kPhonemeNames) / sizeof(kPhonemeNames[0]);

bool isVowelId(std::uint8_t id) { return id < kVowelCount; }

// Allocation-free phoneme lookup by (chars, length): the
// dictionary parser runs this ~5x per line over ~130k lines at
// startup, so it is a switch on the first letter, not a hash map.
// Input must already be uppercase A-Z, length 1 or 2.
bool phonemeIdFor(const char* base, std::size_t length, std::uint8_t& id) {
    // Vowel ids 0-14, consonant ids 15-38, matching kPhonemeNames.
    if (length == 1) {
        switch (base[0]) {
            case 'B': id = 15; return true;
            case 'D': id = 17; return true;
            case 'F': id = 19; return true;
            case 'G': id = 20; return true;
            case 'K': id = 23; return true;
            case 'L': id = 24; return true;
            case 'M': id = 25; return true;
            case 'N': id = 26; return true;
            case 'P': id = 28; return true;
            case 'R': id = 29; return true;
            case 'S': id = 30; return true;
            case 'T': id = 32; return true;
            case 'V': id = 34; return true;
            case 'W': id = 35; return true;
            case 'Y': id = 36; return true;
            case 'Z': id = 37; return true;
            default: return false;
        }
    }
    if (length != 2) {
        return false;
    }
    const char a = base[0];
    const char b = base[1];
    switch (a) {
        case 'A':
            if (b == 'A') { id = 0; return true; }   // AA
            if (b == 'E') { id = 1; return true; }   // AE
            if (b == 'H') { id = 2; return true; }   // AH
            if (b == 'O') { id = 3; return true; }   // AO
            if (b == 'W') { id = 4; return true; }   // AW
            if (b == 'Y') { id = 5; return true; }   // AY
            return false;
        case 'C':
            if (b == 'H') { id = 16; return true; }  // CH
            return false;
        case 'D':
            if (b == 'H') { id = 18; return true; }  // DH
            return false;
        case 'E':
            if (b == 'H') { id = 6; return true; }   // EH
            if (b == 'R') { id = 7; return true; }   // ER
            if (b == 'Y') { id = 8; return true; }   // EY
            return false;
        case 'H':
            if (b == 'H') { id = 21; return true; }  // HH
            return false;
        case 'I':
            if (b == 'H') { id = 9; return true; }   // IH
            if (b == 'Y') { id = 10; return true; }  // IY
            return false;
        case 'J':
            if (b == 'H') { id = 22; return true; }  // JH
            return false;
        case 'N':
            if (b == 'G') { id = 27; return true; }  // NG
            return false;
        case 'O':
            if (b == 'W') { id = 11; return true; }  // OW
            if (b == 'Y') { id = 12; return true; }  // OY
            return false;
        case 'S':
            if (b == 'H') { id = 31; return true; }  // SH
            return false;
        case 'T':
            if (b == 'H') { id = 33; return true; }  // TH
            return false;
        case 'U':
            if (b == 'H') { id = 13; return true; }  // UH
            if (b == 'W') { id = 14; return true; }  // UW
            return false;
        case 'Z':
            if (b == 'H') { id = 38; return true; }  // ZH
            return false;
        default:
            return false;
    }
}

// Compact pronunciation: (phoneme id, stress) pairs. Stress is
// 0/1/2 for vowels, 0 for consonants. Invariant for stored
// pronunciations: at least one vowel.
struct CompactPron {
    std::vector<std::pair<std::uint8_t, std::uint8_t>> ph;

    bool operator==(const CompactPron& other) const {
        return ph == other.ph;
    }
    int syllables() const {
        int n = 0;
        for (const auto& p : ph) {
            if (isVowelId(p.first)) {
                ++n;
            }
        }
        return n;
    }
    std::string stressString() const {
        std::string s;
        for (const auto& p : ph) {
            if (isVowelId(p.first)) {
                s.push_back(static_cast<char>('0' + p.second));
            }
        }
        return s;
    }
};

// Robustness caps for untrusted dictionary/override data. Real
// CMUdict entries are far below all of these.
constexpr std::size_t kMaxPhonemesPerPron = 64;
constexpr std::size_t kMaxPronsPerWord = 16;
constexpr std::size_t kMaxWordLength = 128;
constexpr std::size_t kMaxDictionaryLineLength = 4096;

char asciiLower(char c) {
    return (c >= 'A' && c <= 'Z') ? static_cast<char>(c - 'A' + 'a') : c;
}
char asciiUpper(char c) {
    return (c >= 'a' && c <= 'z') ? static_cast<char>(c - 'a' + 'A') : c;
}

// Parse one ARPABET token ("K", "AE1", case-insensitive) from a
// slice, without allocating. Vowels may carry a stress digit 0/1/2
// (absent = 0); consonants must not.
bool parsePhonemeToken(const char* token, std::size_t length,
                       std::uint8_t& id, std::uint8_t& stress) {
    if (length == 0 || length > 3) {
        return false;
    }
    char base[2] = {'\0', '\0'};
    std::size_t baseLength = 0;
    stress = 0;
    bool hasDigit = false;
    for (std::size_t i = 0; i < length; ++i) {
        const char c = token[i];
        if (c >= '0' && c <= '9') {
            if (hasDigit || c > '2') {
                return false;
            }
            hasDigit = true;
            stress = static_cast<std::uint8_t>(c - '0');
        } else if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) {
            if (hasDigit || baseLength >= 2) {
                return false; // digit trails; base names are <= 2 chars
            }
            base[baseLength++] = asciiUpper(c);
        } else {
            return false;
        }
    }
    if (!phonemeIdFor(base, baseLength, id)) {
        return false;
    }
    if (!isVowelId(id) && hasDigit) {
        return false; // stress digits belong on vowels only
    }
    return true;
}

// Parse a whitespace-separated ARPABET slice into compact form.
bool parseCompactPron(const char* text, std::size_t length,
                      CompactPron& out) {
    CompactPron result;
    std::size_t pos = 0;
    bool hasVowel = false;
    const auto isSpace = [](char c) {
        return c == ' ' || c == '\t' || c == '\r' || c == '\n';
    };
    while (pos < length) {
        while (pos < length && isSpace(text[pos])) {
            ++pos;
        }
        if (pos >= length) {
            break;
        }
        const std::size_t start = pos;
        while (pos < length && !isSpace(text[pos])) {
            ++pos;
        }
        std::uint8_t id = 0;
        std::uint8_t stress = 0;
        if (!parsePhonemeToken(text + start, pos - start, id, stress)) {
            return false;
        }
        if (isVowelId(id)) {
            hasVowel = true;
        }
        result.ph.emplace_back(id, stress);
        if (result.ph.size() > kMaxPhonemesPerPron) {
            return false;
        }
    }
    if (!hasVowel) {
        return false; // syllables/stress/tail are undefined without one
    }
    out = std::move(result);
    return true;
}

bool parseCompactPron(const std::string& text, CompactPron& out) {
    return parseCompactPron(text.data(), text.size(), out);
}

Pronunciation toPublicPron(const CompactPron& compact) {
    Pronunciation pron;
    pron.phonemes.reserve(compact.ph.size());
    for (const auto& p : compact.ph) {
        std::string token = kPhonemeNames[p.first];
        if (isVowelId(p.first)) {
            token.push_back(static_cast<char>('0' + p.second));
        }
        pron.phonemes.push_back(std::move(token));
    }
    pron.syllables = compact.syllables();
    pron.stress = compact.stressString();
    return pron;
}

// --- Dictionary storage ---
//
// Immutable once built; setDictionary swaps the shared_ptr under a
// mutex so concurrent readers never see a half-parsed dictionary
// and never block for the duration of a search.
struct Dictionary {
    std::unordered_map<std::string, std::vector<CompactPron>> entries;
    DictionaryStats stats;
};

std::mutex& dictionaryMutex() {
    static std::mutex mutex;
    return mutex;
}

std::shared_ptr<const Dictionary>& dictionarySlot() {
    static std::shared_ptr<const Dictionary> slot;
    return slot;
}

std::shared_ptr<const Dictionary> currentDictionary() {
    std::lock_guard<std::mutex> lock(dictionaryMutex());
    return dictionarySlot();
}

// Valid dictionary word after normalization: [a-z0-9'-] with at
// least one letter. (Analysis tokens are [A-Za-z'], so entries with
// digits/hyphens are only reachable as rhymeSearch candidates.)
bool isValidDictionaryWord(const std::string& word) {
    if (word.empty() || word.size() > kMaxWordLength) {
        return false;
    }
    bool hasLetter = false;
    for (const char c : word) {
        if (c >= 'a' && c <= 'z') {
            hasLetter = true;
        } else if (!((c >= '0' && c <= '9') || c == '\'' || c == '-')) {
            return false;
        }
    }
    return hasLetter;
}

// Parsed, validated overrides: normalized word -> pronunciation.
// Invalid entries are dropped. std::map input iterates in key
// order, so if two keys normalize to the same word the later key
// in sorted order wins, deterministically.
std::unordered_map<std::string, CompactPron> parseOverrides(
    const Overrides& overrides) {
    std::unordered_map<std::string, CompactPron> parsed;
    for (const auto& entry : overrides) {
        const std::string word = normalizeWord(entry.first);
        if (!isValidDictionaryWord(word)) {
            continue;
        }
        CompactPron pron;
        if (parseCompactPron(entry.second, pron)) {
            parsed[word] = std::move(pron);
        }
    }
    return parsed;
}

// Pronunciations for a normalized word: override wins (single),
// else dictionary alternates in file order, else nullptr.
const std::vector<CompactPron>* lookupProns(
    const std::string& word, const Dictionary* dict,
    const std::unordered_map<std::string, CompactPron>& overrides,
    std::vector<CompactPron>& overrideScratch) {
    const auto oit = overrides.find(word);
    if (oit != overrides.end()) {
        overrideScratch.assign(1, oit->second);
        return &overrideScratch;
    }
    if (dict != nullptr) {
        const auto dit = dict->entries.find(word);
        if (dit != dict->entries.end()) {
            return &dit->second;
        }
    }
    return nullptr;
}

} // namespace

std::string normalizeWord(const std::string& word) {
    std::size_t begin = 0;
    std::size_t end = word.size();
    while (begin < end && word[begin] == '\'') {
        ++begin;
    }
    while (end > begin && word[end - 1] == '\'') {
        --end;
    }
    std::string out;
    out.reserve(end - begin);
    for (std::size_t i = begin; i < end; ++i) {
        out.push_back(asciiLower(word[i]));
    }
    return out;
}

bool parsePronunciation(const std::string& text, Pronunciation& out) {
    CompactPron compact;
    if (!parseCompactPron(text, compact)) {
        return false;
    }
    out = toPublicPron(compact);
    return true;
}

bool isValidPronunciation(const std::string& text) {
    CompactPron compact;
    return parseCompactPron(text, compact);
}

DictionaryStats setDictionary(const std::string& tsvBytes) {
    auto dict = std::make_shared<Dictionary>();
    DictionaryStats& stats = dict->stats;

    std::size_t pos = 0;
    // Tolerate a UTF-8 BOM.
    if (tsvBytes.size() >= 3 &&
        static_cast<unsigned char>(tsvBytes[0]) == 0xEF &&
        static_cast<unsigned char>(tsvBytes[1]) == 0xBB &&
        static_cast<unsigned char>(tsvBytes[2]) == 0xBF) {
        pos = 3;
    }

    // Rough line-count estimate so the hash table does not rehash
    // repeatedly while loading ~130k entries at startup.
    dict->entries.reserve(tsvBytes.size() / 16 + 16);

    while (pos <= tsvBytes.size()) {
        const std::size_t nl = tsvBytes.find('\n', pos);
        std::size_t lineEnd =
            (nl == std::string::npos) ? tsvBytes.size() : nl;
        const std::size_t lineBegin = pos;
        pos = (nl == std::string::npos) ? tsvBytes.size() + 1 : nl + 1;

        if (lineEnd > lineBegin && tsvBytes[lineEnd - 1] == '\r') {
            --lineEnd; // CRLF tolerance
        }
        // Blank lines and comments are ignored, not "skipped".
        bool blank = true;
        for (std::size_t i = lineBegin; i < lineEnd; ++i) {
            if (tsvBytes[i] != ' ' && tsvBytes[i] != '\t') {
                blank = false;
                break;
            }
        }
        if (blank || (lineEnd > lineBegin && tsvBytes[lineBegin] == '#')) {
            continue;
        }
        if (lineEnd - lineBegin > kMaxDictionaryLineLength) {
            ++stats.skippedLines;
            continue;
        }
        std::size_t tab = lineBegin;
        while (tab < lineEnd && tsvBytes[tab] != '\t') {
            ++tab;
        }
        if (tab == lineEnd) {
            ++stats.skippedLines;
            continue;
        }
        // Word field: trim surrounding spaces, then normalize.
        std::size_t wBegin = lineBegin;
        std::size_t wEnd = tab;
        while (wBegin < wEnd && tsvBytes[wBegin] == ' ') {
            ++wBegin;
        }
        while (wEnd > wBegin && tsvBytes[wEnd - 1] == ' ') {
            --wEnd;
        }
        const std::string word =
            normalizeWord(tsvBytes.substr(wBegin, wEnd - wBegin));
        if (!isValidDictionaryWord(word)) {
            ++stats.skippedLines;
            continue;
        }
        CompactPron pron;
        if (!parseCompactPron(tsvBytes.data() + tab + 1,
                              lineEnd - tab - 1, pron)) {
            ++stats.skippedLines;
            continue;
        }
        std::vector<CompactPron>& prons = dict->entries[word];
        bool duplicate = false;
        for (const CompactPron& existing : prons) {
            if (existing == pron) {
                duplicate = true;
                break;
            }
        }
        if (duplicate) {
            continue; // stored once; not an error
        }
        if (prons.size() >= kMaxPronsPerWord) {
            ++stats.skippedLines;
            continue;
        }
        prons.push_back(std::move(pron));
        ++stats.pronunciationCount;
    }

    stats.wordCount = dict->entries.size();
    stats.loaded = stats.wordCount > 0;

    {
        std::lock_guard<std::mutex> lock(dictionaryMutex());
        dictionarySlot() = stats.loaded ? dict : nullptr;
    }
    return stats;
}

bool dictionaryLoaded() {
    const std::shared_ptr<const Dictionary> dict = currentDictionary();
    return dict != nullptr && dict->stats.loaded;
}

DictionaryStats dictionaryStats() {
    const std::shared_ptr<const Dictionary> dict = currentDictionary();
    return dict != nullptr ? dict->stats : DictionaryStats{};
}

void clearDictionary() {
    std::lock_guard<std::mutex> lock(dictionaryMutex());
    dictionarySlot().reset();
}

std::vector<Pronunciation> pronunciationsFor(const std::string& word,
                                             const Overrides& overrides) {
    const std::shared_ptr<const Dictionary> dict = currentDictionary();
    const auto parsedOverrides = parseOverrides(overrides);
    std::vector<CompactPron> scratch;
    const std::vector<CompactPron>* prons = lookupProns(
        normalizeWord(word), dict.get(), parsedOverrides, scratch);
    std::vector<Pronunciation> out;
    if (prons != nullptr) {
        out.reserve(prons->size());
        for (const CompactPron& pron : *prons) {
            out.push_back(toPublicPron(pron));
        }
    }
    return out;
}

namespace {

// --- Rhyme classification ---

int kindRank(RhymeKind kind) {
    switch (kind) {
        case RhymeKind::Multisyllabic: return 4;
        case RhymeKind::Perfect: return 3;
        case RhymeKind::Slant: return 2;
        case RhymeKind::Assonance: return 1;
        case RhymeKind::None: return 0;
    }
    return 0;
}

// Clamp to [0,1]; NaN (the only value failing both comparisons)
// counts as the 0.7 default.
double sanitizeStrictness(double strictness) {
    if (!(strictness >= 0.0) && !(strictness <= 1.0)) {
        return 0.7; // NaN
    }
    if (strictness < 0.0) {
        return 0.0;
    }
    if (strictness > 1.0) {
        return 1.0;
    }
    return strictness;
}

bool kindAllowedSanitized(RhymeKind kind, double strictness) {
    switch (kind) {
        case RhymeKind::Perfect:
        case RhymeKind::Multisyllabic:
            return true;
        case RhymeKind::Slant:
            return strictness < 0.85;
        case RhymeKind::Assonance:
            return strictness < 0.5;
        case RhymeKind::None:
            return false;
    }
    return false;
}

// Index where the rhyme tail starts: last primary-stressed vowel,
// else last vowel. Stored pronunciations always have a vowel.
std::size_t tailStart(const CompactPron& pron) {
    std::size_t lastVowel = 0;
    std::size_t lastPrimary = pron.ph.size(); // sentinel: none
    for (std::size_t i = 0; i < pron.ph.size(); ++i) {
        if (isVowelId(pron.ph[i].first)) {
            lastVowel = i;
            if (pron.ph[i].second == 1) {
                lastPrimary = i;
            }
        }
    }
    return lastPrimary != pron.ph.size() ? lastPrimary : lastVowel;
}

RhymeKind classifyPair(const CompactPron& a, const CompactPron& b) {
    const std::size_t aTail = tailStart(a);
    const std::size_t bTail = tailStart(b);

    // Perfect: tails identical in base phonemes (stress ignored).
    const std::size_t aTailLen = a.ph.size() - aTail;
    const std::size_t bTailLen = b.ph.size() - bTail;
    if (aTailLen == bTailLen) {
        bool identical = true;
        for (std::size_t i = 0; i < aTailLen; ++i) {
            if (a.ph[aTail + i].first != b.ph[bTail + i].first) {
                identical = false;
                break;
            }
        }
        if (identical) {
            int tailVowels = 0;
            for (std::size_t i = aTail; i < a.ph.size(); ++i) {
                if (isVowelId(a.ph[i].first)) {
                    ++tailVowels;
                }
            }
            return tailVowels > 1 ? RhymeKind::Multisyllabic
                                  : RhymeKind::Perfect;
        }
    }

    // Slant/assonance both require the tail-start (stressed) vowel
    // to match in base phoneme.
    if (a.ph[aTail].first != b.ph[bTail].first) {
        return RhymeKind::None;
    }
    const std::uint8_t aFinal = a.ph.back().first;
    const std::uint8_t bFinal = b.ph.back().first;
    const bool aEndsVowel = isVowelId(aFinal);
    const bool bEndsVowel = isVowelId(bFinal);
    if ((aEndsVowel && bEndsVowel) ||
        (!aEndsVowel && !bEndsVowel && aFinal == bFinal)) {
        return RhymeKind::Slant;
    }
    return RhymeKind::Assonance;
}

// Shared-tail strength between two pronunciations (lane J1): how
// many rhyme-tail phonemes (base phonemes, stress ignored) the pair
// shares, counted as the longer of the run from the tail start and
// the run from the word end. Mirrors sharedTailPhonemes in
// src/wordlab/phonetics.ts exactly, including the max-of-two-runs
// rule: "shining"/"grinding" share AY N from the start and IH NG
// from the end, so the strength is 2 either way. Uncapped (the TS
// packed rhymePairStrength caps at 15 for its tuple encoding; the
// candidate ordering here compares the raw count).
int sharedTailPhonemes(const CompactPron& a, const CompactPron& b) {
    const std::size_t aTail = tailStart(a);
    const std::size_t bTail = tailStart(b);
    const std::size_t aTailLen = a.ph.size() - aTail;
    const std::size_t bTailLen = b.ph.size() - bTail;
    const std::size_t limit =
        aTailLen < bTailLen ? aTailLen : bTailLen;
    std::size_t fromStart = 0;
    while (fromStart < limit &&
           a.ph[aTail + fromStart].first == b.ph[bTail + fromStart].first) {
        ++fromStart;
    }
    std::size_t fromEnd = 0;
    while (fromEnd < limit &&
           a.ph[a.ph.size() - 1 - fromEnd].first ==
               b.ph[b.ph.size() - 1 - fromEnd].first) {
        ++fromEnd;
    }
    return static_cast<int>(fromStart > fromEnd ? fromStart : fromEnd);
}

// Best ungated match across all pronunciation pairs (alternates):
// highest kind rank, and among pairs achieving that kind, the
// largest shared-tail strength. Kind dominates strength, so a
// lower-kind pair sharing more tail never raises the strength.
// No early exit on Multisyllabic: another alternate pair can share
// a longer identical tail. Pronunciation counts are capped at 16
// per word and the common case is a single pair, so the full scan
// is bounded and cheap relative to classifyPair itself.
struct BestMatch {
    RhymeKind kind = RhymeKind::None;
    int sharedTail = 0;
};

BestMatch bestMatch(const std::vector<CompactPron>& a,
                    const std::vector<CompactPron>& b) {
    BestMatch best;
    for (const CompactPron& pa : a) {
        for (const CompactPron& pb : b) {
            const RhymeKind kind = classifyPair(pa, pb);
            if (kindRank(kind) < kindRank(best.kind)) {
                continue;
            }
            const int shared =
                kind == RhymeKind::None ? 0 : sharedTailPhonemes(pa, pb);
            if (kindRank(kind) > kindRank(best.kind) ||
                shared > best.sharedTail) {
                best.kind = kind;
                best.sharedTail = shared;
            }
        }
    }
    return best;
}

// Best ungated kind across all pronunciation pairs (alternates).
RhymeKind bestKind(const std::vector<CompactPron>& a,
                   const std::vector<CompactPron>& b) {
    return bestMatch(a, b).kind;
}

// Word tokens of a line, same rule as M0: maximal [A-Za-z'] runs
// containing at least one letter. Returned normalized.
std::vector<std::string> lineWords(const std::string& line) {
    std::vector<std::string> words;
    std::size_t pos = 0;
    while (pos < line.size()) {
        if (!isWordChar(line[pos])) {
            ++pos;
            continue;
        }
        const std::size_t runStart = pos;
        bool hasLetter = false;
        while (pos < line.size() && isWordChar(line[pos])) {
            if (isLetter(line[pos])) {
                hasLetter = true;
            }
            ++pos;
        }
        if (hasLetter) {
            words.push_back(
                normalizeWord(line.substr(runStart, pos - runStart)));
        }
    }
    return words;
}

// Union-find for rhyme grouping.
struct DisjointSet {
    std::vector<std::size_t> parent;
    explicit DisjointSet(std::size_t n) : parent(n) {
        for (std::size_t i = 0; i < n; ++i) {
            parent[i] = i;
        }
    }
    std::size_t find(std::size_t x) {
        std::size_t root = x;
        while (parent[root] != root) {
            root = parent[root];
        }
        while (parent[x] != root) {
            const std::size_t next = parent[x];
            parent[x] = root;
            x = next;
        }
        return root;
    }
    void unite(std::size_t a, std::size_t b) {
        const std::size_t ra = find(a);
        const std::size_t rb = find(b);
        if (ra != rb) {
            parent[rb] = ra;
        }
    }
};

void appendJsonBool(std::string& out, const char* name, bool value) {
    out.push_back('"');
    out += name;
    out += "\":";
    out += value ? "true" : "false";
}

} // namespace

const char* rhymeKindName(RhymeKind kind) {
    switch (kind) {
        case RhymeKind::Perfect: return "perfect";
        case RhymeKind::Multisyllabic: return "multisyllabic";
        case RhymeKind::Slant: return "slant";
        case RhymeKind::Assonance: return "assonance";
        case RhymeKind::None: return "none";
    }
    return "none";
}

double rhymeKindScore(RhymeKind kind) {
    switch (kind) {
        case RhymeKind::Perfect:
        case RhymeKind::Multisyllabic:
            return 1.0;
        case RhymeKind::Slant:
            return 0.75;
        case RhymeKind::Assonance:
            return 0.55;
        case RhymeKind::None:
            return 0.0;
    }
    return 0.0;
}

bool rhymeKindAllowed(RhymeKind kind, double strictness) {
    return kindAllowedSanitized(kind, sanitizeStrictness(strictness));
}

RhymeKind rhymeKindBetween(const Pronunciation& a, const Pronunciation& b) {
    // Rebuild compact forms from the public tokens. A hand-built
    // Pronunciation with invalid tokens classifies as None rather
    // than crashing.
    CompactPron ca;
    CompactPron cb;
    std::string joinedA;
    std::string joinedB;
    for (const std::string& token : a.phonemes) {
        if (!joinedA.empty()) {
            joinedA.push_back(' ');
        }
        joinedA += token;
    }
    for (const std::string& token : b.phonemes) {
        if (!joinedB.empty()) {
            joinedB.push_back(' ');
        }
        joinedB += token;
    }
    if (!parseCompactPron(joinedA, ca) || !parseCompactPron(joinedB, cb)) {
        return RhymeKind::None;
    }
    return classifyPair(ca, cb);
}

TextAnalysisV2 analyzeTextV2(const std::string& textUtf8,
                             const AnalyzeOptions& options) {
    const double strictness = sanitizeStrictness(options.strictness);
    const std::shared_ptr<const Dictionary> dict = currentDictionary();
    const auto overrides = parseOverrides(options.overrides);

    TextAnalysisV2 result;
    result.dictionaryLoaded = dict != nullptr && dict->stats.loaded;
    result.charCount = countCodePoints(textUtf8);

    const std::vector<std::string> lines = splitLines(textUtf8);
    result.lines.reserve(lines.size());

    // End-word pronunciations per line, for rhyme grouping. Copies:
    // override pronunciations live in a scratch vector during
    // lookup, and lines are few, so owning copies keep this simple.
    std::vector<std::vector<CompactPron>> endProns(lines.size());

    for (std::size_t i = 0; i < lines.size(); ++i) {
        LineAnalysisV2 line;
        line.index = i;
        line.text = lines[i];

        const std::vector<std::string> words = lineWords(lines[i]);
        line.wordCount = words.size();
        if (!words.empty()) {
            line.endWord = words.back();
        }

        for (std::size_t w = 0; w < words.size(); ++w) {
            std::vector<CompactPron> scratch;
            const std::vector<CompactPron>* prons =
                lookupProns(words[w], dict.get(), overrides, scratch);
            if (prons != nullptr && !prons->empty()) {
                const CompactPron& first = prons->front();
                line.syllables +=
                    static_cast<std::size_t>(first.syllables());
                line.stress += first.stressString();
                if (w + 1 == words.size()) {
                    endProns[i] = *prons;
                }
            } else {
                // M0 heuristic fallback, labeled estimated. The
                // heuristic input is the normalized word; it
                // lowercases and drops apostrophes itself, so this
                // matches M0 counts exactly.
                const int syllables = countSyllablesInWord(words[w]);
                line.syllables += static_cast<std::size_t>(syllables);
                line.stress.append(static_cast<std::size_t>(syllables),
                                   '0');
                line.estimated = true;
            }
        }

        result.wordCount += line.wordCount;
        result.totalSyllables += line.syllables;
        result.lines.push_back(std::move(line));
    }
    result.lineCount = result.lines.size();

    // Rhyme grouping among lines whose end word is known.
    const std::size_t n = lines.size();
    DisjointSet groups(n);
    std::vector<RhymeKind> bestEdge(n, RhymeKind::None);
    for (std::size_t i = 0; i < n; ++i) {
        if (endProns[i].empty()) {
            continue;
        }
        for (std::size_t j = i + 1; j < n; ++j) {
            if (endProns[j].empty()) {
                continue;
            }
            const RhymeKind kind = bestKind(endProns[i], endProns[j]);
            if (!kindAllowedSanitized(kind, strictness)) {
                continue;
            }
            groups.unite(i, j);
            if (kindRank(kind) > kindRank(bestEdge[i])) {
                bestEdge[i] = kind;
            }
            if (kindRank(kind) > kindRank(bestEdge[j])) {
                bestEdge[j] = kind;
            }
        }
    }

    // Only groups of >= 2 lines are rhyme groups. Ids are assigned
    // in order of first occurrence (smallest line index first).
    std::unordered_map<std::size_t, std::size_t> groupSizes;
    for (std::size_t i = 0; i < n; ++i) {
        if (!endProns[i].empty()) {
            ++groupSizes[groups.find(i)];
        }
    }
    std::unordered_map<std::size_t, int> groupIds;
    int nextGroupId = 0;
    for (std::size_t i = 0; i < n; ++i) {
        if (endProns[i].empty()) {
            continue;
        }
        const std::size_t root = groups.find(i);
        if (groupSizes[root] < 2) {
            continue; // singleton: no group, kind stays none
        }
        const auto it = groupIds.find(root);
        if (it == groupIds.end()) {
            groupIds.emplace(root, nextGroupId++);
            result.lines[i].rhymeGroup = nextGroupId - 1;
        } else {
            result.lines[i].rhymeGroup = it->second;
        }
        result.lines[i].rhymeKind = bestEdge[i];
    }
    result.rhymeGroupCount = static_cast<std::size_t>(nextGroupId);
    return result;
}

std::string toJsonV2(const TextAnalysisV2& analysis) {
    std::string out;
    out.reserve(160 + analysis.lines.size() * 128);
    out.push_back('{');
    appendJsonField(out, "schemaVersion", 2);
    out.push_back(',');
    appendJsonBool(out, "dictionaryLoaded", analysis.dictionaryLoaded);
    out.push_back(',');
    appendJsonField(out, "lineCount", analysis.lineCount);
    out.push_back(',');
    appendJsonField(out, "wordCount", analysis.wordCount);
    out.push_back(',');
    appendJsonField(out, "charCount", analysis.charCount);
    out.push_back(',');
    appendJsonField(out, "totalSyllables", analysis.totalSyllables);
    out.push_back(',');
    appendJsonField(out, "rhymeGroupCount", analysis.rhymeGroupCount);
    out += ",\"lines\":[";
    bool first = true;
    for (const LineAnalysisV2& line : analysis.lines) {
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
        out += ",\"endWord\":";
        appendJsonString(out, line.endWord);
        out += ",\"stress\":";
        appendJsonString(out, line.stress);
        out.push_back(',');
        appendJsonBool(out, "estimated", line.estimated);
        out += ",\"rhymeGroup\":";
        out += std::to_string(line.rhymeGroup);
        out += ",\"rhymeKind\":";
        appendJsonString(out, rhymeKindName(line.rhymeKind));
        out.push_back('}');
    }
    out += "]}";
    return out;
}

std::string analyzeTextJsonV2(const std::string& textUtf8,
                              const AnalyzeOptions& options) {
    return toJsonV2(analyzeTextV2(textUtf8, options));
}

RhymeSearchResult rhymeSearch(const std::string& word,
                              const RhymeSearchOptions& options) {
    RhymeSearchResult result;
    const std::shared_ptr<const Dictionary> dict = currentDictionary();
    result.dictionaryLoaded = dict != nullptr && dict->stats.loaded;

    const double strictness = sanitizeStrictness(options.strictness);
    const std::string query = normalizeWord(word);
    if (query.empty() || options.limit <= 0) {
        return result;
    }
    const auto overrides = parseOverrides(options.overrides);

    std::vector<CompactPron> queryScratch;
    const std::vector<CompactPron>* queryProns =
        lookupProns(query, dict.get(), overrides, queryScratch);
    if (queryProns == nullptr || queryProns->empty()) {
        return result; // unknown query: honest empty, no guessing
    }
    // Own the query pronunciations: candidate iteration below
    // reuses scratch storage.
    const std::vector<CompactPron> queryOwned = *queryProns;
    const int querySyllables = queryOwned.front().syllables();

    // Candidates carry their shared-tail strength alongside (not
    // part of the contract result) until ordering is done.
    struct ScoredCandidate {
        RhymeCandidate candidate;
        int sharedTail = 0;
    };
    std::vector<ScoredCandidate> scored;

    const auto consider = [&](const std::string& candidateWord,
                              const std::vector<CompactPron>& prons) {
        if (candidateWord == query || prons.empty()) {
            return;
        }
        const CompactPron& first = prons.front();
        const int syllables = first.syllables();
        const long long length =
            static_cast<long long>(candidateWord.size());
        if ((options.minSyllables && syllables < *options.minSyllables) ||
            (options.maxSyllables && syllables > *options.maxSyllables) ||
            (options.minLength && length < *options.minLength) ||
            (options.maxLength && length > *options.maxLength)) {
            return;
        }
        const BestMatch match = bestMatch(queryOwned, prons);
        if (!kindAllowedSanitized(match.kind, strictness)) {
            return;
        }
        ScoredCandidate entry;
        entry.candidate.word = candidateWord;
        entry.candidate.syllables = syllables;
        entry.candidate.stress = first.stressString();
        entry.candidate.score = rhymeKindScore(match.kind);
        entry.candidate.kind = match.kind;
        entry.sharedTail = match.sharedTail;
        scored.push_back(std::move(entry));
    };

    if (dict != nullptr) {
        for (const auto& entry : dict->entries) {
            const auto oit = overrides.find(entry.first);
            if (oit != overrides.end()) {
                // Override pronunciation replaces the dictionary's.
                const std::vector<CompactPron> single{oit->second};
                consider(entry.first, single);
            } else {
                consider(entry.first, entry.second);
            }
        }
    }
    // Override-only words (not in the dictionary) are candidates too.
    for (const auto& entry : overrides) {
        if (dict != nullptr &&
            dict->entries.find(entry.first) != dict->entries.end()) {
            continue; // already considered above
        }
        const std::vector<CompactPron> single{entry.second};
        consider(entry.first, single);
    }

    // Ordering (lane J1): kind rank desc (multisyllabic > perfect
    // > slant > assonance — this subsumes the old score-desc key
    // and splits the perfect/multisyllabic score-1.0 tie the way
    // the TS re-rank did), then shared-tail strength desc (more
    // shared tail phonemes first within a kind), then syllable
    // closeness to the query, then alphabetical. Words are unique,
    // so this is a total order and the result is independent of
    // dictionary iteration order. The TS rankRhymeCandidates
    // re-rank is now a no-op safety net on this order.
    std::sort(scored.begin(), scored.end(),
              [querySyllables](const ScoredCandidate& a,
                               const ScoredCandidate& b) {
                  const int rankA = kindRank(a.candidate.kind);
                  const int rankB = kindRank(b.candidate.kind);
                  if (rankA != rankB) {
                      return rankA > rankB;
                  }
                  if (a.sharedTail != b.sharedTail) {
                      return a.sharedTail > b.sharedTail;
                  }
                  const int da = a.candidate.syllables >= querySyllables
                                     ? a.candidate.syllables - querySyllables
                                     : querySyllables - a.candidate.syllables;
                  const int db = b.candidate.syllables >= querySyllables
                                     ? b.candidate.syllables - querySyllables
                                     : querySyllables - b.candidate.syllables;
                  if (da != db) {
                      return da < db;
                  }
                  return a.candidate.word < b.candidate.word;
              });
    if (static_cast<long long>(scored.size()) > options.limit) {
        scored.resize(static_cast<std::size_t>(options.limit));
    }
    result.results.reserve(scored.size());
    for (ScoredCandidate& entry : scored) {
        result.results.push_back(std::move(entry.candidate));
    }
    return result;
}

std::string rhymeSearchJson(const std::string& word,
                            const RhymeSearchOptions& options) {
    const RhymeSearchResult search = rhymeSearch(word, options);
    std::string out;
    out.reserve(64 + search.results.size() * 80);
    out += "{\"results\":[";
    bool first = true;
    for (const RhymeCandidate& candidate : search.results) {
        if (!first) {
            out.push_back(',');
        }
        first = false;
        out += "{\"word\":";
        appendJsonString(out, candidate.word);
        out.push_back(',');
        appendJsonField(out, "syllables",
                        static_cast<std::size_t>(candidate.syllables));
        out += ",\"stress\":";
        appendJsonString(out, candidate.stress);
        // Scores are exactly 1, 0.75, or 0.55; emit literals so no
        // floating-point formatting (or locale) is involved.
        out += ",\"score\":";
        switch (candidate.kind) {
            case RhymeKind::Slant: out += "0.75"; break;
            case RhymeKind::Assonance: out += "0.55"; break;
            default: out += "1"; break;
        }
        out += ",\"kind\":";
        appendJsonString(out, rhymeKindName(candidate.kind));
        out.push_back('}');
    }
    out += "],";
    appendJsonBool(out, "dictionaryLoaded", search.dictionaryLoaded);
    out.push_back('}');
    return out;
}

} // namespace versopad

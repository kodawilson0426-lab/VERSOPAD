// VersoPad JNI bridge: Kotlin/Java <-> C++ analysis core.
//
// Kotlin side (lane 5), package com.coldakoda.versopad:
//
//     object NativeCore {
//         init { System.loadLibrary("versopad_core") }
//         external fun analyzeText(requestJson: String): String
//         external fun rhymeSearch(requestJson: String): String
//         external fun nativeSetDictionary(bytes: ByteArray): Boolean
//         external fun validatePronunciation(phonemes: String): Boolean
//     }
//
// Payloads are contract JSON in/out (docs/CONTRACT.md, M1 addendum):
//   analyzeText:  {"schemaVersion":2,"text":"...","strictness":0.7,
//                  "overrides":{"word":"K AE1 T"}}
//                 -> v2 analysis JSON. schemaVersion 1 or 2 (or
//                 absent) accepted; strictness/overrides optional.
//                 Tolerance from M0 kept: input whose first
//                 non-whitespace character is not '{' is raw text.
//   rhymeSearch:  {"word":"cat","strictness":0.7,"limit":50,
//                  "minSyllables":1,"maxSyllables":3,"minLength":2,
//                  "maxLength":9,"overrides":{...}}
//                 -> {"results":[...],"dictionaryLoaded":bool}.
//                 Non-object input is treated as the raw query word.
//   nativeSetDictionary: raw cmudict.tsv asset bytes; returns true
//                 iff at least one valid entry loaded. Bad data
//                 never crashes; it unloads the dictionary and the
//                 core falls back to the M0 heuristic, labeled
//                 estimated (dictionaryLoaded:false).
//   validatePronunciation: ARPABET validation for setOverride.
//
// Malformed request JSON, wrong field types, or an unsupported
// schemaVersion throw IllegalArgumentException. Invalid ARPABET
// inside overrides does not throw: the core ignores those entries
// so stored overrides can never brick analysis.
//
// The second parameter of each function is jobject, which is
// ABI-compatible whether the Kotlin declaration is an instance
// method (receives `this`) or @JvmStatic/companion (receives the
// jclass, a jobject subclass) — either declaration links.
//
// Encoding: Java strings are UTF-16. GetStringUTFChars would give
// *modified* UTF-8 (NUL as 0xC0 0x80, supplementary characters as
// two 3-byte surrogate encodings), which would corrupt charCount
// and line text for emoji. Instead this bridge converts UTF-16 ->
// standard UTF-8 manually (combining surrogate pairs), runs the
// core, and converts the JSON result back UTF-8 -> UTF-16 for
// NewString. Unpaired surrogates and invalid sequences become
// U+FFFD. Number parsing is manual (no strtod), so strictness and
// limits never depend on the process locale. No C++ exception
// crosses the JNI boundary.
#include <jni.h>

#include <cmath>
#include <cstdint>
#include <exception>
#include <string>
#include <vector>

#include "analysis.h"

namespace {

constexpr std::uint32_t kReplacementChar = 0xFFFD;

void appendUtf8(std::string& out, std::uint32_t cp) {
    if (cp < 0x80) {
        out.push_back(static_cast<char>(cp));
    } else if (cp < 0x800) {
        out.push_back(static_cast<char>(0xC0 | (cp >> 6)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    } else if (cp < 0x10000) {
        out.push_back(static_cast<char>(0xE0 | (cp >> 12)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    } else {
        out.push_back(static_cast<char>(0xF0 | (cp >> 18)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 12) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
    }
}

// UTF-16 (Java string body) -> standard UTF-8.
std::string utf16ToUtf8(const jchar* chars, jsize length) {
    std::string out;
    out.reserve(static_cast<std::size_t>(length));
    for (jsize i = 0; i < length; ++i) {
        std::uint32_t cp = chars[i];
        if (cp >= 0xD800 && cp <= 0xDBFF) {
            // High surrogate: combine with a following low surrogate.
            if (i + 1 < length && chars[i + 1] >= 0xDC00 &&
                chars[i + 1] <= 0xDFFF) {
                cp = 0x10000 + ((cp - 0xD800) << 10) +
                     (static_cast<std::uint32_t>(chars[i + 1]) - 0xDC00);
                ++i;
            } else {
                cp = kReplacementChar; // unpaired high surrogate
            }
        } else if (cp >= 0xDC00 && cp <= 0xDFFF) {
            cp = kReplacementChar; // unpaired low surrogate
        }
        appendUtf8(out, cp);
    }
    return out;
}

// Standard UTF-8 -> UTF-16 (for NewString). The core's JSON output
// is well-formed UTF-8 whenever its input was (which this bridge
// guarantees), but invalid bytes still degrade to U+FFFD rather
// than producing malformed UTF-16.
std::vector<jchar> utf8ToUtf16(const std::string& utf8) {
    std::vector<jchar> out;
    out.reserve(utf8.size());
    std::size_t i = 0;
    while (i < utf8.size()) {
        const auto byteAt = [&utf8](std::size_t k) {
            return static_cast<unsigned char>(utf8[k]);
        };
        const unsigned char lead = byteAt(i);
        std::uint32_t cp = kReplacementChar;
        std::size_t advance = 1;

        if (lead < 0x80) {
            cp = lead;
        } else if (lead >= 0xC2 && lead <= 0xDF && i + 1 < utf8.size() &&
                   (byteAt(i + 1) & 0xC0) == 0x80) {
            cp = ((lead & 0x1F) << 6) | (byteAt(i + 1) & 0x3F);
            advance = 2;
        } else if (lead >= 0xE0 && lead <= 0xEF && i + 2 < utf8.size() &&
                   (byteAt(i + 1) & 0xC0) == 0x80 &&
                   (byteAt(i + 2) & 0xC0) == 0x80) {
            const std::uint32_t decoded =
                ((lead & 0x0F) << 12) | ((byteAt(i + 1) & 0x3F) << 6) |
                (byteAt(i + 2) & 0x3F);
            // Reject overlong forms and UTF-16 surrogate code points.
            if (decoded >= 0x800 &&
                !(decoded >= 0xD800 && decoded <= 0xDFFF)) {
                cp = decoded;
                advance = 3;
            }
        } else if (lead >= 0xF0 && lead <= 0xF4 && i + 3 < utf8.size() &&
                   (byteAt(i + 1) & 0xC0) == 0x80 &&
                   (byteAt(i + 2) & 0xC0) == 0x80 &&
                   (byteAt(i + 3) & 0xC0) == 0x80) {
            const std::uint32_t decoded =
                ((lead & 0x07) << 18) | ((byteAt(i + 1) & 0x3F) << 12) |
                ((byteAt(i + 2) & 0x3F) << 6) | (byteAt(i + 3) & 0x3F);
            if (decoded >= 0x10000 && decoded <= 0x10FFFF) {
                cp = decoded;
                advance = 4;
            }
        }
        // Anything else (stray continuation, 0xC0/0xC1 overlong lead,
        // truncated sequence): one U+FFFD, advance one byte.
        i += advance;

        if (cp < 0x10000) {
            out.push_back(static_cast<jchar>(cp));
        } else {
            const std::uint32_t v = cp - 0x10000;
            out.push_back(static_cast<jchar>(0xD800 + (v >> 10)));
            out.push_back(static_cast<jchar>(0xDC00 + (v & 0x3FF)));
        }
    }
    return out;
}

// --- Contract request JSON parsing ---
//
// Minimal strict JSON reader: full string unescaping (including
// \uXXXX surrogate pairs), numbers, string->string objects for
// overrides, unknown fields skipped at any nesting depth (capped),
// trailing garbage rejected.

class JsonReader {
  public:
    explicit JsonReader(const std::string& input) : input_(input) {}

    void skipWhitespace() {
        while (pos_ < input_.size() &&
               (input_[pos_] == ' ' || input_[pos_] == '\t' ||
                input_[pos_] == '\n' || input_[pos_] == '\r')) {
            ++pos_;
        }
    }

    bool atEnd() {
        skipWhitespace();
        return pos_ >= input_.size();
    }

    // First non-whitespace character, or '\0' if none. Does not
    // consume beyond whitespace.
    char peekNonWhitespace() {
        skipWhitespace();
        return pos_ < input_.size() ? input_[pos_] : '\0';
    }

    bool consume(char expected) {
        skipWhitespace();
        if (pos_ < input_.size() && input_[pos_] == expected) {
            ++pos_;
            return true;
        }
        return false;
    }

    // Parse a JSON string into UTF-8. Raw UTF-8 bytes pass through;
    // escapes are decoded; lone \u surrogates become U+FFFD.
    bool parseString(std::string& out) {
        skipWhitespace();
        if (pos_ >= input_.size() || input_[pos_] != '"') {
            return false;
        }
        ++pos_;
        out.clear();
        while (pos_ < input_.size()) {
            const unsigned char c =
                static_cast<unsigned char>(input_[pos_++]);
            if (c == '"') {
                return true;
            }
            if (c < 0x20) {
                return false; // raw control char: invalid JSON string
            }
            if (c != '\\') {
                out.push_back(static_cast<char>(c));
                continue;
            }
            if (pos_ >= input_.size()) {
                return false;
            }
            const char esc = input_[pos_++];
            switch (esc) {
                case '"': out.push_back('"'); break;
                case '\\': out.push_back('\\'); break;
                case '/': out.push_back('/'); break;
                case 'b': out.push_back('\b'); break;
                case 'f': out.push_back('\f'); break;
                case 'n': out.push_back('\n'); break;
                case 'r': out.push_back('\r'); break;
                case 't': out.push_back('\t'); break;
                case 'u': {
                    std::uint32_t cp = 0;
                    if (!parseHex4(cp)) {
                        return false;
                    }
                    if (cp >= 0xD800 && cp <= 0xDBFF) {
                        // High surrogate: combine with \uDC00-\uDFFF.
                        const std::size_t save = pos_;
                        std::uint32_t low = 0;
                        if (pos_ + 1 < input_.size() &&
                            input_[pos_] == '\\' &&
                            input_[pos_ + 1] == 'u') {
                            pos_ += 2;
                            if (parseHex4(low) && low >= 0xDC00 &&
                                low <= 0xDFFF) {
                                cp = 0x10000 + ((cp - 0xD800) << 10) +
                                     (low - 0xDC00);
                            } else {
                                pos_ = save; // not a pair; reparse later
                                cp = kReplacementChar;
                            }
                        } else {
                            cp = kReplacementChar;
                        }
                    } else if (cp >= 0xDC00 && cp <= 0xDFFF) {
                        cp = kReplacementChar; // unpaired low surrogate
                    }
                    appendUtf8(out, cp);
                    break;
                }
                default: return false; // invalid escape
            }
        }
        return false; // unterminated string
    }

    // Parse a JSON number token; returns its raw text.
    bool parseNumberToken(std::string& token) {
        skipWhitespace();
        const std::size_t start = pos_;
        while (pos_ < input_.size()) {
            const char c = input_[pos_];
            if ((c >= '0' && c <= '9') || c == '-' || c == '+' ||
                c == '.' || c == 'e' || c == 'E') {
                ++pos_;
            } else {
                break;
            }
        }
        if (pos_ == start) {
            return false;
        }
        token = input_.substr(start, pos_ - start);
        return true;
    }

    // Parse a JSON number into a double, locale-free (strtod would
    // honor the process locale's decimal point). Grammar:
    // -?digits(.digits)?([eE][+-]?digits)? — validated strictly so
    // tokens like "1.2.3" or "--1" are rejected, not misread.
    bool parseNumber(double& value) {
        std::string token;
        if (!parseNumberToken(token)) {
            return false;
        }
        std::size_t i = 0;
        bool negative = false;
        if (i < token.size() && token[i] == '-') {
            negative = true;
            ++i;
        }
        double mantissa = 0.0;
        long exponent = 0;
        std::size_t digits = 0;
        while (i < token.size() && token[i] >= '0' && token[i] <= '9') {
            // Beyond ~15 significant digits, extra digits only scale
            // the exponent; the value is already past double
            // precision for our thresholds/limits.
            if (mantissa < 1e15) {
                mantissa = mantissa * 10.0 + (token[i] - '0');
            } else {
                ++exponent;
            }
            ++digits;
            ++i;
        }
        if (digits == 0) {
            return false;
        }
        if (i < token.size() && token[i] == '.') {
            ++i;
            std::size_t fracDigits = 0;
            while (i < token.size() && token[i] >= '0' && token[i] <= '9') {
                if (mantissa < 1e15) {
                    mantissa = mantissa * 10.0 + (token[i] - '0');
                    --exponent;
                }
                ++fracDigits;
                ++i;
            }
            if (fracDigits == 0) {
                return false;
            }
        }
        if (i < token.size() && (token[i] == 'e' || token[i] == 'E')) {
            ++i;
            bool expNegative = false;
            if (i < token.size() && (token[i] == '+' || token[i] == '-')) {
                expNegative = token[i] == '-';
                ++i;
            }
            long expValue = 0;
            std::size_t expDigits = 0;
            while (i < token.size() && token[i] >= '0' && token[i] <= '9') {
                if (expValue < 100000) {
                    expValue = expValue * 10 + (token[i] - '0');
                }
                ++expDigits;
                ++i;
            }
            if (expDigits == 0) {
                return false;
            }
            exponent += expNegative ? -expValue : expValue;
        }
        if (i != token.size()) {
            return false;
        }
        // Scale by 10^exponent. The exponent is clamped so absurd
        // inputs (1e999999) saturate to inf/0, which the core then
        // clamps (strictness) or the integer conversion clamps.
        double result = mantissa;
        if (exponent > 308) {
            result = HUGE_VAL;
        } else if (exponent < -308) {
            result = 0.0;
        } else if (exponent != 0) {
            result = mantissa * std::pow(10.0, static_cast<double>(exponent));
        }
        value = negative ? -result : result;
        return true;
    }

    // Parse a JSON number as an integer: fractional values truncate
    // toward zero; magnitude clamps to +-1e9 (limits/filters beyond
    // that are meaningless for a dictionary of this size).
    bool parseInteger(long long& value) {
        double number = 0.0;
        if (!parseNumber(number)) {
            return false;
        }
        if (!(number >= -1e9)) { // also catches NaN, though JSON has none
            value = -1000000000LL;
        } else if (number > 1e9) {
            value = 1000000000LL;
        } else {
            value = static_cast<long long>(number);
        }
        return true;
    }

    // Parse {"word":"K AE1 T",...} into overrides. Values must be
    // strings (ARPABET validity is the core's business, not the
    // bridge's). Duplicate keys: last wins.
    bool parseOverrides(versopad::Overrides& out) {
        if (!consume('{')) {
            return false;
        }
        if (consume('}')) {
            return true;
        }
        while (true) {
            std::string key;
            std::string value;
            if (!parseString(key) || !consume(':') ||
                !parseString(value)) {
                return false;
            }
            out[key] = value;
            if (consume('}')) {
                return true;
            }
            if (!consume(',')) {
                return false;
            }
        }
    }

    bool skipValue(int depth) {
        if (depth > 64) {
            return false;
        }
        const char c = peekNonWhitespace();
        if (c == '"') {
            std::string discard;
            return parseString(discard);
        }
        if (c == '{') {
            consume('{');
            if (consume('}')) {
                return true;
            }
            while (true) {
                std::string key;
                if (!parseString(key) || !consume(':') ||
                    !skipValue(depth + 1)) {
                    return false;
                }
                if (consume('}')) {
                    return true;
                }
                if (!consume(',')) {
                    return false;
                }
            }
        }
        if (c == '[') {
            consume('[');
            if (consume(']')) {
                return true;
            }
            while (true) {
                if (!skipValue(depth + 1)) {
                    return false;
                }
                if (consume(']')) {
                    return true;
                }
                if (!consume(',')) {
                    return false;
                }
            }
        }
        if (consumeLiteral("true") || consumeLiteral("false") ||
            consumeLiteral("null")) {
            return true;
        }
        std::string token;
        return parseNumberToken(token);
    }

  private:
    bool consumeLiteral(const char* literal) {
        skipWhitespace();
        const std::size_t n = std::char_traits<char>::length(literal);
        if (input_.compare(pos_, n, literal) == 0) {
            pos_ += n;
            return true;
        }
        return false;
    }

    bool parseHex4(std::uint32_t& value) {
        if (pos_ + 4 > input_.size()) {
            return false;
        }
        value = 0;
        for (int i = 0; i < 4; ++i) {
            const char c = input_[pos_++];
            value <<= 4;
            if (c >= '0' && c <= '9') {
                value |= static_cast<std::uint32_t>(c - '0');
            } else if (c >= 'a' && c <= 'f') {
                value |= static_cast<std::uint32_t>(c - 'a' + 10);
            } else if (c >= 'A' && c <= 'F') {
                value |= static_cast<std::uint32_t>(c - 'A' + 10);
            } else {
                return false;
            }
        }
        return true;
    }

    const std::string& input_;
    std::size_t pos_ = 0;
};

// Shared field handling for both requests. Returns false with
// `error` set on malformed input. `handleField` returns false if
// it does not recognize the key (caller then skips the value) —
// implemented via the two request parsers below instead of a
// callback to keep error messages specific.
bool checkSchemaVersion(JsonReader& reader, const char* fn,
                        std::string& error) {
    double version = 0.0;
    if (!reader.parseNumber(version) ||
        !(version == 1.0 || version == 2.0)) {
        error = std::string(fn) + ": unsupported schemaVersion";
        return false;
    }
    return true;
}

struct AnalyzeRequest {
    bool ok = false;
    std::string text;
    versopad::AnalyzeOptions options;
    std::string error;
};

AnalyzeRequest parseAnalyzeRequest(const std::string& input) {
    AnalyzeRequest result;
    JsonReader reader(input);
    if (reader.peekNonWhitespace() != '{') {
        // Tolerance: not a request object -> raw text to analyze.
        result.ok = true;
        result.text = input;
        return result;
    }

    reader.consume('{');
    bool foundText = false;
    if (!reader.consume('}')) {
        while (true) {
            std::string key;
            if (!reader.parseString(key) || !reader.consume(':')) {
                result.error = "analyzeText: malformed request JSON";
                return result;
            }
            if (key == "text") {
                if (!reader.parseString(result.text)) {
                    result.error =
                        "analyzeText: request \"text\" must be a string";
                    return result;
                }
                foundText = true;
            } else if (key == "strictness") {
                if (!reader.parseNumber(result.options.strictness)) {
                    result.error =
                        "analyzeText: \"strictness\" must be a number";
                    return result;
                }
            } else if (key == "overrides") {
                if (!reader.parseOverrides(result.options.overrides)) {
                    result.error =
                        "analyzeText: \"overrides\" must be an object "
                        "of word -> ARPABET strings";
                    return result;
                }
            } else if (key == "schemaVersion") {
                if (!checkSchemaVersion(reader, "analyzeText",
                                        result.error)) {
                    return result;
                }
            } else if (!reader.skipValue(0)) {
                result.error = "analyzeText: malformed request JSON";
                return result;
            }
            if (reader.consume('}')) {
                break;
            }
            if (!reader.consume(',')) {
                result.error = "analyzeText: malformed request JSON";
                return result;
            }
        }
    }
    if (!reader.atEnd()) {
        result.error = "analyzeText: trailing data after request JSON";
        return result;
    }
    if (!foundText) {
        result.error = "analyzeText: request JSON missing \"text\"";
        return result;
    }
    result.ok = true;
    return result;
}

struct RhymeRequest {
    bool ok = false;
    std::string word;
    versopad::RhymeSearchOptions options;
    std::string error;
};

RhymeRequest parseRhymeRequest(const std::string& input) {
    RhymeRequest result;
    JsonReader reader(input);
    if (reader.peekNonWhitespace() != '{') {
        // Tolerance: not a request object -> raw query word.
        result.ok = true;
        result.word = input;
        return result;
    }

    reader.consume('{');
    bool foundWord = false;
    if (!reader.consume('}')) {
        while (true) {
            std::string key;
            if (!reader.parseString(key) || !reader.consume(':')) {
                result.error = "rhymeSearch: malformed request JSON";
                return result;
            }
            long long integer = 0;
            if (key == "word") {
                if (!reader.parseString(result.word)) {
                    result.error =
                        "rhymeSearch: request \"word\" must be a string";
                    return result;
                }
                foundWord = true;
            } else if (key == "strictness") {
                if (!reader.parseNumber(result.options.strictness)) {
                    result.error =
                        "rhymeSearch: \"strictness\" must be a number";
                    return result;
                }
            } else if (key == "limit") {
                if (!reader.parseInteger(result.options.limit)) {
                    result.error = "rhymeSearch: \"limit\" must be a number";
                    return result;
                }
            } else if (key == "minSyllables" || key == "maxSyllables" ||
                       key == "minLength" || key == "maxLength") {
                if (!reader.parseInteger(integer)) {
                    result.error =
                        "rhymeSearch: \"" + key + "\" must be a number";
                    return result;
                }
                if (key == "minSyllables") {
                    result.options.minSyllables = integer;
                } else if (key == "maxSyllables") {
                    result.options.maxSyllables = integer;
                } else if (key == "minLength") {
                    result.options.minLength = integer;
                } else {
                    result.options.maxLength = integer;
                }
            } else if (key == "overrides") {
                if (!reader.parseOverrides(result.options.overrides)) {
                    result.error =
                        "rhymeSearch: \"overrides\" must be an object "
                        "of word -> ARPABET strings";
                    return result;
                }
            } else if (key == "schemaVersion") {
                if (!checkSchemaVersion(reader, "rhymeSearch",
                                        result.error)) {
                    return result;
                }
            } else if (!reader.skipValue(0)) {
                result.error = "rhymeSearch: malformed request JSON";
                return result;
            }
            if (reader.consume('}')) {
                break;
            }
            if (!reader.consume(',')) {
                result.error = "rhymeSearch: malformed request JSON";
                return result;
            }
        }
    }
    if (!reader.atEnd()) {
        result.error = "rhymeSearch: trailing data after request JSON";
        return result;
    }
    if (!foundWord) {
        result.error = "rhymeSearch: request JSON missing \"word\"";
        return result;
    }
    result.ok = true;
    return result;
}

// Throw a Java exception; if the class cannot be found, an
// exception is already pending and the caller just returns null.
void throwJavaException(JNIEnv* env, const char* className,
                        const char* message) {
    jclass cls = env->FindClass(className);
    if (cls != nullptr) {
        env->ThrowNew(cls, message);
        env->DeleteLocalRef(cls);
    }
}

// jstring -> UTF-8. Returns false only if GetStringChars failed
// (OutOfMemoryError already pending).
bool jstringToUtf8(JNIEnv* env, jstring value, std::string& out) {
    const jsize length = env->GetStringLength(value);
    const jchar* chars = env->GetStringChars(value, nullptr);
    if (chars == nullptr) {
        return false;
    }
    try {
        out = utf16ToUtf8(chars, length);
    } catch (...) {
        env->ReleaseStringChars(value, chars);
        throw;
    }
    env->ReleaseStringChars(value, chars);
    return true;
}

jstring utf8ToJstring(JNIEnv* env, const std::string& utf8) {
    const std::vector<jchar> utf16 = utf8ToUtf16(utf8);
    return env->NewString(utf16.data(), static_cast<jsize>(utf16.size()));
}

} // namespace

extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_analyzeText(JNIEnv* env,
                                                   jobject /*thiz*/,
                                                   jstring requestJson) {
    if (requestJson == nullptr) {
        throwJavaException(env, "java/lang/IllegalArgumentException",
                           "analyzeText: request must not be null");
        return nullptr;
    }
    try {
        std::string utf8;
        if (!jstringToUtf8(env, requestJson, utf8)) {
            return nullptr; // OutOfMemoryError already pending
        }
        const AnalyzeRequest request = parseAnalyzeRequest(utf8);
        if (!request.ok) {
            throwJavaException(env, "java/lang/IllegalArgumentException",
                               request.error.c_str());
            return nullptr;
        }
        return utf8ToJstring(
            env, versopad::analyzeTextJsonV2(request.text, request.options));
    } catch (const std::exception& e) {
        throwJavaException(env, "java/lang/RuntimeException", e.what());
        return nullptr;
    } catch (...) {
        throwJavaException(env, "java/lang/RuntimeException",
                           "analyzeText: unknown native error");
        return nullptr;
    }
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_rhymeSearch(JNIEnv* env,
                                                   jobject /*thiz*/,
                                                   jstring requestJson) {
    if (requestJson == nullptr) {
        throwJavaException(env, "java/lang/IllegalArgumentException",
                           "rhymeSearch: request must not be null");
        return nullptr;
    }
    try {
        std::string utf8;
        if (!jstringToUtf8(env, requestJson, utf8)) {
            return nullptr;
        }
        const RhymeRequest request = parseRhymeRequest(utf8);
        if (!request.ok) {
            throwJavaException(env, "java/lang/IllegalArgumentException",
                               request.error.c_str());
            return nullptr;
        }
        return utf8ToJstring(
            env, versopad::rhymeSearchJson(request.word, request.options));
    } catch (const std::exception& e) {
        throwJavaException(env, "java/lang/RuntimeException", e.what());
        return nullptr;
    } catch (...) {
        throwJavaException(env, "java/lang/RuntimeException",
                           "rhymeSearch: unknown native error");
        return nullptr;
    }
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_coldakoda_versopad_NativeCore_nativeSetDictionary(
    JNIEnv* env, jobject /*thiz*/, jbyteArray bytes) {
    if (bytes == nullptr) {
        throwJavaException(env, "java/lang/IllegalArgumentException",
                           "nativeSetDictionary: bytes must not be null");
        return JNI_FALSE;
    }
    try {
        const jsize length = env->GetArrayLength(bytes);
        std::string tsv;
        tsv.resize(static_cast<std::size_t>(length));
        if (length > 0) {
            env->GetByteArrayRegion(
                bytes, 0, length,
                reinterpret_cast<jbyte*>(&tsv[0]));
            if (env->ExceptionCheck()) {
                return JNI_FALSE; // exception already pending
            }
        }
        const versopad::DictionaryStats stats =
            versopad::setDictionary(tsv);
        return stats.loaded ? JNI_TRUE : JNI_FALSE;
    } catch (const std::exception& e) {
        throwJavaException(env, "java/lang/RuntimeException", e.what());
        return JNI_FALSE;
    } catch (...) {
        throwJavaException(env, "java/lang/RuntimeException",
                           "nativeSetDictionary: unknown native error");
        return JNI_FALSE;
    }
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_coldakoda_versopad_NativeCore_validatePronunciation(
    JNIEnv* env, jobject /*thiz*/, jstring phonemes) {
    if (phonemes == nullptr) {
        throwJavaException(env, "java/lang/IllegalArgumentException",
                           "validatePronunciation: phonemes must not be null");
        return JNI_FALSE;
    }
    try {
        std::string utf8;
        if (!jstringToUtf8(env, phonemes, utf8)) {
            return JNI_FALSE;
        }
        return versopad::isValidPronunciation(utf8) ? JNI_TRUE : JNI_FALSE;
    } catch (const std::exception& e) {
        throwJavaException(env, "java/lang/RuntimeException", e.what());
        return JNI_FALSE;
    } catch (...) {
        throwJavaException(env, "java/lang/RuntimeException",
                           "validatePronunciation: unknown native error");
        return JNI_FALSE;
    }
}

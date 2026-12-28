// VersoPad JNI bridge: Kotlin/Java <-> C++ analysis core.
//
// Kotlin side (lane 5), package com.coldakoda.versopad:
//
//     object NativeCore {
//         init { System.loadLibrary("versopad_core") }
//         external fun analyzeText(text: String): String
//     }
//
// Payload: the contract request JSON, {"schemaVersion":1,"text":"..."}
// (docs/CONTRACT.md "Analysis contract"), in; contract result JSON
// out. This bridge parses the request, extracts "text", and runs
// the core on it. Tolerance: input whose first non-whitespace
// character is not '{' is treated as raw text to analyze, so the
// bridge also works if a caller passes plain text. Input starting
// with '{' must be a well-formed request object with a string
// "text" field and schemaVersion 1 if present, else
// IllegalArgumentException is thrown.
//
// The JNI name below matches that declaration. The second parameter
// is jobject, which is ABI-compatible whether analyzeText is an
// instance method (receives `this`) or a @JvmStatic/companion method
// (receives the jclass, a jobject subclass) — either declaration
// links against this one symbol.
//
// Encoding: Java strings are UTF-16. GetStringUTFChars would give
// *modified* UTF-8 (NUL as 0xC0 0x80, supplementary characters as
// two 3-byte surrogate encodings), which would corrupt charCount
// and line text for emoji. Instead this bridge converts UTF-16 ->
// standard UTF-8 manually (combining surrogate pairs), runs the
// core, and converts the JSON result back UTF-8 -> UTF-16 for
// NewString. Unpaired surrogates and invalid sequences become
// U+FFFD. No C++ exception crosses the JNI boundary.
#include <jni.h>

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
// Minimal strict JSON reader, just enough to extract the "text"
// string from {"schemaVersion":1,"text":"..."}: full string
// unescaping (including \uXXXX surrogate pairs), unknown fields
// skipped at any nesting depth (capped), trailing garbage rejected.

struct RequestParse {
    bool ok = false;
    std::string text;
    std::string error;
};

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

RequestParse extractRequestText(const std::string& input) {
    RequestParse result;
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
            } else if (key == "schemaVersion") {
                std::string token;
                if (!reader.parseNumberToken(token) ||
                    !(token == "1" || token == "1.0")) {
                    result.error =
                        "analyzeText: unsupported schemaVersion";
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

} // namespace

extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_analyzeText(JNIEnv* env,
                                                   jobject /*thiz*/,
                                                   jstring text) {
    if (text == nullptr) {
        throwJavaException(env, "java/lang/IllegalArgumentException",
                           "analyzeText: text must not be null");
        return nullptr;
    }
    try {
        const jsize length = env->GetStringLength(text);
        const jchar* chars = env->GetStringChars(text, nullptr);
        if (chars == nullptr) {
            return nullptr; // OutOfMemoryError already pending
        }
        std::string utf8;
        try {
            utf8 = utf16ToUtf8(chars, length);
        } catch (...) {
            env->ReleaseStringChars(text, chars);
            throw;
        }
        env->ReleaseStringChars(text, chars);

        const RequestParse request = extractRequestText(utf8);
        if (!request.ok) {
            throwJavaException(env, "java/lang/IllegalArgumentException",
                               request.error.c_str());
            return nullptr;
        }
        const std::string json = versopad::analyzeTextJson(request.text);
        const std::vector<jchar> utf16 = utf8ToUtf16(json);
        return env->NewString(utf16.data(),
                              static_cast<jsize>(utf16.size()));
    } catch (const std::exception& e) {
        throwJavaException(env, "java/lang/RuntimeException", e.what());
        return nullptr;
    } catch (...) {
        throwJavaException(env, "java/lang/RuntimeException",
                           "analyzeText: unknown native error");
        return nullptr;
    }
}

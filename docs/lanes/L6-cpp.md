# L6 — C++ Native Core + JNI

Implements the analysis contract in `docs/CONTRACT.md` v1 exactly.
Original C++17, zero external dependencies, no locale dependence
(all classification is explicit ASCII range checks).

## Files

| File | Purpose |
|---|---|
| `native/cpp/analysis.h` | Public API + result structs |
| `native/cpp/analysis.cpp` | Contract implementation (no JNI/platform headers) |
| `native/cpp/jni_bridge.cpp` | JNI entry point + UTF-16↔UTF-8 conversion |
| `native/cpp/CMakeLists.txt` | `versopad_analysis` (static) + `versopad_core` (shared, JNI) |

`native/cpp/tests/**` is lane 7's; nothing there was touched.

## API (`analysis.h`, namespace `versopad`)

```cpp
struct LineAnalysis { size_t index; std::string text; size_t wordCount; size_t syllables; };
struct TextAnalysis { size_t lineCount, wordCount, charCount, totalSyllables;
                      std::vector<LineAnalysis> lines; };

TextAnalysis analyzeText(const std::string& textUtf8);
std::string  toJson(const TextAnalysis& analysis);
std::string  analyzeTextJson(const std::string& textUtf8); // analyze + serialize
int          countSyllablesInWord(const std::string& word); // exposed for tests
size_t       countCodePoints(const std::string& utf8);      // exposed for tests
```

`analyzeTextJson` and `countSyllablesInWord` are also visible
unqualified (using-declarations) so host tests can call them either way.

## Contract behavior / algorithm notes

- **Lines**: split on `\n`; empty text = 0 lines; a trailing `\n`
  does not add an empty line. So `"\n"` = 1 empty line,
  `"a\n\n"` = lines `"a"`, `""`. No CRLF normalization — a `\r`
  remains part of its line's text (escaped as `\r` in JSON).
- **Words**: maximal runs of `[A-Za-z']` containing ≥1 letter.
  `"don't"` = 1 word, `"'''"` = 0 words, digits/punctuation break
  runs, curly apostrophe (U+2019) breaks runs.
- **charCount**: Unicode code points (UTF-8 leading bytes). Exact
  for well-formed UTF-8, which is all the JNI bridge can produce.
  Invalid bytes count deterministically (each non-continuation byte
  = 1) and pass through in line text.
- **Syllables** (contract heuristic, verbatim): lowercase, keep
  a–z only; empty → 0; length ≤ 3 → 1; else count vowel groups
  (runs of `[aeiouy]` — note `y` is a vowel), then:
  silent-e subtract unless `[^aeiouy]le$`; `-ed` subtract unless
  preceded by `t`/`d`; `-es` subtract unless preceded by `s`/`x`/`z`
  or ending `ches`/`shes`; minimum 1. The three adjustments are
  mutually exclusive by ending, so at most one subtraction applies.
  Spot values: hello 2, write 1, everyday **4** (e·e·y·ay per the
  algorithm — known-imperfect, UI labels it "estimated"), table 2,
  walked 1, wanted 2, style 1, whistle 2, watches 2, makes 1,
  rhythm 1, queue 1, don't 1.
- **JSON**: compact, contract key order
  (`schemaVersion, lineCount, wordCount, charCount, totalSyllables,
  lines[{index, text, wordCount, syllables}]`). String escaping:
  `\"`, `\\`, `\b \f \n \r \t`, other control chars as `\u00XX`
  (lowercase hex), UTF-8 bytes pass through unescaped. Consumers
  must parse JSON (golden vectors compare parsed values, not raw
  strings — Python `json.dumps` whitespace/escaping differs).

## JNI bridge

```cpp
extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_analyzeText(JNIEnv* env, jobject thiz, jstring text);
```

Kotlin side (lane 5) declares, in package `com.coldakoda.versopad`:

```kotlin
object NativeCore {
    init { System.loadLibrary("versopad_core") }
    external fun analyzeText(text: String): String
}
```

An instance method, `object` method, or `@JvmStatic` companion
method all link to this symbol (the `jobject` parameter is
ABI-compatible with the `jclass` a static method receives).
Verified against lane 5's landed `NativeCore.kt` (Kotlin `object`,
`System.loadLibrary("versopad_core")`).

**Payload**: contract request JSON in, result JSON out, per
`docs/CONTRACT.md` and lane 5's plugin (which builds
`{"schemaVersion":1,"text":...}` with `JSONObject` and validates
the result's `schemaVersion`). The bridge contains a small strict
JSON reader that extracts `"text"` (full unescaping incl.
`\uXXXX` surrogate pairs; unknown fields skipped at any depth,
capped at 64; trailing garbage rejected). `schemaVersion`, if
present, must be `1`. Tolerance: input whose first non-whitespace
character is not `{` is treated as raw text to analyze, so a
plain-text caller also works. Malformed request JSON, missing /
non-string `"text"`, unsupported `schemaVersion`, and null input
throw `IllegalArgumentException` with a specific message.
Note for coordinator/lane 5: the plugin currently catches only
`LinkageError` around the call, so an `IllegalArgumentException`
(unreachable via the plugin's own request construction) would
propagate — add a catch if a graceful reject is wanted.

Encoding is handled manually, not via `GetStringUTFChars` /
`NewStringUTF` (those use *modified* UTF-8, which would corrupt
emoji and NUL): UTF-16 → standard UTF-8 combining surrogate pairs,
core runs, JSON UTF-8 → UTF-16 for `NewString`. Unpaired surrogates
and invalid sequences become U+FFFD. Null input throws
`IllegalArgumentException("analyzeText: text must not be null")`;
C++ exceptions are caught and rethrown as `RuntimeException` — none
cross the JNI boundary. The returned string is the analysis JSON;
Kotlin parses it into the contract `TextAnalysis` shape.

## CMake / Gradle integration (for coordinator)

`CMakeLists.txt` builds `versopad_analysis` (static, PIC, host-test
linkable) and `versopad_core` (shared: `jni_bridge.cpp` + analysis).
C++17, `-Wall -Wextra`. On Android the NDK sysroot provides `jni.h`;
on host it uses `find_package(JNI)` (honors `JAVA_HOME`) and, if no
JDK is found, builds the analysis library only with a clear warning.
Option `-DVERSOPAD_BUILD_JNI=OFF` skips the shared library.

In `android/app/build.gradle.kts` (path is relative to `android/app/`):

```kotlin
android {
    defaultConfig {
        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        }
        externalNativeBuild {
            cmake {
                // REQUIRED: default ANDROID_STL=system lacks the full
                // C++ standard library this code uses. c++_static
                // avoids packaging libc++_shared.so per ABI.
                arguments += "-DANDROID_STL=c++_static"
            }
        }
    }
    externalNativeBuild {
        cmake {
            path = file("../../native/cpp/CMakeLists.txt")
            version = "3.22.1" // or whatever SDK CMake lane 1 installed
        }
    }
}
```

ABI notes: `arm64-v8a` covers Jane's Note10+ and virtually all
current devices; `armeabi-v7a` covers old 32-bit hardware;
`x86_64` is for emulators. 32-bit `x86` is omitted (dead platform).
If APK size matters for M0, `arm64-v8a` + `x86_64` alone is fine.
Unstripped `.so` sizes with `c++_static`: arm64 833 KB,
armeabi-v7a 639 KB, x86_64 775 KB (AGP strips debug info in the APK).

## Verification (host, 2026-12-28)

Toolchain: g++ 13.3.0, CMake 3.28.3, JDK 17 headers, NDK r27c
(`~/workspace/android-tools/android-ndk-r27c`). Smoke harness lived
in `/tmp` only — nothing test-related was added to the repo.

1. `g++ -std=c++17 -Wall -Wextra -Wpedantic -c analysis.cpp` — clean.
   Same for `jni_bridge.cpp` against JDK 17 `jni.h` — clean;
   `nm` shows exported `Java_com_coldakoda_versopad_NativeCore_analyzeText`.
2. Assertion harness: 32 syllable cases (incl. all contract
   examples above) + exact-JSON checks for `""` and `"hello world"`
   — all passed. Sample outputs:
   - `""` → `{"schemaVersion":1,"lineCount":0,"wordCount":0,"charCount":0,"totalSyllables":0,"lines":[]}`
   - `"Hello, table!\nWalked everyday, wanted more.\n"` → lineCount 2,
     wordCount 6, charCount 44, totalSyllables 12
   - emoji/café/quotes/tab sample: charCount counts 🔥 and é as one
     code point each; `\"`, `\\`, `\t`, `\r`, `\u001c` escaping verified.
3. **Cross-implementation fuzz**: an independent Python
   implementation written from the contract text vs. the C++ core on
   411 texts (11 fixed edge cases + 400 randomized from a hostile
   alphabet incl. emoji, curly quotes, control chars, `le/ed/es/
   ches/shes` fragments) — parsed JSON identical in all 411.
4. CMake host build (`JAVA_HOME` = JDK 17): builds
   `libversopad_analysis.a` + `libversopad_core.so`, no warnings.
5. NDK cross-compile (`android-26`, `c++_static`) for `arm64-v8a`,
   `armeabi-v7a`, `x86_64` — all succeed, no warnings; arm64 `.so`
   is AArch64 ELF exporting the JNI symbol.
6. **JNI runtime test** on host JVM with a stub
   `com.coldakoda.versopad.NativeCore` class loading the host `.so`:
   contract request JSON
   `{"schemaVersion":1,"text":"Hello table \ud83d\udd25\nwalked everyday"}`
   → charCount 29 (emoji = 1 code point), totalSyllables 9; returned
   JSON verified code-point-exact (U+1F525 and U+00E9 round-trip);
   escape/unknown-field request and raw-text input also correct;
   `schemaVersion:2`, missing `"text"`, numeric `"text"`, trailing
   garbage, and `null` each throw `IllegalArgumentException` with a
   specific message.
7. **Cross-lane golden vectors**: lane 7's `native/cpp/tests/host_test.cpp`
   compiled against this `analysis.cpp` and run on
   `reference/golden_vectors.json` — **39 passed, 0 failed**.

Not verified here (needs integration): on-device load under ART,
Kotlin declaration match (lane 5), Gradle `externalNativeBuild`
wiring (coordinator).

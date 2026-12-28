package com.coldakoda.versopad

/**
 * JNI entry points to the C++ analysis core (native/cpp, lane 2 in M1).
 *
 * The shared library must be named `versopad_core`
 * (CMake: `add_library(versopad_core SHARED ...)`), producing
 * `libversopad_core.so` in the APK.
 *
 * JSON in/out keeps the JNI surface tiny while the analysis shape evolves:
 *
 *  - [nativeSetDictionary] receives the raw bytes of the bundled
 *    `assets/cmudict.tsv` (UTF-8, `word<TAB>PHONEME PHONEME...` per line,
 *    see docs/CONTRACT.md "Dictionary asset") exactly once, lazily, from
 *    [VersoPadNativePlugin]. It returns true iff the C++ core parsed the
 *    bytes and now has a usable dictionary; false means "invalid/empty
 *    dictionary" and the core must keep serving the heuristic fallback
 *    with `dictionaryLoaded:false` — never a crash, never a throw for
 *    merely-bad data.
 *  - [analyzeText] takes the contract v2 request JSON
 *    `{"schemaVersion":2,"text":"...","strictness":0.7,"overrides":{...}}`
 *    and returns the contract v2 result JSON string.
 *  - [rhymeSearch] takes
 *    `{"schemaVersion":2,"word":"cat","strictness":0.7,"limit":50,`
 *    optional `"minSyllables"/"maxSyllables"/"minLength"/"maxLength"`
 *    (omitted when unset), `"overrides":{...}}`
 *    and returns `{"schemaVersion":2,"results":[...],`
 *    `"dictionaryLoaded":boolean}` as a JSON string.
 *
 * JNI symbols the C++ side must export (this is a Kotlin `object`, so the
 * second parameter is the singleton instance, i.e. `jobject`, not `jclass`;
 * no `@JvmStatic` anywhere):
 *
 *   Java_com_coldakoda_versopad_NativeCore_nativeSetDictionary
 *     (JNIEnv* env, jobject thiz, jbyteArray dictionaryBytes) -> jboolean
 *   Java_com_coldakoda_versopad_NativeCore_analyzeText
 *     (JNIEnv* env, jobject thiz, jstring requestJson) -> jstring
 *   Java_com_coldakoda_versopad_NativeCore_rhymeSearch
 *     (JNIEnv* env, jobject thiz, jstring requestJson) -> jstring
 *
 * If the library is missing or fails to load, first access throws
 * [UnsatisfiedLinkError] / [ExceptionInInitializerError] (both
 * [LinkageError]); the plugin catches that and rejects with
 * code "NATIVE_UNAVAILABLE" instead of crashing the app. A missing
 * dictionary *asset* is different: the plugin simply never calls
 * [nativeSetDictionary], and analyze/rhymeSearch report
 * `dictionaryLoaded:false`.
 */
object NativeCore {

    init {
        System.loadLibrary("versopad_core")
    }

    /** Hands the cmudict.tsv bytes to the core. True iff a dictionary loaded. */
    external fun nativeSetDictionary(dictionaryBytes: ByteArray): Boolean

    /** Contract v2 analyze request JSON in, result JSON out. */
    external fun analyzeText(requestJson: String): String

    /** Contract v2 rhymeSearch request JSON in, result JSON out. */
    external fun rhymeSearch(requestJson: String): String
}

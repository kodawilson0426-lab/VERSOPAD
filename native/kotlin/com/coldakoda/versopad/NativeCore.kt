package com.coldakoda.versopad

/**
 * JNI entry point to the C++ analysis core (native/cpp, lane 6).
 *
 * The shared library must be named `versopad_core`
 * (CMake: `add_library(versopad_core SHARED ...)`), producing
 * `libversopad_core.so` in the APK.
 *
 * [analyzeText] takes the contract request JSON
 * (`{"schemaVersion":1,"text":"..."}`) and returns the contract result JSON
 * as a string; see docs/CONTRACT.md "Analysis contract". JSON in/out keeps
 * the JNI surface to a single method while the analysis shape evolves.
 *
 * JNI symbol the C++ side must export (this is a Kotlin `object`, so the
 * second parameter is the singleton instance, i.e. `jobject`, not `jclass`):
 *
 *   Java_com_coldakoda_versopad_NativeCore_analyzeText
 *     (JNIEnv* env, jobject thiz, jstring requestJson) -> jstring
 *
 * If the library is missing or fails to load, first access throws
 * [UnsatisfiedLinkError] / [ExceptionInInitializerError] (both
 * [LinkageError]); the plugin catches that and rejects with
 * code "NATIVE_UNAVAILABLE" instead of crashing the app.
 */
object NativeCore {

    init {
        System.loadLibrary("versopad_core")
    }

    external fun analyzeText(text: String): String
}

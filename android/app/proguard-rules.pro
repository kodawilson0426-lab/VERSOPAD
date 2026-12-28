# VersoPad R8/ProGuard rules (S7 / M9 release prep).
# Applied to the release buildType together with
# proguard-android-optimize.txt (see android/app/build.gradle).
# Goal: shrink + obfuscate our code without breaking reflection-based
# Capacitor plugin loading or the WebView JavaScript bridge.

# --- Capacitor runtime -------------------------------------------------
# The bridge loads plugin classes by name (capacitor.plugins.json) and
# dispatches @PluginMethod methods reflectively, so annotated plugin
# classes and their plugin methods must keep their names.
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.annotation.PluginMethod <methods>;
}
# Plugin call/result data crosses the bridge as JSON built from
# reflection over these types.
-keep class com.getcapacitor.JSObject { *; }
-keep class com.getcapacitor.JSArray { *; }
-dontwarn com.getcapacitor.**

# --- WebView JavaScript interface --------------------------------------
# Anything exposed to JS via @JavascriptInterface is called by name.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# --- Kotlin / AndroidX --------------------------------------------------
# Keep generic signatures and annotations (Kotlin metadata, AndroidX
# lifecycle/reflection helpers) so R8 does not strip what they read.
-keepattributes Signature, InnerClasses, EnclosingMethod, *Annotation*
-keepattributes RuntimeVisibleAnnotations, RuntimeVisibleParameterAnnotations
-dontwarn kotlin.**
-dontwarn org.jetbrains.annotations.**

# --- Crash deobfuscation ------------------------------------------------
# Preserve line numbers in stack traces; the mapping file produced by
# the release build (app/build/outputs/mapping/release/mapping.txt)
# must be archived with every distributed build to deobfuscate reports.
-keepattributes SourceFile, LineNumberTable
-renamesourcefileattribute SourceFile

# --- Native (C++ analysis core via JNI) ---------------------------------
# JNI entry points are looked up by mangled name from native code.
-keepclasseswithmembernames class * {
    native <methods>;
}

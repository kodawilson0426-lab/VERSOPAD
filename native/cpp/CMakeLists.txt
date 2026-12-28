# VersoPad native core — CMake build.
#
# Android (primary): Gradle externalNativeBuild points here; the NDK
# toolchain provides jni.h and the ANDROID variable. Produces
# libversopad_core.so per ABI. See docs/lanes/L6-cpp.md for the
# Gradle snippet (including the required ANDROID_STL argument).
#
# Host (secondary): `cmake -S native/cpp -B build && cmake --build build`
# builds the same library if a JDK is findable (JAVA_HOME); without
# one it builds only the analysis library and says so. Host tests
# may also compile analysis.cpp directly with g++ — it has no JNI
# or platform dependency.
cmake_minimum_required(VERSION 3.18)
project(versopad_core CXX)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release)
endif()

# Pure analysis logic: no JNI, no platform headers. Static so host
# tests can link it directly; PIC so it can go into the shared lib.
add_library(versopad_analysis STATIC analysis.cpp)
target_include_directories(versopad_analysis PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_compile_features(versopad_analysis PUBLIC cxx_std_17)
set_target_properties(versopad_analysis PROPERTIES
    POSITION_INDEPENDENT_CODE ON)

if(NOT MSVC)
    target_compile_options(versopad_analysis PRIVATE -Wall -Wextra)
endif()

# JNI shared library loaded by Kotlin via System.loadLibrary("versopad_core").
option(VERSOPAD_BUILD_JNI "Build the JNI shared library" ON)
if(VERSOPAD_BUILD_JNI)
    set(VERSOPAD_JNI_AVAILABLE TRUE)
    if(NOT ANDROID)
        # On Android the NDK sysroot already provides jni.h; on the
        # host, locate the JDK's headers (honors JAVA_HOME).
        find_package(JNI QUIET)
        if(NOT JNI_FOUND)
            set(VERSOPAD_JNI_AVAILABLE FALSE)
            message(WARNING
                "JNI headers not found (set JAVA_HOME to a JDK): "
                "building versopad_analysis only, skipping versopad_core.")
        endif()
    endif()

    if(VERSOPAD_JNI_AVAILABLE)
        add_library(versopad_core SHARED jni_bridge.cpp)
        target_link_libraries(versopad_core PRIVATE versopad_analysis)
        target_compile_features(versopad_core PRIVATE cxx_std_17)
        if(NOT MSVC)
            target_compile_options(versopad_core PRIVATE -Wall -Wextra)
        endif()
        if(NOT ANDROID AND JNI_FOUND)
            target_include_directories(versopad_core PRIVATE ${JNI_INCLUDE_DIRS})
        endif()
    endif()
endif()

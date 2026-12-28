#!/usr/bin/env bash
# verify-apk.sh — VersoPad APK QA checks.
#
# Usage:
#   scripts/verify-apk.sh [path-to.apk] [--version-name X] [--version-code N]
#                         [--package ID] [--min-sdk N] [--target-sdk N]
#
# Defaults are derived from the project, not hardcoded per release:
#   versionName / versionCode / package  android/app/build.gradle
#                                        (versionName falls back to
#                                        package.json "version")
#   minSdk / targetSdk                   android/variables.gradle
#   APK path                             releases/VersoPad-<versionName>-debug.apk
# Every default can be overridden by flag or environment:
#   VERSOPAD_EXPECTED_PACKAGE, VERSOPAD_EXPECTED_VERSION_NAME,
#   VERSOPAD_EXPECTED_VERSION_CODE, VERSOPAD_EXPECTED_SDK_VERSION,
#   VERSOPAD_EXPECTED_TARGET_SDK_VERSION, VERSOPAD_APK
# Flags win over environment; environment wins over derived defaults.
# Older APKs therefore check without editing this script, e.g.:
#   scripts/verify-apk.sh releases/VersoPad-0.1.0-debug.apk \
#     --version-name 0.1.0 --version-code 1
#
# Runs, using the highest-version build-tools under
# ~/workspace/android-sdk/build-tools/ (override with ANDROID_HOME or
# VERSOPAD_BUILD_TOOLS):
#   1. apksigner verify --verbose
#   2. zipalign -c -v 4
#   3. aapt2 dump badging, asserting package / versionName /
#      versionCode / sdkVersion (minSdk) / targetSdkVersion.
# Prints a PASS/FAIL summary. Exit 0 = all checks pass,
# 1 = a check failed, 2 = usage / environment error.
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
APP_GRADLE="$PROJECT_ROOT/android/app/build.gradle"
VARIABLES_GRADLE="$PROJECT_ROOT/android/variables.gradle"
PACKAGE_JSON="$PROJECT_ROOT/package.json"

# First sed capture group from a file, empty when absent/unreadable.
# Project files are only read as text here, never executed/sourced.
first_capture() {
  [ -f "$1" ] || return 0
  sed -n "s/$2/\\1/p" "$1" 2>/dev/null | head -n 1
}

DERIVED_VERSION_NAME="$(first_capture "$APP_GRADLE" '.*versionName[ =]*"\([^"]*\)".*')"
if [ -z "$DERIVED_VERSION_NAME" ]; then
  DERIVED_VERSION_NAME="$(first_capture "$PACKAGE_JSON" '.*"version":[[:space:]]*"\([^"]*\)".*')"
fi
DERIVED_VERSION_CODE="$(first_capture "$APP_GRADLE" '.*versionCode[ =]*\([0-9][0-9]*\).*')"
DERIVED_PACKAGE="$(first_capture "$APP_GRADLE" '.*applicationId[ =]*"\([^"]*\)".*')"
DERIVED_SDK_VERSION="$(first_capture "$VARIABLES_GRADLE" '.*minSdkVersion[ =]*\([0-9][0-9]*\).*')"
DERIVED_TARGET_SDK_VERSION="$(first_capture "$VARIABLES_GRADLE" '.*targetSdkVersion[ =]*\([0-9][0-9]*\).*')"
PACKAGE_JSON_VERSION="$(first_capture "$PACKAGE_JSON" '.*"version":[[:space:]]*"\([^"]*\)".*')"

EXPECTED_PACKAGE="${VERSOPAD_EXPECTED_PACKAGE:-${DERIVED_PACKAGE:-com.coldakoda.versopad}}"
EXPECTED_VERSION_NAME="${VERSOPAD_EXPECTED_VERSION_NAME:-$DERIVED_VERSION_NAME}"
EXPECTED_VERSION_CODE="${VERSOPAD_EXPECTED_VERSION_CODE:-$DERIVED_VERSION_CODE}"
EXPECTED_SDK_VERSION="${VERSOPAD_EXPECTED_SDK_VERSION:-${DERIVED_SDK_VERSION:-26}}"
EXPECTED_TARGET_SDK_VERSION="${VERSOPAD_EXPECTED_TARGET_SDK_VERSION:-${DERIVED_TARGET_SDK_VERSION:-37}}"
APK="${VERSOPAD_APK:-}"

usage() {
  echo "Usage: $0 [path-to.apk] [--version-name X] [--version-code N] [--package ID] [--min-sdk N] [--target-sdk N]" >&2
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --version-name) [ "$#" -ge 2 ] || { usage; exit 2; }; EXPECTED_VERSION_NAME="$2"; shift 2 ;;
    --version-code) [ "$#" -ge 2 ] || { usage; exit 2; }; EXPECTED_VERSION_CODE="$2"; shift 2 ;;
    --package)      [ "$#" -ge 2 ] || { usage; exit 2; }; EXPECTED_PACKAGE="$2"; shift 2 ;;
    --min-sdk)      [ "$#" -ge 2 ] || { usage; exit 2; }; EXPECTED_SDK_VERSION="$2"; shift 2 ;;
    --target-sdk)   [ "$#" -ge 2 ] || { usage; exit 2; }; EXPECTED_TARGET_SDK_VERSION="$2"; shift 2 ;;
    -h|--help)      usage; exit 2 ;;
    --*)            echo "FAIL: unknown option: $1" >&2; usage; exit 2 ;;
    *)
      if [ -n "$APK" ]; then
        echo "FAIL: more than one APK path given" >&2; usage; exit 2
      fi
      APK="$1"; shift ;;
  esac
done

if [ -z "$EXPECTED_VERSION_NAME" ] || [ -z "$EXPECTED_VERSION_CODE" ]; then
  echo "FAIL: could not derive expected versionName/versionCode from android/app/build.gradle or package.json; pass --version-name/--version-code" >&2
  exit 2
fi
case "$EXPECTED_VERSION_CODE" in
  *[!0-9]*|'') echo "FAIL: expected versionCode is not a number: $EXPECTED_VERSION_CODE" >&2; exit 2 ;;
esac

if [ -z "$APK" ]; then
  APK="$PROJECT_ROOT/releases/VersoPad-$EXPECTED_VERSION_NAME-debug.apk"
fi
if [ ! -f "$APK" ]; then
  echo "FAIL: APK not found: $APK" >&2
  exit 2
fi

failures=0
checks=0
pass() { checks=$((checks + 1)); echo "PASS: $1"; }
fail() { checks=$((checks + 1)); failures=$((failures + 1)); echo "FAIL: $1"; }

# Locate build-tools: explicit override, else highest version under the SDK.
BUILD_TOOLS="${VERSOPAD_BUILD_TOOLS:-}"
if [ -z "$BUILD_TOOLS" ]; then
  SDK_ROOT="${ANDROID_HOME:-$HOME/workspace/android-sdk}"
  if [ -d "$SDK_ROOT/build-tools" ]; then
    BUILD_TOOLS="$(ls -d "$SDK_ROOT"/build-tools/*/ 2>/dev/null | sort -V | tail -n 1)"
    BUILD_TOOLS="${BUILD_TOOLS%/}"
  fi
fi
if [ -z "$BUILD_TOOLS" ] || [ ! -d "$BUILD_TOOLS" ]; then
  echo "FAIL: Android build-tools not found (looked under ${ANDROID_HOME:-$HOME/workspace/android-sdk}/build-tools; set ANDROID_HOME or VERSOPAD_BUILD_TOOLS)" >&2
  exit 2
fi

APKSIGNER="$BUILD_TOOLS/apksigner"
ZIPALIGN="$BUILD_TOOLS/zipalign"
AAPT2="$BUILD_TOOLS/aapt2"
for tool in "$APKSIGNER" "$ZIPALIGN" "$AAPT2"; do
  if [ ! -x "$tool" ]; then
    echo "FAIL: required tool not executable: $tool" >&2
    exit 2
  fi
done

# apksigner is a Java program: make sure a JDK is reachable even when the
# caller did not export JAVA_HOME/PATH (prefer JDK 21 under android-tools).
if ! command -v java >/dev/null 2>&1; then
  for candidate in "${JAVA_HOME:-}" "$HOME"/workspace/android-tools/jdk-21* "$HOME"/workspace/android-tools/jdk-*; do
    if [ -n "$candidate" ] && [ -x "$candidate/bin/java" ]; then
      PATH="$candidate/bin:$PATH"
      export PATH
      break
    fi
  done
fi
if ! command -v java >/dev/null 2>&1; then
  echo "FAIL: java not found on PATH and no JDK under ~/workspace/android-tools (apksigner needs Java; set JAVA_HOME)" >&2
  exit 2
fi

echo "APK:         $APK"
echo "Build-tools: $BUILD_TOOLS"
echo "Expecting:   $EXPECTED_PACKAGE versionName=$EXPECTED_VERSION_NAME versionCode=$EXPECTED_VERSION_CODE minSdk=$EXPECTED_SDK_VERSION targetSdk=$EXPECTED_TARGET_SDK_VERSION"
if [ -n "$PACKAGE_JSON_VERSION" ] && [ -n "$DERIVED_VERSION_NAME" ] \
   && [ "$PACKAGE_JSON_VERSION" != "$DERIVED_VERSION_NAME" ]; then
  echo "WARNING: package.json version ($PACKAGE_JSON_VERSION) != android/app/build.gradle versionName ($DERIVED_VERSION_NAME); they should be kept in sync."
fi
echo

echo "== apksigner verify --verbose =="
if "$APKSIGNER" verify --verbose "$APK"; then
  pass "apksigner verify"
else
  fail "apksigner verify (exit $?)"
fi
echo

echo "== zipalign -c -v 4 =="
if "$ZIPALIGN" -c -v 4 "$APK"; then
  pass "zipalign check (4-byte alignment)"
else
  fail "zipalign check (exit $?)"
fi
echo

echo "== aapt2 dump badging =="
BADGING="$("$AAPT2" dump badging "$APK" 2>&1)"
AAPT2_STATUS=$?
echo "$BADGING"
echo
if [ "$AAPT2_STATUS" -ne 0 ]; then
  fail "aapt2 dump badging (exit $AAPT2_STATUS)"
else
  pass "aapt2 dump badging"

  # package: name='com.coldakoda.versopad' versionCode='5' versionName='0.5.0' ...
  PACKAGE_NAME="$(printf '%s\n' "$BADGING" | sed -n "s/^package: name='\([^']*\)'.*/\1/p" | head -n 1)"
  VERSION_NAME="$(printf '%s\n' "$BADGING" | sed -n "s/^package:.*versionName='\([^']*\)'.*/\1/p" | head -n 1)"
  VERSION_CODE="$(printf '%s\n' "$BADGING" | sed -n "s/^package:.*versionCode='\([^']*\)'.*/\1/p" | head -n 1)"
  # minSdkVersion:'26'  /  targetSdkVersion:'37'
  SDK_VERSION="$(printf '%s\n' "$BADGING" | sed -n "s/^minSdkVersion:'\([^']*\)'.*/\1/p" | head -n 1)"
  TARGET_SDK_VERSION="$(printf '%s\n' "$BADGING" | sed -n "s/^targetSdkVersion:'\([^']*\)'.*/\1/p" | head -n 1)"

  if [ "$PACKAGE_NAME" = "$EXPECTED_PACKAGE" ]; then
    pass "package name is $EXPECTED_PACKAGE"
  else
    fail "package name is '${PACKAGE_NAME:-<missing>}', expected $EXPECTED_PACKAGE"
  fi

  if [ "$VERSION_NAME" = "$EXPECTED_VERSION_NAME" ]; then
    pass "versionName is $EXPECTED_VERSION_NAME"
  else
    fail "versionName is '${VERSION_NAME:-<missing>}', expected $EXPECTED_VERSION_NAME"
  fi

  if [ "$VERSION_CODE" = "$EXPECTED_VERSION_CODE" ]; then
    pass "versionCode is $EXPECTED_VERSION_CODE"
  else
    fail "versionCode is '${VERSION_CODE:-<missing>}', expected $EXPECTED_VERSION_CODE"
  fi

  if [ "$SDK_VERSION" = "$EXPECTED_SDK_VERSION" ]; then
    pass "sdkVersion (minSdk) is $EXPECTED_SDK_VERSION"
  else
    fail "sdkVersion (minSdk) is '${SDK_VERSION:-<missing>}', expected $EXPECTED_SDK_VERSION"
  fi

  if [ "$TARGET_SDK_VERSION" = "$EXPECTED_TARGET_SDK_VERSION" ]; then
    pass "targetSdkVersion is $EXPECTED_TARGET_SDK_VERSION"
  else
    fail "targetSdkVersion is '${TARGET_SDK_VERSION:-<missing>}', expected $EXPECTED_TARGET_SDK_VERSION"
  fi
fi

echo
echo "== Summary =="
if [ "$failures" -eq 0 ]; then
  echo "PASS: all $checks checks passed for $APK"
  exit 0
else
  echo "FAIL: $failures of $checks checks failed for $APK"
  exit 1
fi

#!/usr/bin/env bash
# verify-apk.sh — VersoPad APK QA checks (M1: expects 0.2.0 / versionCode 2 by default).
#
# Usage: scripts/verify-apk.sh <path-to.apk>
#
# Runs, using the highest-version build-tools under
# ~/workspace/android-sdk/build-tools/ (override with ANDROID_HOME or
# VERSOPAD_BUILD_TOOLS):
#   1. apksigner verify --verbose
#   2. zipalign -c -v 4
#   3. aapt2 dump badging, asserting:
#        package name       com.coldakoda.versopad
#        versionName        0.2.0   (override: VERSOPAD_EXPECTED_VERSION_NAME)
#        versionCode        2       (override: VERSOPAD_EXPECTED_VERSION_CODE)
#        sdkVersion         26        (override: VERSOPAD_EXPECTED_SDK_VERSION)
#        targetSdkVersion   37        (override: VERSOPAD_EXPECTED_TARGET_SDK_VERSION)
# Expected values are parameterized so older/newer APKs can be checked
# without editing this script, e.g.:
#   VERSOPAD_EXPECTED_VERSION_NAME=0.1.0 VERSOPAD_EXPECTED_VERSION_CODE=1 \
#     scripts/verify-apk.sh releases/VersoPad-0.1.0-debug.apk
# Prints a PASS/FAIL summary. Exit 0 = all checks pass,
# 1 = a check failed, 2 = usage / environment error.
set -u

EXPECTED_PACKAGE="${VERSOPAD_EXPECTED_PACKAGE:-com.coldakoda.versopad}"
EXPECTED_VERSION_NAME="${VERSOPAD_EXPECTED_VERSION_NAME:-0.2.0}"
EXPECTED_VERSION_CODE="${VERSOPAD_EXPECTED_VERSION_CODE:-2}"
EXPECTED_SDK_VERSION="${VERSOPAD_EXPECTED_SDK_VERSION:-26}"
EXPECTED_TARGET_SDK_VERSION="${VERSOPAD_EXPECTED_TARGET_SDK_VERSION:-37}"

failures=0
checks=0

pass() { checks=$((checks + 1)); echo "PASS: $1"; }
fail() { checks=$((checks + 1)); failures=$((failures + 1)); echo "FAIL: $1"; }

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 <path-to.apk>" >&2
  exit 2
fi

APK="$1"
if [ ! -f "$APK" ]; then
  echo "FAIL: APK not found: $APK" >&2
  exit 2
fi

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

  # package: name='com.coldakoda.versopad' versionCode='2' versionName='0.2.0' ...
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

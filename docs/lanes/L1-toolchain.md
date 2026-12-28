# L1 — Toolchain (VersoPad M0) — DONE, verified 2026-12-28

JDK 21 + Android SDK platform 37 + build-tools 37 installed and verified,
including a Java HTTPS fetch through the egress MITM proxy (proves Gradle
dependency downloads will work).

## Installed

| Component | Version | Path |
|---|---|---|
| Temurin JDK (free, Adoptium) | **21.0.13.1+2 LTS** (`openjdk version "21.0.13.1"`, `javac 21.0.13.1`) | `~/workspace/android-tools/jdk-21.0.13.1+2/` (347 MB) |
| Android SDK Platform | **37.0 rev 2** (`platforms;android-37.0`, `AndroidVersion.ApiLevel=37.0`) | `~/workspace/android-sdk/platforms/android-37.0/` (153 MB) |
| Android SDK Build-Tools | **37.0.0** (`build-tools;37.0.0`; aapt2 `2.20-15087165` runs) | `~/workspace/android-sdk/build-tools/37.0.0/` (152 MB) |
| Truststore for JDK 21 | JDK 21 stock `cacerts` + live Hatch egress CA | `~/workspace/android-tools/certs/truststore-jdk21.jks` (password `changeit`, alias `hatch-egress-ca`) |

Pre-existing, untouched: JDK 17 at `~/workspace/android-tools/jdk-17.0.21.1+2`,
Node v24.22.1, SDK platform 34 / build-tools 34.0.0, NDK 27.2.12479018
(`~/workspace/android-sdk/ndk/27.2.12479018`), CMake 3.22.1
(`~/workspace/android-sdk/cmake/3.22.1`), platform-tools 37.0.3,
cmdline-tools 12.0 (`~/workspace/android-sdk/cmdline-tools/latest`).

Notes on naming: there is **no plain `platforms;android-37` package** in the
repository — API 37 ships as `platforms;android-37.0` (installed, rev 2), with
`android-37.1` and `android-37.2` also available if the coordinator's AGP
asks for a minor version. `compileSdk 37` should resolve to the 37.0
platform. All SDK licenses were accepted (`yes | sdkmanager --licenses` →
"All SDK package licenses accepted."), so AGP can auto-download anything
else it needs (e.g. a 37.1/37.2 platform) without a license prompt.

JDK tarball: downloaded via curl from
`https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse`
(199 MB, `gzip -t` OK, sha256
`bb8a93f9ae6e7a693b2b721e85dbeff26ae1a77447985a8d7afcdd9c7cf6222e`).

## Environment the coordinator MUST use for Gradle builds

Export `JAVA_HOME` in its own statement before `PATH` (AGENTS.md quirk:
a single `export A=… PATH="$A/…"` expands PATH before A is set):

```bash
export JAVA_HOME=$HOME/workspace/android-tools/jdk-21.0.13.1+2
export ANDROID_HOME=$HOME/workspace/android-sdk
export ANDROID_SDK_ROOT=$HOME/workspace/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
export JDK_JAVA_OPTIONS="-Dhttps.proxyHost=hatch-egress-proxy -Dhttps.proxyPort=3128 -Dhttp.proxyHost=hatch-egress-proxy -Dhttp.proxyPort=3128 -Dhttp.nonProxyHosts=localhost|127.0.0.1 -Djava.net.preferIPv6Addresses=true -Djavax.net.ssl.trustStore=$HOME/workspace/android-tools/certs/truststore-jdk21.jks -Djavax.net.ssl.trustStorePassword=changeit"
```

Differences from the AGENTS.md (TV launcher) recipe: `JAVA_HOME` is JDK 21
(not 17) and the truststore is **`truststore-jdk21.jks`** (not
`truststore.jks` — see CA note below). The IPv6-loopback flag
(`-Djava.net.preferIPv6Addresses=true`) is retained: the sandbox intercepts
Java TCP to `127.0.0.1`, which breaks the Gradle daemon client.

For any further `sdkmanager` calls, add
`--sdk_root=$ANDROID_HOME --proxy=http --proxy_host=hatch-egress-proxy --proxy_port=3128`
with the same `JAVA_HOME`/`JDK_JAVA_OPTIONS` exported. No proxy
authentication was needed for Java/sdkmanager (host:port only).

## CA / truststore steps taken

- The live egress-proxy CA (`/etc/ssl/certs/hatch-egress-ca.pem`, subject
  `CN = Hatch Sandbox Egress CA, O = Hatch`) has SHA-256 fingerprint
  `0D:D6:EF:CD:F3:6E:8B:51:AB:50:65:47:C2:80:56:86:86:E4:D2:0C:F9:4C:7D:F5:E5:51:43:2F:C1:C7:7C:D9`.
- The pre-existing `~/workspace/android-tools/certs/truststore.jks` contains
  a **stale** `hatch-egress-ca` (fingerprint `86:FC:08:8B:…`, imported
  2026-12-26) — the CA has rotated again since. It was **left untouched**
  (other projects may still reference it); do not use it for VersoPad
  builds, Java HTTPS through the proxy will fail TLS with it.
- Created `truststore-jdk21.jks` alongside it: copied JDK 21's stock
  `lib/security/cacerts`, then
  `keytool -importcert -noprompt -alias hatch-egress-ca -file /etc/ssl/certs/hatch-egress-ca.pem -keystore truststore-jdk21.jks -storepass changeit`.
  Verified the imported fingerprint matches the live CA exactly.
- If a future build fails with `PKIX path validation failed` on a Google
  host, the CA has rotated again: re-import `/etc/ssl/certs/hatch-egress-ca.pem`
  into `truststore-jdk21.jks` (delete alias first) per AGENTS.md.

## Verification evidence

- `java -version` → `openjdk version "21.0.13.1" 2026-11-17 LTS`,
  `Temurin-21.0.13.1+2`; `javac -version` → `javac 21.0.13.1`.
- `sdkmanager --list_installed` shows (among pre-existing packages):
  `build-tools;37.0.0 | 37.0.0`, `platforms;android-37.0 | 2`,
  `cmake;3.22.1`, `platform-tools 37.0.3`.
- `build-tools/37.0.0/aapt2 version` → `Android Asset Packaging Tool (aapt) 2.20-15087165`.
- Trivial Java HTTPS fetch (`/tmp/FetchTest.java`, compiled and run with
  JDK 21 + the env above):
  - `HTTP 200 https://dl.google.com/android/repository/repository2-3.xml`
  - `HTTP 200 https://dl.google.com/dl/android/maven2/master-index.xml`
  - `HTTP 200 https://services.gradle.org/versions/current`
  (Google Maven + Gradle distribution downloads both reachable from Java.)

## Known quirks / not touched

- sdkmanager warns about a pre-existing inconsistency:
  `platforms;android-34` lives in `platforms/android-34-2` and
  `platforms;android-34-ext12` in `platforms/android-34`. Left as-is
  (other projects depend on the current layout); harmless for API 37 builds.
- NDK 27.2.12479018 and CMake 3.22.1 are present on disk (relevant to the
  C++ lane); sdkmanager's `--list_installed` did not print an `ndk;` line
  in the filtered output, but `ndk/27.2.12479018/source.properties` reads
  `Pkg.Revision = 27.2.12479018`. If AGP wants a different NDK/CMake
  version it can auto-download it (licenses accepted).
- No project source files were touched; only `~/workspace/android-tools/`,
  `~/workspace/android-sdk/`, `/tmp`, and this report.

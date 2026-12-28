# STATE — VersoPad (Universal Creative Writing Studio)

Updated: 2026-12-28.

- Phase: M0 in progress (Jane approved plan + start 2026-12-28; app named **VersoPad**, package `com.coldakoda.versopad`).
- Jane's decisions: master prompt is the governing spec; **the product
  will be an Android APK**; plan revised accordingly.
- Current plan: docs/REVISED-PLAN-2026-12-28.md (Capacitor 9 APK, rap
  vertical slice first, M0–M9 with acceptance criteria). §8 amendment
  (Jane, 2026-12-28): hybrid code structure — Kotlin native (SQLite,
  Keystore, files, audio) + TypeScript/React original UI on ProseMirror
  primitives + C++ native rhyme/flow core + Python reference/test
  vectors, one shared JSON contract; original code in all
  differentiating layers, open source as commodity infrastructure only,
  no external assets (own SVG icons, system fonts, no stock/templates);
  CMUdict open pronunciation data compiled into our own format is the
  one stated exception. M0 must prove the hybrid seam in the APK.
  §9 (Jane): some areas can be open source directly — Tier A original
  identity layers, Tier B license-gated open source for commodity/
  solved-hard areas behind adapters, Tier C study-only (competitors,
  GPL/AGPL, paid extensions, asset packs).
- Prior inspection: docs/INSPECTION-2026-12-28.md (platform/phase
  assumptions superseded by the revised plan).
- Toolchain verified: Node 24.22.1, SDK 34, JDK 17. Gap for Capacitor 9:
  install free JDK 21 + SDK platform 37 before M0.
- Waiting on Jane: nothing for M0; local git repo yes/no still open.
- Current task: M0 — toolchain install (JDK 21 + SDK 37), scaffold,
  installable proof APK proving hybrid seam (Kotlin SQLite save/load +
  C++ analysis call + TypeScript editor, autosave surviving app kill)
  for Note10+.

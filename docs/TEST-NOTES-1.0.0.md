# VersoPad 1.0.0 — test notes for Jane (2026-12-28 evening)

APK: `releases/VersoPad-1.0.0-debug.apk` — 13,335,828 bytes, sha256
`4e15c1a5518726dc2ba79cff431bd26d6e864ff92847d2de1fadc131fa63c8cc`,
versionCode 10, debug-signed, verify-apk 8/8, vitest 1083/1083.
Install over 0.7.0; documents carry over (additive only).

## New since 0.7.0 — please test
1. **Fit**: every screen on your phone — library, canvas, panels,
   sheets. Rotate landscape, split-screen, bigger system font.
   Anything clipped, tiny, or unreachable?
2. **Reader Mode**: Read button on a library card + in canvas.
   Typography controls, section jump, teleprompter play/pause
   (touch pauses), tap hides chrome. Try song/novel/screenplay.
3. **Pure Focus**: in canvas — chrome gone, dimming, typewriter
   scroll, timer/goal HUD, exit button/back. Keyboard up + landscape.
4. **Settings/Help**: header icons; theme graphite/paper/contrast,
   font size/spacing, dimming/rhyme/motion toggles — all should
   visibly work. First-run help shows once.
5. **Animations/look**: sheets, cards, rhyme highlights, board —
   smooth? Anything generic/basic? Reduced-motion in settings.
6. **Voice notes**: novel/screenplay/journal/general now have a
   Voice notes tab. Private docs: recording disabled with reason
   (takes aren't encrypted — honest limit).
7. **Search**: library search finds body text; private docs never
   show snippets.
8. **Rhyme**: slang words (finna, bruh, shawty…) rhyme properly;
   Flow view shows internal rhymes + coverage line.
9. **Screenplay**: page estimate with eighths; novel daily/session
   goals; board drag cancel/outside behavior.
10. **Cloud**: WebDAV/PocketBase verified against real local
    servers tonight. Firebase Storage needs Blaze billing — skip
    it under $0; registration doc corrected.

## Known limits
- Still nothing device-verified before your test; mic/share/
  keyboard/fold feel are yours to judge.
- PDF export is WinAnsi (CJK/emoji/RTL become "?"); DOCX/EPUB/
  TXT/MD/JSON are full Unicode.
- Pre-privatization voice takes remain unencrypted in IndexedDB
  (UI now says so); encrypted take storage is a future lane.
- Release signing still needs your keystore via secure entry.
- GitHub push of this checkpoint is queued for your approval.

## Added in 1.0.0
- Private docs can record voice takes now: encrypted with your
  passphrase, locked = no record/play. Make-private encrypts old
  takes; remove-privacy decrypts them with exact count first.
- Landscape sheets slide from the side; focus trap in dialogs.
- VersoPad stays out of Android Auto Backup/device transfer:
  export an encrypted backup before switching phones.

## Added in 1.0.0
- Rhyme results ordered by strength; Flow internal rhymes now
  dictionary-wide with exact coverage counts.
- Private beats encrypted like takes; legacy beat Encrypt button.
- Library: bulk select (tag/export/delete), duplicate, sort, pin.

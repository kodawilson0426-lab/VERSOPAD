# VersoPad — Store Listing Draft (D3 + G8; L4 1.2.0; wave6 lane8 2026-12-28 for 1.7.0)

Draft only. Nothing here is submitted, and no store account action has
been taken. Copy is written to match the 1.7.0 build as verified
off-device (`STATE.md`, vitest 1983/1983, verify-apk 8/8, tsc clean;
1.3.0–1.7.0 overnight waves: Tools hub/analyzers, genre packs,
rehearsal, poem forms, journal depth, FDX export, global search).
Privacy companion draft: `docs/PRIVACY-DRAFT.md` (not hosted, not
legal advice; Jane gates marked there).
items that still need Jane's on-device test,
his keystore, or provider registration are marked
**[device-unverified]** / **[pending]** and must be re-checked against
the actual submitted build before this copy is used anywhere public.
Do not claim a feature below that is not in the shipped build at
submission time.

## Title

**VersoPad — Writing Studio** (30-char store title limit: 25 chars)

Alternatives if taken / for A/B later: "VersoPad: Lyrics & Writing",
"VersoPad — Songs, Poems, Books". Package: `com.coldakoda.versopad`.

## Short description (≤80 chars)

> Local-first writing studio for songs, poems, novels, scripts & journals.

(72 chars. Alt: "Write songs, poems, novels and scripts — offline, private, no account.")

## Full description (draft)

VersoPad is a writing studio that lives on your phone, not in someone
else's cloud. No account. No ads. No tracking. Your words are stored
on your device, and writing works fully offline (sync is optional).

**Built for songwriters first.** Write in sections — verse, hook,
bridge, adlibs — with bar numbering and live analysis as you type:
syllables, stress patterns, and end-word rhymes colored by rhyme
family, powered by a full pronunciation dictionary bundled in the app.
A strictness control lets you demand perfect rhymes or open the door
to slant and assonance. Word Lab searches rhymes and a bundled
thesaurus (synonyms, antonyms, related words), alliteration and
pattern search included. Set your BPM and key, run the metronome,
play a beat against the page, and record voice takes pinned to the
section they belong to. **[device-unverified: microphone capture and
beat playback on real hardware]**

**One library for everything you write.** The same section engine
carries novels (chapters, scenes, board and binder, character/place
entities, word goals), poems (stanzas, flow view with dictionary-wide
internal rhyme), screenplays (Fountain import/export, Final Draft
FDX export, scene/character panels, page/runtime estimates), journals (calendar, streaks, daily
prompts, writing stats that never count private words), and
general documents. Snapshots, branching, diff, command palette, and
stage-light focus mode — current section lit, the rest dimmed — work
across all of them. Reader Mode presents any document as a clean
reading page, and Pure Focus strips the chrome away to just the page
with a session timer. Themes (system, graphite, paper, high
contrast), text size and line spacing, focus-dimming and
rhyme-highlight toggles, reduced motion, and built-in help are in
Settings. **[device-unverified: Reader/Pure Focus/settings rendering
on real hardware]**

**Tools that read the page with you — on-device.** The Tools hub
gathers flow, layers/strata, scene and voice, tension and motif,
harmony, rhetoric, and continuity checks, plus genre packs,
dictionary definitions and quick-search, knowledge lenses, poem
forms, and a rehearsal mode for reading work aloud. These are
writing aids, not verdicts: they surface patterns in your text
locally and leave every decision to you. Global search finds text
across your library (private entries stay out of it while locked).
**[device-unverified: Tools hub/analyzers/rehearsal/global search
rendering and performance on real hardware]**

**Private means private.** Mark an entry private and its body is
encrypted on-device with AES-GCM, key derived from your passphrase.
The stored title is just "Private entry", unlock happens in memory
only, and a wrong passphrase reveals nothing. There is no recovery
and no back door — that is the point. Privacy can be removed again,
but only from an unlocked entry and only after an explicit
confirmation that it will be stored as plain text. Voice takes and
beats attached to a private document are encrypted the same way and
cannot be recorded or played while it is locked.

**Your files, your formats.** Export TXT, Markdown, Word (DOCX), PDF,
EPUB, JSON backup, and Fountain/FDX for screenplays, through the system
share sheet. Compile a novel into a manuscript (title page, contents,
chapter page breaks), songs into a songbook, or a screenplay into a
Courier-formatted PDF. Import brings documents in as new copies — it
never overwrites what you have. Honest limit: PDF text is WinAnsi —
characters outside Latin-1 (CJK, emoji, RTL scripts) become "?" in
PDF; DOCX/EPUB/TXT/Markdown/JSON carry full Unicode.

**Optional encrypted backup & sync.** Export a passphrase-encrypted
backup of your whole library, or sync that encrypted bundle to your
own WebDAV server. Conflicts keep both copies and ask you; nothing is
ever silently overwritten, and no server ever sees your plaintext.
VersoPad deliberately stays out of Android Auto Backup and
phone-to-phone transfer, so your writing never silently travels in
plaintext — that also means a new phone restores nothing on its own:
export or sync your encrypted backup before you switch, then import
it on the new device.
Google Drive, Dropbox, Firebase, and self-hosted PocketBase sync are
built as optional, encrypted, your-own-account/server destinations —
VersoPad will never require an account. **[pending: Jane's provider
registration (Drive/Dropbox/Firebase stay setup-needed until then) and
real-account device tests; do not advertise any of them as available
until registered and device-tested. PocketBase needs only the user's
own server; WebDAV and PocketBase sync were verified off-device
against real servers (WsgiDAV, PocketBase 0.40.6; lane G7) but remain
device-unverified. Firebase sync additionally requires Google's
pay-as-you-go Blaze plan for Cloud Storage — it is not free-tier
eligible, so do not advertise Firebase as a free path; whether it
ships at all is Jane's Blaze/billing decision.]**

Honest limits, up front: rhyme analysis is dictionary-backed for
known words and clearly labeled *estimated* for words the dictionary
doesn't know; you can teach it your own pronunciations. Screenplay
page counts are a labelled estimate (55 lines/page, MORE/CONT'D
accounted), not a typeset proof, and the compiled screenplay PDF is
a Courier approximation (no dual-dialogue columns) — Fountain export
is the exact-fidelity path. Backup strength is your passphrase
strength. VersoPad is a writing tool, not a DAW — takes are for
capturing ideas against the page.

## Feature bullets (for listing / promo text)

- Local-first, offline, no account, no ads, no analytics/tracking
- Song sections with bar numbering; live syllable/stress/rhyme analysis
- Rhyme-family colors + strictness (perfect → slant → assonance)
- Word Lab: rhyme search, thesaurus, alliteration, pattern, saved words
- Metronome, per-song beat player, voice takes pinned to sections
  **[device-unverified]**
- Novel board/binder/entities/goals; screenplay Fountain round-trip + FDX export
- Tools hub: flow/layers/scene/tension/harmony/rhetoric/continuity
  analyzers, genre packs, poem forms, rehearsal mode, dictionary
  definitions/quick-search **[device-unverified]**
- Global search across the library (locked private entries excluded)
  **[device-unverified]**
- Private entries, AES-GCM encrypted (body, voice takes, beats),
  passphrase unlock; locked = no record/play
- Export TXT/Markdown/DOCX/PDF/EPUB/JSON/Fountain/FDX; safe import
- Compile manuscript/songbook/screenplay-PDF with title page +
  contents **[device-unverified]**; PDF is WinAnsi (see limits)
- Library bulk select/tag/export/delete, duplicate, sort, pin;
  snapshots with word-level diff; ideas inbox → section
- Encrypted whole-library backup; optional WebDAV/PocketBase sync,
  keep-both conflicts **[real-server verified off-device (G7);
  device-unverified]**
- Stage-light focus mode, snapshots/branching/diff, command palette
- Reader Mode (clean reading page, all document types) and Pure
  Focus (chrome-free page + session timer) **[device-unverified]**
- Themes (system/graphite/paper/high-contrast), writing size/spacing,
  focus dimming and rhyme-highlight toggles, reduced motion,
  first-run + reopenable help **[wired in 0.8.0; device-unverified]**

Not to claim yet: Drive/Dropbox/Firebase sync as available (Connect is
wired, but providers stay setup-needed until Jane registers them and
real-account sign-in is device-tested; Firebase also needs Jane's
Blaze-plan decision, above), WebDAV/PocketBase sync as
device-verified (real-server verified off-device only), any "cloud"
wording that implies a
VersoPad account or server, iOS/desktop versions, collaboration.

## Category / rating / contact (draft, Jane to confirm)

- Category: Productivity (alt: Tools). Tags: writing, lyrics,
  songwriting, journal, screenwriting, poetry.
- Content rating: expected Everyone (no user-generated content is
  shared by the app itself; questionnaire answers are Jane's to give
  at submission).
- Contact email / developer name / privacy-policy URL: **[pending —
  Jane supplies; a hosted privacy policy URL will likely be required
  by the store and by Google OAuth verification if Drive sync ships
  publicly. No URL is invented here.]**
- Price: **[pending — Jane's decision; nothing in the app currently
  charges anything.]**

## Privacy / Data-safety answers (draft)

Re-verify against the final submitted manifest and feature set
(`docs/RELEASE.md` gate). Plain-language companion:
`docs/PRIVACY-DRAFT.md`. Based on the 1.7.0 manifest (permissions
re-checked wave6 lane8: unchanged since 0.8.0)
(`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `INTERNET`) and code:

- **Data collected by VersoPad/developer: none.** No account, no
  analytics, no ads, no third-party tracking SDKs, no VersoPad server.
- **Data shared: none by default.** Data leaves the device only when
  the user explicitly exports/shares a file or configures and triggers
  sync to a destination they chose (their WebDAV or PocketBase server,
  or their own Drive/Dropbox/Firebase account once Jane registers
  those providers). Synced
  payload is an end-to-end-encrypted bundle; the destination sees
  ciphertext, size, timing, and bundle creation time — not content.
  Store-form wording must disclose this optional user-directed
  transfer accurately rather than a blanket "no data leaves the
  device."
- **Audio:** voice takes are recorded only when the user starts
  recording, stored on-device with the document (AES-GCM-encrypted
  for private documents, unplayable while locked), and included in
  exports/backups only as part of the user's own files/bundle.
  **[device-unverified]**
- **Encryption in transit:** sync transport is HTTPS-only (plain HTTP
  refused except localhost; cleartext forbidden in network security
  config). **Encryption at rest:** private entries AES-GCM on-device;
  sync credentials in Android Keystore-backed storage; ordinary
  documents in app-private SQLite. None of it enters Android backup
  or device transfer (next bullet).
- **Android Auto Backup / device transfer:** the manifest sets
  `allowBackup="false"`, and the Android 12+ data-extraction rules
  exclude every storage domain from both cloud backup and
  device-to-device transfer (legacy pre-12 backup rules likewise),
  so documents, WebView storage (localStorage + IndexedDB voice
  takes), private-entry ciphertext/metadata, and sync credentials
  are never carried by Android backup/migration — in plaintext or
  otherwise. This keeps the "data leaves only on export/sync"
  wording above accurate (lane I3, resolving H3 flag 6). Honest
  trade-off for the form and the listing copy: nothing restores
  automatically on a new phone/reinstall; the user's own
  passphrase-encrypted bundle export/optional sync is the only
  backup path.
- **Deletion:** delete documents in-app, or uninstall to remove local
  data. There is no Android Auto Backup copy to delete. Copies the
  user exported/synced are under the user's control at that
  destination.
- **Account deletion:** not applicable — no accounts.

### Permission justifications (store / review notes)

- `RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`): in-app voice takes for
  songwriting, requested at runtime only when recording starts.
  Microphone hardware declared not required, so the app installs on
  devices without one. No background recording.
- `com.coldakoda.versopad.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`:
  app-defined signature-level permission added by AndroidX in the
  merged manifest (protects dynamically registered receivers); it
  grants nothing to other apps and collects nothing. Present in the
  0.8.0 release badging (lane H3; re-check at final R8 re-run) — expect it in store permission
  lists; it needs no user-facing justification.
- `INTERNET`: solely optional, user-configured sync of the encrypted
  backup bundle to the user's own server/account. No request is made
  until the user configures sync and triggers it; no analytics/ads
  endpoints exist. `ACCESS_NETWORK_STATE` is deliberately not
  requested.

## Screenshot shot-list

Capture on Jane's Note10+ from the release-candidate build (real
device, real rendering — no emulator mockups passed off as device
shots). Use original sample text written for the listing; no
third-party lyrics, names, or logos. Dark graphite/amber identity
throughout; 6–8 shots, phone portrait first.

1. **Song canvas** — verse + hook sections, bar gutter, rhyme-family
   colors visible, stats bar. Caption: "Bars, rhymes and flow, live
   as you write."
2. **Word Lab** — rhyme results with strictness control (or thesaurus
   mode). Caption: "A rhyme and thesaurus lab that works offline."
3. **Pure Focus / stage-light** — chrome-free page, current section
   lit, rest dimmed. Caption: "Focus mode dims everything but the
   line you're on."
3b. **Reader Mode** — clean reading page of a song/novel chapter.
   Caption: "Read it back like a finished page."
4. **Library** — mixed docTypes (song/novel/screenplay/journal cards).
   Caption: "Songs, novels, scripts and journals in one library."
5. **Screenplay** — Fountain-formatted scene + character panel.
   Caption: "Screenplays with real Fountain import/export."
6. **Novel board/binder** — chapter cards + entities.
   Caption: "Plan the book, not just the page."
7. **Private journal** — locked "Private entry" + unlock prompt (no
   real private content). Caption: "Private entries, encrypted on
   your device."
8. **Compile sheet / journal home** — manuscript compile preview, or
   journal calendar/streak/stats (no real private content). Caption:
   "Compile the manuscript. Keep the streak."
9. **Backup & Sync** — encrypted backup + WebDAV card (provider cards
   only if/when Connect actually ships; otherwise crop or omit).
   Caption: "Optional encrypted backup. Your server, your keys."
10. Optional: **performance strip / metronome + take** once
    device-verified. Caption: "Metronome, beat and voice takes on
    the page."
11. Optional: **Tools hub** — one analyzer (flow/tension/continuity)
    on original sample text, only once device-verified.
    Caption: "Tools that read the page with you, on your device."

Also needed at submission: app icon (exists in-app; export store
sizes), feature graphic (1024×500, original artwork only — verse-line
motif from the existing identity), and tablet shots only if tablet
support is claimed (currently not claimed).

## Pre-submission honesty checklist

- [ ] Jane on-device test passed for every feature pictured/claimed
      (mic, share sheet, picker, WebDAV round-trip).
- [ ] Provider sync either registered + real-account tested (then
      update copy) or still clearly setup-needed / unverified.
- [ ] Privacy policy: Jane reviews/approves `docs/PRIVACY-DRAFT.md`,
      fills every **[JANE GATE]** (contact, effective date, hosting
      URL), hosts it, and puts the live URL here + in the store form.
      Contact email set; price decided.
- [ ] Data-safety form answers re-verified against submitted build.
- [ ] Screenshots from the submitted build, original sample text.
- [ ] Signing configured by Jane; listing submitted under his account.

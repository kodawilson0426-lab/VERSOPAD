# VersoPad — Privacy Policy (DRAFT, wave6 lane8, 2026-12-28)

> **Draft only — not published, not legal advice.** This text describes
> the 1.7.0 build as verified off-device (`STATE.md`; manifest
> permissions re-checked 2026-12-28). Before any public use, Jane must
> resolve every **[JANE GATE]** below, re-check this text against the
> exact submitted build (`docs/RELEASE.md` / `docs/LISTING.md`
> honesty checklist), and host it at a stable public URL. Nothing in
> this draft invents a contact, a date, or a URL.

**[JANE GATE: effective date — set when this is actually published.]**
**[JANE GATE: developer/publisher name as it will appear in the store.]**
**[JANE GATE: contact email for privacy questions.]**
**[JANE GATE: hosted URL for this policy (store + any OAuth review).]**

## The short version

VersoPad is a writing app that keeps your work on your phone. There
is no VersoPad account, no VersoPad server, no ads, and no analytics
or tracking software in the app. Writing, rhyme and flow analysis,
the Tools hub checks, search, and the bundled dictionaries all work
offline, on your device. Your words leave your phone only if you
choose to export or share a file, or if you set up optional sync to a
destination you chose — and synced data is encrypted before it
leaves, so the destination cannot read it.

## What VersoPad stores, and where

Everything VersoPad saves is stored in the app's private storage on
your device: your documents (songs, poems, novels, screenplays,
journals, and general documents), sections, snapshots, board
entities, saved words, pronunciation overrides, settings, voice
takes, and beats you attach. Ordinary documents are stored in an
app-private database on the device. VersoPad does not send any of
this to the developer, because there is no developer server to send
it to.

Analysis happens on the device too. Syllable, stress, rhyme, flow,
harmony, rhetoric, continuity, tension, and the other Tools hub
checks read your text locally; the pronunciation dictionary and
thesaurus are bundled inside the app. Your text is not uploaded for
analysis. Global search also runs on the device, and a locked
private entry is left out of search and writing statistics entirely
— its title and text are not indexed or counted while it is locked.

## Private entries

If you mark an entry private, its body is encrypted on your device
(AES-GCM, with a key derived from a passphrase you choose). The
stored title is just "Private entry". Voice takes and beats attached
to a private document are encrypted the same way and cannot be
recorded or played while it is locked. Unlocking happens in memory
only; your passphrase is never stored and never sent anywhere.

There is no passphrase recovery and no back door. If you forget the
passphrase, that entry cannot be opened — by you, or by us. The
strength of the protection is the strength of your passphrase.
Privacy can be removed from an unlocked entry only after you
explicitly confirm it will then be stored as plain text.

## Microphone

VersoPad asks for microphone permission only when you start
recording a voice take. Takes are stored on your device with the
document they belong to (encrypted, for private documents). There is
no background recording, and no audio is sent anywhere unless you
export, share, or sync it yourself as part of your own files or
encrypted backup.

## Optional encrypted backup and sync

You can export a passphrase-encrypted backup of your whole library
as a file, and keep that file wherever you like.

Sync is optional and off until you set it up. If you configure it,
VersoPad uploads that same encrypted bundle — never your plain text
— to a destination you chose: your own WebDAV server or your own
self-hosted PocketBase server. Sync runs over HTTPS (plain HTTP is
refused, except to your own device), and if two copies conflict,
VersoPad keeps both and asks you; nothing is silently overwritten.

**[JANE GATE: Google Drive / Dropbox sync stay "setup-needed" until
Jane registers those providers and real-account sign-in is tested on
a device; Firebase sync additionally needs Jane's decision on
Google's pay-as-you-go Blaze plan. Do not publish this policy
claiming any of them are available until they actually ship — if
they ship, name them here as destinations the user may choose, in
their own account.]**

What a sync destination can see: the encrypted bundle itself, its
size, when it was created and uploaded, and whatever connection
details that server or provider normally logs (such as your IP
address and account, under that provider's own privacy policy). It
cannot read your writing, titles, or audio from the bundle. Sync
sign-in details you enter are kept in Android Keystore-backed
storage on your device.

## Exports and sharing

When you export or share a file (TXT, Markdown, DOCX, PDF, EPUB,
JSON, Fountain, or FDX), VersoPad hands that file to the app or
place you picked in the system share sheet. From that point, that
copy is under your control and the receiving app's rules — VersoPad
cannot recall or delete it. Importing brings documents in as new
copies and never overwrites what you already have.

## Android backup and moving to a new phone

VersoPad deliberately stays out of Android Auto Backup and
phone-to-phone transfer, so your writing never silently travels in
plain text. The trade-off is real: a new phone, a factory reset, or
a reinstall restores nothing on its own. Before you switch devices,
export your encrypted backup or sync it, then import it on the new
device. There is no cloud copy held by the developer to restore
from, and no Android backup copy to ask us to delete.

## What VersoPad does not do

- No account, sign-up, or login for the app itself.
- No ads, no analytics, no third-party tracking SDKs, no sale or
  sharing of your data — VersoPad does not collect it in the first
  place.
- No network requests until you configure sync and trigger it.
  The app's internet permission exists only for that optional,
  user-configured sync of the encrypted bundle.
- No reading of your contacts, location, photos, or other apps.
  Permissions are microphone (voice takes, on request) and internet
  (optional sync) only.

Your phone's operating system, app store, and any sync destination
you choose have their own data practices, outside VersoPad's
control and covered by their own policies.

## Deleting your data

Delete a document in the app to remove it from the device, or
uninstall VersoPad to remove its local data. Copies you exported,
shared, or synced live wherever you put them; delete those at that
destination. Because there are no VersoPad accounts, there is no
account to delete.

## Honest limits

Encryption protects private entries and synced bundles, but it
cannot protect a device that is already unlocked or compromised, and
ordinary (non-private) documents rely on your device's own lock and
app-private storage. Keep your passphrase somewhere safe that is not
only inside VersoPad, and keep an encrypted backup before switching
phones — VersoPad cannot recover either for you.

## Changes and contact

**[JANE GATE: how changes will be announced — e.g. updated date on
this page, in-app notice, or store listing note — and the contact
email from the top of this draft. Also confirm with Jane, before
publishing: target-age / children wording for the store form, and
whether any region-specific privacy wording is needed. No such claim
is made in this draft.]**

If a future version changes what VersoPad stores or sends, this
policy will be updated before that version is released, and the
change will be described in plain language here.

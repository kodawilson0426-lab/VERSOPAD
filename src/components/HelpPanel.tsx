/*
 * Help / first-run sheet (lane G8) — original concise content.
 *
 * One component, two moments: first run (firstRun=true, shown until the
 * coordinator records onboardingDismissed) and reopened any time from
 * Help. Dismissing is just onClose; the coordinator persists the
 * dismissal so it does not nag, and reopening never resets anything.
 *
 * Honesty rules, same as the listing: private/cloud behavior is stated
 * exactly as built — local by default, encrypted bundle only to a
 * destination the user configures, no VersoPad account or server.
 */

import { useRef } from "react";
import { useDialogFocusTrap } from "../creative/panelUi";
import { CloseIcon, LogoMark } from "../icons";

export interface HelpPanelProps {
  open: boolean;
  onClose: () => void;
  /** True only for the first-run showing; changes the closing button. */
  firstRun?: boolean;
  /** Optional: jump straight to Settings (coordinator swaps panels). */
  onOpenSettings?: () => void;
}

const DOC_TYPES: ReadonlyArray<{
  name: string;
  desc: string;
  spine: string;
}> = [
  {
    name: "Song",
    desc: "Verses, hooks, bridges with bar numbers, live rhyme and syllable analysis, Word Lab, metronome, beat player, voice takes.",
    spine: "var(--vp-section-verse)",
  },
  {
    name: "Poem",
    desc: "Stanzas with the same flow and rhyme tools, tuned for the page instead of the beat.",
    spine: "var(--vp-section-chorus)",
  },
  {
    name: "Novel",
    desc: "Chapters and scenes, board and binder, characters and places, word goals.",
    spine: "var(--vp-section-bridge)",
  },
  {
    name: "Screenplay",
    desc: "Scenes and dialogue with Fountain import and export, character and beat panels.",
    spine: "var(--vp-section-intro)",
  },
  {
    name: "Journal",
    desc: "Dated entries; mark one private and it is encrypted on this device behind your passphrase.",
    spine: "var(--vp-section-outro)",
  },
  {
    name: "General",
    desc: "Anything else — notes, letters, drafts — with sections, snapshots, and export.",
    spine: "var(--vp-section-notes)",
  },
];

export function HelpPanel({
  open,
  onClose,
  firstRun = false,
  onOpenSettings,
}: HelpPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  // Shared trap + restore; Escape closes only this sheet. First-run
  // has no invoker to restore to — the host's fallback handles that.
  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  if (!open) return null;

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vp-help-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header">
          <h2 className="vp-sheet__title" id="vp-help-title">
            {firstRun ? "Welcome to VersoPad" : "Help"}
          </h2>
          <span className="vp-sheet__subtitle">
            A writing studio that lives on your phone
          </span>
          <button
            type="button"
            ref={closeRef}
            className="vp-icon-btn"
            onClick={onClose}
            aria-label="Close help"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="vp-sheet__scroll">
          <div className="vp-help__mark vp-anim-pop-in" aria-hidden={true}>
            <LogoMark size={44} />
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 0 } as React.CSSProperties}>
            <p className="vp-help__body">
              VersoPad is <strong>local-first</strong>: no account, no ads,
              no tracking, and it works fully offline. Your words are
              stored on this device. Analysis — rhymes, syllables, the
              thesaurus — runs from dictionaries bundled in the app, so
              nothing you write is sent anywhere to be “checked”.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 1 } as React.CSSProperties}>
            <h3 className="vp-help__heading">What you can write</h3>
            <ul className="vp-help__types">
              {DOC_TYPES.map((type, typeIndex) => (
                <li key={type.name} className="vp-help__type vp-anim-rise-in"
                    style={{ "--vp-i": typeIndex } as React.CSSProperties}>
                  <span
                    className="vp-help__spine vp-spine"
                    aria-hidden={true}
                    style={{ "--vp-spine": type.spine } as React.CSSProperties}
                  />
                  <span className="vp-help__type-name">{type.name}</span>
                  <span className="vp-help__type-desc">{type.desc}</span>
                </li>
              ))}
            </ul>
            <p className="vp-help__body">
              Every document is built from <strong>sections</strong> you
              can reorder. Focus mode dims everything except where you
              are; snapshots keep earlier drafts safe to branch from.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 2 } as React.CSSProperties}>
            <h3 className="vp-help__heading">Private means private</h3>
            <p className="vp-help__body">
              A private entry is encrypted on-device with a key from your
              passphrase. The library shows only “Private entry”, unlock
              happens in memory, and a wrong passphrase reveals nothing.
              There is <strong>no recovery and no back door</strong> — if
              the passphrase is lost, so is the entry. That is the point,
              so choose one you will remember.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 3 } as React.CSSProperties}>
            <h3 className="vp-help__heading">Backup and sync, honestly</h3>
            <p className="vp-help__body">
              Nothing leaves this phone unless you send it. You can
              export documents (text, Markdown, Word, PDF, EPUB,
              Fountain, JSON) through the share sheet, export a
              passphrase-encrypted backup of the whole library, or sync
              that encrypted bundle to a destination{" "}
              <strong>you</strong> configure — your own server or your
              own account. There is no VersoPad server and no VersoPad
              account, and a sync destination only ever sees ciphertext.
              If both sides changed, both copies are kept and you decide;
              nothing is silently overwritten.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 4 } as React.CSSProperties}>
            <h3 className="vp-help__heading">Make it yours</h3>
            <p className="vp-help__body">
              Settings has graphite, paper, and high-contrast themes,
              writing size and line spacing, focus dimming, rhyme
              highlights, and reduced motion. Rhyme results for words
              the dictionary does not know are labeled{" "}
              <strong>estimated</strong> — and you can teach VersoPad
              your own pronunciations in Word Lab.
            </p>
          </div>

          <div className="vp-help__footer">
            {onOpenSettings ? (
              <button type="button" className="vp-btn" onClick={onOpenSettings}>
                Open settings
              </button>
            ) : null}
            <button
              type="button"
              className="vp-btn vp-btn--primary"
              onClick={onClose}
            >
              {firstRun ? "Start writing" : "Done"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

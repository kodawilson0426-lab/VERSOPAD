/*
 * Help / first-run sheet (lane G8; readability pass lane W4;
 * wave3 lane8 identity/onboarding/help content) — original content
 * covering the Tools hub, rhyme colors, lenses, genres, the
 * dictionary, and privacy in plain language under grouped headings.
 *
 * One component, two moments: first run (firstRun=true, shown until the
 * coordinator records onboardingDismissed) and reopened any time from
 * Help. Dismissing is just onClose; the coordinator persists the
 * dismissal so it does not nag, and reopening never resets anything.
 *
 * Readability (M14 standard, src/design/readability.ts): plain-language
 * grouped headings, body text 16px / secondary 15px at line-height
 * >= 1.5, full-strength text token for body copy (audited >= 4.5:1 on
 * the sheet surface in every theme), jump-to-topic buttons so the
 * sheet is scannable instead of one long scroll, and every tap target
 * >= 48dp (set inline; the shared --vp-touch-target token still
 * floors at 44px).
 *
 * Resumption: reopening Help in the same session returns to the scroll
 * position the writer left, so checking Settings and coming back does
 * not lose their place. The first-run welcome always starts at the
 * top.
 *
 * Honesty rules, same as the listing: private/cloud behavior is stated
 * exactly as built — local by default, encrypted bundle only to a
 * destination the user configures, no VersoPad account or server.
 * Feature claims match the shipped surfaces only: the Tools hub tabs
 * and genre lens sets as wired in ToolsHub, the Word finder spelling
 * search (no definitions), Word Lab over the bundled pronunciation
 * dictionary and thesaurus, and the Settings rhyme-color toggle.
 * Genre packs exist as engine data but have no UI surface yet, so
 * they are deliberately not promised here.
 */

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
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
    desc: "Verses, hooks, and bridges with bar numbers, live rhyme and syllable counts, Word Lab, a metronome, a beat player, and voice takes.",
    spine: "var(--vp-section-verse)",
  },
  {
    name: "Poem",
    desc: "Stanzas with the same rhyme and flow tools, tuned for the page instead of the beat.",
    spine: "var(--vp-section-chorus)",
  },
  {
    name: "Novel",
    desc: "Chapters and scenes, a board and binder to plan with, notes on people and places, and word goals.",
    spine: "var(--vp-section-bridge)",
  },
  {
    name: "Screenplay",
    desc: "Scenes and dialogue in screenplay format, with Fountain files in and out.",
    spine: "var(--vp-section-intro)",
  },
  {
    name: "Journal",
    desc: "Dated entries. Mark one private and it is locked with your passphrase on this phone.",
    spine: "var(--vp-section-outro)",
  },
  {
    name: "General",
    desc: "Anything else — notes, letters, drafts — with sections, saved earlier versions, and export.",
    spine: "var(--vp-section-notes)",
  },
];

const TOOLS_TABS: ReadonlyArray<{
  name: string;
  desc: string;
  spine: string;
}> = [
  {
    name: "Word finder",
    desc: "Search common words and words from this piece, by spelling or by sound.",
    spine: "var(--vp-rhyme-0)",
  },
  {
    name: "Rhyme scheme",
    desc: "See which line endings rhyme, letter by letter, in color and words.",
    spine: "var(--vp-rhyme-1)",
  },
  {
    name: "Poem forms",
    desc: "Compare your lines with a traditional shape. It describes the difference; it never grades.",
    spine: "var(--vp-rhyme-2)",
  },
  {
    name: "Knowledge lenses",
    desc: "Choose a tradition and read what it would notice in your lines, and why.",
    spine: "var(--vp-rhyme-3)",
  },
  {
    name: "Story structure",
    desc: "View your story through different traditions of story shape, side by side.",
    spine: "var(--vp-rhyme-4)",
  },
  {
    name: "Journal prompts",
    desc: "Pick a journaling method and a prompt to write from today.",
    spine: "var(--vp-rhyme-5)",
  },
];

/* Readability floors, applied inline (see header note). */
const TOUCH: CSSProperties = { minWidth: 48, minHeight: 48 };
const HEADING: CSSProperties = {
  fontSize: "1.125rem",
  lineHeight: 1.45,
  fontWeight: 800,
  color: "var(--vp-color-text)",
  margin: 0,
};
const BODY: CSSProperties = {
  fontSize: "1rem",
  lineHeight: 1.6,
  color: "var(--vp-color-text)",
  margin: 0,
};
const SUBHEADING: CSSProperties = {
  fontSize: "1rem",
  lineHeight: 1.45,
  fontWeight: 800,
  color: "var(--vp-color-text)",
  margin: 0,
};
const SECONDARY: CSSProperties = {
  fontSize: "0.9375rem",
  lineHeight: 1.55,
  color: "var(--vp-color-muted)",
  margin: 0,
};

const TOPICS: ReadonlyArray<{ id: string; label: string }> = [
  { id: "vp-help-write-heading", label: "What you can write" },
  { id: "vp-help-tools-heading", label: "Tools hub" },
  { id: "vp-help-rhyme-heading", label: "Rhyme colors" },
  { id: "vp-help-lenses-heading", label: "Lenses and genres" },
  { id: "vp-help-dictionary-heading", label: "Dictionary" },
  { id: "vp-help-privacy-heading", label: "Your privacy" },
  { id: "vp-help-backup-heading", label: "Backups" },
  { id: "vp-help-yours-heading", label: "Make it yours" },
];

/** Session scroll memory so reopening Help resumes in place. */
let savedScrollTop = 0;

export function HelpPanel({
  open,
  onClose,
  firstRun = false,
  onOpenSettings,
}: HelpPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Shared trap + restore; Escape closes only this sheet. First-run
  // has no invoker to restore to — the host's fallback handles that.
  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  // Resume where the writer left off; the welcome starts at the top.
  useEffect(() => {
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTop = firstRun ? 0 : savedScrollTop;
  }, [open, firstRun]);

  if (!open) return null;

  const jumpTo = (id: string) => {
    const heading = document.getElementById(id);
    if (!heading) return;
    // "auto", not smooth: jumping must respect reduced-motion choices
    // this panel cannot see.
    heading.scrollIntoView({ behavior: "auto", block: "start" });
    heading.focus({ preventScroll: true });
  };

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
          <span
            className="vp-sheet__subtitle"
            style={{ fontSize: "0.9375rem", lineHeight: 1.5 }}
          >
            A writing studio that lives on your phone
          </span>
          <button
            type="button"
            ref={closeRef}
            className="vp-icon-btn"
            style={{
              ...TOUCH,
              width: "auto",
              height: 48,
              gap: 6,
              padding: "0 12px",
              fontSize: "0.9375rem",
              fontWeight: 700,
              color: "var(--vp-color-text)",
            }}
            onClick={onClose}
            aria-label="Close help"
          >
            <CloseIcon />
            Close
          </button>
        </header>

        <div
          className="vp-sheet__scroll"
          ref={scrollRef}
          onScroll={(event) => {
            savedScrollTop = event.currentTarget.scrollTop;
          }}
        >
          <div className="vp-help__mark vp-anim-pop-in" aria-hidden={true}>
            <LogoMark size={44} />
          </div>

          <p style={SECONDARY}>
            Short answers about writing, the tools, and privacy.
            Reading this changes nothing — close it and reopen it, and
            you will be back at the same spot.
          </p>

          <nav
            aria-label="Help topics"
            style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
          >
            {TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                className="vp-btn"
                style={{
                  ...TOUCH,
                  padding: "0 16px",
                  fontSize: "0.9375rem",
                  lineHeight: 1.45,
                  color: "var(--vp-color-text)",
                }}
                onClick={() => jumpTo(topic.id)}
              >
                {topic.label}
              </button>
            ))}
          </nav>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 0 } as CSSProperties}>
            <h3 className="vp-help__heading" style={HEADING}>
              Your writing stays on this phone
            </h3>
            <p className="vp-help__body" style={BODY}>
              VersoPad is <strong>local-first</strong>: no account, no ads,
              no tracking, and it works fully offline. Your words are
              stored on this device. Analysis — rhymes, syllables, the
              thesaurus — runs from dictionaries bundled in the app, so
              nothing you write is sent anywhere to be “checked”.
            </p>
            <p className="vp-help__body" style={BODY}>
              <strong>New here?</strong> Start a piece, write a few
              lines, then tap <strong>Tools</strong> while writing.
              That is where the rhyme, lens, and word tools live. You
              never have to use them — the page works on its own.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 1 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-write-heading"
              tabIndex={-1}
              style={HEADING}
            >
              What you can write
            </h3>
            <p style={SECONDARY}>
              Pick a kind when you start a piece. You can change your
              mind later — the tools follow the kind.
            </p>
            <ul className="vp-help__types">
              {DOC_TYPES.map((type, typeIndex) => (
                <li
                  key={type.name}
                  className="vp-help__type vp-anim-rise-in"
                  style={
                    {
                      "--vp-i": typeIndex,
                      minHeight: 48,
                      paddingTop: 10,
                      paddingBottom: 10,
                      alignItems: "stretch",
                    } as CSSProperties
                  }
                >
                  <span
                    className="vp-help__spine vp-spine"
                    aria-hidden={true}
                    style={{ "--vp-spine": type.spine } as CSSProperties}
                  />
                  <span
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                      minWidth: 0,
                    }}
                  >
                    <span
                      className="vp-help__type-name"
                      style={{
                        fontSize: "1rem",
                        lineHeight: 1.45,
                        minWidth: 0,
                        color: "var(--vp-color-text)",
                      }}
                    >
                      {type.name}
                    </span>
                    <span
                      className="vp-help__type-desc"
                      style={{
                        fontSize: "0.9375rem",
                        lineHeight: 1.55,
                        color: "var(--vp-color-muted)",
                      }}
                    >
                      {type.desc}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="vp-help__body" style={BODY}>
              Every piece is built from <strong>sections</strong> you can
              reorder. Focus mode dims everything except where you are,
              and saved earlier versions keep old drafts safe to branch
              from.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 2 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-tools-heading"
              tabIndex={-1}
              style={HEADING}
            >
              The Tools hub
            </h3>
            <p className="vp-help__body" style={BODY}>
              While writing, tap <strong>Tools</strong>. One sheet holds
              six tools, each named in plain words with a line saying
              what it does. Opening a tool never rewrites your piece —
              tools describe and suggest, and you decide what goes in.
            </p>
            <ul className="vp-help__types">
              {TOOLS_TABS.map((tab, tabIndex) => (
                <li
                  key={tab.name}
                  className="vp-help__type vp-anim-rise-in"
                  style={
                    {
                      "--vp-i": tabIndex,
                      minHeight: 48,
                      paddingTop: 10,
                      paddingBottom: 10,
                      alignItems: "stretch",
                    } as CSSProperties
                  }
                >
                  <span
                    className="vp-help__spine vp-spine"
                    aria-hidden={true}
                    style={{ "--vp-spine": tab.spine } as CSSProperties}
                  />
                  <span
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                      minWidth: 0,
                    }}
                  >
                    <span
                      className="vp-help__type-name"
                      style={{
                        fontSize: "1rem",
                        lineHeight: 1.45,
                        minWidth: 0,
                        color: "var(--vp-color-text)",
                      }}
                    >
                      {tab.name}
                    </span>
                    <span
                      className="vp-help__type-desc"
                      style={{
                        fontSize: "0.9375rem",
                        lineHeight: 1.55,
                        color: "var(--vp-color-muted)",
                      }}
                    >
                      {tab.desc}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 3 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-rhyme-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Rhyme colors
            </h3>
            <p className="vp-help__body" style={BODY}>
              Lines that end in rhyming sounds share a color, like{" "}
              <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in">light</span>{" "}
              and{" "}
              <span className="vp-rhyme vp-rhyme--0 vp-rhyme-in">flight</span>.
              Same color means same rhyme family, so you can see your
              pattern at a glance while you write.
            </p>
            <p className="vp-help__body" style={BODY}>
              Color is never the only clue. In the Tools hub’s{" "}
              <strong>Rhyme scheme</strong>, each family also has a
              letter — A, B, C, and so on — and its own underline
              pattern, so the scheme still reads without color. A dash
              there means that line ending does not rhyme with any
              other line yet.
            </p>
            <p className="vp-help__body" style={BODY}>
              Two honest limits: the Rhyme scheme view works from
              spelling, so it is an estimate — check it with your ear.
              And for words the pronunciation dictionary does not know,
              rhyme results are labeled <strong>estimated</strong>. If
              the colors ever distract you, turn them off in Settings
              under Writing helpers, “Color rhyming words”.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 4 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-lenses-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Lenses and genres
            </h3>
            <h4 style={SUBHEADING}>What a lens is</h4>
            <p className="vp-help__body" style={BODY}>
              A lens is one tradition’s way of noticing — rap flow,
              blues form, the sonnet, classical rhetoric, and many
              more, grouped under music and language theory, forms and
              shapes, genre traditions, and eras and schools.{" "}
              <strong>None is on by default.</strong> Turn one on in
              the Tools hub’s Knowledge lenses and its notes about your
              lines appear; turn it off and its notes go away.
            </p>
            <p className="vp-help__body" style={BODY}>
              Lenses describe, they never grade. There is no score and
              no “wrong”. Each lens also shows why it notices what it
              does, what it assumes, where it may not fit your writing,
              and where it comes from — so you can take what helps and
              leave the rest. Any lens can be used on any piece; a
              filter can shorten the list to your kind of writing, but
              it never locks anything away. The Story structure tool
              works the same way for story shape: traditions side by
              side, none of them the correct one.
            </p>
            <h4 style={SUBHEADING}>Starting from a genre</h4>
            <p className="vp-help__body" style={BODY}>
              Not sure which lenses to try? “Start from a genre” turns
              on a few at once — rap / hip-hop, pop, country, blues,
              jazz, gospel, rock / metal, EDM / dance, musical
              theatre, Latin / clave-based, or poem — or choose “No
              genre — neutral” to start with none. A genre here is
              only a starting set: you can swap or remove any lens
              afterward, and choosing one never locks tools, sections,
              or styles. Your genre is yours to mix and break.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 5 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-dictionary-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Dictionary and Word Lab
            </h3>
            <h4 style={SUBHEADING}>Word finder, in the Tools hub</h4>
            <p className="vp-help__body" style={BODY}>
              A quick spelling search over a list of common words plus
              the words already in your piece. Search all ways, or
              narrow it to “starts with”, “close spelling” (typos
              included), or “sounds like”. It shows spellings and why
              each word matched. It does <strong>not</strong> show
              definitions, and it never invents words.
            </p>
            <h4 style={SUBHEADING}>Word Lab, for deeper word work</h4>
            <p className="vp-help__body" style={BODY}>
              Word Lab searches by sound and meaning:{" "}
              <strong>Rhymes</strong> from the bundled pronunciation
              dictionary, <strong>Same meaning</strong>,{" "}
              <strong>Opposite</strong>, and{" "}
              <strong>Related words</strong> from the bundled
              thesaurus, plus <strong>Same start sound</strong>,{" "}
              <strong>Word pattern</strong>, and your{" "}
              <strong>Saved words</strong>. Tapping a result puts it at
              your cursor or copies it — the sheet says which before
              you tap.
            </p>
            <p className="vp-help__body" style={BODY}>
              For names and slang the dictionary misses, you can teach
              VersoPad your own pronunciation in Word Lab, so rhymes
              can find them. Until then, results for unknown words are
              labeled estimated or left empty rather than guessed. All
              of this runs on the phone, offline.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 6 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-privacy-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Private means private
            </h3>
            <p className="vp-help__body" style={BODY}>
              A private entry is scrambled (encrypted) on this phone with a
              key from your passphrase, and anyone who knows that passphrase
              can open it. The library shows it as “Private entry” instead
              of its real title — though it still shows that the entry
              exists and when it changed. Unlocking happens in memory on
              this phone, and a wrong passphrase does not open it. There is{" "}
              <strong>no recovery and no back door</strong> — if the
              passphrase is lost, so is the entry. That is the point, so
              choose one you will remember and keep to yourself.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 7 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-backup-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Backups and sync, honestly
            </h3>
            <p className="vp-help__body" style={BODY}>
              Nothing leaves this phone unless you send it. You can
              export pieces (text, Markdown, Word, PDF, EPUB, Fountain,
              JSON) through the share sheet, export a
              passphrase-encrypted backup of the whole library, or sync
              that encrypted bundle to a destination{" "}
              <strong>you</strong> configure — your own server or your
              own account. There is no VersoPad server and no VersoPad
              account, and a sync destination gets the encrypted file, not
              your readable words — opening it needs your passphrase.
              If both sides changed, both copies are kept and you decide;
              nothing is silently overwritten.
            </p>
          </div>

          <div className="vp-help__section vp-anim-rise-in" style={{ "--vp-i": 8 } as CSSProperties}>
            <h3
              className="vp-help__heading"
              id="vp-help-yours-heading"
              tabIndex={-1}
              style={HEADING}
            >
              Make it yours
            </h3>
            <p className="vp-help__body" style={BODY}>
              Settings has dark, light, and high-contrast themes, writing
              text size and line spacing, section dimming, rhyme colors,
              and less movement. It can also reopen this guide, and
              resetting settings there never touches your writing.
            </p>
          </div>

          <div className="vp-help__footer">
            {onOpenSettings ? (
              <button
                type="button"
                className="vp-btn"
                style={{
                  ...TOUCH,
                  minHeight: 52,
                  fontSize: "1rem",
                  lineHeight: 1.45,
                  color: "var(--vp-color-text)",
                }}
                onClick={onOpenSettings}
              >
                Open settings
              </button>
            ) : null}
            <button
              type="button"
              className="vp-btn vp-btn--primary"
              style={{
                ...TOUCH,
                minHeight: 52,
                fontSize: "1rem",
                lineHeight: 1.45,
              }}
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

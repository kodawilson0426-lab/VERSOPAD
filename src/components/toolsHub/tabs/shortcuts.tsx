/* ToolsHub binder tab: shortcuts (family: keep). Moved verbatim
 * from the 55k-line ToolsHub.tsx in the identity split; loaded
 * lazily, mounted only when visited. Honesty/readability contract:
 * see ../shared.tsx header. */
import { memo } from "react";
import { SHORTCUT_SCOPE_LABELS, createDefaultShortcutRegistry, groupShortcutsForHelp } from "../../../foundation/shortcuts";
import type { KnownShortcutScope, ShortcutPlatform } from "../../../foundation/shortcuts";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { SectionHeading, copyText } from "../shared";

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts (wave 9, foundation shortcuts)                   */
/* ------------------------------------------------------------------ */

/**
 * The foundation registry's own list (src/foundation/shortcuts.ts):
 * plain action labels, keys written as words for the chosen
 * platform, and where each shortcut works. This section is a
 * reference — it changes no keys and installs no handlers; the
 * screens keep owning their key handling, and the registry's
 * conflict check is reported as it stands.
 */

const SHORTCUT_PLATFORM_LABELS: readonly {
  id: ShortcutPlatform;
  name: string;
  explanation: string;
}[] = [
  { id: "windows", name: "Windows", explanation: "Keys written with Ctrl." },
  { id: "mac", name: "Mac", explanation: "Keys written with Command." },
  { id: "linux", name: "Linux", explanation: "Keys written with Ctrl." },
  { id: "android", name: "Android keyboard", explanation: "Keys written with Ctrl." },
  { id: "unknown", name: "Not sure", explanation: "Keys written as Ctrl or Command." },
];

function detectShortcutPlatform(): ShortcutPlatform {
  if (typeof navigator === "undefined") return "unknown";
  const agent = `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
  if (/android/i.test(agent)) return "android";
  if (/mac|iphone|ipad/i.test(agent)) return "mac";
  if (/win/i.test(agent)) return "windows";
  if (/linux/i.test(agent)) return "linux";
  return "unknown";
}

function KeyboardShortcuts(): JSX.Element {
  const registry = useMemo(createDefaultShortcutRegistry, []);
  const [platform, setPlatform] = useState<ShortcutPlatform>(
    detectShortcutPlatform,
  );
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | KnownShortcutScope>("all");
  const [status, setStatus] = useState("");

  const groups = useMemo(
    () =>
      groupShortcutsForHelp(
        registry.list({
          query: query.trim() === "" ? undefined : query,
          scope: scope === "all" ? undefined : scope,
        }),
        platform,
      ),
    [registry, query, scope, platform],
  );
  const shownCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const conflictCount = useMemo(() => registry.conflicts().length, [registry]);
  const filtersActive = query.trim() !== "" || scope !== "all";

  const copyList = () => {
    const text = groups
      .map(
        (group) =>
          `${group.label}\n` +
          group.items
            .map(
              (item) =>
                `- ${item.label}: ${item.keysLabel} (${item.scopeLabel})`,
            )
            .join("\n"),
      )
      .join("\n\n");
    void copyText(text).then((ok) =>
      setStatus(
        ok
          ? `Copied ${shownCount} shortcuts as plain text. Paste them wherever you keep notes.`
          : "Copy did not work on this device. The list above stays readable here.",
      ),
    );
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="What keys do what"
        explanation={
          `${registry.size} shortcuts, in plain words. Shortcuts need a ` +
          "keyboard; this list is a reference and changes no keys. " +
          (conflictCount === 0
            ? "No two shortcuts fight over the same keys."
            : `${conflictCount} key conflicts are recorded in the registry.`)
        }
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-shortcut-query">
          Search shortcuts
        </label>
        <input
          id="vp-tools-shortcut-query"
          className="vp-tools-input"
          type="search"
          value={query}
          placeholder="Try “undo”, “heading”, or “palette”"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-shortcut-platform-label">
          Write keys for
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-shortcut-platform-label"
        >
          {SHORTCUT_PLATFORM_LABELS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={platform === option.id}
              onClick={() => setPlatform(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-shortcut-scope">
          Where it works
        </label>
        <select
          id="vp-tools-shortcut-scope"
          className="vp-tools-input"
          value={scope}
          onChange={(event) =>
            setScope(event.target.value as "all" | KnownShortcutScope)
          }
        >
          <option value="all">Everywhere — show all shortcuts</option>
          {(Object.keys(SHORTCUT_SCOPE_LABELS) as KnownShortcutScope[]).map(
            (value) => (
              <option key={value} value={value}>
                {SHORTCUT_SCOPE_LABELS[value]}
              </option>
            ),
          )}
        </select>
        <p className="vp-tools-note">
          Picking a place shows the shortcuts that work there,
          including the ones that work anywhere in VersoPad.
        </p>
      </div>

      <SectionHeading
        title={
          filtersActive
            ? `${shownCount} of ${registry.size} shortcuts shown`
            : "All shortcuts"
        }
        explanation="Each row names the action first, then the keys, then where it works."
      />
      {filtersActive && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => {
            setQuery("");
            setScope("all");
            setStatus("");
          }}
        >
          Clear search and place filter
        </button>
      )}
      {shownCount > 0 && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={copyList}
        >
          Copy the {shownCount} shown shortcuts as text
        </button>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      {shownCount === 0 ? (
        <p className="vp-tools-note">
          No shortcut matches that. Try fewer words, or clear the
          search and place filter.
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.id} className="vp-tools-stack">
            <SectionHeading
              title={group.label}
              explanation={`${group.items.length} ${group.items.length === 1 ? "shortcut" : "shortcuts"} in this group.`}
            />
            <ul className="vp-tools-list">
              {group.items.map((item) => (
                <li key={item.id} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">{item.label}</span>
                  {item.description !== null && (
                    <span className="vp-tools-row__text">{item.description}</span>
                  )}
                  <span className="vp-tools-row__text">
                    Keys:{" "}
                    <kbd
                      className="vp-tools-kbd"
                      aria-label={`Keys: ${item.spokenLabel}`}
                    >
                      {item.keysLabel}
                    </kbd>
                  </span>
                  <span className="vp-tools-row__text">
                    Works: {item.scopeLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

/** Binder panel: the shortcuts tab, mounted only when visited. */
const ShortcutsPanel = memo(function ShortcutsPanel(_props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--keep">
      <KeyboardShortcuts />
    </div>
  );
});
export default ShortcutsPanel;

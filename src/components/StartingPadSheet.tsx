import { useMemo, useState, type CSSProperties } from "react";
import {
  STARTING_PAD_DEFAULT_SELECTION,
  STARTING_PAD_WORKSPACES,
  startingPadOptions,
  startingPadSkeleton,
  type StartingPadSkeleton,
  type StartingPadWorkspace,
} from "../foundation/startingPads";

/*
 * StartingPadSheet (plan §4.10) — presentational genre starting-pad
 * picker. Ruled rows on the pad, never a pill wall: each genre is a
 * ruled line with a mono family stamp and its section titles as the
 * preview; tapping a row opens its skeleton (kind stamps + titles +
 * scheme letters where the form has them) and a single ink action
 * starts the document. Nothing is pre-selected or ranked — the list
 * is alphabetical and the first tap is the writer's. Zero sample
 * prose: previews are section titles only.
 *
 * Coordinator wiring: render inside the Library create flow with the
 * chosen workspace; onPick receives the skeleton to seed the new
 * document's sections. Self-contained inline styles on --vp-* tokens
 * so the sheet carries the Pad identity wherever it is mounted.
 */

export interface StartingPadSheetProps {
  workspace: StartingPadWorkspace;
  /** Called with the picked skeleton; the coordinator creates the document. */
  onPick: (skeleton: StartingPadSkeleton) => void;
  onClose?: () => void;
  /** Show the workspace stamp row so the writer can switch pads. Default false. */
  allowWorkspaceSwitch?: boolean;
}

const WORKSPACE_LABEL: Record<StartingPadWorkspace, string> = {
  song: "Song",
  novel: "Novel",
  screenplay: "Screenplay",
  poem: "Poem",
  journal: "Journal",
  general: "General",
};

const sheet: CSSProperties = {
  background: "var(--vp-color-surface)",
  color: "var(--vp-color-text)",
  border: "1px solid var(--vp-color-border-strong)",
  borderRadius: 10,
  padding: "16px 16px 8px",
  maxHeight: "85dvh",
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
};
const mono: CSSProperties = {
  fontFamily: "var(--vp-font-mono, ui-monospace, monospace)",
  fontSize: "var(--vp-pad-text-instrument, .75rem)",
  letterSpacing: ".08em",
  textTransform: "uppercase",
};
const stamp: CSSProperties = {
  ...mono,
  display: "inline-flex",
  alignItems: "center",
  flex: "0 0 auto",
  padding: "1px 6px",
  border: "1px solid currentColor",
  borderRadius: 3,
  color: "var(--vp-color-muted)",
  transform: "rotate(-1.5deg)",
};
const ruledRow: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  gap: 10,
  width: "100%",
  minHeight: 52,
  padding: "10px 2px",
  background: "none",
  border: "none",
  borderBottom: "1px solid var(--vp-color-border)",
  color: "inherit",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
  minWidth: 0,
};

export function StartingPadSheet({
  workspace: workspaceProp,
  onPick,
  onClose,
  allowWorkspaceSwitch = false,
}: StartingPadSheetProps) {
  const [workspace, setWorkspace] = useState<StartingPadWorkspace>(workspaceProp);
  const [query, setQuery] = useState("");
  // No genre pre-selected: expansion starts empty, first tap is the writer's.
  const [expandedPackId, setExpandedPackId] = useState<string | null>(
    STARTING_PAD_DEFAULT_SELECTION,
  );
  const [structureId, setStructureId] = useState<string | undefined>(undefined);

  const options = useMemo(() => startingPadOptions(workspace), [workspace]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query]);

  const expanded = expandedPackId
    ? startingPadSkeleton(workspace, expandedPackId, structureId)
    : null;

  const toggleRow = (packId: string) => {
    setStructureId(undefined);
    setExpandedPackId((current) => (current === packId ? null : packId));
  };

  return (
    <section style={sheet} role="dialog" aria-label="Choose a starting pad">
      <header style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <h2
          style={{
            fontFamily: "var(--vp-font-display, Georgia, serif)",
            fontSize: "var(--vp-pad-text-display, 1.375rem)",
            lineHeight: 1.2,
            margin: 0,
            flex: 1,
            minWidth: 0,
          }}
        >
          Starting pad
        </h2>
        <span style={{ ...stamp, color: "var(--vp-color-accent)" }}>
          {WORKSPACE_LABEL[workspace]}
        </span>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close starting pads"
            style={{
              ...mono,
              minWidth: 48,
              minHeight: 48,
              background: "none",
              border: "none",
              color: "var(--vp-color-muted)",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        ) : null}
      </header>
      <p
        style={{
          margin: "6px 0 10px",
          fontSize: "var(--vp-text-sm, .875rem)",
          lineHeight: 1.5,
          color: "var(--vp-color-muted)",
        }}
      >
        A section skeleton to start from — titles only, every section
        deletable. Pick a genre, or the neutral pad, or close and start blank.
      </p>

      {allowWorkspaceSwitch ? (
        <div
          role="group"
          aria-label="Workspace"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "4px 14px",
            borderTop: "1px solid var(--vp-color-border)",
            borderBottom: "1px solid var(--vp-color-border)",
            padding: "6px 2px",
          }}
        >
          {STARTING_PAD_WORKSPACES.map((candidate) => (
            <button
              key={candidate}
              type="button"
              aria-pressed={candidate === workspace}
              onClick={() => {
                setWorkspace(candidate);
                setExpandedPackId(null);
                setStructureId(undefined);
              }}
              style={{
                ...mono,
                minHeight: 48,
                padding: "0 2px",
                background: "none",
                border: "none",
                borderBottom:
                  candidate === workspace
                    ? "2px solid var(--vp-color-accent)"
                    : "2px solid transparent",
                color:
                  candidate === workspace
                    ? "var(--vp-color-text)"
                    : "var(--vp-color-muted)",
                cursor: "pointer",
              }}
            >
              {WORKSPACE_LABEL[candidate]}
            </button>
          ))}
        </div>
      ) : null}

      <label style={{ display: "block", margin: "10px 0 2px" }}>
        <span style={{ ...mono, color: "var(--vp-color-muted)" }}>
          Find a genre
        </span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Alphabetical — type to narrow"
          style={{
            display: "block",
            width: "100%",
            minHeight: 48,
            marginTop: 4,
            padding: "8px 10px",
            boxSizing: "border-box",
            background: "var(--vp-color-surface-raised)",
            border: "1px solid var(--vp-color-border)",
            borderRadius: 6,
            color: "inherit",
            font: "inherit",
            fontSize: "var(--vp-text-base, 1rem)",
          }}
        />
      </label>

      <div style={{ overflowY: "auto", minHeight: 0 }}>
        {visible.length === 0 ? (
          <p
            style={{
              margin: "14px 2px",
              fontSize: "var(--vp-text-sm, .875rem)",
              color: "var(--vp-color-muted)",
            }}
          >
            No genre matches “{query.trim()}” in {WORKSPACE_LABEL[workspace]}.
          </p>
        ) : (
          visible.map((option) => {
            const isExpanded = option.packId === expandedPackId;
            return (
              <div key={option.packId}>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleRow(option.packId)}
                  style={ruledRow}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span
                      style={{
                        display: "block",
                        fontFamily: "var(--vp-font-display, Georgia, serif)",
                        fontSize: "var(--vp-pad-text-section, 1.0625rem)",
                        lineHeight: 1.3,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {option.label}
                    </span>
                    <span
                      style={{
                        display: "block",
                        marginTop: 2,
                        fontSize: "var(--vp-text-sm, .875rem)",
                        lineHeight: 1.45,
                        color: "var(--vp-color-muted)",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {option.previewTitles.join(" · ")}
                    </span>
                  </span>
                  <span style={stamp}>{option.family}</span>
                </button>

                {isExpanded && expanded ? (
                  <div
                    style={{
                      borderBottom: "1px solid var(--vp-color-border)",
                      padding: "8px 2px 14px 14px",
                      borderLeft:
                        "2px solid var(--vp-color-accent)",
                      marginLeft: 2,
                    }}
                  >
                    <p style={{ ...mono, margin: "0 0 6px", color: "var(--vp-color-muted)" }}>
                      {expanded.structureLabel}
                    </p>
                    <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                      {expanded.sections.map((section, index) => (
                        <li
                          key={`${section.title}-${index}`}
                          style={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 10,
                            padding: "5px 0",
                            borderBottom:
                              "1px dashed var(--vp-color-border)",
                            minWidth: 0,
                          }}
                        >
                          <span style={{ ...stamp, transform: "none" }}>
                            {section.kind}
                          </span>
                          <span
                            style={{
                              flex: 1,
                              minWidth: 0,
                              fontSize: "var(--vp-text-base, 1rem)",
                              lineHeight: 1.45,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {section.title}
                          </span>
                          {section.scheme ? (
                            <span
                              style={{
                                ...mono,
                                textTransform: "none",
                                letterSpacing: ".04em",
                                color: "var(--vp-color-accent)",
                              }}
                              aria-label={`rhyme scheme ${section.scheme}`}
                            >
                              {section.scheme}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ol>

                    {option.structureIds.length > 1 ? (
                      <div role="group" aria-label="Skeleton shape" style={{ marginTop: 8 }}>
                        {option.structureIds.map((candidate) => {
                          const shape = startingPadSkeleton(
                            workspace,
                            option.packId,
                            candidate,
                          );
                          const active = expanded.structureId === candidate;
                          return (
                            <button
                              key={candidate}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setStructureId(candidate)}
                              style={{
                                ...ruledRow,
                                minHeight: 48,
                                borderBottom: "none",
                                padding: "6px 2px",
                                color: active
                                  ? "var(--vp-color-text)"
                                  : "var(--vp-color-muted)",
                              }}
                            >
                              <span style={mono}>{active ? "●" : "○"}</span>
                              <span style={{ fontSize: "var(--vp-text-sm, .875rem)" }}>
                                {shape.structureLabel} —{" "}
                                {shape.sections.map((s) => s.title).join(" · ")}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onPick(expanded)}
                      style={{
                        minHeight: 52,
                        marginTop: 12,
                        padding: "10px 18px",
                        background: "var(--vp-color-accent)",
                        color: "var(--vp-color-on-accent)",
                        border: "none",
                        borderRadius: 6,
                        font: "inherit",
                        fontSize: "var(--vp-text-base, 1rem)",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Start with this pad
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

export default StartingPadSheet;

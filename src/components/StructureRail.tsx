/*
 * Structure rail (lane 3, M1): section chips with spine colors above
 * the sheet. Tap a chip to jump; the selected chip opens an action
 * row (move up/down, change kind). "+" opens the add-section menu.
 * All actions call the editor handle via props — this component
 * holds only menu/selection UI state.
 */

import { useEffect, useRef, useState } from "react";
import type { SectionInfo, SectionKind } from "../contract";
import { SECTION_KINDS, sectionKindLabel } from "./sections";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, PlusIcon } from "../icons";

interface StructureRailProps {
  sections: SectionInfo[];
  /** Section containing the caret: amber ink line (current position). */
  currentId?: string | null;
  onJump: (id: string) => void;
  onAdd: (kind: SectionKind) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onSetKind: (id: string, kind: SectionKind) => void;
}

export function StructureRail({
  sections,
  currentId = null,
  onJump,
  onAdd,
  onMove,
  onSetKind,
}: StructureRailProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [kindMenuOpen, setKindMenuOpen] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);

  const selectedIndex = sections.findIndex((s) => s.id === selectedId);
  const selected = selectedIndex >= 0 ? sections[selectedIndex] : null;

  // Selection follows the document: if the section vanished, close.
  useEffect(() => {
    if (selectedId && !sections.some((s) => s.id === selectedId)) {
      setSelectedId(null);
      setKindMenuOpen(false);
    }
  }, [sections, selectedId]);

  // Tap outside closes menus (but not the selection row's own taps).
  useEffect(() => {
    if (!addMenuOpen && !kindMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!railRef.current?.contains(event.target as Node)) {
        setAddMenuOpen(false);
        setKindMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [addMenuOpen, kindMenuOpen]);

  const handleChipTap = (section: SectionInfo) => {
    setAddMenuOpen(false);
    if (selectedId === section.id) {
      setSelectedId(null);
      setKindMenuOpen(false);
    } else {
      setSelectedId(section.id);
      onJump(section.id);
    }
  };

  return (
    <div className="vp-rail" ref={railRef}>
      <div
        className="vp-rail__scroll"
        role="list"
        aria-label="Song structure"
        style={{
          maxWidth: "var(--vp-content-max-width, 760px)",
          marginInline: "auto",
          scrollPaddingInline: 12,
          overscrollBehaviorX: "contain",
        }}
      >
        <span className="vp-rail__contents-label" aria-hidden={true}>
          Contents
        </span>
        {sections.length === 0 && (
          <span className="vp-rail__empty">
            No sections yet — add one to structure your piece.
          </span>
        )}
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            role="listitem"
            className={
              "vp-chip" +
              (section.id === selectedId ? " vp-chip--selected" : "") +
              (section.id === currentId ? " vp-chip--current" : "")
            }
            aria-current={section.id === currentId ? "true" : undefined}
            style={
              {
                "--vp-chip-spine": `var(--vp-section-${section.kind})`,
              } as React.CSSProperties
            }
            onClick={() => handleChipTap(section)}
            aria-pressed={section.id === selectedId}
            aria-label={`${section.label}, ${sectionKindLabel(section.kind)}, ${section.lineCount} ${section.lineCount === 1 ? "line" : "lines"}. Tap to jump.`}
          >
            <span className="vp-chip__spine" aria-hidden={true} />
            <span
              className="vp-chip__label"
              title={section.label}
              style={{
                maxWidth: "min(40vw, 220px)",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {section.label}
            </span>
            <span className="vp-chip__kind">
              {sectionKindLabel(section.kind)}
            </span>
            <span className="vp-chip__tally" aria-hidden={true}>
              {section.lineCount}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="vp-chip vp-chip--add"
          onClick={() => {
            setKindMenuOpen(false);
            setAddMenuOpen((open) => !open);
          }}
          aria-expanded={addMenuOpen}
          aria-haspopup="menu"
        >
          <PlusIcon size={18} />
          Section
        </button>
      </div>

      {addMenuOpen && (
        <div
          className="vp-rail__menu"
          role="menu"
          aria-label="Add section"
          style={{
            maxWidth: "var(--vp-content-max-width, 760px)",
            marginInline: "auto",
            maxHeight: "calc(var(--app-height, 100dvh) * 0.4)",
            overflowY: "auto",
            overscrollBehavior: "contain",
          }}
        >
          {SECTION_KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              className="vp-rail__menu-item"
              style={
                {
                  "--vp-chip-spine": `var(--vp-section-${kind})`,
                } as React.CSSProperties
              }
              onClick={() => {
                setAddMenuOpen(false);
                onAdd(kind);
              }}
            >
              <span className="vp-chip__spine" aria-hidden={true} />
              {label}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div
          className="vp-rail__actions"
          role="group"
          aria-label={`Section actions for ${selected.label}`}
          style={{
            maxWidth: "var(--vp-content-max-width, 760px)",
            marginInline: "auto",
            flexWrap: "wrap",
            overflowX: "visible",
          }}
        >
          <span
            className="vp-rail__actions-label"
            title={selected.label}
            style={{
              maxWidth: "min(45vw, 240px)",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {selected.label}
          </span>
          <button
            type="button"
            className="vp-rail__action"
            onClick={() => onMove(selected.id, -1)}
            disabled={selectedIndex === 0}
            aria-label={`Move ${selected.label} up`}
          >
            <ArrowUpIcon size={16} />
            Up
          </button>
          <button
            type="button"
            className="vp-rail__action"
            onClick={() => onMove(selected.id, 1)}
            disabled={selectedIndex === sections.length - 1}
            aria-label={`Move ${selected.label} down`}
          >
            <ArrowDownIcon size={16} />
            Down
          </button>
          <button
            type="button"
            className="vp-rail__action"
            onClick={() => setKindMenuOpen((open) => !open)}
            aria-expanded={kindMenuOpen}
            aria-haspopup="menu"
          >
            Kind: {sectionKindLabel(selected.kind)}
          </button>
        </div>
      )}

      {selected && kindMenuOpen && (
        <div
          className="vp-rail__menu"
          role="menu"
          aria-label={`Change kind of ${selected.label}`}
          style={{
            maxWidth: "var(--vp-content-max-width, 760px)",
            marginInline: "auto",
            maxHeight: "calc(var(--app-height, 100dvh) * 0.4)",
            overflowY: "auto",
            overscrollBehavior: "contain",
          }}
        >
          {SECTION_KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              role="menuitemradio"
              aria-checked={selected.kind === kind}
              className="vp-rail__menu-item"
              style={
                {
                  "--vp-chip-spine": `var(--vp-section-${kind})`,
                } as React.CSSProperties
              }
              onClick={() => {
                setKindMenuOpen(false);
                if (kind !== selected.kind) onSetKind(selected.id, kind);
              }}
            >
              <span className="vp-chip__spine" aria-hidden={true} />
              {label}
              {selected.kind === kind && (
                <span className="vp-rail__menu-check">
                  <CheckIcon size={16} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

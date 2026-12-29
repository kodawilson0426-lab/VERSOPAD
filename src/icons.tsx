/*
 * VersoPad icons (lane 3) — hand-drawn original SVG paths.
 * No icon library, no external assets. Stroke style: 24px grid,
 * 1.8 stroke, round caps/joins, currentColor.
 */

interface IconProps {
  size?: number;
  className?: string;
}

function baseProps(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
    focusable: false,
  };
}

/**
 * VersoPad logo mark: two verse lines with a V cut between them —
 * a lyric sheet reduced to its initial.
 */
export function LogoMark({ size = 36, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={true}
      focusable={false}
    >
      <path d="M5 6.5h22" />
      <path d="M8.5 12 16 24.5 23.5 12" />
      <path d="M11 28.5h10" opacity={0.55} />
    </svg>
  );
}

export function PlusIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M20 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  );
}

export function TrashIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 7h16" />
      <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.5 7l.9 12.1A1.6 1.6 0 0 0 9 20.5h6a1.6 1.6 0 0 0 1.6-1.4L17.5 7" />
      <path d="M10 11v5.5M14 11v5.5" />
    </svg>
  );
}

export function AlertIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 10v4.2" />
      <path d="M12 17.2v.1" strokeWidth={2.4} />
    </svg>
  );
}

export function RefreshIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 3.8V8h-4.2" />
    </svg>
  );
}

export function ChevronUpIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m5.5 14.5 6.5-6.5 6.5 6.5" />
    </svg>
  );
}

export function LinesIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8.5 6H20M8.5 12H20M8.5 18h7" />
      <path d="M4 6v.1M4 12v.1M4 18v.1" strokeWidth={2.6} />
    </svg>
  );
}

/* ---- M1 icons (same hand-drawn system) ---- */

export function SearchIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}

export function CloseIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function UndoIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8.5 6 4.5 10l4 4" />
      <path d="M4.5 10H15a5 5 0 0 1 0 10h-3" />
    </svg>
  );
}

export function RedoIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m15.5 6 4 4-4 4" />
      <path d="M19.5 10H9a5 5 0 0 0 0 10h3" />
    </svg>
  );
}

export function FocusIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
    </svg>
  );
}

export function ShareIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 15V4" />
      <path d="m7.5 8 4.5-4.5L16.5 8" />
      <path d="M5 13v6.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V13" />
    </svg>
  );
}

export function ImportIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 4v11" />
      <path d="m7.5 11 4.5 4.5L16.5 11" />
      <path d="M5 17v2.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V17" />
    </svg>
  );
}

export function StarIcon({
  size = 20,
  className,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <svg {...baseProps(size, className)} fill={filled ? "currentColor" : "none"}>
      <path d="m12 3.8 2.5 5.2 5.7.7-4.2 4 1.1 5.6-5.1-2.8-5.1 2.8L8 13.7l-4.2-4 5.7-.7L12 3.8Z" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />
    </svg>
  );
}

export function ArrowUpIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 20V5" />
      <path d="m6 11 6-6 6 6" />
    </svg>
  );
}

export function ArrowDownIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 4v15" />
      <path d="m6 13 6 6 6-6" />
    </svg>
  );
}

/** Word Lab: a verse line under a magnifier — our mark for word tools. */
export function WordLabIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 5.5h9M4 10h6.5" />
      <circle cx="15" cy="15" r="4.8" />
      <path d="m18.6 18.6 2.4 2.4" />
    </svg>
  );
}

export function CheckIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m4.5 12.5 5 5L19.5 6.5" />
    </svg>
  );
}

export function CopyIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V6" />
    </svg>
  );
}

/* ---- Integration icons (I2 canvas tools, same hand-drawn system) ---- */

/** Tools drawer: two sliders. */
export function ToolsIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 8h9M17.5 8H20M4 16h3.5M12 16h8" />
      <circle cx="15.2" cy="8" r="2.3" />
      <circle cx="9.7" cy="16" r="2.3" />
    </svg>
  );
}

/** Board: four cards. */
export function BoardIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </svg>
  );
}

/** Flow: a stress wave over a bar line. */
export function FlowIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3.5 15.5c2.5 0 2.5-7 5-7s2.5 7 5 7 2.5-7 5-7 2 4.5 2 4.5" />
      <path d="M3.5 20h17" opacity={0.55} />
    </svg>
  );
}

/** Performance: microphone. */
export function PerformIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </svg>
  );
}

/** History: clock with a counter-clockwise arrow. */
export function HistoryIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3" />
      <path d="M4 17.5v-4.2h4.2" />
      <path d="M12 8v4.2l2.8 1.7" />
    </svg>
  );
}

/** Creative clipboard: paperclip. */
export function ClipIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m19.5 11.5-7.8 7.8a4.6 4.6 0 0 1-6.5-6.5l7.4-7.4a3.1 3.1 0 0 1 4.4 4.4l-7 7a1.55 1.55 0 0 1-2.2-2.2l6.2-6.2" />
    </svg>
  );
}

/** Entities: a person. */
export function EntityIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20.2c.9-3.6 3.7-5.4 7-5.4s6.1 1.8 7 5.4" />
    </svg>
  );
}

/** Screenplay: clapper board. */
export function ScreenplayIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 9.5h16V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" />
      <path d="m4.6 5.2 14.6-1.8.6 4.2L5.2 9.4Z" />
      <path d="m8.5 4.7 2.4 3.9M13.5 4.1l2.4 3.9" />
    </svg>
  );
}

/** Present: play triangle in a frame. */
export function PresentIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="m10.5 9.2 4.8 2.8-4.8 2.8Z" />
    </svg>
  );
}

/** Command palette: prompt chevron. */
export function CommandIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m5 7 5 5-5 5" />
      <path d="M12.5 17.5H19" />
    </svg>
  );
}

/** Private entry: padlock. */
export function LockIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
      <path d="M12 14.8v1.6" />
    </svg>
  );
}

/** Document details: tag. */
export function TagIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 4h7l9 9-7 7-9-9Z" />
      <path d="M8.2 8.2v.1" strokeWidth={2.6} />
    </svg>
  );
}

/* ---- The Pad icons (identity LANE 1, same hand-drawn system) ---- */

/** Binder: spine tabs over a page — ToolsHub / acts navigation. */
export function BinderIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 8.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V8.5" />
      <path d="M4 8.5 6.2 4h4l1 4.5M11.2 8.5 12.4 4h4.4L20 8.5" />
      <path d="M8 13h8M8 16.5h5" opacity={0.55} />
    </svg>
  );
}

/** Margin rail: page with its ruled margin and tally marks. */
export function MarginRailIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="3.5" width="16" height="17" rx="1.6" />
      <path d="M9 3.5v17" />
      <path d="M6 8h.1M6 12h.1M6 16h.1" strokeWidth={2.6} />
      <path d="M12 8h5M12 12h5M12 16h3.5" opacity={0.55} />
    </svg>
  );
}

/** Stamp: state inked on the object (draft/final/kept). */
export function StampIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 4.5a2.6 2.6 0 0 1 2.6 2.6c0 2.4-1.4 3.4-1.4 5.4H10.8c0-2-1.4-3-1.4-5.4A2.6 2.6 0 0 1 12 4.5Z" />
      <path d="M5 16.5h14M4 20.5h16" />
    </svg>
  );
}

/** Sheet at peek: page still visible above the docked sheet. */
export function SheetPeekIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="3.5" width="16" height="17" rx="1.6" />
      <path d="M4 14.5h16" />
      <path d="M10 17.8h4" strokeWidth={2.4} />
      <path d="M7.5 8h9" opacity={0.55} />
    </svg>
  );
}

/** Overflow "More" act for the two-zone toolbar (labelled in UI). */
export function MoreIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 12h.1M12 12h.1M19 12h.1" strokeWidth={2.8} />
    </svg>
  );
}

/** Index card: the movable unit of structure. */
export function IndexCardIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3.5" y="6" width="17" height="12" rx="1.6" />
      <path d="M3.5 10h17" opacity={0.55} />
      <path d="M7 14.5h6" />
    </svg>
  );
}

/* ---- Icon system completion (plan 1.2, same hand-drawn system) ----
 * One glyph per act, drawn from the pad's own furniture: inside
 * cover, contents page, prompt book, margin, unfiled card, manual
 * leaf. Labels stay beside icons in the UI; these support words. */

/** Settings: sliders ruled inside the pad's front cover (spine at left). */
export function SettingsIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="3.5" width="16" height="17" rx="1.6" />
      <path d="M7.5 3.5v17" opacity={0.55} />
      <path d="M10.5 9h3M16.5 9h1.5M10.5 15h1.5M15 15h3" />
      <circle cx="15" cy="9" r="1.7" />
      <circle cx="13.5" cy="15" r="1.7" />
    </svg>
  );
}

/** Commands: the contents index — dotted leaders to page tallies. */
export function CommandsIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4.5" y="3.5" width="15" height="17" rx="1.6" />
      <path d="M7.5 8h5M7.5 12h6.5M7.5 16h4" />
      <path d="M15.5 8h1M16.5 12h.5M14.5 16H17" opacity={0.55} />
      <path d="M13.5 8h.1M15 12h.1M12.5 16h.1" strokeWidth={2.4} />
    </svg>
  );
}

/** Read: the prompt book, open at the spine with ruled lines. */
export function ReadIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 6.2C10.2 4.9 7.6 4.4 4.5 4.8v13.7c3.1-.4 5.7.1 7.5 1.4 1.8-1.3 4.4-1.8 7.5-1.4V4.8c-3.1-.4-5.7.1-7.5 1.4Z" />
      <path d="M12 6.2v13.7" />
      <path d="M7 8.8c1.2-.1 2.3 0 3.2.5M7 12.3c1.2-.1 2.3 0 3.2.5M13.8 9.3c.9-.5 2-.6 3.2-.5M13.8 12.8c.9-.5 2-.6 3.2-.5" opacity={0.55} />
    </svg>
  );
}

/** Voice notes: a mic standing in the margin beside its tallies. */
export function VoiceNotesIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5.5 3.5v17" opacity={0.55} />
      <path d="M8.5 7h3.5M8.5 11h3.5M8.5 15h2.5" opacity={0.55} />
      <rect x="14.6" y="4" width="4.4" height="8" rx="2.2" />
      <path d="M13.2 10.5a3.7 3.7 0 0 0 7.4 0M16.8 14.2V17M14.3 20h5" />
    </svg>
  );
}

/** Ideas: one unfiled card, slipped askew with its stray line. */
export function IdeasIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <g transform="rotate(-7 11 13)">
        <rect x="3.5" y="7" width="15" height="11" rx="1.6" />
        <path d="M6.5 11h8M6.5 14.5h5.5" opacity={0.55} />
      </g>
      <path d="M18.8 3.2v3.6M17 5h3.6" />
    </svg>
  );
}

/** Help: a manual leaf, corner turned, question inked on it. */
export function HelpIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M6 3.5h8l4.5 4.5v12.5H6Z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M10 11.2a2.1 2.1 0 1 1 3 1.9c-.6.3-.9.7-.9 1.5" />
      <path d="M12.1 17.4v.1" strokeWidth={2.6} />
    </svg>
  );
}

/** Pin: the board pin that holds a piece to the top. */
export function PinIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M9.5 3.5h5l-.7 6.2 2.7 2.8H7.5l2.7-2.8Z" />
      <path d="M12 12.5V20" />
    </svg>
  );
}

/** Duplicate: a second sheet slipped out from behind the first. */
export function DuplicateIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M15.5 3.5h3A1.5 1.5 0 0 1 20 5v10.5" opacity={0.55} />
      <rect x="4" y="7" width="12.5" height="13.5" rx="1.6" />
      <path d="M7.5 11.5h5.5M7.5 15h5.5" opacity={0.55} />
    </svg>
  );
}

/** Archive: the storage box, lid ruled, slot handle. */
export function ArchiveIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3.5 8.5 5 4h14l1.5 4.5Z" />
      <path d="M5 8.5v10A1.5 1.5 0 0 0 6.5 20h11A1.5 1.5 0 0 0 19 18.5v-10" />
      <path d="M9.5 12.5h5" />
    </svg>
  );
}

/** Drag grip: two columns of grip dots on a card edge. */
export function DragGripIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M9.5 6h.1M14.5 6h.1M9.5 12h.1M14.5 12h.1M9.5 18h.1M14.5 18h.1"
        strokeWidth={2.8}
      />
    </svg>
  );
}

export function ChevronRightIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </svg>
  );
}

export function MinusIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 12h14" />
    </svg>
  );
}

/** Play: the take starts — solid ink triangle. */
export function PlayIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)} fill="currentColor">
      <path d="M7.5 5.2v13.6L18.5 12Z" />
    </svg>
  );
}

/** Pause: the take rests — two ruled bars. */
export function PauseIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="6.5" y="5" width="3.6" height="14" rx="1.2" />
      <rect x="13.9" y="5" width="3.6" height="14" rx="1.2" />
    </svg>
  );
}

/* ---- Five act marks (Write / Shape / Sound-out / Knowledge / Keep) ---- */

/** Write act: nib meeting the ruled line. */
export function WriteIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m14.8 4.2 5 5L10 19l-5.2 1.2L6 15Z" />
      <path d="m12.6 6.4 5 5" opacity={0.55} />
      <path d="M4 21.5h9" opacity={0.55} />
    </svg>
  );
}

/** Shape act: sections stacked as ruled blocks off the spine. */
export function ShapeIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 3.5v17" opacity={0.55} />
      <rect x="8" y="5" width="11.5" height="3.6" rx="1" />
      <rect x="8" y="10.2" width="7.5" height="3.6" rx="1" />
      <rect x="8" y="15.4" width="13" height="3.6" rx="1" />
    </svg>
  );
}

/** Sound-out act: a verse line spoken, arcs leaving the page. */
export function SoundOutIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3.5 8.5h6M3.5 12h7.5M3.5 15.5h5" />
      <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.8a7.4 7.4 0 0 1 0 10.4" />
    </svg>
  );
}

/** Knowledge act: the reference card drawer, tab up, label ruled. */
export function KnowledgeIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 20.5v-13h5l1.8-3h7.7v16Z" />
      <path d="M5 11h14.5" opacity={0.55} />
      <path d="M9 15.8h6.5" />
    </svg>
  );
}

/** Keep act: the sheet kept, ribbon marking the place. */
export function KeepIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="5.5" y="3.5" width="13" height="17" rx="1.6" />
      <path d="M9 8h6M9 11.5h6" opacity={0.55} />
      <path d="M14.5 20.5v-5l1.8 1.6 1.8-1.6v5" />
    </svg>
  );
}

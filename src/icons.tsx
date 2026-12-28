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

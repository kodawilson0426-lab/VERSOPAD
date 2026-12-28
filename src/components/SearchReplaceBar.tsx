/* Search / replace bar (lane 3, M1) over editor handle findReplace. */

import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "../icons";

interface SearchReplaceBarProps {
  open: boolean;
  /** Returns number of replacements made. */
  onFindReplace: (query: string, replacement: string, all: boolean) => number;
  onClose: () => void;
}

export function SearchReplaceBar({
  open,
  onFindReplace,
  onClose,
}: SearchReplaceBarProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const queryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      queryRef.current?.focus();
      queryRef.current?.select();
    }
  }, [open]);

  if (!open) return null;

  const run = (all: boolean) => {
    if (!query) {
      setFeedback("Type something to search for first.");
      return;
    }
    const count = onFindReplace(query, replacement, all);
    setFeedback(
      count === 0
        ? `No matches for “${query}”.`
        : all
          ? `Replaced ${count} ${count === 1 ? "match" : "matches"}.`
          : "Replaced 1 match.",
    );
  };

  return (
    <div className="vp-searchbar" role="search" aria-label="Search and replace">
      <div className="vp-searchbar__fields">
        <input
          ref={queryRef}
          className="vp-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") run(false);
            if (event.key === "Escape") onClose();
          }}
          placeholder="Search"
          aria-label="Search for"
          autoComplete="off"
          enterKeyHint="search"
        />
        <input
          className="vp-input"
          value={replacement}
          onChange={(event) => setReplacement(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") run(false);
            if (event.key === "Escape") onClose();
          }}
          placeholder="Replace with"
          aria-label="Replace with"
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>
      <div className="vp-searchbar__actions">
        <button type="button" className="vp-btn" onClick={() => run(false)}>
          Replace one
        </button>
        <button
          type="button"
          className="vp-btn vp-btn--primary"
          onClick={() => run(true)}
        >
          Replace all
        </button>
        <button
          type="button"
          className="vp-icon-btn"
          onClick={onClose}
          aria-label="Close search and replace"
        >
          <CloseIcon />
        </button>
      </div>
      {feedback && (
        <p className="vp-searchbar__feedback" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}

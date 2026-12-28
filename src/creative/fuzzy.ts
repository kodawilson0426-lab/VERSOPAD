// Original fuzzy matching for the command palette.
//
// Scoring model (higher is better; non-subsequence = no match):
//   +10 per matched character
//   +12 when a match starts the string or follows a separator
//       (space, -, _, /, :, .) or a camelCase hump — word starts are
//       what people type
//   +10 per consecutive matched character (runs beat scatter, even
//       when every scattered letter happens to start a word)
//   +4  exact-case match
//   −3  per skipped character inside the match span (gap penalty)
//   −0.1 per character of target length (shorter titles win ties)
// Matching is case-insensitive subsequence; the returned indices are
// the greedy earliest positions, suitable for highlight rendering.
// Ranking is deterministic: score desc, then shorter title, then
// alphabetical, then original order.

export interface FuzzyMatch {
  score: number;
  /** Indices into the target string that matched, ascending. */
  indices: number[];
}

const SEPARATORS = new Set([" ", "-", "_", "/", ":", ".", "(", "[", "'"]);

function isWordStart(target: string, index: number): boolean {
  if (index === 0) return true;
  const prev = target[index - 1];
  if (SEPARATORS.has(prev)) return true;
  // camelCase hump: lowercase/digit followed by uppercase.
  const cur = target[index];
  return /[a-z0-9]/.test(prev) && /[A-Z]/.test(cur);
}

export function fuzzyMatch(query: string, target: string): FuzzyMatch | null {
  const q = query.trim();
  if (q.length === 0) return { score: 0, indices: [] };
  if (target.length === 0) return null;

  const lowerTarget = target.toLowerCase();
  const lowerQuery = q.toLowerCase();
  const indices: number[] = [];
  let from = 0;
  for (let qi = 0; qi < lowerQuery.length; qi += 1) {
    const found = lowerTarget.indexOf(lowerQuery[qi], from);
    if (found === -1) return null;
    indices.push(found);
    from = found + 1;
  }

  let score = 0;
  for (let k = 0; k < indices.length; k += 1) {
    const idx = indices[k];
    score += 10;
    if (isWordStart(target, idx)) score += 12;
    if (k > 0 && idx === indices[k - 1] + 1) score += 10;
    if (target[idx] === q[k]) score += 4;
    if (k > 0) score -= Math.max(0, idx - indices[k - 1] - 1) * 3;
  }
  score -= target.length * 0.1;
  return { score, indices };
}

export interface CommandLike {
  id: string;
  title: string;
  /** Extra searchable words (synonyms, section names, …). */
  keywords?: string[];
  category?: string;
  disabled?: boolean;
}

export interface RankedCommand<T extends CommandLike> {
  command: T;
  score: number;
  /** Highlight indices into command.title (empty when matched via keywords). */
  titleIndices: number[];
}

/**
 * Rank commands for a palette query. A command matches when the query
 * fuzzy-matches its title, its category, or any keyword; the best of
 * those scores wins (keyword/category matches take a small penalty so
 * direct title hits surface first). Empty query returns all commands
 * in their given order — the palette's resting state.
 */
export function rankCommands<T extends CommandLike>(
  commands: readonly T[],
  query: string,
  limit = 50,
): RankedCommand<T>[] {
  const q = query.trim();
  const capped = Math.max(1, Math.floor(limit));
  if (q.length === 0) {
    return commands
      .slice(0, capped)
      .map((command) => ({ command, score: 0, titleIndices: [] }));
  }
  const ranked: (RankedCommand<T> & { order: number })[] = [];
  commands.forEach((command, order) => {
    let best: FuzzyMatch | null = fuzzyMatch(q, command.title);
    let titleIndices = best ? best.indices : [];
    const alternates = [
      ...(command.category ? [command.category] : []),
      ...(command.keywords ?? []),
    ];
    for (const alt of alternates) {
      const match = fuzzyMatch(q, alt);
      if (match && (best === null || match.score - 5 > best.score)) {
        best = { score: match.score - 5, indices: [] };
        titleIndices = [];
      }
    }
    if (best !== null) {
      ranked.push({ command, score: best.score, titleIndices, order });
    }
  });
  ranked.sort(
    (x, y) =>
      y.score - x.score ||
      x.command.title.length - y.command.title.length ||
      x.command.title.localeCompare(y.command.title) ||
      x.order - y.order,
  );
  return ranked.slice(0, capped).map(({ order: _order, ...rest }) => rest);
}

/**
 * Spelling help for the shop search. PURE functions.
 *
 * If a search finds nothing, we compare each word the customer typed with
 * every word used in the catalog and swap in the closest one, so "vitamn"
 * still finds vitamins. "Closest" means the fewest single-letter edits.
 */
import { normalizeSearchText, type CatalogItem } from "./catalog";

/**
 * Levenshtein distance: how many letters must be added, removed or changed
 * to turn `a` into `b`. "vitamn" → "vitamin" is 1.
 *
 * `row[j]` holds the cost of turning the letters of `a` read so far into the
 * first j letters of `b`. Each new letter of `a` updates the row once.
 */
export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      next[j] = Math.min(change, row[j] + 1, next[j - 1] + 1);
    }
    row = next;
  }
  return row[b.length];
}

/** Longer words may contain more mistakes. Words under 4 letters must be exact. */
function allowedEdits(word: string): number {
  if (word.length < 4) return 0;
  return word.length < 7 ? 1 : 2;
}

/**
 * Suggest a corrected search, or null when the spelling is already fine or
 * nothing is close enough. Every word needs a match: guessing at only half
 * of a search would show misleading results.
 */
export function suggestSearch(items: ReadonlyArray<Pick<CatalogItem, "name" | "description">>, search: string): string | null {
  const vocabulary = new Set(items.flatMap((item) => normalizeSearchText(`${item.name} ${item.description}`).match(/[a-z0-9ñ]+/g) ?? []));
  const typed = normalizeSearchText(search).split(/\s+/).filter(Boolean);
  const corrected: string[] = [];

  for (const word of typed) {
    // Search matches parts of words, so "vitam" is already a good spelling.
    if ([...vocabulary].some((known) => known.includes(word))) {
      corrected.push(word);
      continue;
    }
    let best: { word: string; edits: number } | null = null;
    for (const known of vocabulary) {
      if (Math.abs(known.length - word.length) > allowedEdits(word)) continue; // can't be close enough
      const edits = editDistance(word, known);
      if (edits <= allowedEdits(word) && (!best || edits < best.edits)) best = { word: known, edits };
    }
    if (!best) return null;
    corrected.push(best.word);
  }

  const suggestion = corrected.join(" ");
  return suggestion === typed.join(" ") ? null : suggestion;
}

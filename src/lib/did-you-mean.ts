// A gentle typo catcher for search: when nothing matches, suggest the closest event name.
// Pure, so it's unit-tested; it never changes the results itself.

/** Edit distance between two short strings (insertions, deletions, substitutions). */
export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);

/**
 * The name whose words best match the query's words, allowing about one typo per four letters.
 * Every query word must be close to some word in the name; null when nothing is close enough
 * or the query already appears in a name as typed.
 */
export function closestName(query: string, names: string[]): string | null {
  const q = words(query);
  if (q.length === 0) return null;
  let best: { name: string; cost: number } | null = null;
  for (const name of names) {
    const n = words(name);
    if (n.length === 0) continue;
    let cost = 0;
    let ok = true;
    for (const w of q) {
      // Against the whole word, or its start (people stop typing early): "indy" ~ "indi(e)".
      const d = Math.min(...n.map((x) => (x.startsWith(w) ? 0 : Math.min(editDistance(w, x), editDistance(w, x.slice(0, w.length))))));
      if (d > Math.max(1, Math.floor(w.length / 4))) { ok = false; break; }
      cost += d;
    }
    // A query that already appears in the name as typed would have matched: nothing to suggest.
    if (ok && !n.join(" ").includes(q.join(" ")) && (!best || cost < best.cost)) best = { name, cost };
  }
  return best?.name ?? null;
}

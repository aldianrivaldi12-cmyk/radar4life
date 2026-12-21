// The same real session can sit in the database more than once (rows saved before the duplicate filter existed, or listed by two feeds).
// Visitors must never see it twice, so the list the API sends keeps one row per source + title + place + start time.
// Case, spaces and punctuation are ignored. The row checked most recently wins; ties go to the lower id.
const sq = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
export function dropRepeats<T extends { id: number; source: string; title: string; place_name: string; start_at: number; checked_at: number }>(rows: T[]): T[] {
  const best = new Map<string, T>();
  for (const r of rows) {
    if (r.source !== "openactive") continue;
    const k = `${sq(r.title)}|${sq(r.place_name)}|${r.start_at}`;
    const b = best.get(k);
    if (!b || r.checked_at > b.checked_at || (r.checked_at === b.checked_at && r.id < b.id)) best.set(k, r);
  }
  return rows.filter(r => r.source !== "openactive" || best.get(`${sq(r.title)}|${sq(r.place_name)}|${r.start_at}`) === r);
}

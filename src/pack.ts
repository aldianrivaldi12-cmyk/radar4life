/** Round stickers laid close together, the first one on top: every next one goes to the highest free place that touches a neighbour or the edge. Same list, same width, same picture. */
export type Spot = { x: number; y: number; r: number };
export function pack(sizes: number[], width: number, gap = 5): { spots: Spot[]; height: number } {
  const out: Spot[] = [], E = 0.01;
  const free = (x: number, y: number, r: number) => x - r >= -E && x + r <= width + E && y - r >= -E && out.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 >= (o.r + r + gap) ** 2 - 0.5);
  sizes.forEach((d, k) => {
    const r = Math.min(d, width) / 2; let best: Spot | null = null;
    // The first stands a little out of the middle, so it does not look like a target.
    const tryAt = (x: number, y: number) => { if (Number.isFinite(x + y) && (!best || y < best.y - 0.5 || (Math.abs(y - best.y) <= 0.5 && x < best.x)) && free(x, y, r)) best = { x, y, r }; };
    if (!k) { out.push({ x: r, y: r, r }); return; }
    tryAt(r, r); tryAt(width - r, r);
    for (let i = 0; i < out.length; i++) {
      const a = out[i], R = a.r + r + gap;
      for (const x of [r, width - r]) { const dx = x - a.x; if (Math.abs(dx) <= R) { const dy = Math.sqrt(R * R - dx * dx); tryAt(x, a.y + dy); tryAt(x, a.y - dy); } }
      { const dy = r - a.y; if (Math.abs(dy) <= R) { const dx = Math.sqrt(R * R - dy * dy); tryAt(a.x + dx, r); tryAt(a.x - dx, r); } }
      for (let j = i + 1; j < out.length; j++) {
        const b = out[j], S = b.r + r + gap, dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy); if (D > R + S || D < 1) continue;
        const p = (R * R - S * S + D * D) / (2 * D), h2 = R * R - p * p; if (h2 < 0) continue; const h = Math.sqrt(h2), mx = a.x + (dx * p) / D, my = a.y + (dy * p) / D;
        tryAt(mx + (dy * h) / D, my - (dx * h) / D); tryAt(mx - (dy * h) / D, my + (dx * h) / D);
      }
    }
    out.push(best ?? { x: r, y: Math.max(...out.map(o => o.y + o.r)) + r + gap, r });
  });
  return { spots: out, height: out.length ? Math.max(...out.map(o => o.y + o.r)) : 0 };
}

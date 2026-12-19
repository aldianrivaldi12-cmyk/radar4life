// "High value" decides which posts get the big headline price. Everything else keeps a normal-size price, so the Feed is not all shouting.
type P = { pureFree: boolean; category: string; valueLabel: string };
export function isHighValue(p: P): boolean {
  if (p.pureFree || p.category === "money") return true;
  const v = p.valueLabel.toLowerCase();
  if (/\b(free|2\s?for\s?1|bogof|half price)\b/.test(v)) return true;
  const pct = v.match(/(\d{2,3})\s?%/g)?.map(x => parseInt(x, 10)) ?? [];
  if (pct.some(n => n >= 25 && n <= 100)) return true;      // a range like "25-99%" counts by its top end
  if (/^£\s?[0-2](\.00)?(\s|$|\/)/.test(v)) return true; // £0, £1, £2
  return false;
}

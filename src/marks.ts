/*
  The shops' own word marks, for the row of shops on Home and the shop picker of the hunt (25 December 2026, owner: "I no longer see the brands lined up, and that looked trustworthy").
  Every file was looked at on Wikimedia Commons that day: public domain as a drawing, still the shop's trade mark. So: only to say whose offer it is, never bigger than our own name, never "our partner".
  A shop that asks to be left out: delete its line. Files that need a credit (B&M, COS, Sports Direct) are left out. The order here is the order of the row.
*/
export const MARKS: Record<string, string> = {
  "M&S": "M&S logo.svg", Tesco: "Tesco logo.png", Next: "Next logo.svg", IKEA: "Ikea logo.svg", "John Lewis": "John Lewis Logo.svg", Argos: "Argos logo.svg", "Sainsbury's": "Sainsbury's Logo.svg", "H&M": "H&M-Logo.svg",
  Lidl: "Lidl-Logo.svg", Superdrug: "Superdrug logo.svg", Morrisons: "Wm Morrison Supermarkets logo.svg", "TK Maxx": "TK Maxx Logo.svg", Currys: "Currys Logo.svg", Asda: "Asda Logo 2024 Dark Green.svg", Waitrose: "Waitrose & Partners logo.svg", "Smyths Toys": "Smyths Toys logo.svg",
  Aldi: "Aldi Süd 2017 logo.svg", Harrods: "Harrods.svg", "Pets at Home": "PetsAtHome.svg", Iceland: "Iceland (supermarket) logo.svg", Mango: "Mango logo.svg", Lush: "Lush (Unternehmen) logo.svg", Wayfair: "Wayfair 2024 logo.svg", "River Island": "River Island logo 2024.svg", "Dr. Martens": "Dr. Martens Logo.svg",
  Decathlon: "Decathlon Logo24.svg", "Sephora UK": "Sephora logo.svg", Boden: "Boden logo green.svg", "New Look": "New Look logo 2012.svg", Superdry: "Superdry logo.svg", AllSaints: "Allsaints logo.svg", "Charlotte Tilbury": "Charlotte Tilbury logo.svg", "Mountain Warehouse": "Mountain Warehouse logo.svg", "Molton Brown": "Molton Brown logo.png", "Le Creuset": "Le Creuset Logo.png",
  Nike: "Logo NIKE.svg", Apple: "Apple logo black.svg", Samsung: "Samsung Logo.svg", ODEON: "Odeon logo.svg",
};
export const slugOf = (shop: string) => shop.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
export const markOf = (shop: string) => (MARKS[shop] ? `/api/mark/${slugOf(shop)}` : null);
/** The file behind an address, only from the list above. */
export const fileOf = (slug: string) => Object.entries(MARKS).find(([k]) => slugOf(k) === slug)?.[1] ?? null;
export type InRow = { name: string; to: string; line: string };
/** Shops for the row: with a mark, and with something on right now. An offer of ours goes to that offer, a sale to the list of sales. */
export function inRow(offers: Map<string, number>, sales: string[]): InRow[] {
  const on = new Set(sales);
  return Object.keys(MARKS).flatMap((name): InRow[] => { const n = offers.get(name) ?? 0; return n ? [{ name, to: `/online?q=${encodeURIComponent(name)}`, line: n === 1 ? "1 offer" : `${n} offers` }] : on.has(name) ? [{ name, to: "/sales", line: "sale on now" }] : []; });
}

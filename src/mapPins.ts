// Google-style teardrop pins drawn as inline SVG (icon shapes from Lucide, ISC licence).
export type PinIcon = "toilets" | "playgrounds" | "free" | "events" | "deals" | "coupons";
const ICONS: Record<PinIcon, string> = {
  toilets: '<path d="M7 12h13a1 1 0 0 1 1 1 5 5 0 0 1-5 5h-.598a.5.5 0 0 0-.424.765l1.544 2.47a.5.5 0 0 1-.424.765H5.402a.5.5 0 0 1-.424-.765L7 18"/><path d="M8 18a5 5 0 0 1-5-5V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8"/>',
  playgrounds: '<circle cx="12" cy="12" r="2"/><path d="M12 2v4m-5.2 9-3.5 2M20.7 7l-3.5 2M6.8 9 3.3 7m17.4 10-3.5-2M9 22l3-8 3 8M8 22h8m2-3.300a9 9 0 1 0-12 0"/>',
  free: '<path d="M12 7v14m8-10v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>',
  events: '<path d="M8 2v3m8-3v3M3 9h18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
  deals: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1"/>',
  coupons: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2m0 10v2m0-8v2"/>',
};
export const pinSvg = (icon: PinIcon) =>
  `<svg viewBox="0 0 32 40" aria-hidden="true"><path class="drop" d="M16 39C16 39 2 24.5 2 15.5a14 14 0 1 1 28 0C30 24.500 16 39 16 39Z"/><g transform="translate(7.6 7.1) scale(.7)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</g></svg>`;

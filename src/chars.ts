// One tiny character per offer type. Body uses currentColor; faces are fixed.
const eyes = (x1: number, x2: number, y: number) =>
  `<g class="eyes"><ellipse cx="${x1}" cy="${y}" rx="2.6" ry="3.3" fill="#06121f"/><ellipse cx="${x2}" cy="${y}" rx="2.6" ry="3.3" fill="#06121f"/><circle cx="${x1 + 0.9}" cy="${y - 1.2}" r=".9" fill="#fff"/><circle cx="${x2 + 0.9}" cy="${y - 1.2}" r=".9" fill="#fff"/></g>`;
const smile = (x: number, y: number, w = 8) =>
  `<path d="M${x - w / 2} ${y}q${w / 2} ${w * 0.55} ${w} 0" fill="none" stroke="#06121f" stroke-width="1.8" stroke-linecap="round"/>`;
const cheeks = (x1: number, x2: number, y: number) =>
  `<circle cx="${x1}" cy="${y}" r="2.2" fill="#ff7a8a" opacity=".55"/><circle cx="${x2}" cy="${y}" r="2.2" fill="#ff7a8a" opacity=".55"/>`;

const BODY: Record<string, string> = {
  // Free: a gift box with a bow
  free: `<g class="lid"><rect x="4" y="12" width="32" height="8" rx="3" fill="currentColor"/><circle cx="15" cy="9" r="4.5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="25" cy="9" r="4.5" fill="none" stroke="currentColor" stroke-width="3"/></g><rect x="6" y="19" width="28" height="18" rx="4" fill="currentColor"/><rect x="18" y="12" width="4" height="25" fill="#fff" opacity=".55"/>${eyes(12, 28, 27)}${smile(20, 31, 6)}`,
  // Coupon: a ticket with notches and a dashed edge
  coupons: `<path d="M5 9h30a2 2 0 0 1 2 2v6a3 3 0 0 0 0 6v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a3 3 0 0 0 0-6v-6a2 2 0 0 1 2-2z" fill="currentColor" transform="translate(0 3)"/><path d="M28 14v18" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.5 2.5" opacity=".6"/>${eyes(12, 21, 23)}${smile(16.5, 28, 8)}${cheeks(7, 25, 28)}`,
  // Deal: a price tag swinging on a string
  deals: `<path d="M20 2c-4 0-6 3-4 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 14a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="currentColor" transform="translate(0 1)"/><circle cx="20" cy="12.5" r="2" fill="#0a1424"/>${eyes(14, 26, 23)}${smile(20, 28, 8)}${cheeks(10, 30, 28)}`,
  // Clearance: a happy flame
  clearance: `<path d="M20 3c1 8 12 10 12 22 0 8-6 13-12 13S8 33 8 25c0-6 4-8 5-14 3 3 4 4 4 4 1-4 2-8 3-12z" fill="currentColor"/><path d="M20 22c1 4 6 5 6 10 0 3-3 5-6 5s-6-2-6-5c0-4 5-6 6-10z" fill="#fff" opacity=".35"/>${eyes(15, 25, 27)}<path d="M17 31q3 4 6 0z" fill="#06121f"/>`,
  // Event: a party blob with a hat and confetti
  events: `<circle cx="20" cy="26" r="12" fill="currentColor"/><path d="M20 3l-7 14h14z" fill="currentColor"/><path d="M15 12l10 0M16.5 8.5l7 0" stroke="#fff" stroke-width="1.6" opacity=".6"/><circle cx="20" cy="3" r="2" fill="#fff"/><circle cx="6" cy="9" r="1.4" fill="#ffd467"/><circle cx="34" cy="12" r="1.4" fill="#ff7a8a"/><circle cx="33" cy="4" r="1.2" fill="#7be8c2"/>${eyes(15, 25, 25)}${smile(20, 30, 8)}${cheeks(11, 29, 30)}`,
};

export function charSvg(type: string, size = 40) {
  return `<svg class="ch ch-${type}" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">${BODY[type] ?? BODY.free}</svg>`;
}

export function charSvgColored(type: string, color: string, size = 400) {
  return charSvg(type, size).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, color);
}

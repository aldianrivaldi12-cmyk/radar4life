/* Calendar reminders for official dates. Nothing is sent anywhere: the file is built on this phone and handed to the calendar app. */
export type Deadline = { date: string; title: string; note: string };

// Dates exactly as the official GOV.UK factsheet states them (read 10 Dec 2026). Add an entry only after reading the official page.
export const DEADLINES: Record<string, { url: string; items: Deadline[] }> = {
  meter: {
    url: "https://www.ofgem.gov.uk/news/changes-energy-price-cap-between-1-january-and-31-march-2027",
    items: [
      { date: "2026-12-31", title: "Read your gas and electricity meter today", note: "Energy prices rise on 1 January. Photograph the meter and send the reading to your supplier." },
      { date: "2027-02-23", title: "Ofgem: next price cap announced by today", note: "Prices for 1 April to 30 June 2027." },
    ],
  },
  hep: {
    url: "https://www.gov.uk/government/news/100-household-energy-payment-factsheet",
    items: [
      { date: "2027-01-04", title: "Household Energy Payment: councils start paying", note: "England, council tax band A to D. Mostly automatic. Never reply to texts or emails offering it." },
      { date: "2027-03-01", title: "Household Energy Payment: add bank details if your council asks", note: "Only if your council asks you. Use your council's own website, never a link in a message." },
    ],
  },
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
// RFC 5545: lines longer than 75 bytes are folded with a leading space on the next line.
const fold = (l: string) => { const out: string[] = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); } out.push(s); return out.join("\r\n"); };
const ymd = (d: string) => d.replace(/-/g, "");
const next = (d: string) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ""); };

export function icsFor(id: string, stamp = new Date()): string | null {
  const d = DEADLINES[id]; if (!d) return null;
  const st = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const ev = d.items.map((x, i) => [
    "BEGIN:VEVENT", `UID:r4l-${id}-${i}-${ymd(x.date)}@radar4life.com`, `DTSTAMP:${st}`,
    `DTSTART;VALUE=DATE:${ymd(x.date)}`, `DTEND;VALUE=DATE:${next(x.date)}`,
    `SUMMARY:${esc(x.title)}`, `DESCRIPTION:${esc(`${x.note} Official page: ${d.url}`)}`, `URL:${d.url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(x.title)}`, "TRIGGER:-P1D", "END:VALARM", "END:VEVENT",
  ].map(fold).join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar4Life//Reminders//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n") + "\r\n";
}

export function downloadIcs(id: string) {
  const text = icsFor(id); if (!text) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" })); a.download = "radar4life-reminders.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** £0 Saturday: the one place that holds its date. Shared with the Worker, which keeps one total for the day and nothing about who pressed. */
export const ZERO_DAY = "2027-01-30", ZERO_NAME = "Saturday 30 January";
/** A small number says nothing yet, so it is not shown. Never rounded up, never invented. */
export const SHOW_FROM = 25;
export const zeroOver = (today: string) => today > ZERO_DAY;
export const zeroIcs = () => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar4Life//Zero//EN", "BEGIN:VEVENT", `UID:r4l-zero-${ZERO_DAY}@radar4life.com`, "DTSTAMP:20261224T220000Z", `DTSTART;VALUE=DATE:${ZERO_DAY.replace(/-/g, "")}`, "DTEND;VALUE=DATE:20270131", "SUMMARY:£0 Saturday", "DESCRIPTION:A whole day out for £0. Get your receipt: https://radar4life.com/zero-saturday", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:£0 Saturday is tomorrow", "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";

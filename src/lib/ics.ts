// A one-event iCalendar file (RFC 5545) for "Add to calendar". Pure: no clock, no I/O; the
// caller passes "now" and the event page's address.

export interface IcsEvent {
  id: string;
  name: string;
  venue: string | null;
  startsAt: Date;
  endsAt: Date | null;
  /** Absolute address of the event's page in ResTix. */
  url: string;
}

const THREE_HOURS = 3 * 60 * 60 * 1000;

/** UTC date-time in the basic format calendars expect: 20261231T183000Z. */
export function icsDate(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");
}

/** Escapes a TEXT value: backslash, semicolon, comma and line breaks (RFC 5545 3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

const encoder = new TextEncoder();

/**
 * Folds a content line so no physical line is longer than 75 octets (RFC 5545 3.1): a CRLF and
 * one space before each continuation. Never splits a multi-byte character.
 */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  let limit = 75;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (octets + size > limit) {
      parts.push(current);
      current = "";
      octets = 0;
      limit = 74; // the leading space of a continuation counts
    }
    current += ch;
    octets += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** The whole .ics file, CRLF line endings, one VEVENT. */
export function buildIcs(event: IcsEvent, now: Date): string {
  const end = event.endsAt && event.endsAt > event.startsAt ? event.endsAt : new Date(event.startsAt.getTime() + THREE_HOURS);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ResTix//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@restix`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(event.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escapeText(event.name)}`,
    ...(event.venue ? [`LOCATION:${escapeText(event.venue)}`] : []),
    `URL:${event.url}`,
    `DESCRIPTION:${escapeText(`Tickets on ResTix: ${event.url}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

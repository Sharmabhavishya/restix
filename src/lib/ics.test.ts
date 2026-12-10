import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, foldLine, icsDate } from "./ics";

const event = {
  id: "7f3c2a10-0000-4000-8000-000000000001",
  name: "Breeze '27: Night 1",
  venue: "Main stage, near the OAT",
  startsAt: new Date("2027-02-12T13:30:00.000Z"),
  endsAt: new Date("2027-02-12T18:00:00.000Z"),
  url: "https://restixsnu.vercel.app/events/breeze-night-1",
};
const now = new Date("2026-12-10T05:06:07.890Z");

describe("ics", () => {
  it("formats UTC date-times without separators or milliseconds", () => {
    expect(icsDate(new Date("2027-01-02T03:04:05.678Z"))).toBe("20270102T030405Z");
  });

  it("escapes backslashes, semicolons, commas and newlines", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });

  it("leaves short lines alone and folds long ones at 75 octets", () => {
    expect(foldLine("SUMMARY:short")).toBe("SUMMARY:short");
    const long = `DESCRIPTION:${"x".repeat(200)}`;
    const folded = foldLine(long);
    const physical = folded.split("\r\n");
    expect(physical.length).toBeGreaterThan(1);
    for (const p of physical) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    expect(physical.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(physical.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(long);
  });

  it("never splits a multi-byte character when folding", () => {
    const long = `SUMMARY:${"₹".repeat(60)}`;
    const physical = foldLine(long).split("\r\n");
    for (const p of physical) {
      expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
      expect(p).not.toContain("�");
    }
    expect(physical.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(long);
  });

  it("builds one VEVENT with CRLF line endings", () => {
    const ics = buildIcs(event, now);
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
    const lines = ics.trimEnd().split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.at(-1)).toBe("END:VCALENDAR");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
    expect(lines).toContain(`UID:${event.id}@restix`);
    expect(lines).toContain("DTSTAMP:20261210T050607Z");
    expect(lines).toContain("DTSTART:20270212T133000Z");
    expect(lines).toContain("DTEND:20270212T180000Z");
    expect(lines).toContain("SUMMARY:Breeze '27: Night 1");
    expect(lines).toContain("LOCATION:Main stage\\, near the OAT");
    expect(lines).toContain(`URL:${event.url}`);
    expect(ics.replace(/\r\n /g, "")).toContain(`DESCRIPTION:Tickets on ResTix: ${event.url}`);
  });

  it("ends three hours after the start when there is no end time, and drops an empty venue", () => {
    const ics = buildIcs({ ...event, endsAt: null, venue: null }, now);
    expect(ics).toContain("DTEND:20270212T163000Z");
    expect(ics).not.toContain("LOCATION:");
  });

  it("ignores an end time that is not after the start", () => {
    const ics = buildIcs({ ...event, endsAt: event.startsAt }, now);
    expect(ics).toContain("DTEND:20270212T163000Z");
  });
});

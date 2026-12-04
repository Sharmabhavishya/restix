import { describe, expect, it } from "vitest";
import { dayLabel, dayOptions, fromParts, minuteOptions, toParts } from "./wheel-time";

describe("wheel-time", () => {
  it("labels days relative to today, with the year only outside this year", () => {
    expect(dayLabel("2026-12-03", "2026-12-03")).toBe("Today");
    expect(dayLabel("2026-12-04", "2026-12-03")).toBe("Tomorrow");
    expect(dayLabel("2026-12-02", "2026-12-03")).toBe("Yesterday");
    expect(dayLabel("2026-12-06", "2026-12-03")).toBe("Sun 6 Dec");
    expect(dayLabel("2027-01-01", "2026-12-03")).toBe("Fri 1 Jan 2027");
  });

  it("offers today to a year ahead by default", () => {
    const days = dayOptions("2026-12-03", "");
    expect(days[0].value).toBe("2026-12-03");
    expect(days.at(-1)!.value).toBe("2027-12-03");
    expect(days).toHaveLength(366);
  });

  it("stops at the max day, and stretches to include a value outside the range", () => {
    expect(dayOptions("2026-12-03", "", "2026-12-10").at(-1)!.value).toBe("2026-12-10");
    const past = dayOptions("2026-12-03", "2026-11-20", "2026-12-05");
    expect(past[0].value).toBe("2026-11-20");
    expect(past.at(-1)!.value).toBe("2026-12-05");
    // A max before today is ignored rather than producing an empty wheel.
    expect(dayOptions("2026-12-03", "", "2026-12-01").length).toBeGreaterThan(300);
  });

  it("keeps an off-step minute so an existing value still shows", () => {
    expect(minuteOptions().map((m) => m.value)).toEqual(["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"]);
    expect(minuteOptions("07").map((m) => m.value)).toContain("07");
    expect(minuteOptions("07")).toHaveLength(13);
    expect(minuteOptions("10")).toHaveLength(12);
  });

  it("round-trips 12-hour parts, including midnight and noon", () => {
    for (const v of ["2026-12-05T00:00", "2026-12-05T00:30", "2026-12-05T12:00", "2026-12-05T13:05", "2026-12-05T23:55", "2026-12-05T09:07"]) {
      expect(fromParts(toParts(v)!)).toBe(v);
    }
    expect(toParts("2026-12-05T00:15")).toEqual({ ymd: "2026-12-05", hour12: "12", minute: "15", meridiem: "am" });
    expect(toParts("2026-12-05T19:00")).toEqual({ ymd: "2026-12-05", hour12: "7", minute: "00", meridiem: "pm" });
    expect(toParts("")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { closestName, editDistance } from "./did-you-mean";

const NAMES = ["Spring Fest: Night 2", "Indie Night: Campus Bands", "Freshers' Party", "Inter-hostel Football Final"];

describe("did you mean", () => {
  it("measures edit distance", () => {
    expect(editDistance("sprng", "spring")).toBe(1);
    expect(editDistance("fest", "fest")).toBe(0);
    expect(editDistance("", "abc")).toBe(3);
  });
  it("suggests the event for a typo", () => {
    expect(closestName("sprng fest", NAMES)).toBe("Spring Fest: Night 2");
    expect(closestName("fresher party", NAMES)).toBe("Freshers' Party");
    expect(closestName("indy night", NAMES)).toBe("Indie Night: Campus Bands");
  });
  it("stays quiet when nothing is close or the query already matches", () => {
    expect(closestName("cricket", NAMES)).toBeNull();
    expect(closestName("spring fest", NAMES)).toBeNull();
    expect(closestName("", NAMES)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { cleanRupeesTyping, parseRupees } from "./money";

describe("cleanRupeesTyping", () => {
  it("keeps just the number from careless entries", () => {
    expect(cleanRupeesTyping("700rs")).toBe("700");
    expect(cleanRupeesTyping("₹ 1,250")).toBe("1250");
    expect(cleanRupeesTyping("700/-")).toBe("700");
    expect(cleanRupeesTyping("seven hundred")).toBe("");
  });
  it("allows one decimal point with two places, and at most seven whole digits", () => {
    expect(cleanRupeesTyping("749.5")).toBe("749.5");
    expect(cleanRupeesTyping("749.555")).toBe("749.55");
    expect(cleanRupeesTyping("7.5.0")).toBe("7.50");
    expect(cleanRupeesTyping("123456789")).toBe("1234567");
  });
  it("produces text the server parses", () => {
    expect(parseRupees(cleanRupeesTyping("700rs"))).toBe(70000);
    expect(parseRupees(cleanRupeesTyping("₹1,250.50"))).toBe(125050);
  });
});

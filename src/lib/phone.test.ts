import { describe, expect, it } from "vitest";
import { formatPhoneTyping, normalizeWhatsapp } from "./phone";

describe("formatPhoneTyping", () => {
  it("groups an Indian number as it's typed", () => {
    expect(formatPhoneTyping("98765")).toBe("98765");
    expect(formatPhoneTyping("987654")).toBe("98765 4");
    expect(formatPhoneTyping("9876543210")).toBe("98765 43210");
    expect(formatPhoneTyping("98765 43210")).toBe("98765 43210");
    expect(formatPhoneTyping("98765-43210")).toBe("98765 43210");
  });
  it("stops at ten digits, keeps a leading 0, and leaves +country numbers alone", () => {
    expect(formatPhoneTyping("987654321099")).toBe("98765 43210");
    expect(formatPhoneTyping("09876543210")).toBe("098765 43210");
    expect(formatPhoneTyping("+44 7700 900123")).toBe("+44 7700 900123");
    expect(formatPhoneTyping("abc")).toBe("");
  });
  it("produces text the server accepts", () => {
    expect(normalizeWhatsapp(formatPhoneTyping("9876543210"))).toBe("+919876543210");
    expect(normalizeWhatsapp(formatPhoneTyping("09876543210"))).toBe("+919876543210");
  });
});

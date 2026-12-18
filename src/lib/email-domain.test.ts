import { describe, expect, it } from "vitest";
import { emailDomain, isAllowedDomain, isAllowedEmail, parseDomainList, parseEmailList, singleExactDomain } from "./email-domain";

const allowed = ["snu.edu.in"];

describe("isAllowedEmail", () => {
  it("accepts an address on the allowed domain, case-insensitively", () => {
    expect(isAllowedEmail("asha.k@snu.edu.in", allowed)).toBe(true);
    expect(isAllowedEmail("  Asha.K@SNU.EDU.IN ", allowed)).toBe(true);
  });

  it.each([
    "someone@gmail.com",
    "x@snu.edu.in.evil.com",
    "x@evilsnu.edu.in",
    "x@sub.snu.edu.in",
    "snu.edu.in@gmail.com",
    "x@snu.edu.in@gmail.com",
    "x@@snu.edu.in",
    "@snu.edu.in",
    "x@",
    "",
    "x@snu.edu.in.",
  ])("rejects %j", (email) => {
    expect(isAllowedEmail(email, allowed)).toBe(false);
  });
});

describe("emailDomain", () => {
  it("returns the lower-cased domain", () => {
    expect(emailDomain("A@B.Example.ORG")).toBe("b.example.org");
  });
  it("returns null for malformed addresses", () => {
    expect(emailDomain("no-at-sign")).toBeNull();
    expect(emailDomain("a@b")).toBeNull();
  });
});

describe("parseDomainList", () => {
  it("normalises and de-duplicates", () => {
    expect(parseDomainList(" SNU.edu.in, snu.edu.in ,iitd.ac.in")).toEqual(["snu.edu.in", "iitd.ac.in"]);
  });
  it("refuses an empty or malformed list rather than allowing everyone", () => {
    expect(() => parseDomainList("")).toThrow();
    expect(() => parseDomainList(" , ")).toThrow();
    expect(() => parseDomainList("*.edu.in")).toThrow();
    expect(() => parseDomainList("@snu.edu.in")).toThrow();
  });
});

describe("temporary testers", () => {
  const testers = parseEmailList(" Friend.One@Gmail.com , friend.one@gmail.com,other@outlook.com ");
  it("parses exact addresses, lower-cased and de-duplicated", () => {
    expect(testers).toEqual(["friend.one@gmail.com", "other@outlook.com"]);
    expect(parseEmailList(undefined)).toEqual([]);
    expect(() => parseEmailList("gmail.com")).toThrow();
  });
  it("lets in only those exact addresses, alongside the college domain", () => {
    expect(isAllowedEmail("FRIEND.ONE@gmail.com ", allowed, testers)).toBe(true);
    expect(isAllowedEmail("asha.k@snu.edu.in", allowed, testers)).toBe(true);
    for (const e of ["friend.two@gmail.com", "friend.one@gmail.com.evil.com", "xfriend.one@gmail.com", "friend.one@gmail.co"]) {
      expect(isAllowedEmail(e, allowed, testers)).toBe(false);
    }
  });
});

describe("domain families (*.domain)", () => {
  const families = parseDomainList("snu.edu.in,*.iitm.ac.in,*.kgpian.iitkgp.ac.in,*.goa.bits-pilani.ac.in");

  it.each([
    "student@iitm.ac.in",
    "ab21b001@smail.iitm.ac.in",
    "x@cse.dept.iitm.ac.in",
    "x@kgpian.iitkgp.ac.in",
    "f20230001@goa.bits-pilani.ac.in",
    "asha.k@snu.edu.in",
  ])("accepts %j", (email) => {
    expect(isAllowedEmail(email, families)).toBe(true);
  });

  it.each([
    "old@alumni.iitm.ac.in",
    "old@x.alumni.iitm.ac.in",
    "old@alumni2020.iitm.ac.in",
    "x@iitm.ac.in.evil.com",
    "x@eviliitm.ac.in",
    "x@smail-iitm.ac.in",
    "x@iitkgp.ac.in",
    "x@bits-pilani.ac.in",
    "x@wilp.bits-pilani.ac.in",
    "x@hyderabad.bits-pilani.ac.in",
    "x@sub.snu.edu.in",
  ])("rejects %j", (email) => {
    expect(isAllowedEmail(email, families)).toBe(false);
  });

  it("matches bare domains the same way", () => {
    expect(isAllowedDomain("smail.iitm.ac.in", families)).toBe(true);
    expect(isAllowedDomain("alumni.iitm.ac.in", families)).toBe(false);
  });

  it("refuses families too broad to be one institute", () => {
    expect(() => parseDomainList("*.ac.in")).toThrow();
    expect(() => parseDomainList("*.edu.in")).toThrow();
    expect(() => parseDomainList("*.")).toThrow();
    expect(() => parseDomainList("**.iitm.ac.in")).toThrow();
    expect(() => parseDomainList("*.*.iitm.ac.in")).toThrow();
    expect(() => parseDomainList("*.edu")).toThrow();
    expect(() => parseDomainList("*.co.in")).toThrow();
    expect(() => parseDomainList("*.org.in")).toThrow();
    expect(parseDomainList("*.IITM.ac.in")).toEqual(["*.iitm.ac.in"]);
    // A two-part institute domain is one institute (18 Dec 2026: Manipal, Amity, NIT Trichy, Thapar).
    expect(parseDomainList("*.manipal.edu,*.nitt.edu")).toEqual(["*.manipal.edu", "*.nitt.edu"]);
    const fam = parseDomainList("*.manipal.edu");
    expect(isAllowedDomain("learner.manipal.edu", fam)).toBe(true);
    expect(isAllowedDomain("evilmanipal.edu", fam)).toBe(false);
    expect(isAllowedDomain("manipal.edu.evil.com", fam)).toBe(false);
    expect(isAllowedDomain("alumni.manipal.edu", fam)).toBe(false);
  });

  it("gives Google's account hint only for one exact domain", () => {
    expect(singleExactDomain(["snu.edu.in"])).toBe("snu.edu.in");
    expect(singleExactDomain(["*.iitm.ac.in"])).toBeNull();
    expect(singleExactDomain(["snu.edu.in", "iitd.ac.in"])).toBeNull();
  });
});

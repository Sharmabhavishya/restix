// More colleges (migration 20261214090000): domain families, campus domains, and each college
// seeing only its own events and listings.
import { describe, expect, it } from "vitest";
import { isAllowedDomain } from "@/lib/email-domain";
import { db, makeEvent, makeListing, makeUser, outcome } from "./helpers";

const { completeSignIn } = await import("@/server/auth/complete-sign-in");
const listings = await import("@/server/listings");
const events = await import("@/server/events");

async function signIn(email: string) {
  const id = crypto.randomUUID();
  await db.asSystem((tx) => tx`insert into auth.users (id, email) values (${id}, ${email})`);
  const result = await completeSignIn({ id, email, emailVerified: true, fullName: "Student Name" });
  const [p] = await db.asSystem((tx) => tx<{ slug: string }[]>`
    select c.slug from restix.profiles p join restix.colleges c on c.id = p.college_id where p.id = ${id}`);
  return { id, result, college: p?.slug ?? null };
}

describe("signing in from the new colleges", () => {
  it("puts addresses on an institute domain, or under it, in that institute", async () => {
    expect((await signIn("ab21b001@smail.iitm.ac.in")).college).toBe("iit-madras");
    expect((await signIn("prof.x@iitm.ac.in")).college).toBe("iit-madras");
    expect((await signIn("f20230001@goa.bits-pilani.ac.in")).college).toBe("bits-goa");
    expect((await signIn("f20230002@pilani.bits-pilani.ac.in")).college).toBe("bits-pilani");
  });

  it("refuses alumni, other BITS addresses and lookalikes", async () => {
    for (const email of [
      "old.student@alumni.iitm.ac.in",
      "someone@wilp.bits-pilani.ac.in",
      "someone@bits-pilani.ac.in",
      "x@iitm.ac.in.evil.com",
      "x@eviliitm.ac.in",
      "x@smail-iitm.ac.in",
    ]) {
      const r = await signIn(email);
      expect(r.result, email).toEqual({ ok: false, reason: "domain_not_allowed" });
      expect(r.college).toBeNull();
    }
  });

  it("refuses a domain family that isn't on the allowlist, even though its college exists", async () => {
    // iitb.ac.in is in the database, but the test allowlist doesn't include it.
    expect((await signIn("someone@iitb.ac.in")).result).toEqual({ ok: false, reason: "domain_not_allowed" });
  });
});

describe("each college sees only its own tickets", () => {
  it("hides another college's events and listings", async () => {
    const seller = await makeUser(); // test college
    const { listingId } = await makeListing(seller.id);
    const [{ slug }] = await db.asSystem((tx) => tx<{ slug: string }[]>`
      select e.slug from restix.events e join restix.ticket_listings l on l.event_id = e.id where l.id = ${listingId}`);
    const iitm = await signIn("cs22b002@smail.iitm.ac.in");
    expect(await listings.getListing(iitm.id, listingId)).toBeNull();
    expect(await events.getEventBySlug(iitm.id, slug)).toBeNull();
    // The public share page still names the event's college.
    expect(await events.publicEventBySlug(slug)).toMatchObject({ slug, collegeShortName: "TC" });
  });

  it("keeps event web addresses unique across colleges", async () => {
    const { eventId } = await makeEvent();
    const [{ slug }] = await db.asSystem((tx) => tx<{ slug: string }[]>`select slug from restix.events where id = ${eventId}`);
    const [{ id: goa }] = await db.asSystem((tx) => tx<{ id: string }[]>`select id from restix.colleges where slug = 'bits-goa'`);
    expect(await outcome(db.asSystem((tx) => tx`
      insert into restix.events (college_id, slug, name, category, starts_at, status, transfer_policy)
      values (${goa}, ${slug}, 'Same Slug', 'fest', now() + interval '3 days', 'scheduled', 'allowed')`))).toBe("23505");
  });
});

describe("the public college list", () => {
  it("lists only colleges with a domain on the allowlist", async () => {
    const allow = ["snu.edu.in", "*.iitm.ac.in", "*.goa.bits-pilani.ac.in"];
    const list = await events.publicColleges((d) => isAllowedDomain(d, allow));
    const slugs = list.map((c) => c.slug);
    expect(slugs).toContain("iit-madras");
    expect(slugs).toContain("bits-goa");
    expect(slugs).not.toContain("iit-bombay");
    expect(slugs).not.toContain("bits-hyderabad");
    expect(list.find((c) => c.slug === "iit-madras")).toMatchObject({ shortName: "IIT Madras", domains: [{ domain: "iitm.ac.in", includeSubdomains: true }] });
  });

  it("has all 23 IITs and the 3 BITS campuses, each with a domain", async () => {
    const all = await events.publicColleges(() => true);
    expect(all.filter((c) => c.slug.startsWith("iit-"))).toHaveLength(23);
    expect(all.filter((c) => c.slug.startsWith("bits-")).map((c) => c.slug).sort()).toEqual(["bits-goa", "bits-hyderabad", "bits-pilani"]);
    expect(all.find((c) => c.slug === "iit-bhu")!.domains.map((d) => d.domain).sort()).toEqual(["iitbhu.ac.in", "itbhu.ac.in"]);
  });
});

// More colleges (migration 20261214090000): domain families, campus domains, and each college
// seeing only its own events and listings.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isAllowedDomain } from "@/lib/email-domain";
import { REAL_EVENTS } from "../../scripts/real-events";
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

  it("has all 93 migration colleges with verified domains in restix.college_email_domains and rejects alumni subdomains", async () => {
    const root = path.resolve(import.meta.dirname, "../..");
    const files = [
      "supabase/migrations/20261214090000_iit_bits_colleges.sql",
      "supabase/migrations/20261218100000_more_colleges.sql",
      "supabase/migrations/20261220110000_verified_colleges_and_tentative_events.sql",
    ];
    const migrationSlugs: string[] = [];
    for (const rel of files) {
      const sql = readFileSync(path.join(root, rel), "utf8");
      const block = /insert into restix\.colleges\s*\([^)]*\)\s*values([\s\S]*?)on conflict/i.exec(sql);
      expect(block).not.toBeNull();
      const tupleRe = /\(\s*'([^']+)'\s*,/g;
      let m: RegExpExecArray | null;
      while ((m = tupleRe.exec(block![1])) !== null) migrationSlugs.push(m[1]);
    }
    expect(migrationSlugs).toHaveLength(93);

    const dbColleges = await db.asSystem((tx) => tx<{ slug: string; domainCount: number }[]>`
      select c.slug, count(d.domain)::int as domain_count
      from restix.colleges c
      left join restix.college_email_domains d on d.college_id = c.id
      group by c.id`);
    const bySlug = new Map(dbColleges.map((c) => [c.slug, c.domainCount]));

    for (const slug of migrationSlugs) {
      expect(bySlug.get(slug), `missing or domain-less college ${slug}`).toBeGreaterThanOrEqual(1);
    }
    // With test-college (from helpers) or snu (on prod), there are 94 colleges in the table.
    expect(dbColleges.length).toBeGreaterThanOrEqual(94);

    // Every verified domain works in publicColleges, and alumni.* subdomains stay rejected.
    const all = await events.publicColleges(() => true);
    const allSlugs = new Set(all.map((c) => c.slug));
    for (const slug of migrationSlugs) expect(allSlugs.has(slug)).toBe(true);

    for (const sampleDomain of ["du.ac.in", "ashoka.edu.in", "iima.ac.in", "nitt.edu", "srmist.edu.in", "snuchennai.edu.in"]) {
      expect(isAllowedDomain(`alumni.${sampleDomain}`, [`*.${sampleDomain}`])).toBe(false);
    }
    expect((await signIn("grad@alumni.iitm.ac.in")).result).toEqual({ ok: false, reason: "domain_not_allowed" });
  });

  it("validates every REAL_EVENTS entry against valid college slugs, dates, sources, and dateTentative", async () => {
    const rows = await db.asSystem((tx) => tx<{ slug: string }[]>`select slug from restix.colleges`);
    const validSlugs = new Set([...rows.map((r) => r.slug), "snu"]);

    expect(REAL_EVENTS.length).toBeGreaterThan(0);
    const eventSlugs = new Set<string>();
    for (const e of REAL_EVENTS) {
      expect(validSlugs.has(e.college), `invalid college slug "${e.college}" on ${e.slug}`).toBe(true);
      expect(eventSlugs.has(e.slug), `duplicate REAL_EVENTS slug ${e.slug}`).toBe(false);
      eventSlugs.add(e.slug);

      const starts = new Date(e.starts);
      const ends = new Date(e.ends);
      expect(Number.isNaN(starts.getTime()), `invalid starts on ${e.slug}`).toBe(false);
      expect(Number.isNaN(ends.getTime()), `invalid ends on ${e.slug}`).toBe(false);
      expect(ends.getTime(), `ends <= starts on ${e.slug}`).toBeGreaterThan(starts.getTime());
      expect(e.source.trim().length, `empty source on ${e.slug}`).toBeGreaterThan(0);

      if (/\bTBA\b/i.test(e.description) || /\bTBA\b|\btentative\b/i.test(e.source)) {
        expect(e.dateTentative, `expected dateTentative=true on ${e.slug}`).toBe(true);
      }
      if (e.dateTentative) {
        expect(/tentative|TBA/i.test(`${e.description} ${e.source}`), `dateTentative note missing on ${e.slug}`).toBe(true);
      }
    }
  });
});

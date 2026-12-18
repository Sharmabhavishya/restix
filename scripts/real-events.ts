// Real fests put up by the release (scripts/release.ts), each added once. After that they belong to the
// moderators: changing or deleting one in the app sticks, because a release never adds the same key again.
//
// To be in this list a fest needs a date on an official page and a pass that is sold for money. Left out on
// purpose (checked 16 Dec 2026): Mood Indigo and Techfest, whose passes are free or personal, so selling one
// would be wrong; and fests whose dates are unannounced or disagree (Breeze, Shaastra, Elan & nVision, Ignus,
// Alcheringa). None of these pages said whether a pass can be handed on, and the descriptions say so.
import type postgres from "postgres";

interface RealEvent {
  college: string; slug: string; name: string; category: "fest"; venue: string; starts: string; ends: string; description: string;
  /** Where the date comes from, for moderators. */
  source: string;
  types: [name: string, faceValuePaise: number | null][];
}

const CHECK = "ResTix isn't run by the fest. Ask the organisers if a pass can go to someone else, and who can get in, before you pay.";

export const REAL_EVENTS: RealEvent[] = [
  {
    college: "iit-madras", slug: "saarang-2027", name: "Saarang 2027", category: "fest", venue: "IIT Madras, Chennai", starts: "2027-01-06T09:00+05:30", ends: "2027-01-10T23:30+05:30",
    description: `IIT Madras's cultural fest, 6 to 10 January 2027. The three proshows are at the Open Air Theatre on 8, 9 and 10 January; one pass covers all three nights. The daily start time here is a placeholder. Official site: saarang.org\n\n${CHECK}`,
    source: "saarang.org/proshows and sales.saarang.org, read 16 Dec 2026", types: [["Proshow pass, 3 nights", null]],
  },
  {
    college: "iit-bhu", slug: "kashiyatra-2027", name: "Kashiyatra 2027", category: "fest", venue: "IIT (BHU), Varanasi", starts: "2027-01-14T09:00+05:30", ends: "2027-01-17T18:00+05:30",
    description: `IIT (BHU)'s cultural fest, 14 to 17 January 2027. Yatri is entry, Darbar adds a stay, Swarnim adds a stay and food. Official site: kashiyatra.org\n\n${CHECK}`,
    source: "kashiyatra.org and its KonfHub page, read 16 Dec 2026", types: [["Yatri", 239900], ["Darbar", 269900], ["Swarnim", 299900]],
  },
  {
    college: "iit-kharagpur", slug: "spring-fest-2027", name: "Spring Fest 2027", category: "fest", venue: "IIT Kharagpur", starts: "2027-01-22T09:00+05:30", ends: "2027-01-24T23:30+05:30",
    description: `IIT Kharagpur's social and cultural fest. The institute lists 22 to 24 January 2027 as tentative, so check the dates before you book travel. The daily start time here is a placeholder.\n\n${CHECK}`,
    source: "student.iitkgp.ac.in (marked tentative), read 16 Dec 2026", types: [["Pass", null]],
  },
  {
    college: "iit-kanpur", slug: "techkriti-2027", name: "Techkriti 2027", category: "fest", venue: "IIT Kanpur", starts: "2027-01-28T09:00+05:30", ends: "2027-01-31T23:30+05:30",
    description: `IIT Kanpur's technical and entrepreneurship fest, 28 to 31 January 2027. The fest asks each person to fill in a registration form for a pass. The daily start time here is a placeholder. Official site: techkriti.org\n\n${CHECK}`,
    source: "techkriti.org, read 16 Dec 2026", types: [["Festival pass", 350000]],
  },
  {
    college: "iit-madras", slug: "shaastra-2027", name: "Shaastra 2027", category: "fest", venue: "IIT Madras, Chennai", starts: "2027-01-02T08:00+05:30", ends: "2027-01-06T22:00+05:30",
    description: `IIT Madras's technical fest, 2 to 6 January 2027: competitions, workshops and shows across the campus. Official site: shaastra.org\n\n${CHECK}`,
    source: "shaastra.org/events (day-by-day schedule for 2 to 6 January 2027), read 18 Dec 2026", types: [["Pass", null]],
  },
  {
    college: "iit-roorkee", slug: "cognizance-2027", name: "Cognizance 2027", category: "fest", venue: "IIT Roorkee", starts: "2027-03-12T09:00+05:30", ends: "2027-03-14T22:00+05:30",
    description: `IIT Roorkee's technical fest, 12 to 14 March 2027. The daily start time here is a placeholder. Official site: cognizance.org.in\n\n${CHECK}`,
    source: "cognizance.org.in (Cognizance 2027, 12th to 14th March), read 18 Dec 2026", types: [["Pass", null]],
  },
];

/** Adds the ones this database has never had. Returns their names. */
export async function addRealEvents(sql: postgres.Sql): Promise<string[]> {
  const added: string[] = [];
  for (const e of REAL_EVENTS) {
    if (new Date(e.ends) < new Date()) continue;
    await sql.begin(async (tx) => {
      const first = await tx`insert into restix_meta.migrations (name) values (${`event:${e.slug}`}) on conflict do nothing returning name`;
      if (first.length === 0) return;
      const [row] = await tx<{ id: string }[]>`
        insert into restix.events (college_id, slug, name, category, venue, description, starts_at, ends_at, status, transfer_policy, policy_source, audience, entry_rule, is_fixture)
        select c.id, ${e.slug}, ${e.name}, ${e.category}, ${e.venue}, ${e.description}, ${e.starts}, ${e.ends}, 'scheduled', 'allowed', ${`No transfer rule found. ${e.source}`}, 'all', 'unconfirmed', false
        from restix.colleges c where c.slug = ${e.college} and not exists (select 1 from restix.events x where x.college_id = c.id and x.slug = ${e.slug}) returning id`;
      if (!row) return;
      for (const [order, [name, face]] of e.types.entries()) await tx`insert into restix.ticket_types (event_id, name, face_value_paise, sort_order) values (${row.id}, ${name}, ${face}, ${order})`;
      added.push(e.name);
    });
  }
  return added;
}

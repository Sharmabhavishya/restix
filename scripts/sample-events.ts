// Fifty sample events with tickets, for testing on THIS computer only.
//
//   npm run db:samples              add them (run again to refresh the dates)
//   npm run db:samples -- --remove  take them away again
//
// The fest names are real and sit with the college that runs them (Wikipedia: "List of cultural,
// technical and sports festivals in IITs and NITs" and "List of festivals in Indian colleges", read
// 16 Dec 2026; Breeze: snu.edu.in). Everything else is made up: dates, venues, prices, sellers. So
// every event is flagged is_fixture (the app labels it "sample" and keeps it out of real numbers),
// and the script refuses any database that isn't on this machine.
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:54329/postgres";
const host = new URL(url).hostname;
if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) {
  console.error(`Stopped: ${host} is not this computer. Sample events are for local testing only.`);
  process.exit(1);
}

type Kind = "fest" | "concert" | "party" | "workshop" | "sports" | "other";
// [college, name, kind, days from today, how many listings]
const EVENTS: [string, string, Kind, number, number][] = [
  ["iit-bombay", "Mood Indigo", "fest", 10, 9], ["iit-bombay", "Techfest", "workshop", 5, 6],
  ["iit-delhi", "Rendezvous", "fest", 24, 8], ["iit-delhi", "Tryst", "workshop", 52, 4],
  ["iit-madras", "Saarang", "fest", 26, 9], ["iit-madras", "Shaastra", "workshop", 18, 5],
  ["iit-kanpur", "Antaragni", "fest", 33, 8], ["iit-kanpur", "Techkriti", "workshop", 71, 3], ["iit-kanpur", "Udghosh", "sports", 14, 2],
  ["iit-kharagpur", "Spring Fest", "fest", 38, 8], ["iit-kharagpur", "Kshitij", "workshop", 31, 4], ["iit-kharagpur", "Shaurya", "sports", 22, 1],
  ["iit-roorkee", "Thomso", "fest", 29, 7], ["iit-roorkee", "Cognizance", "workshop", 66, 3],
  ["iit-guwahati", "Alcheringa", "fest", 43, 7], ["iit-guwahati", "Techniche", "workshop", 59, 2], ["iit-guwahati", "Spirit", "sports", 36, 2],
  ["iit-bhu", "Kashiyatra", "fest", 40, 6], ["iit-bhu", "Technex", "workshop", 61, 2], ["iit-bhu", "Spardha", "sports", 19, 1],
  ["iit-bhubaneswar", "Alma Fiesta", "fest", 27, 5], ["iit-bhubaneswar", "Wissenaire", "workshop", 47, 1],
  ["iit-dhanbad", "Srijan", "fest", 45, 5], ["iit-dhanbad", "Concetto", "workshop", 55, 1], ["iit-dhanbad", "Parakram", "sports", 25, 0],
  ["iit-jodhpur", "Ignus", "fest", 50, 5], ["iit-jodhpur", "Prometeo", "workshop", 34, 2], ["iit-jodhpur", "Varchas", "sports", 16, 1],
  ["iit-mandi", "Exodia", "fest", 74, 4], ["iit-mandi", "Rann-neeti", "sports", 64, 0],
  ["iit-patna", "Anwesha", "fest", 37, 4], ["iit-patna", "Celesta", "workshop", 57, 1], ["iit-patna", "Infinito", "sports", 28, 1],
  ["iit-ropar", "Zeitgeist", "fest", 48, 4], ["iit-ropar", "Advitiya", "workshop", 42, 2],
  ["iit-hyderabad", "NVision", "workshop", 53, 3],
  ["bits-goa", "Waves", "fest", 8, 9], ["bits-goa", "Quark", "workshop", 46, 4],
  ["bits-pilani", "Oasis", "fest", 21, 8], ["bits-pilani", "BOSM", "sports", 39, 2],
  ["bits-hyderabad", "Pearl", "fest", 69, 5], ["bits-hyderabad", "ATMOS", "workshop", 30, 3], ["bits-hyderabad", "Verba Maximus", "other", 23, 1],
  ["snu", "Breeze", "fest", 67, 9], ["snu", "Breeze: Pro Night", "concert", 68, 7], ["snu", "Breeze: EDM Night", "party", 69, 6],
  ["snu", "New Year's Eve on the Lawn", "party", 15, 7], ["snu", "Open Mic on the Steps", "other", 3, 2],
  ["snu", "Battle of the Bands", "concert", 12, 5], ["snu", "Night Football League Final", "sports", 6, 2],
];
const SELLERS = ["Aarav N", "Ishita R", "Kavya S", "Dev P", "Ananya G", "Reyansh T", "Mihir J", "Saanvi D", "Arjun V", "Tara B", "Nikhil C", "Zoya A", "Vihaan L", "Pari M", "Yash K", "Riya H", "Kabir D", "Navya I", "Sahil W", "Diya F", "Om Q", "Myra E", "Rudra Y", "Sia U"];
const VENUES: Record<Kind, string[]> = { fest: ["Main ground", "Open air theatre", "Convocation lawn"], concert: ["Amphitheatre", "Main stage"], party: ["Student centre", "Main lawn"], workshop: ["Auditorium", "Lecture hall complex"], sports: ["Sports complex", "Stadium"], other: ["Auditorium", "Library steps"] };
const TYPES: Record<Kind, [string, number][]> = {
  fest: [["Day pass", 60000], ["All nights", 180000], ["Pro night", 120000]], concert: [["General", 70000], ["Fan pit", 130000]], party: [["Entry", 50000], ["Couple", 90000]],
  workshop: [["Entry", 30000], ["Workshop seat", 80000]], sports: [["Stand", 15000]], other: [["Entry", 20000]],
};
const FORMATS: Record<Kind, string[]> = { fest: ["wristband", "qr", "pass"], concert: ["wristband", "qr", "app"], party: ["wristband", "paper", "qr"], workshop: ["email", "qr"], sports: ["paper", "qr"], other: ["paper", "email"] };
const MEET = ["Main gate", "Library steps", "Food court", "Café", "Hostel office"];
const NOTE = "Sample event for local testing. The date, the venue and the prices are made up.";
const DAY = 86_400_000;

// The same numbers every run, so a bug seen once can be seen again.
let state = 20261216;
const rnd = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const rupees = (paise: number) => Math.max(5000, Math.round(paise / 5000) * 5000);
const slugOf = (name: string) => `sample-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
const sellerId = (i: number) => `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`;

/**
 * Conversations for the local test accounts (src/server/dev-fixtures.ts), one for each state the inbox can
 * show. Phone numbers start with 0 after +91, which no Indian number does, so nobody real can be reached.
 */
async function conversations(tx: postgres.TransactionSql): Promise<number> {
  const dev = { asha: "00000000-0000-4000-8000-000000000001", rohan: "00000000-0000-4000-8000-000000000002" };
  const found = await tx<{ id: string }[]>`select id from restix.profiles where id in ${tx(Object.values(dev))}`;
  if (found.length < 2) return 0;
  const listing = async (event: string, seller: string | null, ask: number, quantity: number) => {
    const [row] = seller
      ? await tx<{ id: string; seller: string; ask: number }[]>`
          insert into restix.ticket_listings (event_id, ticket_type_id, seller_id, format, quantity, asking_price_paise, price_negotiable, handover_method, meetup_area, seller_notes, status, expires_at, published_at)
          select e.id, (select t.id from restix.ticket_types t where t.event_id = e.id order by t.sort_order limit 1), ${seller}, 'wristband', ${quantity}, ${ask}, true, 'in_person', 'Main gate', 'Sample ticket for local testing.', 'active', e.starts_at, now()
          from restix.events e where e.slug = ${slugOf(event)} returning id, seller_id as seller, asking_price_paise as ask`
      : await tx<{ id: string; seller: string; ask: number }[]>`
          select l.id, l.seller_id as seller, l.asking_price_paise as ask from restix.ticket_listings l join restix.events e on e.id = l.event_id
          where e.slug = ${slugOf(event)} and l.price_negotiable order by l.asking_price_paise desc limit 1`;
    return row;
  };
  let n = 0;
  const talk = async (l: { id: string; seller: string; ask: number }, buyer: string, o: { says: string; ago: number; qty?: number; status?: string; offers?: [by: "buyer" | "seller", share: number, status: string][]; done?: boolean }) => {
    const yes = o.status === "accepted";
    const agreed = o.offers?.find((x) => x[2] === "accepted");
    const price = (share: number) => Math.round((l.ask * share) / 1000) * 1000;
    const [i] = await tx<{ id: string }[]>`
      insert into restix.inquiries (listing_id, buyer_id, seller_id, message, quantity_requested, status, seller_whatsapp, buyer_whatsapp, agreed_price_paise, responded_at, created_at, updated_at)
      values (${l.id}, ${buyer}, ${l.seller}, ${o.says}, ${o.qty ?? 1}, ${o.status ?? "pending"}, ${yes ? "+910000000001" : null}, ${yes ? "+910000000002" : null}, ${agreed ? price(agreed[1]) : null},
              ${o.status && o.status !== "pending" ? tx`now() - interval '20 minutes'` : null}, now() - ${`${o.ago} minutes`}::interval, now() - ${`${Math.max(1, Math.floor(o.ago / 2))} minutes`}::interval) returning id`;
    for (const [k, [by, share, status]] of (o.offers ?? []).entries()) {
      await tx`insert into restix.offers (inquiry_id, from_user, amount_paise, status, created_at, decided_at)
               values (${i.id}, ${by === "buyer" ? buyer : l.seller}, ${price(share)}, ${status}, now() - ${`${Math.max(1, o.ago - 3 - k * 4)} minutes`}::interval, ${status === "open" ? null : tx`now()`})`;
    }
    if (o.done) for (const [who, party] of [[buyer, "buyer"], [l.seller, "seller"]]) await tx`insert into restix.transaction_confirmations (inquiry_id, user_id, party, outcome) values (${i.id}, ${who}, ${party}, 'completed')`;
    n++;
  };
  // The rules about who may offer what run as the person acting; the database owner only lays out the scene.
  await tx`set local session_replication_role = replica`;
  for (const me of Object.values(dev)) {
    const other = me === dev.asha ? 0 : 6;
    const waves = await listing("Waves", me, 90000, 4), gig = await listing("Battle of the Bands", me, 70000, 2), mood = await listing("Mood Indigo", me, 150000, 2);
    await talk(waves, sellerId(other), { says: "Hey! Need 2 for me and my roommate. Can meet at the gate any evening.", ago: 6, qty: 2, offers: [["buyer", 0.85, "open"]] });
    await talk(waves, sellerId(other + 1), { says: "Hi, is this still up? I can pick it up today itself.", ago: 48 });
    await talk(gig, sellerId(other + 2), { says: "Would you do a bit less? Student budget, you know how it is.", ago: 130, offers: [["buyer", 0.7, "superseded"], ["seller", 0.9, "open"]] });
    await talk(mood, sellerId(other + 3), { says: "Yes please! I'll be in Bombay that whole week.", ago: 300, status: "accepted", offers: [["buyer", 0.9, "accepted"]] });
    await talk((await listing("Oasis", null, 0, 1))!, me, { says: "Hey! Is this still available? I could meet whenever works for you.", ago: 35, offers: [["buyer", 0.8, "superseded"], ["seller", 0.9, "open"]] });
    await talk((await listing("Saarang", null, 0, 1))!, me, { says: "Hi! Is the pro night one still there?", ago: 400, status: "accepted" });
    await talk((await listing("Antaragni", null, 0, 1))!, me, { says: "Hey, I'd love this one if it's still going.", ago: 900 });
    await talk((await listing("Thomso", null, 0, 1))!, me, { says: "Hi! Could you hold it till the weekend?", ago: 2600, status: "declined" });
    await talk((await listing("Spring Fest", null, 0, 1))!, me, { says: "Hey! Is this still available? I could meet tomorrow.", ago: 4000, status: "accepted", done: true });
  }
  await tx`set local session_replication_role = origin`;
  return n;
}

async function main() {
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      const gone = await tx`delete from restix.events where is_fixture and slug in ${tx(EVENTS.map((e) => slugOf(e[1])))}`;
      if (process.argv.includes("--remove")) {
        await tx`delete from auth.users where id in ${tx(SELLERS.map((_, i) => sellerId(i)))}`;
        console.log(`Removed ${gone.count} sample events, their tickets and the sample sellers.`);
        return;
      }
      const colleges = await tx<{ id: string; slug: string }[]>`select id, slug from restix.colleges order by slug`;
      const idOf = new Map(colleges.map((c) => [c.slug, c.id]));
      const missing = [...new Set(EVENTS.map((e) => e[0]))].filter((s) => !idOf.has(s));
      if (missing.length) throw new Error(`Not in this database: ${missing.join(", ")}. Run npm run db:migrate first.`);

      // Sellers from many colleges. Their addresses end in .invalid, which can never receive email.
      const homes = [...new Set(EVENTS.map((e) => e[0]))];
      for (const [i, name] of SELLERS.entries()) {
        const email = `sample.${i + 1}@restix.invalid`;
        await tx`insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values (${sellerId(i)}, ${email}, now(), ${tx.json({ full_name: name })}) on conflict (id) do nothing`;
        await tx`insert into restix.profiles (id, college_id, display_name, email_verified_at, onboarded_at) values (${sellerId(i)}, ${idOf.get(homes[i % homes.length])!}, ${name}, now(), now()) on conflict (id) do nothing`;
        await tx`insert into restix.profile_private (user_id, email) values (${sellerId(i)}, ${email}) on conflict (user_id) do nothing`;
      }

      let tickets = 0;
      for (const [college, name, kind, days, count] of EVENTS) {
        const d = new Date(Date.now() + days * DAY);
        // Evening events at 7 pm campus time, talks and matches at 10 am.
        const starts = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), kind === "workshop" || kind === "sports" ? 4 : 13, 30));
        const ends = new Date(starts.getTime() + 5 * 3_600_000);
        const [event] = await tx<{ id: string }[]>`
          insert into restix.events (college_id, slug, name, category, venue, starts_at, ends_at, status, transfer_policy, is_fixture, description, audience, photo, entry_rule)
          values (${idOf.get(college)!}, ${slugOf(name)}, ${name}, ${kind === "workshop" && count >= 3 ? "fest" : kind}, ${pick(VENUES[kind])}, ${starts}, ${ends}, 'scheduled', 'allowed', true, ${NOTE}, 'all', ${1 + Math.floor(rnd() * 3)},
                  ${pick(["unconfirmed", "any_college_id", "ticket_only"])}) returning id`;
        const types: { id: string; face: number }[] = [];
        for (const [order, [label, face]] of TYPES[kind].entries()) {
          const f = rupees(face * (0.8 + rnd() * 0.6));
          const [t] = await tx<{ id: string }[]>`insert into restix.ticket_types (event_id, name, face_value_paise, sort_order) values (${event.id}, ${label}, ${f}, ${order}) returning id`;
          types.push({ id: t.id, face: f });
        }
        for (let n = 0; n < count; n++) {
          const t = pick(types);
          const format = pick(FORMATS[kind]);
          const ask = rupees(t.face * (0.6 + rnd() * 0.65));
          const quantity = pick([1, 1, 1, 2, 2, 3, 4]);
          const digital = ["qr", "email", "app"].includes(format);
          const bulk = quantity >= 3 && rnd() < 0.5 ? rupees(ask * 0.88) : null;
          await tx`
            insert into restix.ticket_listings (event_id, ticket_type_id, seller_id, format, quantity, asking_price_paise, price_negotiable,
              bulk_min_quantity, bulk_price_paise, handover_method, meetup_area, seller_notes, status, expires_at, published_at, created_at)
            values (${event.id}, ${t.id}, ${sellerId(Math.floor(rnd() * SELLERS.length))}, ${format}, ${quantity}, ${ask}, ${rnd() < 0.6},
              ${bulk && bulk < ask ? 3 : null}, ${bulk && bulk < ask ? bulk : null}, ${digital ? "digital_transfer" : "in_person"}, ${digital ? null : pick(MEET)},
              ${"Sample ticket for local testing."}, 'active', ${starts}, now() - ${`${Math.floor(rnd() * 5000)} minutes`}::interval, now())`;
          tickets++;
        }
      }
      const talks = await conversations(tx);
      console.log(`Added ${EVENTS.length} sample events with ${tickets} sample listings and ${talks} conversations to ${host}. Remove them with: npm run db:samples -- --remove`);
    });
  } finally {
    await sql.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

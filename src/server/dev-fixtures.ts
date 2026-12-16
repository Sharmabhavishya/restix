// Development accounts seeded into the LOCAL database only (scripts/seed.ts).
// Fixed ids so dev sessions survive a reseed.
export const DEV_COLLEGE = { slug: "snu", name: "Shiv Nadar University", shortName: "SNU", domain: "snu.edu.in" };

// Kabir is at another college (BITS Goa, created by migration 20261214090000), to check that
// each college only sees its own events and listings.
export const DEV_USERS = [
  { id: "00000000-0000-4000-8000-000000000001", email: "asha.k@snu.edu.in", name: "Asha K", role: null, college: "snu" },
  { id: "00000000-0000-4000-8000-000000000002", email: "rohan.m@snu.edu.in", name: "Rohan M", role: null, college: "snu" },
  { id: "00000000-0000-4000-8000-000000000003", email: "meera.mod@snu.edu.in", name: "Meera (moderator)", role: "admin", college: "snu" },
  { id: "00000000-0000-4000-8000-000000000004", email: "kabir.s@goa.bits-pilani.ac.in", name: "Kabir S (BITS Goa)", role: null, college: "bits-goa" },
] as const;

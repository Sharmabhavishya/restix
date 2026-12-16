// The last step of a production build on Vercel (vercel.json, "buildCommand"): brings the live database up to
// date, after the new version has built and before it takes over. Each migration is its own transaction. If one
// fails, so does the deployment, and the version that was live stays live. Previews and other builds skip this.
import postgres from "postgres";
import { migrate } from "./migrate";
import { addRealEvents } from "./real-events";

async function main() {
  if (process.env.VERCEL_ENV !== "production") { console.log("release: not a production build, database left alone"); return; }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not available to the build");
  await migrate(url);
  console.log("release: migrations up to date");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try { console.log(`release: events added: ${(await addRealEvents(sql)).join(", ") || "none"}`); } finally { await sql.end(); }
}
// The driver's errors can carry the query; never the address or the password.
main().catch((e: Error) => { console.error("release failed:", e.message); process.exit(1); });

// The last step of a production build on Vercel (vercel.json, "buildCommand"): brings the live database up to
// date, after the new version has built and before it takes over. Each migration is its own transaction. If one
// fails, so does the deployment, and the version that was live stays live. Previews and other builds skip this.
import postgres from "postgres";
import { migrate } from "./migrate";
import nodemailer from "nodemailer";
import { makeListedOwners, makeOwner } from "./owner";
import { addRealEvents } from "./real-events";
import { keepWarm } from "./warm";
import { launchCleanup } from "./launch-cleanup";

/** Signs in to the mail server without sending, so the build log says whether emails can go out. Never fails a release. */
async function checkMail(): Promise<string> {
  const { SMTP_USER: user, SMTP_PASS: pass, SMTP_HOST: host = "smtp.gmail.com", SMTP_PORT = "465" } = process.env;
  if (!user || !pass) return "off (SMTP_USER or SMTP_PASS is missing)";
  const port = Number(SMTP_PORT);
  try {
    await nodemailer.createTransport({ host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass: pass.replace(/\s+/g, "") }, connectionTimeout: 8_000 }).verify();
    return "the mail server accepted the sign-in";
  } catch (e) {
    return `NOT working (${(e as { code?: string }).code ?? "unknown"})`;
  }
}

async function main() {
  if (process.env.VERCEL_ENV !== "production") { console.log("release: not a production build, database left alone"); return; }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not available to the build");
  await migrate(url);
  console.log("release: migrations up to date");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    console.log(`release: events added: ${(await addRealEvents(sql)).join(", ") || "none"}`);
    console.log(`release: platform admin: ${await makeOwner(sql)}`);
    const ownerEmails = ["restix.co@gmail.com", process.env.OWNER_EMAILS].filter(Boolean).join(",");
    console.log(`release: owners: ${await makeListedOwners(sql, ownerEmails)}`);
    console.log(`release: test tickets: ${await launchCleanup(sql, [process.env.TEST_EMAILS, ownerEmails].filter(Boolean).join(","))}`);
    console.log(`release: keep warm: ${await keepWarm(sql, process.env.APP_URL)}`);
  } finally { await sql.end(); }
  console.log(`release: emails: ${await checkMail()}`);
}
// The driver's errors can carry the query; never the address or the password.
main().catch((e: Error) => { console.error("release failed:", e.message); process.exit(1); });

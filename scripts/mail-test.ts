// See or send the real ResTix emails, with made-up people and events.
//   npm run mail:test -- you@example.com            one of each, sent with the settings in .env.local
//   npm run mail:test -- you@example.com yes        only that one (names below)
//   npm run mail:test -- preview some/folder        no sending: writes HTML files to look at
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { drawArt } from "../src/mail/art";
import { deskMail, offerMail, passedMail, requestMail, signInMail, stillMail, wantedMail, welcomeMail, yesMail, listedMail, afterMail, type MailEvent } from "../src/mail/mails";
import { ART_ID, renderMail, type Mail } from "../src/mail/template";

const at = (days: number) => new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000 + days * 86_400_000 + 13.5 * 3_600_000);
const ev = (name: string, category: string, photo: number, college: string, days: number): MailEvent => ({ id: name, name, category, photo, college, startsAt: at(days) });
const waves = ev("Waves", "fest", 1, "BITS Goa", 8), mood = ev("Mood Indigo", "fest", 3, "IIT Bombay", 10), bands = ev("Battle of the Bands", "concert", 1, "SNU", 12), indie = ev("Indie Night: Campus Bands", "concert", 2, "SNU", 1);
const deal = (event: MailEvent, other: string, quantity = 1, type = "Day pass", pricePaise = 90000) => ({ event, other, quantity, type, pricePaise });
const MAILS: Record<string, Mail> = {
  welcome: welcomeMail(new Date()),
  signin: signInMail(new Date()),
  request: requestMail(deal(bands, "Kavya S", 1, "General", 70000), null),
  bargain: requestMail(deal(waves, "Aarav N", 2), 77000),
  yes: yesMail(deal(mood, "Dev P", 1, "Pro night", 135000)),
  offer: offerMail(deal(waves, "Ishita R"), 83500, true),
  passed: passedMail(deal(indie, "Tara B", 1, "General", 24000)),
  wanted: wantedMail(mood, 45000, "00000000-0000-4000-8000-000000000000"),
  still: stillMail(indie),
  listed: listedMail(waves, 85000, "00000000-0000-4000-8000-000000000000"),
  after: afterMail(deal(mood, "Dev P", 1, "Pro night", 135000), false),
  report: deskMail({ subject: "Report: Suspected scam", tag: "new report", title: "someone needs you.", facts: ["Suspected scam", "About a listing"], line: "The details are only in ResTix, so nothing private sits in an inbox.", button: "Review it", href: "/admin/reports" }),
  event: deskMail({ subject: "Event request: Holi Night", tag: "event request", title: "Holi Night", facts: ["Main ground", "Sat, 20 Mar, 7:00 pm"], line: "A student wants this up. Check that it's real, then approve it or say no.", button: "Approve or decline", href: "/admin/events", event: ev("Holi Night", "party", 2, "SNU", 90) }),
  digest: deskMail({ subject: "6 things waiting at ResTix", tag: "good morning", title: "waiting on you.", facts: ["2 reports", "3 event requests", "1 college request"], big: "6", bigNote: "in all", line: "Each has waited more than a day.", button: "Open the dashboard", href: "/admin" }),
};
const DESK = new Set(["report", "event", "digest"]);

async function main() {
  const [to, what] = process.argv.slice(2);
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const build = async (name: string) => { const picture = await drawArt(MAILS[name].art); return { picture, ...renderMail(MAILS[name], { base, off: DESK.has(name) ? undefined : "/account#alerts" }) }; };
  if (to === "preview") {
    const dir = what ?? "mail-preview";
    await mkdir(dir, { recursive: true });
    for (const name of Object.keys(MAILS)) {
      const m = await build(name);
      await writeFile(join(dir, `${name}.html`), m.html.replace(`cid:${ART_ID}`, `data:image/jpeg;base64,${m.picture.toString("base64")}`));
      console.log(name.padEnd(9), `${Math.round(m.picture.length / 1024)} KB`, "|", m.subject);
    }
    return;
  }
  if (!to?.includes("@") || (what && !MAILS[what])) { console.error(`npm run mail:test -- you@example.com [${Object.keys(MAILS).join(" | ")}]`); process.exit(1); }
  const { SMTP_USER: user, SMTP_PASS: pass, SMTP_HOST: host = "smtp.gmail.com", SMTP_PORT = "465" } = process.env;
  if (!user || !pass) { console.error("SMTP_USER and SMTP_PASS are not in .env.local yet."); process.exit(1); }
  const port = Number(SMTP_PORT);
  const post = nodemailer.createTransport({ host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass: pass.replace(/\s+/g, "") }, connectionTimeout: 8_000 });
  for (const name of what ? [what] : Object.keys(MAILS)) {
    const { picture, ...m } = await build(name);
    await post.sendMail({ from: { name: "ResTix", address: user }, to, ...m, attachments: [{ filename: "ticket.jpg", content: picture, cid: ART_ID, contentType: "image/jpeg", contentDisposition: "inline" }] });
    console.log(`Sent "${m.subject}"`);
  }
}
main().catch((e: { code?: string; message: string }) => { console.error(e.code === "EAUTH" ? "Google refused the sign-in. Use the 16-letter app password and check the address." : `Not sent: ${e.message}`); process.exit(1); });

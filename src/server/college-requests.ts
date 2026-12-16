import "server-only";
import { deskMail } from "@/mail/mails";
import { createHash } from "node:crypto";
import { z } from "zod";
import { cleanText } from "@/lib/validation";
import { asSystem, asUser } from "./db";
import { alertAdmin } from "./alerts";
import { allow } from "./rate-limit";

// "Add my college", from people who can't sign in yet. The only write a signed-out visitor can make,
// so it goes through asSystem (there is no user for RLS), with strict shapes and tight limits.

export const collegeRequestInput = z.object({
  name: z.string().transform(cleanText).pipe(z.string().min(3, "Type your college's full name.").max(120)),
  emailDomain: z.string().trim().toLowerCase().optional()
    // People paste a whole address or a link; keep the part after the @.
    .transform((v) => (v ?? "").replace(/^.*@/, "").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") || null)
    .refine((v) => v === null || /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) && v.length <= 100, "That should look like college.edu.in."),
  contactEmail: z.string().trim().toLowerCase().optional().transform((v) => v || null)
    .refine((v) => v === null || z.email().max(200).safeParse(v).success, "That email doesn't look right."),
});

type Result = { ok: true } | { ok: false; error: string };

export async function requestCollege(input: z.output<typeof collegeRequestInput>, ip: string): Promise<Result> {
  // The address itself is never stored, only a salted hash in the short-lived limit key.
  const who = createHash("sha256").update(`${process.env.CRON_SECRET ?? "restix"}:${ip}`).digest("hex").slice(0, 24);
  if (!(await allow("collegeRequest", who)) || !(await allow("collegeRequestAll", "all"))) {
    return { ok: false, error: "That's a few requests already. Try again tomorrow." };
  }
  try {
    const [row] = await asSystem((tx) => tx<{ id: string }[]>`
      insert into restix.college_requests (name, email_domain, contact_email)
      values (${input.name}, ${input.emailDomain}, ${input.contactEmail}) returning id`);
    await alertAdmin("college", row.id, deskMail({
      subject: `College request: ${input.name}`, tag: "college request", title: input.name.length > 40 ? "a new college wants in." : `${input.name} wants in.`,
      facts: [input.name, input.emailDomain ? `Email ending: ${input.emailDomain}` : "No email ending given"],
      line: "Check that the college really gives students addresses on that ending before you add it.", button: "See college requests", href: "/admin/colleges",
    }));
    return { ok: true };
  } catch (err) {
    console.error("college request failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "That didn't send because of a server error. Try again." };
  }
}

export interface CollegeRequest { id: string; name: string; emailDomain: string | null; contactEmail: string | null; status: "open" | "added" | "declined"; createdAt: Date }

/** Admins only (RLS): open ones first. */
export async function collegeRequests(adminId: string): Promise<CollegeRequest[]> {
  return asUser(adminId, (tx) => tx<CollegeRequest[]>`
    select id, name, email_domain, contact_email, status, created_at from restix.college_requests
    order by status = 'open' desc, created_at desc limit 200`);
}

export async function decideCollegeRequest(adminId: string, id: string, status: "added" | "declined"): Promise<Result> {
  const rows = await asUser(adminId, (tx) => tx`
    update restix.college_requests set status = ${status}, decided_by = ${adminId}, decided_at = now()
    where id = ${id} and status = 'open' returning id`);
  return rows.length ? { ok: true } : { ok: false, error: "That one was already handled." };
}

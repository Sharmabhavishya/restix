import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireModerator } from "@/server/auth/viewer";
import { collegeRequests } from "@/server/college-requests";
import { relativeTime } from "@/lib/format";
import { EmptyState, PageTitle, Pill } from "@/components/ui/bits";
import { CollegeDecision } from "./college-decision";

export const metadata: Metadata = { title: "College requests" };

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
/** The text goes inside double quotes in a shell command the admin copies, so nothing in it may act there. */
const shellSafe = (s: string) => s.replace(/[^\p{L}\p{N} .,&()'-]/gu, "");

export default async function CollegesPage() {
  const mod = await requireModerator();
  if (mod.role !== "admin") redirect("/admin?notice=admins-only");
  const all = await collegeRequests(mod.id);
  const open = all.filter((r) => r.status === "open");
  const done = all.filter((r) => r.status !== "open");
  // The same college asked for more than once counts as one, with the number of people.
  const groups = [...open.reduce((m, r) => { const k = r.emailDomain ?? slug(r.name); m.set(k, [...(m.get(k) ?? []), r]); return m; }, new Map<string, typeof open>()).values()].sort((a, b) => b.length - a.length);

  return (
    <>
      <PageTitle title="College requests" sub={open.length ? `${open.length} waiting, from the sign-in and home pages.` : "people ask for their college on the sign-in and home pages. it lands here."} />
      {groups.length === 0 ? (
        <EmptyState title="nobody's waiting">New requests show up here{" "}and in your email, if alerts are set up.</EmptyState>
      ) : (
        <ul className="rise-list grid gap-4 lg:grid-cols-2">
          {groups.map((g) => {
            const r = g[0];
            return (
              <li key={r.id} className="flex flex-col gap-4 rounded-[22px] border border-border bg-surface p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]">{r.name}</h2>
                    <p className="mt-1 text-[15px] text-muted [overflow-wrap:anywhere]">{r.emailDomain ?? "no email ending given"} · {relativeTime(r.createdAt)}</p>
                  </div>
                  {g.length > 1 && <Pill tone="warning">{g.length} asks</Pill>}
                </div>
                {g.some((x) => x.contactEmail) && <p className="text-[14px] text-ink-soft [overflow-wrap:anywhere]">Tell them when it&apos;s in: {g.map((x) => x.contactEmail).filter(Boolean).join(", ")}</p>}
                <details className="group rounded-[14px] bg-raised text-[14px]">
                  <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">How to add it</summary>
                  <ol className="flex list-decimal flex-col gap-2 pr-4 pb-4 pl-9 leading-relaxed">
                    <li>Check on the college&apos;s own site that students really get addresses on {r.emailDomain ?? "that ending"}.</li>
                    <li>Run this with your production DATABASE_URL:
                      <code className="mt-1.5 block rounded-[10px] bg-surface p-3 text-[12.5px] break-all">npm run college:add -- --slug {slug(r.name) || "college"} --name &quot;{shellSafe(r.name)}&quot; --short &quot;SHORT NAME&quot; --domain {r.emailDomain ?? "college.edu.in"}</code>
                    </li>
                    <li>Add {r.emailDomain ?? "the ending"} to ALLOWED_EMAIL_DOMAINS on Vercel and redeploy.</li>
                  </ol>
                </details>
                <CollegeDecision ids={g.map((x) => x.id)} />
              </li>
            );
          })}
        </ul>
      )}
      {done.length > 0 && (
        <section aria-labelledby="done-heading" className="mt-10">
          <h2 id="done-heading" className="mb-3 text-[15px] font-semibold text-muted">Handled</h2>
          <ul className="divide-y divide-rule rounded-[18px] border border-border bg-surface px-5">
            {done.slice(0, 30).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-3 text-[15px]">
                <span className="min-w-0 truncate">{r.name}</span>
                <Pill tone={r.status === "added" ? "positive" : "neutral"}>{r.status === "added" ? "Added" : "Declined"}</Pill>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

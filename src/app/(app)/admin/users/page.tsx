import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { requireModerator } from "@/server/auth/viewer";
import { ACCOUNTS_PER_PAGE, listAccounts, type AccountFilter } from "@/server/admin";
import { formatLongDate } from "@/lib/format";
import { ModForm } from "../mod-form";
import { roleOps, statusOps } from "./ops";
import { SearchExpand } from "@/components/ui/search-expand";
import { Glide } from "@/components/ui/glide";
import { EmptyState, Notice, PageTitle, Panel, Pill } from "@/components/ui/bits";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Students" };

const SHOWS: { key: AccountFilter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "flagged", label: "Needs a look" },
  { key: "team", label: "Team" },
];

const EXPORT_LINK = (
  // A plain link: the file downloads, and the download is logged.
  <a href="/api/admin/export" className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-medium text-on-primary hover:opacity-90">
    <Download className="size-4" aria-hidden /> Export to Excel
  </a>
);

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const sp = await searchParams;
  const mod = await requireModerator();
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const show = SHOWS.find((s) => s.key === sp.show)?.key ?? "all";
  const pageNo = Math.min(10_000, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const { rows, total } = await listAccounts(mod.id, { q, show, page: pageNo });
  const pages = Math.max(1, Math.ceil(total / ACCOUNTS_PER_PAGE));

  const href = (over: { show?: AccountFilter; page?: number }) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    const s = over.show ?? show;
    if (s !== "all") p.set("show", s);
    if (over.page && over.page > 1) p.set("page", String(over.page));
    const qs = p.toString();
    return `/admin/users${qs ? `?${qs}` : ""}`;
  };

  if (rows.length === 0 && pageNo > 1) redirect(href({ page: pages })); // a page past the end shows the last one

  return (
    <>
      <PageTitle
        title="Students"
        sub={`${total.toLocaleString("en-IN")} ${total === 1 ? "account" : "accounts"}${q ? ` matching “${q}”` : ""} ${mod.platform ? "from every college" : `from ${mod.collegeShortName}`}, newest first. Tap a name to see everything they did.`}
        actions={mod.role === "admin" ? EXPORT_LINK : undefined}
      />
      {sp.deleted === "1" && <Notice tone="success" className="mb-5">The account is gone. The reason is in the audit log.</Notice>}
      <Glide pill="border-b-2 border-accent" role="tablist" aria-label="Filter accounts" className="mb-4 flex gap-1 border-b border-border">
        {SHOWS.map((s) => (
          <Link
            key={s.key}
            role="tab"
            aria-selected={show === s.key}
            href={href({ show: s.key, page: 1 })}
            className={`tap -mb-px border-b-2 px-3 py-2.5 text-sm transition-colors ${show === s.key ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {s.label}
          </Link>
        ))}
      </Glide>
      <SearchExpand action="/admin/users" q={q} label="Search accounts" placeholder="Name or email" className="mb-5">{show !== "all" && <input type="hidden" name="show" value={show} />}</SearchExpand>

      {rows.length === 0 ? (
        <EmptyState title={q || show !== "all" ? "no matches" : "no accounts yet"} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((u) => {
            const ops = statusOps(u, mod);
            const roles = roleOps(u, mod);
            return (
              <li key={u.id}>
                <Panel className="grid items-center gap-x-6 gap-y-3 rounded-[18px]! p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span aria-hidden className={`grid size-12 flex-none place-items-center rounded-full text-[18px] font-bold ${u.status === "active" ? "bg-accent-track text-accent-ink" : "bg-negative-soft text-negative-ink"}`}>{u.displayName.slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/users/${u.id}`} className="tap text-[16px] font-semibold underline-offset-4 hover:underline">{u.displayName}</Link>
                        {u.status !== "active" && <Pill tone="negative">{u.status}</Pill>}
                        {u.role && <Pill tone="accent">{u.platform ? "runs ResTix" : u.role}</Pill>}
                        {u.reportsAgainst > 0 && <Pill tone="warning">{u.reportsAgainst} {u.reportsAgainst === 1 ? "report" : "reports"}</Pill>}
                      </div>
                      <p className="text-[13px] break-all text-muted">{u.email}{mod.role === "admin" && <span className="num"> · {u.whatsappNumber ?? "no WhatsApp"}</span>}</p>
                      <p className="text-[13px] text-muted">{u.college} · joined {formatLongDate(u.createdAt)}</p>
                    </div>
                  </div>
                  <dl className="flex gap-5 text-center max-md:pl-[3.9rem]">
                    {([["live", u.liveListings], ["listed", u.listings], ["asked", u.requests]] as const).map(([label, n]) => (
                      <div key={label} className="flex flex-col-reverse"><dt className="text-[12px] text-muted">{label}</dt><dd className={`num text-[18px] leading-tight font-bold ${n ? "" : "text-muted"}`}>{n}</dd></div>
                    ))}
                  </dl>
                  {u.id === mod.id ? (
                    <p className="text-sm text-muted max-md:pl-[3.9rem]">That&apos;s you</p>
                  ) : (
                    <details className="group max-md:pl-[3.9rem] md:open:col-span-3 md:open:border-t md:open:border-rule md:open:pt-3">
                      <summary className="tap cursor-pointer list-none text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                        Actions
                      </summary>
                      <div className="mt-3 grid gap-6 md:grid-cols-2">
                        {ops.length > 0 && <ModForm hidden={{ userId: u.id }} compact ops={ops} placeholder="Shown to the person" />}
                        {roles.length > 0 && <ModForm hidden={{ userId: u.id }} compact ops={roles} reasonLabel="Reason for the role change" />}
                        {!ops.length && !roles.length && <p className="text-[13px] text-muted">{u.platform ? "This person runs ResTix." : "Only the person who runs ResTix can change a team member."}</p>}
                      </div>
                    </details>
                  )}
                </Panel>
              </li>
            );
          })}
        </ul>
      )}

      <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">Page {pageNo} of {pages}</p>
        <div className="flex gap-2">
          {pageNo > 1 && <Link href={href({ page: pageNo - 1 })} className={buttonClass("secondary")}>Previous</Link>}
          {pageNo < pages && <Link href={href({ page: pageNo + 1 })} className={buttonClass("secondary")}>Next</Link>}
        </div>
      </nav>
      {mod.role === "admin" && (
        <p className="mt-6 flex flex-wrap items-center gap-3 text-[13px] text-muted">
          The spreadsheet has everyone, not just this page: name, email, WhatsApp, status, role, join date, listings, requests and reports. {EXPORT_LINK}
        </p>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireAdmin } from "@/server/auth/viewer";
import { listAllDeals } from "@/server/owner";
import { relativeTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { EmptyState, PageTitle, Panel, Pill } from "@/components/ui/bits";
import { Input } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "All conversations" };

const STATUSES = ["all", "disputed", "pending", "accepted", "declined", "closed", "withdrawn"] as const;

export default async function AllDealsPage({ searchParams }: PageProps<"/admin/deals">) {
  const sp = await searchParams;
  const me = await requireAdmin();
  if (!me.platform) redirect("/admin?notice=admins-only");

  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as (typeof STATUSES)[number]) ? sp.status : "all";
  const rows = await listAllDeals(me.id, { q, status: status === "all" ? undefined : status });

  return (
    <>
      <PageTitle
        title="All conversations"
        sub="Every request, offer, and handover across every college. Open a row for the full transcript."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => {
            const active = status === s;
            const qs = new URLSearchParams({ ...(s !== "all" ? { status: s } : {}), ...(q ? { q } : {}) }).toString();
            const href = `/admin/deals${qs ? `?${qs}` : ""}`;
            return (
              <Link
                key={s}
                href={href}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium capitalize transition-colors ${
                  active ? "bg-primary text-on-primary" : "border border-border bg-surface text-muted hover:text-ink"
                }`}
              >
                {s}
              </Link>
            );
          })}
        </div>
        <form method="get" className="flex w-full gap-2 sm:w-auto sm:min-w-[20rem]">
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          <Input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Event, student, email, phone…"
            aria-label="Search conversations"
          />
          <button type="submit" className={buttonClass("dark")}>Search</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No matching conversations">
          {q || status !== "all" ? "Try clearing the search or status filter." : "Conversations appear here as soon as students start requesting tickets."}
        </EmptyState>
      ) : (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-rule">
            {rows.map((r) => (
              <li key={r.id} className="px-5 py-4 hover:bg-raised/60">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone={r.status === "accepted" ? "accent" : r.status === "pending" ? "warning" : "neutral"}>{r.status}</Pill>
                      <span className="text-[15px] font-semibold">{r.event}</span>
                      <span className="text-[13px] text-muted">
                        · {r.quantity} × {r.type} · <span className="num font-medium text-ink">{formatPaise(r.agreedPaise ?? r.askingPaise)}</span>
                        {r.agreedPaise ? " agreed" : ""}
                        {r.offerCount > 0 ? ` · ${r.offerCount} ${r.offerCount === 1 ? "offer" : "offers"}` : ""}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted">
                      <span>
                        Buyer:{" "}
                        <Link href={`/admin/users/${r.buyerId}`} className="font-medium text-ink underline-offset-4 hover:underline">
                          {r.buyerName}
                        </Link>{" "}
                        ({r.buyerCollege})
                      </span>
                      <span>
                        Seller:{" "}
                        <Link href={`/admin/users/${r.sellerId}`} className="font-medium text-ink underline-offset-4 hover:underline">
                          {r.sellerName}
                        </Link>{" "}
                        ({r.sellerCollege})
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-none items-center gap-3">
                    <span className="text-[12.5px] text-muted">{relativeTime(r.createdAt)}</span>
                    {/* prefetch={false} so hovering doesn't trigger dealProof() and write a read_deal audit log entry. */}
                    <Link
                      href={`/admin/deals/${r.id}`}
                      prefetch={false}
                      className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] border border-control bg-surface px-3 text-[13px] font-medium text-ink hover:bg-raised"
                    >
                      Transcript <ChevronRight className="size-3.5 text-muted" aria-hidden />
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {rows.length >= 100 && (
            <p className="border-t border-rule px-5 py-3 text-[12.5px] text-muted">
              Showing the latest 100 matching conversations. Narrow your search to see older ones.
            </p>
          )}
        </Panel>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { requireModerator } from "@/server/auth/viewer";
import { pendingListings } from "@/server/moderation";
import { FORMAT_LABEL, POLICY_LABEL, type TicketFormat, type TransferPolicy } from "@/lib/listing-rules";
import { formatPaise } from "@/lib/money";
import { relativeTime } from "@/lib/format";
import { ModForm } from "../mod-form";
import { QueueBar } from "../queue-bar";
import { EmptyState, PageTitle, Panel } from "@/components/ui/bits";

export const metadata: Metadata = { title: "Listing checks" };

export default async function ReviewsPage() {
  const mod = await requireModerator();
  const rows = await pendingListings(mod.id);
  return (
    <>
      <PageTitle
        title="Listing checks"
        sub="Listings for events whose resale rules aren't confirmed. Approve only if you know resale is allowed; better still, confirm the event's policy so future listings go live on their own."
      />
      <QueueBar modId={mod.id} at="reviews" />
      {rows.length === 0 ? (
        <EmptyState title="nothing waiting">Listings for events with an unconfirmed policy show up here.</EmptyState>
      ) : (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-rule">
            {rows.map((l) => (
              <li key={l.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold">
                      <Link href={`/listings/${l.id}`} className="hover:underline">{l.eventName}</Link>
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {l.ticketTypeName} · {FORMAT_LABEL[l.format as TicketFormat]} · ×{l.quantity} · <span className="num text-ink">{formatPaise(l.askingPricePaise)}</span>
                      {l.originalPricePaise !== null ? ` (paid ${formatPaise(l.originalPricePaise)})` : ""} · by {l.sellerName} · {relativeTime(l.createdAt)}
                    </p>
                    <p className="mt-1.5 text-[13px] text-muted">
                      Event policy: <span className="font-medium text-ink">{POLICY_LABEL[l.transferPolicy as TransferPolicy]}</span>.{" "}
                      <Link href={`/admin/events/${l.eventId}`} className="underline underline-offset-4 hover:text-ink">Set policy</Link>
                    </p>
                    {l.sellerNotes && <p className="mt-2 text-sm whitespace-pre-line text-muted">{l.sellerNotes}</p>}
                  </div>
                </div>
                <details className="mt-3">
                  <summary className="inline-flex cursor-pointer list-none items-center rounded-[var(--radius-control)] border border-control bg-surface px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-raised">
                    Decide
                  </summary>
                  <div className="mt-3 max-w-md">
                    <ModForm
                      hidden={{ listingId: l.id, version: String(l.version) }}
                      compact
                      placeholder="e.g. Organisers confirmed transfers are fine"
                      quick={["Organisers allow resale", "Organisers don't allow resale", "Couldn't confirm the rule"]}
                      ops={[
                        { op: "listing:approve", label: "Approve", tone: "dark" },
                        { op: "listing:reject", label: "Reject", tone: "danger" },
                      ]}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

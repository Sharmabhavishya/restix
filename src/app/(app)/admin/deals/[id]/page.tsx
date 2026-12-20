import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/server/auth/viewer";
import { dealProof, type DealProof, type DealSide } from "@/server/owner";
import { TIME_ZONE } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { KeyValue, PageTitle, Panel, PanelHeader, Pill } from "@/components/ui/bits";
import { PrintButton } from "./print-button";
import { StopDealForm } from "./stop-deal-form";

export const metadata: Metadata = { title: "Conversation" };

// Year and seconds too: this page is for settling what happened when.
const EXACT = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });

const RESULT: Record<string, string> = { completed: "said the handover happened", not_completed: "said it didn't happen", disputed: "said something went wrong" };

function what(s: DealProof["steps"][number]): string {
  if (s.kind === "message") return "asked";
  if (s.kind === "reply") return "answered";
  if (s.kind === "offer") return `offered ${formatPaise(s.amountPaise!)} each (${s.state})`;
  return RESULT[s.state ?? ""] ?? s.state ?? "";
}

/** One deal, word for word, for the person who runs ResTix: who said what, and when. */
export default async function DealPage({ params }: PageProps<"/admin/deals/[id]">) {
  const { id } = await params;
  const me = await requireAdmin();
  if (!me.platform) redirect("/admin?notice=admins-only");
  const d = /^[0-9a-f-]{36}$/i.test(id) ? await dealProof(me.id, id) : null;
  if (!d) notFound();
  const who = { buyer: d.buyer, seller: d.seller };

  return (
    <>
      <PageTitle title={d.event} sub={`${d.quantity} × ${d.type} · asked at ${formatPaise(d.askingPaise)} each${d.agreedPaise ? ` · agreed at ${formatPaise(d.agreedPaise)}` : ""}`} actions={<PrintButton />} />
      <div className="mb-5 flex flex-wrap items-center gap-2"><Pill tone={d.status === "accepted" ? "accent" : "neutral"}>{d.status}</Pill><span className="text-[13px] text-muted">Deal <span className="num">{d.id}</span></span></div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold">What happened</h2>
          <ol className="mt-5 flex flex-col gap-5">
            {d.steps.map((s, i) => (
              <li key={i} className={`flex max-w-[34rem] flex-col ${s.by === "seller" ? "ml-auto items-end text-right" : ""}`}>
                <p className="text-[14px]"><span className="font-semibold">{who[s.by].name}</span> <span className="text-muted">{what(s)}</span></p>
                {s.text && <p className={`mt-1.5 rounded-[18px] px-4 py-3 text-left text-[15px] whitespace-pre-line [overflow-wrap:anywhere] print:border print:border-border ${s.by === "seller" ? "bg-accent-soft" : "bg-raised"}`}>{s.text}</p>}
                <time dateTime={s.at.toISOString()} className="num mt-1 text-[12.5px] text-muted">{EXACT.format(s.at)}</time>
              </li>
            ))}
          </ol>
          <p className="mt-7 border-t border-rule pt-4 text-[13px] text-muted">Times are in India time. What they wrote to each other on WhatsApp isn&apos;t on ResTix. Opening this page is in the audit log.</p>
        </Panel>
        <div className="flex flex-col gap-5">
          <Person title="Buyer" p={d.buyer} />
          <Person title="Seller" p={d.seller} />
          {(d.status === "pending" || d.status === "accepted") && (
            <Panel className="p-5">
              <h2 className="mb-3 text-[16px] font-semibold">Owner action</h2>
              <StopDealForm inquiryId={d.id} />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function Person({ title, p }: { title: string; p: DealSide }) {
  return (
    <Panel>
      <PanelHeader title={<Link href={`/admin/users/${p.id}`} className="underline-offset-4 hover:underline">{p.name}</Link>} sub={title} />
      <div className="px-5 pb-3">
        <KeyValue items={[
          { label: "College", value: p.college },
          { label: "Email", value: <span className="break-all">{p.email ?? "none"}</span> },
          { label: "WhatsApp", value: <span className="num">{p.whatsapp ?? "none"}</span> },
          { label: "Number given in this deal", value: <span className="num">{p.sharedNumber ?? "none"}</span> },
        ]} />
      </div>
    </Panel>
  );
}

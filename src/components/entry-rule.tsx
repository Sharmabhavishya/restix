import { DoorOpen, IdCard, ShieldQuestion, Ticket } from "lucide-react";
import { ENTRY_RULES, type EntryRule } from "@/lib/entry-rules";

const ICON = { unconfirmed: ShieldQuestion, host_only: IdCard, any_college_id: DoorOpen, ticket_only: Ticket } as const;

/** Who gets in at the gate, as a moderator confirmed it. `outsider`: the viewer is from another college. */
export function EntryRuleCard({ rule, note, host, outsider, className = "" }: { rule: EntryRule; note: string | null; host: string | null; outsider: boolean; className?: string }) {
  const Icon = ICON[rule];
  const stop = rule === "host_only" && outsider;
  return (
    <div className={`flex items-start gap-3.5 rounded-[16px] border p-4 ${stop ? "border-negative bg-negative-soft text-negative-ink" : "border-border bg-surface"} ${className}`}>
      <span aria-hidden className={`grid size-11 flex-none place-items-center rounded-[12px] ${stop ? "bg-surface" : rule === "unconfirmed" ? "bg-notice-soft text-notice-ink" : "bg-positive-soft text-positive-ink"}`}><Icon className="size-5" /></span>
      <div className="min-w-0 text-[15px] leading-snug">
        <p className="font-semibold">{stop ? `Only ${host ?? "host college"} students get in` : ENTRY_RULES[rule].short}</p>
        <p className={`mt-0.5 text-[14px] ${stop ? "" : "text-muted"}`}>{stop ? "You're from another college, so this ticket won't get you through the gate." : ENTRY_RULES[rule].detail}</p>
        {note && <p className="mt-1.5 text-[14px]">{note}</p>}
      </div>
    </div>
  );
}

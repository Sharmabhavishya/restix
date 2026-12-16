"use client";

import { useRef } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { moderate } from "./actions";
import { Field, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { HoldButton } from "@/components/ui/hold-button";

export interface ModOp {
  op: string;
  label: string;
  tone?: "primary" | "secondary" | "danger" | "dark";
}

/**
 * One moderation decision: a required reason plus the buttons for each option. Every
 * submission is recorded in the audit log with that reason.
 */
export function ModForm({
  ops,
  hidden,
  reasonLabel = "Reason",
  placeholder,
  compact,
  quick = [],
}: {
  ops: ModOp[];
  hidden: Record<string, string | null | undefined>;
  reasonLabel?: string;
  placeholder?: string;
  compact?: boolean;
  /** One-tap reasons; they fill the box, which can still be edited. */
  quick?: string[];
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const { state, form } = useFormAction(moderate);
  const id = `reason-${Object.values(hidden).filter(Boolean).join("-").slice(0, 60)}-${ops[0]?.op}`;
  return (
    <form {...form} className="flex flex-col gap-3">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.message}</Notice>}
      {quick.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common reasons">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => { if (box.current) { box.current.value = q; box.current.focus(); } }} className="inline-flex min-h-10 items-center rounded-full border border-border bg-raised px-3 text-left text-[13px] font-medium hover:border-control-hover active:scale-[0.97] sm:min-h-8">{q}</button>
          ))}
        </div>
      )}
      <Field label={reasonLabel} htmlFor={id} error={state.fieldErrors?.reason}>
        <Textarea ref={box} id={id} name="reason" rows={compact ? 2 : 3} maxLength={1000} placeholder={placeholder} defaultValue={state.ok ? "" : state.values?.reason ?? ""} {...describedBy(id, state.fieldErrors?.reason)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {ops.map((o) => o.tone === "danger" ? <HoldButton key={o.op} name="op" value={o.op}>{o.label}</HoldButton> : (
          <SubmitButton key={o.op} name="op" value={o.op} variant={o.tone ?? "secondary"} pendingLabel="Saving…">
            {o.label}
          </SubmitButton>
        ))}
      </div>
    </form>
  );
}

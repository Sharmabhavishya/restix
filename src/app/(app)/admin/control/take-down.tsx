"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { HoldButton } from "@/components/ui/hold-button";
import { buttonClass } from "@/components/ui/button";
import { takeDownEverythingAction } from "../owner-actions";

/** Owner only: every ticket on the site comes down at once (they can be restored one by one). */
export function TakeDownEverything() {
  const { state, form } = useFormAction(takeDownEverythingAction);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  return (
    <section aria-labelledby="everything-heading" className="rounded-[var(--radius-card)] border border-negative-line bg-surface p-5">
      <h2 id="everything-heading" className="text-[17px] font-semibold text-negative">Take down every ticket</h2>
      <p className="mt-1 text-sm text-muted">For a clean start: every ticket on ResTix comes down and every open request closes. Nothing is deleted; each ticket can be restored from its seller&apos;s page.</p>
      {state.ok && <Notice tone="success" className="mt-4">{state.message}</Notice>}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${buttonClass("danger")} mt-4`}>Take down every ticket…</button>
      ) : (
        <form {...form} className="mt-5 flex flex-col gap-4">
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <Field label='Type "take down every ticket" to confirm' htmlFor="confirm-everything">
            <Input id="confirm-everything" name="confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <Field label="Reason" htmlFor="everything-reason" hint="Sellers see it on their tickets. Goes in the audit log." error={state.fieldErrors?.reason}>
            <Textarea id="everything-reason" name="reason" rows={2} maxLength={1000} defaultValue={state.values?.reason ?? ""} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <HoldButton disabled={typed.trim().toLowerCase() !== "take down every ticket"} pendingLabel="Taking down…">Hold to take everything down</HoldButton>
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}

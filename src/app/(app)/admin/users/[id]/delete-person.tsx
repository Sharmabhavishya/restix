"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { deleteStudentAction } from "../../owner-actions";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { HoldButton } from "@/components/ui/hold-button";
import { buttonClass } from "@/components/ui/button";

/** Platform admin only: delete someone's account after typing their name. */
export function DeletePerson({ userId, name }: { userId: string; name: string }) {
  const { state, form } = useFormAction(deleteStudentAction);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  return (
    <section aria-labelledby="danger-heading" className="rounded-[var(--radius-card)] border border-negative-line p-5">
      <h2 id="danger-heading" className="text-[17px] font-semibold text-negative">Erase this account for good</h2>
      <p className="mt-1 text-sm text-muted">Removes the person and all their data: listings, requests, offers, messages. The audit log keeps the reason. You lose the records you may need later, so closing or suspending is usually enough. They can join again with the same email. This can&apos;t be undone.</p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${buttonClass("danger")} mt-4`}>Erase for good…</button>
      ) : (
        <form {...form} className="mt-5 flex flex-col gap-4">
          <input type="hidden" name="userId" value={userId} />
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <Field label={`Type "${name}" to confirm`} htmlFor="confirmName">
            <Input id="confirmName" name="confirmName" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <Field label="Reason" htmlFor="delete-reason" hint="Goes in the audit log." error={state.fieldErrors?.reason}>
            <Textarea id="delete-reason" name="reason" rows={2} maxLength={1000} defaultValue={state.values?.reason ?? ""} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <HoldButton disabled={typed.trim().toLowerCase() !== name.trim().toLowerCase()} pendingLabel="Deleting…">Hold to delete permanently</HoldButton>
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}

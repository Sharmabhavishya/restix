"use client";

import { useFormAction } from "@/lib/use-form-action";
import { appeal, deleteMyAccount } from "./actions";
import { Field, Input, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { HoldButton } from "@/components/ui/hold-button";

export function AppealForm() {
  const { state, form } = useFormAction(appeal);
  if (state.ok) return <Notice tone="success">{state.message}</Notice>;
  return (
    <form {...form} className="flex flex-col gap-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="What should a moderator know?" htmlFor="appeal-message" error={state.fieldErrors?.message} hint="Be specific. A different moderator reviews appeals where possible.">
        <Textarea id="appeal-message" name="message" rows={4} maxLength={2000} defaultValue={state.values?.message ?? ""} {...describedBy("appeal-message", state.fieldErrors?.message, true)} />
      </Field>
      <div>
        <SubmitButton variant="dark" pendingLabel="Sending…">Send appeal</SubmitButton>
      </div>
    </form>
  );
}

export function DeleteForm() {
  const { state, form } = useFormAction(deleteMyAccount);
  return (
    <form {...form} className="flex flex-col gap-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label='Type "delete my account" to confirm' htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" autoComplete="off" {...describedBy("confirm", state.fieldErrors?.confirm)} />
      </Field>
      <div>
        <HoldButton pendingLabel="Deleting…">Delete my account</HoldButton>
        <p className="mt-2 text-[13px] text-muted">Press and hold. To open it again later, write to us.</p>
      </div>
    </form>
  );
}

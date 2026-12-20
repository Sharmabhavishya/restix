"use client";

import { useFormAction } from "@/lib/use-form-action";
import { ownerDecision } from "../../owner-actions";
import { Input, Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { HoldButton } from "@/components/ui/hold-button";

export function StopDealForm({ inquiryId }: { inquiryId: string }) {
  const { state, form } = useFormAction(ownerDecision);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="target" value={inquiryId} />
      <input type="hidden" name="op" value="close-deal" />
      <Field htmlFor="stop-deal-reason" label="Reason (logged in audit trail)" error={state.fieldErrors?.reason}>
        <Input name="reason" id="stop-deal-reason" placeholder="Why are you stopping this deal?" defaultValue={state.values?.reason ?? ""} required />
      </Field>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.message ?? "Deal stopped."}</Notice>}
      <HoldButton variant="danger" pendingLabel="Stopping…">Hold to stop this deal</HoldButton>
    </form>
  );
}

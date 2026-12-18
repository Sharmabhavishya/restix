"use client";

import { useFormAction } from "@/lib/use-form-action";
import { Checkbox, Field, Input, Select, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { HoldButton } from "@/components/ui/hold-button";
import { PhoneInput } from "@/components/ui/phone-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { editListingAction, editStudentAction, ownerDecision } from "../../owner-actions";

type State = ReturnType<typeof useFormAction>["state"];

function Reason({ id, state, hint }: { id: string; state: State; hint: string }) {
  const error = state.fieldErrors?.reason;
  return (
    <Field label="Reason" htmlFor={id} error={error} hint={hint}>
      <Textarea id={id} name="reason" rows={2} maxLength={1000} defaultValue={state.ok ? "" : state.values?.reason ?? ""} {...describedBy(id, error, true)} />
    </Field>
  );
}
const Result = ({ state }: { state: State }) => <>{state.error && <Notice tone="error">{state.error}</Notice>}{state.ok && <Notice tone="success">{state.message}</Notice>}</>;

/** Change the price or number on someone's ticket. */
export function EditListing({ listingId, price, quantity }: { listingId: string; price: string; quantity: number }) {
  const { state, form } = useFormAction(editListingAction);
  const fe = state.fieldErrors ?? {};
  return (
    <form {...form} className="flex flex-col gap-4">
      <input type="hidden" name="listingId" value={listingId} />
      <Result state={state} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price each (₹)" htmlFor={`p-${listingId}`} error={fe.price}><Input id={`p-${listingId}`} name="price" inputMode="decimal" defaultValue={state.values?.price ?? price} {...describedBy(`p-${listingId}`, fe.price)} /></Field>
        <Field label="Tickets" htmlFor={`q-${listingId}`} error={fe.quantity}><Input id={`q-${listingId}`} name="quantity" inputMode="numeric" defaultValue={state.values?.quantity ?? String(quantity)} {...describedBy(`q-${listingId}`, fe.quantity)} /></Field>
      </div>
      <Checkbox id={`n-${listingId}`} name="clearNotes" label="Also remove the seller's note" />
      <Reason id={`r-${listingId}`} state={state} hint="The seller sees this on their ticket." />
      <div><SubmitButton variant="secondary" pendingLabel="Saving…">Change the ticket</SubmitButton></div>
    </form>
  );
}

/** Delete a listing for good, or stop a deal: a reason, then hold. */
export function OwnerDecision({ target, op, label }: { target: string; op: "delete-listing" | "close-deal" | "reopen"; label: string }) {
  const { state, form } = useFormAction(ownerDecision);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="op" value={op} />
      <Result state={state} />
      <Reason id={`${op}-${target}`} state={state} hint="Goes in the audit log." />
      <div><HoldButton pendingLabel="Working…">{label}</HoldButton></div>
    </form>
  );
}

/** Move someone to another college, or take their number off. */
export function EditStudent({ userId, collegeId, name, number, colleges }: { userId: string; collegeId: string; name: string; number: string | null; colleges: { id: string; shortName: string }[] }) {
  const { state, form } = useFormAction(editStudentAction);
  return (
    <form {...form} className="flex flex-col gap-4">
      <input type="hidden" name="userId" value={userId} />
      <Result state={state} />
      <Field label="College" htmlFor="move-college"><Select id="move-college" name="collegeId" defaultValue={state.values?.collegeId ?? collegeId}>{colleges.map((c) => <option key={c.id} value={c.id}>{c.shortName}</option>)}</Select></Field>
      <Field label="Name" htmlFor="edit-name"><Input id="edit-name" name="name" required minLength={2} maxLength={40} defaultValue={state.values?.name ?? name} /></Field>
      <Field label="WhatsApp number" htmlFor="edit-number" hint="Leave it empty to remove the number.">
        <PhoneInput id="edit-number" name="number" defaultValue={state.values?.number ?? number ?? ""} />
      </Field>
      <Reason id="edit-student-reason" state={state} hint="Goes in the audit log." />
      <div><SubmitButton variant="secondary" pendingLabel="Saving…">Save changes</SubmitButton></div>
    </form>
  );
}

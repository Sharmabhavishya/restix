"use client";

import { useState } from "react";
import type { ActionState } from "@/lib/action-state";
import Link from "@/components/ui/link";
import { useFormAction } from "@/lib/use-form-action";
import { saveProfile } from "./actions";
import { Checkbox, Field, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { PhoneInput } from "@/components/ui/phone-input";
import { SubmitButton } from "@/components/ui/submit-button";

export function ProfileForm({
  displayName,
  whatsapp,
  onboarding,
  next,
  numberOnly,
}: {
  displayName: string;
  whatsapp: string | null;
  onboarding?: boolean;
  next?: string;
  /** On the account page the name already sits on the pass above. */
  numberOnly?: boolean;
}) {
  const { state, form } = useFormAction(saveProfile, { enter: "submit" });
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  // The "tick this" error goes away as soon as the box is ticked, not on the next submit.
  const [tickedAfter, setTickedAfter] = useState<ActionState | null>(null);
  const rulesError = fe.rules && tickedAfter !== state ? fe.rules : undefined;
  return (
    <form {...form} className="flex flex-col gap-5" noValidate>
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && state.message && <Notice tone="success">{state.message}</Notice>}

      {!numberOnly && !onboarding && <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Name</p>
        <p className="text-[17px] font-semibold">{displayName}</p>
        <p className="text-[13px] text-muted">From your college Google account, so everyone knows who they&apos;re dealing with. Shown on your listings and messages; your email never is.</p>
      </div>}

      <Field
        label="WhatsApp number"
        htmlFor="whatsapp"
        optional
        error={fe.whatsapp}
        hint={numberOnly ? undefined : onboarding ? "Hidden until you say yes to someone. You can add it later." : "Private. Only shared with a buyer if you choose to when you accept their request."}
      >
        <PhoneInput id="whatsapp" name="whatsapp" defaultValue={v?.whatsapp ?? (whatsapp?.startsWith("+91") ? whatsapp.slice(3) : whatsapp) ?? ""} {...describedBy("whatsapp", fe.whatsapp, !numberOnly)} />
      </Field>

      {onboarding && (
        <div className="flex flex-col gap-2">
          <Checkbox
            id="rules"
            name="rules"
            aria-invalid={rulesError ? true : undefined}
            aria-describedby={rulesError ? "rules-error" : undefined}
            defaultChecked={v?.rules === "on"}
            onChange={(e) => setTickedAfter(e.target.checked ? state : null)}
            label="I'll only list tickets I own and am allowed to resell"
            hint="ResTix doesn't handle payments or guarantee tickets. Check the ticket before paying."
          />
          {rulesError && <p id="rules-error" className="text-[13px] font-medium text-negative" role="alert">{rulesError}</p>}
          <p className="text-[13px] text-muted">
            People see your name, {displayName}, never your email. Read the <Link href="/safety" className="underline">safety guide</Link> and <Link href="/terms" className="underline">terms</Link>.
          </p>
        </div>
      )}

      <div>
        <SubmitButton size={onboarding ? "lg" : "md"} className={onboarding ? "w-full" : ""} pendingLabel={onboarding ? "Setting up…" : "Saving…"}>{onboarding ? "Let's go" : numberOnly ? "Save number" : "Save changes"}</SubmitButton>
      </div>
    </form>
  );
}

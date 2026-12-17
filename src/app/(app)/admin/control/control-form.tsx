"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import type { SiteSettings } from "@/server/site-settings";
import { Field, Input, describedBy } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { Switch } from "@/components/ui/switch";
import { saveControls } from "../owner-actions";

const SWITCHES = [
  ["selling", "sellingOn", "Selling", "New tickets can go up.", "Nobody can put up a ticket. The ones already up stay."],
  ["requests", "requestsOn", "Requests", "Buyers can ask for tickets.", "Nobody can send a new request. Open deals carry on."],
  ["joining", "joiningOn", "Joining", "New people can sign up.", "Only people with an account can sign in."],
  ["emails", "emailsOn", "Emails to students", "Welcome, sign-in and alert emails go out.", "Students get no emails. Yours still arrive."],
] as const;

/** The site's switches and the message on every page. Nothing changes until Save, so a slip costs nothing. */
export function ControlForm({ now }: { now: SiteSettings }) {
  const { state, form } = useFormAction(saveControls);
  const [on, setOn] = useState({ sellingOn: now.sellingOn, requestsOn: now.requestsOn, joiningOn: now.joiningOn, emailsOn: now.emailsOn });
  const [notice, setNotice] = useState(now.notice ?? "");
  const off = SWITCHES.filter(([, key]) => !on[key]).length;
  return (
    <form {...form} className="flex flex-col gap-5">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.message}</Notice>}
      <Panel className="rounded-[24px]! px-5 sm:px-6">
        <ul className="divide-y divide-rule">
          {SWITCHES.map(([name, key, title, yes, no]) => (
            <li key={key} className="flex min-h-20 items-center justify-between gap-5 py-4">
              <span className="min-w-0">
                <span id={`sw-${name}`} className="block text-[17px] font-semibold">{title}</span>
                <span className={`block text-[14px] ${on[key] ? "text-muted" : "font-medium text-notice-ink"}`}>{on[key] ? yes : no}</span>
              </span>
              {on[key] && <input type="hidden" name={name} value="on" />}
              <Switch on={on[key]} onChange={(v) => setOn((o) => ({ ...o, [key]: v }))} labelledBy={`sw-${name}`} />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="rounded-[24px]! p-5 sm:p-6">
        <Field label="Message on every page" htmlFor="notice" optional error={state.fieldErrors?.notice} hint={`Everyone sees it at the top, signed in or not. Empty it to take it down. ${notice.length}/200`}>
          <Input id="notice" name="notice" maxLength={200} autoComplete="off" value={notice} onChange={(e) => setNotice(e.target.value)} placeholder="Saarang passes: check the name on the ticket" {...describedBy("notice", state.fieldErrors?.notice, true)} />
        </Field>
      </Panel>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" pendingLabel="Saving…">Save for everyone</SubmitButton>
        {off > 0 && <p className="text-[14px] text-muted">{off} {off === 1 ? "thing" : "things"} off</p>}
      </div>
    </form>
  );
}

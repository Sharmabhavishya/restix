"use client";

import { useFormAction } from "@/lib/use-form-action";
import { testEventsAction } from "../actions";
import { ChevronDown } from "lucide-react";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { HoldButton } from "@/components/ui/hold-button";

/** Admin-only: add a few random sample events to try ResTix with, and clear them again. */
export function TestEvents({ count }: { count: number }) {
  const { state, form } = useFormAction(testEventsAction);
  return (
    <details open={Boolean(state.error || state.ok) || undefined} className="group mt-8 rounded-[18px] border border-border bg-surface px-5">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[15px] font-semibold [&::-webkit-details-marker]:hidden">Test events <ChevronDown aria-hidden className="size-4 text-muted transition-transform group-open:rotate-180" /></summary>
      <div className="pb-5">
      <p className="mt-1 max-w-2xl text-[13px] text-muted">
        Adds six made-up events with ticket types and a mix of resale rules, to try listing, requesting and moderating. They&apos;re
        labelled sample and left out of the real numbers, but students can see them until you remove them. Removing them also
        removes anything listed on them.
      </p>
      {state.error && <Notice tone="error" className="mt-3">{state.error}</Notice>}
      {state.ok && <Notice tone="success" className="mt-3">{state.message}</Notice>}
      <form {...form} className="mt-4 flex flex-wrap items-center gap-2">
        <SubmitButton name="op" value="add" variant="secondary" pendingLabel="Adding…">Add 6 test events</SubmitButton>
        {count > 0 && (
          <HoldButton name="op" value="remove" pendingLabel="Removing…">{`Hold to remove all ${count} test ${count === 1 ? "event" : "events"}`}</HoldButton>
        )}
      </form>
      </div>
    </details>
  );
}

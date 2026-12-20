"use client";

import { useId, useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { askForCollege } from "@/app/college-actions";
import { useFormAction } from "@/lib/use-form-action";
import { celebrate } from "./moment";
import { CollegeBadge } from "./college-badge";
import { Field, Input, describedBy } from "./ui/field";
import { Notice } from "./ui/bits";
import { SubmitButton } from "./ui/submit-button";

export interface FinderCollege { slug: string; name: string; shortName: string; domains: string[] }

const askWithTick: typeof askForCollege = async (prev, data) => {
  const r = await askForCollege(prev, data);
  if (r.ok) celebrate({ title: "Request sent.", text: "We check the college's email first. Then it goes up here." });
  return r;
};

/** "iitb", "goa bits" and "snu.edu.in" all find the right one. */
function matches(c: FinderCollege, q: string): boolean {
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hay = `${c.name} ${c.shortName} ${c.domains.join(" ")}`.toLowerCase();
  const initials = c.name.split(/\s+/).map((w) => w[0]).join("");
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w) || squash(hay).includes(squash(w) || w) || squash(initials).startsWith(squash(w) || "\0"));
}

/** Typed the start of its address exactly ("iitb" for iitb.ac.in): that one goes first. */
const exact = (c: FinderCollege, q: string) => c.domains.some((d) => d.split(".")[0] === q.trim().toLowerCase());

/**
 * Search the colleges ResTix works at, or ask for yours, without an account. `grid` (the sign-in page)
 * lists every college; `quick` (the landing) shows matches only once something is typed.
 */
export function CollegeFinder({ colleges, mode = "grid" }: { colleges: FinderCollege[]; mode?: "grid" | "quick" }) {
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const id = useId();
  const found = useMemo(() => (q.trim() ? colleges.filter((c) => matches(c, q)).sort((a, b) => Number(exact(b, q)) - Number(exact(a, q))) : colleges), [colleges, q]);
  const typed = q.trim().length > 0;
  const shown = mode === "quick" ? (typed ? found.slice(0, 4) : []) : found;
  return (
    <div>
      <div className={`relative ${mode === "grid" ? "max-w-[34rem]" : "max-w-[28rem]"}`}>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted" />
        <input
          id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search for your college" placeholder={`Search ${colleges.length} colleges`} autoComplete="off" enterKeyHint="search"
          className="h-14 w-full rounded-full border border-control bg-surface pr-12 pl-13 text-[17px] transition-[border-color,box-shadow] placeholder:text-placeholder hover:border-control-hover focus:border-accent focus:ring-4 focus:ring-accent-track focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {typed && (
          <button type="button" onClick={() => setQ("")} className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink"><X className="size-4" aria-hidden /><span className="sr-only">Clear</span></button>
        )}
      </div>
      <p role="status" className="sr-only">{typed ? `${found.length} found` : ""}</p>

      {shown.length > 0 && (
        <ul className={`mt-4 grid gap-2 ${mode === "grid" ? "grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" : "max-w-[28rem]"}`}>
          {shown.map((c) => (
            <li key={c.slug} title={c.name} className="flex min-w-0 items-center gap-3 rounded-[16px] border border-border bg-surface p-3">
              <CollegeBadge shortName={c.shortName} size="md" label={false} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] leading-snug font-semibold">{c.shortName}</span>
                <span className="text-[13px] leading-snug text-muted [overflow-wrap:anywhere]">{c.domains.join(", ")}</span>
              </span>
              {mode === "quick" && <span className="flex flex-none items-center gap-1 text-[13px] font-semibold text-positive"><Check className="size-4" strokeWidth={2.5} aria-hidden /> in</span>}
            </li>
          ))}
        </ul>
      )}
      {typed && found.length === 0 && <p className="mt-4 text-[16px] text-ink-soft">“{q.trim().slice(0, 60)}” isn&apos;t on ResTix yet.</p>}

      {asking || (typed && found.length === 0) ? (
        <AskForm start={found.length === 0 ? q.trim() : ""} onClose={asking ? () => setAsking(false) : undefined} />
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="mt-4 inline-flex min-h-11 items-center gap-2 text-[16px] font-semibold text-accent-strong underline-offset-4 hover:underline">
          <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden /> Not there? Request your college
        </button>
      )}
    </div>
  );
}

function AskForm({ start, onClose }: { start: string; onClose?: () => void }) {
  // The name follows the search box letter by letter, until the person edits it here.
  const [typedName, setTypedName] = useState<string | null>(null);
  const { state, form } = useFormAction(askWithTick);
  const fe = state.fieldErrors ?? {};
  const id = useId();
  if (state.ok) return <Notice tone="success" className="mt-4 max-w-[34rem]" title="Request sent">We check that the college gives its students email addresses, then add it.</Notice>;
  return (
    <form {...form} noValidate className="wheel-in mt-4 flex max-w-[34rem] flex-col gap-4 rounded-[22px] border border-border bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <p className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.03em]">bring ResTix to yours</p>
        {onClose && <button type="button" onClick={onClose} className="-m-2 grid size-11 place-items-center rounded-full text-muted hover:text-ink"><X className="size-4" aria-hidden /><span className="sr-only">Close</span></button>}
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="College name" htmlFor={`${id}-n`} error={fe.name}>
        <Input id={`${id}-n`} name="name" maxLength={120} value={typedName ?? start} onChange={(e) => setTypedName(e.target.value)} {...describedBy(`${id}-n`, fe.name)} />
      </Field>
      <Field label="Student email ending" htmlFor={`${id}-d`} optional error={fe.emailDomain} hint="The part after the @, like snu.edu.in. It helps us add it faster.">
        <Input id={`${id}-d`} name="emailDomain" maxLength={120} autoCapitalize="none" spellCheck={false} placeholder="college.edu.in" defaultValue={state.values?.emailDomain ?? ""} {...describedBy(`${id}-d`, fe.emailDomain, true)} />
      </Field>
      <Field label="Your email" htmlFor={`${id}-e`} optional error={fe.contactEmail} hint="Only to tell you when it's in. We delete it after that.">
        <Input id={`${id}-e`} name="contactEmail" type="email" maxLength={200} autoComplete="email" defaultValue={state.values?.contactEmail ?? ""} {...describedBy(`${id}-e`, fe.contactEmail, true)} />
      </Field>
      <div aria-hidden className="absolute -left-[9999px]"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <div><SubmitButton variant="dark" size="lg" pendingLabel="Sending…">Request it</SubmitButton></div>
    </form>
  );
}

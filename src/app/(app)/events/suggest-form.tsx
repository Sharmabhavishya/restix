"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "@/components/ui/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { decide, suggest } from "./actions";
import { Field, Input, Textarea, describedBy } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/bits";
import { DateTimeQuick, KindPicker, VenueChips } from "@/components/event-fields";
import { EventAudienceField, type CollegeOption } from "@/components/college-choice";
import { LivePoster } from "@/components/live-poster";
import { PhotoPicker, type PhotoState } from "@/components/photo-picker";
import { celebrate } from "@/components/moment";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormatChoice } from "@/components/format-choice";
import { useFormAction } from "@/lib/use-form-action";
import { fromLocalInput } from "@/lib/format";
import { guessKind } from "@/lib/guess-kind";
import { LEVEL_PRESETS } from "@/lib/ticket-levels";
import type { TicketFormat } from "@/lib/listing-rules";
import { playNope, playTap } from "@/lib/sound";

const suggestWithTick: typeof suggest = async (prev, data) => {
  const r = await suggest(prev, data);
  if (r.ok) celebrate({ title: "Sent.", text: "An admin checks it's real. Then it goes up, and you can list your ticket." });
  return r;
};

/** More than an hour ago, campus time. */
const isPast = (v: string) => (fromLocalInput(v)?.getTime() ?? Infinity) < Date.now() - 3600_000;

/** Which question a server complaint belongs to. */
const STEP_OF: Record<string, number> = { name: 0, startsAt: 1, venue: 2, category: 3, cover: 3, photo: 3, audience: 4, audienceCollegeIds: 4, ticketFormat: 5, ticketTypes: 5, details: 5 };
const QUESTIONS = ["what's it called?", "when is it?", "where is it?", "what kind of night?", "who's it open to?", "anything else?"];

/**
 * Asking for an event, one question at a time, with its poster filling in beside it. Enter goes to the
 * next question, never to the server: nothing can be sent until the name, the time, the place and the
 * kind are there. Every answer stays in the page, so going back (or a failed send) loses nothing.
 */
export function SuggestForm({ ownCollege, colleges, initialName = "", autoOpen = false }: { ownCollege: string; colleges: CollegeOption[]; initialName?: string; autoOpen?: boolean }) {
  const { state, form, rev } = useFormAction(suggestWithTick);
  const { ref } = form;
  const [step, setStep] = useState(0);
  const [far, setFar] = useState(0);
  const [miss, setMiss] = useState<{ step: number; text: string; n: number } | null>(null);
  const [name, setName] = useState(initialName);
  const [startsAt, setStartsAt] = useState("");
  const [venue, setVenue] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PhotoState>({ picked: 1, file: null, url: null });
  const [audience, setAudience] = useState({ scope: "college", picked: 0 });
  const [details, setDetails] = useState("");
  const [other, setOther] = useState("");
  const [levels, setLevels] = useState<string[]>([]);
  const moved = useRef(false);
  const fe = state.fieldErrors ?? {};
  const category = kind ?? guessKind(name) ?? "";
  const last = QUESTIONS.length - 1;

  // A complaint from the server opens the question it's about.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    const first = Object.keys(state.fieldErrors ?? {}).map((k) => STEP_OF[k] ?? 5).sort()[0];
    if (first !== undefined) setStep(first);
  }
  // Moving on puts the cursor in the new question (not on first load, which would open a phone's keyboard).
  useEffect(() => {
    if (!moved.current) return;
    ref.current?.querySelector<HTMLElement>(`[data-step="${step}"] [data-first], [data-step="${step}"] input:not([type=hidden]):not(.when-typed)`)?.focus({ preventScroll: true });
    // After a long answer (the college list) the next question would open above the screen.
    const top = ref.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [step, ref]);
  // When arriving from /sell?suggest=1, scroll the suggestion section smoothly into view without forcing mobile keyboard open.
  useEffect(() => {
    if (!autoOpen) return;
    const section = ref.current?.closest("#suggest") ?? ref.current;
    section?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [autoOpen, ref]);

  /** What's missing in a question, in the words the person needs, or null. */
  const missing = (s: number): string | null => {
    if (s === 0 && name.trim().length < 2) return "Give it a name first.";
    if (s === 1) {
      const at = fromLocalInput(startsAt);
      if (!at) return "Pick the day and the time. People can't plan around a maybe.";
    }
    if (s === 2 && venue.trim().length < 2) return "Where is it? A hall, a ground, anything people would recognise.";
    if (s === 3 && !category) return "Pick the kind that fits best.";
    if (s === 4 && audience.scope === "selected" && audience.picked === 0) return "Pick at least one college, or choose another option.";
    return null;
  };
  const go = (to: number) => {
    if (to > step) for (let s = step; s < to; s++) {
      const past = s === 1 && isPast(startsAt);
      const text = missing(s) ?? (past ? "That's already happened. Pick an upcoming day." : null);
      if (text) { playNope(); setMiss((m) => ({ step: s, text, n: (m?.n ?? 0) + 1 })); moved.current = true; setStep(s); return; }
    }
    playTap(); setMiss(null); moved.current = true; setStep(to); setFar((f) => Math.max(f, to));
  };
  const onKey = (e: KeyboardEvent<HTMLFormElement>) => {
    const t = e.target as HTMLElement;
    if (e.key !== "Enter" || t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.tagName === "SUMMARY") return;
    e.preventDefault(); // Enter means "next", and on the last question nothing: sending is a deliberate tap
    if (step < last) go(step + 1);
  };
  const problem = (s: number, field?: string) => (miss?.step === s ? miss.text : field ? fe[field] : undefined);

  if (state.ok) {
    return (
      <div className="grid gap-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center">
        <LivePoster name={name} startsAt={startsAt} venue={venue} category={category || "other"} photo={photo} className="aspect-[4/3]" />
        <div>
          <p className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">it&apos;s with the admins.</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{state.message}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/sell" className={buttonClass("secondary", "md")}>Back to Sell</Link>
          </div>
        </div>
      </div>
    );
  }

  const panel = (s: number, children: ReactNode) => (
    <div data-step={s} hidden={step !== s} className={step === s ? "step-in" : undefined}>
      <h3 className="mb-4 font-display text-[clamp(1.6rem,4vw,2.1rem)] leading-[1] font-extrabold tracking-[-0.035em]">{QUESTIONS[s]}</h3>
      {children}
    </div>
  );
  return (
    <form
      {...form}
      onKeyDown={onKey}
      onFocusCapture={(e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) {
          t.scrollIntoView({ block: "nearest" });
        }
      }}
      noValidate
      className="grid scroll-mt-20 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <ol aria-label="Questions" className="grid grid-cols-6 gap-1.5">
          {QUESTIONS.map((q, i) => (
            <li key={q}>
              <button type="button" onClick={() => go(i)} disabled={i > far + 1} aria-current={i === step ? "step" : undefined} className="group flex h-11 w-full items-center">
                <span className={`h-1.5 w-full rounded-full transition-colors duration-300 ${i === step ? "bg-accent" : i <= far && !missing(i) ? "bg-positive" : "bg-active group-enabled:group-hover:bg-control-hover"}`} />
                <span className="sr-only">{i + 1}. {q}</span>
              </button>
            </li>
          ))}
        </ol>
        {state.error && <Notice tone="error">{state.error}</Notice>}

        {/* Two names for the same shake, so a second miss shakes again without rebuilding the fields (which would lose the cursor). */}
        <div className={`min-h-[13rem] ${miss?.step === step ? `nope-${miss.n % 2}` : ""}`}>
          {panel(0, (
            <Field label="Event name" htmlFor="sg-name" error={problem(0, "name")}>
              <Input id="sg-name" name="name" maxLength={120} value={name} onChange={(e) => { setName(e.target.value); setMiss(null); }} placeholder="e.g. Spring Fest, Night 2" autoComplete="off" className="h-14! text-[18px]!" {...describedBy("sg-name", problem(0, "name"))} />
            </Field>
          ))}
          {panel(1, <DateTimeQuick id="sg-starts" name="startsAt" label="When it starts" value={startsAt} onChange={(v) => { setStartsAt(v); setMiss(null); }} error={problem(1, "startsAt")} hint="India time." />)}
          {panel(2, (
            <Field label="Where" htmlFor="sg-venue" error={problem(2, "venue")}>
              <Input id="sg-venue" name="venue" maxLength={120} value={venue} onChange={(e) => { setVenue(e.target.value); setMiss(null); }} placeholder="Venue or campus" autoComplete="off" className="h-14! text-[18px]!" {...describedBy("sg-venue", problem(2, "venue"))} />
              <VenueChips value={venue} onPick={(v) => { playTap(); setVenue(v); setMiss(null); }} />
            </Field>
          ))}
          {panel(3, (
            <div className="flex flex-col gap-5">
              <div>
                <KindPicker key={`kind-${rev}`} value={category} onChange={(k) => { playTap(); setKind(k); setPhoto((p) => ({ ...p, picked: 1 })); setMiss(null); }} />
                {problem(3, "category") && <p role="alert" className="mt-2 text-[13px] font-medium text-negative">{problem(3, "category")}</p>}
              </div>
              {category && <PhotoPicker category={category} value={photo} onChange={setPhoto} error={fe.cover} rev={rev} />}
            </div>
          ))}
          {panel(4, <EventAudienceField ownCollege={ownCollege} colleges={colleges} error={problem(4, "audienceCollegeIds")} onChange={(scope, picked) => { setAudience({ scope, picked }); setMiss(null); }} />)}
          {panel(5, (
            <div className="flex flex-col gap-6">
              <p className="-mt-2 text-[15px] text-muted">All optional. It just saves people questions.</p>
              <FormatChoice legend="What kind of ticket is it?" hint="Sellers won't have to pick it themselves." defaultValue={(state.values?.ticketFormat as TicketFormat | "" | undefined) ?? ""} />
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Ticket levels</legend>
                <div className="flex flex-wrap gap-1.5">
                  {levels.map((l) => <input key={l} type="hidden" name="ticketTypes" value={l} />)}
                  {LEVEL_PRESETS.map((level) => {
                    const on = levels.includes(level);
                    return <button key={level} type="button" aria-pressed={on} onClick={() => { playTap(); setLevels(on ? levels.filter((x) => x !== level) : [...levels, level]); }} className="chip-pop inline-flex h-11 items-center rounded-full border border-border bg-surface px-4 text-[14px] font-medium aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink sm:h-9">{level}</button>;
                  })}
                </div>
                <div className="mt-3"><Field label="Other levels" htmlFor="sg-other-types" optional error={fe.ticketTypes} hint="Separate them with commas, e.g. Gold stand, Silver stand."><Input id="sg-other-types" name="otherTypes" maxLength={300} value={other} onChange={(e) => setOther(e.target.value)} /></Field></div>
              </fieldset>
              <Field label="Anything that helps" htmlFor="sg-details" optional error={fe.details} hint="Who's organising it, or where it was announced. Shown on the event page.">
                <Textarea id="sg-details" name="details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} {...describedBy("sg-details", fe.details, true)} />
              </Field>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-rule pt-4">
          {step > 0 ? <button type="button" onClick={() => go(step - 1)} className={buttonClass("ghost", "lg")}><ArrowLeft className="size-4" aria-hidden /> Back</button> : <span />}
          {step < last
            ? <button type="button" onClick={() => go(step + 1)} className={buttonClass("primary", "lg", "min-w-32")}>Next <ArrowRight className="size-4" aria-hidden /></button>
            : <SubmitButton travel variant="buy" size="lg" pendingLabel="Sending…"><Check className="size-4" strokeWidth={3} aria-hidden /> Send for approval</SubmitButton>}
        </div>
      </div>
      <div className="max-lg:order-first lg:sticky lg:top-24 lg:self-start"><LivePoster name={name} startsAt={startsAt} venue={venue} category={category || "other"} photo={photo} className="aspect-[5/3] lg:aspect-[4/5]" /></div>
    </form>
  );
}

export function DecideSuggestion({ id }: { id: string }) {
  const { state, form } = useFormAction(decide);
  if (state.ok) return <span className="text-sm text-muted">{state.message}</span>;
  return (
    <form {...form} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Input name="note" aria-label="Note for the student (optional)" placeholder="Note for the student (optional)" maxLength={500} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="status" value="approve" variant="buy" size="sm" pendingLabel="Publishing…">Approve &amp; publish</SubmitButton>
        <Link href={`/admin/events/new?request=${id}`} className={buttonClass("secondary", "sm")}>Edit first</Link>
        <SubmitButton name="status" value="declined" variant="ghost" size="sm" pendingLabel="Saving…">Decline</SubmitButton>
      </div>
    </form>
  );
}

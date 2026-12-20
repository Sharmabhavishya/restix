"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { checkSlugAction, saveEventAction } from "../actions";
import { Checkbox, Field, Input, Select, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { DateTimeQuick, KindPicker, VenueChips } from "@/components/event-fields";
import { useFormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/ui/submit-button";
import { StepBar } from "@/components/step-bar";
import { buttonClass } from "@/components/ui/button";
import { playNope, playTap } from "@/lib/sound";
import { PhotoPicker, type PhotoState } from "@/components/photo-picker";
import { LivePoster } from "@/components/live-poster";
import { guessKind } from "@/lib/guess-kind";
import { TicketTypesEditor } from "./ticket-types-editor";
import { FormatChoice } from "@/components/format-choice";
import type { TicketFormat } from "@/lib/listing-rules";
import { ENTRY_RULES, type EntryRule } from "@/lib/entry-rules";
import { EventAudienceField, type CollegeOption } from "@/components/college-choice";

export interface EventDefaults {
  eventId?: string;
  name?: string;
  slug?: string;
  category?: string;
  venue?: string | null;
  description?: string | null;
  startsAt?: string;
  endsAt?: string;
  dateTentative?: boolean;
  status?: string;
  transferPolicy?: string;
  policySource?: string | null;
  ticketTypes?: string;
  /** The kind of ticket the whole event uses; null leaves it to each seller. */
  ticketFormat?: TicketFormat | null;
  /** The student request this event comes from, marked done when it's saved. */
  requestId?: string;
  /** Where the current cover is served from, when there is one. */
  coverUrl?: string | null;
  /** Who can see the event and buy tickets: own college, every college, or chosen ones. */
  audience?: "college" | "all" | "selected";
  audienceCollegeIds?: string[];
  entryRule?: EntryRule;
  entryNote?: string | null;
  photo?: number | null;
  hostId?: string;
}

const POLICIES = [
  ["allowed", "None: resale at any price (default)"],
  ["face_value_only", "Price cap: face value or less"],
  ["prohibited", "No resale (hides the event, removes live listings)"],
  ["unknown", "Hold: hide the event until rules are confirmed"],
] as const;

const PARTS = [["The night", "what's on?"], ["The look", "make it look good"], ["Tickets", "what are people buying?"], ["Who", "who's it for?"], ["Check", "last bits"]] as const;
/** Which part a server complaint belongs to. */
const PART_OF: Record<string, number> = { name: 0, startsAt: 0, endsAt: 0, venue: 0, category: 0, hostId: 0, cover: 1, photo: 1, description: 1, ticketFormat: 2, ticketTypes: 2, audience: 3, audienceCollegeIds: 3, entryRule: 3, entryNote: 3 };

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

export function EventForm({ d = {}, hosts, colleges }: {
  d?: EventDefaults;
  /** Colleges this person can run events for: one for most, every college for a platform admin. */
  hosts: CollegeOption[];
  /** Every college on ResTix. */
  colleges: CollegeOption[];
}) {
  const { state, form, rev } = useFormAction(saveEventAction);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  const [name, setName] = useState(v?.name ?? d.name ?? "");
  const [slug, setSlug] = useState(v?.slug ?? d.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(d.slug));
  const [policy, setPolicy] = useState(v?.transferPolicy ?? d.transferPolicy ?? "allowed");
  const [kind, setKind] = useState<string | null>(v?.category ?? d.category ?? null);
  const [hostId, setHostId] = useState(v?.hostId ?? d.hostId ?? hosts[0]?.id ?? "");
  const host = hosts.find((h) => h.id === hostId) ?? hosts[0];
  const [photo, setPhoto] = useState<PhotoState>({ picked: d.photo ?? 1, file: null, url: d.coverUrl ?? null });
  const [venue, setVenue] = useState(v?.venue ?? d.venue ?? "");
  const [startsAt, setStartsAt] = useState(v?.startsAt ?? d.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(v?.endsAt ?? d.endsAt ?? "");
  const category = kind ?? guessKind(name) ?? "fest";
  const [slugCheck, setSlugCheck] = useState<{ slug: string; taken: boolean } | null>(null);
  useEffect(() => {
    if (!/^[a-z0-9-]{2,80}$/.test(slug)) return;
    let stale = false;
    const t = window.setTimeout(async () => {
      const r = await checkSlugAction(slug, d.eventId ?? null).catch(() => null);
      if (!stale && r) setSlugCheck({ slug, taken: r.taken });
    }, 400);
    return () => { stale = true; window.clearTimeout(t); };
  }, [slug, d.eventId]);
  const slugNote = slugCheck?.slug === slug ? (slugCheck.taken ? "Already used by another event. Change it." : "Free to use.") : null;

  // One part at a time. A new event opens the parts as they're reached; an existing one can be opened anywhere.
  const last = PARTS.length - 1;
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(d.eventId ? last : 0);
  const [miss, setMiss] = useState<Record<string, string>>({});
  const [judged, setJudged] = useState(state);
  if (judged !== state) {
    setJudged(state);
    const keys = Object.keys(state.fieldErrors ?? {});
    if (keys.length) { const to = Math.min(...keys.map((k) => PART_OF[k] ?? last)); setStep(to); setReached(last); }
  }
  const go = (to: number) => {
    if (to > step && step === 0) {
      const gaps: Record<string, string> = {};
      if (name.trim().length < 2) gaps.name = "Give it a name.";
      if (!startsAt) gaps.startsAt = "Pick the day and the time.";
      if (Object.keys(gaps).length) { setMiss(gaps); playNope(); return; }
    }
    setMiss({}); playTap(); setStep(to); setReached((r) => Math.max(r, to));
    if ((form.ref.current?.getBoundingClientRect().top ?? 0) < 0) form.ref.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  const part = (n: number, children: ReactNode) => <div className={step === n ? "ask-in flex flex-col gap-6" : "hidden"}><h2 className="font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-none font-extrabold tracking-[-0.04em]">{PARTS[n][1]}</h2>{children}</div>;

  return (
    <form {...form} className="flex scroll-mt-16 flex-col gap-7" noValidate>
      {d.eventId && <input type="hidden" name="eventId" value={d.eventId} />}
      {d.requestId && <input type="hidden" name="requestId" value={d.requestId} />}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <StepBar labels={PARTS.map((x) => x[0])} at={step} reached={reached} onGo={go} />
      {part(0, <>
      {hosts.length > 1 && !d.eventId && (
        <Field label="Which college is running it?" htmlFor="hostId" hint="Its students always see the event, and its moderators can manage it.">
          <Select id="hostId" name="hostId" value={hostId} onChange={(e) => setHostId(e.target.value)}>
            {hosts.map((h) => <option key={h.id} value={h.id}>{h.shortName}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="name" error={fe.name ?? miss.name} className="sm:col-span-2">
          <Input id="name" name="name" value={name} maxLength={120} autoFocus={!d.eventId} placeholder="e.g. Spring Fest 2026" onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} {...describedBy("name", fe.name ?? miss.name)} />
        </Field>
        <div className="sm:col-span-2">
          <KindPicker key={`kind-${rev}`} value={category} onChange={(k) => { setKind(k); setPhoto((x) => ({ ...x, picked: 1 })); }} />
        </div>
        <DateTimeQuick id="startsAt" name="startsAt" label="Starts" value={startsAt} onChange={(x) => { setStartsAt(x); setMiss({}); }} error={fe.startsAt ?? miss.startsAt} hint="Campus time (IST)." />
        <DateTimeQuick id="endsAt" name="endsAt" label="Ends" optional value={endsAt} onChange={setEndsAt} startValue={startsAt} error={fe.endsAt} hint="Listings close when the event ends." />
        <div className="sm:col-span-2">
          <Checkbox
            key={`tentative-${rev}`}
            id="dateTentative"
            name="dateTentative"
            label="Dates are still expected / TBA"
            hint="Shows Expected · Month Year instead of an exact day and time, and hides Add to calendar."
            defaultChecked={v ? v.dateTentative === "on" : Boolean(d.dateTentative)}
          />
        </div>
        <Field label="Venue" htmlFor="venue" optional error={fe.venue} className="sm:col-span-2">
          <Input id="venue" name="venue" maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} />
          <VenueChips value={venue} onPick={setVenue} />
        </Field>
      </div>
      </>)}
      {part(1, <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <PhotoPicker category={category} value={photo} onChange={setPhoto} error={fe.cover} rev={rev} />
        <LivePoster name={name} startsAt={startsAt} venue={venue} category={category} photo={photo} className="aspect-[4/3]" />
      </div>
      {d.coverUrl && !photo.url && <input type="hidden" name="removeCover" value="on" />}
      <Field label="Description" htmlFor="description" optional error={fe.description}>
        <Textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={v?.description ?? d.description ?? ""} />
      </Field>
      </>)}
      {part(2, <section aria-labelledby="tickets-heading" className="flex flex-col gap-5 rounded-[10px] border border-border p-4 sm:p-5">
        <h2 id="tickets-heading" className="text-[17px] font-semibold">Tickets</h2>
        <FormatChoice
          legend="What kind of ticket does this event have?"
          hint="Sellers start from this, so they don't have to pick. Anyone with a different kind can still change it."
          defaultValue={(v?.ticketFormat as TicketFormat | "" | undefined) ?? d.ticketFormat ?? ""}
          error={fe.ticketFormat}
        />
        <TicketTypesEditor initial={v?.ticketTypes ?? d.ticketTypes} error={fe.ticketTypes} />
      </section>)}
      {part(3, <>
      <section aria-label="Who can buy tickets" className="rounded-[10px] border border-border p-4 sm:p-5">
        <EventAudienceField
          key={host?.id}
          ownCollege={host?.shortName ?? "this college"}
          colleges={colleges.filter((c) => c.id !== host?.id)}
          defaultAudience={v?.audience ?? d.audience ?? "college"}
          defaultIds={v ? (v.audienceCollege ?? "").split("\n").filter(Boolean) : (d.audienceCollegeIds ?? [])}
          error={fe.audienceCollegeIds ?? fe.audience}
        />
      </section>
      <section aria-labelledby="entry-heading" className="flex flex-col gap-4 rounded-[10px] border border-border p-4 sm:p-5">
        <div>
          <h2 id="entry-heading" className="text-[17px] font-semibold">Who gets in at the gate</h2>
          <p className="mt-1 text-[13px] text-muted">Buyers see this before they pay. Only set it when the organisers have told you.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(ENTRY_RULES) as EntryRule[]).map((r) => (
            <label key={r} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] border border-border px-3.5 py-2.5 text-[15px] font-medium hover:border-control-hover has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
              <input type="radio" name="entryRule" value={r} defaultChecked={(v?.entryRule ?? d.entryRule ?? "unconfirmed") === r} className="size-4 flex-none accent-accent" />
              {ENTRY_RULES[r].label}
            </label>
          ))}
        </div>
        <Field label="Anything else at the gate" htmlFor="entryNote" optional error={fe.entryNote} hint="For example: gates close at 8 pm, names are checked.">
          <Input id="entryNote" name="entryNote" maxLength={200} defaultValue={v?.entryNote ?? d.entryNote ?? ""} {...describedBy("entryNote", fe.entryNote, true)} />
        </Field>
      </section>
      </>)}
      {part(4, <>
        <div className="grid gap-5 sm:grid-cols-2">
        <Field label="URL slug" htmlFor="slug" error={fe.slug} hint={<>/events/{slug || "…"}{slugNote && <span className={`ml-2 font-medium ${slugCheck?.taken ? "text-negative" : "text-positive"}`}>{slugNote}</span>}</>}>
          <Input id="slug" name="slug" value={slug} maxLength={80} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} {...describedBy("slug", fe.slug, true)} />
        </Field>
        <Field label="Status" htmlFor="status" error={fe.status}>
          <Select id="status" name="status" defaultValue={v?.status ?? d.status ?? "scheduled"}>
            <option value="scheduled">Scheduled</option>
            <option value="postponed">Postponed</option>
            <option value="cancelled">Cancelled (takes listings out of search)</option>
            <option value="completed">Completed</option>
          </Select>
        </Field>
        </div>
      <details className="group rounded-[10px] border border-border bg-surface open:border-control" open={policy !== "allowed" || Boolean(fe.transferPolicy || fe.policySource) || undefined}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-[15px] font-semibold">Restrictions</span>
            <span className="block text-[13px] text-muted">{POLICIES.find(([p]) => p === policy)?.[1] ?? "None"}</span>
          </span>
          <ChevronDown aria-hidden className="size-4 flex-none text-muted transition-transform duration-300 group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-5 border-t border-border px-4 pt-4 pb-5">
          <Field label="Resale rule" htmlFor="transferPolicy" error={fe.transferPolicy} hint="Only use a restriction when the organisers actually ask for one.">
            <Select id="transferPolicy" name="transferPolicy" value={policy} onChange={(e) => setPolicy(e.target.value)}>
              {POLICIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <Field label="Where does this rule come from?" htmlFor="policySource" optional error={fe.policySource} hint="Who asked for it and when, e.g. “Cultural committee email, 12 Oct”. For your records.">
            <Input id="policySource" name="policySource" maxLength={300} defaultValue={v?.policySource ?? d.policySource ?? ""} {...describedBy("policySource", fe.policySource, true)} />
          </Field>
        </div>
      </details>
      <Field label="Reason for this change" htmlFor="reason" error={fe.reason} hint="Goes in the audit log.">
        <Input id="reason" name="reason" maxLength={1000} defaultValue={v?.reason ?? ""} placeholder={d.eventId ? "e.g. Moved to the main ground" : d.requestId ? "e.g. Student request, checked the poster" : "e.g. Announced on the cultural committee page"} {...describedBy("reason", fe.reason, true)} />
      </Field>
      </>)}
      <div className="flex items-center justify-between gap-3">
        {step > 0 ? <button type="button" onClick={() => go(step - 1)} className={buttonClass("ghost", "lg")}>Back</button> : <span />}
        {step < last
          ? <button type="button" onClick={() => go(step + 1)} className={buttonClass("primary", "lg", "min-w-32")}>Next</button>
          : <SubmitButton size="lg" variant="buy" className="min-w-44" pendingLabel="Saving…">{d.eventId ? "Save event" : "Create event"}</SubmitButton>}
      </div>
    </form>
  );
}

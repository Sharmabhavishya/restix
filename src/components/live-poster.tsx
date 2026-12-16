"use client";

import Image from "next/image";
import { photosFor } from "@/lib/event-photos";
import { formatDateTime, fromLocalInput } from "@/lib/format";
import type { PhotoState } from "./photo-picker";

const KIND: Record<string, string> = { fest: "Fest", concert: "Concert", party: "Party", prom: "Prom", workshop: "Workshop", sports: "Sports", other: "Event" };

/** The event's poster, filling in as the form is answered. Same look as the real one (event-poster.tsx). */
export function LivePoster({ name, startsAt, venue, category, photo, host, className = "" }: { name: string; startsAt: string; venue: string; category: string; photo: PhotoState; host?: string; className?: string }) {
  const at = fromLocalInput(startsAt);
  const [, m, d] = /^(?:\d{4})-(\d{2})-(\d{2})/.exec(startsAt) ?? [];
  const month = m ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1] : "";
  const src = photosFor(category)[photo.picked - 1];
  return (
    <div aria-hidden className={`relative isolate flex flex-col justify-between overflow-hidden rounded-[24px] bg-[#1a0a12] p-5 text-white ${className}`}>
      {photo.url
        // eslint-disable-next-line @next/next/no-img-element -- a local preview
        ? <img key={photo.url} src={photo.url} alt="" className="poster-swap absolute inset-0 -z-20 size-full object-cover" />
        : <Image key={src.src} src={src} alt="" fill placeholder="blur" sizes="480px" className="poster-swap -z-20 object-cover" />}
      <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(0_0_0/0.9),rgb(0_0_0/0.55)_42%,rgb(0_0_0/0.1)_74%,rgb(0_0_0/0.3))]" />
      <span className="flex min-h-14 w-16 flex-col items-center justify-center self-start rounded-[14px] bg-white py-2 leading-none text-[#111827]">
        <span key={d ?? "?"} className="pop num font-display text-[26px] font-extrabold tracking-[-0.03em]">{d ? Number(d) : "?"}</span>
        <span className="mt-0.5 text-[12px] font-semibold">{month || "when"}</span>
      </span>
      <div>
        <p className="text-[13px] font-semibold [text-shadow:0_1px_8px_rgb(0_0_0/0.85)]">{[KIND[category] ?? "Event", at ? formatDateTime(at).split(", ").pop() : null, venue.trim() || null, host].filter(Boolean).join(" · ")}</p>
        <p className={`mt-1.5 line-clamp-2 font-display text-[clamp(1.5rem,5vw,2.5rem)] lg:line-clamp-3 leading-[0.98] font-extrabold tracking-[-0.035em] [overflow-wrap:anywhere] ${name.trim() ? "" : "text-white/55"}`}>{name.trim() || "your event"}</p>
      </div>
    </div>
  );
}

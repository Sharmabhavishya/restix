import Image from "next/image";
import Link from "@/components/ui/link";
import type { CSSProperties, ReactNode } from "react";
import { formatPaise } from "@/lib/money";
import { eventDateBlock, formatMonthYear, formatTime } from "@/lib/format";
import { eventPhoto } from "@/lib/event-photos";
import { EVENT_CATEGORIES } from "@/server/event-admin";
import { coverUrl } from "@/server/event-covers";

export interface PosterEvent {
  id: string;
  name: string;
  /** The college that runs it, when it isn't the viewer's own (events open to other colleges). */
  hostCollege?: string | null;
  category: string;
  venue: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  dateTentative?: boolean;
  status: string;
  isFixture: boolean;
  availableTickets: number;
  lowestPricePaise: number | null;
  coverVersion: number | null;
  photo?: number | null;
  coverBlur: string | null;
  wantCount?: number;
}

/**
 * An event as a poster: its cover photo when a moderator uploaded one, otherwise a good
 * photo for that kind of event (lib/event-photos.ts). The date sits
 * on a ticket stub; the live count and the lowest price sit at the bottom.
 */
export function EventPoster({
  event: e,
  href,
  size = "card",
  wide = false,
  bare = false,
  children,
}: {
  event: PosterEvent;
  href?: string;
  size?: "card" | "hero";
  /** The only event in the list: fills the row instead of half of it. */
  wide?: boolean;
  /** Leaves the row under the name empty, for a button laid over the poster (a link can't hold one). */
  bare?: boolean;
  /** Extra content under the title (hero only), e.g. actions. */
  children?: ReactNode;
}) {
  const kind = EVENT_CATEGORIES[e.category as keyof typeof EVENT_CATEGORIES] ?? "Event";
  const hero = size === "hero";
  const art: CSSProperties = e.coverVersion
    ? { backgroundImage: e.coverBlur ? `url(${e.coverBlur})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }
    : { backgroundColor: "#1a0a12" };

  const body = (
    <div
      style={art}
      className={`group/poster relative isolate flex flex-col justify-between overflow-hidden text-white ${
        hero ? "min-h-[26rem] rounded-[28px] p-6 sm:min-h-[30rem] sm:p-9 lg:aspect-[21/9] lg:min-h-0" : `rounded-[24px] p-5 ${wide ? "aspect-[16/11] sm:aspect-[3/1] sm:p-7" : "aspect-[16/11]"}`
      }`}
    >
      {e.coverVersion ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by our own route with its own caching
        <img
          src={coverUrl(e.id, e.coverVersion)}
          alt=""
          loading={hero ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-1000 ease-[var(--ease-out-expo)] motion-safe:group-hover/poster:scale-[1.06]"
        />
      ) : (
        <Image
          src={eventPhoto(e.category, e.id, e.photo)}
          alt=""
          placeholder="blur"
          priority={hero || wide}
          sizes={hero || wide ? "(min-width: 1180px) 1120px, 100vw" : "(min-width: 640px) 50vw, 100vw"}
          className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-1000 ease-[var(--ease-out-expo)] motion-safe:group-hover/poster:scale-[1.06]"
        />
      )}
      {/* Legibility over a photo only: dark at the bottom where the words are, a touch at the top for the stub. */}
              <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(0_0_0/0.9),rgb(0_0_0/0.62)_38%,rgb(0_0_0/0.12)_72%,rgb(0_0_0/0.3))]" />


      <div className="flex items-start justify-between gap-3">
        {(() => {
          const db = eventDateBlock(e.startsAt, e.endsAt, e.dateTentative);
          return (
            <span className="poster-stub relative flex items-stretch overflow-hidden rounded-[14px] bg-surface/95 text-ink">
              <span className="flex flex-col items-center justify-center px-3 py-2 leading-none">
                <span className={`num font-display font-extrabold tracking-[-0.03em] ${e.dateTentative || db.multi ? "text-[1.15rem] py-1" : "text-[1.75rem]"}`}>
                  {db.top}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold tracking-[0.08em] uppercase">{db.mid}</span>
              </span>
              <span className="flex items-center border-l-2 border-dashed border-control px-2.5 text-[12px] font-semibold text-muted [writing-mode:vertical-rl] rotate-180">
                {e.dateTentative ? "Expected" : db.sub}
              </span>
            </span>
          );
        })()}
        <span className="flex flex-wrap justify-end gap-1.5">
          {e.status === "cancelled" && <Tag tone="bg-[#c4242a]">Cancelled</Tag>}
          {e.status === "postponed" && <Tag tone="bg-[#b45309]">Postponed</Tag>}
          {e.isFixture && <Tag tone="bg-black/45">Sample</Tag>}
        </span>
      </div>

      <div>
        <p className="text-[13px] font-semibold text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.85)]">
          {kind} · {e.dateTentative ? `Expected · ${formatMonthYear(e.startsAt)}` : formatTime(e.startsAt)}{e.venue ? ` · ${e.venue}` : ""}{e.hostCollege ? ` · ${e.hostCollege}` : ""}
        </p>
        {hero ? (
          <h1 className="mt-2 max-w-[18ch] font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance [overflow-wrap:anywhere]">{e.name}</h1>
        ) : (
          <h2 className={`mt-1.5 line-clamp-2 font-display ${wide ? "text-[clamp(1.6rem,4.2vw,3.25rem)]" : "text-[1.6rem]"} leading-[1] font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]`}>{e.name}</h2>
        )}
        <div className={`flex flex-wrap items-center gap-2 ${hero ? "mt-5" : "mt-3"}`}>
          {bare ? <span aria-hidden className="h-11" /> : e.availableTickets > 0 ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-buy px-3.5 text-[13px] font-semibold text-white">
              {e.availableTickets} {e.availableTickets === 1 ? "ticket" : "tickets"} · from {formatPaise(e.lowestPricePaise!)}
            </span>
          ) : (
            <span className="inline-flex h-8 items-center rounded-full bg-black/25 px-3.5 text-[13px] font-medium">No tickets listed yet</span>
          )}
          {!hero && !bare && (e.wantCount ?? 0) > 0 && (
            <span className="inline-flex h-8 items-center rounded-full bg-sticker px-3 text-[13px] font-semibold text-sticker-ink">
              {e.wantCount} looking
            </span>
          )}
          {children}
        </div>
      </div>
    </div>
  );

  return href ? (
    <Link href={href} data-tilt="" className="block rounded-[24px] transition-transform duration-300 ease-[var(--ease-out-expo)] focus-visible:outline-offset-4 motion-safe:hover:-translate-y-1">
      {body}
    </Link>
  ) : (
    body
  );
}

function Tag({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold text-white ${tone}`}>{children}</span>;
}

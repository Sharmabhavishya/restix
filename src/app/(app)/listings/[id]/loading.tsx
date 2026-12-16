"use client";

import { ViewTransition } from "react";
import { useParams } from "next/navigation";

/**
 * Shaped like a listing, and its ticket carries the same name as the card that was tapped, so the
 * card grows into it straight away and the real page lands on top (see TicketCard).
 */
export default function ListingLoading() {
  const { id } = useParams<{ id: string }>();
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="mb-4 flex h-11 items-center"><span className="skeleton h-4 w-44 rounded-full" /></div>
      <ViewTransition name={`ticket-${id}`} share="morph" default="none">
        <div className="skeleton mb-6 h-[27rem] rounded-[22px] sm:h-[25rem]" />
      </ViewTransition>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <span className="skeleton h-64 rounded-[var(--radius-card)]" />
        <span className="skeleton h-96 rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}

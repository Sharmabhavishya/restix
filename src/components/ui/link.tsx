"use client";

import NextLink, { useLinkStatus } from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * The app's link. Next preloads every link on the screen; here a page had 40 to 56 of them, and each preload is a
 * request that can wake another sleeping server, so the one real tap waited behind them. This one preloads when a
 * finger or cursor is on its way to it. `eager` keeps the old way for the few places people always go.
 */
export default function Link({ eager = false, prefetch, onPointerEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof NextLink> & { eager?: boolean }) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={prefetch ?? (eager || near ? null : false)}
      onPointerEnter={(e) => { setNear(true); onPointerEnter?.(e); }}
      onTouchStart={(e) => { setNear(true); onTouchStart?.(e); }}
      onFocus={(e) => { setNear(true); onFocus?.(e); }}
    />
  );
}

/** Inside a link: a ring that shows only if the next page takes a moment, so a tap never feels ignored. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden data-on={pending || undefined} className="link-pending" />;
}

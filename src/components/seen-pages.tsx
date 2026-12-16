"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

const seen = new Set<string>();

/** Page entrances play once per visit to the site: going back to a list shows it at once. */
export function SeenPages() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-seen", seen.has(pathname));
    return () => { seen.add(pathname); };
  }, [pathname]);
  return null;
}

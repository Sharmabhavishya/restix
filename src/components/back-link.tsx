"use client";

import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Back to wherever they came from on ResTix; a page opened from outside goes to `fallback`. */
export function BackLink({ fallback, label = "Back" }: { fallback: string; label?: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        // The Navigation API only counts this site's own pages; older browsers fall back to the referrer.
        const nav = (window as { navigation?: { canGoBack: boolean } }).navigation;
        const inside = nav ? nav.canGoBack : document.referrer.startsWith(window.location.origin);
        if (!inside) return;
        e.preventDefault();
        router.back();
      }}
      className="group -ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-medium text-muted hover:text-ink"
    >
      <ArrowLeft className="size-[18px] transition-transform duration-300 ease-[var(--ease-out-expo)] motion-safe:group-hover:-translate-x-1" aria-hidden /> {label}
    </Link>
  );
}

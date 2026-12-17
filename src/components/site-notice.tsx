import { Megaphone } from "lucide-react";
import { siteSettings } from "@/server/site-settings";

/** The owner's message for every page (Control room), if there is one. */
export async function SiteNotice() {
  const { notice } = await siteSettings();
  if (!notice) return null;
  return (
    <p role="note" aria-label="Message from ResTix" className="flex items-center justify-center gap-2.5 border-b border-border bg-accent-soft px-4 py-2.5 text-[14px] font-medium text-accent-ink">
      <Megaphone className="size-4 flex-none" aria-hidden /> <span className="min-w-0 [overflow-wrap:anywhere]">{notice}</span>
    </p>
  );
}

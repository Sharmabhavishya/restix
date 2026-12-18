import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/server/auth/viewer";
import { siteSettings } from "@/server/site-settings";
import { PageTitle, Panel } from "@/components/ui/bits";
import { ControlForm } from "./control-form";
import { TakeDownEverything } from "./take-down";

export const metadata: Metadata = { title: "Control room" };

const REACH: [string, string, string][] = [
  ["/admin/users", "People", "See what anyone did. Restrict, suspend, move, delete. Make admins."],
  ["/admin/users", "Tickets and deals", "Open a person to change a price, take a ticket down or stop a deal."],
  ["/admin/events", "Events", "Add, change, cancel or delete any event at any college."],
  ["/admin/reports", "Reports", "Decide every report, also ones about you."],
  ["/admin/audit", "Audit log", "Every decision by every admin, yours too."],
];

/** For the person who runs ResTix: the switches for the whole site, and the way to everything else. */
export default async function ControlPage() {
  const me = await requireAdmin();
  if (!me.platform) redirect("/admin?notice=admins-only");
  const now = await siteSettings();
  return (
    <>
      <PageTitle title="Control room" sub="You run all of ResTix. Switches here change it for everyone." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6"><ControlForm now={now} /><TakeDownEverything /></div>
        <Panel className="rounded-[24px]! p-2">
          <ul>
            {REACH.map(([href, title, what]) => (
              <li key={title}>
                <Link href={href} className="block rounded-[18px] px-4 py-3.5 hover:bg-raised">
                  <span className="block text-[16px] font-semibold">{title}</span>
                  <span className="block text-[14px] text-muted">{what}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

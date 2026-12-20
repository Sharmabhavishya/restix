import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { requireAdmin } from "@/server/auth/viewer";
import { siteSettings } from "@/server/site-settings";
import { alertStatus } from "@/server/alerts";
import { PageTitle, Panel } from "@/components/ui/bits";
import { ControlForm } from "./control-form";
import { TakeDownEverything } from "./take-down";
import { TestAlert } from "../test-alert";

export const metadata: Metadata = { title: "Control room" };

/** Platform-wide controls, email health, and emergency actions for the site owner. */
export default async function ControlPage() {
  const me = await requireAdmin();
  if (!me.platform) redirect("/admin?notice=admins-only");
  const [now, mail] = await Promise.all([siteSettings(), alertStatus()]);

  return (
    <>
      <PageTitle title="Control room" sub="Site-wide switches, global banner, email health, and emergency controls." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ControlForm now={now} />
        <div className="flex flex-col gap-6">
          <Panel className="p-5">
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className={`grid size-10 flex-none place-items-center rounded-[var(--radius-control)] ${
                  mail.on && mail.adminOn && !mail.failedToday ? "bg-positive-soft text-positive-ink" : "bg-notice-soft text-notice-ink"
                }`}
              >
                <Mail className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-semibold">
                  {!mail.on ? "Email alerts are off" : !mail.adminOn ? "Admin email not set" : mail.failedToday ? `${mail.failedToday} failed today` : "Email alerts active"}
                </h2>
                <p className="mt-1 text-[13px] text-muted [overflow-wrap:anywhere]">
                  {!mail.on
                    ? "Set SMTP_USER and SMTP_PASS on Vercel to enable alerts."
                    : !mail.adminOn
                      ? "Set ADMIN_ALERT_EMAIL to receive reports and requests."
                      : mail.lastError ?? `${mail.sentToday} of ${mail.cap} sent in last 24h · ${mail.subscribers} subscribers`}
                </p>
              </div>
            </div>
            {mail.on && mail.adminOn && <div className="mt-4"><TestAlert /></div>}
          </Panel>

          <TakeDownEverything />
        </div>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { requireModerator } from "@/server/auth/viewer";
import { openAppeals } from "@/server/moderation";
import { relativeTime } from "@/lib/format";
import { ModForm } from "../mod-form";
import { QueueBar } from "../queue-bar";
import { EmptyState, Notice, PageTitle, Panel, Pill } from "@/components/ui/bits";

export const metadata: Metadata = { title: "Appeals" };

export default async function AppealsPage() {
  const mod = await requireModerator();
  const rows = await openAppeals(mod.id);
  return (
    <>
      <PageTitle title="Appeals" sub="People asking for a decision to be looked at again. Where you can, leave your own decisions to someone else." />
      <QueueBar modId={mod.id} at="appeals" />
      {rows.length === 0 ? (
        <EmptyState title="no open appeals" />
      ) : (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-rule">
            {rows.map((a) => {
              const own = a.actionById === mod.id;
              const self = a.userId === mod.id;
              return (
                <li key={a.id} className="p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold">{a.userName}</span>
                      <Pill tone={a.userStatus === "active" ? "positive" : "negative"}>{a.userStatus}</Pill>
                      <span className="text-[13px] text-muted">{relativeTime(a.createdAt)}</span>
                    </div>
                    {a.actionName && (
                      <p className="mt-1.5 text-[13px] text-muted">
                        Appealing: {a.actionName.replace(/_/g, " ")} by {a.actionBy ?? "a moderator"}{a.actionReason ? ` (“${a.actionReason}”)` : ""}
                      </p>
                    )}
                    <p className="mt-2.5 text-[14.5px] whitespace-pre-line">{a.message}</p>
                    {own && <Notice tone="warning" className="mt-3">You made the original decision. Ask another moderator to review this if anyone else is available.</Notice>}
                  </div>
                  {self ? (
                    <p className="mt-3 text-sm text-muted">This is your own appeal. Another moderator must decide it.</p>
                  ) : (
                    <details className="mt-3">
                      <summary className="inline-flex cursor-pointer list-none items-center rounded-[var(--radius-control)] border border-control bg-surface px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-raised">
                        Decide
                      </summary>
                      <div className="mt-3 max-w-md">
                        <ModForm
                          hidden={{ appealId: a.id }}
                          compact
                          reasonLabel="Decision note (the person sees this)"
                          quick={["You're right, we've undone this", "We looked again and the decision stands"]}
                          ops={[
                            { op: "appeal:reversed", label: "Reverse decision", tone: "dark" },
                            { op: "appeal:upheld", label: "Uphold" },
                          ]}
                        />
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </>
  );
}

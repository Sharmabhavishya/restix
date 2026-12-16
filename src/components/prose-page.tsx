import type { ReactNode } from "react";
import { connection } from "next/server";
import { PublicFooter, PublicHeader } from "./shell/public-header";
import { MotionRoot } from "./motion-root";
import { AppShell } from "./shell/app-shell";
import { BackLink } from "./back-link";
import { getViewer } from "@/server/auth/viewer";

/** Layout for public reading pages (safety, privacy, terms): one readable column. */
export async function ProsePage({ title, intro, updated, children }: { title: string; intro?: ReactNode; updated?: string; children: ReactNode }) {
  // Rendered per request so the CSP nonce reaches its scripts.
  await connection();
  const viewer = await getViewer().catch(() => null);
  const signedIn = viewer && (viewer.access === "ok" || viewer.access === "restricted");
  const body = (
    <>
      <BackLink fallback={signedIn ? "/tickets" : "/"} />
      <div className="prose-head mt-4 md:mt-6">
        <h1 className="font-display text-[clamp(2.5rem,6vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.04em]">{title}</h1>
        {intro && <div className="mt-5 text-lg leading-relaxed text-ink-soft">{intro}</div>}
        {updated && <p className="mt-3 text-sm text-muted">Last updated {updated}</p>}
      </div>
      <div className="prose-restix mt-10">{children}</div>
      <MotionRoot selector=".prose-restix > *" />
    </>
  );
  // Signed in, these open inside the app with its menu, like any other page there.
  if (signedIn) return <AppShell viewer={viewer}><div className="max-w-[712px]">{body}</div></AppShell>;
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 pt-4 pb-20 sm:px-6 md:pt-8">{body}</main>
      <PublicFooter />
    </div>
  );
}

/** A plain callout for the one thing a reader must not miss. */
export function Callout({ children }: { children: ReactNode }) {
  return <div className="my-8 rounded-[var(--radius-card)] bg-accent-soft px-5 py-4 text-[16px] leading-relaxed text-accent-ink">{children}</div>;
}

/** Numbered list of the page's sections, linking to each h2 by id. */
export function Contents({ items }: { items: [id: string, title: string][] }) {
  return (
    <nav aria-label="On this page" className="mb-2 border-y border-rule py-5">
      <p className="text-[15px] font-semibold text-ink">On this page</p>
      <ol className="toc mt-3 grid gap-x-8 sm:grid-cols-2">
        {items.map(([id, title]) => {
          // Titles carry their number ("3. Selling") to match the headings; show it as its own mark.
          const [, n, text] = /^(\d+)\.\s*(.*)$/.exec(title) ?? [null, "", title];
          return (
            <li key={id}>
              <a href={`#${id}`} className="tap">
                {n && <span className="toc-n num" aria-hidden>{n}</span>}
                <span className="toc-t">{text}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

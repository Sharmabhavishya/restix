import Link from "@/components/ui/link";
import { Wordmark } from "../logo";
import { ButtonLink } from "../ui/button";
import { CONTACT_EMAIL } from "@/lib/contact";
import { SiteNotice } from "../site-notice";
import { getViewer } from "@/server/auth/viewer";

/** hideSignIn: on the sign-in page itself, where the button would repeat the page. */
export async function PublicHeader({ hideSignIn = false }: { hideSignIn?: boolean } = {}) {
  const viewer = await getViewer().catch(() => null);
  const signedIn = viewer && (viewer.access === "ok" || viewer.access === "restricted");
  return (<>
    <SiteNotice />
    <header className="mx-auto flex h-[72px] w-full max-w-[1200px] items-center justify-between px-4 sm:px-6">
      {/* The wordmark's own line box sits low, so it is centred on its letters, not padded down. */}
      <Link href="/" className="tap -mx-2 flex items-center px-2">
        <Wordmark className="text-[28px] leading-none" />
      </Link>
      <nav aria-label="Site" className="flex items-center gap-1 rounded-full border border-border bg-surface/70 p-1 backdrop-blur">
        <Link
          href="/safety"
          className={`${hideSignIn ? "inline-flex" : "hidden sm:inline-flex"} h-9 items-center rounded-full px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-raised hover:text-ink`}
        >
          Safety
        </Link>
        {signedIn ? (
          <ButtonLink href="/tickets" variant="dark" size="sm" className="h-9 rounded-full! px-4">
            Open ResTix
          </ButtonLink>
        ) : hideSignIn ? null : (
          <ButtonLink href="/sign-in" variant="dark" size="sm" className="h-9 rounded-full! px-4">
            Sign in
          </ButtonLink>
        )}
      </nav>
    </header>
  </>);
}

export function PublicFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1200px] px-4 py-10 text-sm text-muted sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <p>ResTix connects students. Payments and handovers happen between you, never through us.</p>
        <nav aria-label="Legal" className="flex gap-4">
          <Link href="/safety" className="tap hover:text-ink">Safety</Link>
          <Link href="/privacy" className="tap hover:text-ink">Privacy</Link>
          <Link href="/terms" className="tap hover:text-ink">Terms</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="tap hover:text-ink">Email us</a>
        </nav>
      </div>
    </footer>
  );
}

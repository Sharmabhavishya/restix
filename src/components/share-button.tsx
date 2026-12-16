"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { playTap } from "@/lib/sound";
import { QrCode } from "./qr-code";
import { Sheet } from "./ui/sheet";
import { buttonClass } from "./ui/button";

/**
 * Shares a ResTix page: a code to scan off the screen, the link, WhatsApp, or the phone's own share menu.
 * Only the address travels; anyone opening it still has to sign in with a campus account.
 */
export function ShareButton({ path, title, text }: { path: string; title: string; text: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const open = () => { playTap(); setCopied(false); setUrl(new URL(path, window.location.origin).toString()); };
  async function copy() {
    try {
      await navigator.clipboard.writeText(url!);
      setCopied(true); playTap();
      window.setTimeout(() => setCopied(false), 2200);
    } catch { window.prompt("Copy this link", url!); }
  }
  async function more() {
    try { await navigator.share({ title, text, url: url! }); } catch { /* they closed it */ }
  }
  return (
    <>
      <button type="button" onClick={open} aria-haspopup="dialog" className={buttonClass("secondary", "md")}><Share2 className="size-4" aria-hidden /> Share</button>
      <Sheet open={url !== null} onClose={() => setUrl(null)} title="share it">
        {url && (
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[15rem] rounded-[22px] bg-white p-2"><QrCode text={url} label={`Code for ${title}`} className="pop w-full" /></div>
            <p className="mt-3 max-w-[32ch] text-center text-[14px] text-muted">A friend points their camera at it. This shares the page, never the ticket&apos;s own entry code.</p>
            <div className="mt-5 grid w-full gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("buy", "lg")}><MessageCircle className="size-4" aria-hidden /> WhatsApp</a>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copy} className={buttonClass("secondary", "lg")}><span aria-live="polite" className="inline-flex items-center gap-2">{copied ? <><Check className="size-4 text-positive" strokeWidth={3} aria-hidden /> Copied</> : <><Copy className="size-4" aria-hidden /> Copy link</>}</span></button>
                <button type="button" onClick={more} disabled={typeof navigator === "undefined" || !("share" in navigator)} className={buttonClass("secondary", "lg")}><Share2 className="size-4" aria-hidden /> More</button>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}

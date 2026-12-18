"use client";

import Link from "@/components/ui/link";
import { useState, type ReactNode } from "react";
import { encode } from "uqr";
import { Check, Copy, Download, MessageCircle } from "lucide-react";
import { photosFor } from "@/lib/event-photos";
import { playDone, playTap } from "@/lib/sound";
import { QrCode } from "./qr-code";
import { Sheet } from "./ui/sheet";
import { buttonClass } from "./ui/button";

/**
 * "My stall": one code and link for everything you have on sale. Show it at a fest, put it on a story or
 * in a group, and people land on all your live tickets. It never changes, so a poster stays right while
 * the tickets on it come and go. Opening it needs a college sign-in, like the rest of ResTix.
 */
export function StallCode({ sellerId, name, live, className, children }: { sellerId: string; name: string; live: number; className?: string; children: ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [drawing, setDrawing] = useState<"no" | "yes" | "failed">("no");
  const first = name.split(/\s+/)[0];
  const text = `I've got ${live === 1 ? "a ticket" : `${live} tickets`} up on ResTix. Take a look:`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url!); playTap(); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { window.prompt("Copy this link", url!); }
  };
  const story = async () => {
    setDrawing("yes");
    try {
      const blob = await drawStory(url!, first);
      const file = new File([blob], "restix-stall.png", { type: "image/png" });
      // A phone offers Instagram and the rest directly; a computer saves the picture.
      if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) await navigator.share({ files: [file] }).catch((e: Error) => { if (e.name !== "AbortError") throw e; });
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
      playDone(); setDrawing("no");
    } catch { setDrawing("failed"); }
  };
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => { playTap(); setCopied(false); setDrawing("no"); setUrl(`${window.location.origin}/s/${sellerId}`); }} className={className ?? buttonClass("secondary", "md")}>{children}</button>
      <Sheet open={url !== null} onClose={() => setUrl(null)} title="my stall">
        {url && (live === 0 ? (
          <div>
            <p className="text-[16px] leading-relaxed text-ink-soft">One code for every ticket you&apos;re selling. Yours is empty right now, so there&apos;s nothing to show yet.</p>
            <Link href="/sell" className={buttonClass("primary", "lg", "mt-5 w-full")}>List a ticket</Link>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <p className="mb-4 w-full text-[15px] leading-relaxed text-ink-soft">One code for {live === 1 ? "your ticket" : `all ${live} of your listings`}. Whoever scans it sees what&apos;s still up and can ask in one tap.</p>
            <div className="w-full max-w-[16rem] rounded-[24px] bg-white p-2"><QrCode text={url} label="Code for your stall" className="w-full" /></div>
            <div className="mt-5 grid w-full gap-2">
              <button type="button" onClick={story} disabled={drawing === "yes"} className={buttonClass("primary", "lg")}><Download className="size-4" aria-hidden /> {drawing === "yes" ? "Making it…" : "Picture for your story"}</button>
              <div className="grid grid-cols-2 gap-2">
                <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("buy", "lg")}><MessageCircle className="size-4" aria-hidden /> WhatsApp</a>
                <button type="button" onClick={copy} className={buttonClass("secondary", "lg")}><span aria-live="polite" className="inline-flex items-center gap-2">{copied ? <><Check className="size-4 text-positive" strokeWidth={3} aria-hidden /> Copied</> : <><Copy className="size-4" aria-hidden /> Copy link</>}</span></button>
              </div>
              {drawing === "failed" && <p role="alert" className="text-center text-[13px] font-medium text-negative">The picture didn&apos;t work. Use the link instead.</p>}
            </div>
            <Link href={`/s/${sellerId}`} className="mt-3 inline-flex min-h-11 items-center text-[14px] font-medium text-muted underline underline-offset-4">See it the way they do</Link>
          </div>
        ))}
      </Sheet>
    </>
  );
}

/** A 1080 × 1920 picture: a night, one line, the code. Drawn here, so nothing is uploaded anywhere. */
async function drawStory(url: string, first: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1920;
  const g = c.getContext("2d")!;
  const img = new Image();
  img.src = photosFor("party")[0].src;
  await img.decode();
  const k = Math.max(1080 / img.width, 1920 / img.height);
  g.drawImage(img, (1080 - img.width * k) / 2, (1920 - img.height * k) / 2, img.width * k, img.height * k);
  const shade = g.createLinearGradient(0, 0, 0, 1920);
  shade.addColorStop(0, "rgba(0,0,0,.72)"); shade.addColorStop(0.4, "rgba(20,5,13,.45)"); shade.addColorStop(1, "rgba(0,0,0,.92)");
  g.fillStyle = shade; g.fillRect(0, 0, 1080, 1920);
  const display = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif";
  const font = (px: number) => `800 ${px}px ${display}`;
  await document.fonts.load(font(100)).catch(() => []);
  g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.letterSpacing = "-7px";
  g.font = font(158); g.fillText("got a spare", 84, 430, 912); g.fillStyle = "#f07cab"; g.fillText("ticket. or two.", 84, 580, 912);
  // The code, the way the app draws it.
  const { data, size } = encode(url, { ecc: "M", border: 0 });
  const box = 660, x0 = 210, y0 = 740, pad = 52, m = (box - pad * 2) / size;
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x0, y0, box, box, 64); g.fill();
  g.fillStyle = "#1d1f20";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y][x]) g.fillRect(Math.floor(x0 + pad + x * m), Math.floor(y0 + pad + y * m), Math.ceil(m), Math.ceil(m));
  g.letterSpacing = "0px"; g.textAlign = "center"; g.fillStyle = "#fff";
  g.font = font(62); g.fillText(`scan for ${first}'s tickets`, 540, 1530, 920);
  g.font = font(40); g.fillStyle = "rgba(255,255,255,.75)"; g.fillText("college sign-in only · restix", 540, 1600, 920);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
}

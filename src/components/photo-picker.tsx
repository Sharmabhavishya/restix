"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ImagePlus, X } from "lucide-react";
import { photosFor } from "@/lib/event-photos";
import { playTap } from "@/lib/sound";

export interface PhotoState { picked: number; file: File | null; url: string | null }

/** Shrinks a picture in the browser (1600px, WebP), so uploads stay small on slow connections. The server checks it again. */
async function shrink(file: File): Promise<File | string> {
  if (!file.type.startsWith("image/")) return "That isn't an image. Use a JPEG, PNG or WebP.";
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.82));
    if (!blob) return "Couldn't read that image. Try a JPEG or PNG.";
    if (blob.size > 1_400_000) return "Even shrunk, that image is too big. Try a simpler one.";
    return new File([blob], "cover.webp", { type: "image/webp" });
  } catch {
    return "Couldn't read that image. Try a JPEG or PNG.";
  }
}

/**
 * Three photos for the kind of event, or your own. The choice is saved with the event, so what you see
 * here is what it gets. Posts `photo` (1 to 3) and `cover` (a file).
 *
 * React empties file inputs after every submit, so the chosen file lives in state and is put back.
 */
export function PhotoPicker({ category, value, onChange, error, rev }: { category: string; value: PhotoState; onChange: (v: PhotoState) => void; error?: string; rev?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!input.current) return;
    const list = new DataTransfer();
    if (value.file) list.items.add(value.file);
    input.current.files = list.files;
  }, [value.file, rev]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true); setProblem(null);
    const out = await shrink(file);
    setBusy(false);
    if (typeof out === "string") { setProblem(out); if (input.current) input.current.value = ""; return; }
    playTap();
    onChange({ ...value, file: out, url: URL.createObjectURL(out) });
  }
  const own = value.url !== null;
  const tile = "relative aspect-[5/3] overflow-hidden rounded-[14px] transition-transform duration-200 motion-safe:active:scale-[0.97]";
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">The photo</legend>
      <input type="hidden" name="photo" value={value.picked} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {photosFor(category).map((p, i) => {
          const on = !own && value.picked === i + 1;
          return (
            <button key={p.src} type="button" aria-pressed={on} onClick={() => { playTap(); setProblem(null); onChange({ picked: i + 1, file: null, url: null }); }} className={`${tile} ${on ? "ring-3 ring-accent ring-offset-2 ring-offset-surface" : "opacity-75 hover:opacity-100"}`}>
              <Image src={p} alt={`Photo ${i + 1}`} fill placeholder="blur" sizes="200px" className="object-cover" />
              {on && <span aria-hidden className="pop absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-accent text-white"><Check className="size-3.5" strokeWidth={3} /></span>}
            </button>
          );
        })}
        <label className={`${tile} flex cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed text-center text-[13px] font-semibold has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent ${own ? "border-transparent ring-3 ring-accent ring-offset-2 ring-offset-surface" : "border-control bg-raised hover:border-accent"}`}>
          {own ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: or our own route)
            <><img src={value.url!} alt="Your picture" className="absolute inset-0 size-full object-cover" /><span className="absolute inset-x-0 bottom-0 bg-black/65 py-1 text-white">Change</span></>
          ) : (
            <><ImagePlus className="size-5 text-accent-strong" aria-hidden />{busy ? "One sec…" : "Use yours"}</>
          )}
          <input ref={input} type="file" name="cover" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
        </label>
      </div>
      {own && <button type="button" onClick={() => onChange({ ...value, file: null, url: null })} className="tap mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink"><X className="size-3.5" aria-hidden /> Remove my picture</button>}
      {(problem || error) && <p role="alert" className="mt-2 text-[13px] font-medium text-negative">{problem ?? error}</p>}
    </fieldset>
  );
}

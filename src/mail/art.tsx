// The picture at the top of every ResTix email: a ticket with the night's own photo, the college's logo and
// one line in the big letters. It is a picture on purpose. Gmail's dark mode repaints an email's colours and
// no mail app has our fonts, but a picture looks the same everywhere. The words are in the text too, so
// nothing is lost when pictures are off. No "server-only" here: scripts/mail-test.ts draws with it as well.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { collegeLogo } from "@/lib/college-logos";
import { photoIndex } from "@/lib/photo-index";

export interface Art {
  /** A word or two on the yellow sticker. */
  tag: string;
  /** The line people read first. Short. */
  title: string;
  /** The event it's about: its photo and college. Without one (the desk's own mail) the ticket is plain raspberry. */
  event?: { id: string; category: string; photo: number | null; cover?: Buffer | null; college: string | null };
  /** Left side of the stub: up to three short lines, the first one strong. */
  facts: string[];
  /** Right side of the stub: the number that matters, and what it is. */
  big?: string;
  bigNote?: string;
}

const W = 1200;
const TICKET = "M4 0H24A4 4 0 0 1 28 4V5.8A3.2 3.2 0 0 0 28 12.2V14A4 4 0 0 1 24 18H4A4 4 0 0 1 0 14V12.2A3.2 3.2 0 0 0 0 5.8V4A4 4 0 0 1 4 0Z";
const KINDS = new Set(["fest", "concert", "party", "prom", "workshop", "sports", "other"]);
const fontAsset = (file: string) => join(/*turbopackIgnore: true*/ process.cwd(), "src", "assets", "fonts", file);
const eventAsset = (file: string) => join(/*turbopackIgnore: true*/ process.cwd(), "src", "assets", "events", file);
const publicAsset = (rel: string) => join(/*turbopackIgnore: true*/ process.cwd(), "public", rel);
const uri = (b: Buffer, type: string) => `data:${type};base64,${b.toString("base64")}`;

let fonts: Promise<[Buffer, Buffer]> | undefined;

/** The wordmark in white, drawn from the same shapes as components/logo.tsx. */
function Logo({ px }: { px: number }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", fontSize: px, letterSpacing: -px * 0.02, lineHeight: 1, color: "#fff" }}>
      <span>rest</span>
      <span style={{ display: "flex", position: "relative" }}>ı
        <svg width={px * 0.33} height={px * 0.212} viewBox="0 0 28 18" style={{ position: "absolute", top: -px * 0.03, left: -px * 0.02, transform: "rotate(-14deg)" }}><path d={TICKET} fill="#f07cab" /></svg>
      </span>
      <span>x</span>
    </div>
  );
}

/** Big when the line is short, smaller when a name or an event is long. */
const titleSize = (t: string) => (t.length <= 12 ? 208 : t.length <= 22 ? 172 : t.length <= 34 ? 140 : t.length <= 52 ? 112 : 88);

export async function drawArt(a: Art): Promise<Buffer> {
  fonts ??= Promise.all([readFile(fontAsset("bricolage-800-mail.ttf")), readFile(fontAsset("dm-sans-500-mail.ttf"))]);
  const [display, body] = await fonts;
  const H = a.event ? 1180 : 940, STUB = 290, TOP = H - STUB;
  let photo: string | null = null, mark: { src: string; w: number; h: number } | null = null;
  if (a.event) {
    const kind = KINDS.has(a.event.category) ? a.event.category : "other";
    const raw = a.event.cover ?? await readFile(eventAsset(`${kind}-${photoIndex(a.event.id, a.event.photo)}.jpg`));
    photo = uri(await sharp(raw).resize(W, TOP, { fit: "cover" }).modulate({ saturation: 1.12 }).jpeg({ quality: 82 }).toBuffer(), "image/jpeg");
    const logo = a.event.college ? collegeLogo(a.event.college) : null;
    if (logo) {
      const h = logo.hasName ? 96 : 132, w = Math.round((logo.width / logo.height) * h);
      const shape = await sharp(publicAsset(logo.src.replace(/^\/+/, ""))).resize(w, h, { fit: "contain", background: "#0000" }).ensureAlpha().extractChannel("alpha").toBuffer();
      mark = { src: uri(await sharp({ create: { width: w, height: h, channels: 3, background: "#fff" } }).joinChannel(shape).png().toBuffer(), "image/png"), w, h };
    }
  }
  const px = Math.min(titleSize(a.title), a.event ? 208 : 150);
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#14070d", color: "#fff", fontFamily: "Bricolage" }}>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: W, height: TOP, padding: "64px 72px 56px" }}>
          {photo
            ? <img alt="" src={photo} width={W} height={TOP} style={{ position: "absolute", top: 0, left: 0 }} /> // eslint-disable-line @next/next/no-img-element
            : <div style={{ position: "absolute", top: 0, left: 0, width: W, height: TOP, display: "flex", background: "linear-gradient(150deg, #7a1d45, #3a0f22 62%, #1c0811)" }} />}
          <div style={{ position: "absolute", top: 0, left: 0, width: W, height: TOP, display: "flex", background: photo ? "linear-gradient(to top, rgba(12,3,7,.95), rgba(12,3,7,.66) 42%, rgba(12,3,7,.12) 72%, rgba(12,3,7,.5))" : "linear-gradient(to top, rgba(0,0,0,.35), rgba(0,0,0,0))" }} />
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <Logo px={92} />
            {mark && <img alt="" src={mark.src} width={mark.w} height={mark.h} />}{/* eslint-disable-line @next/next/no-img-element */}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            <div style={{ display: "flex", background: "#ffd84d", color: "#1d1f20", borderRadius: 999, padding: "13px 32px 17px", fontSize: 42, letterSpacing: -1 }}>{a.tag}</div>
            <div style={{ display: "flex", marginTop: 26, fontSize: px, lineHeight: 0.92, letterSpacing: -px * 0.045, maxWidth: W - 144 }}>{a.title}</div>
          </div>
        </div>
        {/* The stub, along its tear line. */}
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", width: W, height: STUB, padding: "0 72px", background: "#b8336a" }}>
          <div style={{ position: "absolute", top: -5, left: 60, right: 60, display: "flex", justifyContent: "space-between" }}>
            {Array.from({ length: 37 }, (_, i) => <div key={i} style={{ width: 10, height: 10, borderRadius: 5, background: "rgba(255,255,255,.75)" }} />)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: a.big ? 640 : W - 144 }}>
            {a.facts.slice(0, 3).map((f, i) => <div key={i} style={{ display: "flex", fontFamily: i === 0 ? "Bricolage" : "DM Sans", fontSize: i === 0 ? 60 : 40, lineHeight: 1.12, letterSpacing: i === 0 ? -2 : -0.4, marginTop: i === 0 ? 0 : 10, color: i === 0 ? "#fff" : "rgba(255,255,255,.9)" }}>{f.length > 58 ? `${f.slice(0, 56)}…` : f}</div>)}
          </div>
          {a.big && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <div style={{ display: "flex", fontSize: a.big.length > 7 ? 104 : 132, lineHeight: 1, letterSpacing: -5 }}>{a.big.startsWith("₹") ? <span style={{ marginRight: 12 }}>₹</span> : null}{a.big.replace(/^₹/, "")}</div>
              {a.bigNote && <div style={{ display: "flex", fontFamily: "DM Sans", fontSize: 36, marginTop: 8, color: "rgba(255,255,255,.9)" }}>{a.bigNote}</div>}
            </div>
          )}
        </div>
      </div>
    ),
    { width: W, height: H, fonts: [{ name: "Bricolage", data: display, weight: 800, style: "normal" }, { name: "DM Sans", data: body, weight: 500, style: "normal" }] },
  );
  return sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
}

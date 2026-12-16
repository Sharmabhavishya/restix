// The letter around the picture (art.tsx): one or two plain lines and one big button. Mail apps ignore most CSS
// and Gmail swaps colours in dark mode, so everything here is simple enough to survive that.
import type { Art } from "./art";

export interface Mail {
  subject: string;
  /** Shown after the subject in the inbox list. */
  preview: string;
  art: Art;
  lines: string[];
  button: string;
  href: string;
  /** For the few emails no switch turns off: why they came, in place of the "turn off" link. */
  why?: string;
}

export const ART_ID = "restix-ticket";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Subjects are one line: names and events are typed by people. */
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").slice(0, 150);
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function renderMail(m: Mail, o: { base: string; off?: string; withArt?: boolean }): { subject: string; text: string; html: string } {
  const link = `${o.base}${m.href}`;
  const words = [m.art.title, ...m.art.facts, [m.art.big, m.art.bigNote].filter(Boolean).join(" ")].filter(Boolean);
  const off = o.off && !m.why ? `${o.base}${o.off}` : null;
  return {
    subject: oneLine(m.subject),
    text: [...words, "", ...m.lines, "", `${m.button}: ${link}`, "", "ResTix. spare ticket? sorted.", m.why ?? (off ? `Turn these emails off: ${off}` : "")].join("\n").trim(),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(oneLine(m.subject))}</title>
<style>
:root{color-scheme:light dark}
a{text-decoration:none}
@media (prefers-color-scheme:dark){.bg{background:#0a0a0b!important}.ink{color:#f3f3f5!important}.soft,.soft a{color:#a4a8b1!important}}
@media (max-width:480px){.pad{padding-left:10px!important;padding-right:10px!important}}
</style></head>
<body class="bg" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preview)}${"&#8199;&#65279;".repeat(60)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff"><tr><td class="pad" align="center" style="padding:20px 16px 36px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td>${o.withArt === false
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#b8336a" style="background:#b8336a;border-radius:26px;padding:30px 26px;font-family:${FONT};color:#ffffff"><div style="font-size:34px;line-height:1.05;font-weight:800;letter-spacing:-1px">${esc(m.art.title)}</div><div style="margin-top:14px;font-size:16px;line-height:1.5">${words.slice(1).map(esc).join("<br>")}</div></td></tr></table>`
    : `<a href="${esc(link)}"><img src="cid:${ART_ID}" width="560" alt="${esc(words.join(". "))}" style="display:block;width:100%;height:auto;border:0;border-radius:26px;font-family:${FONT};font-size:20px;line-height:1.4;font-weight:700;color:#b8336a"></a>`}</td></tr>
<tr><td class="ink" style="padding:24px 10px 4px;font-family:${FONT};font-size:17px;line-height:1.55;color:#17181c">${m.lines.map((l, i) => `<p style="margin:${i ? "10px" : "0"} 0 0">${esc(l)}</p>`).join("")}</td></tr>
<tr><td style="padding:20px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#b8336a" style="background:#b8336a;border-radius:18px"><a href="${esc(link)}" style="display:block;padding:19px 20px;font-family:${FONT};font-size:18px;line-height:1.2;font-weight:700;color:#ffffff;border-radius:18px">${esc(m.button)}</a></td></tr></table></td></tr>
<tr><td class="soft" align="center" style="padding:26px 16px 0;font-family:${FONT};font-size:13px;line-height:1.7;color:#6d717b">${m.why ? `Questions? Just reply, a person reads it.<br>${esc(m.why)}` : off ? `Questions? Just reply, a person reads it.<br><a class="soft" href="${esc(off)}" style="color:#6d717b;text-decoration:underline">Turn these emails off</a>` : "Sent to the people who run ResTix."}</td></tr>
</table></td></tr></table></body></html>`,
  };
}

import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { ART_ID } from "@/mail/template";
import { env } from "./env";

// Plain SMTP, so any provider works: a separate Gmail account (free, needs an app password), or
// Brevo, Resend and the like later by changing the variables. Only alerts.ts sends.

let transport: Transporter | undefined;

export function mailOn(): boolean {
  const e = env();
  return Boolean(e.SMTP_USER && e.SMTP_PASS);
}

export async function sendMail({ picture, ...m }: { to: string; subject: string; text: string; html: string; /** The ticket at the top (mail/art.tsx). */ picture: Buffer | null }): Promise<void> {
  const e = env();
  const local = e.SMTP_HOST === "127.0.0.1" || e.SMTP_HOST === "localhost";
  transport ??= nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    requireTLS: !local && e.SMTP_PORT !== 465, // never hand the password over in the clear
    ignoreTLS: local,
    auth: { user: e.SMTP_USER!, pass: e.SMTP_PASS!.replace(/\s+/g, "") } /* Google shows app passwords with spaces */,
    connectionTimeout: 8_000,
    socketTimeout: 12_000,
  });
  await transport.sendMail({
    from: { name: "ResTix", address: e.SMTP_USER! },
    ...m,
    attachments: picture ? [{ filename: "ticket.jpg", content: picture, cid: ART_ID, contentType: "image/jpeg", contentDisposition: "inline" }] : [],
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

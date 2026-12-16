import { Coins, createLucideIcon, IdCard, Mail, QrCode, Shapes, Smartphone, Ticket, type LucideIcon } from "lucide-react";
import type { TicketFormat } from "@/lib/listing-rules";

// A closed event wristband with its clasp. (Lucide has no wristband; its "ribbon" is the awareness
// ribbon, which is the wrong thing to put on a fest ticket.) Same 24px grid and stroke as the others.
export const Wristband = createLucideIcon("wristband", [
  ["ellipse", { cx: "12", cy: "8.5", rx: "9", ry: "4", key: "rim" }],
  ["path", { d: "M3 8.5v6c0 2.2 4 4 9 4s9-1.8 9-4v-6", key: "band" }],
  ["path", { d: "M9.5 12.3v6M14.5 12.3v6", key: "clasp" }],
]);

/** One icon per kind of ticket, shared by the sell form, cards and the landing showcase. */
export const FORMAT_ICON: Record<TicketFormat, LucideIcon> = {
  wristband: Wristband, paper: Ticket, qr: QrCode, email: Mail, app: Smartphone, pass: IdCard, token: Coins, other: Shapes,
};

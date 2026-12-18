import { BadgeCheck, Forward, MapPin, QrCode, ScanEye, Smartphone, Wallet, Hash, type LucideIcon } from "lucide-react";
import type { TicketFormat } from "@/lib/listing-rules";

/** How each kind changes hands, in three moves. Paying is always last: that is the safety rule. */
export const STEPS: Record<TicketFormat, [LucideIcon, string][]> = {
  wristband: [[MapPin, "Meet up"], [ScanEye, "Check the clasp"], [Wallet, "Then pay"]],
  paper: [[MapPin, "Meet up"], [ScanEye, "Look at it"], [Wallet, "Then pay"]],
  qr: [[QrCode, "Get the code"], [BadgeCheck, "Check it"], [Wallet, "Then pay"]],
  app: [[Forward, "They transfer"], [Smartphone, "It's in your app"], [Wallet, "Then pay"]],
  email: [[Forward, "They forward it"], [BadgeCheck, "Check the booking"], [Wallet, "Then pay"]],
  pass: [[MapPin, "Meet up"], [ScanEye, "Check name, date"], [Wallet, "Then pay"]],
  token: [[MapPin, "Meet up"], [Hash, "Count them"], [Wallet, "Then pay"]],
} as Record<TicketFormat, [LucideIcon, string][]>;

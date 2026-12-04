// Phone number rules shared by the server (validation.ts) and the browser (PhoneInput), kept free
// of zod so the field doesn't ship the whole validation library.

/** Accepts +<country><number> or a 10-digit Indian mobile number; returns E.164 or null. */
export function normalizeWhatsapp(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, "");
  if (/^0?[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(-10)}`;
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  return null;
}

/**
 * What the field shows while someone types: Indian numbers grouped "98765 43210" (a leading 0 is
 * kept), anything starting with "+" left as typed. Only digits, spaces and one leading "+" survive.
 */
export function formatPhoneTyping(input: string): string {
  const trimmed = input.trimStart();
  if (trimmed.startsWith("+")) return "+" + trimmed.slice(1).replace(/[^\d\s]/g, "").slice(0, 18);
  const digits = trimmed.replace(/\D/g, "");
  const lead = digits.startsWith("0") ? "0" : "";
  const rest = digits.slice(lead.length, lead.length + 10);
  return lead + (rest.length > 5 ? `${rest.slice(0, 5)} ${rest.slice(5)}` : rest);
}

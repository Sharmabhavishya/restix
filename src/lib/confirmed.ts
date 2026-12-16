const IST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

/** "Confirmed today" while a seller's "still have it" is fresh; nothing once it's two days old. */
export function confirmedLabel(at: Date | null | undefined, now = new Date()): string | null {
  if (!at) return null;
  if (IST.format(at) === IST.format(now)) return "Confirmed today";
  if (IST.format(at) === IST.format(new Date(now.getTime() - 86_400_000))) return "Confirmed yesterday";
  return null;
}

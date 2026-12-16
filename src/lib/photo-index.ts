/** Which of a kind's three photos an event shows (1 to 3): the one picked, or a steady choice from its id. */
export function photoIndex(eventId: string, picked?: number | null): number {
  if (picked && picked >= 1 && picked <= 3) return picked;
  let h = 2166136261;
  for (let i = 0; i < eventId.length; i++) h = Math.imul(h ^ eventId.charCodeAt(i), 16777619) >>> 0;
  return (h % 3) + 1;
}

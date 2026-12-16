// Guesses the kind of event from its name, so the poster changes as someone types "Diwali night" or
// "Hackathon finals". Only a starting point: a kind the person picks always wins.
const WORDS: [string, RegExp][] = [
  ["workshop", /\b(work\s?shop|hackathon|hack|boot\s?camp|seminar|talk|conference|summit|webinar|masterclass|coding|ideathon|symposium|expo|ctf)\b/i],
  ["sports", /\b(match|final|finals|semi|league|cup|cricket|football|futsal|basketball|volleyball|badminton|tennis|kabaddi|marathon|run|race|athletics|sports?|tournament|trophy|derby|chess)\b/i],
  ["prom", /\b(prom|farewell|formal|ball|gala)\b/i],
  ["concert", /\b(concert|live|gig|band|bands|tour|acoustic|indie|orchestra|unplugged|singer|musical|jam|qawwali)\b/i],
  ["party", /\b(party|freshers?|dj|neon|disco|club|rave|bash|holi|garba|dandiya|after\s?party|mixer|rooftop)\b/i],
  ["fest", /\b(fest|festival|utsav|mela|carnival|fiesta|diwali|navratri|culturals?|mood\s?indigo|techfest|rendezvous|waves|oasis|saarang|spring|antaragni|thomso|alcheringa)\b/i],
  ["other", /\b(play|theatre|theater|stand\s?up|comedy|open\s?mic|movie|film|screening|exhibition|food)\b/i],
];
export function guessKind(name: string): string | null {
  for (const [kind, re] of WORDS) if (re.test(name)) return kind;
  return null;
}

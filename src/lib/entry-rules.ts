// Who gets in at the gate, as a moderator confirmed it with the organisers.
export type EntryRule = "unconfirmed" | "host_only" | "any_college_id" | "ticket_only";

export const ENTRY_RULES: Record<EntryRule, { label: string; short: string; detail: string }> = {
  unconfirmed: { label: "Not confirmed yet", short: "Entry rules not confirmed", detail: "Check with the organisers who can get in before you pay." },
  host_only: { label: "Host college ID only", short: "Host college ID needed", detail: "Only students of the college running it get in, with their ID card." },
  any_college_id: { label: "Any college ID", short: "College ID needed", detail: "Students of any college get in. Bring your ID card." },
  ticket_only: { label: "Ticket is enough", short: "Just the ticket", detail: "Nobody checks a college ID at the gate." },
};

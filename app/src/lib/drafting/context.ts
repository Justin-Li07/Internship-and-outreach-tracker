import "server-only";
import type { Company, Contact } from "../data/schema";
import type { OutreachRecord } from "../outreach/logic";
import type { OutreachEvent } from "../db/repo";
import { getScrapedData } from "../data";
import { getAllOutreach, getContactEvents } from "../db/repo";

/**
 * Seam for AI email drafting (not in v1).
 *
 * Everything a drafting model needs about one contact, gathered in one place.
 * To add drafting later:
 *   1. add `src/lib/drafting/draft.ts` that turns a DraftContext into
 *      { subject, body } with the Claude API (see the claude-api docs),
 *   2. add a `drafts` table (see the note in db/schema.ts),
 *   3. add a "Draft email" button to ContactCard that calls a server action.
 */
export interface DraftContext {
  contact: Contact;
  company: Company | null;
  outreach: OutreachRecord | null;
  history: OutreachEvent[];
  kind: "first_touch" | "follow_up";
}

export function buildDraftContext(contactId: string): DraftContext | null {
  const data = getScrapedData();
  const contact = data.contactsById.get(contactId);
  if (!contact) return null;
  const outreach = getAllOutreach().get(contactId) ?? null;
  return {
    contact,
    company: data.companiesById.get(contact.company_id) ?? null,
    outreach,
    history: getContactEvents(contactId),
    kind: !outreach || outreach.status === "not_contacted" ? "first_touch" : "follow_up",
  };
}

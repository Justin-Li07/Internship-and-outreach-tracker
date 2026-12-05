import type { Company, Contact } from "./schema";

const time = (iso: string) => Date.parse(iso);

/**
 * Merge two versions of the same contact.
 * - Where both have a non-null value and they differ, the newer scraped_at wins.
 * - A null never overwrites a value from the other record.
 * - email + email_confidence travel together, so a verified flag from one
 *   source is never attached to a different address from the other.
 */
export function mergeContactPair(a: Contact, b: Contact): Contact {
  const [older, newer] = time(a.scraped_at) <= time(b.scraped_at) ? [a, b] : [b, a];

  const emailSource = newer.email != null ? newer : older;

  return {
    id: newer.id,
    company_id: newer.company_id ?? older.company_id,
    name: newer.name ?? older.name,
    title: newer.title ?? older.title,
    linkedin_url: newer.linkedin_url ?? older.linkedin_url,
    email: emailSource.email,
    email_confidence: emailSource.email != null ? emailSource.email_confidence : null,
    source_url: newer.source_url ?? older.source_url,
    scraped_at: newer.scraped_at,
  };
}

/** Merge any number of contact lists on `id` (duplicates inside one file are merged too). */
export function mergeContacts(...lists: Contact[][]): Contact[] {
  const byId = new Map<string, Contact>();
  for (const list of lists) {
    for (const c of list) {
      const existing = byId.get(c.id);
      byId.set(c.id, existing ? mergeContactPair(existing, c) : c);
    }
  }
  return [...byId.values()];
}

/** Companies: if an id repeats, keep the newest scrape. */
export function dedupeCompanies(companies: Company[]): Company[] {
  const byId = new Map<string, Company>();
  for (const c of companies) {
    const existing = byId.get(c.id);
    if (!existing || time(c.scraped_at) >= time(existing.scraped_at)) byId.set(c.id, c);
  }
  return [...byId.values()];
}

import { describe, expect, it } from "vitest";
import { parseJsonl } from "../src/lib/data/parse";
import { companySchema, contactSchema, type Contact } from "../src/lib/data/schema";
import { dedupeCompanies, mergeContactPair, mergeContacts } from "../src/lib/data/merge";

const contact = (over: Partial<Contact>): Contact => ({
  id: "c1",
  company_id: "co1",
  name: null,
  title: null,
  linkedin_url: null,
  email: null,
  email_confidence: null,
  source_url: null,
  scraped_at: "2026-12-01T00:00:00Z",
  ...over,
});

describe("parseJsonl", () => {
  it("skips malformed lines with a warning and keeps the rest", () => {
    const text = [
      '{"id":"a","name":"A","scraped_at":"2026-12-01T00:00:00Z"}',
      "not json at all",
      "",
      '{"id":"b","scraped_at":"2026-12-01T00:00:00Z"}', // missing name
      '{"id":"c","name":"C","hiring":"yes","scraped_at":"2026-12-01T00:00:00Z"}', // wrong type
      '{"id":"d","name":"D","scraped_at":"not a date"}',
      '{"id":"e","name":"E","scraped_at":"2026-12-02T00:00:00Z","roles_open":["SWE Intern"]}',
    ].join("\n");
    const { records, warnings } = parseJsonl(text, companySchema, "companies.jsonl");
    expect(records.map((r) => r.id)).toEqual(["a", "e"]);
    expect(warnings).toHaveLength(4);
    expect(warnings[0]).toMatch(/companies\.jsonl:2 skipped: invalid JSON/);
    expect(warnings[1]).toMatch(/:4 skipped: name/);
  });

  it("fills missing optional fields with null / []", () => {
    const { records } = parseJsonl(
      '{"id":"a","name":"A","scraped_at":"2026-12-01T00:00:00Z"}\r\n',
      companySchema,
      "x",
    );
    expect(records[0]).toMatchObject({ website: null, hiring: null, roles_open: [] });
  });

  it("rejects unknown email_confidence values", () => {
    const { records, warnings } = parseJsonl(
      '{"id":"a","company_id":"co","email":"a@x.com","email_confidence":"maybe","scraped_at":"2026-12-01T00:00:00Z"}',
      contactSchema,
      "contacts_email.jsonl",
    );
    expect(records).toHaveLength(0);
    expect(warnings[0]).toMatch(/email_confidence/);
  });
});

describe("contact merge", () => {
  it("newer scraped_at wins conflicts; null never overwrites", () => {
    const linkedin = contact({
      title: "Head of Product",
      linkedin_url: "https://li/x",
      scraped_at: "2026-12-03T00:00:00Z",
    });
    const email = contact({
      title: "PM",
      email: "x@co.com",
      email_confidence: "guessed",
      scraped_at: "2026-12-02T00:00:00Z",
    });
    const merged = mergeContactPair(email, linkedin);
    expect(merged.title).toBe("Head of Product");
    expect(merged.linkedin_url).toBe("https://li/x");
    expect(merged.email).toBe("x@co.com");
    expect(merged.email_confidence).toBe("guessed");
    expect(merged.scraped_at).toBe("2026-12-03T00:00:00Z");
  });

  it("keeps email and its confidence together", () => {
    const older = contact({ email: "old@co.com", email_confidence: "verified" });
    const newer = contact({
      email: "new@co.com",
      email_confidence: null,
      scraped_at: "2026-12-05T00:00:00Z",
    });
    const merged = mergeContactPair(older, newer);
    expect(merged.email).toBe("new@co.com");
    expect(merged.email_confidence).toBeNull();
  });

  it("merges across files on id and leaves others alone", () => {
    const out = mergeContacts(
      [contact({ id: "a", name: "A" }), contact({ id: "b", name: "B" })],
      [contact({ id: "a", email: "a@co.com", email_confidence: "verified" })],
    );
    expect(out).toHaveLength(2);
    expect(out.find((c) => c.id === "a")).toMatchObject({ name: "A", email: "a@co.com" });
  });

  it("dedupes companies keeping the newest", () => {
    const base = { website: null, yc_batch: null, one_liner: null, location: null, team_size: null, hiring: null, roles_open: [], source_url: null };
    const out = dedupeCompanies([
      { ...base, id: "x", name: "Old", scraped_at: "2026-12-01T00:00:00Z" },
      { ...base, id: "x", name: "New", scraped_at: "2026-12-02T00:00:00Z" },
    ]);
    expect(out).toEqual([expect.objectContaining({ name: "New" })]);
  });
});

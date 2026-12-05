/**
 * End-to-end over the view models and server actions: real JSONL files in a
 * temp DATA_DIR and a real SQLite file. `next/server` and `next/cache` are
 * stubbed in vitest.config.ts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today } from "../src/lib/outreach/dates";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kindling-views-"));
const dataDir = path.join(dir, "data");
fs.mkdirSync(dataDir);
process.env.DATA_DIR = dataDir;
process.env.TRACKER_DB = path.join(dir, "tracker.db");

const jsonl = (rows: unknown[]) => rows.map((r) => (typeof r === "string" ? r : JSON.stringify(r))).join("\n") + "\n";
const co = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  name: id.toUpperCase(),
  location: "San Francisco, CA, USA",
  hiring: false,
  scraped_at: "2026-12-01T00:00:00Z",
  ...over,
});
const ct = (id: string, company_id: string, over: Record<string, unknown> = {}) => ({
  id,
  company_id,
  name: id,
  title: "Engineer",
  scraped_at: "2026-12-01T00:00:00Z",
  ...over,
});

// BOM at the start of the file, a malformed line, a duplicate id, a very long line.
fs.writeFileSync(
  path.join(dataDir, "companies.jsonl"),
  "﻿" +
    jsonl([
      co("acme", { hiring: true, scraped_at: "2026-12-02T00:00:00Z" }),
      co("beta", { location: "BY, Germany", scraped_at: "2026-12-02T08:00:00+05:00" }), // = 03:00Z
      co("gamma", { location: null, scraped_at: "2026-12-02T01:00:00Z" }),
      '{"id": "broken", ',
      co("acme", { hiring: true, name: "Acme Old", scraped_at: "2026-11-01T00:00:00Z" }),
      co("long", { one_liner: "x".repeat(200_000), location: "Not stated", scraped_at: "2026-11-01T00:00:00Z" }),
    ]),
);
fs.writeFileSync(
  path.join(dataDir, "contacts_linkedin.jsonl"),
  jsonl([
    ct("a-founder", "acme", { title: "Founder" }),
    ct("a-eng", "acme"),
    ct("b-eng", "beta"),
    ct("orphan", "aaa-ghost"), // company not in companies.jsonl
  ]),
);
fs.writeFileSync(
  path.join(dataDir, "contacts_email.jsonl"),
  jsonl([
    ct("a-eng", "acme", { title: null, email: "e@acme.com", email_confidence: "verified", scraped_at: "2026-12-03T00:00:00Z" }),
  ]),
);

type Views = typeof import("../src/lib/views");
type Actions = typeof import("../src/app/actions");
type Repo = typeof import("../src/lib/db/repo");
let views: Views;
let actions: Actions;
let repo: Repo;

beforeAll(async () => {
  views = await import("../src/lib/views");
  actions = await import("../src/app/actions");
  repo = await import("../src/lib/db/repo");
});
afterAll(() => {
  (globalThis as { __trackerDb?: { $client: { close(): void } } }).__trackerDb?.$client.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const TODAY = today();

describe("data loading", () => {
  it("reads /data with a BOM, skips malformed lines, dedupes, warns about orphans", async () => {
    const s = await views.getDataStatus();
    expect(s.source).toBe("data");
    expect(s.companies).toBe(4); // acme, beta, gamma, long
    expect(s.contacts).toBe(4);
    expect(s.warnings.some((w) => /companies\.jsonl:4 skipped/.test(w))).toBe(true);
    expect(s.warnings.some((w) => /1 contact\(s\) reference a company_id/.test(w))).toBe(true);
    expect(s.warnings.filter((w) => /companies\.jsonl:1/.test(w))).toEqual([]); // BOM line is fine
  });
});

describe("queue", () => {
  it("includes orphan contacts (company null) after contacts of known companies", async () => {
    const { items, total } = await views.getQueue(10);
    expect(total).toBe(4);
    expect(items.map((i) => i.contact.id)).toEqual(["a-founder", "a-eng", "b-eng", "orphan"]);
    expect(items[3].company).toBeNull();
    expect(items[1].contact).toMatchObject({ title: "Engineer", email: "e@acme.com" }); // null didn't overwrite
  });
});

describe("company + city pages", () => {
  it("company page works for a company missing from companies.jsonl", async () => {
    const d = await views.getCompanyDetail("aaa-ghost");
    expect(d?.company).toBeNull();
    expect(d?.contacts.map((c) => c.contact.id)).toEqual(["orphan"]);
    expect(d?.cities).toEqual([{ slug: "unknown", label: "Unknown location" }]);
    expect(await views.getCompanyDetail("nope")).toBeNull();
  });

  it("groups cities, with Unknown last", async () => {
    const cities = await views.getCities();
    expect(cities.map((c) => c.city.label)).toEqual(["Germany", "San Francisco", "Unknown location"]);
    expect(await views.getCity("unknown")).toMatchObject({ count: 2, contacts: 0 });
    expect(await views.getCity("nowhere")).toBeNull();
    const sf = await views.getCityContacts("san-francisco", { q: "", status: "all", page: 1 });
    expect(sf.rows.map((r) => r.contact.id)).toEqual(["a-eng", "a-founder"]);
  });

  it("sorts 'recent' by instant, not by string, across time zones", async () => {
    const q = views.parseCompanyQuery({ sort: "recent" });
    const { rows } = await views.getCompanies(q);
    expect(rows.map((r) => r.company.id)).toEqual(["beta", "gamma", "acme", "long"]);
  });
});

describe("actions + dashboard + today", () => {
  it("validates input", async () => {
    expect(await actions.snooze("a-eng", Number.NaN)).toEqual({ ok: false, error: "Invalid number of days" });
    expect(await actions.markContacted("does-not-exist")).toMatchObject({ ok: false });
    expect(await actions.setStatus("a-eng", "bogus")).toMatchObject({ ok: false });
    const bad = await actions.updateOutreach({
      contactId: "a-eng", status: "contacted", contactedOn: "2026-02-31", nextFollowUp: "", notes: "",
    });
    expect(bad).toMatchObject({ ok: false });
    const wrongType = await actions.updateOutreach({
      contactId: "a-eng", status: "contacted", contactedOn: "", nextFollowUp: "", notes: 42 as unknown as string,
    });
    expect(wrongType).toMatchObject({ ok: false });
    expect(repo.getOutreach("a-eng")).toBeNull(); // nothing was written
  });

  it("markContacted never resets someone already further along", async () => {
    expect(await actions.markContacted("a-founder")).toEqual({ ok: true });
    expect(await actions.setStatus("a-founder", "replied")).toEqual({ ok: true });
    expect(await actions.markContacted("a-founder")).toEqual({ ok: true });
    expect(repo.getOutreach("a-founder")).toMatchObject({ status: "replied", repliedOn: TODAY });
  });

  it("dashboard ignores vanished contacts when counting 'not contacted'", async () => {
    // A tracking row for a contact that's no longer in /data.
    repo.saveOutreach({ contactId: "gone", companyId: "acme" }, { status: "contacted", contactedOn: TODAY });
    const { stats } = await views.getDashboard();
    expect(stats.contacted).toBe(2); // a-founder + gone (you did contact them)
    expect(stats.replied).toBe(1);
    expect(stats.byStatus.not_contacted).toBe(3); // 4 scraped - a-founder
    expect(stats.week.sent).toBe(2);
  });

  it("today view handles vanished contacts and orphan companies", async () => {
    repo.saveOutreach({ contactId: "gone", companyId: "acme" }, { status: "contacted", nextFollowUp: addDays(TODAY, -2) });
    expect(await actions.updateOutreach({
      contactId: "orphan", status: "contacted", contactedOn: addDays(TODAY, -6), nextFollowUp: "", notes: "",
    })).toEqual({ ok: true });
    expect(repo.getOutreach("orphan")?.nextFollowUp).toBe(addDays(TODAY, -1)); // default 5 days after contact

    const t = await views.getToday();
    expect(t.overdue.map((i) => i.record.contactId)).toEqual(["gone", "orphan"]);
    expect(t.overdue[0]).toMatchObject({ contact: null, company: { id: "acme" } });
    expect(t.overdue[1].contact?.id).toBe("orphan");
    expect(t.overdue[1].company).toBeNull();

    // Actions still work on a contact that's gone from /data.
    expect(await actions.snooze("gone", 3)).toEqual({ ok: true });
    expect(repo.getOutreach("gone")?.nextFollowUp).toBe(addDays(TODAY, 3));
    expect((await views.getDashboard()).dueCount).toBe(1);
  });
});

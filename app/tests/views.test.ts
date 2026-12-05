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

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "internsync-views-"));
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
      co("acme", {
        hiring: true,
        scraped_at: "2026-12-02T00:00:00Z",
        roles_open: ["Software Engineering Intern", "Account Executive", "Founding Engineer", "Founding Engineer"],
      }),
      co("beta", {
        location: "BY, Germany",
        scraped_at: "2026-12-02T08:00:00+05:00", // = 03:00Z
        roles_open: ["AI Research Intern", "Forward Deployed Engineer"],
      }),
      co("gamma", { location: null, scraped_at: "2026-12-02T01:00:00Z", roles_open: ["Senior Product Manager"] }),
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

describe("role sections", () => {
  const ids = (rows: { company: { id: string } }[]) => rows.map((r) => r.company.id).sort();
  const titles = (roles: { title: string }[]) => roles.map((r) => r.title);

  it("parses ?role= and ?intern=", () => {
    expect(views.parseCompanyQuery({})).toMatchObject({ role: "", intern: false });
    expect(views.parseCompanyQuery({ role: "engineering:ai_ml", intern: "1" })).toMatchObject({
      role: "engineering:ai_ml",
      intern: true,
    });
    expect(views.parseCompanyQuery({ role: "engineering:sales", intern: "0" })).toMatchObject({ role: "", intern: false });
  });

  it("classifies, dedupes and sorts each company's roles", async () => {
    const { rows } = await views.getCompanies(views.parseCompanyQuery({}));
    const acme = rows.find((r) => r.company.id === "acme")!;
    expect(titles(acme.roles)).toEqual(["Founding Engineer", "Software Engineering Intern", "Account Executive"]);
    expect(acme.matchedRoles).toEqual(acme.roles);
    expect(acme.roles[1]).toEqual({
      title: "Software Engineering Intern",
      category: "engineering",
      sub: "software",
      intern: true,
    });
    expect(rows.find((r) => r.company.id === "long")!.roles).toEqual([]);
    expect((await views.getCompanyDetail("beta"))?.roles.map((r) => r.sub)).toEqual(["forward_deployed", "ai_ml"]);
  });

  it("filters companies by role section, sub-section and intern", async () => {
    const get = (sp: Record<string, string>) => views.getCompanies(views.parseCompanyQuery(sp));
    const eng = await get({ role: "engineering" });
    expect(ids(eng.rows)).toEqual(["acme", "beta"]);
    expect(titles(eng.rows.find((r) => r.company.id === "acme")!.matchedRoles)).toEqual([
      "Founding Engineer",
      "Software Engineering Intern",
    ]);
    expect(ids((await get({ role: "engineering:ai_ml" })).rows)).toEqual(["beta"]);
    expect(ids((await get({ role: "product" })).rows)).toEqual(["gamma"]);
    expect(ids((await get({ role: "design" })).rows)).toEqual([]);

    const engInterns = await get({ role: "engineering", intern: "1" });
    expect(ids(engInterns.rows)).toEqual(["acme", "beta"]);
    expect(titles(engInterns.rows.find((r) => r.company.id === "beta")!.matchedRoles)).toEqual(["AI Research Intern"]);
    expect(ids((await get({ role: "engineering:forward_deployed", intern: "1" })).rows)).toEqual([]);
    expect(ids((await get({ intern: "1" })).rows)).toEqual(["acme", "beta"]);
    expect(ids((await get({ role: "gtm", intern: "1" })).rows)).toEqual([]);

    // Role filter combines with city and search; search still matches role text.
    expect(ids((await get({ role: "engineering", city: "san-francisco" })).rows)).toEqual(["acme"]);
    expect(ids((await get({ q: "forward deployed" })).rows)).toEqual(["beta"]);
    // Bogus filter = no filter.
    expect((await get({ role: "bogus" })).total).toBe(4);
  });

  it("role facets follow the city scope and ignore the role filter", async () => {
    const { facets } = await views.getCompanies(views.parseCompanyQuery({ city: "san-francisco", role: "product" }));
    expect(facets.roles.map((f) => f.id)).toEqual(["engineering", "product", "design", "gtm", "operations", "other"]);
    const eng = facets.roles[0];
    expect(eng).toMatchObject({ label: "Engineering", companies: 1, roles: 2, interns: 1 });
    expect(eng.subs).toEqual([
      { id: "software", label: "Software", companies: 1, roles: 2 },
      { id: "forward_deployed", label: "Forward Deployed & Solutions", companies: 0, roles: 0 },
      { id: "ai_ml", label: "AI/ML & Research", companies: 0, roles: 0 },
      { id: "hardware", label: "Hardware", companies: 0, roles: 0 },
    ]);
    expect(facets.roles.find((f) => f.id === "gtm")).toMatchObject({ companies: 1, roles: 1, interns: 0 });
    expect(facets.roles.find((f) => f.id === "product")).toMatchObject({ companies: 0, roles: 0 });

    const all = (await views.getCompanies(views.parseCompanyQuery({}))).facets.roles;
    expect(all[0]).toMatchObject({ companies: 2, roles: 4, interns: 2 });
    // Companies without a known city are in the "unknown" section.
    const unknown = (await views.getCompanies(views.parseCompanyQuery({ city: "unknown" }))).facets.roles;
    expect(unknown.find((f) => f.id === "product")).toMatchObject({ companies: 1, roles: 1 });
  });

  it("getRoleSections counts everywhere or inside one city", async () => {
    const all = await views.getRoleSections();
    expect(all.totalRoles).toBe(6);
    expect(all.totalInterns).toBe(2);
    expect(all.sections.map((s) => [s.id, s.companies, s.roles])).toEqual([
      ["engineering", 2, 4],
      ["product", 1, 1],
      ["design", 0, 0],
      ["gtm", 1, 1],
      ["operations", 0, 0],
      ["other", 0, 0],
    ]);
    const germany = (await views.getCities()).find((c) => c.city.label === "Germany")!.city.slug;
    const de = await views.getRoleSections(germany);
    expect(de.totalRoles).toBe(2);
    expect(de.totalInterns).toBe(1);
    expect(de.sections[0].subs.map((s) => s.roles)).toEqual([0, 1, 1, 0]);
    expect((await views.getRoleSections("nowhere")).totalRoles).toBe(0);
  });

  it("classifies and filters a city's contacts by title", async () => {
    const opts = { q: "", status: "all" as const, page: 1 };
    const sf = await views.getCityContacts("san-francisco", opts);
    expect(sf.rows.map((r) => [r.contact.id, r.role?.category])).toEqual([
      ["a-eng", "engineering"],
      ["a-founder", "operations"], // founders → Operations & Business
    ]);
    expect(sf.roleFacets.map((f) => [f.id, f.count])).toEqual([
      ["engineering", 1],
      ["product", 0],
      ["design", 0],
      ["gtm", 0],
      ["operations", 1],
      ["other", 0],
    ]);
    const eng = await views.getCityContacts("san-francisco", { ...opts, role: "engineering:software" });
    expect(eng.rows.map((r) => r.contact.id)).toEqual(["a-eng"]);
    expect(eng.total).toBe(1);
    expect(eng.roleFacets.find((f) => f.id === "operations")?.count).toBe(1); // facets ignore the filter
    const ops = await views.getCityContacts("san-francisco", { ...opts, role: "operations" });
    expect(ops.rows.map((r) => r.contact.id)).toEqual(["a-founder"]);
    expect((await views.getCityContacts("san-francisco", { ...opts, role: "design" })).total).toBe(0);
    expect((await views.getCityContacts("san-francisco", { ...opts, role: "junk" })).total).toBe(2);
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

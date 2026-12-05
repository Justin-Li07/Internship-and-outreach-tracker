import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ROLE_CATEGORIES,
  classifyContactTitle,
  classifyRole,
  classifyRoles,
  matchesRoleFilter,
  parseRoleFilter,
  roleFilterLabel,
} from "../src/lib/data/roles";

const cases: [title: string, filter: string, intern: boolean][] = [
  ["Software Engineering Intern", "engineering:software", true],
  ["Founding Engineer", "engineering:software", false],
  ["Forward Deployed Engineer", "engineering:forward_deployed", false],
  ["MTS - Founding Research Engineer", "engineering:ai_ml", false],
  ["Founding GTM", "gtm:growth", false],
  ["Founding Account Executive", "gtm:sales", false],
  ["GTM Engineer", "gtm:growth", false],
  ["Growth & Operations Intern", "gtm:growth", true],
  ["Chief of Staff", "operations:operations", false],
  ["Founding Product Engineer", "engineering:software", false],
  ["Senior Product Manager", "product:product_management", false],
  ["Design Engineer", "engineering:software", false],
  ["Senior Brand Designer", "design:design", false],
  ["Open Application", "other:other", false],
  ["Summer Intern 2027", "other:other", true],
  ["PCB Layout Team Lead", "engineering:hardware", false],
  ["Research Intern (Summer 2026)", "engineering:ai_ml", true],
  ["Biosignal ML Engineer / Data Scientist", "engineering:ai_ml", false],
  ["Solution Engineer - Integrations Focus", "engineering:forward_deployed", false],
  ["Field Engineer, Data Collection Operations", "engineering:forward_deployed", false],
  ["Business Developer", "gtm:sales", false],
  ["Head of Talent", "operations:operations", false],
  ["Customer Success Manager", "gtm:customer_success", false],
  ["Clinical Research Coordinator", "other:other", false],
  ["Senior Exploration Geologist", "other:other", false],
  // Head noun beats qualifiers, and vice versa.
  ["Software Engineer, Financial Platform", "engineering:software", false],
  ["Machine Learning Engineer, Underwriting", "engineering:ai_ml", false],
  ["Machine Learning Engineer, Growth", "engineering:ai_ml", false],
  ["Account Executive, AI", "gtm:sales", false],
  ["Product Designer", "design:design", false],
  ["Mechanical Design Engineer (Internship or New Grad)", "engineering:hardware", true],
  ["Technical Recruiter", "operations:operations", false],
  ["Developer Marketing Intern", "gtm:marketing", true],
  ["Avionics Intern (Winter 2027)", "engineering:hardware", true],
  ["Product Marketing Manager", "gtm:marketing", false],
  ["Field Engineering Co-Op", "engineering:forward_deployed", true],
  ["Entrepreneur in Residence", "operations:operations", false],
  ["GTM Recruiter", "operations:operations", false],
  ["Software Engineer, Intern - Campus Recruiting 2027", "engineering:software", true],
];

describe("classifyRole", () => {
  it.each(cases)("%s → %s", (title, filter, intern) => {
    const r = classifyRole(title);
    expect(`${r.category}:${r.sub}`).toBe(filter);
    expect(r.intern).toBe(intern);
    expect(r.title).toBe(title);
  });

  it("only returns ids from ROLE_CATEGORIES", () => {
    const valid = new Set(ROLE_CATEGORIES.flatMap((c) => c.subs.map((s) => `${c.id}:${s.id}`)));
    for (const [title] of cases) {
      const r = classifyRole(title);
      expect(valid.has(`${r.category}:${r.sub}`)).toBe(true);
    }
    expect(classifyRole("")).toMatchObject({ category: "other", sub: "other", intern: false });
  });

  it("keeps the 'other' share low on the real scraped titles", () => {
    const file = path.resolve(__dirname, "..", "..", "data", "companies.jsonl");
    if (!fs.existsSync(file)) return; // no scraped data in this checkout
    const titles = new Set<string>();
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      try {
        const c = JSON.parse(line) as { roles_open?: unknown };
        if (Array.isArray(c.roles_open)) for (const t of c.roles_open) if (typeof t === "string" && t.trim()) titles.add(t.trim());
      } catch {
        // malformed lines are the loader's problem
      }
    }
    if (titles.size === 0) return;
    const other = [...titles].filter((t) => classifyRole(t).category === "other");
    const share = other.length / titles.size;
    process.stdout.write(`[roles] ${other.length}/${titles.size} distinct titles (${(share * 100).toFixed(1)}%) classified as "other"\n`);
    expect(share).toBeLessThan(0.15);
  });
});

describe("classifyContactTitle", () => {
  it.each([
    ["Co-founder & CEO", "operations:operations"],
    ["Founder", "operations:operations"],
    ["Founder and COO", "operations:operations"],
    ["Co-Founder and CTO", "engineering:software"],
    ["CTO", "engineering:software"],
    ["Co-founder, Head of AI", "engineering:ai_ml"],
    ["Co-founder and Product Designer", "design:design"],
    ["Co-founder & CPO", "product:product_management"],
    ["Founder and CMO", "gtm:marketing"],
    ["Head of Growth", "gtm:growth"],
    ["Founding Engineer", "engineering:software"],
    ["Engineer", "engineering:software"],
  ])("%s → %s", (title, filter) => {
    const r = classifyContactTitle(title);
    expect(`${r.category}:${r.sub}`).toBe(filter);
  });
});

describe("role filters", () => {
  it("parses ?role= and rejects junk", () => {
    expect(parseRoleFilter("")).toBe("");
    expect(parseRoleFilter(undefined)).toBe("");
    expect(parseRoleFilter("engineering")).toBe("engineering");
    expect(parseRoleFilter("engineering:")).toBe("engineering");
    expect(parseRoleFilter("engineering:ai_ml")).toBe("engineering:ai_ml");
    expect(parseRoleFilter("engineering:sales")).toBe("");
    expect(parseRoleFilter("nope")).toBe("");
    expect(parseRoleFilter("gtm:sales:x")).toBe("");
  });

  it("matches by category or category:sub", () => {
    const r = classifyRole("Sales Development Representative");
    expect(matchesRoleFilter(r, "")).toBe(true);
    expect(matchesRoleFilter(r, "gtm")).toBe(true);
    expect(matchesRoleFilter(r, "gtm:sales")).toBe(true);
    expect(matchesRoleFilter(r, "gtm:marketing")).toBe(false);
    expect(matchesRoleFilter(r, "engineering")).toBe(false);
    expect(roleFilterLabel("gtm:sales")).toBe("GTM & Growth · Sales");
  });

  it("classifyRoles dedupes, drops blanks and sorts by section then title", () => {
    const roles = classifyRoles(["Head of Sales", " ", "Software Engineer", "software engineer", "AI Engineer", "Brand Designer"]);
    expect(roles.map((r) => r.title)).toEqual(["Software Engineer", "AI Engineer", "Brand Designer", "Head of Sales"]);
  });
});

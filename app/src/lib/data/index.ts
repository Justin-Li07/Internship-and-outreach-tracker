import "server-only";
import fs from "node:fs";
import path from "node:path";
import { companySchema, contactSchema, type Company, type Contact } from "./schema";
import { parseJsonl } from "./parse";
import { dedupeCompanies, mergeContacts } from "./merge";
import { citiesFor, type City } from "./locations";
import { classifyContactTitle, classifyRoles, type ClassifiedRole } from "./roles";

export type { Company, Contact } from "./schema";
export type { City } from "./locations";
export type { ClassifiedRole, RoleCategoryId, RoleSubId, RoleFilter } from "./roles";

const FILES = {
  companies: "companies.jsonl",
  linkedin: "contacts_linkedin.jsonl",
  email: "contacts_email.jsonl",
} as const;

export interface ScrapedData {
  companies: Company[];
  contacts: Contact[];
  companiesById: Map<string, Company>;
  contactsById: Map<string, Contact>;
  contactsByCompany: Map<string, Contact[]>;
  /** City sections each company belongs to (normalized from `location`). */
  citiesByCompany: Map<string, City[]>;
  /** Each company's `roles_open`, classified into role sections (sorted, deduped). */
  rolesByCompany: Map<string, ClassifiedRole[]>;
  /** Each contact's `title`, classified (null when the title is missing). */
  rolesByContact: Map<string, ClassifiedRole | null>;
  warnings: string[];
  source: "data" | "fixtures";
  dir: string;
  loadedAt: string;
}

/** /data lives next to /app. Override with DATA_DIR if needed. */
export function dataDir() {
  return process.env.DATA_DIR
    ? path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "..", "data");
}

const fixturesDir = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), "fixtures");

function readIfExists(file: string): string | null {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/** Cheap fingerprint of the files so we only re-parse when something changed. */
function signature(dir: string): string {
  return Object.values(FILES)
    .map((f) => {
      try {
        const s = fs.statSync(path.join(dir, f));
        return `${f}:${s.size}:${s.mtimeMs}`;
      } catch {
        return `${f}:missing`;
      }
    })
    .join("|");
}

/**
 * Runs on every request, so stat first and only read small files (a file of
 * just whitespace or a BOM still counts as empty). Big files are never read here.
 */
function hasRealData(dir: string): boolean {
  return Object.values(FILES).some((f) => {
    const file = path.join(dir, f);
    let size: number;
    try {
      size = fs.statSync(file).size;
    } catch {
      return false;
    }
    if (size === 0) return false;
    if (size > 4096) return true;
    return (readIfExists(file) ?? "").trim().length > 0;
  });
}

function load(dir: string, source: ScrapedData["source"]): ScrapedData {
  const warnings: string[] = [];
  const read = <T>(file: string, parse: (text: string) => { records: T[]; warnings: string[] }) => {
    const text = readIfExists(path.join(dir, file));
    if (text == null) return [];
    const r = parse(text);
    warnings.push(...r.warnings);
    return r.records;
  };

  const companies = dedupeCompanies(
    read(FILES.companies, (t) => parseJsonl(t, companySchema, FILES.companies)),
  );
  const contacts = mergeContacts(
    read(FILES.linkedin, (t) => parseJsonl(t, contactSchema, FILES.linkedin)),
    read(FILES.email, (t) => parseJsonl(t, contactSchema, FILES.email)),
  );

  const companiesById = new Map(companies.map((c) => [c.id, c]));
  const contactsById = new Map(contacts.map((c) => [c.id, c]));
  const citiesByCompany = new Map(companies.map((c) => [c.id, citiesFor(c.location)]));
  const rolesByCompany = new Map(companies.map((c) => [c.id, classifyRoles(c.roles_open)]));
  const rolesByContact = new Map(
    contacts.map((c) => [c.id, c.title?.trim() ? classifyContactTitle(c.title.trim()) : null]),
  );
  const contactsByCompany = new Map<string, Contact[]>();
  let orphans = 0;
  for (const c of contacts) {
    if (!companiesById.has(c.company_id)) orphans++;
    const list = contactsByCompany.get(c.company_id) ?? [];
    list.push(c);
    contactsByCompany.set(c.company_id, list);
  }
  if (orphans > 0) {
    warnings.push(`${orphans} contact(s) reference a company_id not found in ${FILES.companies}`);
  }

  for (const w of warnings) console.warn(`[data] ${w}`);

  return {
    companies,
    contacts,
    companiesById,
    contactsById,
    contactsByCompany,
    citiesByCompany,
    rolesByCompany,
    rolesByContact,
    warnings,
    source,
    dir,
    loadedAt: new Date().toISOString(),
  };
}

let cache: { key: string; data: ScrapedData } | null = null;

/**
 * Read scraped data. Re-parses automatically when any /data file changes;
 * falls back to /app/fixtures when /data is missing or empty.
 */
export function getScrapedData(): ScrapedData {
  const real = dataDir();
  const useReal = hasRealData(real);
  const dir = useReal ? real : fixturesDir();
  const key = `${dir}#${signature(dir)}`;
  if (cache?.key === key) return cache.data;
  const data = load(dir, useReal ? "data" : "fixtures");
  cache = { key, data };
  return data;
}

/** Force a full re-read on the next call (the "Sync" button). */
export function clearScrapedDataCache() {
  cache = null;
}

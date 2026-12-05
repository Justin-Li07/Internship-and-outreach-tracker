import "server-only";
import { connection } from "next/server";
import { getScrapedData, type City, type Company, type Contact } from "./data";
import { UNKNOWN_CITY } from "./data/locations";
import {
  ROLE_CATEGORIES,
  matchesRoleFilter,
  parseRoleFilter,
  type ClassifiedRole,
  type RoleCategoryId,
  type RoleFilter,
  type RoleSubId,
} from "./data/roles";
import { getAllOutreach, getGoal } from "./db/repo";
import {
  buildQueue,
  companyStatus,
  compareText,
  dashboardStats,
  dueFollowUps,
  isDue,
  type OutreachRecord,
} from "./outreach/logic";
import { PROGRESS_RANK, isStatus, type Status } from "./outreach/status";
import { today } from "./outreach/dates";

/**
 * View-model builders for each page. Everything is computed server-side so
 * the browser only receives one page of rows, however big /data gets.
 */

export const PAGE_SIZE = 30;

/** Call first in every page: data must be read per request, not at build time. */
async function load() {
  await connection();
  return { data: getScrapedData(), outreach: getAllOutreach(), todayIso: today() };
}

export async function getDataStatus() {
  await connection();
  const d = getScrapedData();
  return {
    source: d.source,
    warnings: d.warnings,
    companies: d.companies.length,
    contacts: d.contacts.length,
    loadedAt: d.loadedAt,
  };
}

/* ---------- Dashboard ---------- */

export async function getDashboard() {
  const { data, outreach, todayIso } = await load();
  const stats = dashboardStats([...outreach.values()], data.contactsById, todayIso);
  let dueCount = 0;
  for (const r of outreach.values()) if (isDue(r, todayIso)) dueCount++;
  return { stats, goal: getGoal(), dueCount };
}

/* ---------- Companies list ---------- */

export type Sort = "name" | "batch" | "contacts" | "status" | "recent";
export type HiringFilter = "all" | "yes" | "no";

export interface CompanyQuery {
  q: string;
  batch: string;
  city: string; // city slug
  hiring: HiringFilter;
  status: Status | "all";
  sort: Sort;
  page: number;
  /** "" (all), a category id ("engineering") or "category:sub" ("engineering:ai_ml"). */
  role: RoleFilter;
  /** Only companies with an intern posting (matching `role`, if set). */
  intern: boolean;
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseCompanyQuery(sp: Params): CompanyQuery {
  const sort = one(sp.sort);
  const hiring = one(sp.hiring);
  const status = one(sp.status);
  const page = Number.parseInt(one(sp.page), 10);
  const intern = one(sp.intern).toLowerCase();
  return {
    q: one(sp.q).trim().slice(0, 100),
    batch: one(sp.batch),
    city: one(sp.city),
    hiring: hiring === "yes" || hiring === "no" ? hiring : "all",
    status: isStatus(status) ? status : "all",
    sort: (["name", "batch", "contacts", "status", "recent"] as const).includes(sort as Sort)
      ? (sort as Sort)
      : "recent",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    role: parseRoleFilter(one(sp.role)),
    intern: intern === "1" || intern === "true" || intern === "yes",
  };
}

/** YC batches: W25 < X25 (spring) < S25 < F25. Newest first when sorted desc. */
function batchKey(batch: string | null): number {
  if (!batch) return -1;
  const m = /^([WXSF])(\d{2})$/i.exec(batch.trim()) ?? /^(winter|spring|summer|fall)\s*(\d{4})$/i.exec(batch.trim());
  if (!m) return 0;
  const season = { w: 1, winter: 1, x: 2, spring: 2, s: 3, summer: 3, f: 4, fall: 4 }[m[1].toLowerCase()] ?? 0;
  const year = Number(m[2]) % 100;
  return year * 10 + season;
}

export interface CompanyRow {
  company: Company;
  contactCount: number;
  status: Status;
  dueCount: number;
  cities: City[];
  /** All of the company's open roles, classified, in ROLE_CATEGORIES order then title. */
  roles: ClassifiedRole[];
  /** The roles matching the current role/intern filter (= `roles` with no filter). */
  matchedRoles: ClassifiedRole[];
}

/** Roles matching a role filter and (optionally) intern-only. */
function matchRoles(roles: ClassifiedRole[], role: RoleFilter, intern: boolean): ClassifiedRole[] {
  if (!role && !intern) return roles;
  return roles.filter((r) => matchesRoleFilter(r, role) && (!intern || r.intern));
}

export async function getCompanies(query: CompanyQuery) {
  const { data, outreach, todayIso } = await load();
  const q = query.q.toLowerCase();
  // Older callers may build a CompanyQuery by hand without these.
  const roleFilter = parseRoleFilter(query.role);
  const internOnly = query.intern === true;

  let rows: CompanyRow[] = data.companies.map((company) => {
    const contacts = data.contactsByCompany.get(company.id) ?? [];
    const ids = contacts.map((c) => c.id);
    const roles = data.rolesByCompany.get(company.id) ?? [];
    return {
      roles,
      matchedRoles: matchRoles(roles, roleFilter, internOnly),
      company,
      contactCount: contacts.length,
      status: companyStatus(ids, outreach),
      cities: data.citiesByCompany.get(company.id) ?? [UNKNOWN_CITY],
      dueCount: ids.filter((id) => isDue(outreach.get(id), todayIso)).length,
    };
  });

  rows = rows.filter(({ company: c, status, cities, matchedRoles }) => {
    if ((roleFilter || internOnly) && matchedRoles.length === 0) return false;
    if (query.batch && c.yc_batch !== query.batch) return false;
    if (query.city && !cities.some((x) => x.slug === query.city)) return false;
    if (query.hiring === "yes" && c.hiring !== true) return false;
    if (query.hiring === "no" && c.hiring === true) return false;
    if (query.status !== "all" && status !== query.status) return false;
    if (q) {
      const hay = [c.name, c.one_liner, c.location, c.yc_batch, ...c.roles_open]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const byName = (a: CompanyRow, b: CompanyRow) => compareText(a.company.name, b.company.name);
  // scraped_at strings may use different offsets ("Z" vs "-05:00"), so compare as instants.
  const scrapedMs = new Map(rows.map((r) => [r.company.id, Date.parse(r.company.scraped_at)]));
  const sorters: Record<Sort, (a: CompanyRow, b: CompanyRow) => number> = {
    name: byName,
    batch: (a, b) => batchKey(b.company.yc_batch) - batchKey(a.company.yc_batch) || byName(a, b),
    contacts: (a, b) => b.contactCount - a.contactCount || byName(a, b),
    status: (a, b) => PROGRESS_RANK[b.status] - PROGRESS_RANK[a.status] || byName(a, b),
    recent: (a, b) => scrapedMs.get(b.company.id)! - scrapedMs.get(a.company.id)! || byName(a, b),
  };
  rows.sort(sorters[query.sort]);

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pages);
  return {
    rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total,
    page,
    pages,
    facets: {
      ...facets(data.companies, data.citiesByCompany),
      roles: roleFacets(data.companies, data.rolesByCompany, data.citiesByCompany, query.city),
    },
  };
}

/* ---------- Role sections ---------- */

export interface RoleFacet {
  id: RoleCategoryId;
  label: string;
  emoji: string;
  companies: number; // companies with ≥1 role in this category
  roles: number; // number of role postings in this category
  interns: number; // intern postings in this category
  subs: { id: RoleSubId; label: string; companies: number; roles: number }[]; // ROLE_CATEGORIES order, zero counts included
}

/** Role-section counts over the companies in a city (or everywhere with no city). */
function roleFacets(
  companies: Company[],
  rolesByCompany: Map<string, ClassifiedRole[]>,
  citiesByCompany: Map<string, City[]>,
  citySlug?: string,
): RoleFacet[] {
  const out: RoleFacet[] = ROLE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    emoji: c.emoji,
    companies: 0,
    roles: 0,
    interns: 0,
    subs: c.subs.map((s) => ({ id: s.id, label: s.label, companies: 0, roles: 0 })),
  }));
  const byId = new Map(out.map((f) => [f.id as string, f]));
  for (const company of companies) {
    if (citySlug && !(citiesByCompany.get(company.id) ?? [UNKNOWN_CITY]).some((c) => c.slug === citySlug)) continue;
    const seenCat = new Set<string>();
    const seenSub = new Set<string>();
    for (const r of rolesByCompany.get(company.id) ?? []) {
      const f = byId.get(r.category)!;
      const sub = f.subs.find((s) => s.id === r.sub)!;
      f.roles++;
      sub.roles++;
      if (r.intern) f.interns++;
      if (!seenCat.has(r.category)) {
        seenCat.add(r.category);
        f.companies++;
      }
      if (!seenSub.has(r.sub)) {
        seenSub.add(r.sub);
        sub.companies++;
      }
    }
  }
  return out;
}

/** Role sections (with counts) for the home "Roles" grid, optionally inside one city. */
export async function getRoleSections(
  citySlug?: string,
): Promise<{ sections: RoleFacet[]; totalRoles: number; totalInterns: number }> {
  const { data } = await load();
  const sections = roleFacets(data.companies, data.rolesByCompany, data.citiesByCompany, citySlug || undefined);
  return {
    sections,
    totalRoles: sections.reduce((n, s) => n + s.roles, 0),
    totalInterns: sections.reduce((n, s) => n + s.interns, 0),
  };
}

function facets(companies: Company[], citiesByCompany: Map<string, City[]>) {
  const batches = [...new Set(companies.map((c) => c.yc_batch).filter((b): b is string => !!b))].sort(
    (a, b) => batchKey(b) - batchKey(a) || compareText(a, b),
  );
  const cities = new Map<string, { city: City; count: number }>();
  for (const c of companies) {
    for (const city of citiesByCompany.get(c.id) ?? []) {
      const e = cities.get(city.slug) ?? { city, count: 0 };
      e.count++;
      cities.set(city.slug, e);
    }
  }
  return { batches, cities: sortCities([...cities.values()]) };
}

/** Biggest sections first; "Unknown location" always last. */
function sortCities<T extends { city: City; count: number }>(list: T[]): T[] {
  return list.sort(
    (a, b) =>
      Number(a.city.slug === UNKNOWN_CITY.slug) - Number(b.city.slug === UNKNOWN_CITY.slug) ||
      b.count - a.count ||
      compareText(a.city.label, b.city.label),
  );
}

/* ---------- City sections ---------- */

export interface CitySummary {
  city: City;
  count: number; // companies
  hiring: number;
  contacts: number;
  contacted: number;
}

export async function getCities(): Promise<CitySummary[]> {
  const { data, outreach } = await load();
  const map = new Map<string, CitySummary>();
  for (const company of data.companies) {
    const contacts = data.contactsByCompany.get(company.id) ?? [];
    for (const city of data.citiesByCompany.get(company.id) ?? []) {
      const e = map.get(city.slug) ?? { city, count: 0, hiring: 0, contacts: 0, contacted: 0 };
      e.count++;
      if (company.hiring === true) e.hiring++;
      e.contacts += contacts.length;
      e.contacted += contacts.filter(
        (c) => (outreach.get(c.id)?.status ?? "not_contacted") !== "not_contacted",
      ).length;
      map.set(city.slug, e);
    }
  }
  return sortCities([...map.values()]);
}

export async function getCity(slug: string): Promise<CitySummary | null> {
  return (await getCities()).find((c) => c.city.slug === slug) ?? null;
}

export interface ContactRow {
  contact: Contact;
  company: Company;
  outreach: OutreachRecord | null;
  /** The contact's title, classified (null when there is no title). */
  role: ClassifiedRole | null;
}

/** The Contacts subsection of a city: everyone at companies in that city. */
export async function getCityContacts(
  slug: string,
  opts: { q: string; status: Status | "all"; page: number; role?: RoleFilter },
) {
  const { data, outreach } = await load();
  const q = opts.q.toLowerCase();
  const roleFilter = parseRoleFilter(opts.role);
  let rows: ContactRow[] = [];
  for (const company of data.companies) {
    if (!data.citiesByCompany.get(company.id)?.some((c) => c.slug === slug)) continue;
    for (const contact of data.contactsByCompany.get(company.id) ?? []) {
      rows.push({
        contact,
        company,
        outreach: outreach.get(contact.id) ?? null,
        role: data.rolesByContact.get(contact.id) ?? null,
      });
    }
  }
  // Contacts per role section in this city (before any filter).
  const roleFacets = ROLE_CATEGORIES.map((c) => ({
    id: c.id as RoleCategoryId,
    label: c.label as string,
    count: rows.filter((r) => r.role?.category === c.id).length,
  }));
  rows = rows.filter(({ contact, company, outreach: o, role }) => {
    if (roleFilter && !(role && matchesRoleFilter(role, roleFilter))) return false;
    if (opts.status !== "all" && (o?.status ?? "not_contacted") !== opts.status) return false;
    if (q) {
      const hay = [contact.name, contact.title, contact.email, company.name].filter(Boolean).join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  rows.sort(
    (a, b) =>
      compareText(a.company.name, b.company.name) ||
      compareText(a.contact.name ?? "", b.contact.name ?? ""),
  );
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(opts.page, pages);
  return { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages, roleFacets };
}

/* ---------- Company page ---------- */

export async function getCompanyDetail(id: string) {
  const { data, outreach } = await load();
  const company = data.companiesById.get(id);
  const contacts = data.contactsByCompany.get(id) ?? [];
  if (!company && contacts.length === 0) return null;
  return {
    company: company ?? null,
    cities: data.citiesByCompany.get(id) ?? [UNKNOWN_CITY],
    roles: data.rolesByCompany.get(id) ?? [],
    contacts: contacts
      .map((contact) => ({
        contact,
        outreach: outreach.get(contact.id) ?? null,
        role: data.rolesByContact.get(contact.id) ?? null,
      }))
      .sort(
        (a, b) =>
          PROGRESS_RANK[b.outreach?.status ?? "not_contacted"] -
            PROGRESS_RANK[a.outreach?.status ?? "not_contacted"] ||
          compareText(a.contact.name ?? "", b.contact.name ?? ""),
      ),
  };
}

/* ---------- Queue ---------- */

export async function getQueue(limit: number) {
  const { data, outreach } = await load();
  const all = buildQueue(data.contacts, data.companiesById, outreach);
  return { items: all.slice(0, limit), total: all.length };
}

/* ---------- Today ---------- */

export interface FollowUpItem {
  record: OutreachRecord;
  contact: Contact | null;
  company: Company | null;
}

export async function getToday() {
  const { data, outreach, todayIso } = await load();
  const items: FollowUpItem[] = dueFollowUps([...outreach.values()], todayIso).map((record) => {
    const contact = data.contactsById.get(record.contactId) ?? null;
    // Prefer the contact's current company (it can change between scrapes).
    const companyId = contact?.company_id ?? record.companyId;
    return { record, contact, company: data.companiesById.get(companyId) ?? null };
  });
  return {
    todayIso,
    overdue: items.filter((i) => i.record.nextFollowUp! < todayIso),
    dueToday: items.filter((i) => i.record.nextFollowUp === todayIso),
  };
}

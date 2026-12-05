/**
 * Pure outreach logic (no DB, no I/O) — easy to test and reuse.
 */
import type { Company, Contact } from "../data/schema";
import { addDays, startOfWeek } from "./dates";
import {
  DEFAULT_FOLLOW_UP_DAYS,
  PROGRESS_RANK,
  REPLIED,
  STATUSES,
  TERMINAL,
  type Status,
} from "./status";

/** The tracking record for one contact (mirrors the `outreach` table). */
export interface OutreachRecord {
  contactId: string;
  companyId: string;
  status: Status;
  contactedOn: string | null;
  repliedOn: string | null;
  nextFollowUp: string | null;
  notes: string;
  updatedAt: string;
}

export interface OutreachUpdate {
  status: Status;
  contactedOn?: string | null;
  nextFollowUp?: string | null;
  notes?: string;
}

/**
 * Apply an edit to a record, filling in the dates the user didn't set:
 * - first move past "not contacted" stamps contactedOn (default today)
 * - first move into a replied-ish status stamps repliedOn
 * - first contact with no follow-up set gets one DEFAULT_FOLLOW_UP_DAYS later
 * - terminal statuses clear the follow-up
 * - going back to "not contacted" clears everything date-related
 */
export function applyUpdate(
  prev: OutreachRecord | null,
  base: { contactId: string; companyId: string },
  update: OutreachUpdate,
  todayIso: string,
  nowIso: string,
): OutreachRecord {
  const status = update.status;
  let contactedOn = update.contactedOn !== undefined ? update.contactedOn : (prev?.contactedOn ?? null);
  let repliedOn = prev?.repliedOn ?? null;
  let nextFollowUp =
    update.nextFollowUp !== undefined ? update.nextFollowUp : (prev?.nextFollowUp ?? null);

  if (status === "not_contacted") {
    contactedOn = null;
    repliedOn = null;
    nextFollowUp = update.nextFollowUp ?? null;
  } else {
    if (!contactedOn) contactedOn = todayIso;
    if (REPLIED.has(status) && !repliedOn) repliedOn = todayIso;
    // Moving back to "contacted" undoes a reply; "ghosted" after a reply keeps it.
    if (status === "contacted") repliedOn = null;
    const prevStatus = prev?.status ?? "not_contacted";
    if (TERMINAL.has(status)) nextFollowUp = null;
    else if (!nextFollowUp && prevStatus === "not_contacted") {
      nextFollowUp = addDays(contactedOn, DEFAULT_FOLLOW_UP_DAYS);
    } else if (!nextFollowUp && TERMINAL.has(prevStatus)) {
      // Reopened (e.g. ghosted → replied): its follow-up was cleared, so schedule a new one.
      nextFollowUp = addDays(todayIso, DEFAULT_FOLLOW_UP_DAYS);
    }
  }

  return {
    contactId: base.contactId,
    companyId: base.companyId,
    status,
    contactedOn,
    repliedOn,
    nextFollowUp,
    notes: update.notes !== undefined ? update.notes : (prev?.notes ?? ""),
    updatedAt: nowIso,
  };
}

/* ---------- To-reach-out queue ---------- */

const PRIORITY_TITLE = /\b(co-?founder|founder|ceo|cto|product|growth)\b/i;

export function isPriorityTitle(title: string | null): boolean {
  return !!title && PRIORITY_TITLE.test(title);
}

const emailRank = (c: Contact) =>
  c.email_confidence === "verified" ? 0 : c.email_confidence === "guessed" ? 1 : 2;

export interface QueueItem {
  contact: Contact;
  company: Company | null;
  priorityTitle: boolean;
}

/**
 * Contacts not yet contacted, ordered by:
 * 1. company hiring = true
 * 2. founder / product / growth titles
 * 3. verified email, then guessed, then none
 * then company name, then contact name (stable, predictable order).
 */
export function buildQueue(
  contacts: Contact[],
  companiesById: Map<string, Company>,
  outreach: Map<string, OutreachRecord>,
): QueueItem[] {
  return contacts
    .filter((c) => (outreach.get(c.id)?.status ?? "not_contacted") === "not_contacted")
    .map((contact) => ({
      contact,
      company: companiesById.get(contact.company_id) ?? null,
      priorityTitle: isPriorityTitle(contact.title),
    }))
    .sort((a, b) => {
      const hiring = Number(b.company?.hiring === true) - Number(a.company?.hiring === true);
      if (hiring) return hiring;
      const title = Number(b.priorityTitle) - Number(a.priorityTitle);
      if (title) return title;
      const email = emailRank(a.contact) - emailRank(b.contact);
      if (email) return email;
      // Contacts whose company is missing from companies.jsonl go after known companies.
      const orphan = Number(!a.company) - Number(!b.company);
      if (orphan) return orphan;
      const co = compareText(a.company?.name ?? a.contact.company_id, b.company?.name ?? b.contact.company_id);
      if (co) return co;
      return compareText(a.contact.name ?? "", b.contact.name ?? "") || compareText(a.contact.id, b.contact.id);
    });
}

/**
 * Locale-aware string compare. One shared Intl.Collator is much faster than
 * String#localeCompare when sorting tens of thousands of rows.
 */
export const compareText = new Intl.Collator("en", { sensitivity: "base", numeric: true }).compare;

/* ---------- Follow-ups ---------- */

/** Follow-ups due today or overdue, oldest first. */
export function isDue(r: OutreachRecord | undefined | null, todayIso: string): boolean {
  return !!r?.nextFollowUp && r.nextFollowUp <= todayIso && !TERMINAL.has(r.status);
}

export function dueFollowUps(records: OutreachRecord[], todayIso: string): OutreachRecord[] {
  return records
    .filter((r) => isDue(r, todayIso))
    .sort((a, b) => a.nextFollowUp!.localeCompare(b.nextFollowUp!));
}

/* ---------- Dashboard ---------- */

export interface DashboardStats {
  contacted: number; // ever contacted (anything past "not contacted")
  replied: number; // ever replied
  replyRate: number | null; // replied ÷ contacted
  byStatus: Record<Status, number>;
  week: { start: string; sent: number; replies: number };
}

/** Scraped contact ids (a Map or Set works). */
export interface ContactIds {
  readonly size: number;
  has(id: string): boolean;
}

/**
 * `scraped` = the scraped contacts, so "not contacted" includes untracked ones.
 * Pass the id map/set (preferred) so tracking rows for contacts that have since
 * disappeared from /data don't shrink the "not contacted" count; a plain number
 * is still accepted and treats every record as a scraped contact.
 */
export function dashboardStats(
  records: OutreachRecord[],
  scraped: number | ContactIds,
  todayIso: string,
): DashboardStats {
  const totalContacts = typeof scraped === "number" ? scraped : scraped.size;
  const inData = (id: string) => typeof scraped === "number" || scraped.has(id);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  let contacted = 0;
  let replied = 0;
  let sent = 0;
  let replies = 0;
  const weekStart = startOfWeek(todayIso);

  let tracked = 0; // scraped contacts that are past "not contacted"
  for (const r of records) {
    byStatus[r.status]++;
    if (r.status !== "not_contacted" && inData(r.contactId)) tracked++;
    if (r.status !== "not_contacted") contacted++;
    if (r.repliedOn) replied++;
    if (r.contactedOn && r.contactedOn >= weekStart && r.contactedOn <= todayIso) sent++;
    if (r.repliedOn && r.repliedOn >= weekStart && r.repliedOn <= todayIso) replies++;
  }
  byStatus.not_contacted = Math.max(0, totalContacts - tracked);

  return {
    contacted,
    replied,
    replyRate: contacted > 0 ? replied / contacted : null,
    byStatus,
    week: { start: weekStart, sent, replies },
  };
}

/** One status to show for a company: the furthest-along of its contacts. */
export function companyStatus(contactIds: string[], outreach: Map<string, OutreachRecord>): Status {
  let best: Status = "not_contacted";
  for (const id of contactIds) {
    const s = outreach.get(id)?.status ?? "not_contacted";
    if (PROGRESS_RANK[s] > PROGRESS_RANK[best]) best = s;
  }
  return best;
}

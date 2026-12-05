import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "./client";
import { outreach, outreachEvents, settings } from "./schema";
import { applyUpdate, type OutreachRecord, type OutreachUpdate } from "../outreach/logic";
import { isStatus, STATUS_LABEL, type Status } from "../outreach/status";
import { today } from "../outreach/dates";

/* ---------- reads ---------- */

function toRecord(row: typeof outreach.$inferSelect): OutreachRecord {
  return { ...row, status: isStatus(row.status) ? row.status : "not_contacted" };
}

export function getAllOutreach(): Map<string, OutreachRecord> {
  const rows = getDb().select().from(outreach).all();
  return new Map(rows.map((r) => [r.contactId, toRecord(r)]));
}

/** One contact's record (a primary-key lookup, not a full table scan). */
export function getOutreach(contactId: string): OutreachRecord | null {
  const row = getDb().select().from(outreach).where(eq(outreach.contactId, contactId)).get();
  return row ? toRecord(row) : null;
}

export interface OutreachEvent {
  id: number;
  contactId: string;
  companyId: string;
  kind: "status_change" | "note" | "follow_up";
  fromStatus: Status | null;
  toStatus: Status | null;
  body: string | null;
  createdAt: string;
}

export function getCompanyEvents(companyId: string, limit = 100): OutreachEvent[] {
  return getDb()
    .select()
    .from(outreachEvents)
    .where(eq(outreachEvents.companyId, companyId))
    .orderBy(desc(outreachEvents.createdAt), desc(outreachEvents.id))
    .limit(limit)
    .all() as OutreachEvent[];
}

export function getContactEvents(contactId: string, limit = 50): OutreachEvent[] {
  return getDb()
    .select()
    .from(outreachEvents)
    .where(eq(outreachEvents.contactId, contactId))
    .orderBy(desc(outreachEvents.createdAt), desc(outreachEvents.id))
    .limit(limit)
    .all() as OutreachEvent[];
}

/* ---------- settings ---------- */

export const DEFAULT_GOAL = 50;

export function getGoal(): number {
  const row = getDb().select().from(settings).where(eq(settings.key, "goal")).get();
  const n = row ? Number(row.value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_GOAL;
}

export function setGoal(goal: number) {
  const value = String(Math.max(1, Math.min(100_000, Math.round(goal))));
  getDb()
    .insert(settings)
    .values({ key: "goal", value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run();
}

/* ---------- writes ---------- */

/**
 * Update one contact's outreach and log what changed, in one transaction.
 * Returns the new record.
 */
export function saveOutreach(
  ids: { contactId: string; companyId: string },
  update: OutreachUpdate,
  logBody?: string,
): OutreachRecord {
  const db = getDb();
  const now = new Date().toISOString();
  return db.transaction((tx) => {
    const prevRow = tx.select().from(outreach).where(eq(outreach.contactId, ids.contactId)).get();
    const prev = prevRow ? toRecord(prevRow) : null;
    const next = applyUpdate(prev, ids, update, today(), now);

    tx.insert(outreach)
      .values(next)
      .onConflictDoUpdate({ target: outreach.contactId, set: next })
      .run();

    const fromStatus = prev?.status ?? "not_contacted";
    if (fromStatus !== next.status) {
      tx.insert(outreachEvents)
        .values({
          ...ids,
          kind: "status_change",
          fromStatus,
          toStatus: next.status,
          body: `${STATUS_LABEL[fromStatus]} → ${STATUS_LABEL[next.status]}`,
          createdAt: now,
        })
        .run();
    }
    if (logBody) {
      tx.insert(outreachEvents)
        .values({ ...ids, kind: "follow_up", body: logBody, createdAt: now })
        .run();
    }
    if (update.notes !== undefined && update.notes.trim() && update.notes !== (prev?.notes ?? "")) {
      tx.insert(outreachEvents)
        .values({ ...ids, kind: "note", body: "Notes updated", createdAt: now })
        .run();
    }
    return next;
  });
}

export function addLogNote(ids: { contactId: string; companyId: string }, body: string) {
  getDb()
    .insert(outreachEvents)
    .values({ ...ids, kind: "note", body, createdAt: new Date().toISOString() })
    .run();
}

"use server";

import { refresh } from "next/cache";
import { clearScrapedDataCache, getScrapedData } from "@/lib/data";
import { addLogNote, getOutreach, saveOutreach, setGoal } from "@/lib/db/repo";
import { addDays, isISODate, today } from "@/lib/outreach/dates";
import { DEFAULT_FOLLOW_UP_DAYS, isStatus } from "@/lib/outreach/status";

export type ActionResult = { ok: true } | { ok: false, error: string };

/*
 * Server actions are public endpoints: every argument comes from the client
 * and may be any JSON-ish value, so check types before using them.
 */

function text(v: unknown, field: string, max: number): string {
  if (typeof v !== "string") throw new Error(`Invalid ${field}`);
  return v.slice(0, max);
}

/** Resolve company id from our own data, never trust the client for it. */
function idsFor(contactId: unknown) {
  if (typeof contactId !== "string" || !contactId || contactId.length > 500) throw new Error("Unknown contact");
  const contact = getScrapedData().contactsById.get(contactId);
  // A contact that vanished from /data can still be edited through its tracking row.
  const companyId = contact?.company_id ?? getOutreach(contactId)?.companyId;
  if (!companyId) throw new Error("Unknown contact");
  return { contactId, companyId };
}

async function run(fn: () => void): Promise<ActionResult> {
  try {
    fn();
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

/** "Sync" button: re-read every /data file now. */
export async function syncData(): Promise<ActionResult> {
  return run(() => {
    clearScrapedDataCache();
    getScrapedData();
  });
}

/** Full edit from the outreach editor. */
export async function updateOutreach(input: {
  contactId: string;
  status: string;
  contactedOn: string;
  nextFollowUp: string;
  notes: string;
}): Promise<ActionResult> {
  return run(() => {
    if (typeof input !== "object" || input === null) throw new Error("Invalid input");
    if (!isStatus(input.status)) throw new Error("Invalid status");
    const date = (v: unknown, field: string) => {
      const s = text(v ?? "", field, 20);
      if (s === "") return null;
      if (!isISODate(s)) throw new Error(`Invalid date: ${field}`);
      return s;
    };
    const contactedOn = date(input.contactedOn, "contacted on");
    const nextFollowUp = date(input.nextFollowUp, "next follow-up");
    saveOutreach(idsFor(input.contactId), {
      status: input.status,
      contactedOn,
      nextFollowUp,
      notes: text(input.notes ?? "", "notes", 10_000),
    });
  });
}

/** Quick status change (Today view). Keeps dates and notes. */
export async function setStatus(contactId: string, status: string): Promise<ActionResult> {
  return run(() => {
    if (!isStatus(status)) throw new Error("Invalid status");
    saveOutreach(idsFor(contactId), { status });
  });
}

/**
 * One click from the queue: contacted today, follow up in 5 days.
 * Only applies to someone not contacted yet, so a double click or a stale
 * page can't reset a reply or the original contact date.
 */
export async function markContacted(contactId: string): Promise<ActionResult> {
  return run(() => {
    const ids = idsFor(contactId);
    if ((getOutreach(ids.contactId)?.status ?? "not_contacted") !== "not_contacted") return;
    const t = today();
    saveOutreach(ids, {
      status: "contacted",
      contactedOn: t,
      nextFollowUp: addDays(t, DEFAULT_FOLLOW_UP_DAYS),
    });
  });
}

/** Today view: "I followed up" → log it and push the next follow-up out. */
export async function followedUp(contactId: string): Promise<ActionResult> {
  return run(() => {
    const ids = idsFor(contactId);
    const current = getOutreach(ids.contactId);
    saveOutreach(
      ids,
      { status: current?.status ?? "contacted", nextFollowUp: addDays(today(), DEFAULT_FOLLOW_UP_DAYS) },
      "Followed up",
    );
  });
}

/** Today view: move the follow-up without logging a touch. */
export async function snooze(contactId: string, days: number): Promise<ActionResult> {
  return run(() => {
    if (typeof days !== "number" || !Number.isFinite(days)) throw new Error("Invalid number of days");
    const ids = idsFor(contactId);
    const current = getOutreach(ids.contactId);
    const d = Math.max(1, Math.min(60, Math.round(days)));
    saveOutreach(ids, {
      status: current?.status ?? "contacted",
      nextFollowUp: addDays(today(), d),
    });
  });
}

export async function addNote(contactId: string, body: string): Promise<ActionResult> {
  return run(() => {
    const note = text(body, "note", 10_000).trim().slice(0, 2_000);
    if (!note) throw new Error("Note is empty");
    addLogNote(idsFor(contactId), note);
  });
}

export async function updateGoal(goal: number): Promise<ActionResult> {
  return run(() => {
    if (typeof goal !== "number" || !Number.isFinite(goal) || goal < 1) throw new Error("Goal must be at least 1");
    setGoal(goal);
  });
}

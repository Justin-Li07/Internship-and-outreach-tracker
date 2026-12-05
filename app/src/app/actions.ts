"use server";

import { refresh } from "next/cache";
import { clearScrapedDataCache, getScrapedData } from "@/lib/data";
import { addLogNote, getAllOutreach, saveOutreach, setGoal } from "@/lib/db/repo";
import { addDays, isISODate, today } from "@/lib/outreach/dates";
import { DEFAULT_FOLLOW_UP_DAYS, isStatus } from "@/lib/outreach/status";

export type ActionResult = { ok: true } | { ok: false, error: string };

/** Resolve company id from our own data, never trust the client for it. */
function idsFor(contactId: string) {
  const contact = getScrapedData().contactsById.get(contactId);
  const companyId = contact?.company_id ?? getAllOutreach().get(contactId)?.companyId;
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
    if (!isStatus(input.status)) throw new Error("Invalid status");
    const date = (v: string) => (v === "" ? null : isISODate(v) ? v : undefined);
    const contactedOn = date(input.contactedOn);
    const nextFollowUp = date(input.nextFollowUp);
    if (contactedOn === undefined || nextFollowUp === undefined) throw new Error("Invalid date");
    saveOutreach(idsFor(input.contactId), {
      status: input.status,
      contactedOn,
      nextFollowUp,
      notes: input.notes.slice(0, 10_000),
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

/** One click from the queue: contacted today, follow up in 5 days. */
export async function markContacted(contactId: string): Promise<ActionResult> {
  return run(() => {
    const t = today();
    saveOutreach(idsFor(contactId), {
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
    const current = getAllOutreach().get(contactId);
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
    const current = getAllOutreach().get(contactId);
    const d = Math.max(1, Math.min(60, Math.round(days)));
    saveOutreach(idsFor(contactId), {
      status: current?.status ?? "contacted",
      nextFollowUp: addDays(today(), d),
    });
  });
}

export async function addNote(contactId: string, body: string): Promise<ActionResult> {
  return run(() => {
    const text = body.trim().slice(0, 2_000);
    if (!text) throw new Error("Note is empty");
    addLogNote(idsFor(contactId), text);
  });
}

export async function updateGoal(goal: number): Promise<ActionResult> {
  return run(() => {
    if (!Number.isFinite(goal) || goal < 1) throw new Error("Goal must be at least 1");
    setGoal(goal);
  });
}

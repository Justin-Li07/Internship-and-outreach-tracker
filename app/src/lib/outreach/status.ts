export const STATUSES = [
  "not_contacted",
  "contacted",
  "replied",
  "call_booked",
  "interview",
  "offer",
  "rejected",
  "ghosted",
] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  not_contacted: "Not contacted",
  contacted: "Contacted",
  replied: "Replied",
  call_booked: "Call booked",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  ghosted: "Ghosted",
};

/** Tailwind classes for the status pill (light + dark). */
export const STATUS_STYLE: Record<Status, string> = {
  not_contacted: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  contacted: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  replied: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  call_booked: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
  interview: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  offer: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  rejected: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  ghosted: "bg-stone-200 text-stone-600 dark:bg-stone-700/50 dark:text-stone-300",
};

/** Statuses that end the conversation: no follow-up needed. */
export const TERMINAL: ReadonlySet<Status> = new Set(["offer", "rejected", "ghosted"]);

/** Statuses that mean the person answered (a rejection is still a reply). */
export const REPLIED: ReadonlySet<Status> = new Set([
  "replied",
  "call_booked",
  "interview",
  "offer",
  "rejected",
]);

/** How "far along" a status is, for showing one status per company. */
export const PROGRESS_RANK: Record<Status, number> = {
  not_contacted: 0,
  ghosted: 1,
  rejected: 2,
  contacted: 3,
  replied: 4,
  call_booked: 5,
  interview: 6,
  offer: 7,
};

export function isStatus(v: unknown): v is Status {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}

/** Days until the default follow-up after first contact. */
export const DEFAULT_FOLLOW_UP_DAYS = 5;

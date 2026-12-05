import Link from "next/link";
import type { ReactNode } from "react";
import type { Contact } from "@/lib/data/schema";
import { STATUS_LABEL, STATUS_STYLE, type Status } from "@/lib/outreach/status";
import { CopyButton } from "./copy-button";

export function StatusPill({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[status]} ${className}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "violet" | "amber" }) {
  const tones = {
    neutral: "bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-300",
    green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
    violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-600/15 dark:bg-violet-500/10 dark:text-violet-300",
    amber: "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function HiringChip({ hiring }: { hiring: boolean | null }) {
  if (hiring === true)
    return (
      <Chip tone="green">
        <span className="size-1.5 rounded-full bg-emerald-500" /> Hiring
      </Chip>
    );
  if (hiring === false) return <Chip>Not hiring</Chip>;
  return null;
}

/** Email with a verified tick or a clear warning badge when the address is guessed. */
export function EmailLine({ contact }: { contact: Contact }) {
  if (!contact.email) return <span className="text-muted text-sm">No email yet</span>;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      <a href={`mailto:${contact.email}`} className="truncate text-sm font-medium hover:underline">
        {contact.email}
      </a>
      <CopyButton value={contact.email} />
      {contact.email_confidence === "verified" && (
        <Chip tone="green">
          <svg viewBox="0 0 20 20" className="size-3 fill-current" aria-hidden>
            <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9-1.4-1.4z" />
          </svg>
          Verified
        </Chip>
      )}
      {contact.email_confidence === "guessed" && (
        <span title="This address was guessed from a pattern. It may bounce. Verify before sending.">
          <Chip tone="amber">
            <svg viewBox="0 0 20 20" className="size-3 fill-current" aria-hidden>
              <path d="M10 2 1 18h18L10 2zm-1 6h2v5H9V8zm0 6h2v2H9v-2z" />
            </svg>
            Guessed email
          </Chip>
        </span>
      )}
    </span>
  );
}

export function LinkedInLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-sky-700 transition hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-500/10"
    >
      <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden>
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05C20.6 8.65 21 11.2 21 14.5V21h-4v-5.8c0-1.4 0-3.2-1.95-3.2S12.8 13.5 12.8 15.1V21H9z" />
      </svg>
      LinkedIn
    </a>
  );
}

export function SectionTitle({ title, children, sub }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {sub && <p className="text-muted mt-0.5 text-sm">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="bg-glow mb-4 size-10 rounded-2xl opacity-80" />
      <p className="font-semibold">{title}</p>
      {children && <div className="text-muted mt-1 max-w-sm text-sm">{children}</div>}
    </div>
  );
}

/** Prev/next links that keep the current filters in the URL. */
export function Pagination({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages <= 1) return null;
  const btn =
    "border-soft rounded-full border bg-[var(--card)] px-4 py-2 text-sm font-medium transition hover:border-violet-300 hover:shadow-sm";
  return (
    <div className="mt-6 flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={btn}>
          ← Prev
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`}>← Prev</span>
      )}
      <span className="text-muted text-sm tabular-nums">
        {page} / {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={btn}>
          Next →
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`}>Next →</span>
      )}
    </div>
  );
}

/** Build a URL from base + params, dropping empty/default values. */
export function withParams(base: string, params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === "all" || (k === "page" && v === 1)) continue;
    sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

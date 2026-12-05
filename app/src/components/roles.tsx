import Link from "next/link";
import type { ReactNode } from "react";
import { ROLE_CATEGORIES, type ClassifiedRole, type RoleCategoryId } from "@/lib/data/roles";
import { getRoleSections, type RoleFacet } from "@/lib/views";
import { Empty } from "./ui";

/* ---------- helpers ---------- */

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Current URL params + a patch (undefined/"" removes a key). Always drops `page`. */
export function mergeHref(base: string, sp: Params, patch: Record<string, string | undefined>) {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const s = one(v);
    if (s && k !== "page" && !(k in patch)) out.set(k, s);
  }
  for (const [k, v] of Object.entries(patch)) if (v) out.set(k, v);
  const qs = out.toString();
  return qs ? `${base}?${qs}` : base;
}

/** Soft per-category accents (sparingly: icon tile + blurred corner glow). */
export const ROLE_ACCENT: Record<RoleCategoryId, { tile: string; glow: string }> = {
  engineering: {
    tile: "from-violet-100 to-sky-100 dark:from-violet-500/20 dark:to-sky-500/20",
    glow: "from-violet-400/25 to-sky-300/20",
  },
  product: {
    tile: "from-orange-100 to-pink-100 dark:from-orange-500/20 dark:to-pink-500/20",
    glow: "from-orange-300/25 to-pink-300/20",
  },
  design: {
    tile: "from-pink-100 to-violet-100 dark:from-pink-500/20 dark:to-violet-500/20",
    glow: "from-pink-400/25 to-violet-300/20",
  },
  gtm: {
    tile: "from-emerald-100 to-sky-100 dark:from-emerald-500/20 dark:to-sky-500/20",
    glow: "from-emerald-300/25 to-sky-300/20",
  },
  operations: {
    tile: "from-amber-100 to-orange-100 dark:from-amber-500/20 dark:to-orange-500/20",
    glow: "from-amber-300/25 to-orange-300/20",
  },
  other: {
    tile: "from-zinc-100 to-violet-50 dark:from-white/10 dark:to-violet-500/10",
    glow: "from-zinc-300/25 to-violet-200/20",
  },
};

/* ---------- chips ---------- */

/** A filter chip that is a link (state lives in the URL). ≥40px tap target. */
export function FilterChip({
  href,
  active,
  count,
  children,
  dim = false,
}: {
  href: string;
  active: boolean;
  count?: number;
  children: ReactNode;
  dim?: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition ${
        active
          ? "border-transparent bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900"
          : `border-soft bg-[var(--card)] hover:border-violet-300 hover:text-zinc-900 dark:hover:border-violet-500/40 dark:hover:text-white ${dim ? "text-muted opacity-60" : "text-zinc-700 dark:text-zinc-200"}`
      }`}
    >
      {children}
      {count !== undefined && (
        <span className={`text-xs tabular-nums ${active ? "opacity-70" : "text-muted"}`}>{count}</span>
      )}
    </Link>
  );
}

/** "Internships only" toggle as a link. */
export function InternToggle({ href, on, count }: { href: string; on: boolean; count?: number }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "true" : undefined}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition ${
        on
          ? "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200"
          : "border-soft text-muted bg-[var(--card)] hover:border-violet-300 hover:text-zinc-900 dark:hover:text-white"
      }`}
    >
      <span
        aria-hidden
        className={`grid size-4 place-items-center rounded-[5px] border transition ${on ? "border-violet-500 bg-violet-500 text-white" : "border-zinc-300 dark:border-zinc-600"}`}
      >
        {on && (
          <svg viewBox="0 0 20 20" className="size-3 fill-current">
            <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9-1.4-1.4z" />
          </svg>
        )}
      </span>
      Internships only
      {count !== undefined && <span className="text-xs tabular-nums opacity-70">{count}</span>}
      <span className="sr-only">{on ? "(on)" : "(off)"}</span>
    </Link>
  );
}

/** Horizontally scrollable on phones, wrapping on wider screens. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {children}
    </div>
  );
}

export function InternBadge() {
  return (
    <span className="ml-1 inline-flex items-center rounded-full bg-gradient-to-r from-pink-100 to-orange-100 px-1.5 py-px align-[1px] text-[10px] font-semibold text-pink-700 dark:from-pink-500/20 dark:to-orange-500/20 dark:text-pink-200">
      Intern
    </span>
  );
}

/* ---------- Home: role section grid ---------- */

export function RoleGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading role sections">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-[168px] animate-pulse" />
      ))}
    </div>
  );
}

export async function RoleGrid() {
  const { sections } = await getRoleSections();
  const visible = sections.filter((s) => s.companies > 0);
  const empty = sections.filter((s) => s.companies === 0);
  if (visible.length === 0)
    return <Empty title="No open roles yet">Role sections fill in once companies list open roles.</Empty>;

  return (
    <div className="space-y-3">
      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((s) => (
          <RoleCard key={s.id} section={s} />
        ))}
      </div>
      {empty.length > 0 && (
        <p className="text-muted text-xs">
          No open roles yet in {empty.map((s) => s.label).join(", ")}.
        </p>
      )}
    </div>
  );
}

function RoleCard({ section: s }: { section: RoleFacet }) {
  const accent = ROLE_ACCENT[s.id as RoleCategoryId] ?? ROLE_ACCENT.other;
  const subs = s.subs.length > 1 ? s.subs.filter((x) => x.companies > 0) : [];
  return (
    <div className="card card-hover group relative overflow-hidden p-4 sm:p-5">
      <div
        className={`absolute -top-10 -right-10 size-28 rounded-full bg-gradient-to-br opacity-70 blur-2xl transition-opacity group-hover:opacity-100 ${accent.glow}`}
        aria-hidden
      />
      <div className="relative">
        <div className="flex items-center gap-3">
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-xl ${accent.tile}`} aria-hidden>
            {s.emoji}
          </span>
          <div className="min-w-0">
            {/* The whole card is clickable via the stretched link; sub links sit above it. */}
            <Link
              href={`/roles/${s.id}`}
              className="block truncate font-bold tracking-tight after:absolute after:-inset-5 after:content-['']"
            >
              {s.label}
            </Link>
            <p className="text-muted text-xs">
              {plural(s.roles, "posting")}
              {s.interns > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-pink-700 dark:text-pink-300">{plural(s.interns, "internship")}</span>
                </>
              )}
            </p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-2xl leading-none font-bold tabular-nums">{s.companies}</p>
            <p className="text-muted text-xs">compan{s.companies === 1 ? "y" : "ies"}</p>
          </div>
        </div>
        {subs.length > 0 && (
          <ul className="relative z-10 mt-3 flex flex-wrap gap-1.5" aria-label={`${s.label} sub-sections`}>
            {subs.map((x) => (
              <li key={x.id}>
                <Link
                  href={`/roles/${s.id}?sub=${x.id}`}
                  className="border-soft inline-flex h-10 items-center gap-1.5 rounded-full border bg-[var(--card)]/80 px-3 text-xs font-medium text-zinc-700 transition hover:border-violet-300 hover:text-zinc-900 dark:text-zinc-200 dark:hover:border-violet-500/40 dark:hover:text-white"
                >
                  {x.label}
                  <span className="text-muted tabular-nums">{x.companies}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------- City page: role sub-section bar ---------- */

/**
 * "All roles" + each category (company count in this scope), and when a
 * category is picked, a second row of its sub-sections. Plus Internships only.
 */
export function RoleSectionBar({
  sections,
  role,
  intern,
  href,
  internCount,
}: {
  sections: RoleFacet[];
  role: string;
  intern: boolean;
  href: (patch: Record<string, string | undefined>) => string;
  internCount?: number;
}) {
  const [cat, sub = ""] = role.split(":");
  const selected = sections.find((s) => s.id === cat) ?? null;
  const visible = sections.filter((s) => s.companies > 0 || s.id === cat);
  if (visible.length === 0) return null;
  return (
    <div className="space-y-2">
      <ChipRow label="Role sections">
        <FilterChip href={href({ role: undefined })} active={!selected}>
          All roles
        </FilterChip>
        {visible.map((s) => (
          <FilterChip key={s.id} href={href({ role: s.id })} active={selected?.id === s.id} count={s.companies}>
            <span aria-hidden>{s.emoji}</span>
            {s.label}
          </FilterChip>
        ))}
        <InternToggle href={href({ intern: intern ? undefined : "1" })} on={intern} count={internCount} />
      </ChipRow>
      {selected && selected.subs.length > 1 && (
        <div className="border-soft ml-0 border-l-2 pl-3 sm:ml-2">
          <ChipRow label={`${selected.label} sub-sections`}>
            <FilterChip href={href({ role: selected.id })} active={!sub}>
              All {selected.label}
            </FilterChip>
            {selected.subs
              .filter((x) => x.companies > 0 || x.id === sub)
              .map((x) => (
                <FilterChip
                  key={x.id}
                  href={href({ role: `${selected.id}:${x.id}` })}
                  active={sub === x.id}
                  count={x.companies}
                >
                  {x.label}
                </FilterChip>
              ))}
          </ChipRow>
        </div>
      )}
    </div>
  );
}

/* ---------- Company rows: roles grouped by category ---------- */

interface Group {
  id: string;
  label: string;
  emoji: string;
  roles: ClassifiedRole[];
}

export function groupRoles(roles: ClassifiedRole[]): Group[] {
  return ROLE_CATEGORIES.map((c) => ({
    id: c.id as string,
    label: c.label as string,
    emoji: c.emoji as string,
    roles: roles.filter((r) => r.category === c.id),
  })).filter((g) => g.roles.length > 0);
}

/** Compact role chips for a company row. Highlights matches when a role filter is active. */
export function RoleChips({
  roles,
  matched,
  filtered,
}: {
  roles: ClassifiedRole[];
  matched: ClassifiedRole[];
  filtered: boolean;
}) {
  if (roles.length === 0) return null;
  const shown = filtered && matched.length > 0 ? matched : roles;
  const groups = groupRoles(shown);
  const visible = groups.slice(0, 3);
  const hiddenGroups = groups.slice(3).reduce((n, g) => n + g.roles.length, 0);
  const others = filtered ? roles.length - matched.length : 0;
  return (
    <div className="mt-2 flex min-w-0 flex-wrap gap-1.5">
      {visible.map((g) => {
        const titles = g.roles.slice(0, 3);
        const more = g.roles.length - titles.length;
        return (
          <span
            key={g.id}
            title={`${g.label}: ${g.roles.map((r) => r.title).join(", ")}`}
            className={`inline-flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
              filtered
                ? "bg-violet-50 font-medium text-violet-800 ring-1 ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-400/25"
                : "bg-zinc-100 text-zinc-700 dark:bg-white/5 dark:text-zinc-300"
            }`}
          >
            <span aria-hidden>{g.emoji}</span>
            <span className="sr-only">{g.label}: </span>
            <span className="min-w-0 truncate">
              {titles.map((r, i) => (
                <span key={`${r.title}-${i}`}>
                  {i > 0 && ", "}
                  {r.title}
                  {r.intern && <InternBadge />}
                </span>
              ))}
            </span>
            {more > 0 && <span className="shrink-0 opacity-70">+{more} more</span>}
          </span>
        );
      })}
      {hiddenGroups > 0 && (
        <span className="text-muted inline-flex items-center px-1 text-xs">+{hiddenGroups} more</span>
      )}
      {others > 0 && (
        <span className="text-muted inline-flex items-center px-1 text-xs">
          +{plural(others, "other role")}
        </span>
      )}
    </div>
  );
}

/* ---------- Company page: open roles by category → sub-section ---------- */

export function OpenRoles({ roles }: { roles: ClassifiedRole[] }) {
  if (roles.length === 0) return null;
  const groups = ROLE_CATEGORIES.map((c) => ({
    cat: c,
    subs: c.subs
      .map((s) => ({ sub: s, roles: roles.filter((r) => r.category === c.id && r.sub === s.id) }))
      .filter((x) => x.roles.length > 0),
  })).filter((g) => g.subs.length > 0);
  // Anything whose sub doesn't belong to its category still shows (under the category).
  const known = new Set(groups.flatMap((g) => g.subs.flatMap((s) => s.roles)));
  const stray = roles.filter((r) => !known.has(r));

  return (
    <div>
      <p className="text-muted mb-2 text-xs font-semibold tracking-wide uppercase">
        Open roles · {roles.length}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {groups.map(({ cat, subs }) => (
          <div key={cat.id} className="border-soft rounded-2xl border bg-[var(--card)]/70 p-3">
            <Link
              href={`/roles/${cat.id}`}
              className="inline-flex min-h-8 items-center gap-1.5 rounded text-sm font-semibold hover:underline"
            >
              <span aria-hidden>{cat.emoji}</span>
              {cat.label}
            </Link>
            <div className="mt-1.5 space-y-2">
              {subs.map(({ sub, roles: rs }) => (
                <div key={sub.id}>
                  {cat.subs.length > 1 && <p className="text-muted mb-1 text-xs font-medium">{sub.label}</p>}
                  <RoleTitleChips roles={rs} />
                </div>
              ))}
            </div>
          </div>
        ))}
        {stray.length > 0 && (
          <div className="border-soft rounded-2xl border p-3">
            <p className="text-sm font-semibold">Other</p>
            <div className="mt-1.5">
              <RoleTitleChips roles={stray} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RoleTitleChips({ roles }: { roles: ClassifiedRole[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {roles.map((r, i) => (
        <li
          key={`${r.title}-${i}`}
          className="inline-flex max-w-full items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium break-words text-emerald-800 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <span className="min-w-0">{r.title}</span>
          {r.intern && <InternBadge />}
        </li>
      ))}
    </ul>
  );
}

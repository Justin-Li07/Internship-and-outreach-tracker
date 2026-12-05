"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { STATUS_LABEL, STATUSES } from "@/lib/outreach/status";
import type { RoleFacet } from "@/lib/views";

/** URL params these controls own (cleared by "Clear filters"). */
const OWN = ["q", "city", "batch", "hiring", "status", "sort", "role", "intern", "page"];

/**
 * Search / filter / sort controls. State lives in the URL so views are
 * shareable and the server does the filtering (fast with lots of data).
 */
export function CompanyFilters({
  batches,
  cities,
  showCity = true,
  roles,
  showIntern = false,
}: {
  batches: string[];
  cities: { slug: string; label: string; count: number }[];
  showCity?: boolean;
  /** Role facets → grouped Role select. Omit to hide it (e.g. a page with a fixed role). */
  roles?: RoleFacet[];
  showIntern?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const set = (patch: Record<string, string>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v && v !== "all") sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page");
    const qs = sp.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Debounced search-as-you-type.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ q }), 250);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const owned = OWN.filter(
    (k) => (k !== "city" || showCity) && (k !== "role" || roles) && (k !== "intern" || showIntern),
  );
  const active = owned.some((k) => {
    const v = params.get(k);
    return k !== "page" && v && v !== "all";
  });
  const clear = () => {
    clearTimeout(timer.current);
    setQ("");
    // Keep params owned by the page (e.g. a role section's `sub`, a city's role chips).
    const sp = new URLSearchParams(params.toString());
    for (const k of owned) sp.delete(k);
    const qs = sp.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const intern = params.get("intern") === "1";
  const role = params.get("role") ?? "";

  const select = (name: string, label: string, options: [string, string][], wide = false) => (
    <label className={`min-w-0 sm:flex-none ${wide ? "col-span-2" : ""}`}>
      <span className="sr-only">{label}</span>
      <select
        value={params.get(name) ?? (name === "sort" ? "recent" : "all")}
        onChange={(e) => set({ [name]: e.target.value })}
        className={`field cursor-pointer pr-8 sm:w-auto ${params.get(name) && params.get(name) !== "all" && name !== "sort" ? "border-violet-300 dark:border-violet-500/40" : ""}`}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className={`space-y-2.5 transition-opacity ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <div className="relative">
        <svg viewBox="0 0 24 24" className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search companies, roles, one-liners…"
          className="field h-11 pl-10"
          aria-label="Search companies"
        />
      </div>
      {/* Two columns on phones (no squashed selects), a wrapping row on wider screens. */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {showCity &&
          select(
            "city",
            "City",
            [["all", "All cities"], ...cities.map((c): [string, string] => [c.slug, `${c.label} (${c.count})`])],
            true,
          )}
        {roles && (
          <label className="col-span-2 min-w-0 sm:flex-none">
            <span className="sr-only">Role</span>
            <select
              value={role || "all"}
              onChange={(e) => set({ role: e.target.value })}
              className={`field cursor-pointer pr-8 sm:w-auto ${role ? "border-violet-300 dark:border-violet-500/40" : ""}`}
            >
              <option value="all">All roles</option>
              {role && !roles.some((c) => c.id === role || c.subs.some((x) => `${c.id}:${x.id}` === role)) && (
                <option value={role}>{role}</option>
              )}
              {roles
                .filter((c) => c.companies > 0 || role.split(":")[0] === c.id)
                .map((c) => (
                  <optgroup key={c.id} label={`${c.emoji} ${c.label}`}>
                    <option value={c.id}>
                      {c.subs.length > 1 ? `All ${c.label}` : c.label} ({c.companies})
                    </option>
                    {c.subs.length > 1 &&
                      c.subs
                        .filter((x) => x.companies > 0 || role === `${c.id}:${x.id}`)
                        .map((x) => (
                          <option key={x.id} value={`${c.id}:${x.id}`}>
                            {x.label} ({x.companies})
                          </option>
                        ))}
                  </optgroup>
                ))}
            </select>
          </label>
        )}
        {select("batch", "YC batch", [["all", "All batches"], ...batches.map((b): [string, string] => [b, b])])}
        {select("hiring", "Hiring", [
          ["all", "Hiring: any"],
          ["yes", "Hiring now"],
          ["no", "Not hiring / unknown"],
        ])}
        {select("status", "Outreach status", [
          ["all", "Any status"],
          ...STATUSES.map((s): [string, string] => [s, STATUS_LABEL[s]]),
        ])}
        {select("sort", "Sort", [
          ["recent", "Newest first"],
          ["name", "Name A–Z"],
          ["batch", "YC batch"],
          ["contacts", "Most contacts"],
          ["status", "Furthest along"],
        ])}
        {showIntern && (
          <button
            type="button"
            aria-pressed={intern}
            onClick={() => set({ intern: intern ? "" : "1" })}
            className={`field col-span-2 inline-flex cursor-pointer items-center gap-2 font-medium sm:w-auto ${
              intern ? "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200" : ""
            }`}
          >
            <span
              aria-hidden
              className={`grid size-4 shrink-0 place-items-center rounded-[5px] border ${intern ? "border-violet-500 bg-violet-500 text-white" : "border-zinc-300 dark:border-zinc-600"}`}
            >
              {intern && (
                <svg viewBox="0 0 20 20" className="size-3 fill-current">
                  <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9-1.4-1.4z" />
                </svg>
              )}
            </span>
            Internships only
          </button>
        )}
        {active && (
          <button type="button" onClick={clear} className="btn btn-ghost col-span-2 font-medium sm:col-span-1">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

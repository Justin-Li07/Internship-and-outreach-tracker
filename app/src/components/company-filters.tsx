"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { STATUS_LABEL, STATUSES } from "@/lib/outreach/status";

/**
 * Search / filter / sort controls. State lives in the URL so views are
 * shareable and the server does the filtering (fast with lots of data).
 */
export function CompanyFilters({
  batches,
  cities,
  showCity = true,
}: {
  batches: string[];
  cities: { slug: string; label: string; count: number }[];
  showCity?: boolean;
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

  const active = ["q", "city", "batch", "hiring", "status", "sort"].some((k) => {
    const v = params.get(k);
    return v && v !== "all";
  });
  const clear = () => {
    clearTimeout(timer.current);
    setQ("");
    start(() => router.replace(pathname, { scroll: false }));
  };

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
        {active && (
          <button type="button" onClick={clear} className="btn btn-ghost col-span-2 font-medium sm:col-span-1">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

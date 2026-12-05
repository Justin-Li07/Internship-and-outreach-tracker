"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { STATUS_LABEL, STATUSES } from "@/lib/outreach/status";

/** Search + status filter for a city's Contacts tab (state in the URL). */
export function CityContactFilters() {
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
    sp.set("tab", "contacts");
    sp.delete("page");
    start(() => router.replace(`${pathname}?${sp}`, { scroll: false }));
  };

  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ q }), 250);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className={`flex flex-col gap-2 transition-opacity sm:flex-row ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search people, titles, companies…"
        aria-label="Search contacts"
        className="field h-11 flex-1"
      />
      <select
        value={params.get("status") ?? "all"}
        onChange={(e) => set({ status: e.target.value })}
        aria-label="Outreach status"
        className="field h-11 cursor-pointer sm:w-48"
      >
        <option value="all">Any status</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
    </div>
  );
}

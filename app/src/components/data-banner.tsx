import { getDataStatus } from "@/lib/views";

/** Shows when we're on sample data, or when some /data lines were skipped. */
export async function DataBanner() {
  const s = await getDataStatus();
  if (s.source === "data" && s.warnings.length === 0) return null;

  return (
    <div className="space-y-2">
      {s.source === "fixtures" && (
        <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm text-violet-900 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-200">
          <span aria-hidden>🧪</span>
          <p>
            <strong>Showing fake sample data.</strong> No scraped files found in <code>/data</code> yet.
            Real data appears automatically once the scrapers write it (or hit <em>Sync</em>).
          </p>
        </div>
      )}
      {s.warnings.length > 0 && (
        <details className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <summary className="cursor-pointer font-medium">
            ⚠ {s.warnings.length} data issue{s.warnings.length === 1 ? "" : "s"}: some lines were skipped
          </summary>
          <ul className="mt-2 max-h-48 space-y-0.5 overflow-auto font-mono text-xs">
            {s.warnings.slice(0, 200).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

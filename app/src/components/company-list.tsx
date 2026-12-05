import Link from "next/link";
import { getCompanies, type CompanyQuery } from "@/lib/views";
import { CompanyFilters } from "./company-filters";
import { RoleChips } from "./roles";
import { Chip, Empty, HiringChip, Pagination, StatusPill, withParams } from "./ui";

/**
 * Filterable company list. Used on Home (all cities), on a city page
 * (`fixedCity` locks the city filter) and on a role section page
 * (`fixedRole` locks the role filter).
 *
 * `roleControls`: show the Role select + Internships toggle inside the
 * filters (off where a chip bar above the list owns those).
 * `extraParams`: page-owned URL params to keep in pagination links (e.g. `sub`).
 */
export async function CompanyList({
  query,
  basePath,
  fixedCity,
  fixedRole,
  roleControls = true,
  extraParams = {},
}: {
  query: CompanyQuery;
  basePath: string;
  fixedCity?: string;
  fixedRole?: string;
  roleControls?: boolean;
  extraParams?: Record<string, string | undefined>;
}) {
  const q: CompanyQuery = {
    ...query,
    city: fixedCity ?? query.city,
    role: fixedRole ?? query.role,
  };
  const { rows, total, page, pages, facets } = await getCompanies(q);
  const roleFiltered = !!q.role || q.intern;

  return (
    <div className="space-y-4">
      <CompanyFilters
        batches={facets.batches}
        cities={facets.cities.map((c) => ({ ...c.city, count: c.count }))}
        showCity={!fixedCity}
        roles={roleControls && !fixedRole ? facets.roles : undefined}
        showIntern={roleControls}
      />
      <p className="text-muted text-sm" aria-live="polite">
        {total} compan{total === 1 ? "y" : "ies"}
        {pages > 1 && ` · page ${page} of ${pages}`}
      </p>

      {rows.length === 0 ? (
        <Empty title="No companies match">Try a different search, or hit “Clear filters” above.</Empty>
      ) : (
        <ul className="fade-in space-y-2.5">
          {rows.map(({ company: c, contactCount, status, dueCount, cities, roles, matchedRoles }) => (
            <li key={c.id}>
              <Link href={`/companies/${encodeURIComponent(c.id)}`} className="card card-hover block p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="bg-glow grid size-10 shrink-0 place-items-center rounded-2xl text-sm font-bold text-white shadow-sm" aria-hidden>
                    {c.name.replace(/[^a-z0-9]/gi, "").slice(0, 1).toUpperCase() || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="min-w-0 truncate font-semibold">{c.name}</h3>
                      {c.yc_batch && <Chip tone="violet">{c.yc_batch}</Chip>}
                      <HiringChip hiring={c.hiring} />
                    </div>
                    {c.one_liner && <p className="text-muted mt-0.5 line-clamp-2 text-sm">{c.one_liner}</p>}
                    <div className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {cities.length > 0 && (
                        <span>
                          <span aria-hidden>📍 </span>
                          {cities.map((x) => x.label).join(" · ")}
                        </span>
                      )}
                      <span className={contactCount > 0 ? "font-medium text-zinc-700 dark:text-zinc-200" : ""}>
                        <span aria-hidden>👤 </span>
                        {contactCount} contact{contactCount === 1 ? "" : "s"}
                      </span>
                      {dueCount > 0 && (
                        <span className="font-semibold text-violet-700 dark:text-violet-300">
                          <span aria-hidden>⏰ </span>
                          {dueCount} follow-up{dueCount === 1 ? "" : "s"} due
                        </span>
                      )}
                    </div>
                    <RoleChips roles={roles} matched={matchedRoles} filtered={roleFiltered} />
                  </div>
                  <StatusPill status={status} className="hidden sm:inline-flex" />
                </div>
                <div className="mt-3 sm:hidden">
                  <StatusPill status={status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        pages={pages}
        href={(p) =>
          withParams(basePath, {
            q: query.q,
            city: fixedCity ? undefined : query.city,
            batch: query.batch,
            hiring: query.hiring,
            status: query.status,
            sort: query.sort === "recent" ? undefined : query.sort,
            role: fixedRole ? undefined : query.role,
            intern: query.intern ? "1" : undefined,
            ...extraParams,
            page: p,
          })
        }
      />
    </div>
  );
}

export function ListSkeleton({ rows = 5, filters = true }: { rows?: number; filters?: boolean }) {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading">
      {filters && <div className="card h-11 animate-pulse rounded-2xl" />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card flex animate-pulse items-start gap-3 p-4 sm:p-5">
          <div className="size-10 shrink-0 rounded-2xl bg-zinc-200/70 dark:bg-white/10" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3.5 w-2/5 rounded-full bg-zinc-200/70 dark:bg-white/10" />
            <div className="h-3 w-4/5 rounded-full bg-zinc-200/50 dark:bg-white/5" />
            <div className="h-3 w-1/3 rounded-full bg-zinc-200/50 dark:bg-white/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

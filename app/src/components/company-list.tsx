import Link from "next/link";
import { getCompanies, type CompanyQuery } from "@/lib/views";
import { CompanyFilters } from "./company-filters";
import { Chip, Empty, HiringChip, Pagination, StatusPill, withParams } from "./ui";

/**
 * Filterable company list. Used on Home (all cities) and on a city page
 * (`fixedCity` locks the city filter).
 */
export async function CompanyList({
  query,
  basePath,
  fixedCity,
}: {
  query: CompanyQuery;
  basePath: string;
  fixedCity?: string;
}) {
  const q = fixedCity ? { ...query, city: fixedCity } : query;
  const { rows, total, page, pages, facets } = await getCompanies(q);

  return (
    <div className="space-y-4">
      <CompanyFilters
        batches={facets.batches}
        cities={facets.cities.map((c) => ({ ...c.city, count: c.count }))}
        showCity={!fixedCity}
      />
      <p className="text-muted text-sm">
        {total} compan{total === 1 ? "y" : "ies"}
      </p>

      {rows.length === 0 ? (
        <Empty title="No companies match">Try clearing a filter or searching for something else.</Empty>
      ) : (
        <ul className="space-y-2.5">
          {rows.map(({ company: c, contactCount, status, dueCount, cities }) => (
            <li key={c.id}>
              <Link href={`/companies/${encodeURIComponent(c.id)}`} className="card card-hover block p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="bg-glow grid size-10 shrink-0 place-items-center rounded-2xl text-sm font-bold text-white shadow-sm">
                    {c.name.replace(/[^a-z0-9]/gi, "").slice(0, 1).toUpperCase() || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="truncate font-semibold">{c.name}</h3>
                      {c.yc_batch && <Chip tone="violet">{c.yc_batch}</Chip>}
                      <HiringChip hiring={c.hiring} />
                    </div>
                    {c.one_liner && <p className="text-muted mt-0.5 line-clamp-2 text-sm">{c.one_liner}</p>}
                    <div className="text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span>📍 {cities.map((x) => x.label).join(" · ")}</span>
                      <span>
                        👤 {contactCount} contact{contactCount === 1 ? "" : "s"}
                      </span>
                      {c.roles_open.length > 0 && (
                        <span className="truncate">💼 {c.roles_open.slice(0, 2).join(", ")}{c.roles_open.length > 2 ? ` +${c.roles_open.length - 2}` : ""}</span>
                      )}
                      {dueCount > 0 && (
                        <span className="font-semibold text-violet-700 dark:text-violet-300">⏰ {dueCount} follow-up due</span>
                      )}
                    </div>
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
            page: p,
          })
        }
      />
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      <div className="card h-11 animate-pulse rounded-2xl" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card h-24 animate-pulse" />
      ))}
    </div>
  );
}

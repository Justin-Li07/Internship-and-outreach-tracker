import Link from "next/link";
import { getCities } from "@/lib/views";

const ACCENTS = [
  "from-pink-400/25 to-orange-300/20",
  "from-violet-400/25 to-sky-300/20",
  "from-orange-300/25 to-pink-300/20",
  "from-sky-400/25 to-violet-300/20",
];

/** One card per city section. Click → that city's companies + contacts. */
export async function CityGrid() {
  const cities = await getCities();
  if (cities.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {cities.map((c, i) => (
        <Link
          key={c.city.slug}
          href={`/cities/${c.city.slug}`}
          className="card card-hover group relative overflow-hidden p-4"
        >
          <div
            className={`absolute -top-10 -right-10 size-28 rounded-full bg-gradient-to-br blur-2xl transition-opacity group-hover:opacity-100 ${ACCENTS[i % ACCENTS.length]} opacity-70`}
            aria-hidden
          />
          <div className="relative">
            <p className="truncate font-bold tracking-tight">
              {c.city.slug === "remote" ? "🌎 " : "📍 "}
              {c.city.label}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{c.count}</p>
            <p className="text-muted text-xs">
              compan{c.count === 1 ? "y" : "ies"}
              {c.hiring > 0 && <> · {c.hiring} hiring</>}
            </p>
            <p className="text-muted mt-1 text-xs">
              {c.contacts} contact{c.contacts === 1 ? "" : "s"} · {c.contacted} reached
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

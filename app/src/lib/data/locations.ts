/**
 * Group raw scraped locations into city sections.
 * "NYC", "New York", "New York, NY", "Brooklyn, NY" → New York.
 * Display-only: the data files are never changed.
 * Add aliases here when new spellings show up in /data.
 */

export interface City {
  slug: string;
  label: string;
}

const ALIASES: Record<string, string> = {
  // New York
  nyc: "New York",
  ny: "New York",
  "new york": "New York",
  "new york city": "New York",
  manhattan: "New York",
  brooklyn: "New York",
  // SF Bay Area
  sf: "San Francisco",
  "san francisco": "San Francisco",
  "san fran": "San Francisco",
  "bay area": "San Francisco",
  "sf bay area": "San Francisco",
  "san francisco bay area": "San Francisco",
  // Other common spellings
  la: "Los Angeles",
  "los angeles": "Los Angeles",
  "washington dc": "Washington, DC",
  "washington d.c.": "Washington, DC",
  dc: "Washington, DC",
  "toronto": "Toronto",
  gta: "Toronto",
  "montréal": "Montreal",
  "montreal": "Montreal",
  "vancouver": "Vancouver",
  "waterloo": "Waterloo",
  "london": "London",
  "boston": "Boston",
  "cambridge": "Boston",
  "seattle": "Seattle",
  "austin": "Austin",
  "chicago": "Chicago",
  "remote": "Remote",
  "anywhere": "Remote",
  "worldwide": "Remote",
  "distributed": "Remote",
};

/** Country-only values become their own section. */
const COUNTRIES: Record<string, string> = {
  canada: "Canada",
  usa: "United States",
  us: "United States",
  "united states": "United States",
  "united states of america": "United States",
  uk: "United Kingdom",
  "united kingdom": "United Kingdom",
  india: "India",
};

export const UNKNOWN_CITY: City = { slug: "unknown", label: "Unknown location" };

export function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "unknown"
  );
}

const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());

function cityFromPart(part: string): string | null {
  const clean = part
    .replace(/\(.*?\)/g, " ") // "Toronto (Hybrid)"
    .replace(/\b(hybrid|on-?site|in office|hq)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (ALIASES[lower]) return ALIASES[lower];
  if (COUNTRIES[lower]) return COUNTRIES[lower];
  if (/\bremote\b/.test(lower)) return "Remote";

  // "City, Region[, Country]" → look at the city first.
  const [first] = lower.split(",").map((s) => s.trim());
  if (ALIASES[first]) return ALIASES[first];
  if (COUNTRIES[first]) return COUNTRIES[first];
  return titleCase(clean.split(",")[0].trim());
}

/** A company can list several places ("SF / NYC"), so this returns a list. */
export function citiesFor(location: string | null): City[] {
  if (!location || !location.trim()) return [UNKNOWN_CITY];
  const parts = location.split(/\s*(?:\/|;|\||\+|&|\bor\b|\band\b|·)\s*/i);
  const seen = new Map<string, City>();
  for (const p of parts) {
    const label = cityFromPart(p);
    if (label) seen.set(slugify(label), { slug: slugify(label), label });
  }
  return seen.size ? [...seen.values()] : [UNKNOWN_CITY];
}

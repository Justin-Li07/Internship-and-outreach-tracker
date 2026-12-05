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
  // Bay Area cities group with San Francisco.
  "palo alto": "San Francisco",
  "menlo park": "San Francisco",
  "mountain view": "San Francisco",
  "sunnyvale": "San Francisco",
  "san mateo": "San Francisco",
  "redwood city": "San Francisco",
  "san jose": "San Francisco",
  "oakland": "San Francisco",
  "berkeley": "San Francisco",
  "south san francisco": "San Francisco",
  // Other common spellings
  la: "Los Angeles",
  "los angeles": "Los Angeles",
  "washington dc": "Washington, DC",
  "washington d.c.": "Washington, DC",
  "washington, dc": "Washington, DC",
  "washington, d.c.": "Washington, DC",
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
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  delhi: "Delhi",
  "new delhi": "Delhi",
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

/** Placeholder values that mean "we don't know". */
const UNKNOWN_VALUES = new Set(["not stated", "n/a", "na", "unknown", "tbd", "tba", "null", "none", "-"]);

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

interface Place {
  label: string;
  /** Only a country/region was given (e.g. "BY, Germany"), not a city. */
  countryOnly: boolean;
  /** Country named in the same part, if any (last comma part). */
  country: string | null;
}

const countryOf = (part: string) => COUNTRIES[part] ?? titleCase(part);

function placeFromPart(part: string): Place | null {
  const clean = part
    .replace(/\b(hybrid|on-?site|in office|hq)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const lower = clean.toLowerCase();
  if (!lower || UNKNOWN_VALUES.has(lower)) return null;
  const city = (label: string, country: string | null = null): Place => ({ label, countryOnly: false, country });
  if (ALIASES[lower]) return city(ALIASES[lower]);
  if (COUNTRIES[lower]) return { label: COUNTRIES[lower], countryOnly: true, country: COUNTRIES[lower] };
  if (/\bremote\b/.test(lower)) return city("Remote");

  // "City, Region[, Country]" → look at the city first.
  const parts = clean.split(",").map((s) => s.trim()).filter(Boolean);
  const lowerParts = parts.map((s) => s.toLowerCase());
  const country = parts.length > 1 ? countryOf(lowerParts[parts.length - 1]) : null;
  const twoParts = lowerParts.slice(0, 2).join(", "); // "washington, dc"
  if (ALIASES[twoParts]) return city(ALIASES[twoParts], country);
  if (ALIASES[lowerParts[0]]) return city(ALIASES[lowerParts[0]], country);
  if (COUNTRIES[lowerParts[0]]) return { label: COUNTRIES[lowerParts[0]], countryOnly: true, country: COUNTRIES[lowerParts[0]] };
  if (UNKNOWN_VALUES.has(lowerParts[0])) return null;
  // "BY, Germany" / "CT, Spain": a bare region code is not a city → use the country.
  if (/^[A-Z]{2,3}$/.test(parts[0]) && country) return { label: country, countryOnly: true, country };
  return city(titleCase(parts[0]), country);
}

/** A company can list several places ("SF / NYC"), so this returns a list. */
export function citiesFor(location: string | null): City[] {
  // Drop parentheticals first so "(US, Canada team)" can't be split or read as a city.
  const text = (location ?? "").replace(/\([^)]*\)?/g, " ");
  if (UNKNOWN_VALUES.has(text.trim().toLowerCase())) return [UNKNOWN_CITY]; // "N/A" before splitting on "/"
  const parts = text.split(/\s*(?:\/|;|\||\+|&|\bor\b|\band\b|·)\s*/i);
  const places = parts.map(placeFromPart).filter((p): p is Place => p != null);
  // "Barcelona, CT, Spain; CT, Spain" → the region-only part adds nothing.
  const kept = places.filter(
    (p) => !p.countryOnly || !places.some((o) => !o.countryOnly && o.country === p.country),
  );
  const seen = new Map<string, City>();
  for (const { label } of kept) seen.set(slugify(label), { slug: slugify(label), label });
  return seen.size ? [...seen.values()] : [UNKNOWN_CITY];
}

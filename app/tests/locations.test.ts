import { describe, expect, it } from "vitest";
import { citiesFor } from "../src/lib/data/locations";

const labels = (s: string | null) => citiesFor(s).map((c) => c.label);

describe("citiesFor", () => {
  it("merges New York spellings", () => {
    for (const s of ["NYC", "New York", "new york, ny", "New York City", "Brooklyn, NY", "New York, NY, USA"]) {
      expect(labels(s)).toEqual(["New York"]);
    }
  });
  it("handles SF, Toronto, Canada, remote", () => {
    expect(labels("SF")).toEqual(["San Francisco"]);
    expect(labels("San Francisco, CA")).toEqual(["San Francisco"]);
    expect(labels("Toronto, ON, Canada")).toEqual(["Toronto"]);
    expect(labels("Toronto (Hybrid)")).toEqual(["Toronto"]);
    expect(labels("Canada")).toEqual(["Canada"]);
    expect(labels("Remote (US)")).toEqual(["Remote"]);
  });
  it("splits multi-location strings and dedupes", () => {
    expect(labels("SF / NYC")).toEqual(["San Francisco", "New York"]);
    expect(labels("New York; NYC")).toEqual(["New York"]);
  });
  it("falls back to the first part, title-cased, or Unknown", () => {
    expect(labels("berlin, germany")).toEqual(["Berlin"]);
    expect(labels(null)).toEqual(["Unknown location"]);
    expect(labels("  ")).toEqual(["Unknown location"]);
  });
  it("makes stable slugs", () => {
    expect(citiesFor("Montréal, QC")[0].slug).toBe("montreal");
    expect(citiesFor("Washington DC")[0].slug).toBe("washington-dc");
  });
});

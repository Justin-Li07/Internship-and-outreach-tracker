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
  it("uses the country when the first part is only a region code", () => {
    expect(labels("BY, Germany")).toEqual(["Germany"]);
    expect(labels("CT, Spain")).toEqual(["Spain"]);
  });
  it("treats placeholders as Unknown location", () => {
    for (const s of ["Not stated", "N/A", "Unknown", "TBD", "", "null", "Not stated (remote-friendly?)"]) {
      expect(labels(s)).toEqual(["Unknown location"]);
    }
  });
  it("drops a region-only part when a city in the same country is listed", () => {
    expect(labels("Barcelona, CT, Spain; CT, Spain")).toEqual(["Barcelona"]);
    expect(labels("San Francisco, CA, USA; CT, Spain")).toEqual(["San Francisco", "Spain"]);
  });
  it("handles Indian city aliases and multi-country strings", () => {
    expect(labels("San Francisco, CA, USA; Delhi, DL, India")).toEqual(["San Francisco", "Delhi"]);
    expect(labels("New Delhi, DL, India")).toEqual(["Delhi"]);
    expect(labels("Bangalore")).toEqual(["Bengaluru"]);
    expect(labels("Bengaluru, KA, India; Remote")).toEqual(["Bengaluru", "Remote"]);
  });
  it("never crashes on bad encoding (U+FFFD)", () => {
    expect(labels("Paris, �le-de-France, France")).toEqual(["Paris"]);
    expect(() => citiesFor("��, �")).not.toThrow();
  });
  it("keeps parentheticals from splitting or adding cities", () => {
    expect(labels("San Francisco / New York / remote (US, Canada team members)")).toEqual([
      "San Francisco",
      "New York",
      "Remote",
    ]);
    expect(labels("San Francisco, CA (also Munich, London)")).toEqual(["San Francisco"]);
    expect(labels("Chicago, IL (US team); HQ Munich")).toEqual(["Chicago", "Munich"]);
    expect(labels("Toronto (Hybrid")).toEqual(["Toronto"]);
  });
  it("gives sensible cities for every location in the real data", () => {
    const real: [string | null, string[]][] = [
      ["San Francisco, CA, USA", ["San Francisco"]],
      ["New York, NY, USA", ["New York"]],
      ["San Francisco, CA", ["San Francisco"]],
      ["San Francisco, CA, USA; Remote", ["San Francisco", "Remote"]],
      ["London, England, United Kingdom", ["London"]],
      ["Los Angeles, CA, USA", ["Los Angeles"]],
      ["Bengaluru, KA, India", ["Bengaluru"]],
      ["Paris, Île-de-France, France", ["Paris"]],
      ["BY, Germany", ["Germany"]],
      ["Not stated", ["Unknown location"]],
      [null, ["Unknown location"]],
      ["Stockholm, Stockholm County, Sweden", ["Stockholm"]],
      ["Toronto, ON, Canada; Remote", ["Toronto", "Remote"]],
      ["Singapore, Singapore", ["Singapore"]],
      ["Washington, DC, USA", ["Washington, DC"]],
      ["Kuala Lumpur, Federal Territory of Kuala Lumpur, Malaysia", ["Kuala Lumpur"]],
      ["New York, NY, USA; New Delhi, DL, India", ["New York", "Delhi"]],
      ["Palo Alto, CA / remote / Singapore", ["San Francisco", "Remote", "Singapore"]],
      ["San Francisco Bay Area or remote", ["San Francisco", "Remote"]],
      ["Torrance / Los Angeles, CA", ["Torrance", "Los Angeles"]],
      ["Brooklyn, NY", ["New York"]],
    ];
    for (const [input, expected] of real) expect(labels(input), String(input)).toEqual(expected);
  });
  it("makes stable slugs", () => {
    expect(citiesFor("Washington, DC, USA")[0].slug).toBe("washington-dc");
    expect(citiesFor("Montréal, QC")[0].slug).toBe("montreal");
    expect(citiesFor("Washington DC")[0].slug).toBe("washington-dc");
  });
});

describe("Bay Area grouping", () => {
  it("groups Bay Area cities under San Francisco", () => {
    for (const s of ["Palo Alto, CA", "Menlo Park, CA, USA", "San Jose, CA", "Mountain View"]) {
      expect(citiesFor(s).map((c) => c.label)).toEqual(["San Francisco"]);
    }
  });
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { clearScrapedDataCache, getScrapedData } from "../src/lib/data";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "internsync-data-"));
process.env.DATA_DIR = dir;
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("data dir fallback", () => {
  it("uses fixtures when /data is missing, or only whitespace / a BOM", () => {
    expect(getScrapedData().source).toBe("fixtures");
    fs.writeFileSync(path.join(dir, "companies.jsonl"), "﻿\n  \n");
    fs.writeFileSync(path.join(dir, "contacts_email.jsonl"), "");
    clearScrapedDataCache();
    expect(getScrapedData().source).toBe("fixtures");
  });

  it("switches to /data once a file has content, and re-reads when it changes", () => {
    const line = (id: string) => JSON.stringify({ id, name: id, scraped_at: "2026-12-01T00:00:00Z" });
    fs.writeFileSync(path.join(dir, "companies.jsonl"), line("a") + "\n");
    expect(getScrapedData()).toMatchObject({ source: "data", companies: [{ id: "a" }] });
    // Large file: detected from its size without reading it twice.
    const many = Array.from({ length: 200 }, (_, i) => line(`c${i}`)).join("\n");
    fs.writeFileSync(path.join(dir, "companies.jsonl"), many);
    expect(getScrapedData().companies).toHaveLength(200);
  });
});

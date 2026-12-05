import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "internsync-test-"));
process.env.TRACKER_DB = path.join(dir, "test.db");

type Repo = typeof import("../src/lib/db/repo");
let repo: Repo;

beforeAll(async () => {
  repo = await import("../src/lib/db/repo");
});
afterAll(() => {
  // Close the connection first (Windows won't delete an open file).
  (globalThis as { __trackerDb?: { $client: { close(): void } } }).__trackerDb?.$client.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const ids = { contactId: "ct1", companyId: "co1" };

describe("repo (real SQLite)", () => {
  it("goal defaults to 50 and can be changed", () => {
    expect(repo.getGoal()).toBe(50);
    repo.setGoal(75);
    expect(repo.getGoal()).toBe(75);
  });

  it("saves outreach and logs status changes, newest first", () => {
    const r = repo.saveOutreach(ids, { status: "contacted" });
    expect(r.contactedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.nextFollowUp).not.toBeNull();
    repo.saveOutreach(ids, { status: "replied", notes: "They said hi" });
    repo.addLogNote(ids, "Sent portfolio");

    const rec = repo.getAllOutreach().get("ct1")!;
    expect(rec).toMatchObject({ status: "replied", notes: "They said hi" });
    expect(rec.repliedOn).not.toBeNull();

    const events = repo.getCompanyEvents("co1");
    expect(events.map((e) => e.body)).toEqual([
      "Sent portfolio",
      "Notes updated",
      "Contacted → Replied",
      "Not contacted → Contacted",
    ]);
  });

  it("does not log a status change when status is unchanged", () => {
    const before = repo.getCompanyEvents("co1").length;
    repo.saveOutreach(ids, { status: "replied", nextFollowUp: "2027-01-01" });
    expect(repo.getCompanyEvents("co1").length).toBe(before);
    expect(repo.getAllOutreach().get("ct1")!.nextFollowUp).toBe("2027-01-01");
  });
});

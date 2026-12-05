import { describe, expect, it } from "vitest";
import type { Company, Contact } from "../src/lib/data/schema";
import {
  applyUpdate,
  buildQueue,
  companyStatus,
  dashboardStats,
  dueFollowUps,
  isDue,
  type OutreachRecord,
} from "../src/lib/outreach/logic";
import { addDays, isISODate, startOfWeek } from "../src/lib/outreach/dates";

const TODAY = "2026-12-05"; // a Saturday
const NOW = "2026-12-05T12:00:00.000Z";
const base = { contactId: "c1", companyId: "co1" };

const company = (id: string, hiring: boolean | null, name = id): Company => ({
  id, name, hiring, website: null, yc_batch: null, one_liner: null, location: null,
  team_size: null, roles_open: [], source_url: null, scraped_at: NOW,
});
const contact = (id: string, company_id: string, title: string | null, conf: Contact["email_confidence"]): Contact => ({
  id, company_id, title, name: id, linkedin_url: null, email: conf ? `${id}@x.com` : null,
  email_confidence: conf, source_url: null, scraped_at: NOW,
});
const rec = (over: Partial<OutreachRecord>): OutreachRecord => ({
  contactId: "c", companyId: "co", status: "contacted", contactedOn: null, repliedOn: null,
  nextFollowUp: null, notes: "", updatedAt: NOW, ...over,
});

describe("dates", () => {
  it("adds days across month ends and finds Monday", () => {
    expect(addDays("2026-12-30", 5)).toBe("2027-01-04");
    expect(startOfWeek("2026-12-05")).toBe("2026-11-30");
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30");
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // Sunday
  });
});

describe("applyUpdate", () => {
  it("first contact stamps today and a follow-up in 5 days", () => {
    const r = applyUpdate(null, base, { status: "contacted" }, TODAY, NOW);
    expect(r).toMatchObject({ contactedOn: TODAY, nextFollowUp: "2026-12-10", repliedOn: null });
  });

  it("reply stamps repliedOn once; terminal clears follow-up", () => {
    const c = applyUpdate(null, base, { status: "contacted" }, "2026-12-01", NOW);
    const r = applyUpdate(c, base, { status: "replied" }, TODAY, NOW);
    expect(r.repliedOn).toBe(TODAY);
    expect(r.contactedOn).toBe("2026-12-01");
    const later = applyUpdate(r, base, { status: "call_booked" }, "2026-12-07", NOW);
    expect(later.repliedOn).toBe(TODAY);
    const done = applyUpdate(later, base, { status: "rejected" }, "2026-12-08", NOW);
    expect(done.nextFollowUp).toBeNull();
    expect(done.repliedOn).toBe(TODAY);
  });

  it("back to not contacted clears dates; notes persist unless changed", () => {
    const c = applyUpdate(null, base, { status: "contacted", notes: "hi" }, TODAY, NOW);
    const r = applyUpdate(c, base, { status: "not_contacted" }, TODAY, NOW);
    expect(r).toMatchObject({ contactedOn: null, nextFollowUp: null, notes: "hi" });
  });

  it("respects explicit dates", () => {
    const r = applyUpdate(null, base, { status: "contacted", contactedOn: "2026-11-20", nextFollowUp: "2026-11-27" }, TODAY, NOW);
    expect(r).toMatchObject({ contactedOn: "2026-11-20", nextFollowUp: "2026-11-27" });
  });
});

describe("buildQueue", () => {
  it("orders by hiring, then title, then verified > guessed > none", () => {
    const companies = new Map([
      ["hire", company("hire", true, "Hire Co")],
      ["nohire", company("nohire", false, "No Hire Co")],
    ]);
    const contacts = [
      contact("nohire-founder-verified", "nohire", "Founder", "verified"),
      contact("hire-eng-verified", "hire", "Engineer", "verified"),
      contact("hire-founder-guessed", "hire", "Co-founder & CEO", "guessed"),
      contact("hire-growth-verified", "hire", "Growth Lead", "verified"),
      contact("hire-product-none", "hire", "Product Manager", null),
      contact("already", "hire", "Founder", "verified"),
    ];
    const outreach = new Map([["already", rec({ contactId: "already", status: "contacted" })]]);
    const q = buildQueue(contacts, companies, outreach).map((i) => i.contact.id);
    expect(q).toEqual([
      "hire-growth-verified",
      "hire-founder-guessed",
      "hire-product-none",
      "hire-eng-verified",
      "nohire-founder-verified",
    ]);
  });
});

describe("follow-ups and stats", () => {
  it("returns due/overdue, oldest first, skipping terminal", () => {
    const due = dueFollowUps(
      [
        rec({ contactId: "a", nextFollowUp: TODAY }),
        rec({ contactId: "b", nextFollowUp: "2026-12-01" }),
        rec({ contactId: "c", nextFollowUp: "2026-12-06" }),
        rec({ contactId: "d", nextFollowUp: "2026-11-01", status: "offer" }),
      ],
      TODAY,
    );
    expect(due.map((r) => r.contactId)).toEqual(["b", "a"]);
  });

  it("computes counts, reply rate and this week", () => {
    const s = dashboardStats(
      [
        rec({ status: "contacted", contactedOn: "2026-12-01" }),
        rec({ status: "replied", contactedOn: "2026-11-20", repliedOn: "2026-12-02" }),
        rec({ status: "ghosted", contactedOn: "2026-11-10" }),
        rec({ status: "not_contacted" }),
      ],
      10,
      TODAY,
    );
    expect(s.contacted).toBe(3);
    expect(s.replied).toBe(1);
    expect(s.replyRate).toBeCloseTo(1 / 3);
    expect(s.byStatus.not_contacted).toBe(7);
    expect(s.week).toEqual({ start: "2026-11-30", sent: 1, replies: 1 });
  });

  it("company status is the furthest along", () => {
    const m = new Map([
      ["a", rec({ status: "ghosted" })],
      ["b", rec({ status: "replied" })],
    ]);
    expect(companyStatus(["a", "b", "c"], m)).toBe("replied");
    expect(companyStatus([], m)).toBe("not_contacted");
  });
});

describe("hardening", () => {
  it("isISODate rejects impossible calendar days instead of rolling over", () => {
    expect(isISODate("2026-02-28")).toBe(true);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-02-31")).toBe(false);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("2026-12-5")).toBe(false);
    expect(isISODate(20261205)).toBe(false);
  });

  it("reopening a terminal contact schedules a new follow-up", () => {
    const ghosted = rec({ status: "ghosted", contactedOn: "2026-11-01", nextFollowUp: null });
    const r = applyUpdate(ghosted, base, { status: "replied" }, TODAY, NOW);
    expect(r.nextFollowUp).toBe(addDays(TODAY, 5));
    expect(r.repliedOn).toBe(TODAY);
    // A normal step forward keeps "no follow-up" as the user left it.
    const c = rec({ status: "contacted", contactedOn: "2026-11-01", nextFollowUp: null });
    expect(applyUpdate(c, base, { status: "replied" }, TODAY, NOW).nextFollowUp).toBeNull();
  });

  it("week counts include Monday and today, exclude last Sunday and the future", () => {
    const s = dashboardStats(
      [
        rec({ contactId: "a", contactedOn: "2026-11-30" }), // Monday
        rec({ contactId: "b", contactedOn: "2026-11-29" }), // Sunday before
        rec({ contactId: "c", contactedOn: TODAY }),
        rec({ contactId: "d", contactedOn: "2026-12-06" }), // tomorrow
      ],
      4,
      TODAY,
    );
    expect(s.week.sent).toBe(2);
  });

  it("'not contacted' ignores tracking rows for contacts gone from /data", () => {
    const scraped = new Set(["a", "b", "c"]);
    const s = dashboardStats(
      [rec({ contactId: "a" }), rec({ contactId: "gone" }), rec({ contactId: "b", status: "not_contacted" })],
      scraped,
      TODAY,
    );
    expect(s.byStatus.not_contacted).toBe(2); // b and c
    expect(s.contacted).toBe(2); // a and gone: you did reach out to them
  });

  it("isDue skips terminal statuses and future dates", () => {
    expect(isDue(rec({ nextFollowUp: TODAY }), TODAY)).toBe(true);
    expect(isDue(rec({ nextFollowUp: "2026-12-06" }), TODAY)).toBe(false);
    expect(isDue(rec({ nextFollowUp: "2026-12-01", status: "rejected" }), TODAY)).toBe(false);
    expect(isDue(undefined, TODAY)).toBe(false);
  });

  it("queue puts orphan contacts after known companies on ties", () => {
    const companies = new Map([["zed", company("zed", false, "Zed")]]);
    const q = buildQueue(
      [contact("orphan", "aaa-missing", null, null), contact("known", "zed", null, null)],
      companies,
      new Map(),
    );
    expect(q.map((i) => i.contact.id)).toEqual(["known", "orphan"]);
    expect(q[1].company).toBeNull();
  });
});

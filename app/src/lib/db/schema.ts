import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * YOUR tracking data only. Scraped companies/contacts are never copied here;
 * rows reference them by their scraped `id`.
 * Dates are local "YYYY-MM-DD"; timestamps are ISO strings.
 */

/** Current outreach state, one row per contact you've touched. */
export const outreach = sqliteTable(
  "outreach",
  {
    contactId: text("contact_id").primaryKey(),
    companyId: text("company_id").notNull(),
    status: text("status").notNull().default("not_contacted"),
    contactedOn: text("contacted_on"),
    repliedOn: text("replied_on"),
    nextFollowUp: text("next_follow_up"),
    notes: text("notes").notNull().default(""),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [index("outreach_company_idx").on(t.companyId), index("outreach_follow_up_idx").on(t.nextFollowUp)],
);

/** Append-only outreach log: status changes and notes. */
export const outreachEvents = sqliteTable(
  "outreach_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    contactId: text("contact_id").notNull(),
    companyId: text("company_id").notNull(),
    kind: text("kind").notNull(), // "status_change" | "note" | "follow_up"
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    body: text("body"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("events_company_idx").on(t.companyId), index("events_contact_idx").on(t.contactId)],
);

/** Small key/value settings, e.g. the outreach goal. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Future (AI drafting): a `drafts` table { id, contact_id, subject, body, model, created_at }.

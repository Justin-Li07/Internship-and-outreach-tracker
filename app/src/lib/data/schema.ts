import { z } from "zod";

/**
 * Validators for the scraped JSONL files. Mirrors /SCHEMA.md.
 * Optional fields are lenient (missing → null) so small scraper slips don't
 * drop a whole record; required fields and wrong types make a line "malformed".
 */

const isoDate = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: "not an ISO date" });

const nullableString = z.string().nullable().optional().transform((v) => v ?? null);

export const companySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  website: nullableString,
  yc_batch: nullableString,
  one_liner: nullableString,
  location: nullableString,
  team_size: z.number().int().nonnegative().nullable().optional().transform((v) => v ?? null),
  hiring: z.boolean().nullable().optional().transform((v) => v ?? null),
  roles_open: z.array(z.string()).nullable().optional().transform((v) => v ?? []),
  source_url: nullableString,
  scraped_at: isoDate,
});

export const contactSchema = z.object({
  id: z.string().min(1),
  company_id: z.string().min(1),
  name: nullableString,
  title: nullableString,
  linkedin_url: nullableString,
  email: nullableString,
  email_confidence: z
    .enum(["verified", "guessed"])
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  source_url: nullableString,
  scraped_at: isoDate,
});

export type Company = z.infer<typeof companySchema>;
export type Contact = z.infer<typeof contactSchema>;
export type EmailConfidence = Contact["email_confidence"];

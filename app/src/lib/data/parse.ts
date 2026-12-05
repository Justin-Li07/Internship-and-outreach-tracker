import type { z } from "zod";

export interface ParseResult<T> {
  records: T[];
  warnings: string[];
}

/**
 * Parse JSON Lines text. Malformed lines are skipped with a warning — never
 * "fixed" — so one bad scraper write can't take the app down.
 */
export function parseJsonl<S extends z.ZodType>(
  text: string,
  schema: S,
  fileLabel: string,
): ParseResult<z.infer<S>> {
  const records: z.infer<S>[] = [];
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const where = `${fileLabel}:${i + 1}`;

    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      warnings.push(`${where} skipped: invalid JSON`);
      return;
    }

    const result = schema.safeParse(json);
    if (!result.success) {
      const issue = result.error.issues[0];
      const path = issue?.path.join(".") || "(root)";
      warnings.push(`${where} skipped: ${path} ${issue?.message ?? "invalid"}`);
      return;
    }
    records.push(result.data);
  });

  return { records, warnings };
}

# Data Schema

This is the contract between the scrapers (which write `/data`) and the app (which reads `/data`).
**Do not change this file without the repo owner's approval.**

## Format

- All files are **JSON Lines**: one JSON object per line, UTF-8, `\n` line endings.
- Blank lines are allowed and ignored.
- Timestamps (`scraped_at`) are ISO 8601 strings with a timezone, e.g. `2026-12-05T14:03:00Z`.
- Unknown or missing values are `null` (not empty strings).
- `id` values are stable strings: re-scraping the same entity must produce the same `id`.

## `data/companies.jsonl`

| field        | type                | notes                                         |
|--------------|---------------------|-----------------------------------------------|
| `id`         | string              | required, unique                              |
| `name`       | string              | required                                      |
| `website`    | string \| null      | full URL                                      |
| `yc_batch`   | string \| null      | e.g. `"W24"`, `"S25"`                         |
| `one_liner`  | string \| null      |                                               |
| `location`   | string \| null      | e.g. `"San Francisco, CA"`                    |
| `team_size`  | number \| null      | integer                                       |
| `hiring`     | boolean \| null     | `true` if the company is currently hiring     |
| `roles_open` | string[]            | may be empty `[]`                             |
| `source_url` | string \| null      | where this record was scraped from            |
| `scraped_at` | string              | required, ISO 8601                            |

## `data/contacts_linkedin.jsonl` and `data/contacts_email.jsonl`

Both files use the same shape.

| field              | type                                     | notes                                  |
|--------------------|------------------------------------------|----------------------------------------|
| `id`               | string                                   | required; same person = same `id` in both files |
| `company_id`       | string                                   | required; references `companies.id`   |
| `name`             | string \| null                           |                                        |
| `title`            | string \| null                           | e.g. `"Co-founder & CEO"`              |
| `linkedin_url`     | string \| null                           |                                        |
| `email`            | string \| null                           |                                        |
| `email_confidence` | `"verified"` \| `"guessed"` \| null      | null when `email` is null              |
| `source_url`       | string \| null                           |                                        |
| `scraped_at`       | string                                   | required, ISO 8601                     |

## Merge rules (applied by the app, not the scrapers)

- Contacts from the two files are merged on `id`.
- Where both records have a non-null value for a field and they differ, the record with the newer `scraped_at` wins.
- A `null` never overwrites a non-null value from the other file.
- Malformed lines are skipped by the app with a warning. Scrapers should still avoid them.

## Example lines

```json
{"id":"co_acme","name":"Acme AI","website":"https://acme.example","yc_batch":"W25","one_liner":"Agents for invoices","location":"San Francisco, CA","team_size":12,"hiring":true,"roles_open":["Software Engineer Intern"],"source_url":"https://example.com/acme","scraped_at":"2026-12-01T10:00:00Z"}
{"id":"ct_jane_acme","company_id":"co_acme","name":"Jane Doe","title":"Co-founder & CEO","linkedin_url":"https://linkedin.com/in/example","email":"jane@acme.example","email_confidence":"guessed","source_url":"https://example.com/jane","scraped_at":"2026-12-02T09:00:00Z"}
```

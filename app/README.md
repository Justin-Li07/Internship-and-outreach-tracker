# InternSync: internship outreach tracker (app)

Next.js 16 + TypeScript + Tailwind v4, with SQLite (Drizzle + better-sqlite3) for **your tracking data only**.
Scraped companies and contacts stay in `../data/*.jsonl` and are read on each request. They're only re-parsed when a file changes, or when you press **Sync**.

## Run locally

```bash
cd app
npm install
npm run dev          # http://localhost:3000
```

- No `/data` yet? The app shows the fake records in `fixtures/` and a banner says so.
- Tracking data lives in `app/.local/tracker.db` (gitignored). It's created and migrated automatically.
- `npm test` runs the unit and SQLite tests. `npm run build && npm start` runs a production build.

### Env vars (optional)
| var          | default               | meaning                                   |
|--------------|-----------------------|-------------------------------------------|
| `DATA_DIR`   | `../data`             | where the scraped JSONL files are         |
| `TRACKER_DB` | `.local/tracker.db`   | SQLite file for your tracking data        |

## Pages
- `/` has the dashboard (editable goal and progress, counts by status, reply rate, this week), the **city sections**, and the full company list (search, filters, sort).
- `/cities/[slug]` shows one city, with **Companies** and **Contacts** tabs.
- `/companies/[id]` shows company info, contacts with outreach tracking, and the outreach log.
- `/queue` is the to-reach-out list, best first, with one-click **Mark contacted** (today, follow-up in 5 days).
- `/today` lists follow-ups due today or overdue.

## Code map
```
src/lib/data/       read + validate JSONL, merge contacts, city grouping (locations.ts)
src/lib/db/         Drizzle schema, client (auto-migrates), repo (reads/writes + log)
src/lib/outreach/   pure logic: statuses, date rules, queue order, stats (unit-tested)
src/lib/views.ts    per-page queries (filter/sort/paginate on the server)
src/lib/drafting/   seam for AI email drafting (buildDraftContext), not used yet
src/app/actions.ts  server actions (all writes)
```

- **New location spellings:** add them to `ALIASES` in `src/lib/data/locations.ts`.
- **Schema changes to the tracking DB:** edit `src/lib/db/schema.ts`, then run `npx drizzle-kit generate`.

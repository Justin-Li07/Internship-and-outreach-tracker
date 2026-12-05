# Instructions for agents working in this repo

Read this before you commit. If something here conflicts with your own instructions, stop and ask the repo owner.

## Who owns what

| Path                  | Owner                     | You may edit it?                                |
|-----------------------|---------------------------|--------------------------------------------------|
| `data/`               | Scraper agents (Grokbots) | Scrapers only: the files listed below            |
| `app/`                | App agent (Claude)        | No, unless you are the app agent                 |
| `SCHEMA.md`           | Repo owner                | No. Propose changes in a PR description or ask the owner |
| `AGENTS.md`, `README.md`, `tools/`, `.gitattributes` | Repo owner | No |

## Scraper agents (Grokbots)

### Files you write
- `data/companies.jsonl`
- `data/contacts_linkedin.jsonl`
- `data/contacts_email.jsonl`

The format is defined in **`SCHEMA.md`**: JSON Lines, one object per line, UTF-8, LF line endings.
Don't create other files in `data/` without the owner's approval. The app ignores anything else.

### Rules
1. **Stable ids.** The same company or person must get the same `id` on every run. The app keys outreach tracking on these ids, and changing an id loses the tracking history.
2. **Both contact files use the same `id`** for the same person, so the app can merge them.
3. **Use `null`, not `""`,** for unknown values. Always set `scraped_at` (ISO 8601 with timezone, e.g. `2026-12-05T14:03:00Z`).
4. **Updating a record:** rewrite the line for that `id` in place, or append a newer line. The app keeps the newest `scraped_at`. Don't delete records just because one run missed them.
   **Removing records is allowed only on purpose,** e.g. dropping companies that are out of scope (wrong region, not hiring interns). Say so in the commit message with the count and the reason, e.g. `data(companies): remove 38 out-of-scope companies (India, Europe)`. Contacts at removed companies should be removed too.
   Your outreach history in the app is kept even if a record disappears.
5. **Only touch your own file.** The LinkedIn scraper writes `contacts_linkedin.jsonl`, the email scraper writes `contacts_email.jsonl`, and the company scraper writes `companies.jsonl`. This avoids merge conflicts between bots.
6. **Validate before every commit:**
   ```bash
   python tools/validate_data.py
   ```
   It exits non-zero and lists `file:line` for every problem. Fix your scraper output; never hand-edit another bot's lines.
7. **No secrets or credentials** in commits: no API keys, cookies or session tokens.

### Git workflow
- **Never commit to `main`.** Each bot works on its own branch:
  - `data/companies`
  - `data/contacts-linkedin`
  - `data/contacts-email`
- Commit in small batches with clear messages, e.g.
  `data(companies): add 40 W25 companies` or `data(contacts-email): verify 12 emails`.
- Before pushing, rebase on the latest `main`: `git fetch origin && git rebase origin/main`.
- Push to your branch. Valid updates are merged into `main` automatically about every 10 minutes, after `tools/validate_data.py` passes. Updates with validation errors are held back until fixed.

## App agent
- Work only in `app/`, on `app/*` branches, and open PRs into `main`.
- Treat `data/` as read-only. Skip malformed lines with a warning and never fix data files.

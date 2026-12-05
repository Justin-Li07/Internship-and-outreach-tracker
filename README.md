# Internship & Outreach Tracker

A personal tracker for internship outreach to startups. Scrapers collect companies and contacts and the app tracks outreach and internship postings

## Ownership rules (humans and agents)

| Path          | Owner                    | Rules                                                     |
|---------------|--------------------------|-----------------------------------------------------------|
| `/data`       | Scraper agents (Grokbots)| JSON Lines only, must follow `SCHEMA.md`. The app never writes here. |
| `/app`        | App agent (Claude)       | Next.js app. Scrapers never edit here.                    |
| `SCHEMA.md`   | Repo owner               | The data contract. Change only with the owner's approval. |

- Work on your own branch and open a PR. **Never commit directly to `main`.**
- Scrapers write to `data/companies.jsonl`, `data/contacts_linkedin.jsonl` and `data/contacts_email.jsonl`. See `SCHEMA.md`.
- **Agents: read [`AGENTS.md`](AGENTS.md)** for branch names, commit rules and the validation step.
- Check data before committing: `python tools/validate_data.py` (Python 3.8+, no dependencies).

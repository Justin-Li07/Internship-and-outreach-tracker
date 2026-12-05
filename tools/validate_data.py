#!/usr/bin/env python3
"""Validate data/*.jsonl against SCHEMA.md.

Usage:  python tools/validate_data.py [data_dir]
Exit code 0 = all good (warnings allowed), 1 = errors found.
Standard library only. Read-only: never modifies the data files.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data"

STR, NSTR, NINT, NBOOL, STRLIST, DATE, CONF = (
    "string", "string|null", "integer|null", "boolean|null", "string[]", "iso-date", "confidence",
)

COMPANY = {
    "id": STR, "name": STR, "website": NSTR, "yc_batch": NSTR, "one_liner": NSTR,
    "location": NSTR, "team_size": NINT, "hiring": NBOOL, "roles_open": STRLIST,
    "source_url": NSTR, "scraped_at": DATE,
}
CONTACT = {
    "id": STR, "company_id": STR, "name": NSTR, "title": NSTR, "linkedin_url": NSTR,
    "email": NSTR, "email_confidence": CONF, "source_url": NSTR, "scraped_at": DATE,
}
FILES = {
    "companies.jsonl": COMPANY,
    "contacts_linkedin.jsonl": CONTACT,
    "contacts_email.jsonl": CONTACT,
}


def check_value(kind: str, v) -> str | None:
    if kind == STR:
        return None if isinstance(v, str) and v.strip() else "must be a non-empty string"
    if kind == NSTR:
        if v == "":
            return 'WARN:use null instead of ""'
        return None if v is None or isinstance(v, str) else "must be a string or null"
    if kind == NINT:
        ok = v is None or (isinstance(v, int) and not isinstance(v, bool) and v >= 0)
        return None if ok else "must be a non-negative integer or null"
    if kind == NBOOL:
        return None if v is None or isinstance(v, bool) else "must be true, false or null"
    if kind == STRLIST:
        ok = isinstance(v, list) and all(isinstance(x, str) for x in v)
        return None if ok else "must be an array of strings"
    if kind == CONF:
        return None if v in ("verified", "guessed", None) else 'must be "verified", "guessed" or null'
    if kind == DATE:
        if not isinstance(v, str):
            return "must be an ISO 8601 string"
        try:
            d = datetime.fromisoformat(v.replace("Z", "+00:00"))
        except ValueError:
            return "is not a valid ISO 8601 timestamp"
        return None if d.tzinfo else "needs a timezone, e.g. 2026-12-05T14:03:00Z"
    return None


def validate_file(path: Path, spec: dict) -> tuple[list[str], list[str], set[str], list[tuple[int, str]]]:
    errors, warnings, ids, refs = [], [], set(), []
    raw = path.read_bytes()
    if b"\r\n" in raw:
        warnings.append(f"{path.name}: uses CRLF line endings; please write LF")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return [f"{path.name}: not valid UTF-8"], warnings, ids, refs

    for n, line in enumerate(text.splitlines(), 1):
        if not line.strip():
            continue
        where = f"{path.name}:{n}"
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as e:
            errors.append(f"{where}: invalid JSON ({e.msg})")
            continue
        if not isinstance(obj, dict):
            errors.append(f"{where}: each line must be a JSON object")
            continue
        for field, kind in spec.items():
            if field not in obj:
                if kind in (STR, DATE):
                    errors.append(f"{where}: missing required field '{field}'")
                else:
                    warnings.append(f"{where}: missing '{field}' (use null if unknown)")
                continue
            problem = check_value(kind, obj[field])
            if problem and problem.startswith("WARN:"):
                warnings.append(f"{where}: '{field}' {problem[5:]}")
            elif problem:
                errors.append(f"{where}: '{field}' {problem}")
        extra = set(obj) - set(spec)
        if extra:
            warnings.append(f"{where}: unknown field(s) {sorted(extra)} (not in SCHEMA.md)")
        if spec is CONTACT and obj.get("email") is None and obj.get("email_confidence") is not None:
            warnings.append(f"{where}: email_confidence set but email is null")
        if isinstance(obj.get("id"), str):
            if obj["id"] in ids:
                warnings.append(f"{where}: duplicate id '{obj['id']}' (newest scraped_at wins)")
            ids.add(obj["id"])
        if spec is CONTACT and isinstance(obj.get("company_id"), str):
            refs.append((n, obj["company_id"]))
    return errors, warnings, ids, refs


def main() -> int:
    if not DATA_DIR.is_dir():
        print(f"No data directory at {DATA_DIR}; nothing to validate.")
        return 0

    all_errors, all_warnings = [], []
    company_ids: set[str] | None = None
    contact_refs: list[tuple[str, int, str]] = []

    for name, spec in FILES.items():
        path = DATA_DIR / name
        if not path.exists():
            print(f"- {name}: not present (ok)")
            continue
        errors, warnings, ids, refs = validate_file(path, spec)
        all_errors += errors
        all_warnings += warnings
        if name == "companies.jsonl":
            company_ids = ids
        contact_refs += [(name, n, cid) for n, cid in refs]
        print(f"- {name}: {len(ids)} record(s), {len(errors)} error(s), {len(warnings)} warning(s)")

    for name in sorted(p.name for p in DATA_DIR.iterdir() if p.is_file()):
        if name not in FILES and not name.startswith("."):
            all_warnings.append(f"{name}: unexpected file in data/ (the app ignores it)")

    if company_ids is not None:
        missing = [(f, n, c) for f, n, c in contact_refs if c not in company_ids]
        if missing:
            all_warnings.append(f"{len(missing)} contact(s) reference a company_id not in companies.jsonl")
            for f, n, c in missing[:10]:
                all_warnings.append(f"  {f}:{n}: company_id '{c}'")

    for w in all_warnings:
        print(f"WARN  {w}")
    for e in all_errors:
        print(f"ERROR {e}")
    print("OK" if not all_errors else f"FAILED: {len(all_errors)} error(s)")
    return 1 if all_errors else 0


if __name__ == "__main__":
    sys.exit(main())

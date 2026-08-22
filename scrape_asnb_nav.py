#!/usr/bin/env python3
from __future__ import annotations

import csv
import os
from datetime import date, datetime
from typing import Iterable, List, Tuple
from zoneinfo import ZoneInfo

import certifi
import requests

URL = "https://www.asnb.com.my/api/daily-nav?locale=en"
DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
CSV_PATH = os.path.join(DATA_DIR, "asnb_nav.csv")
DOCS_CSV_PATH = os.path.join(os.path.dirname(__file__), "docs", "data", "asnb_nav.csv")
DEFAULT_TZ = "Asia/Kuala_Lumpur"

# The ASNB site revamp renamed some funds; normalize old names to the
# current ones so old and new data land under the same fund.
FUND_RENAME = {
    "ASN": "Amanah Saham Nasional",
    "ASN Imbang 3": "ASN Imbang 3 Global",
}


def parse_nav_rows(payload: dict) -> List[Tuple[str, float]]:
    try:
        daily_nav = payload["data"]["dailyNav"]
    except (TypeError, KeyError):
        raise ValueError("Daily NAV data missing in API response")

    rows: List[Tuple[str, float]] = []
    for section in ("Fixed Price", "Variable Price"):
        section_data = daily_nav.get(section, {})
        for item in section_data.get("data", []):
            if not isinstance(item, dict):
                continue
            for fund, nav_str in item.items():
                if not fund:
                    continue
                try:
                    nav = float(nav_str)
                except (TypeError, ValueError):
                    continue
                fund = FUND_RENAME.get(fund, fund)
                rows.append((fund, nav))

    if not rows:
        raise ValueError("No NAV rows parsed from API response")

    return rows


def read_existing(csv_path: str) -> dict[tuple[str, str], float]:
    existing: dict[tuple[str, str], float] = {}
    if not os.path.exists(csv_path):
        return existing

    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            key = (row["date"], row["fund"])
            try:
                existing[key] = float(row["nav"])
            except (ValueError, KeyError):
                continue
    return existing


def write_csv(csv_path: str, rows: Iterable[tuple[str, str, float]]) -> None:
    os.makedirs(os.path.dirname(csv_path), exist_ok=True)
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["date", "fund", "nav"])
        for row in rows:
            writer.writerow(row)


def main() -> int:
    ca_bundle = os.getenv("ASNB_CA_BUNDLE")
    insecure = os.getenv("ASNB_INSECURE", "0") == "1"
    verify = False if insecure else (ca_bundle or certifi.where())
    response = requests.get(URL, timeout=30, verify=verify)
    response.raise_for_status()

    nav_rows = parse_nav_rows(response.json())
    date_override = os.getenv("ASNB_DATE")
    if date_override:
        today = date.fromisoformat(date_override).isoformat()
    else:
        today = datetime.now(ZoneInfo(DEFAULT_TZ)).date().isoformat()

    existing = read_existing(CSV_PATH)
    for fund, nav in nav_rows:
        existing[(today, fund)] = nav

    merged_rows = [
        (d, f, nav) for (d, f), nav in existing.items()
    ]
    merged_rows.sort(key=lambda r: (r[0], r[1]))

    write_csv(CSV_PATH, merged_rows)
    if os.path.isdir(os.path.dirname(DOCS_CSV_PATH)):
        write_csv(DOCS_CSV_PATH, merged_rows)

    print(f"Saved {len(nav_rows)} NAV rows for {today} -> {CSV_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
from __future__ import annotations

import csv
import os
from collections import defaultdict
from typing import Dict, List

from flask import Flask, jsonify, render_template, request

BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, "data", "asnb_nav.csv")

# Funds no longer offered by ASNB. History is kept in the CSV but the
# fund is hidden from the active fund list.
ARCHIVED_FUNDS = {"ASN Equity Malaysia"}

# Shorter display labels for the fund dropdown; the CSV/lookup key stays unchanged.
FUND_LABELS = {"Amanah Saham Nasional": "ASN"}

# Explicit dropdown order (by fund key). Funds not listed here sort
# alphabetically by their display label after the ones listed here.
FUND_ORDER = [
    "ASB",
    "ASB 2",
    "ASB 3 Didik",
    "ASM",
    "ASM 2 Wawasan",
    "ASM 3",
    "Amanah Saham Nasional",
    "ASN Equity 2",
    "ASN Equity 3",
    "ASN Equity Global",
    "ASN Equity 5",
    "ASN Imbang 1",
    "ASN Imbang 2",
    "ASN Imbang 3 Global",
    "ASN Sara 1",
    "ASN Sara 2",
    "ASN Sukuk",
]


def fund_sort_key(fund: str) -> tuple:
    try:
        return (0, FUND_ORDER.index(fund))
    except ValueError:
        return (1, FUND_LABELS.get(fund, fund))

app = Flask(__name__)


def load_nav_data() -> Dict[str, List[dict]]:
    data: Dict[str, List[dict]] = defaultdict(list)
    if not os.path.exists(DATA_PATH):
        return data

    with open(DATA_PATH, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            fund = row.get("fund")
            date = row.get("date")
            nav_str = row.get("nav")
            if not fund or not date or not nav_str:
                continue
            try:
                nav = float(nav_str)
            except ValueError:
                continue
            data[fund].append({"date": date, "nav": nav})

    for fund in data:
        data[fund].sort(key=lambda r: r["date"])

    return data


@app.route("/")
def index():
    data = load_nav_data()
    funds = sorted((f for f in data if f not in ARCHIVED_FUNDS), key=fund_sort_key)
    archived_funds = sorted((f for f in data if f in ARCHIVED_FUNDS), key=fund_sort_key)
    return render_template(
        "index.html", funds=funds, archived_funds=archived_funds, fund_labels=FUND_LABELS
    )


@app.route("/api/funds")
def api_funds():
    data = load_nav_data()
    return jsonify(
        {
            "funds": sorted((f for f in data if f not in ARCHIVED_FUNDS), key=fund_sort_key),
            "archived_funds": sorted(
                (f for f in data if f in ARCHIVED_FUNDS), key=fund_sort_key
            ),
        }
    )


@app.route("/api/nav")
def api_nav():
    fund = request.args.get("fund", "")
    data = load_nav_data()
    if fund not in data:
        return jsonify({"fund": fund, "series": []})
    return jsonify({"fund": fund, "series": data[fund]})


if __name__ == "__main__":
    app.run(debug=True)

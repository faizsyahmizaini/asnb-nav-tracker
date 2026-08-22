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
    funds = sorted(f for f in data if f not in ARCHIVED_FUNDS)
    archived_funds = sorted(f for f in data if f in ARCHIVED_FUNDS)
    return render_template(
        "index.html", funds=funds, archived_funds=archived_funds, fund_labels=FUND_LABELS
    )


@app.route("/api/funds")
def api_funds():
    data = load_nav_data()
    return jsonify(
        {
            "funds": sorted(f for f in data if f not in ARCHIVED_FUNDS),
            "archived_funds": sorted(f for f in data if f in ARCHIVED_FUNDS),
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

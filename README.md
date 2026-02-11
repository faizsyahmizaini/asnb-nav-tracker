# ASNB NAV Scraper

Scrapes daily NAV prices from https://www.asnb.com.my/dpv2_thedisplay-tv_EN.php and stores them in a CSV file for charting.

## Setup

Install dependencies:

- `pip install -r requirements.txt`

## Run once

- `python scrape_asnb_nav.py`

Data will be stored at `data/asnb_nav.csv` with columns: `date`, `fund`, `nav`.

## Webapp

Start the charting webapp:

- `python app.py`

Open http://127.0.0.1:5000 in your browser.

## GitHub Pages (static)

Static site lives in [docs/index.html](docs/index.html) and reads data from [docs/data/asnb_nav.csv](docs/data/asnb_nav.csv).

Enable Pages:

1) Push this repo to GitHub.
2) In GitHub → Settings → Pages → Source: `Deploy from a branch`, Branch: `main`, Folder: `/docs`.

Your site will be at: https://<username>.github.io/<repo>/

## GitHub Actions (daily scraper)

Workflow file: [.github/workflows/scrape.yml](.github/workflows/scrape.yml)

It runs daily at 6:05 AM UTC and commits updated CSVs back to the repo.

## Schedule daily (cron)

Example: run every day at 6:05 AM local time.

```
5 6 * * * /usr/bin/env python /ABS/PATH/TO/scrape_asnb_nav.py >> /ABS/PATH/TO/cron.log 2>&1
```

## Schedule daily (macOS launchd)

Created launchd files:

- [scripts/run_scraper.sh](scripts/run_scraper.sh)
- /Users/squarebowl/Library/LaunchAgents/com.asnb.navscraper.plist

Load the agent:

- `launchctl load /Users/squarebowl/Library/LaunchAgents/com.asnb.navscraper.plist`

Unload if needed:

- `launchctl unload /Users/squarebowl/Library/LaunchAgents/com.asnb.navscraper.plist`

Logs:

- `logs/scraper.out.log`
- `logs/scraper.err.log`

# Analytics Engineers Job Descriptions

A corpus of European analytics engineering job postings, collected for research into whether industry survey claims (primarily dbt Labs' annual State of Analytics Engineering reports) are reflected in actual employer hiring language.

## Directory Structure

```
analytics-engineers-job-descriptions/
├── data/                     # Job description records (one folder per JD)
│   └── YYYY-MM-DD_company_role/
│       ├── {jd_id}.json      # Structured Layer B classification
│       └── jd_archive.md     # Raw verbatim JD text
├── site/                     # Source of the public site (see site/README.md)
│   ├── pages/                # The story, the data, the toolkit, the methodology
│   ├── partials/             # Shared head, masthead and footer
│   └── assets/               # CSS and JS
├── analysis/                 # Cross-reference analysis & reports
│   ├── report.md             # Full analysis vs dbt Labs reports
│   ├── data.json             # Compiled classification dataset (generated)
│   ├── responsibility_taxonomy.py  # Responsibility-theme classification + stats
│   └── jd_traces/            # 3-run LLM consistency checks
├── scripts/                  # Python tools
│   ├── write_jd.py           # Convert classified JD JSON → output files
│   ├── check_duplicate_jd.py # Pre-scrape duplicate check against data/
│   ├── regenerate_report.py  # Compile data.json + print summary statistics
│   ├── build_site.py         # Build the site into site/dist
│   ├── check_site.py         # Render every page in a headless browser and fail on errors
│   └── compile_data.py       # Compile-only helper
├── REGENERATE.md             # How to regenerate the derived artifacts
└── README.md                 # This file
```

The classification and regeneration procedures live in `.claude/skills/` as the
`/classify-jd` and `/regenerate-analysis` skills.

## Quick Start

See [`analysis/report.md`](analysis/report.md) for the full analysis and key findings.

## Opening the site

Build the site, then serve it:

```bash
python3 scripts/build_site.py --serve 8000
```

Then open:
- [http://localhost:8000/](http://localhost:8000/) — the story: seven short chapters with the headline findings
- [http://localhost:8000/full-analysis.html](http://localhost:8000/full-analysis.html) — the data, sorted into seven themes, with every chart, test and quote
- [http://localhost:8000/toolkit.html](http://localhost:8000/toolkit.html) — checklists for reading an ad and questions for writing one
- [http://localhost:8000/methodology.html](http://localhost:8000/methodology.html) — how the ads were collected, read and tested

The built pages also open straight from disk, from `site/dist/index.html`. See [`site/README.md`](site/README.md) for how the build works.

# The site

The public site, built from `site/` into `site/dist` by `scripts/build_site.py`. The build uses only the Python standard library.

## Build and check

- [ ] Build: `python3 scripts/build_site.py`. It fails on unresolved directives, broken local links, script syntax errors and CSS rules nothing uses.
- [ ] Serve the build: `python3 scripts/build_site.py --serve 8000`
- [ ] Check every page renders: `./.venv/bin/python scripts/check_site.py` (needs Playwright in `.venv`; screenshots go to `site/dist-shots`)

- [ ] Redraw the link-preview picture after the data changes: `./.venv/bin/python scripts/share_card.py` (after a build). It writes `assets/share.png` from the story page's four headline figures.

GitHub Pages runs the same build on every push to `main` that touches the site or its data.

## Pages

| Page | File | What it holds |
|---|---|---|
| The story | `pages/index.html` | Seven short chapters, one finding each |
| The data | `pages/full-analysis.html` | Seven themed tabs with every chart, test and quote |
| Check or write an ad | `pages/toolkit.html` | Checklists for job seekers, questions for hiring managers |
| How this was made | `pages/methodology.html` | Collection, coding, reliability, tests and limits |

## Template directives

- **`{% include NAME %}`** inserts `partials/NAME.html`.
- **`{% fact NAME %}`** inserts a corpus figure from `facts_for()` in the build script. Use it for every count in page text; never type a number in.
- **`{% active PAGE %}`** marks the current page in the masthead.
- **`{% asset PATH %}`** links an asset with a content hash, so browsers fetch the new file after a change.

## Data

The build writes the data as scripts under `dist/data/`, so pages also open from disk. `ads.js` and `themes.js` load on every page; `quotes.js` and `evidence.js` load on the data page only, after it first renders. The build also writes `sitemap.xml`, and each page's `<head>` carries a canonical link and schema.org JSON-LD for the page and the dataset, from `structured_data()`. The downloads `data.json`, `responsibility_classification.json` and `data/ads.csv` are copied alongside.

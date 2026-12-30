---
name: regenerate-analysis
description: Regenerate analysis/data.json and compute statistics when new JDs are added to the corpus
allowed-tools: Bash Read Write
argument-hint: '[--data-only]'
---

Regenerate the analysis pipeline after new JDs are added to the corpus.

**Usage:**
```bash
/regenerate-analysis                # Full regeneration (compile + analyze)
/regenerate-analysis --data-only    # Just recompile data.json (faster)
```
`--data-only` is a flag to `scripts/regenerate_report.py` specifically — it only affects the `data.json` compile step. It has no effect on `analysis/responsibility_taxonomy.py` (step 3 below), which is a separate script with its own invocation and no equivalent fast-path flag; run it explicitly (or skip it) regardless of whether `--data-only` was passed.

**What this does:**

1. **Compiles all individual JD JSON files** from `data/{jd_id}/{jd_id}.json` into a single `analysis/data.json`, keeping at most 6 ads per employer (`scripts/employer_cap.py`; Amazon, AWS and Prime Video count as one). Report the corpus as ads analysed (the `data.json` count) and ads collected (the `data/` count); the compile prints how many the cap left out
2. **Analyzes all Layer B dimensions** across the analytical cohort (rigour, domain risk, team maturity, autonomy, AI role, testing framing, loss aversion)
3. **Regenerates the responsibility-theme classification** (`./.venv/bin/python analysis/responsibility_taxonomy.py`) — reads each JD's `responsibilities` bullets (captured at classification time and stored per-JD, reaching the script via `data.json`), classifies them against the 16-theme taxonomy, and recomputes every theme × Layer B dimension relationship (construct-overlap screen, clean-findings list, featured/stratification-checked relationships) fresh against the current corpus

   **This script needs scipy** — it is the pipeline's only third-party dependency. Set up once with `python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt`, then invoke it as `./.venv/bin/python`, not bare `python3`. A bare `python3` run dies on `ModuleNotFoundError: No module named 'scipy'`, and if you have piped its output through `grep` you will see an empty result rather than the error — check the exit code, don't assume a silent run succeeded.

   The script prints which path each JD's bullets came from — two paths, e.g. `(bullet sources: 636 captured at classification, 0 regex-extracted)`. **`captured` should be the whole corpus, and `regex` should be 0.** Any JD falling through to `regex` is one whose record predates the `responsibilities` field; the script names each one under a `!!` warning. Re-run `/classify-jd` on it or backfill it, rather than letting it ride — mixed extraction methods make method correlate with corpus vintage, which contaminates the §4.13 trend claims. (Records written after 2026-08-31 cannot land here: `scripts/write_jd.py` now refuses a record with no `responsibilities` field at all, which is how one previously reached this warning.)
4. **Prints summary statistics** ready for copying into `analysis/report.md`
5. **Rebuild the site with `python3 scripts/build_site.py`.** It reads `data.json` and `responsibility_classification.json` and writes `site/dist`, with the data split into `data/ads.js`, `themes.js`, `quotes.js`, `evidence.js` and `consistency.js`. Run step 3 first, or the responsibility panels show the old themes. No page edits are needed to update numbers. Then run `./.venv/bin/python scripts/check_site.py`, which loads every page at desktop and phone width and fails on script errors, empty panels or `NaN`.

**When to use:**

After you:
- Add new JDs to the corpus (via `/classify-jd` or manual addition to `data/`)
- Want to update the site with new data
- Need current statistics for the markdown report

**The pipeline:**

```
data/{jd_id}/{jd_id}.json (individual JD records — Layer B codes
           ↓               AND verbatim `responsibilities` bullets)
scripts/regenerate_report.py
           ↓
analysis/data.json (single compiled source)
           ↓                              ↘
scripts/build_site.py  ←──────────────────  analysis/responsibility_taxonomy.py
(site/ → site/dist)                           ↓ (reads bullets from data.json,
           ↓                                     classifies them into themes)
GitHub Pages (built in CI by                  responsibility_classification.json
 .github/workflows/deploy-pages.yml)          (merged client-side — see
                                               RT_THEME_FIELDS in site/assets/panels.js)
```

**The architectural rule this encodes:** anything requiring comprehension of the JD is captured **once, per-JD, next to its archive** — Layer B codes and responsibility bullets alike, both written by `/classify-jd`, never machine-overwritten. Anything **computable** from those captures is derived centrally and is disposable — `data.json`, the theme tags, the relationship stats. Deleting every generated file in `analysis/` must always be safe and fully recoverable by re-running this pipeline. If you are ever tempted to add a hand-authored input under `analysis/`, it belongs in `data/{jd_id}/` instead — that is exactly how `responsibility_bullets_llm.json` became an unreproducible input nothing could rebuild.

**After regeneration:**

1. Rebuild and open the site: `python3 scripts/build_site.py --serve 8000`
2. **Update `analysis/report.md`** with statistics from the script output:
   - **Preamble** (§0): update corpus size, date, and count of JDs added in this batch
   - **§3 (The dataset)**: update role-type breakdown table and analytical cohort size
   - **§3 (Corpus vintages)**: add a line describing the new JDs added and their distribution (maturity, risk, seniority)
   - **§4.1–4.8**: update all percentage tables and key statistics with new n's; flag where % changed >2pp
   - **§4.10–4.12** (AI role, testing, loss aversion): check if new JDs were coded on these dimensions; update sample sizes
   - **§4.13 (Responsibility language)**: see step 3 below — this section is largely regenerated by rerunning the script, not hand-updated
   - **§5 (Survey comparison)**: update n's and re-check claimed gaps against new data
   - **§9.4 (What n supports)**: update confidence intervals and cite the new corpus size
3. **Regenerate the responsibility-theme taxonomy: `./.venv/bin/python analysis/responsibility_taxonomy.py`.** (Not bare `python3` — it dies on `ModuleNotFoundError: No module named 'scipy'`; see the venv note in step 3 of "What this does".)
   - This recomputes every theme × Layer B dimension relationship fresh (`responsibility_taxonomy.md`'s "Responsibility themes vs. Layer B dimensions" section, `responsibility_classification.json`'s `dimension_relationships` key) — construct-overlap screen, clean-findings list, and the hardcoded "featured" relationships in `compute_dimension_relationships()`.
   - **Auto-correlation / construct-overlap check runs automatically** (`OVERLAP_PAIRS` in the script) — but if new dimensions or themes are added, re-examine whether any new pairing shares trigger vocabulary with an existing theme's regex or a dimension's coding rubric, and add it to `OVERLAP_PAIRS` if so. A pairing that "just barely" avoids sharing exact words but clearly detects the same underlying textual phenomenon (e.g. two different words both describing testing) should still be flagged — the test is "would these plausibly move together mechanically, because of how they're coded, independent of the corpus," not "do the regex strings literally match."
   - **The three "featured" relationships in `compute_dimension_relationships()` are hardcoded, not auto-selected** — re-picking which relationships to feature after a corpus update is a judgment call, same as picking which chi-square panels go in `report.md` §4.9. If a previously-featured relationship's effect size collapses or its p-value crosses back above 0.01 (same "significance is not permanent" rule as the rest of this document), demote it to the debunked-example slot or drop it, following the wording rule below (don't write "no longer holds" — restate the current finding plainly, or if it becomes a null result, move it into the report's negative-results framing). If a new relationship in the clean-findings list looks like a stronger candidate than an existing featured one (larger V, survives its own stratification check), it's fair to promote it — but re-run at least one stratification check before featuring anything new; the debunked architecture/work_arrangement example exists specifically because the clean-findings screen alone isn't sufficient evidence.
   - **Do not reintroduce a central bullets file.** `responsibility_bullets_llm.json` — a hand-curated `jd_id -> [bullets]` map that supplied bullets for JDs the regex couldn't parse — was **deleted** in `f6ed3a3`, not merely retired; eight consecutive batches had required hand-extending it. Bullets now come from each JD's own record, captured by `/classify-jd` and verbatim-checked by `scripts/write_jd.py`. A JD missing bullets is fixed by backfilling **its** record, never by adding a central file back — putting captured judgment into `analysis/` is the exact problem this architecture removed. The regex extractor in `responsibility_taxonomy.py` is likewise frozen: do not add alternations to `START_RE` when a new batch's heading phrasing isn't matched. It is a compatibility fallback, not the extraction path, and its known failure is silent under-extraction on postings that split responsibilities across two headings.
4. **Re-test every relationship panel and null-result entry against the new n — significance is not permanent:**
   - Recompute χ² / Cramér's V (or the relevant test) for every panel and null result in `site/assets/panels.js`, and for every claim in `report.md` §4.9's "Summary of relationships tested", against the current corpus.
   - **If a panel that was previously significant drops below p<0.05 (or its effect size falls below the floor already used elsewhere on the page, e.g. Cramér's V≈0.1), remove it — don't keep it on the page reframed as "retracted," "revised," or "a finding that dissolved."** The dashboard and report describe the current state of the evidence, not the page's own edit history. A reader has no access to — and no reason to care about — an earlier draft they never saw.
   - If the relationship is still worth documenting as a considered-and-rejected hypothesis, it can live in the null-results section (`nullGrid` / report.md negative-results), but written as a plain "we tested X, here's what we found" — not as a callback to a prior claim. Strip phrasing like "an earlier draft claimed," "this page used to assert," "no longer survives," "dissolved," etc. wherever it appears.
   - Conversely, if a null result crosses into significance with more data, promote it out of the null section into a findings panel, written fresh (not as "now confirmed").
   - This check runs every regeneration, not just when something visibly breaks — corpus growth silently erodes marginal findings between runs.
   - This applies equally to the "Responsibility language" panels and to §4.13 — they're not exempt from the significance-flip rule just because they're a newer, more exploratory layer.
5. **Check whether any claim citing the dbt Labs "State of Analytics Engineering" survey (in `site/pages/` or `report.md`) needs a live hyperlink to the source report** (currently `https://www.getdbt.com/resources/state-of-analytics-engineering-2026` for the 2026 edition — update to whichever year's report a claim is citing). Every inline stat pulled from that survey (e.g. "72% daily AI coding use") should link to the report it came from, not just name it. If dbt publishes a newer annual edition, update the cited numbers and the link together.
6. Open `full-analysis.html` from the build and spot-check the role and region filters on a few tabs. Include at least one responsibility panel, to confirm `responsibility_classification.json` merged (its text shows real percentages; see `RT_THEME_FIELDS` in `site/assets/panels.js`).
7. **Check the story page shows the new corpus size.** Counts in page text come from `{% fact NAME %}` directives, filled by `facts_for()` in `scripts/build_site.py`. The figures strip and charts compute from the data at load. The toolkit's figures come from `computeFacts()` in `site/assets/toolkit.js`. Any typed-in number is a bug: replace it with a fact.
8. Commit all files with message like:
   ```
   feat(analysis): regenerate with 12 new JDs (Doodle, Orange, MoonPay, etc.)
   
   - 260 total JDs (240 in analytical cohort, +12 from 2026-07-16)
   - Rigour: 75% (stable), dbt: 65%, mid-stage: 64%
   - Updated all statistics tables in report.md
   - No pattern breaks; early confidence-interval tightening on core dimensions
   ```

**Example output:**

```
======================================================================
STEP 1: Compile data.json
======================================================================
  ✓ 2026-04-08_lego_senior-analytics-engineer
  ... (248 JDs total)
✓ Compiled 248 JDs → analysis/data.json

======================================================================
STEP 2: Analyze dimensions
======================================================================
  Total records: 248
  Analytical cohort (AE/BI + team_lead): 228
  
  velocity_vs_rigour: rigour 170 (75%), mixed 52, velocity 6
  domain_risk: moderate 158 (69%), high 57, low 13
  data_team_maturity: mid 145 (64%), mature 56, early 27
  stakeholder_orientation: internal_data 115 (50%), mixed 39, ...
  autonomy_level: execution 87 (38%), strategic 81, mixed 60
  
  has_dbt (AE/BI): 143/220 (65%)
  ai_role (coded n=86): none 71 (83%), ai_enabler 14 (16%)
  testing_framing (coded n=86): responsibility 51 (59%), absent 31
  loss_aversion_framing (coded n=86): moderate 53 (62%), none 21
```

**Files involved:**

- `scripts/regenerate_report.py` — main regeneration script (data.json compile)
- `scripts/compile_data.py` — helper that aggregates JSON files
- `analysis/data.json` — output (read by `scripts/build_site.py`)
- `data/{jd_id}/{jd_id}.json` — **source of truth.** Layer B codes *and* the verbatim `responsibilities` bullets. Hand/agent-authored via `/classify-jd`; never machine-overwritten by this pipeline
- `requirements.txt` / `.venv/` — scipy, the pipeline's only third-party dependency (see step 3)
- `analysis/responsibility_taxonomy.py` — responsibility-theme classification + theme×dimension relationship analysis; run separately, after `data.json` is current. Needs `./.venv/bin/python`
- `analysis/responsibility_bullets.json`, `analysis/responsibility_classification.json`, `analysis/responsibility_taxonomy.md` — outputs of `responsibility_taxonomy.py`, fully regenerated (not hand-edited) on every run
- `analysis/report.md` — output (manual table updates from printed stats; §4.13 draws from `responsibility_taxonomy.md`)
- `site/` — the site source. `pages/` holds the four pages, `assets/panels.js` the relationship panels and null results, `assets/viz.js` the story cards. Edit these only to change which findings appear, not to update numbers
- `scripts/build_site.py` — builds `site/dist`; `scripts/check_site.py` renders it and fails on errors

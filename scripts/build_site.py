#!/usr/bin/env python3
"""Build the public site into site/dist from site/ and the compiled analysis files.

Usage:
    python3 scripts/build_site.py            # build and check
    python3 scripts/build_site.py --serve    # build, check, then serve site/dist on http://localhost:8000

Reads analysis/data.json and analysis/responsibility_classification.json (made by the
/regenerate-analysis pipeline) and never writes outside site/dist. Standard library only,
so the GitHub Pages workflow runs it as is.
"""
import argparse
import ast
import csv
import functools
import hashlib
import http.server
import io
import json
import re
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DIST = SITE / "dist"
ANALYSIS = ROOT / "analysis"
CORPUS = ROOT / "data"

# the published address, for the link-preview tags, which need absolute links
SITE_URL = "https://jeremychia.github.io/analytics-engineers-job-descriptions/"
AUTHOR = {"@type": "Person", "name": "jeremychia", "url": "https://github.com/jeremychia"}   # as named in LICENSE

# one entry per page: the template in site/pages and what the page says about itself
PAGES = {
    "index.html": {
        "page_title": "Analytics-engineering job ads, read field by field",
        "page_description": "A snapshot of analytics-engineering job ads, classified field by field: titles, tools, team stage, AI asks, pay disclosure and level.",
    },
    "full-analysis.html": {
        "page_title": "The data behind the story",
        "page_description": "Every chart, test and pattern from the job-ad snapshot, sorted by theme, with filters.",
    },
    "toolkit.html": {
        "page_title": "Check an ad, write an ad",
        "page_description": "Checklists for reading an analytics-engineering job ad, and questions for writing one.",
    },
    "methodology.html": {
        "page_title": "How this was made",
        "page_description": "How the job ads were collected, read, classified and tested, and what the numbers cannot tell you.",
    },
}
# fields the pages never read; evidence quotes ship in their own file, loaded only where shown
HEAVY_FIELDS = {"evidence", "responsibilities", "ai_written", "responsibilities_source", "linkedin_url",
                "ats_job_id", "ats_platform", "application_id", "required_tools", "preferred_tools"}
CSV_FIELDS = ["jd_id", "company", "role", "role_type", "seniority", "job_location", "geo_region", "jd_language",
              "work_arrangement", "salary_min", "salary_max", "salary_currency", "salary_period",
              "language_gate_type", "language_gate_languages", "velocity_vs_rigour", "domain_risk",
              "data_team_maturity", "stakeholder_orientation", "autonomy_level", "jd_authorship",
              "greenfield_vs_fix", "collaboration_width", "ai_role", "testing_framing", "loss_aversion_framing",
              "interview_stages", "source_url"]
DIRECTIVE = re.compile(r"\{%\s*(include|fact|active|asset)\s+([\w.\-/]+)\s*%\}")
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def say(text):
    print(f"  {text}")


def read_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def as_script(name, value):
    """A data file as a script, so pages load it with a <script> tag and also open straight from disk."""
    body = json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return f'window.SITE_DATA=window.SITE_DATA||{{}};window.SITE_DATA[{json.dumps(name)}]={body};\n'


def day(text):
    year, month, day_of_month = (int(part) for part in text.split("-"))
    return f"{day_of_month} {MONTHS[month - 1]} {year}"


def consistency_rows():
    """The self-consistency table from analysis/consistency_report.md: three classifier runs per ad."""
    text = (ANALYSIS / "consistency_report.md").read_text(encoding="utf-8")
    ads = int(re.search(r"\*\*JDs classified:\*\*\s*(\d+)", text).group(1))
    runs = int(re.search(r"\*\*Runs per JD:\*\*\s*(\d+)", text).group(1))
    section = text.split("## Inter-run agreement", 1)[1].split("\n## ", 1)[0]
    rows = []
    for line in section.splitlines():
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) == 5 and re.fullmatch(r"[a-z_]+", cells[0]):
            consistent, of = cells[4].split("/")
            rows.append({"field": cells[0], "mean": float(cells[1]), "consistent": int(consistent), "of": int(of)})
    return {"ads": ads, "runs": runs, "rows": rows}


def provenance():
    """What a reader needs to rebuild this page: the commit, the classifier prompt's hash and the model the consistency check ran."""
    def git(*args):
        try:
            return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        except (OSError, subprocess.CalledProcessError):
            return ""
    commit = git("rev-parse", "HEAD") or "unknown"
    changed = bool(git("status", "--porcelain", "--untracked-files=no"))
    prompt = ROOT / ".claude" / "skills" / "classify-jd" / "SKILL.md"
    model = re.search(r"\*\*Model:\*\*\s*(\S+)", (ANALYSIS / "consistency_report.md").read_text(encoding="utf-8"))
    return {"source_commit": commit, "source_commit_short": commit[:7] + (" with local changes" if changed else ""),
            "prompt_sha": hashlib.sha256(prompt.read_bytes()).hexdigest()[:12], "consistency_model": model.group(1) if model else "not recorded"}


def employer_cap():
    match = re.search(r"^MAX_ADS_PER_EMPLOYER\s*=\s*(\d+)", (ROOT / "scripts" / "employer_cap.py").read_text(), re.M)
    return int(match.group(1))


def duty_sets(ads, classification):
    """Each English-language ad's duty themes: the phrase lists are in English, so an ad in another language would seem to list fewer duties."""
    sets = classification.get("jd_theme_sets", {})
    return {ad["jd_id"]: sets[ad["jd_id"]] for ad in ads if ad.get("jd_language") == "en" and ad["jd_id"] in sets}


def facts_for(ads, classification):
    """Every figure a page template quotes; pages compute the rest live from the same data files."""
    dates = saved_dates(ads)
    collected = sum(1 for folder in CORPUS.iterdir() if folder.is_dir() and (folder / f"{folder.name}.json").exists())
    first, last = dates[0], dates[-1]
    span = f"{MONTHS[int(first[5:7]) - 1]} to {MONTHS[int(last[5:7]) - 1]} {last[:4]}" if first[:4] == last[:4] else f"{day(first)} to {day(last)}"
    read = duty_sets(ads, classification)
    with_duties = len(read)
    other_language = sum(1 for ad in ads if ad.get("jd_language") != "en" and ad["jd_id"] in classification.get("jd_theme_sets", {}))
    pay_stated = [ad for ad in ads if ad.get("salary_min") and ad.get("salary_max")]   # the site's own "states the pay" rule
    return {
        "n_ads": f"{len(ads):,}",
        "n_collected": f"{collected:,}",
        "n_set_aside": f"{collected - len(ads):,}",
        "employer_cap": str(employer_cap()),
        "n_employers": f"{len({ad.get('company') for ad in ads}):,}",
        "first_saved": day(first),
        "last_saved": day(last),
        "saved_span": span,
        "n_with_duties": f"{with_duties:,}",
        "n_without_duties": f"{len(ads) - with_duties:,}",
        "n_no_duty_list": f"{len(ads) - with_duties - other_language:,}",
        "n_duties_other_language": f"{other_language:,}",
        "width_analysed": f"{100 * len(ads) / collected:.1f}",   # the funnel on the methodology page, as shares of the ads collected
        "width_set_aside": f"{100 * (collected - len(ads)) / collected:.1f}",
        "width_with_duties": f"{100 * with_duties / collected:.1f}",
        "width_without_duties": f"{100 * (len(ads) - with_duties) / collected:.1f}",
        "n_bullets": f"{sum(len(ad.get('responsibilities') or []) for ad in ads if ad['jd_id'] in read):,}",
        "n_pay_stated": f"{len(pay_stated):,}",
        "pay_stated_share": f"{round(100 * len(pay_stated) / len(ads))}",
        "n_pay_no_period": f"{sum(1 for ad in pay_stated if ad.get('salary_period') not in ('annual', 'monthly', 'hourly')):,}",
        "n_themes": str(len(classification.get("theme_stats", {})) or 16),
    }


def overlap_pairs():
    """The duty-theme and classification pairs that would measure one signal twice, as analysis/responsibility_taxonomy.py lists them."""
    tree = ast.parse((ANALYSIS / "responsibility_taxonomy.py").read_text(encoding="utf-8"))
    node = next(node for node in tree.body if isinstance(node, ast.Assign) and any(getattr(target, "id", "") == "OVERLAP_PAIRS" for target in node.targets))
    return sorted(ast.literal_eval(node.value))


def write_data(ads, classification):
    """The data files the pages load, plus the full downloads."""
    out = DIST / "data"
    out.mkdir(parents=True)
    slim = [{key: value for key, value in ad.items() if key not in HEAVY_FIELDS} for ad in ads]
    read = duty_sets(ads, classification)
    files = {
        "ads": slim,
        "themes": read,
        "quotes": {theme: [quote for quote in quotes if quote["jd_id"] in read] for theme, quotes in classification.get("bullets_by_theme", {}).items()},
        "evidence": {ad["jd_id"]: ad.get("evidence") or {} for ad in ads},
        "consistency": consistency_rows(),
        "overlaps": overlap_pairs(),
    }
    for name, value in files.items():
        (out / f"{name}.js").write_text(as_script(name, value), encoding="utf-8")
        say(f"data/{name}.js  {(out / f'{name}.js').stat().st_size / 1e6:.1f} MB")
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(CSV_FIELDS)
    for ad in ads:
        writer.writerow(["; ".join(map(str, ad.get(field) or [])) if isinstance(ad.get(field), list) else ad.get(field, "") for field in CSV_FIELDS])
    (out / "ads.csv").write_text(buffer.getvalue(), encoding="utf-8")
    # the full compiled files stay at their old addresses for anyone who already links to them
    shutil.copy(ANALYSIS / "data.json", DIST / "data.json")
    shutil.copy(ANALYSIS / "responsibility_classification.json", DIST / "responsibility_classification.json")


def saved_dates(ads):
    return sorted(ad["jd_id"][:10] for ad in ads if re.match(r"\d{4}-\d{2}-\d{2}", str(ad.get("jd_id"))))


def structured_data(own, page_url, ads, facts):
    """The page and the dataset as schema.org JSON-LD, so search and AI answer engines can name and cite them."""
    first, last = saved_dates(ads)[0], saved_dates(ads)[-1]
    dataset = {
        "@type": "Dataset",
        "@id": SITE_URL + "#dataset",
        "name": "Analytics engineering job ads snapshot",
        "description": f"{facts['n_ads']} analytics-engineering job ads from {facts['n_employers']} employers, coded for pay, seniority, tools, AI and wording. {facts['n_with_duties']} of them are also coded for their listed duties. One snapshot from one job search, not a sample of the market.",
        "url": SITE_URL + "methodology.html#get-the-data",
        "creator": AUTHOR,
        "license": "https://opensource.org/licenses/MIT",
        "temporalCoverage": f"{first}/{last}",
        "isAccessibleForFree": True,
        "distribution": [
            {"@type": "DataDownload", "encodingFormat": "application/json", "contentUrl": SITE_URL + "data.json"},
            {"@type": "DataDownload", "encodingFormat": "text/csv", "contentUrl": SITE_URL + "data/ads.csv"},
        ],
    }
    article = {
        "@type": "Article",
        "headline": own["page_title"],
        "description": own["page_description"],
        "url": page_url,
        "author": AUTHOR,
        "dateModified": last,
        "image": SITE_URL + "assets/share.png",
        "about": {"@id": SITE_URL + "#dataset"},
    }
    graph = json.dumps({"@context": "https://schema.org", "@graph": [article, dataset]}, ensure_ascii=False, indent=1)
    return graph.replace("</", "<\\/")   # a quote holding </script> would end the tag early


def sitemap(ads):
    last = saved_dates(ads)[-1]
    urls = "".join(f"  <url><loc>{SITE_URL}{'' if page == 'index.html' else page}</loc><lastmod>{last}</lastmod></url>\n" for page in PAGES)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n'


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def render(template, page, facts, seen=()):
    def replace(match):
        kind, name = match.groups()
        if kind == "include":
            if name in seen:
                sys.exit(f"partial {name} includes itself")
            return render((SITE / "partials" / f"{name}.html").read_text(encoding="utf-8"), page, facts, seen + (name,))
        if kind == "fact":
            if name not in facts:
                sys.exit(f"{page}: no fact named {name}; add it to facts_for() or PAGES")
            return facts[name]
        if kind == "active":
            return ' aria-current="page"' if name == page else ""
        asset = DIST / name
        if not asset.exists():
            sys.exit(f"{page}: asset {name} does not exist")
        return f"{name}?v={fingerprint(asset)}"
    return DIRECTIVE.sub(replace, template)


# class names a script builds at runtime, such as badge-${it.badge} in toolkit.js
RUNTIME_CLASS_PREFIXES = ("badge-",)


def unused_classes():
    """CSS classes in site/assets that no page, partial or script mentions."""
    sources = "".join(path.read_text(encoding="utf-8") for pattern in ("pages/*.html", "partials/*.html", "assets/*.js") for path in SITE.glob(pattern))
    words = set(re.findall(r"[A-Za-z0-9_-]+", sources))
    for sheet in sorted((SITE / "assets").glob("*.css")):
        rules = re.sub(r"/\*.*?\*/|url\([^)]*\)|\d*\.\d+", "", sheet.read_text(encoding="utf-8"), flags=re.S)
        for name in sorted(set(re.findall(r"\.([A-Za-z_][A-Za-z0-9_-]*)", rules))):
            if name not in words and not name.startswith(RUNTIME_CLASS_PREFIXES):
                yield sheet.name, name


def check(build_id):
    """Fail the build on what would otherwise only show in a browser."""
    problems = [f"{sheet}: .{name} is styled but nothing uses it; delete the rule, or add its prefix to RUNTIME_CLASS_PREFIXES if a script builds it" for sheet, name in unused_classes()]
    for page in DIST.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        if "{%" in html:
            problems.append(f"{page.name}: an unresolved {{% %}} directive")
        for target in re.findall(r'(?:href|src)="([^"#?:]+)[^"]*"', html):
            if not target.startswith(("http", "mailto", "//")) and not (DIST / target).exists():
                problems.append(f"{page.name}: links to {target}, which the build does not make")
    node = shutil.which("node")
    if node:
        for script in (DIST / "assets").glob("*.js"):
            result = subprocess.run([node, "--check", str(script)], capture_output=True, text=True)
            if result.returncode:
                problems.append(f"{script.name}: {result.stderr.strip().splitlines()[-1]}")
    else:
        say("node is not installed, so the scripts were not syntax-checked")
    if problems:
        sys.exit("build check failed:\n  " + "\n  ".join(problems))
    say(f"checked {len(list(DIST.glob('*.html')))} pages, build {build_id}")


def build():
    print("Building site/dist")
    ads = read_json(ANALYSIS / "data.json")
    classification = read_json(ANALYSIS / "responsibility_classification.json")
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SITE / "assets", DIST / "assets")
    write_data(ads, classification)
    talk = ANALYSIS / "data_conference_2026"
    (DIST / "data_conference_2026").mkdir()
    for deck in talk.glob("*.html"):
        shutil.copy(deck, DIST / "data_conference_2026" / deck.name)
    data_hash = hashlib.sha256(b"".join(path.read_bytes() for path in sorted((DIST / "data").glob("*.js")))).hexdigest()[:10]
    facts = facts_for(ads, classification) | provenance() | {"author_name": AUTHOR["name"], "build_id": data_hash, "site_url": SITE_URL}
    for page, own in PAGES.items():
        url = SITE_URL + ("" if page == "index.html" else page)
        page_facts = {"page_url": url, "structured_data": structured_data(own, url, ads, facts)}
        html = render((SITE / "pages" / page).read_text(encoding="utf-8"), page, facts | own | page_facts)
        (DIST / page).write_text(html, encoding="utf-8")
        say(page)
    (DIST / "sitemap.xml").write_text(sitemap(ads), encoding="utf-8")
    check(data_hash)


def serve(port):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST))
    print(f"Serving site/dist on http://localhost:{port}  (ctrl-c to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--serve", nargs="?", const=8000, type=int, metavar="PORT", help="serve site/dist after building")
    arguments = parser.parse_args()
    build()
    if arguments.serve:
        serve(arguments.serve)

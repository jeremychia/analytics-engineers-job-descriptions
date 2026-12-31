#!/usr/bin/env python3
"""Run axe-core (WCAG 2.0 and 2.1, A and AA) on every built page and data-page tab at 1280px and 390px.

Usage:
    ./.venv/bin/python scripts/pr_tools/axe_check.py AXE.min.js [--dist DIR]

Prints {} when clean, otherwise each rule broken with up to 3 offending elements, and exits 1.
"""
import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from serve import serve

ROOT = Path(__file__).resolve().parents[2]
PAGES = ["index.html", "full-analysis.html", "toolkit.html", "methodology.html"]
WIDTHS = [1280, 390]
RULE_SETS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]

parser = argparse.ArgumentParser()
parser.add_argument("axe")
parser.add_argument("--dist", default=str(ROOT / "site" / "dist"))
args = parser.parse_args()
axe_source = Path(args.axe).read_text()

found = {}


def scan(page, where):
    page.add_script_tag(content=axe_source)
    result = page.evaluate(f"axe.run(document, {{runOnly: {json.dumps(RULE_SETS)}}})")
    for violation in result["violations"]:
        found[f"{where} {violation['id']}"] = [node["target"] for node in violation["nodes"]][:3]


server = serve(args.dist)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width in WIDTHS:
        page = browser.new_page(viewport={"width": width, "height": 900})
        for name in PAGES:
            page.goto(f"http://127.0.0.1:{server.server_port}/{name}")
            page.wait_for_timeout(2500)
            tabs = page.query_selector_all(".theme-tab")
            if not tabs:
                scan(page, f"{name}@{width}")
            for tab in tabs:
                tab.click()
                page.wait_for_timeout(800)
                scan(page, f"{name}#{tab.get_attribute('data-theme')}@{width}")
    browser.close()
server.shutdown()
print(json.dumps(found))
sys.exit(1 if found else 0)

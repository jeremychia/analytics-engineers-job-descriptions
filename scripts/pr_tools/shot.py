#!/usr/bin/env python3
"""Screenshot one element of a built page.

Usage:
    ./.venv/bin/python scripts/pr_tools/shot.py PAGE SELECTOR OUT.png WIDTH [NTH] [--dist DIR]

SELECTOR is a CSS selector, FULL for the whole page, or WIDE:selector for the element's rows at the
page's full width (for figures wider than their section). NTH picks among several matches.
"""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

from serve import serve

ROOT = Path(__file__).resolve().parents[2]

parser = argparse.ArgumentParser()
parser.add_argument("page")
parser.add_argument("selector")
parser.add_argument("out")
parser.add_argument("width", type=int)
parser.add_argument("nth", type=int, nargs="?", default=0)
parser.add_argument("--dist", default=str(ROOT / "site" / "dist"))
args = parser.parse_args()

server = serve(args.dist)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": args.width, "height": 900}, device_scale_factor=2 if args.width < 600 else 1)
    page.goto(f"http://127.0.0.1:{server.server_port}/{args.page}")
    page.wait_for_timeout(3000)
    if args.selector == "FULL":
        page.screenshot(path=args.out, full_page=True)
    elif args.selector.startswith("WIDE:"):
        selector = args.selector.removeprefix("WIDE:")
        count = page.locator(selector).count()
        if args.nth >= count:
            raise SystemExit(f"{selector!r} matches {count} elements on {args.page}, so there is no element {args.nth}")
        top, height = page.evaluate(
            "([selector, nth]) => { const box = document.querySelectorAll(selector)[nth].getBoundingClientRect(); return [box.top + scrollY, box.height]; }",
            [selector, args.nth],
        )
        page.screenshot(path=args.out, full_page=True, clip={"x": 0, "y": top, "width": args.width, "height": height})
    else:
        page.locator(args.selector).nth(args.nth).screenshot(path=args.out)
    browser.close()
server.shutdown()

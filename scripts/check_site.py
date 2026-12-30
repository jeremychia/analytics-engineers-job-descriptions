#!/usr/bin/env python3
"""Open every built page in headless Chromium and fail on what a reader would see go wrong.

Usage:
    ./.venv/bin/python scripts/check_site.py                 # check site/dist, screenshots to site/dist-shots
    ./.venv/bin/python scripts/check_site.py --shots DIR     # put the screenshots somewhere else

Fails on a script error, a chart slot left empty, or "undefined" or "NaN" in the text. Run it
after scripts/build_site.py; it needs playwright (pip install playwright && playwright install chromium).
"""
import argparse
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "site" / "dist"
PAGES = ["index.html", "full-analysis.html", "toolkit.html", "methodology.html"]
WIDTHS = {"desktop": 1280, "phone": 390}
# every slot a page fills, and the loading text a filled slot must no longer show
FILLED = """() => {
  const empty = [];
  document.querySelectorAll('[data-cards]').forEach(slot => slot.dataset.cards.split(/\\s+/).forEach(id => {
    const panel = slot.querySelector(`[data-step="${id}"] .rel-panel`);
    if (!panel || !panel.textContent.trim()) empty.push(`card ${id}`);
  }));
  document.querySelectorAll('[data-panel], [data-panels], [data-nulls], [data-figures], [data-takeaway]').forEach(slot => {
    if (!slot.textContent.trim()) empty.push(slot.dataset.panel || slot.dataset.panels || slot.dataset.nulls || slot.dataset.takeaway || 'figures');
  });
  const text = document.querySelector('main').innerText;
  const bad = (text.match(/[^\\n]{0,40}\\b(undefined|NaN)\\b[^\\n]{0,40}/g) || []).slice(0, 5);
  const loading = (text.match(/[^\\n]{0,30}Loading[^\\n]{0,30}/g) || []).slice(0, 5);
  return { empty, bad, loading, height: document.documentElement.scrollHeight };
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(DIST))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def check(shots):
    shots.mkdir(parents=True, exist_ok=True)
    server = serve()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    failures = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name, width in WIDTHS.items():
            page = browser.new_page(viewport={"width": width, "height": 900})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            for url in PAGES:
                errors.clear()
                page.goto(f"{base}/{url}", wait_until="networkidle")
                page.wait_for_timeout(1500)
                tabs = page.query_selector_all(".theme-tab") or [None]
                for tab in tabs:
                    suffix = ""
                    if tab:
                        tab.click()
                        page.wait_for_timeout(400)
                        suffix = f"#{tab.get_attribute('data-theme')}"
                    result = page.evaluate(FILLED)
                    label = f"{url}{suffix} at {width}px"
                    print(f"  {label}: {result['height']:,}px tall")
                    for kind in ("empty", "bad", "loading"):
                        if result[kind]:
                            failures.append(f"{label}: {kind}: {result[kind]}")
                    page.screenshot(path=str(shots / f"{Path(url).stem}{suffix.replace('#', '-')}-{name}.png"), full_page=True)
                failures.extend(f"{url} at {width}px: {error}" for error in errors)
            page.close()
        browser.close()
    server.shutdown()
    if failures:
        sys.exit("render check failed:\n  " + "\n  ".join(failures))
    print(f"  all pages render; screenshots in {shots}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--shots", type=Path, default=ROOT / "site" / "dist-shots", help="where to save the screenshots")
    check(parser.parse_args().shots)

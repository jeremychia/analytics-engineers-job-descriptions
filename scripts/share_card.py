"""Draw site/assets/share.png, the picture a link to the site shows in chat apps and social posts.

Re-run after the data changes, since the card carries the story page's four headline figures:
    python3 scripts/build_site.py && ./.venv/bin/python scripts/share_card.py
"""
import functools
import html
import http.server
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "site" / "dist"
OUT = ROOT / "site" / "assets" / "share.png"

CARD = """<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
body {{ margin: 0; width: 1200px; height: 630px; box-sizing: border-box; padding: 64px 72px; display: flex; flex-direction: column; background: #fff; color: #1a1d24; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }}
.kicker {{ font-size: 22px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #1d4ed8; }}
h1 {{ margin: 18px 0 0; font-family: Charter, Georgia, serif; font-size: 60px; line-height: 1.08; letter-spacing: -0.02em; max-width: 960px; }}
ol {{ list-style: none; margin: auto 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); border-top: 4px solid #1a1d24; }}
li {{ padding: 22px 20px 0 0; }} li + li {{ padding-left: 20px; border-left: 1px solid #e5e5e1; }}
.dek {{ margin: 22px 0 0; font-family: Charter, Georgia, serif; font-size: 27px; line-height: 1.4; color: #586070; max-width: 940px; }}
b {{ display: block; font-size: 54px; letter-spacing: -0.02em; }} span {{ display: block; margin-top: 8px; font-size: 20px; line-height: 1.35; color: #586070; }}
</style></head><body><div class="kicker">{kicker}</div><h1>{title}</h1><p class="dek">{dek}</p><ol>{figures}</ol></body></html>"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(DIST)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        page.wait_for_selector(".figures li")
        kicker = page.inner_text(".story-head .kicker").strip()
        title = page.inner_text(".story-head h1").strip()
        dek = page.inner_text(".story-head .dek").strip()
        figures = page.eval_on_selector_all(".figures li", "items => items.map(item => [item.querySelector('b').textContent, item.querySelector('span').textContent])")
        page.set_content(CARD.format(kicker=html.escape(kicker), title=html.escape(title), dek=html.escape(dek),
                                     figures="".join(f"<li><b>{html.escape(value)}</b><span>{html.escape(label)}</span></li>" for value, label in figures)))
        page.screenshot(path=str(OUT))
        browser.close()
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

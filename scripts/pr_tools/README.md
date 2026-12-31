# pr_tools

Helpers for a site pull request: check the build, take before and after screenshots, and open the pull request with them embedded. They write everything to `.pr-work/` in the repo root, which git ignores.

## Needs

- `.venv` with playwright and Chromium (`pip install playwright && playwright install chromium`).
- `npm`, once, to fetch axe-core into `.pr-work/axe`.
- `gh`, signed in.
- A `pr-shots` branch on the remote to hold the screenshots.

## Scripts

| Script | What it does |
|---|---|
| `checks.sh` | Builds the site, renders every page, and runs the axe accessibility scan. Prints `axe: {}` when clean. |
| `before_after.sh NAME PAGE SELECTOR [NTH] [BEFORE_SELECTOR]` | Screenshots one element on main and on the working tree, at 1280px and 390px. |
| `shot.py PAGE SELECTOR OUT WIDTH [NTH]` | Screenshots one element. `FULL` takes the whole page; `WIDE:selector` takes the element's rows at full width. |
| `axe_check.py AXE.min.js` | Runs axe on the 4 pages and every data-page tab, at both widths. |
| `upload_shots.sh FOLDER NAME…` | Pushes the screenshots to `FOLDER/` on the `pr-shots` branch. |
| `shot_table.sh FOLDER NAME [LABEL]` | Prints the markdown before and after table for one set of screenshots. |
| `open_pr.sh [--merge] NUM TITLE BODYFILE NAME:LABEL…` | Commits `site/` and `scripts/`, pushes, uploads the screenshots and opens the pull request with their tables. `--merge` also merges it. |

## A typical run

- [ ] Branch from main and make the change.
- [ ] `bash scripts/pr_tools/before_after.sh openq index.html 'WIDE:.open-questions' 0 'WIDE:#close'`
- [ ] Look at the screenshots in `.pr-work/shots/`.
- [ ] `bash scripts/pr_tools/checks.sh`
- [ ] Write the body, then `bash scripts/pr_tools/open_pr.sh 54 "feat(site): …" body.md "openq:open questions"`.

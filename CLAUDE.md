# adamhare.com

Astro static site → github.com/ahare63/adamhare.com (public), GitHub Pages at https://www.adamhare.com.
This repo is public: never commit personal notes, private sheet columns or exports with ratings or reviews.
Personal, machine-specific notes live in `CLAUDE.local.md` (not committed). Sessions run either on the owner's laptop
or in Claude Code cloud sessions (the Claude app), so instructions here must work in both.

## Commits
- Commit only as `Adam Hare <25418796+ahare63@users.noreply.github.com>`. Never change git config; pass the identity
  per commit: `git -c user.name="Adam Hare" -c user.email=25418796+ahare63@users.noreply.github.com commit ...`.
- Never force-push.

## Publishing
- **Content additions the user confirms in-session go straight to `main`** (a book, a cover fix, a page count):
  his confirmation is the approval. Code or design changes go via a branch and a PR he merges. Use merge commits,
  not squash. The repo deletes branches on merge.
- Adding a book: the `add-book` skill. New travel countries, concerts and essays: `publish-site`.
- Travel maps come from the public "Travel-Public" Google Sheet and concerts from the public concerts sheet,
  both fetched at build; neither needs a manual add. A concert's venue is the sheet's Venue column when filled in,
  else setlist.fm's (cached in `src/data/setlist-venues.json`); match setlist.fm's spelling so the filter groups them.
  `scripts/fetch-travel.mjs` refuses to write if a row is unmappable. setlist.fm calls are spaced 1 s apart; 600 ms
  drew a 429.
- Movies come from Letterboxd (`ahare63`): `scripts/import-letterboxd.mjs` loads a data export once; the deploy adds
  the RSS feed's latest ~50 diary entries. CI doesn't commit the refresh, so re-import a fresh export now and then.
- Never add a private column or tab to a public spreadsheet.

## Cloud sessions (Claude app)
- `.claude/settings.json` runs `npm ci` at session start when `CLAUDE_CODE_REMOTE` is set.
- The environment's network access must allow the hosts listed in the README ("From the Claude app").
- `gh pr` and `gh issue` fail there (the GitHub proxy rejects GraphQL); use `gh api` with REST endpoints, e.g.
  `gh api repos/ahare63/adamhare.com/pulls -f title=... -f head=<branch> -f base=main -f body=...` to open a PR.
- A cloud session may start on its own branch: switch to `main` before content additions.
- There is no session scratchpad: use `mktemp -d` for temporary files.

## Facts
- Per-year book counts are computed at build; never hand-type them.
- Zoomi links are zoomi.ai, not zoomiinc.com.
- Book data lives in `src/data/` (library, pages, author-countries, languages, book-settings, finished). Antarctica
  isn't a world-map region, so `aq` can't be a setting.
- Books in progress live in `src/data/reading.json` (newest started first); `book:add` removes a book from it when he
  finishes it. The home page shows the newest one as "Reading now" above the newest finished book.
- Book finished dates live in `src/data/finished.json`, from 21 November 2026 on; older books have none.
- No `base` is configured, so the github.io project URL has broken root-absolute paths. Intentional.
- Known nits, deferred: duplicate region ids across the two inlined SVG maps; no lint or format tooling. The
  world map SVG is CC BY-SA 3.0, credited on /travel.
- Home-page Lately: past-tense labels with no lead-in verbs, item links only on the essay, and every item is a title
  plus one small grey line, so the columns stay balanced. He asked for each of these.
- Letterboxd's RSS has no director, only `tmdb:movieId`; a director needs a TMDB API key.

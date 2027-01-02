# Conventions: NBA Matchup Dashboard

Read this before changing anything in this repo, and update it in the same pull request whenever a
convention changes. The rules follow the NFL and CFB dashboards'.

## How changes get made

- Live site: GitHub Pages from `main`, repo root.
- **Pull requests, merged by Ryan (Dec 18, 2026).** `main` is the live site. Hand changes go
  through a pull request (one topic per PR): run the checks below, then leave it for Ryan to merge:
  his merge is the approval. Tell him in a line or two what it changes, with the PR link, and say so
  if a check fails. The one exception is a scheduled task, which merges its own data-file pull
  requests under its task file once the checks pass. Until Dec 18, 2026 this bullet said "then
  merge (squash)" (review item B4).
- **After merging**, confirm the Pages deploy for the merge commit succeeded and load the live
  pages changed. If something broke, revert right away (a revert PR, merged the same way) and tell
  Ryan.
- **Automated commits straight to `main`:** only the **Rebuild NBA data** Action (`data/`).
- **Ask first** if anything is unclear or a change could break the live site.
- **Out of scope here:** prediction and betting-model work belongs in rhyman7/bb-value-board.
- **Page not found (`404.html`, second review F48, Dec 30, 2026; Ryan's OK).** A copy of the home repo's `404.html` (rhyman7/rhyman7.github.io), word for word. GitHub Pages serves a project site's own copy for a wrong address under this site, and GitHub's plain page without one. Every path in it starts at the site root. Change the home repo's file first, then copy it to nfl, cfb, nba, cbb, fb-value-board, bb-value-board and prop-ladder (`docs/404.html` there). The smoke test loads it.

## Site rules

- **Look.** Keep `style.css` identical to the football sites' file; put basketball-only styles in
  `nba.css`. Team colors live in `teamcolors.js` (ESPN abbreviations).
- **Writing on the page.** Plain words, full sentences, no jargon a casual fan wouldn't know without
  a note on How to Read Matchups.

## Checks before merging

- **Smoke test (second review F36, Dec 29, 2026).** `python scripts/smoke.py` loads the pages listed in
  `smoke.json` in headless Chromium, from this checkout, and fails on a script error, a missing
  script or stylesheet, a table with too few rows, or "undefined"/"NaN" showing on a page. The
  **Smoke test** Action (`smoke.yml`) runs it on every pull request and on `main` when a merge
  changes page code; data-only commits don't start it. A red run on a pull request means don't
  merge. It loads `index.html`, the first game's `matchup.html`, `ratings.html`, `compare.html` and `how-to-read.html`. From the matchup page it also opens the "Full model breakdown" link on the live board (`/bb-value-board/docs/nba/game.html?id=`) and fails if the board says the game is not there, the dead link of second review F12.
  If a page is added, renamed or removed, or an element it checks is renamed, update `smoke.json` in
  the same change. A day with no games passes: the games list may be its "no games" note, and a
  `follow` marked `optional` is skipped, with a line saying so, when there is no game to open.
  `scripts/smoke.py` is the same file in rhyman7/nfl, rhyman7/cfb, rhyman7/nba, rhyman7/cbb,
  rhyman7/fb-value-board, rhyman7/bb-value-board and rhyman7.github.io: change it in all seven.

1. `python scripts/build_data.py` and `python scripts/check_data.py` pass.
2. Serve the folder (`python -m http.server`) and load `index.html`, one `matchup.html?game=<id>`,
   `ratings.html`, `compare.html` and `how-to-read.html` headlessly at 1280 and 390 wide: no page
   errors (failed requests to ESPN are fine when ESPN is unreachable) and no sideways scrolling.

- **Site bar (Nov 26, 2026).** Every page loads +EDGE's site bar as the first
  thing in `<body>`: `<script src="/site-bar.js" data-shell="2"></script>`. The script lives in
  rhyman7/rhyman7.github.io; change the bar there. It marks Basketball as the current section and
  gives the pages the Back arrow inside the home-screen app. A new page needs the same line.

- **One site (Nov 26, 2026).** With the shared bar on (`html.wgb-shell-on`), the page's own menu
  (`.topnav > a`) and "All boards" are hidden: the bar's second row lists this league's pages and
  the College/NBA switch (`HOOPS` in rhyman7.github.io's `site-bar.js`). They stay in the markup as
  the fallback when the bar script does not load. A new page is added to both.

- **Game Breakdown (Nov 28, 2026).** `insights.js` and `insights.css` build the beginner's breakdown at
  the top of each matchup page (plain-English read, ratings line vs the market, Four Factors for this
  matchup, luck check, opponent-adjusted form, schedule spot, season series, and the value board's
  model and injuries read from `/bb-value-board/docs/feed/<league>.json`). The ratings page's Last 10,
  Luck and Close columns and the board's "ratings" line use the same file. Both files are identical on
  the NBA and college sites except the `LG` settings at the top of `insights.js`; change both sites
  together. Every claim on the page about what matters cites a source on How to Read Matchups.

- **Model total (Dec 4, 2026; bb-value-board decision 0.4, fix A6).** "Model total" shows the board's
  `projection_total` only when a market total is posted (it is then the line); with no line it is
  blank. The model's raw `total` is shown only where the settings block allows it (`LG.rawModelTotal`
  in `insights.js`, `EG_LG.rawModelTotal` in `edge.js`): false on the NBA site, true on the college
  site.

- **The shared page frame (Nov 28, 2026).** Step 3 of the one-page-frame plan (CFB/NFL Model project
  doc `claude/plan-one-page-frame-2026-11-28.md`); the rules and styles are rhyman7.github.io's
  `DESIGN.md` and `/site.css`. Read `DESIGN.md` before changing a page's layout. Every page has
  `<body data-frame="1">`, a link to `/site.css` after `nba.css`, `<main id="app" class="wgb-page">`
  and the title block (`wgb-title`: "Stats · NBA" ("Learn · NBA" on How to read), the page's
  `h1.wgb-h1` and one sentence; Dec 16, 2026, step 3 of the two-part redesign). No "New here?" link:
  the site bar's Learn tab holds How to read. Tonight and the matchup page carry a "Matchup grades
  for tonight ›" link (`wgb-how` placement) to `/bb-value-board/docs/nba/matchups.html`, which the bar
  files under Stats (Ryan, Dec 12, 2026). Titles are sentence case and name the page ("NBA matchups,
  tonight", a matchup by its two teams).
  - **No header row of its own on screen.** The page's `<header class="topbar">` stays in the
    markup, hidden on screen once the site bar is on the page, and **still prints as before**.
  - **One controls row**, `#pageControls.page-controls`, on every page but How to Read Matchups:
    the day picker (built by `initDayPicker()` in `common.js`: a stepper on a computer, the date
    strip on a phone), then the page's own controls. A `week-slot` span says where the day picker
    goes; otherwise it goes before the row's `wgb-spacer`.
  - **Print must not change.** The printed matchup and Compare's Print were compared page by page
    with `main` and are identical. The matchup page's title block is `no-print`. Compare keeps its
    old `week-head` heading and pickers in the markup for print (the heading is hidden on screen),
    so its controls row is the old `week-filters` div and does not use `wgb-controls`.
  - The frame's rules are the last block of `nba.css`, all inside `@media screen`. `style.css` is
    untouched, as the rule above asks.
  - Check a frame change at 1280 and 390 wide, and print a matchup and Compare to PDF against
    `main`.

## Browser tab titles (Nov 28, 2026)

One pattern on every page (one-page-frame step 7): "Page · League · +EDGE", in sentence case, with the
league's own home page as "League matchups · +EDGE" (the ending used to be "Nightly Hardwood Slate", until
Dec 23, 2026, review item N8; the basketball boards changed on Dec 19). The titles set in script (the week or day in view, a matchup's teams) follow it too. The printable pages
(`print.html` and the print title set in script) and the PDF report keep their own titles, so
nothing printed changes.

## The sweep, round 2 (Nov 28, 2026)

Ryan's choices (step 7 of the one-page-frame plan). The rules are the last block of `nba.css` and
are **screen only: the printed pages were compared and are unchanged**.

- **No label or note under 13px**: the block lists the classes with `!important`; add a new small
  label class there. Numbers in dense tables keep their size.
- **On a phone, buttons are 44px tall.** Player and team names inside tables are not changed.
- **On a computer the controls row under the title stays in view** while the page scrolls, except
  on Compare.
- **Back to top** comes from the shared `site-bar.js` (rhyman7/rhyman7.github.io).

## The +EDGE look: Team Ratings, Compare and How to read (Nov 30, 2026)

Ryan approved the mockup of the last pages ("The 17 pages left, in the new look"; copy at
`redesign/rest/mockup.html` in the project files). `ratings.html`, `compare.html` and
`how-to-read.html` load the bar script with `data-look="edge"`, `edge.css` (the navy tokens) and
`pages-edge.css` and `pages-edge.js`, which are the same file on the NBA and college sites. Screen
only: everything the script adds has the class `pe-x`, hidden in print, and print was compared page
by page with `main` and is identical.

- **Team Ratings:** "Every team on one line" (adjusted net rating, from the table's own rows, so it
  follows the conference filter; chips when there are 40 teams or fewer, dots otherwise), a column
  switch (Ratings, Four Factors, Shooting and luck; the team, conference, W-L and Adj. net always
  show) and a bar in the Adj. net cell. The column groups are matched by header text in `GROUPS`:
  a column added or renamed in `ratings.js` needs its name there too.
  On a phone the team link fills its row, 40 px tall, so it is easy to tap (L7, Jan 2, 2027).
- **Compare:** a "Who has the edge" bar counting the Edge column of both head-to-head panels.
- **How to read:** the page's own lists drawn as cards (the 60-second version numbered, "What is
  mostly noise" tagged), the contents as chips, the glossary as a table, and a Four Factors weight
  bar under "What decides games".

## The +EDGE look: tonight's games and the matchup page (Nov 30, 2026)

Ryan approved the basketball mockup ("Basketball, in the +EDGE look"; copy at
`redesign/basketball/mockup.html` in the project files). `index.html` and `matchup.html` load the
bar script with `data-look="edge"`, plus `edge.css` and `edge.js`. Both files are the same on the
NBA and college sites except the `EG_LG` block at the top of `edge.js`; change both sites together.
**Everything is screen only, and print is unchanged** (the printed board and a printed matchup were
compared page by page with `main` and are identical).

- **Tonight's games** (`matchups.js` `renderDay`) draw one card per game (`egDayCards`), grouped by
  tip-off as before: time, both teams with their side of the spread (the score once it starts), rest
  tags, then the value board's win chance as a bar, its model line, the total and where it opened,
  and who is out, then arena and TV. The old rows are drawn beside the cards in `.eg-print-only`,
  hidden on screen and printed as before. The board's numbers appear once its feed loads.
- **The matchup page** (`initEdgeGame`) adds, after the game header: jump chips, the win chance, and
  cards for the plain-English read (the breakdown's own list), Four Factors as bars against the
  league (`factorRows`), the last 10 final margins, the players' projections against their season
  averages (NBA only; the college feed has none), the line three ways (ratings, market, model),
  what moves the model (the feed's `build.margin`) and schedule and injuries. The breakdown's
  tables, Head to head and the team cards stay in the page for print and fold on screen under
  "More on this game" (`.eg-shut`).
- The win chance and model line are the value board's (`win_prob`, `projection`), always labelled
  as the model's, next to the note that it has not beaten the closing line.

**Schedule strength and defense by position (Outstanding tracker L24, Jan 2, 2027).** SoS is the average SRS of the
opponents played, one per game, not SRS minus the average margin. Defense by position divides by every game, so a game
with no such player counts as 0. `check_data.py` fails a build that breaks the totals. rhyman7/cbb works the same way,
with forwards and centers in one group.

**Player links (Nov 30, 2026).** On the matchup page, each name under "Players tonight" links to that
player's page in Matchup grades (`/bb-value-board/docs/nba/matchups.html#player-<id>`) when tonight's
grades feed (`matchups.json`) has him: regulars projected for 18+ minutes. Others stay plain text.
Set in the `EG_LG` block (`grades`, `gradePage`); college has neither, so its copy of `edge.js` needs
the same code with those two left out (not yet copied to rhyman7/cbb).

## Game order: finished games last (Dec 20, 2026)

- Live scores are read through `liveFor` in `common.js`, never `LIVE[id].home` or `.away` directly: on a neutral floor
  ESPN can swap which team it lists as home, and `liveFor` puts each score on the right team (Dec 31, 2026; same on the
  college site).
- Tonight's games (`renderDay`) show live games first ("Live now"), then the games still to play
  by tip-off, then a **Final** group with every finished game (by tip-off). A game is finished
  when ESPN's live feed says so (`state === "post"`) or the data file has its final score. It moves
  down as soon as the live feed marks it over. When every game shown is over (a past day), there
  is no Final group and the day keeps its tip-off groups. The +EDGE cards and the printed rows use
  the same order. Ryan's call, Dec 20, 2026. Same rule on the other basketball site and both
  football sites: change all four together.

## Branch cleanup (Dec 17, 2026)

Merged branches are not deleted automatically. To clear them, run the **Delete merged branches** Action (`delete-merged-branches.yml`) by hand from the Actions tab: leave "dry_run" ticked first to see the list, then run it again unticked. It deletes a branch only when every commit on it is already in main, or its head is the exact commit a merged pull request came from. It never touches main, gh-pages, a branch with an open pull request, or a branch in its "keep" input (default `shadow-log history-pull`: branches a workflow writes to or is started by). A deleted branch whose pull request merged can be restored from the PR page. Same workflow as rhyman7/fb-value-board, nfl, cfb and the hub, plus the "keep" input (audit item U31).

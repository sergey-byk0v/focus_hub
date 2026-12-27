# Handoff (updated 2026-12-24)

## Goal
Every screen of the extension was reviewed. Sergey approved fixing the bugs and the wrong names and places;
he reviews the result himself. The baseline is commit cbd7d99. **Everything below is uncommitted**, and the version is not bumped.

## Fixed 2026-12-24 (after cbd7d99)
**New file `extension/shared.js`** (worker, popup, dashboard, reading list): `siteHost()`, `editSavedArticles()`, `showExtensionPage()`.

Bugs
- Dashboard "Reading list" opens or shows its own tab; the focus session goes on. The way back shows the open dashboard.
- Reading list edits apply to the stored list of that moment (Gotcha 26); the page refreshes by itself.
- An emptied blocklist stays empty. All four popup tabs can be hidden.
- Hard block page: "Go back" or "Close tab", keeps the window, no Statistics. Visits there are still not logged.
- Check-ins: no second plan on the same day; "Done for today" appears (Gotcha 17).
- Timer notice: "Timer finished", AM only if it was on. Presets restore the Low/High filter.
- Site list: addresses with a path are stored and matched as the host; bad and duplicate entries get a message.
- Right-click menu: separate items for page and link; a link is saved under its address.
- Hiding Timer or AM hides its Home card. Tab bar works with the keyboard. "Roll!" and the article buttons look right.

Names and places
- Block tab: list and list mode always visible, one line on what focus sessions do with the list.
- "Timer", "AM", "Settings" everywhere (Gotcha 27). Home shows the length Start will use. Check-ins: "2 left today".
- Twitch: "Hide Recommended Channels".

## Notice on existing installs
- A stored `facebook.com/reels` did nothing before. It now blocks all of facebook.com.

## Verify
`C:\Users\s_bykov\AppData\Local\Temp\claude\s\529433618594\scratchpad`, headless Chrome.
- `uifix`: `node t_pages.mjs` (also t_list, t_bg, t_popup, t_blockpage); add `before` to run against cbd7d99. `shots` has the screens.
- `feat`: `bash all.sh`. Three scripts have checks that changed on purpose; their adapted copies are
  `uifix/r_life2.mjs`, `r_dismiss3.mjs`, `r_verify2.mjs`.
- Expected failure: `log pruned to 60 days on write` (pruning was removed on purpose).
- `t_block` can fail one check now and then because a block comes late; the old code did the same. `uifix/t_miss.mjs` measures it.

## Needs a look by Sergey
- The real toolbar popup, the right-click menu and the notices on screen (tests call the handlers).
- Windows 11 check-in buttons: chrome://extensions > Focus Hub > "service worker" > Console, run
  `handleCheckinDue()`, then press a button. This writes one real entry to `checkinLog`.
- Native file picker for backup import.

## Known gaps
- An allowed URL that server-redirects to a blocked site is not blocked (Gotcha 7), also during a session.
- Typing a blocked address in the only dashboard tab leaves the dashboard, so it ends the session.
- With the AM or Timer tab hidden while it runs, the popup has no control for it until the tab is shown again.
- Popup buttons "Dashboard" and "Reading list" still open a new tab each time.
- Popup hiker ink is hardcoded #e9ebe9, probably low contrast on light themes.
- Short windows squeeze the lower panels; they scroll.

## Open decisions for Sergey
- Release: version bump, zip, commit, push.
- Removals and folding from the UI review: AM's greyed controls, the Block tab's "Open reading list", Deep Clean switches and
  counts, suggestions editor, check-in Save, the two add-card buttons, reading list delete icon and CSV, spacing.
- Timed passes for blocked sites; the other ideas from the review.
- Audio during a focus session: he said not to start it for now.
- Density: timeline full height (layout A, current) or layout C.
- Escape and Backspace delete the selected slot (planner parity).
- No redirect for old planner.html bookmarks.
- Reset of goal targets: he runs `chrome.storage.local.remove('focusGoals')` in the dashboard console if he still wants it.

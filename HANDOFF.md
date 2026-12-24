# Handoff (updated 2026-12-24)

## Goal
Run the working day from the dashboard: a short disposable quest list, blocking that switches on by itself
while focusing, and check-ins that can be answered. Nothing below is committed or released (last commit 5d1082b/c50c87f).

## Built 2026-12-24
**Dashboard panels** (`extension/dashboard.*`)
- "Plan" is now "To-dos" (storage keys unchanged). Notes panel removed; its `dashboardNotes` data stays in storage and backups.
- "Daily quests": one list, 3 rows, "+ one more" up to 5, click to edit, Enter goes to the next row, tick, Clear with undo.
  Drag a quest onto the timeline to make a 30 min slot; the quest stays and the two are not linked.
- A task or quest dropped at the very end of the day is now cut at 24:00. Before, such a slot vanished on reload.

**Focus session blocking** (`background.js`, `block.*`; Gotcha 25)
- While the stopwatch runs and a dashboard is open, the active site list is hard blocked, also with the switch off.
  Site approvals pause; the focus-music tab keeps working; tabs already open are left alone until they navigate.
- Ends on Stop, when the last dashboard closes, crashes or moves to another page, and after a browser restart.
- Reloading the dashboard no longer ends the session (it did before).
- Block page: "Focus session running" with Go back or Close tab; after the session it offers Continue to site.
  Logged as outcome `session`, shown apart from proceeded and dismissed.
- Site lists have one source now, `blocklistSites` / `whitelistSites` (Gotcha 2). The derived `*Domains` keys are gone.

**Check-ins** (`background.js`, `popup.*`, Gotcha 17)
- Notification buttons "On task" and "Drifted". Stays up to 10 min, the next prompt replaces it. Every prompt is logged in
  `checkinLog`, unanswered ones too, with whether a session was on. Popup shows today's three counts.

**Earlier the same day: seven defects fixed** (whitelist with blocking off, timer cap, chrome:// blocking, 15 s approvals,
"Never mind", undo, backup export/import and no focusLog pruning). Gotchas 2, 7, 20, 23, 24.

## Uncommitted from 2026-12-14 to 12-17 (also in the working tree)
Responsive width tiers, 1 Hz ticker (38.6 to 2.5 % of one core while running), hiker sprite, 5/7-day weekly goal,
foldable Goals card, no stopwatch pause.

## Verify
Scratchpad `C:\Users\s_bykov\AppData\Local\Temp\claude\s\529433618594\scratchpad\feat`, all in headless Chrome: `bash all.sh`.
- New: t_quests 40, t_widths 21, t_note 7, t_session 30, t_life 27, t_checkin 22.
- Older scripts with changed assertions: verify_nonotes (verify.mjs without the Notes checks), t_dismiss2 and t_backup2
  (seed or read the site lists instead of the removed `*Domains` keys).
- Expected failure: `log pruned to 60 days on write` (pruning was removed on purpose).

## Needs a look by Sergey
- How Windows 11 shows the check-in buttons. chrome://extensions > Focus Hub > "service worker" > Console, run
  `handleCheckinDue()`, then press a button. This writes one real entry to `checkinLog`.
- Native file picker for backup import, and the real toolbar popup (tests open popup.html in a tab).

## Known gaps
- An allowed URL that server-redirects to a blocked site is not blocked (Gotcha 7), also during a session.
- Typing a blocked address in the only dashboard tab leaves the dashboard, so it ends the session.
- Statistics toggle on the plain hard block page (`mode=block`) does nothing (was so before).
- Popup hiker ink is hardcoded #e9ebe9, probably low contrast on light themes.
- Short windows squeeze the lower panels; they scroll.

## Open decisions for Sergey
- Release: version bump, zip, commit, push.
- Timed passes for blocked sites; the other ideas from the review.
- Audio during a focus session: he said not to start it for now.
- Density: timeline full height (layout A, current) or layout C.
- Escape and Backspace delete the selected slot (planner parity).
- No redirect for old planner.html bookmarks.
- Reset of goal targets: he runs `chrome.storage.local.remove('focusGoals')` in the dashboard console if he still wants it.

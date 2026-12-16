# Handoff (updated 2026-12-17)

## Goal
Focus dashboard follow-ups. Dashboard + theme pass landed in commit 5d1082b (not released).

## 2026-12-17: foldable Goals card (uncommitted)
- Chevron in the Goals header (whole header clickable) folds the card to its header; `dashboardGoalsFolded`
  (boolean) persists it and syncs across tabs. This week pane grows into the freed height. Header hairline hidden when folded.
- Verify: scratchpad 491365893912/verify_fold.mjs 11/11.

## 2026-12-17: 5/7-day weekly goal (uncommitted)
- `focusGoals` = `{dailyMin, weekDays: 5|7}` (default 7); weekly goal derived = dailyMin x weekDays, never stored.
  Old `weeklyMin` ignored and dropped on next write. Weekly stepper replaced by `5 days | 7 days` seg (#goal-days).
- 'This week' chart shows weekDays bars (Mon-Fri in 5-day mode); total/meter/Week track still count all 7 days
  (Sergey's choice: weekend focus counts toward the goal but has no bar). `.wk-plot`/`.wk-days` use auto-flow columns.
- Verify: scratchpad 491365893912/verify_weekdays.mjs 13/13; verify.mjs copy there 81/83 (the two known
  failures: removed `.live` class, time-of-day capsule check).

## 2026-12-16: hiker replaces the bike on the track (uncommitted)
- New extension/track-sprite.js `drawTrackHiker()`, loaded by popup.html + dashboard.html; bike code removed
  from popup.js trackDraw and dashboard.js drawTrack. Update rates unchanged (popup 10 Hz, dashboard 1 Hz).
- Dashboard gait = half step per session second (stride alternates; wall-clock phase would alias at 1 Hz).
- Verify: scratchpad 778253368906/verify_hiker.mjs 8/8. verify.mjs 81/83: `.live` (known) + `closed capsules
  rendered` (run at 23:58, segments past the timeline end hour are skipped; time-of-day, not this change).
- Prototype: prototypes/track_climbers.html (7 sprites, terrain toggle, ?p=steepest&only=hiker&focus=7).
- Popup rider ink is still hardcoded #e9ebe9 (dashboard uses --text); likely low contrast on light themes.

## 2026-12-14: responsive dashboard (uncommitted, extension/dashboard.css only)
- Fixed: From/To stepper spilling out of the timeline at narrow widths; Stop button squeezed to ~10px and
  "to go" readout overflowing the timer card (~890px window).
- Width tiers via `@container page` on #page (page px, follows UI zoom): >1004 unchanged; <=1004 Plan|Notes 1fr 1fr
  (timeline keeps 250px); <=723 timeline left, timer/Plan/Notes stacked right, page scrolls;
  <=559 single column (timer, timeline, plan, notes).
- Sergey chose: Week/Goals are occasional-use, hide them when squeezed. `.area-focus` container hides `.focus-side`
  below 770px (window < ~1040px at default timeline width); timer card then takes the full width.
- Verify: scratchpad 094689040758/widths.mjs (7 widths, zoom 1.25, tl 180): no in-pane overflow, Stop 36px everywhere.
  verify.mjs 82/83 (same known `.live` failure). Screenshots: prototypes/responsive_*.png.
- Not fixed (height, not width): short windows (e.g. zoom 1.25 at 1100x700) squeeze Notes; it now scrolls instead of clipping.

## 2026-12-14: dashboard CPU fix applied (uncommitted): 1 Hz second-aligned ticker, aero-pulse removed,
wheel spin removed, `.wk-meter > div` width transition removed (Sergey chose option A).
Running 38.6 -> 2.5 % of one core (3 layouts/s); verify_ticker.mjs 10/10.
verify.mjs 82/83: `live capsule on timeline` asserts removed `.live` class (expected; assertion not updated).

## 2026-12-14: dashboard CPU measurements
- Bench: scratchpad 727005341788/cpu_bench.mjs (headed Chrome, real GPU, occlusion off, CDP
  SystemInfo.getProcessInfo per-process CPU, 3 interleaved reps x 12 s, ablations injected at load).
  Results in cpu_bench_primary.json, cpu_bench_display2*.json; summarize.mjs prints the table.
- % of one core: idle ~1; running ~39 (DISPLAY2 1920x1200) to ~65 (primary 1440x900 @1.25), mostly GPU process.
- Cost is per produced frame. Two frame sources: 10 Hz ticker (dashboard.js syncTicker) and infinite
  `aero-pulse` CSS animations (.aero-led, .aero-capsule.live). Removing one alone: no gain. Both: ~3 (-92%).
- No measurable effect: canvas shadowBlur, stubbing the whole canvas draw, .aero-digits filter, pulse via opacity.
- Open for Sergey: which fix (1 Hz ticker + drop/replace pulses; wheel spin needs >=10 Hz).

## Done this session (uncommitted)
- Stopwatch counts only while a dashboard tab is open (`extension/dashboard.js`).
  - New key `focusStopwatchSeen` (epoch ms), written on minute tick + `pagehide` while running.
  - On load, if running and no other dashboard view is open (`chrome.extension.getViews` + `window.focusDashboardOpen`),
    dispatch `pause` at the seen timestamp. Missing seen key: pause with no segment.
  - AGENTS.md Gotcha 20 updated.
- Verified (headless Chrome, real extension via CDP): scratchpad 557573428085/verify_tabonly.mjs 15/15;
  regression 711406710665/verify.mjs 83/83, verify_popup.mjs 5/5.
- Goal targets reset: Sergey chose "reset goal targets" (defaults 2h/10h). Not done in code; Sergey runs
  `chrome.storage.local.remove('focusGoals')` in the dashboard DevTools console.

## Behavior notes
- Navigating the dashboard tab to the reading list also pauses (pagehide), resumed manually.
- Laptop sleep with the tab open still counts (tab never closed).
- Heartbeat fallback precision ~1 min when pagehide write is lost (crash / browser kill).

## Open decisions for Sergey
- Density: layout A timeline full height vs layout C. Plan deck 1 column vs 5.
- Escape/Backspace deletes selected slot (planner parity).
- No redirect for old planner.html bookmarks/tabs.
- Release (version bump, zip, commit, push) not done.

## Uncommitted state
extension/dashboard.js, extension/dashboard.css, extension/dashboard.html, AGENTS.md, HANDOFF.md, prototypes/responsive_*.png.
Also CLAUDE.md (pre-existing), prototypes/* from earlier sessions.

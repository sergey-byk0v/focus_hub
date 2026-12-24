# Focus Hub — Agent Documentation

**Current release: v_0_6_0 (manifest 1.7.0)**

## Agent Instructions

1. **Core Behavior: Search Before You Build**
   - Whenever you are presented with a problem, bug, or feature request, your first step must be to search for existing solutions.
   - **External Search:** Use web search to find established libraries, packages, or well-documented patterns that solve the problem.
   - **Internal Search:** Search the current codebase to see if a utility or pattern already exists before creating a new one.
   - **Action:** Only write custom code if no existing, reliable solution is found, or if the user explicitly requests a custom implementation. If you find a library, state its name and use it.

2. **Communication Style: Extreme Conciseness**
   - Do not write long, verbose responses. Eliminate filler text, conversational pleasantries, and unnecessary explanations.
   - When asked about possibilities (e.g., "Can you do X?", "Is it possible to Y?"): answer with a direct "Yes" or "No", provide a maximum of 2-3 short bullet points stating how (e.g., a specific library, API, or command), and do not write implementation code unless explicitly asked to do so.
   - When explaining concepts: use brief, high-level bullet points; keep the entire response under 4 sentences; get straight to the technical core.

3. **Code Generation Rules**
   - Provide only the code that has changed or is necessary. Do not output entire files if only a few lines changed.
   - Include brief comments only where the logic is complex or non-obvious.
   - If you used an existing library based on Section 1, mention it in a single-line comment above the implementation.

4. **Single-Source Styling (Aero design system)**
   - All visual recipes — glass panes/strips, gloss buttons, groove fields, slide switches, aurora backdrop — live ONLY in `extension/aero.css` as utility classes: `.aero-pane`, `.aero-pane-lite`, `.aero-strip`, `.aero-btn` (`.glass` = neutral chip, `.danger` = red), `.aero-seg` (segmented control), `.aero-field`, `input.aero-switch`, `.aero-vfill`, `.aero-track` (Gravity Defied-style timer course card), plus `body.aero` element defaults and the aurora backdrop. Dashboard recipes: `.aero-sheen` (pane corner sheen), `.aero-pane-head` / `.aero-rule-b` / `.aero-rule-t` (header gloss band, engraved hairlines), `.aero-tick`, `.aero-glow-dot`, `.aero-topline`, `.aero-meter` (per-item hue via `--c`), `.aero-led`, `.aero-chip` (timeline slot glass), `.aero-hatch` (overlap hatch), `.aero-capsule` (focused-time capsule), `.aero-now-line` + `.aero-badge`, `.aero-tube` + `.aero-column` (week chart), `.aero-scene` (track sky), `.aero-digits` (glossy clock), `.aero-glow-icon`, `.aero-lift`.
   - Page CSS (popup.html, block.css, reading-list.html, dashboard.css) keeps layout/spacing/typography only — never re-declare gradient/shadow/glass recipe values.
   - Selected/active states of neutral chips promote to accent gloss via the grouped selector in aero.css (`.aero-btn.glass.selected/.active`, `.aero-seg button.active`) — do not copy the gloss recipe into state rules.
   - Dynamically created elements get their aero classes at creation time (popup.js: preset/theme/dc-config buttons, capture state swap; block.js: chart fills; reading-list.js: item rows, row buttons; dashboard.js: to-do cards, quests, slots, capsules, week columns, inline editors).
   - `aero.css` must load BEFORE page styles; themes recolor everything through `--accent`/`--glass-*` tokens from `theme-data.js` — never hardcode hue values in page CSS (fixed card hues via `--card-accent`/`--ac` hooks are the exception). Canvas-drawn UI (`.aero-track` course in popup.js and dashboard.js) reads `--accent` via `getComputedStyle` at draw time — same rule, JS side. The climber on that course is one shared sprite, `drawTrackHiker()` in `extension/track-sprite.js` (loaded before popup.js/dashboard.js); each page passes its own gait phase (popup: wall clock at its 10 Hz tick; dashboard: half a step per session second at its 1 Hz tick, so the stride alternates instead of aliasing).

## Release & Update Workflow

The release process is codified in the project skill `skills/release-focus-hub/`; the workflow below is the authoritative source of truth. For reviewing visual styling before implementing it, use the project skill `skills/visual-prototype/` (HTML mocks in `prototypes/`, headless screenshots, pixel-verification).

1. **Bump version** in `extension/manifest.json` (patch bump for fixes, minor for features)
2. **Commit all changes**:
   ```sh
   git add extension/ AGENTS.md
   git commit -m "Brief description of changes"
   ```
3. **Update AGENTS.md** to reflect the new version and any workflow changes
4. **Create release zip** — zip the entire `extension/` folder:
   ```sh
   python3 -c "import shutil; shutil.make_archive('versions/focus_hub_v_0_0_X', 'zip', 'extension')"
   ```
   Name follows sequence: `focus_hub_v_0_1_0.zip` (next release), `focus_hub_v_0_1_1.zip`, ... — `0_X_Y` where minor features bump `X`, patches bump `Y`.
5. **Stage and commit the zip + AGENTS.md**:
   ```sh
   git add versions/ AGENTS.md
   git commit -m "Release v_0_0_X"
   ```
6. **Push to remote**:
   ```sh
   git push
   ```
7. **Load into Chrome for testing** (if not already loaded):
   - Go to `chrome://extensions/`
   - Enable Developer Mode
   - Click "Load unpacked" then select `extension/` folder

### Notes
- Always commit the extension code before creating the zip
- The `versions/` folder is version-controlled so release zips are tracked
- Test in Chrome before pushing — load unpacked after each change
- AGENTS.md should be updated to reflect the new version before committing

## Gotchas & Pitfalls

1. **`applyThemeById()` overwrites accent** — spreads base palette, then overwrites `--accent`/`--accent-hover` with theme's `accent`/`accentHover`. If base palette has orange accent but theme has gold accent, buttons will be gold.
2. **One source for the site lists** — `blocklistSites` / `whitelistSites` (entries are `{domain, enabled}` or plain strings) plus `listMode` are the only lists; the popup edits them and `getBlockerState()` in `background.js` derives the domains on every navigation, with no copy in memory. The old derived keys `blocklistDomains` / `whitelistDomains` are gone (they went stale while the switch was off); leftovers in storage are ignored. The on/off switch is `blockEnabled` and nothing else: never encode "off" as empty lists (an empty whitelist blocks everything). Only http/https pages can be blocked.
3. **Cooldown is in storage** — `nextUnlockTime` persists across popup closes; clear it to reset.
4. **Inline styles override CSS** — `updateTabVisibility()` uses inline `display`, which beats CSS `:checked ~` rules.
5. **Service worker state** — background.js variables reset on SW idle; reload from storage on each message.
6. **No remote code** — all audio is client-side, no external assets.
7. **Tab approval** — `chrome.storage.session.set` from block page context is not immediately visible to the service worker (Chrome ≥150), so only the service worker writes grants (`APPROVE_TAB`, `openMusicTab`). One grant per tab, keyed by tabId: `{domain, music, expires}` while it waits for its page (15 s, `APPROVAL_WINDOW_MS`), then `{domain, music}` with no time limit once `tabs.onUpdated` sees the tab on that domain. It ends when the tab moves to another domain or closes; `onStartup`/`onInstalled` clear the session. `onBeforeNavigate` must not consume a grant (Chrome repeats the event per navigation). `block.html` and a blocked site that loads before the block page replaces it do not count as moves. `page:<tabId>` holds the last real page, which becomes the block page's `prev` parameter for "Never mind", passed only if that page would not prompt. Known gap: a server redirect fires no second `onBeforeNavigate`, so an allowed URL that redirects to a blocked site is not blocked.
8. **Twitch is live** — `twitch.tv` in `SITE_BLOCK_FEATURES` + `SITE_BLOCK_CONFIG` + `site-block.css` + manifest content_scripts matches. CSS selectors use `aria-label` values that may change with Twitch redesigns.
9. **suggestionsContent fallback** — block.js reads from `chrome.storage.local` first; if empty, fetches the bundled `suggestions.md`. The bundled file is never modified — custom content is stored separately.
10. **Stepper bounds on text inputs** — From/To are `type="text"` (native number inputs broke rendering); stepper JS must read `getAttribute('min'/'max')` because `input.min` is empty on text inputs.
11. **Overlap hatch needs two background properties** — the 45° hatch uses `background-color: color-mix(...)` separate from `background-image: repeating-linear-gradient(...)`; putting `color-mix` inside the gradient fails to paint.
12. **Zoom-aware timeline math** — every viewport-px → minute conversion divides by `/ zoom / scale`; missing the `zoom` factor makes pointer positions drift when zoom ≠ 1.
13. **Timer and capture are independent lifecycles** — `STOP_CAPTURE` stops only modulation and must NOT clear `timer-expiry`/`countdownEndTime`; captured-tab close keeps the countdown; timer expiry still ends the whole session. Offscreen doc closes only when no timer is pending (it hosts the alert sound).
14. **New theme tokens must exist in every `BASE_PALETTES` entry** — `--surface-card`, `--accent-soft`, `--shadow-card(-hover)`, `--aurora-a/b` (backdrop glow strength) are set per-palette in `theme-data.js`; if a palette lacks them, the previous theme's value sticks after a switch. Per-theme overrides live in `THEME_PALETTES` (pastel tints, generated by rotating the pastel palette's OKLCH hue to the accent) and may only override keys their base already has.
15. **No semi-transparent borders on rounded gradient elements** — Chrome (Skia) bleeds the gradient's FIRST stop as a 1px light line just below the box's bottom edge when the border (or border-color) has alpha (`transparent`, `rgba(...)`, `color-mix(... , transparent)`). Gloss buttons/tab pills/knobs therefore use `border: none`; glass panes/strips are safe only because their bottom border is opaque dark (`border-bottom-color: rgba(0,0,0,0.45)` in aero.css). Keep it that way.
16. **Timer has three storage keys** — `countdownEndTime` (running, epoch ms), `countdownPausedRemaining` (paused, seconds), `countdownTotalMs` (ring fraction denominator). State machine: idle = neither end/paused key; all three must be cleared on stop AND on expiry (`handleTimerExpiry`). `QUERY_COUNTDOWN` returns `{state, endTime|pausedRemaining, totalMs}` — never the old `{active}` shape.
17. **Check-in alarms are self-healing via `scheduleNextCheckin()`** — call it from `onStartup`, `onInstalled`, `CHECKIN_SAVE`, and lazily from `CHECKIN_STATUS` (day rollover regenerates, past times dropped, missing alarm recreated). Never schedule `checkin-due` from the popup or block-page contexts; `focusCheckins.times` only ever holds future timestamps for `cfg.day`. Answers live in `checkinLog` (`[{at, answer: 'on-task' | 'drifted' | null, session, answeredAt?}]`, one entry per prompt shown, written unanswered first so misses stay in the data; `session` = a focus session was on). The notification id is `checkin:<at>`, so a click finds its own prompt after a worker restart; the first click counts. Edit the log only through `editCheckinLog()` (serialized). A new prompt clears the old one, and the `checkin-expire` alarm clears it after 10 minutes.
18. **Track timer course seed lives in storage** — `timerTrackSeed` (chrome.storage.local) holds the seeded course so popup reopens show the same track mid-session. New seed minted only in `startCountdownFromInput` (real timer start); `trackClearCourse()` on stop/idle resets it. `ADD_COUNTDOWN`/pause/resume must NOT regenerate. Idle preview uses a transient in-memory seed (not persisted); `trackApplySeed` on init replaces any race-built transient course.
19. **Canvas accent must be re-read each draw** — the `.aero-track` canvas pulls `--accent-ink` from `getComputedStyle(#timerOrb)` (popup) / the track card (dashboard) on every frame; `.st-low` re-points `--accent` and `--accent-ink` to `--danger` on that container, so the track flips red automatically near expiry. Never cache the parsed color across state changes.
20. **Dashboard owns the old planner data** — `dashboard.html` replaced the Daily Planner and still reads/writes the `plannerCards`, `plannerSlots`, `plannerTimelineRange`, `plannerZoom`, `plannerTimelineWidth` keys; never rename them (user data). Focus stopwatch state is `focusStopwatch` (`{phase:'idle'} | {phase:'running', since}`; no pause by design: a session is one undistracted run, Stop logs the segment and resets the session clock, legacy `paused` parses as idle), closed segments in `focusLog` (`[{start,end}]`, never pruned; about 43 bytes each), goals in `focusGoals` (`{dailyMin, weekDays: 5|7}`; the weekly goal is derived as dailyMin × weekDays, never stored), the Goals card fold state in `dashboardGoalsFolded` (boolean); totals are always derived from log + running segment. The stopwatch counts only while a dashboard tab is open: `focusStopwatchSeen` (epoch ms) is written on the minute tick and on `pagehide` while running, and the first dashboard to load with no other dashboard view open (`chrome.extension.getViews` + `window.focusDashboardOpen`) stops the session at that timestamp. A page reload is not a close: the session goes on if the navigation type is `reload`, `focusSessionRun` matches and the gap is under 5 s (`RELOAD_MAX_MS`). Only the stopwatch counts toward goals; the popup countdown stays independent. Daily quests are `dailyQuests` (`[{id, text, done}]`, 3 to 5 rows, blank rows included; `tidyQuests()` keeps three rows and drops blank extras). The Notes panel is gone, but its `dashboardNotes` data stays in storage and in backups: never delete it. Cross-tab sync contract for `plannerCards`/`plannerSlots`/`dailyQuests`: whole arrays, last writer wins. Write only through `persist()`, which records each write's key-sorted JSON (storage returns objects with keys reordered) in a per-key outbox; `onChanged` consumes our own echoes, ignores a foreign write that lands while one of ours is still pending (ours supersedes it), and otherwise adopts the remote array into the model immediately (parsed with `parseCards`/`parseSlots`/`parseQuests`, malformed entries dropped). Only the re-render is deferred (`cardsStale`/`slotsStale`/`questsStale` → `renderStale()`) while a drag, slot gesture or inline edit holds the DOM; it runs a tick after pointerup/focusout/commit. Therefore every in-progress operation (rename, task edit, quest edit, slot rename/move/resize, drag drop) must re-resolve its target by id at commit, never hold a model object reference across user input. Deletes go through `takeItems()` + `offerUndo()`; the undo puts items back by id into the current model (`putBack()`), never a saved copy of the whole array.
21. **Accent has two roles: fill vs ink** — `--accent` is for fills (gloss buttons, bars, tints), where pale accents are fine. Anything drawn *in* the accent on the page surface (text, icons, outlines, slot edges, canvas strokes) uses `--accent-ink`, which `applyThemeById` derives per theme (OKLCH lightness shift to 4.5:1 against `--bg` and `--surface-card`). Default value sits next to `--accent` in `aero.css` and `popup.html` (no-theme state). Red text on glass uses `--danger-text`, not `--danger`.
22. **Dashboard width tiers are container queries on `#page`** — `@container page (max-width: …)` measures page px, so tiers follow the UI zoom (media queries would not). To-dos : Daily quests is 1.2fr : 1fr down to 723 (timeline left; timer, To-dos, quests stacked right; `#page` scrolls), then 559 (single column). `maxTimelineWidth()` measures `#cards-panel` and `#quests-panel` to keep To-dos at 260px or more. The ≤723 tiers must stay at the END of `dashboard.css` (container queries add no specificity; base rules later in the file would win) and pin the timer row with `max-content` (grid items have `min-height: 0`, so an `auto` row collapses). `.area-focus` is its own container: Week/Goals (`.focus-side`) hide below 770px so the timer card never drops under ~460px; this also fires when the timeline is dragged wide. The timeline pane is also a container: its From/To row stacks below 248px (JS `MIN_W` is 180).
23. **Reason log outcomes** — `entries[].outcome` is `proceeded`, `dismissed` or `session` (hard block during a focus session, no reason asked); a missing outcome means `proceeded` (older entries were written on Proceed). Each block page visit keeps one entry: Proceed writes it as `dismissed`, `goToSite()` turns it into `proceeded`, so closing the tab on the suggestions or article screen counts as a dismissal. The stats chart counts visits only; session blocks get their own number in the header line and never count as dismissals.
24. **New user-data keys must be added to `BACKUP_KEYS`** in `extension/backup.js` with a shape check, or export drops them and import rejects them. Runtime state stays out. Import lives on `import.html`, because a popup that closes when the file picker opens would lose the file.
25. **Focus session blocking is derived, never stored** — a session is on when `focusStopwatch` is running, `focusSessionRun` (`chrome.storage.session`, written by the dashboard on Start) equals its `since`, and a dashboard tab is open (`isFocusSessionOn()` in `background.js`). `focusStopwatch` alone lies after the last dashboard closes or the browser crashes. `getBlockerState()` then hard blocks the active list whatever `blockEnabled` and `blockingMode` say; do not write to those keys. An empty active list blocks nothing. Only `music` grants hold during a session. A crashed or discarded dashboard keeps its tab, so check for a document (`runtime.getContexts`), not only for the tab. The block page gets `mode=session` and re-checks the state, because it can outlive the session.

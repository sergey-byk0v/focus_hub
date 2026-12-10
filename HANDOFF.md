# Handoff

## Goal
Replace the Daily Planner with the focus dashboard (approved mock: V2, layout A hero, Soft scenery, Rough hill),
remove the planner page, keep every planner feature.

## Done (uncommitted)
- `extension/dashboard.html/js/css` added; `planner.html/js/css` removed (`git rm`, staged).
- Popup button "Dashboard" opens dashboard.html; reading-list back button -> dashboard; manifest/README/AGENTS.md updated.
- Planner storage keys reused unchanged (plannerCards, plannerSlots, plannerTimelineRange, plannerZoom, plannerTimelineWidth).
- New keys: focusStopwatch (state table), focusLog (60-day prune), focusGoals, dashboardNotes. See AGENTS.md Gotcha 20.
- Defaults applied: only stopwatch counts toward goals; notes = 3 persistent pads; 60-day log retention.
- Audit round fixed: cross-tab lost update, out-of-range slot clipping, selected-slot z-index, range inputs overwritten
  while typing, capsule tooltip, corrupt-entry crash, divider max vs Plan min 260px, "1 lines".
- Verify suites (scratchpad, real extension via CDP Extensions.loadUnpacked):
  verify.mjs 83/83, fix_checks.mjs 37/37, audit_rt/t8_crosstab.mjs 5/5, verify_popup.mjs 5/5.

## Open decisions for Sergey
- Density: layout A runs the timeline full height (0-24: 28.5 px/h at 1440x900, 21 at 1280x720; layout C was 13.8 / 6.3; old planner 34.8). Plan deck 1 column vs 5.
- Escape/Backspace deletes selected slot (planner parity); Escape after cancelling a new slot's rename deletes it.
- Forgotten running stopwatch counts overnight time (no cap/idle detection).
- No redirect for old planner.html bookmarks/tabs.
- Release (version bump, zip, commit, push) not done.

## Theme review (updated 2026-12-10), applied in extension/ (uncommitted)
- Brighter muted/secondary tokens (dark, slate, vibrant, medium, golden); medium bg #363636 + weaker aurora (`--aurora-a/b`).
- New derived `--accent-ink` (theme-data.js `accentInk`, OKLCH) for accent as text/lines/canvas; AGENTS.md Gotcha 21.
- Light theme accent graphite #5c6b7e; pastel themes tinted per accent via `THEME_PALETTES` (generated, scratchpad gen_pastel.cjs).
- Gloss text/tab/checkbox tick use `--text-on-accent` instead of hardcoded #0b1a12 (fixed dark text on dark accents).
- Clear all / card × use `--danger-text`.
- Verified: contrast audit all 31 themes (scratchpad audit.mjs/summarize.cjs), func_check.mjs 10/10,
  verify.mjs 83/83, verify_popup.mjs 5/5. Sheets: prototypes/theme_review_*.png.
- Not audited: block page and reading list (same tokens apply).

## Uncommitted state
See `git status`. Also CLAUDE.md (pre-existing), prototypes/dashboard_focus_v2.html, prototypes/theme_fixes_v1.js,
prototypes/theme_review_*.png.

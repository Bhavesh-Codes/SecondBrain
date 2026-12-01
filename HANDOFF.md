# Agent Handoff Notes

The user requested a set of targeted refinements to the **Phase 3 (Today)** work-in-progress before continuing with the remaining phases in `SPEC.md`.

## What Was Changed (2026-12-01)

1. **Subtasks & Sub-points on `tasks` (`convex/schema.ts`, `convex/validators.ts`, `convex/tasks.ts`, `src/lib/viewTypes.ts`, `src/routes/Today.tsx`, `src/components/today/TaskSection.tsx`)**
   - Added `subtaskValidator` (`{ id, text, done, points?: number }`) and `subtasks: v.optional(v.array(subtaskValidator))` on the `tasks` table.
   - `tasks.create` and `tasks.update` accept optional `subtasks`.
   - Added `tasks.addSubtask`, `tasks.toggleSubtask`, and `tasks.removeSubtask` mutations (all auth-checked via `ownTask`, with optimistic updates in `Today.tsx`).
   - Subtask `points` are tracked as sub-points inside the task UI (`earned/total sub-pts`) and do **not** alter the parent task's official `points` (`8 | 6 | 4 | 2`) or `dayScores` rollup, so `SPEC.md` §5 scoring rules remain intact.
   - `TaskForm` and `TaskRow` allow adding subtasks both when creating/editing a task and inline later via `+ Subtask`.

2. **3-State Status Control & Prominent Pillar Colors (`src/components/today/TaskSection.tsx`, `src/lib/config.ts`)**
   - Replaced the `<select>` status dropdown with a segmented 3-state control (`Not started` | `In progress` | `Done`) and a 3-state clickable status indicator on the left of each task row.
   - `in_progress` tasks have a distinct amber tint and badge so they stand out visually between `not_started` and `done`.
   - Added `PILLAR_BADGE_CLASSES` in `src/lib/config.ts` and gave each task row a `border-l-4` pillar color bar plus a tinted pillar badge. Pillar colors were updated in `src/lib/config.ts` and `src/index.css` so they don't collide with `Done` (emerald) or `In progress` (amber): **Career = violet (`#8b5cf6`)**, **Fitness = pink (`#ec4899`)**, **Intelligence = blue (`#3b82f6`)**.

3. **Enhanced Primary Goal Countdown (`src/components/today/GoalStrip.tsx`)**
   - Upgraded `GoalStrip` to tick every second locally (preserving `primaryGoalCountdown` in `src/lib/dates.ts` and its tests unchanged).
   - Displays `days : hrs : min : sec` in tabular-nums tiles with urgency badges/tints (`On the clock`, `Closing in`, `Final stretch` / `Due today`, `Deadline passed`).

4. **README Updated (`README.md`)**
   - Rewrote `README.md` to emphasize the vision, daily/weekly loop, and features, with a concise tech stack & deployment section.

## Guidance for Continuing `SPEC.md`

- Do **not** revert these refinements when building Phase 4+ (Weekly Grid, Clone Last Week, Export/Import, etc.).
- Note for **Phase 4 (`Clone Last Week`)**: if cloning tasks, decide whether to carry over `subtasks` (with `done: false`) or omit them; `subtasks` is optional on `tasks`.
- Note for **Phase 7 (Export / Import)**: `subtasks` lives inline on `tasks` documents, so standard task export/import will preserve it automatically.

## Phase 4 (Weekly Grid) — Completed 2026-12-01

- `convex/weekly.ts`: `weekBundle` (one subscription for the week), `reviewLog`, `cloneLastWeek`, `saveReview`, `deleteReview`.
- `src/routes/Weekly.tsx`: week navigator (prev / current / next with `?week=`), scoreboard, Mon–Sat day tabs with Sunday review tab, per-day task editing, clone last week, Sunday 3-step flow, review log.
- Shared `TaskSection` now takes optional `title`, `description`, `emptyText` and `requireTimes`; Weekly passes `requireTimes={false}` so tasks can be planned without times.
- `convex/weekly.test.ts`: clone reset/refusal, review save/edit/delete, review-log ordering, week bundle, account isolation (50 tests total passing).
- Decisions 10–12 in `DECISIONS.md` cover the time-optional tabs, clone rules and review-log source.

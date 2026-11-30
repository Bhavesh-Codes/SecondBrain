# Brain — Build Prompt
Paste this whole document into your AI IDE or agent.

## 0. Instructions to the agent
You are building a production version of BRAIN. The user will deploy it and use it daily on a phone and a laptop, with data synced between them. How to work:
- Where this document and the implementation disagree, this document wins.
- Build in the phases in section 14. Finish and verify one phase before starting the next.
- Do not add features that are not listed. If something is ambiguous, pick the simplest option, record it in `DECISIONS.md`, and continue.
- Never seed sample data automatically. A new account starts empty (section 11).
- Keep dependencies minimal and TypeScript in strict mode.

## 1. What the app is
A private discipline system built on a points game. Each day from Monday to Saturday is worth 20 points, earned by finishing time-blocked tasks across three pillars: Career, Fitness and Intelligence. Harder tasks are worth more. Errand work is worth 0 points on purpose, so busywork never counts as progress. The week is worth 120 points and the target is to beat 50% (61 or more points) every week. Sunday is a review and planning day with no points.

The loop:
1. Morning: open Today, see the primary goal countdown, and execute the weighted schedule with exact start and end times.
2. Night: lock in tomorrow’s number-one task with a time and an alarm. It appears pinned on Today the next morning.
3. Sunday: review the week, record the shortcoming and its root reason, then plan next week (usually by cloning the last one).
4. When the user slips: the When You Mess Up flow feeds the Sherlock problem-solving loop. Proven fixes get promoted to daily rules.

## 2. Assumptions (change them if wrong)
- Private data per account, login required (any email can sign up).
- The app opens instantly from cache. Saving needs internet. Offline (and during the brief cold-start window before Convex connects), the last synced data is visible but read-only, and a banner explains this when offline.
- No guaranteed phone alarm in v1. The Alarm Set toggle is an accountability checkbox. Push reminders are a later phase (section 14).
- Phone first (mostly used throughout the day), laptop second (important for review and planning, and also used throughout the day sometimes for tracking).

## 3. Tech stack (fixed)
- Vite, React 19, TypeScript (strict), React Router.
- Tailwind CSS compiled at build time (no CDN).
- Convex for the database, server functions, realtime sync and scheduled jobs, plus Convex Auth.
- `vite-plugin-pwa` (Workbox) for the installable app and offline shell.
- `lucide-react` with named imports only.
- No chart library: the 6-day bar chart is inline SVG or CSS.
- No drag-and-drop library: use native HTML5 drag-and-drop on laptop alongside up/down buttons.
- Vitest and `convex-test` for unit and backend tests.
- Hosting: Convex Cloud for the backend, Cloudflare Workers (Static Assets) for the static frontend.
- Do not use: Next.js, Redux, moment, a UI kit, or web fonts (system font stack only).

## 4. Performance requirements
Targets on a mid-range phone: initial JavaScript under 150 KB gzipped, Lighthouse mobile performance 90 or higher, repeat visits show the Today screen from cache in under 1 second, and ticking a task updates the UI in under 100 ms.

How to get there:
- Static single-page build, no server rendering. Tailwind is compiled.
- Route-level code splitting. Weekly, Goals and Mind load lazily and are prefetched when the browser is idle.
- The service worker precaches the app shell and uses stale-while-revalidate for assets.
- Instant paint: wrap Convex `useQuery` in a `useCachedQuery` hook that saves each result to IndexedDB, keyed by user and query. Render the saved snapshot immediately in read-only mode until the live Convex connection is ready, then swap in live data and enable writes. Clear the cache on sign-out.
- Optimistic updates (`withOptimisticUpdate`) for every frequent action once connected: check a task, add, delete, reorder, toggle alarm, change status.
- Show skeletons only when no snapshot exists, never spinners on repeat visits.

## 5. Core rules
Implement these once in `src/lib/dates.ts`, `src/lib/scoring.ts` and `src/lib/config.ts`, with unit tests. Everything else imports them.

**Dates**
- Every date is a string `YYYY-MM-DD` in the user’s saved timezone (taken from the browser on first run, editable in Settings). Never use `toISOString()` to get a local date. It returns the wrong day near midnight for users ahead of UTC.
- Weeks start Monday. `weekStart` is that Monday’s date string. Sunday belongs to the week that began the previous Monday but earns no points.
- Today re-checks the date when the tab becomes visible and every minute, so it rolls over at midnight without a reload.

**Points**
- Hardness weights: 8 (Hardest, 2–4h), 6 (Hard), 4 (Medium, 1–2h), 2 (Light, 30m).
- Task statuses are `not_started`, `in_progress`, and `done`. A task counts toward points only when its status is `done`.
- Day score = `min(20, sum of done task points)`. If planned points exceed 20, show a soft warning, since only 20 count.
- Pillar breakdown for a day = raw done points per pillar against the daily pillar target (default 12 / 4 / 4, editable independently; the day score remains capped at 20). Weekly pillar target = daily target × 6.
- Week score = sum of the six day scores (max 120). Percentage = `score / 120`. Win = percentage above 50 (61+ points). Keep `20`, `120` and `50` in `config.ts`.
- Tasks dated on a Sunday never score.

**Time**
- Time-blocked hours for a day = sum of `(until − start)` for tasks with both times. If `until` is not after `start`, flag the task as invalid and count 0. Warn when two blocks overlap.
- Unassigned hours = `max(0, free hours − time-blocked hours)`.

**Deadlines**
- Priority is derived: Done if done; Critical if importance and urgency are both High; High if either is High; otherwise Medium.
- Countdown text: `N days overdue` (red), `Due today` (red), `N days left` in amber when 3 or fewer, otherwise plain; `Completed` when done.
- The primary goal countdown targets `23:59:59` on the deadline date in the user’s timezone and shows days, hours and minutes. After the deadline it shows `Deadline passed` instead of zeros.

## 6. Data model (Convex)
Every table has `userId`, and every query and mutation filters by it. Every table also has an optional `isTemplate` boolean (section 11). Dates are strings as in section 5.
- `settings` (one per user): `timezone`, `wakeUpTime`, `theme` (`light`, `dark`, `system` — defaults to `light`), `pillars` (three entries with fixed `key` as `career`, `fitness`, `intelligence`, fixed colors emerald/orange/blue, and editable `label` and `dailyTarget`), `messUpScript`, `onboardingDone`.
- `tasks`: `date`, `title`, `pillar`, `points` (8, 6, 4 or 2), `startTime`, `until`, `alarmSet`, `status` (`not_started`, `in_progress`, `done`), `completedAt`, `order`, `focusSeconds`. Index by `userId` and `date`.
- `dayScores` (rollup table updated transactionally inside task mutations): `date`, `weekStart`, `score` (capped at 20), `hasTasks`. Index by `userId` and `weekStart`. Keeps historical weekly scores live without rescanning all tasks.
- `dayPlans`: `date`, `freeHours`. Index by `userId` and `date`.
- `tomorrowLocks`: `targetDate` (the next scoring day, so both Saturday and Sunday target Monday), `title`, `startTime`, `alarmSet`, `pillar` and `points` (default to the first pillar and 8), `scheduledTaskId` (set once handed off). Index by `userId` and `targetDate`.
- `weeklyPriorities`: `weekStart`, `text`, `done`, `order`. Soft limit of 4 per week.
- `errands`: `text`, `done`, `createdAt`, `completedAt`. Always 0 points.
- `primaryGoal` (one active per user): `title`, `deadline`, `objective`, `mustDo`.
- `deadlines`: `title`, `pillar`, `dueDate`, `importance` (`High`, `Medium`, `Low`), `urgency` (`High`, `Medium`, `Low`), `done`.
- `experiments`: `kind` (`works` or `doesnt`), `text`.
- `manualItems`: `section` (`rules`, `inDoubt`, `preventive`, `purpose`, `visualization`), `text`, `done` (purpose only), `url` (visualization only), `order`, `sourceProblemId` (set when promoted).
- `dataDrops`: `date`, `text`, `problemId` (set once investigated).
- `problems` (Sherlock cases): `issue`, `trigger`, `underlyingNeed`, `dailyPattern`, `emotionalImpact` (0–100), `longTermHarm`, `solution`, `practical`, `appliesLongTerm`, `longTermSatisfaction` (all three default to `false`), `status` (`open`, `testing_fix`, `resolved`), `source` (`manual`, `drop`, `messup`), `sourceDropId`, `promotedRuleId`.
- `weekReviews`: `weekStart`, `shortcoming`, `rootReason`. Scores are never stored here; they are read live from `dayScores`.
- `focusSessions`: `taskId` (optional), `plannedSeconds`, `startedAt`, `status` (`running`, `paused`, `completed`, `cancelled`), `pausedAt`, `accumulatedPausedMs`, `endedAt`, `elapsedSeconds`, `scheduledJobId` (optional, for auto-completion).

**Query design:** One bundle query per view (`todayBundle`, `weekBundle`, `goalsBundle`, `mindBundle`) so each screen opens a single subscription. Keep `weekBundle` scoped to the viewed week (plus a boolean for whether the previous week has tasks). Serve the Performance Review Log from a separate query reading `weekReviews` + `dayScores` so toggling a task never rescans all historical tasks. Validate all arguments with Convex validators. Paginate `dataDrops` and `problems` (first 50).

## 7. Auth and security
- Convex Auth with Email + Password (`Password` provider). Any email can sign up and sign in.
- Every function takes the user from the auth context and never accepts a `userId` from the client. Add a backend unit test using `convex-test` with two mocked identities proving one user cannot read or mutate another user’s rows.
- Mind & Debug content is sensitive: no analytics, no third-party scripts, and no logging of user content.

## 8. App shell and navigation
- Phone: bottom tab bar with Today, Weekly, Goals and Mind. Laptop: left sidebar with the same four views and the weekly score card.
- The When You Mess Up button is in the top bar on every screen. The wake-up time chip stays in the top bar. Settings is in the sidebar, and in a top-bar menu on phone.
- Design tokens: **light mode by default** (clean neutral light surfaces, high-contrast dark text, subtle borders), with **dark mode supported** (`#161618` background, `#1c1c1f` sidebar, `#222226` card, `#2a2a30` hover, `#2e2e35` border, `#ececee` text, `#94949e` muted). Red is the brand accent. Pillar colors: emerald for Career, orange for Fitness, blue for Intelligence. Include a tiny inline `<script>` in `index.html` to read the saved theme from `localStorage` and apply the root class before React mounts so there is no theme flash on load.
- Mobile rules: tap targets at least 44 px, safe-area insets respected, no horizontal scrolling, native date and time inputs, and Hour Subtraction and the 0-point buckets collapsed by default.
- A small connection indicator. When offline (or before initial Convex sync), disable write controls and show an offline banner when disconnected.

## 9. Views
These behaviors are authoritative.

### 9.1 Today
Everything is for today’s date. On a Sunday, show a Rest & Review mode with a button into the Sunday flow and no points card.
- **Primary Goal strip:** title, deadline and a live Days / Hours / Minutes countdown. Empty state: a button to set the goal.
- **Tomorrow → Today handoff:** if a lock exists whose `targetDate` is today, pin it at the top with a one-tap Schedule into Today. The tap creates a task from the lock’s fields and marks the lock as scheduled. Unscheduled locks from past dates expire automatically and are not shown.
- **Daily 20-Point Budget card:** `X / 20`, a progress bar, and per-pillar earned against target. Updates instantly when a task is checked.
- **Today’s Weighted Schedule:** each task has a checkbox (toggles between `done` and `not_started`), pillar tag, weight, start time and until, an Alarm Set toggle, a status selector (`Not started`, `In progress`, `Done`), edit, delete, reorder (up and down buttons everywhere, plus native HTML5 drag-and-drop on laptop) and a Focus button. The add form for Today requires start time and until, which bans vague entries. Tasks created earlier in Weekly without times remain checkable on Today and show a subtle "Add time" prompt.
- **Hour Subtraction panel (collapsible):** the user enters free hours before their next fixed obligation, and the app shows Time-Blocked against Unassigned.
- **Side buckets (collapsible):** Weekly Important (2–4 reminders for the current week) and Errands (0 pts, never scored).
- **Nightly Close card:** tomorrow’s number-one task (or Monday’s on Saturday and Sunday), exact start time and Alarm Clock Set. Required. Shows an amber Incomplete badge when blank, emphasized after 8 PM, and saves automatically with a short debounce.

### 9.2 Weekly Grid
- **Week navigator:** Prev, Current, Next, with the date range. Past weeks stay editable and are labelled. Future weeks are open for planning.
- **Scoreboard:** `X / 120`, a percentage badge with Win state, the 6-day bar chart against the 20 ceiling, and three pillar balance meters against weekly targets (daily targets editable inline).
- **Day tabs Mon–Sat** with points on each. Add, edit, reorder, change status (`Not started`, `In progress`, `Done`) and check off tasks. Start time and until are optional here, and tasks without them show a needs-time hint.
- **Clone Last Week:** shown when the viewed week has no tasks. Copies the previous week’s tasks to the same weekday (date plus 7), keeping title, pillar, points, times and `alarmSet`, and resetting status to `not_started`, completion and focus time.
- **Sunday tab, Review & Next-Week flow (3 steps):** (1) this week’s score and win or loss, (2) enter the shortcoming and root reason, saved to `weekReviews`, (3) set up next week with the Clone button and weekly priorities.
- **Performance Review Log:** one row per week that has tasks or a review, newest first, showing live points / 120 (from `dayScores`), percentage, Win badge, shortcoming and root reason. The written review can be edited or deleted (never the tasks). Clicking a row opens that week.

### 9.3 Goals & Deadlines
- **Primary goal:** Title, Hard Deadline, Objective and Must-Do Rule. Autosaves and updates the Today strip.
- **Deadlines:** add with title, pillar, due date, importance and urgency. Show the derived priority label and days left. Filters: All, Critical, High, Medium, Done. Open items sort by due date, done items last.
- **Experiment Board:** two columns, What Works (Do More) and What Doesn’t Work (Change). Add and delete items.

### 9.4 Mind & Debug
Three sub-tabs. The app remembers the last one used.
- **Operating Manual:** lists for Read Everyday (default rules), When in Doubt and Preventive Measures, each with add, edit and delete. Then My Purpose (a checklist) and Visualization Targets (label plus optional link, validated, opened in a new tab with `rel="noopener"`). Promoted rules show a small Promoted badge.
- **Behavior Data Drops:** add an objective observation dated today, newest first. `Investigate →` creates a Sherlock case with `issue` set to the drop text and all other fields blank, links both records, and opens it. If the drop was already investigated, it opens the existing case instead of creating a duplicate.
- **Sherlock Problem Solving:** add a case with problem, trigger, daily pattern (yes or no), emotional impact %, long-term harm and concrete solution. Each case card has a status selector (`Open`, `Testing Fix`, `Resolved`), three Basics checkboxes (Practical starting tomorrow, Applies long-term, Provides long-term satisfaction), a live `X/3` score, and `Promote to Daily Rule →`, which adds the solution to Read Everyday once and then shows Promoted. Filter by status.

### 9.5 When You Mess Up (global modal)
Opens from any screen. Shows the three rules (Repair, don’t blame; It is okay; Fix, don’t fixate) and an editable personal reset script with a Save button. The 3-field intake maps to: What happened → `issue`, Why / underlying need → `underlyingNeed`, Contingency plan → `solution`. Submit creates a case with source `messup`, closes the modal and navigates to Mind → Sherlock.

## 10. Focus timer
- Presets of 25, 50 and 90 minutes, plus custom. Optionally attached to a task. Only one active session per user.
- Never count with interval ticks. Store `startedAt` as a server timestamp and compute `elapsed = Math.max(0, now - startedAt - accumulatedPausedMs)` and `remaining = Math.max(0, planned - elapsed)` on every render and on `visibilitychange`. This prevents clock-skew glitches and stays accurate when the tab is backgrounded or the phone is locked, and the session syncs across devices.
- Pause, resume and cancel. Schedule a Convex job (`ctx.scheduler.runAt`) on start/resume (and cancel it on pause/cancel) to auto-complete the session and credit `elapsedSeconds` to the task’s `focusSeconds` even if the browser tab is closed.
- On completion (when the app is active or reopened): play a sound, vibrate where available, and show an optional browser notification if permission was granted. Completing a session does not tick the task.
- Optional Keep screen awake toggle using the Screen Wake Lock API where supported.
- Show total focused time today on the Today view.

## 11. Empty state and template
- A new account has no tasks, goals, deadlines, rules or logs. The only built-in content is the Mess Up reset script, the three recovery rules, and the pillar labels and targets, because they are part of the system itself.
- Every list has an empty state that says what belongs there.
- First run shows a welcome card with two buttons: Start blank and Load starter template.
- Load starter template (also in Settings) inserts editable example records, all flagged `isTemplate`. Remove template items (Settings) deletes every record still flagged. Editing a record clears its flag, so anything the user changed is kept.
- Template content, in neutral generic wording: one example day on today’s date (an 8-point Career deep-work block 07:00–09:30, a 4-point Career sprint 11:00–12:30, a 4-point Fitness strength workout 17:30–18:30, a 4-point Intelligence reading block 21:00–22:00); two weekly priorities; two errands; a placeholder primary goal with a deadline 90 days out; three deadlines due in 4, 12 and 18 days; two items in each Experiment Board column; two or three items each for Read Everyday, When in Doubt and Preventive Measures; three purpose items; two visualization targets; one data drop; and one Sherlock case.

## 12. Settings and data
- Timezone, theme (`light` default, `dark`, `system`), wake-up time, pillar labels and daily targets.
- Export all data as JSON. Import JSON with validation and a confirmation step that replaces current data. Import must run in **two passes**: insert all records while building an `oldId → newId` map, then patch all cross-references (`scheduledTaskId`, `problemId`, `sourceDropId`, `sourceProblemId`, `promotedRuleId`, `taskId`) and rebuild `dayScores` so all relationships stay intact.
- Load or remove the template.
- Delete all my data, with a typed confirmation.
- Sign out.

## 13. PWA and deployment
- Manifest: name `BRAIN`, standalone display, light theme and background colors, 192 and 512 px icons plus a maskable icon, and iOS `apple-touch-icon` and meta tags.
- Frontend on Cloudflare Workers (Static Assets) with `wrangler.jsonc` configured for SPA routing (`"assets": { "directory": "./dist", "not_found_handling": "single-page-application" }`).
- Add a single `deploy` script in `package.json`: `npx convex deploy --cmd "npm run build" && npx wrangler deploy`. This deploys the Convex production backend, automatically injects the production `VITE_CONVEX_URL` into the Vite build, and deploys the frontend to Cloudflare Workers in one command.
- Deploy directly to production starting in Phase 1 (no separate staging/dev migration needed later).
- Write a `README.md` with exact steps: one-time Convex + Cloudflare login, running `npm run deploy`, and installing the app to the home screen on Android, iPhone, and laptop.

## 14. Build phases
1. **Scaffold:** Vite, React 19, TypeScript, Tailwind, Router, Convex, Convex Auth (Email + Password), the app shell (tab bar and sidebar), light-default theme with anti-flash script, PWA, and the single `npm run deploy` script. Deploy the empty logged-in shell to production to prove the whole pipeline.
2. **Foundations:** `dates.ts`, `scoring.ts` and `config.ts` with Vitest tests, the Convex schema (including `dayScores`), settings, `useCachedQuery` and the connection banner.
3. **Today.**
4. **Weekly Grid and the Sunday flow.**
5. **Goals & Deadlines.**
6. **Mind & Debug and the Mess Up modal.**
7. **Focus timer, Settings, two-pass export/import, and the template.**
8. **Hardening:** performance pass against section 4, accessibility, empty states, `convex-test` isolation tests, and the README.

*Later, not in v1:* web push reminders at task start times, using Convex scheduled functions and a service worker. These are reminders, not guaranteed alarms.

## 15. Done when
- A fresh sign-up is empty and usable, and the template can be loaded and removed.
- An edit on the laptop appears on the phone within about a second.
- Ticking a task instantly updates day points, pillar bars, weekly score and nav badges.
- A finished week is preserved, the next Monday starts empty, and Clone Last Week works.
- Tomorrow’s lock appears on Today on the next scoring day and can be scheduled in one tap.
- The focus timer is still accurate after the phone has been locked for 5 minutes and credits `focusSeconds` even if the tab is closed.
- Investigate and Mess Up create Sherlock cases, and Promote creates a rule only once.
- Another account cannot read or mutate my data (tested via `convex-test`).
- The performance targets in section 4 are met.
- The app installs and runs from the home screen on Android and iPhone.
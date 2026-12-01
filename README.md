# BRAIN

A private personal discipline system built on a **120-point week**.

## Vision

Most productivity apps reward busyness—checking off dozens of tiny chores and feeling productive while avoiding hard, meaningful work. **BRAIN** is built around the opposite premise:

- **Weighted effort over volume.** Every scoring day (Monday–Saturday) is capped at **20 points**, earned only by finishing time-blocked tasks across three core pillars: **Career**, **Fitness**, and **Intelligence**. Harder blocks are worth more (8, 6, 4, or 2 points).
- **Zero-point busywork.** Errands and chores are tracked separately and always worth **0 points**, so routine errands never disguise themselves as real progress.
- **Win the week.** Six scoring days make a **120-point week**. The target is to beat 50% (**61+ points**) consistently. Sunday is a dedicated rest, review, and planning day with no points.
- **Honest time-blocking.** Tasks require explicit start and end times on Today, paired with Hour Subtraction to show how much of your free time is actually spoken for.
- **Debug your slips.** Instead of guilt or streaks, slips feed a structured root-cause loop (*When You Mess Up* → *Sherlock* analysis → daily rules).

## The Loop

1. **Morning:** Open **Today**, check the live **Primary Goal** countdown, lock in your pinned **Tomorrow → Today** task, and execute your time-blocked schedule.
2. **During the day:** Track progress across `Not started`, `In progress`, and `Done`, break heavy blocks into subtasks (with optional sub-points), and use Hour Subtraction to protect remaining free hours.
3. **Night:** Complete **Nightly Close** by locking in tomorrow’s #1 task, exact start time, and alarm commitment.
4. **Sunday:** Review the week’s score, record the main shortcoming and root reason, and plan the next week.

## Features

- **Today View**
  - **Primary Goal Countdown:** Live days, hours, minutes, and seconds countdown to your deadline (`23:59:59` in your timezone) with urgency states.
  - **Tomorrow → Today Handoff:** One-tap scheduling for the #1 task locked in the previous night.
  - **Daily 20-Point Budget:** Instant progress bar and per-pillar breakdown against your daily targets.
  - **Weighted Schedule:** Time-blocked tasks with prominent pillar color coding, 3-state status (`Not started` / `In progress` / `Done`), inline subtasks with optional sub-points, alarm toggles, and drag-and-drop or button reordering.
  - **Focus Timer:** Server-timestamped 25/50/90-minute or custom focus blocks with auto-completion even when backgrounded, Wake Lock support, and daily focused-time tracking.
  - **Hour Subtraction & Side Buckets:** Collapsible panels for free-hours math, Weekly Important reminders, and 0-point Errands.
  - **Nightly Close:** Required end-of-day lock for the next scoring day.
- **Weekly Grid & Sunday Review**
  - 6-day `X / 120` scoreboard, Win state (`61+` pts), daily bar chart, pillar balance meters, **Clone Last Week**, and a 3-step **Sunday Review & Next-Week** flow with a live Performance Review Log.
- **Goals & Deadlines**
  - Autosaving Primary Goal (with Objective and Must-Do Rule), priority-derived Deadlines (`Critical`, `High`, `Medium`, `Done`), and a **What Works / What Doesn’t Work** Experiment Board.
- **Mind & Debug + When You Mess Up**
  - **Operating Manual** (Read Everyday, When in Doubt, Preventive Measures, My Purpose, Visualization Targets), **Behavior Data Drops**, and **Sherlock Problem Solving** with solution scoring and one-tap promotion to daily rules.
  - Global **When You Mess Up** modal with personal reset script and 3-field intake straight into Sherlock.
- **Settings, Starter Template & Offline Shell**
  - Instant-paint IndexedDB cache with realtime Convex sync, customizable timezone/theme/wake-up time/pillar targets, editable starter template, and two-pass JSON export/import.

## Tech Stack & Deployment

- **Frontend:** Vite, React 19, TypeScript (strict), Tailwind CSS, React Router, `lucide-react`, and `vite-plugin-pwa` (installable on Android, iPhone, and desktop).
- **Backend:** Convex (database, realtime queries, mutations, and Convex Auth with email + password).
- **Hosting:** Convex Cloud (backend) + Cloudflare Workers Static Assets (frontend via `wrangler.jsonc`).

### Quick Start & Deploy

```bash
npm install
npx convex dev      # terminal 1: links Convex project & writes .env.local
npm run dev         # terminal 2: starts http://localhost:5173
```

To deploy both the Convex backend and Cloudflare Workers frontend:

```bash
npm run deploy
```

*(Requires one-time `npx convex login` and `npx wrangler login`.)*

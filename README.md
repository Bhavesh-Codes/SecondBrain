# BRAIN

A private discipline system built on a 120-point week.

## Stack

Vite + React 19 + TypeScript, Tailwind CSS, React Router, Convex (database,
functions, realtime sync) with Convex Auth (email + password), and a
Cloudflare Workers static frontend. `vite-plugin-pwa` provides the installable
offline shell.

## Local development

```bash
npm install
npx convex dev
```

`npx convex dev` asks you to log in once, creates or links a Convex project,
writes `.env.local` with `VITE_CONVEX_URL`, and keeps the backend in sync. Run
this in its own terminal, then in a second terminal:

```bash
npm run dev
```

Open http://localhost:5173.

## One-time deployment login

Do these once per machine:

```bash
npx convex login
npx wrangler login
```

Both commands open a browser window; complete the login there and return to the
terminal.

The Convex project must be linked first (running `npx convex dev` once does
this). The Cloudflare Worker name is `brain`, configured in `wrangler.jsonc`.

## Deploy

```bash
npm run deploy
```

This runs `npx convex deploy --cmd "npm run build"` (which deploys the
production Convex backend and builds the frontend with the production
`VITE_CONVEX_URL`) and then `npx wrangler deploy` to publish `dist/` to
Cloudflare Workers.

The first `wrangler deploy` may ask you to register a `workers.dev` subdomain;
choose one, then the Worker is available at
`https://brain.<your-subdomain>.workers.dev`. The current deployment is
https://brain.bhaveshbisht.workers.dev.

## Install on a device

- **Android (Chrome):** open the deployed URL, tap the three-dot menu, then
  **Install app** / **Add to Home screen**.
- **iPhone (Safari):** open the URL, tap Share, then **Add to Home Screen**.
- **Laptop (Chrome/Edge):** open the URL and click the install icon in the
  address bar, or use the browser menu → **Install BRAIN**.

# Vote&Dine

Angular app that helps a team decide where to go for lunch or integration dinner.

Pick a name -> create a poll with restaurant options and a deadline -> share the link and watch the results update live until voting closes.

## Live app

**[lunch-voting-jnjp-a5ygggcic-mlisak-reply.vercel.app](https://lunch-voting-jnjp-a5ygggcic-mlisak-reply.vercel.app/)** - deployed on Vercel. 

If this link ever goes stale (Vercel generates a new URL per deployment), see [Run it locally](#run-it-locally) or [Deploy your own](#deploy-your-own) below.

## Features

- **Pick a name** - no login; your name is kept in `localStorage` and shown in the header.
- **Create a poll** - title, 2–10 restaurant options, and a deadline up to 7 days out, validated with shared Zod schemas on both the form and the API.
- **Vote** - one vote per name per poll; revoting replaces your previous vote.
- **Live results** - a bar chart of current totals and the winner, refreshed automatically every 5 seconds while a poll is open, with a live `<countdown-timer>` Web Component counting down to the deadline.
- **Optimistic updates** - your vote is reflected immediately and rolled back automatically if the request fails.
- **Restaurant catalog** - a searchable, prerendered list of real Wrocław restaurants (`/restaurants`) with detail pages, useful when picking poll options.
- **Friendly error handling** - a central `ErrorService` and HTTP interceptor turn failed requests into readable messages instead of raw errors.
- **Durable storage (optional)** - polls and votes are stored in memory by default, or in [Upstash Redis](https://upstash.com/) when configured, so data survives server restarts.

## Tech stack

| Area          | Choice                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Framework     | Angular 20 (standalone components, signals, `@if`/`@for`/`@defer` control flow)                                                           |
| Language      | TypeScript, strict mode                                                                                                                   |
| Styling       | SCSS with CSS custom properties for theming                                                                                               |
| Forms         | Reactive Forms + Zod schemas shared between the UI and the API                                                                            |
| State         | Signals for UI state (`UserStore`), RxJS for async streams (polling, search)                                                              |
| Rendering     | Hybrid SSR/CSR/prerender per route (Angular SSR + `@angular/ssr`)                                                                         |
| Web Components| `<countdown-timer>` built with Angular Elements (`createCustomElement`), rendered in a Shadow DOM                                         |
| API           | REST, in-process Express server, `application/problem+json` errors, documented in [`openapi.yaml`](docs/openapi.yaml)                     |
| Storage       | In-memory by default; Upstash Redis when `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` are set (see [`.env.example`](.env.example)) |
| Testing       | Vitest (`@angular/build:unit-test`) for unit tests                                                                                        |
| Lint / format | ESLint (`typescript-eslint`, `angular-eslint`) + Prettier                                                                                 |
| Hosting       | Vercel                                                                                                                                    |

## Run it locally

Requires Node.js 20.19+/22.12+/24+ and npm.

```bash
  npm ci
  npm start
```

Open `http://localhost:4200`. The dev server provides the app, SSR pages, and API routes, and rebuilds automatically when source files change; stop it with `Ctrl+C`.

To build and run the production bundle instead:

```bash
  npm run build
  npm run serve:ssr:lunch-voting
```

This stores build artifacts in `dist/`, including prerendered restaurant pages and the SSR server bundle, then serves them at `http://localhost:4000` (set `$env:PORT` first to use a different port).

### Persistent storage with Redis (Upstash)

By default the app stores polls and votes in memory, so data resets whenever the server restarts. For durable storage instead, create a free [Upstash Redis](https://upstash.com/) database and set the two env vars documented in [`.env.example`](.env.example) before starting the server:

```powershell
$env:UPSTASH_REDIS_REST_URL = 'https://<your-db>.upstash.io'
$env:UPSTASH_REDIS_REST_TOKEN = '<your-token>'
npm start
```

If these aren't set, the server logs a warning and falls back to the in-memory store automatically - no configuration is required to run the app.

## Deploy your own

This app deploys to [Vercel](https://vercel.com/) with [Upstash Redis](https://upstash.com/) for durable storage - both are free for a project this size, and neither step takes more than a minute. None of the steps below require editing code or running `git push`.

The app ships with `vercel.json` and `api/index.mjs`, which route every request through a Vercel serverless function running Angular's compiled SSR server (`dist/lunch-voting/server/server.mjs`); prerendered pages (the restaurant catalog) and SSR pages (polls) are both served correctly through it.

1. **Upstash Redis (optional):** create a free database at [console.upstash.com](https://console.upstash.com/) → open its **REST API** tab and copy the **REST URL** and **REST Token**. Skip this if you're fine with polls/votes resetting whenever the serverless function cold-starts.
2. **Vercel** - get your own copy of the project connected, using one of:
   - **Easiest:** [Deploy with Vercel](https://vercel.com/new/clone?repository-url=https://github.com/mlisak-reply/lunch-voting) - copies the repository into your own GitHub account and starts a deployment automatically, no local `git` commands needed.
   - **Alternative:** import the repository directly at [vercel.com/new](https://vercel.com/new) (works if you already have access to it on GitHub).

   Vercel auto-detects the build command and output directory from `vercel.json`. If asked to confirm:
   - **Build command:** `npm run build && node -e "require('fs').rmSync('dist/lunch-voting/browser/index.csr.html', { force: true })"`
   - **Output directory:** `dist/lunch-voting/browser`

   (The extra cleanup step works around a known Angular CLI/Vercel issue - [angular/angular-cli#30736](https://github.com/angular/angular-cli/issues/30736) - where a leftover static file would otherwise shadow the real SSR route for `/`.)
3. Before or after the first deploy, add the two Upstash variables from step 1 under **Project Settings → Environment Variables**, then deploy/redeploy. Without them the app still works, just without durable storage.
4. Click **Deploy**. Once live, your `*.vercel.app` URL is already accepted by the app's SSR host check (`angular.json`'s `allowedHosts` includes a `*.vercel.app` wildcard) - no further configuration needed.

## Testing

See **[docs/TESTING.md](docs/TESTING.md)** for the full test guide: automated checks (lint, typecheck, unit tests, build) and manual test scripts for polls/voting, the restaurant catalog, accessibility, and the `<countdown-timer>` Web Component.

## Project docs

- [`docs/TESTING.md`](docs/TESTING.md) - the test guide.
- [`docs/openapi.yaml`](docs/openapi.yaml) - REST API contract.
- [`docs/PLAN.md`](docs/PLAN.md) - original project plan.
- [`docs/PROGRESS.md`](docs/PROGRESS.md) - development changelog.


# Testing Vote&Dine

This guide is written for someone **testing** the app, not actively developing it. You won't need to edit any code, run `git commit`/`git push`, or touch the project's source files for anything in this guide - only run the provided npm scripts, or use a URL from a Vercel deployment.

## Test Enviroment

You have 3 options:

- use an already deployed Vercel URL - **[lunch-voting-jnjp-a5ygggcic-mlisak-reply.vercel.app](https://lunch-voting-jnjp-a5ygggcic-mlisak-reply.vercel.app/)**
- [Run it locally](../README.md#run-it-locally) (requires Node.js 20.19+/22.12+/24+ and npm)
- [deploy your own copy](../README.md#deploy-your-own) (optional, free Vercel + Upstash accounts)

Everything below assumes the app is already running - at `http://localhost:4200` for a local run, or at your deployment's URL.

## Automated checks

These are optional sanity checks. Run these from the repository root (after `npm ci`, see README):

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

## Manual application test

1. Open the application.
2. Choose a valid name in the header.
3. Create a poll with a title, 2–10 restaurant options, and a deadline within the next 7 days.
4. Confirm the new poll opens and appears in the poll list. On the poll page, confirm a `<countdown-timer>` badge (e.g. "Voting closes in 2h 30m") is shown above the voting options and updates roughly every second. Open the browser DevTools Elements panel, find the `<countdown-timer>` tag, and confirm it has a `#shadow-root` with its own `<span class="countdown">` inside - proof it's a real custom element (Angular Elements), not a regular Angular component.
5. Select an option and submit your vote. Confirm the result count updates immediately (optimistic update) and stays correct once the server responds.
6. Vote for a different option as the same name. Confirm the previous vote is replaced rather than counted as an additional vote, both in the optimistic update and in the final server response.
7. Open the same poll in a second browser tab/window and vote there. Confirm the first tab's results update within about 5 seconds without a manual reload (live polling).
8. Check validation by trying duplicate option names, fewer than two options, a blank title, or a deadline in the past.
9. For the closed-poll flow, create a poll with a near-future deadline (1–2 minutes out), wait until it passes, then confirm the `<countdown-timer>` switches to "Voting closed" and, within moments (not waiting for the next 5-second poll refresh), the page re-fetches and shows voting is closed with no new vote submittable - this confirms the timer's `expired` event triggers an immediate refresh rather than waiting on the regular polling interval.
10. To see error handling, stop the server while a poll page is open and try to vote or refresh; confirm a friendly error message is shown instead of a raw error.

Polls and votes are held in memory by default and are cleared when the server process restarts, unless Upstash Redis env vars are configured (see above).

## Manual restaurant catalog test

1. Click "Restaurants" in the header nav.
2. Confirm a searchable grid of restaurant cards is shown, each with cuisine, price level (`$`/`$$`/`$$$`), walking distance, and tags.
3. Type part of a name, cuisine, or tag (e.g. "italian" or "spicy") into the search box. Confirm the grid filters to matching restaurants only, and typing a query with no matches shows an empty-state message.
4. Click a restaurant card. Confirm the detail page shows the same restaurant's full info and a working "Back to restaurants" link.
5. Run `npm run build` and confirm the output reports "Prerendered" routes including one per restaurant slug under `dist/lunch-voting/browser/restaurants/<slug>/index.html`, each containing the restaurant's name server-rendered in the HTML (view-source or `Select-String` to check).

## Manual accessibility test

1. On any page, press `Tab` once from the top of the page. Confirm a "Skip to main content" link appears and, when activated, moves focus straight into the page content.
2. Tab through the header nav, the name picker, and a poll/restaurant form using only the keyboard. Confirm every interactive element shows a visible focus outline and is reachable in a logical order.
3. On the "Create a poll" page, submit the form with invalid values (e.g. a blank title). Confirm the error text appears, and using a screen reader (or the browser's accessibility inspector), confirm the invalid field exposes `aria-invalid="true"` and `aria-describedby` pointing at its error message.
4. On a poll page, confirm the countdown and the live results region are marked `aria-live="polite"` (inspect the DOM or listen with a screen reader while results update).
5. On a poll page, scroll down to the results chart. Confirm it loads (the lazily-deferred `app-results-chart`) as it enters the viewport, without a layout jump, and that with JavaScript disabled or on first paint the server-rendered chart content is still present (view-source).

## Lazy results chart

The results chart (`ResultsChartComponent`) is loaded via `@defer (on viewport; hydrate on viewport)`, so it is excluded from the poll page's initial JS bundle and only hydrates once scrolled into view. Verify with `npm run build`: the build output lists a separate `results-chart` lazy chunk, and the `poll-detail` chunk is smaller than it would be with the chart inlined. The `hydrate on viewport` trigger keeps the server-rendered chart HTML in the initial page load (confirmed by viewing page source on a poll with votes), rather than only rendering a placeholder.

## Manual countdown-timer Web Component test

`<countdown-timer>` (`src/app/web-components/countdown-timer.ts`) is a native custom element built with Angular Elements, registered client-side in `main.ts`, not a regular Angular component.

1. Open an open poll's page and view-source (or `Invoke-WebRequest ... | Select -Expand Content`) on the server-rendered HTML. Confirm it shows the plain `<p class="countdown" aria-live="polite">…</p>` fallback text, not a `<countdown-timer>` tag - the server never registers custom elements, so it renders the no-JS-safe fallback instead.
2. With JavaScript enabled, reload the same page. In DevTools, confirm the fallback `<p>` is gone and a `<countdown-timer deadline="…">` element with its own `#shadow-root` is present instead.
3. Confirm the countdown text inside the shadow root is styled in the app's purple accent color, proving the `--color-primary` CSS custom property crosses the Shadow DOM boundary without any extra wiring.
4. Create a poll with a deadline 1–2 minutes out and leave its page open. Confirm the countdown keeps counting down without visible stutter, then switches to "Voting closed" within a couple of seconds of the deadline, and the page refreshes with the closed state shortly after (see the manual application test, step 9) - proof the element's `expired` event is wired to `onCountdownExpired()`.

## Manual deployment test

If testing a Vercel deployment (your own or someone else's), replace `http://localhost:4200` with your deployment's URL in the tests above, and additionally confirm:

1. The homepage (`/`) and a poll page (`/polls/:id`) load with server-rendered content - view-source should show real data, not an empty shell. Checking response headers (e.g. `(Invoke-WebRequest -Uri <url> -UseBasicParsing).Headers`) should show `x-powered-by: Express` and not `X-Vercel-Cache: HIT` (which would mean a cached static file was served instead of the real SSR page).
2. `/restaurants` and a restaurant detail page load instantly (served as prerendered static HTML).
3. Creating a poll and voting works end-to-end against the deployed API routes (`/api/polls`, etc.) - not just locally.

If the homepage returns `400 Bad Request` or a deployment's function fails at runtime with a "Cannot find module" error for `server.mjs`, this is a project configuration issue, not something to fix yourself - report it to the project owner along with the exact error from the Vercel deployment's **Logs** tab.

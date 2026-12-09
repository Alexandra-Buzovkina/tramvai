# Realtime Sync E2E (Playwright)

Basic Playwright smoke test for @tramvai/module-realtime-sync message flow.

## What it does
- Starts a local WebSocket relay server (e2e/ws-server.mjs)
- Serves a simple HTML page (e2e/test-page.html) that uses a browser WebSocket client
- Opens two browser contexts
- Changes a value in context A and asserts it appears in context B

## Files
- playwright.config.ts - Playwright config + local web servers
- e2e/sync.spec.ts - two-context sync test
- e2e/test-page.html - minimal page/client UI
- e2e/static-server.mjs - static file server for the HTML page
- e2e/ws-server.mjs - simple WS broadcast relay for the test

## Run (not executed here)
Install Playwright in your environment, then run:

`ash
npx playwright test -c packages/module-realtime-sync/playwright.config.ts
`

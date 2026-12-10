# Realtime Sync Example

Example Tramvai app demonstrating realtime state synchronization via `@tramvai/module-realtime-sync`.

## What it shows

- A shared store marked with `markSyncable(...)` and registered through `REALTIME_SYNC_STORES_TOKEN`.
- Realtime WebSocket sync between clients (auto-reconnect + offline buffering are provided by the module).
- CRDT collaborative textarea (`conflictStrategy: 'crdt'`) that merges text edits via RGA operations over WebSocket.
- Namespace isolation and configurable conflict strategies (`last-write-wins` / `crdt` / `ot`).

## Key files

- `root-app/index.ts` — app entry; registers `RealtimeSyncModule`, stores, and tokens (`REALTIME_SYNC_URL_TOKEN`, `REALTIME_SYNC_SERVER_PORT_TOKEN`).
- `root-app/pages/main.tsx` — page with the collaborative textarea demo.
- `root-app/pages/collaborativeTextarea.tsx` — collaborative textarea component (sends/merges CRDT ops).
- `shared/collaborativeTextStore.ts` — CRDT-backed collaborative text reducer (`conflictStrategy: 'crdt'`).
- `shared/syncStore.ts` — shared syncable store example (`last-write-wins`).
- `child-apps/sender` / `child-apps/receiver` — child-app store sync examples.
- `e2e/sync.spec.ts` — Playwright end-to-end test for two-browser sync.
- `playwright.config.ts` — Playwright config (`baseURL: http://localhost:3000`).

## Run the example (inside the tramvai repo)

```bash
cd examples/realtime-sync
npx tramvai start root-app
```

Open http://localhost:3000. Open the page in two browser windows/tabs and type in the textarea to see realtime CRDT sync.

Notes:
- The realtime WebSocket server listens on port `8081` by default (client connects to `ws://localhost:8081`).
- Redis is optional for this local example (in-memory relay is used when Redis is unavailable).

## Run tests

Playwright E2E tests are implemented for the collaborative textarea.

1. Install Playwright (once, from the repo root):

```bash
npm i -D @playwright/test
npx playwright install chromium
```

2. Run the E2E tests:

```bash
cd examples/realtime-sync
npx playwright test
```

The Playwright config reuses an already-running dev server when available (or starts `npm run start` automatically). The test opens two browser contexts, types `Hello E2E` in one textarea, and asserts the other receives the same text.

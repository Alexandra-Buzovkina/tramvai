# Realtime Sync Example

Simple example showing two child-apps sharing a synchronized reducer state via `@tramvai/module-realtime-sync`.

## What it shows

- `sender` child-app updates a store marked with `markSyncable(...)`
- `receiver` child-app renders the same store name and receives updates over WebSocket
- both child-apps include `RealtimeSyncModule` and register the same syncable store token

## Files

- `root-app/index.ts` - root app with child-app module/router
- `child-apps/sender/index.ts` / `component.tsx` - writes to shared store
- `child-apps/receiver/index.ts` / `component.tsx` - displays shared store
- `shared/syncStore.ts` - shared `markSyncable` reducer

## Run (inside tramvai repo)

```bash
cd examples/realtime-sync
npx tramvai start root-app
```

Open the root page and interact with the sender child-app; receiver child-app updates from synchronized store state.

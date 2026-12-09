# Realtime Sync Example

Simple example showing two child-apps sharing a synchronized reducer state via @tramvai/module-realtime-sync.

## What it shows

- sender child-app updates a store marked with markSyncable(...)
- eceiver child-app renders the same store name and receives updates over WebSocket
- both child-apps include RealtimeSyncModule and register the same syncable store token
- root page also includes a collaborative <textarea> demo using CRDT logic (RGA ops merge) over WebSocket

## Files

- oot-app/index.ts - root app with child-app module/router and realtime-sync module registration
- oot-app/pages/main.tsx - page with child apps + collaborative textarea demo
- oot-app/pages/collaborativeTextarea.tsx - collaborative textarea React component
- child-apps/sender/index.ts / component.tsx - writes to shared store
- child-apps/receiver/index.ts / component.tsx - displays shared store
- shared/syncStore.ts - shared markSyncable reducer (last-write-wins)
- shared/collaborativeTextStore.ts - CRDT-backed collaborative text reducer (conflictStrategy: 'crdt')

## Run (inside tramvai repo)

`ash
cd examples/realtime-sync
npx tramvai start root-app
`

Open the root page and interact with the sender child-app; receiver child-app updates from synchronized store state.
Open two browser windows to test collaborative textarea merging.

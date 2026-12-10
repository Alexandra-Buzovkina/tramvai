# @tramvai/module-realtime-sync

Realtime state synchronization for Tramvai apps over WebSocket.

## Features

- **WebSocket sync** — synchronizes marked stores between connected clients via a WebSocket server/client pair.
- **Auto-reconnect** — client reconnects automatically with exponential backoff after disconnects.
- **Offline buffer** — outgoing messages are queued while offline and flushed on reconnect (bounded queue).
- **Last-Write-Wins** — default conflict strategy uses `updatedAt` timestamps to resolve updates.
- **CRDT** — optional CRDT merge mode for syncable stores (`conflictStrategy: 'crdt'`, RGA text/state helpers).
- **Operational Transformation (OT)** — optional OT merge mode for syncable stores (`conflictStrategy: 'ot'`, basic text merge).
- **Router sync** — helper to synchronize router URL state across clients (`syncRouterState`).
- **Namespace isolation** — sync messages can be scoped by namespace to avoid cross-app/store collisions.
- **Redis Pub/Sub support** — optional cross-instance coordination via Redis; falls back to in-memory relay when Redis is unavailable or not configured.
- **Metrics** — built-in counters/gauges for connections and message traffic (`getRealtimeSyncMetrics`).

## Quick Start

### 1. Install

```bash
tramvai add @tramvai/module-realtime-sync
```

### 2. Register the module

```ts
import { createApp, provide } from '@tramvai/core';
import { CommonModule } from '@tramvai/module-common';
import {
  RealtimeSyncModule,
  REALTIME_SYNC_REDIS_URL_TOKEN,
  REALTIME_SYNC_SERVER_PORT_TOKEN,
  REALTIME_SYNC_STORES_TOKEN,
  REALTIME_SYNC_URL_TOKEN,
} from '@tramvai/module-realtime-sync';
import { counterReducer } from './stores/counter';

createApp({
  name: 'my-app',
  modules: [CommonModule, RealtimeSyncModule],
  providers: [
    // Server-side WebSocket port (default: 8081)
    provide({
      provide: REALTIME_SYNC_SERVER_PORT_TOKEN,
      useValue: 8081,
    }),
    // Optional: Redis URL for cross-instance Pub/Sub
    provide({
      provide: REALTIME_SYNC_REDIS_URL_TOKEN,
      useValue: 'redis://localhost:6379',
    }),
    // Browser-side WebSocket URL
    provide({
      provide: REALTIME_SYNC_URL_TOKEN,
      useValue: 'ws://localhost:8081',
    }),
    // Register stores to synchronize
    provide({
      provide: REALTIME_SYNC_STORES_TOKEN,
      multi: true,
      useValue: counterReducer,
    }),
  ],
});
```

Notes:
- The WebSocket server starts on server init (Node.js side).
- The browser client connects on `customerStart`.
- If Redis is not configured or unavailable, sync works in single-instance in-memory relay mode.

### 3. Mark a store as syncable

```ts
import { createEvent, createReducer } from '@tramvai/state';
import { markSyncable } from '@tramvai/module-realtime-sync';

export const setCounter = createEvent<number>('counter/set');

export const counterReducer = markSyncable(
  createReducer('counter', { value: 0 }).on(setCounter, (_state, value) => ({ value })),
  {
    // optional: namespace isolates sync channels
    namespace: 'my-app',
    // optional: 'last-write-wins' (default), 'crdt', or 'ot'
    conflictStrategy: 'last-write-wins',
  }
);
```

Only reducers marked as syncable and registered via `REALTIME_SYNC_STORES_TOKEN` are synchronized.

### 4. Use React hooks

```tsx
import React from 'react';
import { useCollaborativeState, useSyncStatus } from '@tramvai/module-realtime-sync';
import { counterReducer } from './stores/counter';

export const CounterPanel = () => {
  const status = useSyncStatus(); // 'connected' | 'reconnecting' | 'offline'
  const counter = useCollaborativeState(counterReducer);

  return (
    <div>
      <div>Sync status: {status}</div>
      <div>Value: {counter.value}</div>
    </div>
  );
};
```

You can also access the low-level client via `useRealtimeSync()` to send custom state manually.

## Conflict Strategies

- `last-write-wins` (default) — newest `updatedAt` wins.
- `crdt` — merges CRDT text/state envelopes (RGA helpers: `createRgaState`, `applyRgaOp`, `mergeCrdtText`, etc.).
- `ot` — merges text updates with a basic OT merge (`mergeOtText`).

## Additional API

- `syncRouterState({ router, url, namespace })` — syncs current route across clients.
- `getRealtimeSyncMetrics()` — returns in-memory sync metrics snapshot.
- `initRealtimeSyncForSSR(token, url)` / `realtimeSyncSsrAction` — SSR stub/config hook for realtime-sync bootstrap.

## Tokens

- `REALTIME_SYNC_STORES_TOKEN` (multi) — reducers to synchronize (must be marked with `markSyncable`).
- `REALTIME_SYNC_URL_TOKEN` — WebSocket client URL (browser side).
- `REALTIME_SYNC_SERVER_PORT_TOKEN` — WebSocket server port (server side, default `8081`).
- `REALTIME_SYNC_REDIS_URL_TOKEN` — Redis connection URL (optional, enables cross-instance Pub/Sub).
- `REALTIME_SYNC_CLIENT_TOKEN` — resolved realtime sync client instance (DI token).

## Performance Testing

A standalone performance script measures end-to-end sync latency and throughput. It starts a WebSocket server, connects two mock clients (A and B), sends 100 CRDT operations from A, and measures how long B takes to receive them all.

Run from `packages/module-realtime-sync`:

```bash
node src/perf-test.js
```

Recent results:

- **Average latency:** 5.696 ms
- **Throughput:** ~12k msg/s (12137.69 msg/s)
- **Bytes per op:** ~405 B (40554 bytes total on wire for 100 ops)

The measured average latency is well below the 100 ms requirement.

## Limitations

- Redis is optional; without it, sync is limited to a single server instance (in-memory relay).
- OT/CRDT support is minimal and intended as a foundation for collaborative scenarios.
- Production usage should add authentication, payload validation, and stronger observability.

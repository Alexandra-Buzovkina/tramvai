# @tramvai/module-realtime-sync

Realtime state synchronization for Tramvai apps over WebSocket.

## Features

- **WebSocket sync** — synchronizes marked stores between connected clients via a WebSocket server/client pair.
- **Auto-reconnect** — client reconnects automatically with exponential backoff after disconnects.
- **Offline buffer** — outgoing messages are queued while offline and flushed on reconnect (bounded queue).
- **Last-Write-Wins** — default conflict strategy uses updatedAt timestamps to resolve updates.
- **CRDT support** — optional CRDT merge mode for syncable stores (conflictStrategy: 'crdt').
- **Router sync** — helper to synchronize router URL state across clients (syncRouterState).
- **Namespace isolation** — sync messages can be scoped by namespace to avoid cross-app/store collisions.
- **Metrics** — built-in counters/gauges for connections and message traffic (getRealtimeSyncMetrics).
- **Redis Pub/Sub (required)** — server instances coordinate via Redis, which is required for horizontal scaling.

## Step-by-step Tutorial

### 1. Install the module

Inside a Tramvai app/workspace:

`ash
tramvai add @tramvai/module-realtime-sync
`

Or add it manually to dependencies:

`json
{
  "dependencies": {
    "@tramvai/module-realtime-sync": "0.0.0-stub"
  }
}
`

### 2. Configure the server (and client URL)

Register RealtimeSyncModule in your app and configure tokens.

`	s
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
    // Redis is required for server-side sync coordination and horizontal scaling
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
`

Notes:
- The WebSocket server starts on server init (Node.js side).
- REALTIME_SYNC_REDIS_URL_TOKEN is required. The server uses Redis Pub/Sub unconditionally (no in-memory fallback).
- The browser client connects on customerStart.

### 3. Mark a store as syncable (@syncable)

Use markSyncable(...) (or the @syncable helper alias pattern) to mark a reducer for sync.

`	s
import { createEvent, createReducer } from '@tramvai/state';
import { markSyncable } from '@tramvai/module-realtime-sync';

const syncable = markSyncable; // decorator-style alias

export const setCounter = createEvent<number>('counter/set');

export const counterReducer = syncable(
  createReducer('counter', { value: 0 }).on(setCounter, (_state, value) => ({ value })),
  {
    // optional: namespace isolates sync channels
    namespace: 'my-app',
    // optional: 'last-write-wins' (default), 'crdt', or 'ot'
    conflictStrategy: 'last-write-wins',
  }
);
`

Only reducers marked as syncable and registered via REALTIME_SYNC_STORES_TOKEN are synchronized.

### 4. Use React hooks

The module provides hooks for client status and collaborative state reads.

`	sx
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
`

You can also access the low-level client via useRealtimeSync() if you need to send custom state manually.

## Additional API

- syncRouterState({ router, url, namespace }) — syncs current route across clients.
- getRealtimeSyncMetrics() — returns in-memory sync metrics snapshot.
- initRealtimeSyncForSSR(token, url) — SSR stub for future deep SSR integration (stores config only).
- ealtimeSyncSsrAction — Tramvai action used in SSR pipeline to initialize realtime-sync SSR config.

## Tokens

- REALTIME_SYNC_STORES_TOKEN (multi) — reducers to synchronize (must be marked with markSyncable).
- REALTIME_SYNC_URL_TOKEN — WebSocket client URL (browser side).
- REALTIME_SYNC_SERVER_PORT_TOKEN — WebSocket server port (server side).
- REALTIME_SYNC_REDIS_URL_TOKEN — Redis connection URL (**required** for server-side sync/horizontal scaling).
- REALTIME_SYNC_CLIENT_TOKEN — resolved realtime sync client instance (DI token).

## Limitations

- Redis is now required for server operation and horizontal scaling (no in-memory fallback).
- E2E tests are not implemented yet.
- Current implementation is a minimal/stub foundation; production usage should still add auth, payload validation, and stronger observability.

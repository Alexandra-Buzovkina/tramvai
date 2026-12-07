# @tramvai/module-realtime-sync

Basic realtime synchronization for Tramvai stores over WebSocket.

It exports a Tramvai module (`RealtimeSyncModule`) and a `@syncable` decorator-style helper (`markSyncable(reducer)`) that marks a reducer as synchronized.

## Installation

```bash
# inside tramvai monorepo / app workspace
tramvai add realtime-sync
```

Or add dependency manually:

```json
{
  "dependencies": {
    "@tramvai/module-realtime-sync": "0.0.0-stub"
  }
}
```

Generate a starter config:

```bash
tramvai generate realtime-config
```

## How it works

- On server command line `init`, the module starts a WebSocket server (`REALTIME_SYNC_SERVER_PORT_TOKEN`, default `8081`).
- On client command line `customerStart`, the module opens a WebSocket client (`REALTIME_SYNC_URL_TOKEN`, default `ws://localhost:8081`).
- You register reducers with `REALTIME_SYNC_STORES_TOKEN` (multi) and mark them with `markSyncable(...)`.
- When a marked store changes locally, its new state is sent to the server.
- Incoming messages are dispatched back into the local store (last-write-wins by `updatedAt`).

## Usage

### 1. Mark a reducer as syncable (`@syncable`)

```ts
import { createEvent, createReducer } from '@tramvai/state';
import { markSyncable } from '@tramvai/module-realtime-sync';

// decorator-style usage (recommended in this module API)
const syncable = markSyncable;

export const setCounter = createEvent<number>('counter/set');

export const counterReducer = syncable(
  createReducer('counter', { value: 0 }).on(setCounter, (_state, value) => ({ value }))
);
```

`markSyncable` (aka `@syncable` helper) adds a hidden sync event/reducer handler used by the module to apply remote state.

### 2. Register module and syncable stores

```ts
import { createApp, provide } from '@tramvai/core';
import { CommonModule } from '@tramvai/module-common';
import {
  RealtimeSyncModule,
  REALTIME_SYNC_STORES_TOKEN,
  REALTIME_SYNC_URL_TOKEN,
} from '@tramvai/module-realtime-sync';
import { counterReducer } from './stores/counter';

createApp({
  name: 'my-app',
  modules: [CommonModule, RealtimeSyncModule],
  providers: [
    provide({
      provide: REALTIME_SYNC_STORES_TOKEN,
      multi: true,
      useValue: counterReducer,
    }),
    provide({
      provide: REALTIME_SYNC_URL_TOKEN,
      useValue: 'ws://localhost:8081',
    }),
  ],
});
```

### 3. Update store normally

```ts
import { commandLineListTokens, provide } from '@tramvai/core';
import { STORE_TOKEN } from '@tramvai/tokens-common';
import { setCounter } from './stores/counter';

provide({
  provide: commandLineListTokens.resolvePageDeps,
  multi: true,
  useFactory: ({ store }) => () => {
    store.dispatch(setCounter(1));
  },
  deps: { store: STORE_TOKEN },
});
```

The dispatch updates local state and the module broadcasts it to other connected clients subscribed to the same reducer name.

## Tokens

- `REALTIME_SYNC_STORES_TOKEN` (multi) - reducers to synchronize (must be marked with `markSyncable`).
- `REALTIME_SYNC_URL_TOKEN` - WebSocket client URL (browser side).
- `REALTIME_SYNC_SERVER_PORT_TOKEN` - WebSocket server port (server side).

## Notes / limitations

- Basic last-write-wins synchronization only (no CRDT / conflict merge).
- Sync is keyed by reducer `storeName`.
- Payload is JSON-serialized store state.
- Intended as a minimal starting point; production usage should add auth, validation, reconnect/backoff, and store-level policies.

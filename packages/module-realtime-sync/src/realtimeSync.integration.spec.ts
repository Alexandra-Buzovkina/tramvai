import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { startRealtimeSyncServer } from './serverWs';
import { startRealtimeSyncClient } from './client';
import { markSyncable, getSyncEvent } from './syncable';

const createHandler = () => {
  const fn: any = () => {};
  return fn;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitFor = async (fn: () => boolean, timeout = 1000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return;
    await wait(10);
  }
  throw new Error('timeout');
};

const createMockStore = (reducer: any, initialState: any) => {
  let state = initialState;
  const listeners = new Set<(next: any) => void>();

  return {
    getState() {
      return state;
    },
    dispatch(event: any) {
      if (event && event.type === getSyncEvent(reducer)?.type) {
        state = event.payload;
        listeners.forEach((l) => l(state));
      }
      return event?.payload;
    },
    subscribe(_reducer: any, cb: (next: any) => void) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    setLocal(next: any) {
      state = next;
      listeners.forEach((l) => l(state));
    },
  };
};

const attachSyncClient = (store: any, reducer: any, url: string) => {
  let applyingRemote = false;
  const client = startRealtimeSyncClient({
    url,
    onMessage: (message) => {
      if (message.storeName !== reducer.storeName) return;
      const event = getSyncEvent(reducer);
      applyingRemote = true;
      store.dispatch(event(message.state));
      applyingRemote = false;
    },
  });

  store.subscribe(reducer, (state: any) => {
    if (applyingRemote) return;
    client.sendState(reducer.storeName, state);
  });

  return client;
};

describe('realtime-sync integration', () => {
  let server: any;
  let url = '';

  beforeAll(async () => {
    const redisUrl =
      process.env.REALTIME_SYNC_REDIS_URL_TOKEN ||
      process.env['REAL TIME_SYNC_REDIS_URL_TOKEN'] ||
      'redis://localhost:6379';
    server = startRealtimeSyncServer({ port: 0, redisUrl });
    await wait(50);
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    url = ws://127.0.0.1:;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('syncs store change from client A to client B', async () => {
    const reducerA: any = { storeName: 'counterA', on: createHandler() };
    const reducerB: any = { storeName: 'counterA', on: createHandler() };
    markSyncable(reducerA);
    markSyncable(reducerB);

    const storeA = createMockStore(reducerA, { value: 0 });
    const storeB = createMockStore(reducerB, { value: 0 });

    const clientA = attachSyncClient(storeA, reducerA, url);
    const clientB = attachSyncClient(storeB, reducerB, url);

    await waitFor(() => clientA.socket.readyState === 1 && clientB.socket.readyState === 1);

    storeA.setLocal({ value: 1 });
    clientA.sendState(reducerA.storeName, storeA.getState());

    await waitFor(() => storeB.getState().value === 1);

    expect(storeB.getState()).toEqual({ value: 1 });

    clientA.close();
    clientB.close();
  });

  it('last-write-wins when A and B change simultaneously', async () => {
    const reducerA: any = { storeName: 'counterLWW', on: createHandler() };
    const reducerB: any = { storeName: 'counterLWW', on: createHandler() };
    markSyncable(reducerA);
    markSyncable(reducerB);

    const storeA = createMockStore(reducerA, { value: 0 });
    const storeB = createMockStore(reducerB, { value: 0 });

    const clientA = attachSyncClient(storeA, reducerA, url);
    const clientB = attachSyncClient(storeB, reducerB, url);

    await waitFor(() => clientA.socket.readyState === 1 && clientB.socket.readyState === 1);

    storeA.setLocal({ value: 'A' });
    storeB.setLocal({ value: 'B' });
    clientA.sendState(reducerA.storeName, storeA.getState());
    clientB.sendState(reducerB.storeName, storeB.getState());

    await wait(100);

    const a = storeA.getState().value;
    const b = storeB.getState().value;
    expect(['A', 'B']).toContain(a);
    expect(a).toBe(b);

    clientA.close();
    clientB.close();
  });
});

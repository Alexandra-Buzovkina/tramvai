import { useSyncExternalStore } from 'react';
import { useDi } from '@tramvai/react';
import { useStore } from '@tramvai/state';
import { REALTIME_SYNC_CLIENT_TOKEN } from './tokens';
import type { RealtimeSyncClient, RealtimeSyncStatus } from './client';
import type { SyncableStore } from './syncable';

const noopClient: RealtimeSyncClient = {
  socket: null,
  sendState() {},
  close() {},
  getStatus() {
    return 'offline';
  },
  subscribeStatus(listener) {
    listener('offline');
    return () => {};
  },
};

const getGlobalClient = (): RealtimeSyncClient => {
  return (globalThis as any).__TRAMVAI_REALTIME_SYNC_CLIENT__ ?? noopClient;
};

export const useRealtimeSync = (): RealtimeSyncClient => {
  const diClient = useDi({ token: REALTIME_SYNC_CLIENT_TOKEN as any, optional: true } as any) as
    | RealtimeSyncClient
    | null;

  return diClient ?? getGlobalClient();
};

export const useSyncStatus = (): RealtimeSyncStatus => {
  const client = useRealtimeSync();

  return useSyncExternalStore(
    (onStoreChange) => client.subscribeStatus(() => onStoreChange()),
    () => client.getStatus(),
    () => client.getStatus()
  );
};

export const useCollaborativeState = <S,>(store: SyncableStore<S>): S => {
  return useStore(store as any) as S;
};

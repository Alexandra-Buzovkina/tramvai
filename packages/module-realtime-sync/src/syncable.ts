import { createEvent } from '@tramvai/state';

export const REALTIME_SYNC_META = Symbol.for('tramvai.realtime-sync.meta');

export type SyncableStore<S = any> = {
  storeName: string;
  on: (event: any, reducer: (state: S, payload: S) => S) => any;
  [REALTIME_SYNC_META]?: {
    syncEvent: any;
  };
};

export const markSyncable = <S, T extends SyncableStore<S>>(reducer: T): T => {
  const existing = (reducer as any)[REALTIME_SYNC_META];

  if (existing?.syncEvent) {
    return reducer;
  }

  const syncEvent = createEvent<S>(`${reducer.storeName}_REALTIME_SYNC`);

  reducer.on(syncEvent, (_state: S, payload: S) => payload);
  (reducer as any)[REALTIME_SYNC_META] = { syncEvent };

  return reducer;
};

export const isSyncableStore = (reducer: any): reducer is SyncableStore => {
  return Boolean(reducer && reducer[REALTIME_SYNC_META]?.syncEvent);
};

export const getSyncEvent = (reducer: any) => {
  return reducer?.[REALTIME_SYNC_META]?.syncEvent;
};

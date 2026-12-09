import { createEvent } from '@tramvai/state';

export const REALTIME_SYNC_META = Symbol.for('tramvai.realtime-sync.meta');

export type SyncableStoreOptions = {
  namespace?: string;
};

export type SyncableStore<S = any> = {
  storeName: string;
  on: (event: any, reducer: (state: S, payload: S) => S) => any;
  [REALTIME_SYNC_META]?: {
    syncEvent: any;
    namespace?: string;
  };
};

type MarkSyncable = {
  <S, T extends SyncableStore<S>>(reducer: T, options?: SyncableStoreOptions): T;
  <S, T extends SyncableStore<S>>(options: SyncableStoreOptions): (reducer: T) => T;
};

const applyMarkSyncable = <S, T extends SyncableStore<S>>(reducer: T, options: SyncableStoreOptions = {}): T => {
  const existing = (reducer as any)[REALTIME_SYNC_META];

  if (existing?.syncEvent) {
    if (options.namespace && !existing.namespace) {
      existing.namespace = options.namespace;
    }
    return reducer;
  }

  const syncEvent = createEvent<S>(`${reducer.storeName}_REALTIME_SYNC`);

  reducer.on(syncEvent, (_state: S, payload: S) => payload);
  (reducer as any)[REALTIME_SYNC_META] = { syncEvent, namespace: options.namespace };

  return reducer;
};

export const markSyncable: MarkSyncable = ((reducerOrOptions: any, options?: SyncableStoreOptions) => {
  if (reducerOrOptions && typeof reducerOrOptions === 'object' && typeof reducerOrOptions.storeName !== 'string') {
    return (reducer: any) => applyMarkSyncable(reducer, reducerOrOptions as SyncableStoreOptions);
  }

  return applyMarkSyncable(reducerOrOptions, options);
}) as MarkSyncable;

export const syncable = markSyncable;

export const isSyncableStore = (reducer: any): reducer is SyncableStore => {
  return Boolean(reducer && reducer[REALTIME_SYNC_META]?.syncEvent);
};

export const getSyncEvent = (reducer: any) => {
  return reducer?.[REALTIME_SYNC_META]?.syncEvent;
};

export const getSyncNamespace = (reducer: any): string | undefined => {
  return reducer?.[REALTIME_SYNC_META]?.namespace;
};

export const getSyncKey = (storeName: string, namespace?: string) => {
  return namespace ? `${namespace}:${storeName}` : storeName;
};

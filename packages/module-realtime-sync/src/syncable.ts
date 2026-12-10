import { createEvent } from '@tramvai/state';

export const REALTIME_SYNC_META = Symbol.for('tramvai.realtime-sync.meta');

export type SyncableConflictStrategy = 'last-write-wins' | 'crdt' | 'ot';

export type SyncableStoreOptions = {
  namespace?: string;
  conflictStrategy?: SyncableConflictStrategy;
};

export type SyncableStore<S = any> = {
  storeName: string;
  on: (event: any, reducer: (state: S, payload: S) => S) => any;
  [REALTIME_SYNC_META]?: {
    syncEvent: any;
    namespace?: string;
    conflictStrategy?: SyncableConflictStrategy;
  };
};

type SyncableOptionsArg = SyncableStoreOptions | string;

type MarkSyncable = {
  <S, T extends SyncableStore<S>>(reducer: T, options?: SyncableOptionsArg): T;
  <S, T extends SyncableStore<S>>(options: SyncableOptionsArg): (reducer: T) => T;
};

const normalizeOptions = (options?: SyncableOptionsArg): SyncableStoreOptions => {
  if (typeof options === 'string') {
    return { namespace: options };
  }
  return options ?? {};
};

const applyMarkSyncable = <S, T extends SyncableStore<S>>(reducer: T, options: SyncableStoreOptions = {}): T => {
  const existing = (reducer as any)[REALTIME_SYNC_META];

  if (existing?.syncEvent) {
    if (options.namespace && !existing.namespace) {
      existing.namespace = options.namespace;
    }
    if (options.conflictStrategy && !existing.conflictStrategy) {
      existing.conflictStrategy = options.conflictStrategy;
    }
    return reducer;
  }

  const syncEvent = createEvent<S>(`${reducer.storeName}_REALTIME_SYNC`);

  reducer.on(syncEvent, (_state: S, payload: S) => payload);
  (reducer as any)[REALTIME_SYNC_META] = {
    syncEvent,
    namespace: options.namespace,
    conflictStrategy: options.conflictStrategy,
  };

  return reducer;
};

export const markSyncable: MarkSyncable = ((reducerOrOptions: any, options?: SyncableOptionsArg) => {
  if (
    typeof reducerOrOptions === 'string' ||
    (reducerOrOptions && typeof reducerOrOptions === 'object' && typeof reducerOrOptions.storeName !== 'string')
  ) {
    return (reducer: any) => applyMarkSyncable(reducer, normalizeOptions(reducerOrOptions as SyncableOptionsArg));
  }

  return applyMarkSyncable(reducerOrOptions, normalizeOptions(options));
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

export const getSyncConflictStrategy = (reducer: any): SyncableConflictStrategy | undefined => {
  return reducer?.[REALTIME_SYNC_META]?.conflictStrategy;
};

export const getSyncKey = (storeName: string, namespace?: string) => {
  return namespace ? `${namespace}:${storeName}` : storeName;
};

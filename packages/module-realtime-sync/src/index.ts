import { Module, provide, commandLineListTokens, optional } from '@tramvai/core';
import { STORE_TOKEN } from '@tramvai/tokens-common';
import {
  REALTIME_SYNC_CLIENT_TOKEN,
  REALTIME_SYNC_REDIS_URL_TOKEN,
  REALTIME_SYNC_SERVER_PORT_TOKEN,
  REALTIME_SYNC_STORES_TOKEN,
  REALTIME_SYNC_URL_TOKEN,
} from './tokens';
import { getSyncConflictStrategy, getSyncEvent, getSyncNamespace, isSyncableStore } from './syncable';
import { startRealtimeSyncClient } from './client';
import { mergeOtText } from './ot';
import { realtimeSyncSsrAction } from './ssrAction';
import { initRealtimeSyncForSSR } from './ssr';

declare const require: any;

export * from './tokens';
export * from './syncable';
export { startRealtimeSyncClient } from './client';
export type { RealtimeSyncClient, RealtimeSyncStatus, RealtimeSyncMessage } from './client';
export * from './hooks';
export * from './routerSync';
export * from './metrics';
export * from './crdt';
export * from './ot';
export { RedisAdapter } from './redisAdapter';
// SSR stub: placeholder export for future deep server-side rendering integration.
export { initRealtimeSyncForSSR } from './ssr';
export type { RealtimeSyncSSRConfig } from './ssr';
export { realtimeSyncSsrAction } from './ssrAction';
export type { RealtimeSyncSsrActionParams } from './ssrAction';

const REALTIME_SYNC_SERVER_TOKEN = Symbol('realtimeSyncServer');

@Module({
  providers: [
    provide({
      provide: commandLineListTokens.init,
      multi: true,
      useFactory: ({ port, redisUrl }: { port?: number | null; redisUrl?: string | null }) => {
        return function startRealtimeSyncServerProvider() {
          if (typeof window !== 'undefined') {
            return;
          }

          const { startRealtimeSyncServer } = require('./serverWs');
          const server = startRealtimeSyncServer({ port: port ?? 8081, redisUrl: redisUrl ?? undefined });
          (globalThis as any)[REALTIME_SYNC_SERVER_TOKEN as any] = server;
        };
      },
      deps: {
        port: optional(REALTIME_SYNC_SERVER_PORT_TOKEN),
        redisUrl: optional(REALTIME_SYNC_REDIS_URL_TOKEN),
      },
    }),
    provide({
      provide: commandLineListTokens.resolveUserDeps,
      multi: true,
      useFactory: ({ url }: { url?: string | null }) => {
        return function realtimeSyncSsrInitAction() {
          if (typeof window !== 'undefined') {
            return;
          }
          // SSR pipeline hook: execute Tramvai action that initializes realtime-sync SSR config.
          // The action itself uses initRealtimeSyncForSSR to expose config for client bootstrap.
          return realtimeSyncSsrAction({
            token: 'realtime-sync-ssr',
            url: url ?? 'ws://localhost:8081',
          });
        };
      },
      deps: {
        url: optional(REALTIME_SYNC_URL_TOKEN),
      },
    }),
    provide({
      provide: commandLineListTokens.customerStart,
      multi: true,
      useFactory: ({ store, syncStores, url }: any) => {
        return function initRealtimeSyncClient() {
          if (typeof window === 'undefined' || !store) {
            return;
          }

          const stores = (syncStores || []).filter(isSyncableStore);

          if (!stores.length) {
            return;
          }

          let applyingRemote = false;
          const otLocalState = new Map<string, unknown>();
          const client = startRealtimeSyncClient({
            url,
            onMessage: (message) => {
              const target = stores.find((s: any) => {
                if (s.storeName !== message.storeName) {
                  return false;
                }
                const localNamespace = getSyncNamespace(s);
                return !localNamespace || localNamespace === message.namespace;
              });
              const event = target && getSyncEvent(target);

              if (event) {
                const strategy = message.conflictStrategy ?? getSyncConflictStrategy(target);
                const key = `${message.namespace ?? ''}:${message.storeName}`;
                const nextState =
                  strategy === 'ot'
                    ? mergeOtText(otLocalState.get(key), message.state)
                    : message.state;
                if (strategy === 'ot') {
                  otLocalState.set(key, nextState);
                }
                applyingRemote = true;
                store.dispatch(event(nextState));
                applyingRemote = false;
              }
            },
          });

          (globalThis as any).__TRAMVAI_REALTIME_SYNC_CLIENT__ = client;

          stores.forEach((reducer: any) => {
            let lastSentAt = 0;
            store.subscribe(reducer as any, (state: unknown) => {
              if (applyingRemote) {
                return;
              }
              lastSentAt = Date.now();
              const strategy = getSyncConflictStrategy(reducer);
              if (strategy === 'ot') {
                const key = `${getSyncNamespace(reducer) ?? ''}:${reducer.storeName}`;
                otLocalState.set(key, state);
              }
              client.sendState(
                reducer.storeName,
                state,
                lastSentAt,
                getSyncNamespace(reducer),
                strategy
              );
            });
          });
        };
      },
      deps: {
        store: optional(STORE_TOKEN as any),
        syncStores: optional(REALTIME_SYNC_STORES_TOKEN),
        url: optional(REALTIME_SYNC_URL_TOKEN),
      },
    }),
    provide({
      provide: REALTIME_SYNC_CLIENT_TOKEN,
      useFactory: () => (globalThis as any).__TRAMVAI_REALTIME_SYNC_CLIENT__ ?? null,
    }),
  ],
})
export class RealtimeSyncModule {}

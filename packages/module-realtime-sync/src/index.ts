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

declare const require: any;

export * from './tokens';
export * from './syncable';
export { startRealtimeSyncClient } from './client';
export type { RealtimeSyncClient, RealtimeSyncStatus, RealtimeSyncMessage } from './client';
export * from './hooks';
export * from './routerSync';
export * from './metrics';
export * from './crdt';
export { RedisAdapter } from './redisAdapter';
// SSR stub: placeholder export for future deep server-side rendering integration.
export { initRealtimeSyncForSSR } from './ssr';
export type { RealtimeSyncSSRConfig } from './ssr';

const REALTIME_SYNC_SERVER_TOKEN = Symbol('realtimeSyncServer');

@Module({
  providers: [
    provide({
      provide: commandLineListTokens.init,
      multi: true,
      useFactory: ({ port, redisUrl }: { port?: number; redisUrl?: string }) => {
        return function startRealtimeSyncServerProvider() {
          if (typeof window !== 'undefined') {
            return;
          }

          const { startRealtimeSyncServer } = require('./serverWs');
          const server = startRealtimeSyncServer({ port: port ?? 8081, redisUrl });
          (globalThis as any)[REALTIME_SYNC_SERVER_TOKEN as any] = server;
        };
      },
      deps: {
        port: optional(REALTIME_SYNC_SERVER_PORT_TOKEN),
        redisUrl: optional(REALTIME_SYNC_REDIS_URL_TOKEN),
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
                applyingRemote = true;
                store.dispatch(event(message.state));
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
              client.sendState(
                reducer.storeName,
                state,
                lastSentAt,
                getSyncNamespace(reducer),
                getSyncConflictStrategy(reducer)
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

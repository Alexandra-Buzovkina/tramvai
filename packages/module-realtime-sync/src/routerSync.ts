import type { Router } from '@tinkoff/router';
import { startRealtimeSyncClient } from './client';
import type { RealtimeSyncClient } from './client';

export type SyncRouterStateOptions = {
  url?: string;
  router: Router<any>;
  namespace?: string;
  client?: RealtimeSyncClient;
};

export const ROUTER_SYNC_STORE_NAME = '__router_state__';

export const syncRouterState = ({
  url,
  router,
  namespace,
  client,
}: SyncRouterStateOptions) => {
  const syncKey = namespace ? `${namespace}:${ROUTER_SYNC_STORE_NAME}` : ROUTER_SYNC_STORE_NAME;
  let applyingRemote = false;

  const syncClient =
    client ||
    startRealtimeSyncClient({
      url,
      onMessage: (message) => {
        if (message.storeName !== syncKey || typeof message.state !== 'string') {
          return;
        }

        const current = router.getCurrentUrl()?.path;
        if (current === message.state) {
          return;
        }

        applyingRemote = true;
        Promise.resolve(router.navigate({ url: message.state, replace: true } as any)).finally(() => {
          applyingRemote = false;
        });
      },
    });

  const sync = router.syncHooks.change.tap('realtime-sync-router', () => {
    if (applyingRemote) {
      return;
    }

    const currentUrl = router.getCurrentUrl()?.path;
    if (typeof currentUrl === 'string') {
      syncClient.sendState(syncKey, currentUrl);
    }
  });

  return {
    client: syncClient,
    unsubscribe() {
      if (sync && typeof (sync as any)() === 'function') {
        (sync as any)();
      } else if (typeof (sync as any)?.unsubscribe === 'function') {
        (sync as any).unsubscribe();
      }
      if (!client) {
        syncClient.close();
      }
    },
  };
};

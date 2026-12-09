import { startRealtimeSyncClient } from './client';
import type { RealtimeSyncClient } from './client';

type RouterLike = {
  getCurrentUrl?: () => { path?: string; href?: string } | null | undefined;
  navigate: (options: any) => unknown;
  syncHooks?: {
    change?: {
      tap: (name: string, fn: () => void) => any;
      untap?: (name: string, fn: () => void) => void;
    };
  };
};

export type SyncRouterStateOptions = {
  url?: string;
  router: RouterLike;
  namespace?: string;
  client?: RealtimeSyncClient;
};

export const ROUTER_SYNC_STORE_NAME = '__router_state__';

const getRouteUrl = (router: RouterLike) => {
  const current = router.getCurrentUrl?.();
  return current?.path ?? current?.href;
};

export const syncRouterState = ({
  url,
  router,
  namespace,
  client,
}: SyncRouterStateOptions) => {
  let applyingRemote = false;

  const syncClient =
    client ||
    startRealtimeSyncClient({
      url,
      onMessage: (message) => {
        if (message.storeName !== ROUTER_SYNC_STORE_NAME || typeof message.state !== 'string') {
          return;
        }
        if (namespace && message.namespace !== namespace) {
          return;
        }

        if (getRouteUrl(router) === message.state) {
          return;
        }

        applyingRemote = true;
        Promise.resolve(router.navigate({ url: message.state, replace: true })).finally(() => {
          applyingRemote = false;
        });
      },
    });

  const onRouteChange = () => {
    if (applyingRemote) {
      return;
    }

    const currentUrl = getRouteUrl(router);
    if (typeof currentUrl === 'string') {
      syncClient.sendState(ROUTER_SYNC_STORE_NAME, currentUrl, Date.now(), namespace);
    }
  };

  router.syncHooks?.change?.tap('realtime-sync-router', onRouteChange);

  return {
    client: syncClient,
    unsubscribe() {
      router.syncHooks?.change?.untap?.('realtime-sync-router', onRouteChange);
      if (!client) {
        syncClient.close();
      }
    },
  };
};

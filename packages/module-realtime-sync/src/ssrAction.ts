import { declareAction } from '@tramvai/core';
import { initRealtimeSyncForSSR } from './ssr';

export type RealtimeSyncSsrActionParams = {
  token: string;
  url?: string;
};

const DEFAULT_REALTIME_SYNC_URL = 'ws://localhost:8081';

export const realtimeSyncSsrAction = declareAction({
  name: 'realtime-sync-ssr-init',
  async fn({ token, url = DEFAULT_REALTIME_SYNC_URL }: RealtimeSyncSsrActionParams) {
    if (typeof window !== 'undefined') {
      return null;
    }

    // Pass config to client bootstrap during SSR.
    return initRealtimeSyncForSSR(token, url);
  },
});

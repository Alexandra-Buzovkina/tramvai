import { initRealtimeSyncForSSR } from './ssr';

export type RealtimeSyncSsrActionParams = {
  token: string;
  url?: string;
};

const DEFAULT_REALTIME_SYNC_URL = 'ws://localhost:8081';

function realtimeSyncSsrActionImpl({ token, url = DEFAULT_REALTIME_SYNC_URL }: RealtimeSyncSsrActionParams) {
  if (typeof window !== 'undefined') {
    return null;
  }

  // Pass config to client bootstrap during SSR.
  return initRealtimeSyncForSSR(token, url);
}

export const realtimeSyncSsrAction = Object.assign(realtimeSyncSsrActionImpl, {
  run: realtimeSyncSsrActionImpl,
});

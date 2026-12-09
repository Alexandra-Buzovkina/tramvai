export type RealtimeSyncSSRConfig = {
  token: string;
  url: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __TRAMVAI_REALTIME_SYNC_SSR_CONFIG__: RealtimeSyncSSRConfig | undefined;
}

/**
 * SSR stub for realtime sync initialization.
 * Stores basic client config during server-side rendering for future deep SSR integration.
 */
export const initRealtimeSyncForSSR = (token: string, url: string): RealtimeSyncSSRConfig => {
  const config: RealtimeSyncSSRConfig = { token, url };
  (globalThis as any).__TRAMVAI_REALTIME_SYNC_SSR_CONFIG__ = config;
  return config;
};

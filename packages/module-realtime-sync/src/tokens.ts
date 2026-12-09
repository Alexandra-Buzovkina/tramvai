import { createToken } from '@tinkoff/dippy';
import type { RealtimeSyncClient } from './client';

export const REALTIME_SYNC_STORES_TOKEN = createToken<any>('realtimeSyncStores', { multi: true });
export const REALTIME_SYNC_URL_TOKEN = createToken<string>('realtimeSyncUrl');
export const REALTIME_SYNC_SERVER_PORT_TOKEN = createToken<number>('realtimeSyncServerPort');
export const REALTIME_SYNC_REDIS_URL_TOKEN = createToken<string>('realtimeSyncRedisUrl');
export const REALTIME_SYNC_CLIENT_TOKEN = createToken<RealtimeSyncClient>('realtimeSyncClient');

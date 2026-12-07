import { createChildApp } from '@tramvai/child-app-core';
import { provide } from '@tramvai/core';
import { CommonChildAppModule } from '@tramvai/module-common';
import { COMBINE_REDUCERS } from '@tramvai/tokens-common';
import { RealtimeSyncModule, REALTIME_SYNC_STORES_TOKEN } from '@tramvai/module-realtime-sync';
import { Receiver } from './component';
import { sharedMessageReducer } from '../../shared/syncStore';

// eslint-disable-next-line import/no-default-export
export default createChildApp({
  name: 'receiver',
  render: Receiver,
  modules: [CommonChildAppModule, RealtimeSyncModule],
  providers: [
    provide({
      provide: COMBINE_REDUCERS,
      multi: true,
      useValue: sharedMessageReducer,
    }),
    provide({
      provide: REALTIME_SYNC_STORES_TOKEN,
      multi: true,
      useValue: sharedMessageReducer,
    }),
  ],
});

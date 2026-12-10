import { createApp, provide } from '@tramvai/core';
import { CommonModule } from '@tramvai/module-common';
import { RenderModule } from '@tramvai/module-render';
import { ServerModule } from '@tramvai/module-server';
import { NoSpaRouterModule } from '@tramvai/module-router';
import { ChildAppModule } from '@tramvai/module-child-app';
import { COMBINE_REDUCERS } from '@tramvai/tokens-common';
import { RealtimeSyncModule, REALTIME_SYNC_STORES_TOKEN, REALTIME_SYNC_REDIS_URL_TOKEN, REALTIME_SYNC_URL_TOKEN } from '@tramvai/module-realtime-sync';
import { collaborativeTextReducer } from '../shared/collaborativeTextStore';

createApp({
  name: 'root-app',
  modules: [
    CommonModule,
    RenderModule.forRoot({ useStrictMode: true }),
    ServerModule,
    NoSpaRouterModule.forRoot([
      {
        name: 'main',
        path: '/',
        config: {
          pageComponent: '@/pages/main',
          layoutComponent: '@/pages/layout',
        },
      },
    ]),
    ChildAppModule,
    RealtimeSyncModule,
  ],
  providers: [
    provide({
      provide: COMBINE_REDUCERS,
      multi: true,
      useValue: collaborativeTextReducer,
    }),
    provide({
      provide: REALTIME_SYNC_STORES_TOKEN,
      multi: true,
      useValue: collaborativeTextReducer,
    }),
    provide({
      provide: REALTIME_SYNC_REDIS_URL_TOKEN,
      useValue: 'redis://localhost:6379',
    }),
    provide({
      provide: REALTIME_SYNC_URL_TOKEN,
      useValue: 'ws://localhost:8081',
    }),
  ],
});

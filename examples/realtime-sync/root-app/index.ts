import { createApp } from '@tramvai/core';
import { CommonModule } from '@tramvai/module-common';
import { RenderModule } from '@tramvai/module-render';
import { ServerModule } from '@tramvai/module-server';
import { SpaRouterModule } from '@tramvai/module-router';
import { ChildAppModule } from '@tramvai/module-child-app';

createApp({
  name: 'root-app',
  modules: [
    CommonModule,
    RenderModule.forRoot({ useStrictMode: true }),
    ServerModule,
    SpaRouterModule.forRoot([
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
  ],
  providers: [],
});

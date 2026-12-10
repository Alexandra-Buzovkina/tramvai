import React from 'react';
import { ChildApp } from '@tramvai/module-child-app';
import { CollaborativeTextarea } from './collaborativeTextarea';

export const MainPage = () => {
  return (
    <div>
      <h1>Realtime Sync (Child Apps)</h1>
      <p>Two child apps below share one syncable store.</p>
      
      <div style={{ display: 'flex', gap: 24 }}>
        <ChildApp name="sender" />
        <ChildApp name="receiver" />
      </div>

      <CollaborativeTextarea />
    </div>
  );
};

export default MainPage;
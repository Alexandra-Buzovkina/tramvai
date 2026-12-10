import React from 'react';
import { CollaborativeTextarea } from './collaborativeTextarea';

export const MainPage = () => {
  return (
    <div>
      <h1>Realtime Sync (CRDT Textarea)</h1>
      <p>Type in one browser/client; CRDT operations are sent over WebSocket and merged on receive.</p>

      <CollaborativeTextarea />
    </div>
  );
};

export default MainPage;

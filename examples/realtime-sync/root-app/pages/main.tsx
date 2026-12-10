import React from 'react';
import { CollaborativeTextarea } from './collaborativeTextarea';

export const MainPage = () => {
  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        boxSizing: 'border-box',
        padding: '48px 16px',
        background: 'linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%)',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <h1
          style={{
            margin: '0 0 8px',
            textAlign: 'center',
            fontSize: 28,
            fontWeight: 800,
            color: '#0f172a',
          }}
        >
          Realtime Sync (CRDT Textarea)
        </h1>
        <p style={{ margin: '0 0 28px', textAlign: 'center', fontSize: 15, color: '#475569' }}>
          Open this page in two tabs and type to see changes sync in real time.
        </p>

        <CollaborativeTextarea />
      </div>
    </div>
  );
};

export default MainPage;

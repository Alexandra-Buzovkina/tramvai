import React, { useEffect, useRef, useState } from 'react';
import {
  useRealtimeSync,
  useSyncStatus,
  useCollaborativeState,
  applyRgaOp,
  createDeleteOp,
  createInsertOp,
  createRgaState,
  rgaToString,
  toCrdtTextEnvelope,
  type RgaId,
  type RgaOp,
  type RgaState,
} from '@tramvai/module-realtime-sync';
import { collaborativeTextReducer } from '../../shared/collaborativeTextStore';

const STORE_NAME = 'collaborative-text';
const NAMESPACE = 'realtime-sync-example';

const cloneState = (state?: RgaState | null): RgaState => {
  if (!state || typeof state !== 'object' || !state.nodes || !Array.isArray(state.order)) {
    return createRgaState('', 'local');
  }
  return {
    order: [...state.order],
    nodes: Object.fromEntries(Object.entries(state.nodes).map(([k, v]) => [k, { ...v }])),
  };
};

const visibleIds = (state?: RgaState | null): RgaId[] => {
  if (!state || !state.nodes || !Array.isArray(state.order)) {
    return [];
  }
  return state.order.filter((id) => state.nodes[id] && !state.nodes[id].tombstone);
};

const diffToOps = (
  prev: RgaState,
  nextText: string,
  nextId: () => RgaId
): { next: RgaState; ops: RgaOp[] } => {
  const next = cloneState(prev);
  const currentText = rgaToString(next);
  if (currentText === nextText) {
    return { next, ops: [] };
  }

  const prevChars = Array.from(currentText);
  const nextChars = Array.from(nextText);
  let start = 0;
  while (start < prevChars.length && start < nextChars.length && prevChars[start] === nextChars[start]) {
    start++;
  }

  let prevEnd = prevChars.length - 1;
  let nextEnd = nextChars.length - 1;
  while (prevEnd >= start && nextEnd >= start && prevChars[prevEnd] === nextChars[nextEnd]) {
    prevEnd--;
    nextEnd--;
  }

  const visible = visibleIds(next);
  const ops: RgaOp[] = [];

  // Delete replaced/removed range (from right to left to keep indices stable).
  for (let i = prevEnd; i >= start; i--) {
    const id = visible[i];
    if (!id) continue;
    if (!next.nodes[id]?.tombstone) {
      ops.push(createDeleteOp(id));
      applyRgaOp(next, ops[ops.length - 1]);
    }
  }

  // Insert new chars after the node before "start".
  let prevId: RgaId | null = start - 1 >= 0 ? visible[start - 1] ?? null : null;
  for (let i = start; i <= nextEnd; i++) {
    const ch = nextChars[i];
    const id = nextId();
    const op = createInsertOp(next, prevId, ch, id);
    ops.push(op);
    applyRgaOp(next, op);
    prevId = id;
  }

  return { next, ops };
};

export const CollaborativeTextarea = () => {
  const syncClient = useRealtimeSync();
  const shared = useCollaborativeState(collaborativeTextReducer);
  const siteIdRef = useRef(`site-${Math.random().toString(36).slice(2, 9)}`);
  const seqRef = useRef(0);
  const stateRef = useRef<RgaState>(() => {
    const initial = (shared as any)?.state as RgaState | undefined;
    return initial ? cloneState(initial) : createRgaState('', 'local');
  });
  const [text, setText] = useState(() => rgaToString(stateRef.current));

  useEffect(() => {
    const ws = syncClient?.socket as WebSocket | null | undefined;
    if (!ws) return;

    const onMessage = (event: MessageEvent) => {
      try {
        const message = JSON.parse(String(event.data));
        if (message?.type !== 'crdt-ops') return;
        if (message.storeName !== STORE_NAME) return;
        if (message.namespace && message.namespace !== NAMESPACE) return;
        const ops: RgaOp[] = Array.isArray(message.ops) ? message.ops : [];
        if (!ops.length) return;

        const merged = cloneState(stateRef.current);
        let changed = false;
        for (const op of ops) {
          if (!op || (op.type !== 'insert' && op.type !== 'delete')) continue;
          applyRgaOp(merged, op as RgaOp);
          changed = true;
        }
        if (!changed) return;

        stateRef.current = merged;
        setText(rgaToString(merged));
      } catch {
        // ignore malformed message
      }
    };

    ws.addEventListener('message', onMessage as any);
    return () => ws.removeEventListener('message', onMessage as any);
  }, [syncClient?.socket]);

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = e.target.value;
    const nextId = () => `${siteIdRef.current}:${String(seqRef.current++).padStart(6, '0')}`;
    const { next, ops } = diffToOps(stateRef.current, nextText, nextId);

    stateRef.current = next;
    setText(nextText);

    if (ops.length > 0) {
      const payload = JSON.stringify({
        type: 'crdt-ops',
        storeName: STORE_NAME,
        namespace: NAMESPACE,
        updatedAt: Date.now(),
        ops,
      });
      const socket = syncClient?.socket as WebSocket | null | undefined;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(payload);
      } else {
        syncClient.sendState(STORE_NAME, toCrdtTextEnvelope(next), Date.now(), NAMESPACE, 'crdt');
      }
    }
  };

  const status = useSyncStatus();
  const isOnline = status === 'connected';

  return (
    <section
      style={{
        width: '100%',
        maxWidth: 720,
        margin: '0 auto',
        boxSizing: 'border-box',
        padding: 24,
        background: '#ffffff',
        borderRadius: 16,
        border: '1px solid #e5e7eb',
        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10), 0 2px 8px rgba(15, 23, 42, 0.06)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 8,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
          Collaborative Textarea (CRDT)
        </h2>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            color: isOnline ? '#166534' : '#991b1b',
            background: isOnline ? '#dcfce7' : '#fee2e2',
            border: `1px solid ${isOnline ? '#bbf7d0' : '#fecaca'}`,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: isOnline ? '#22c55e' : '#ef4444',
              boxShadow: isOnline
                ? '0 0 0 3px rgba(34, 197, 94, 0.25)'
                : '0 0 0 3px rgba(239, 68, 68, 0.20)',
            }}
          />
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.6, color: '#475569' }}>
        Type in one browser/client; CRDT operations are sent over WebSocket and merged on receive.
      </p>
      <textarea
        value={text}
        onChange={onChange}
        rows={12}
        spellCheck={false}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          minHeight: 260,
          resize: 'vertical',
          padding: 16,
          borderRadius: 12,
          border: '1px solid #cbd5e1',
          outline: 'none',
          background: '#f8fafc',
          color: '#0f172a',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: 16,
          lineHeight: 1.6,
          boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
        placeholder="Start typing collaboratively..."
      />
    </section>
  );
};

export default CollaborativeTextarea;

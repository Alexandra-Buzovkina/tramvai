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

  return (
    <section style={{ marginTop: 24, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
      <h2>Collaborative Textarea (CRDT)</h2>
      <p style={{ marginTop: 0 }}>
        Type in one browser/client; CRDT operations are sent over WebSocket and merged on receive.
      </p>
      <div style={{ marginBottom: 8, fontSize: 12, color: '#555' }}>Sync status: {status}</div>
      <textarea
        value={text}
        onChange={onChange}
        rows={8}
        style={{ width: '100%', fontFamily: 'monospace', fontSize: 14 }}
        placeholder="Start typing collaboratively..."
      />
    </section>
  );
};

export default CollaborativeTextarea;

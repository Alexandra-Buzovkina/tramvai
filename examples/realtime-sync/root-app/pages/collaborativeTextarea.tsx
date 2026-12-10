import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  useRealtimeSync,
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

const randomId = () => Math.random().toString(36).slice(2, 10);

const cloneState = (state: RgaState): RgaState => ({
  order: [...state.order],
  nodes: Object.fromEntries(Object.entries(state.nodes).map(([k, v]) => [k, { ...v }])),
});

const visibleIds = (state: RgaState): RgaId[] =>
  state.order.filter((id) => state.nodes[id] && !state.nodes[id].tombstone);

const diffToOps = (prev: RgaState, nextText: string, siteId: string): { next: RgaState; ops: RgaOp[] } => {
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

  // Delete replaced/removed range (from right to left to keep indices stable in our mental model)
  for (let i = prevEnd; i >= start; i--) {
    const id = visible[i];
    if (!id) continue;
    if (!next.nodes[id]?.tombstone) {
      ops.push(createDeleteOp(id));
      applyRgaOp(next, ops[ops.length - 1]);
    }
  }

  // Insert new chars after the node before "start"
  let prevId: RgaId | null = start - 1 >= 0 ? visible[start - 1] ?? null : null;
  for (let i = start; i <= nextEnd; i++) {
    const ch = nextChars[i];
    const id = `${siteId}:::`;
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
  const [localState, setLocalState] = useState<RgaState>(() => shared?.state ?? createRgaState('', 'local'));
  const [text, setText] = useState(() => shared?.text ?? rgaToString(shared?.state ?? createRgaState('', 'local')));
  const siteIdRef = useRef(`site-${Math.random().toString(36).substr(2, 9)}`);
  const applyingRemoteRef = useRef(false);

  // Sync local editor view from store updates (remote merges / initial state).
  useEffect(() => {
    if (!shared?.state) return;
    applyingRemoteRef.current = true;
    setLocalState(cloneState(shared.state));
    setText(shared.text ?? rgaToString(shared.state));
    // allow React state flush before next local input diff
    queueMicrotask(() => {
      applyingRemoteRef.current = false;
    });
  }, [shared?.text]);

  // Listen for CRDT operation messages over WebSocket and merge them.
  useEffect(() => {
    if (!syncClient?.socket) return;

    const ws = syncClient.socket as WebSocket;
    const onMessage = (event: MessageEvent) => {
      try {
        const message = JSON.parse(String(event.data));
        if (message?.type !== 'crdt-ops') return;
        if (message.storeName !== STORE_NAME) return;
        if (message.namespace && message.namespace !== NAMESPACE) return;
        const ops: RgaOp[] = Array.isArray(message.ops) ? message.ops : [];
        if (!ops.length) return;

        setLocalState((prev) => {
          const merged = cloneState(prev);
          for (const op of ops) {
            if (!op || (op.type !== 'insert' && op.type !== 'delete')) continue;
            applyRgaOp(merged, op as RgaOp);
          }
          const envelope = toCrdtTextEnvelope(merged);
          // Keep collaborative store in sync for hook-based consumers.
          // (dispatch is done via window store in this example app root; fallback no-op otherwise)
          (window as any).__TRAMVAI_EXAMPLE_LAST_CRDT__ = envelope;
          setText(envelope.text);
          return merged;
        });
      } catch {
        // ignore malformed message
      }
    };

    ws.addEventListener('message', onMessage as any);
    return () => ws.removeEventListener('message', onMessage as any);
  }, [syncClient?.socket]);

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (applyingRemoteRef.current) return;
    const nextText = e.target.value;
    const { next, ops } = diffToOps(localState, nextText, siteIdRef.current);
    setLocalState(next);
    setText(nextText);

    // Update local shared state snapshot (CRDT envelope) so hook consumers see current text.
    (window as any).__TRAMVAI_EXAMPLE_LAST_CRDT__ = toCrdtTextEnvelope(next);

    if (ops.length > 0) {
      // Send CRDT operations via WebSocket.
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
        // Fallback: use module client state-sync channel with merged CRDT envelope.
        syncClient.sendState(STORE_NAME, toCrdtTextEnvelope(next), Date.now(), NAMESPACE, 'crdt');
      }
    }
  };

  const status = useMemo(() => syncClient.getStatus(), [syncClient, text]);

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

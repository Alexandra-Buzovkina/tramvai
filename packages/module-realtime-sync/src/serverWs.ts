import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import {
  realtimeSyncConnectionClosed,
  realtimeSyncConnectionOpened,
  realtimeSyncMessageReceived,
  realtimeSyncMessageSent,
} from './metrics';
import { mergeCrdtText } from './crdt';

export type RealtimeSyncServerOptions = {
  port?: number;
};

export type RealtimeSyncConflictStrategy = 'last-write-wins' | 'crdt';

export type RealtimeSyncMessage = {
  type: 'state-sync';
  storeName: string;
  state: unknown;
  updatedAt?: number;
  namespace?: string;
  conflictStrategy?: RealtimeSyncConflictStrategy;
};

export const startRealtimeSyncServer = ({ port = 8081 }: RealtimeSyncServerOptions = {}) => {
  const wss = new WebSocketServer({ port });
  const lastUpdatedAt = new Map<string, number>();
  const crdtStates = new Map<string, unknown>();

  wss.on('connection', (socket: WebSocket) => {
    realtimeSyncConnectionOpened();

    socket.on('close', () => {
      realtimeSyncConnectionClosed();
    });

    socket.on('message', (data) => {
      const raw = data.toString();
      realtimeSyncMessageReceived(raw);
      let message: RealtimeSyncMessage | null = null;

      try {
        message = JSON.parse(raw) as RealtimeSyncMessage;
      } catch {
        return;
      }

      if (!message || message.type !== 'state-sync' || typeof message.storeName !== 'string') {
        return;
      }

      const updatedAt = typeof message.updatedAt === 'number' ? message.updatedAt : Date.now();
      const namespace = typeof message.namespace === 'string' ? message.namespace : undefined;
      const conflictStrategy = message.conflictStrategy === 'crdt' ? 'crdt' : 'last-write-wins';
      const syncKey = namespace ? `${namespace}:${message.storeName}` : message.storeName;
      const prev = lastUpdatedAt.get(syncKey);

      if (conflictStrategy === 'crdt') {
        const mergedState = mergeCrdtText(crdtStates.get(syncKey), message.state, syncKey);
        crdtStates.set(syncKey, mergedState);
        lastUpdatedAt.set(syncKey, updatedAt);
        const normalized = { ...message, updatedAt, namespace, conflictStrategy, state: mergedState };

        const payload = JSON.stringify(normalized);
        (wss as any).clients.forEach((client: WebSocket) => {
          if ((client as any).readyState === 1) {
            client.send(payload);
            realtimeSyncMessageSent(payload);
          }
        });
        return;
      }

      // basic last-write-wins guard on server side
      if (typeof prev === 'number' && updatedAt < prev) {
        return;
      }

      lastUpdatedAt.set(syncKey, updatedAt);
      const normalized = { ...message, updatedAt, namespace, conflictStrategy };

      const payload = JSON.stringify(normalized);
      (wss as any).clients.forEach((client: WebSocket) => {
        if ((client as any).readyState === 1) {
          client.send(payload);
          realtimeSyncMessageSent(payload);
        }
      });
    });
  });

  return wss;
};

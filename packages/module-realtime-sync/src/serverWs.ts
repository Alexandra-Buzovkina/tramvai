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

const MAX_MESSAGE_SIZE = 1024 * 1024;

const getByteLength = (value: string) => {
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(value);
  }
  return value.length;
};

const hasCircularReference = (value: unknown): boolean => {
  const seen = new WeakSet<object>();
  const visit = (current: unknown): boolean => {
    if (!current || typeof current !== 'object') {
      return false;
    }
    const obj = current as object;
    if (seen.has(obj)) {
      return true;
    }
    seen.add(obj);
    if (Array.isArray(current)) {
      for (const item of current) {
        if (visit(item)) return true;
      }
      return false;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (visit((current as Record<string, unknown>)[key])) return true;
    }
    return false;
  };

  return visit(value);
};

const safeStringifyMessage = (value: unknown): string | null => {
  if (hasCircularReference(value)) {
    console.error('[realtime-sync] Circular reference detected, skipping message send');
    return null;
  }

  try {
    const payload = JSON.stringify(value);
    if (getByteLength(payload) > MAX_MESSAGE_SIZE) {
      console.warn('[realtime-sync] Message exceeds 1MB limit, skipping send');
      return null;
    }
    return payload;
  } catch (error) {
    console.error('[realtime-sync] Failed to serialize message, skipping send', error);
    return null;
  }
};

export const startRealtimeSyncServer = ({ port = 8081 }: RealtimeSyncServerOptions = {}) => {
  const wss = new WebSocketServer({ port });
  const lastUpdatedAt = new Map<string, number>();
  const crdtStates = new Map<string, unknown>();

  const heartbeatInterval = setInterval(() => {
    (wss.clients as Set<WebSocket & { isAlive?: boolean }>).forEach((client) => {
      if (client.isAlive === false) {
        client.terminate();
        return;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (socket: WebSocket & { isAlive?: boolean }) => {
    realtimeSyncConnectionOpened();
    socket.isAlive = true;

    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('close', () => {
      realtimeSyncConnectionClosed();
    });

    socket.on('error', () => {
      // close handler will update counters
    });

    socket.on('message', (data) => {
      const raw = data.toString();
      realtimeSyncMessageReceived(raw);

      if (getByteLength(raw) > MAX_MESSAGE_SIZE) {
        console.warn('[realtime-sync] Incoming message exceeds 1MB limit, rejected');
        return;
      }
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

        const payload = safeStringifyMessage(normalized);
        if (!payload) {
          return;
        }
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

      const payload = safeStringifyMessage(normalized);
      if (!payload) {
        return;
      }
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

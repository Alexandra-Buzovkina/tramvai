import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import {
  realtimeSyncConnectionClosed,
  realtimeSyncConnectionOpened,
  realtimeSyncMessageReceived,
  realtimeSyncMessageSent,
} from './metrics';
import { mergeCrdtText } from './crdt';
import { mergeOtText } from './ot';

export type RealtimeSyncServerOptions = {
  port?: number;
  redisUrl?: string;
};

export type RealtimeSyncConflictStrategy = 'last-write-wins' | 'crdt' | 'ot';

export type RealtimeSyncMessage = {
  type: 'state-sync';
  storeName: string;
  state: unknown;
  updatedAt?: number;
  namespace?: string;
  conflictStrategy?: RealtimeSyncConflictStrategy;
  originId?: string;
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

export const startRealtimeSyncServer = ({ port = 8081, redisUrl }: RealtimeSyncServerOptions) => {
  const wss = new WebSocketServer({ port });
  const lastUpdatedAt = new Map<string, number>();
  const crdtStates = new Map<string, unknown>();
  const otStates = new Map<string, unknown>();
  const instanceId = `srv_${Math.random().toString(36).slice(2)}`;

  // In-memory relay: broadcasts to all connected WebSocket clients.
  // When redisUrl is provided, it also uses Redis for cross-instance sync.
  let redisAdapter: { onMessage: (h: Function) => void; publish: (...a: any[]) => any; connect: () => Promise<any>; close: () => Promise<any> } | null = null;
  if (redisUrl) {
    const { RedisAdapter } = require('./redisAdapter');
    redisAdapter = new (RedisAdapter as any)({ redisUrl });
  }

  const broadcastPayload = (payload: string) => {
    (wss as any).clients.forEach((client: WebSocket) => {
      if ((client as any).readyState === 1) {
        client.send(payload);
        realtimeSyncMessageSent(payload);
      }
    });
  };

  const processMessage = (message: RealtimeSyncMessage, options?: { publishToRedis?: boolean }) => {
    const publishToRedis = options?.publishToRedis ?? false;
    const updatedAt = typeof message.updatedAt === 'number' ? message.updatedAt : Date.now();
    const namespace = typeof message.namespace === 'string' ? message.namespace : undefined;
    const conflictStrategy =
      message.conflictStrategy === 'crdt' ? 'crdt' : message.conflictStrategy === 'ot' ? 'ot' : 'last-write-wins';
    const syncKey = namespace ? `${namespace}:${message.storeName}` : message.storeName;
    const prev = lastUpdatedAt.get(syncKey);

    let normalized: RealtimeSyncMessage;
    if (conflictStrategy === 'crdt') {
      const mergedState = mergeCrdtText(crdtStates.get(syncKey), message.state, syncKey);
      crdtStates.set(syncKey, mergedState);
      lastUpdatedAt.set(syncKey, updatedAt);
      normalized = { ...message, updatedAt, namespace, conflictStrategy, state: mergedState, originId: message.originId ?? instanceId };
    } else if (conflictStrategy === 'ot') {
      const mergedState = mergeOtText(otStates.get(syncKey), message.state);
      otStates.set(syncKey, mergedState);
      lastUpdatedAt.set(syncKey, updatedAt);
      normalized = { ...message, updatedAt, namespace, conflictStrategy, state: mergedState, originId: message.originId ?? instanceId };
    } else {
      // basic last-write-wins guard on server side
      if (typeof prev === 'number' && updatedAt < prev) {
        return;
      }
      lastUpdatedAt.set(syncKey, updatedAt);
      normalized = { ...message, updatedAt, namespace, conflictStrategy, originId: message.originId ?? instanceId };
    }

    const payload = safeStringifyMessage(normalized);
    if (!payload) {
      return;
    }
    broadcastPayload(payload);
    if (publishToRedis && redisAdapter) {
      void redisAdapter.publish(payload).catch((error) => {
        console.error('[realtime-sync] Failed to publish message to Redis', error);
      });
    }
  };

  if (redisAdapter) {
    redisAdapter.onMessage((payload) => {
      if (getByteLength(payload) > MAX_MESSAGE_SIZE) {
        console.warn('[realtime-sync] Redis message exceeds 1MB limit, rejected');
        return;
      }
      try {
        const parsed = JSON.parse(payload) as { type?: string; storeName?: string; originId?: string; [key: string]: unknown };
        if (!parsed || typeof parsed.storeName !== 'string') {
          return;
        }
        if (parsed.originId && parsed.originId === instanceId) {
          return;
        }
        if (parsed.type === 'crdt-ops') {
          broadcastPayload(payload);
          return;
        }
        if (parsed.type !== 'state-sync') {
          return;
        }
        // Apply state/update maps for cross-instance consistency, then broadcast locally only.
        processMessage(parsed as unknown as RealtimeSyncMessage, { publishToRedis: false });
      } catch {
        return;
      }
    });

    // Connect to Redis; if it fails, log a warning and continue with in-memory relay only.
    void redisAdapter.connect().catch((error) => {
      console.warn('[realtime-sync] Redis unavailable, using in-memory relay only', error);
    });
  }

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
    if (redisAdapter) {
      void redisAdapter.close();
    }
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
      let message: { type?: string; storeName?: string; [key: string]: unknown } | null = null;

      try {
        message = JSON.parse(raw);
      } catch {
        return;
      }

      if (!message || typeof message.storeName !== 'string') {
        return;
      }

      if (message.type === 'crdt-ops') {
        // Relay CRDT operations to every other connected client (exclude the sender).
        (wss.clients as Set<WebSocket>).forEach((client) => {
          if (client !== socket && client.readyState === 1) {
            client.send(raw);
            realtimeSyncMessageSent(raw);
          }
        });

        if (redisAdapter) {
          const outbound = safeStringifyMessage({ ...message, originId: instanceId });
          if (outbound) {
            void redisAdapter.publish(outbound).catch((error) => {
              console.error('[realtime-sync] Failed to publish crdt-ops to Redis', error);
            });
          }
        }

        return;
      }

      if (message.type !== 'state-sync') {
        return;
      }

      processMessage({ ...(message as RealtimeSyncMessage), originId: instanceId }, { publishToRedis: true });
    });
  });

  return wss;
};

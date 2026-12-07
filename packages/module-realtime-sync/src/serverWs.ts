import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';

export type RealtimeSyncServerOptions = {
  port?: number;
};

export type RealtimeSyncMessage = {
  type: 'state-sync';
  storeName: string;
  state: unknown;
  updatedAt?: number;
};

export const startRealtimeSyncServer = ({ port = 8081 }: RealtimeSyncServerOptions = {}) => {
  const wss = new WebSocketServer({ port });
  const lastUpdatedAt = new Map<string, number>();

  wss.on('connection', (socket: WebSocket) => {
    socket.on('message', (data) => {
      const raw = data.toString();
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
      const prev = lastUpdatedAt.get(message.storeName);

      // basic last-write-wins guard on server side
      if (typeof prev === 'number' && updatedAt < prev) {
        return;
      }

      lastUpdatedAt.set(message.storeName, updatedAt);
      const normalized = { ...message, updatedAt };

      (wss as any).clients.forEach((client: WebSocket) => {
        if ((client as any).readyState === 1) {
          client.send(JSON.stringify(normalized));
        }
      });
    });
  });

  return wss;
};

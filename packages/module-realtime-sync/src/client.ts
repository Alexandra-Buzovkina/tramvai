import {
  realtimeSyncConnectionClosed,
  realtimeSyncConnectionOpened,
  realtimeSyncMessageReceived,
  realtimeSyncMessageSent,
} from './metrics';

export type RealtimeSyncStatus = 'connected' | 'reconnecting' | 'offline';

export type RealtimeSyncConflictStrategy = 'last-write-wins' | 'crdt';

export type RealtimeSyncMessage = {
  type: 'state-sync';
  storeName: string;
  state: unknown;
  updatedAt?: number;
  namespace?: string;
  conflictStrategy?: RealtimeSyncConflictStrategy;
};

export type RealtimeSyncClientOptions = {
  url?: string;
  onMessage?: (message: RealtimeSyncMessage) => void;
};

export type RealtimeSyncClient = {
  socket: WebSocket | null;
  sendState(
    storeName: string,
    state: unknown,
    updatedAt?: number,
    namespace?: string,
    conflictStrategy?: RealtimeSyncConflictStrategy
  ): void;
  close(): void;
  getStatus(): RealtimeSyncStatus;
  subscribeStatus(listener: (status: RealtimeSyncStatus) => void): () => void;
};

export const startRealtimeSyncClient = ({
  url = 'ws://localhost:8081',
  onMessage,
}: RealtimeSyncClientOptions = {}): RealtimeSyncClient => {
  const WS = (globalThis as any).WebSocket as typeof WebSocket | undefined;
  const statusListeners = new Set<(status: RealtimeSyncStatus) => void>();
  let status: RealtimeSyncStatus = 'offline';

  const setStatus = (next: RealtimeSyncStatus) => {
    if (status === next) {
      return;
    }
    status = next;
    statusListeners.forEach((listener) => listener(status));
  };

  const subscribeStatus = (listener: (status: RealtimeSyncStatus) => void) => {
    statusListeners.add(listener);
    listener(status);
    return () => {
      statusListeners.delete(listener);
    };
  };

  if (typeof WS === 'undefined') {
    console.warn(
      '[realtime-sync] WebSocket is not supported in this environment. Realtime sync is disabled.'
    );
    return {
      socket: null,
      sendState(
        _storeName: string,
        _state: unknown,
        _updatedAt?: number,
        _namespace?: string,
        _conflictStrategy?: RealtimeSyncConflictStrategy
      ) {},
      close() {},
      getStatus: () => status,
      subscribeStatus,
    };
  }

  let socket: WebSocket | null = null;
  let manuallyClosed = false;
  let reconnectAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let connectionCounted = false;
  const queue: string[] = [];
  const maxQueueSize = 500;

  const flush = () => {
    if (!socket || socket.readyState !== WS.OPEN) {
      return;
    }

    while (queue.length > 0 && socket.readyState === WS.OPEN) {
      const payload = queue.shift();
      if (payload) {
        socket.send(payload);
        realtimeSyncMessageSent(payload);
      }
    }
  };

  const enqueue = (payload: string) => {
    if (queue.length >= maxQueueSize) {
      queue.shift();
    }
    queue.push(payload);
  };

  const scheduleReconnect = () => {
    if (manuallyClosed || reconnectTimer) {
      return;
    }

    setStatus('reconnecting');
    const delay = Math.min(1000 * 2 ** reconnectAttempt, 30000);
    reconnectAttempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const connect = () => {
    if (manuallyClosed) {
      return;
    }

    try {
      socket = new WS(url);
    } catch (error) {
      console.warn('[realtime-sync] Failed to create WebSocket connection. Will retry.', error);
      scheduleReconnect();
      return;
    }

    socket.addEventListener('open', () => {
      reconnectAttempt = 0;
      if (!connectionCounted) {
        realtimeSyncConnectionOpened();
        connectionCounted = true;
      }
      setStatus('connected');
      flush();
    });

    socket.addEventListener('message', (event) => {
      const raw = String((event as MessageEvent).data);
      realtimeSyncMessageReceived(raw);
      try {
        const message = JSON.parse(raw);

        if (message?.type === 'state-sync' && typeof message.storeName === 'string') {
          onMessage?.(message);
        }
      } catch {
        return;
      }
    });

    socket.addEventListener('close', () => {
      if (connectionCounted) {
        realtimeSyncConnectionClosed();
        connectionCounted = false;
      }
      if (manuallyClosed) {
        setStatus('offline');
        return;
      }
      scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      // close event will trigger reconnection; guard in case close is not emitted
      if (!manuallyClosed && socket && socket.readyState !== WS.OPEN) {
        try {
          socket.close();
        } catch {
          // ignore
        }
      }
    });
  };

  connect();

  return {
    get socket() {
      return socket;
    },
    sendState(
      storeName: string,
      state: unknown,
      updatedAt = Date.now(),
      namespace?: string,
      conflictStrategy?: RealtimeSyncConflictStrategy
    ) {
      const payload = JSON.stringify({
        type: 'state-sync',
        storeName,
        state,
        updatedAt,
        namespace,
        conflictStrategy,
      });

      if (socket && socket.readyState === WS.OPEN) {
        socket.send(payload);
        realtimeSyncMessageSent(payload);
        return;
      }

      enqueue(payload);
    },
    close() {
      manuallyClosed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        try {
          socket.close();
        } catch {
          // ignore
        }
        socket = null;
      }
      setStatus('offline');
    },
    getStatus() {
      return status;
    },
    subscribeStatus,
  };
};

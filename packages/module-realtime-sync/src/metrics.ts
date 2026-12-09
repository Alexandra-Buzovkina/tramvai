export type RealtimeSyncMetrics = {
  active_connections: number;
  messages_sent: number;
  messages_received: number;
  bytes_transferred: number;
};

const metrics: RealtimeSyncMetrics = {
  active_connections: 0,
  messages_sent: 0,
  messages_received: 0,
  bytes_transferred: 0,
};

const getByteLength = (value: unknown): number => {
  if (typeof value === 'string') {
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(value);
    }
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(value).length;
    }
    return value.length;
  }

  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return value.length;
  }

  if (value instanceof ArrayBuffer) {
    return value.byteLength;
  }

  if (ArrayBuffer.isView(value)) {
    return value.byteLength;
  }

  if (Array.isArray(value)) {
    return value.reduce((sum, item) => sum + getByteLength(item), 0);
  }

  return 0;
};

export const getRealtimeSyncMetrics = (): RealtimeSyncMetrics => ({ ...metrics });

export const resetRealtimeSyncMetrics = () => {
  metrics.active_connections = 0;
  metrics.messages_sent = 0;
  metrics.messages_received = 0;
  metrics.bytes_transferred = 0;
};

export const realtimeSyncConnectionOpened = () => {
  metrics.active_connections += 1;
};

export const realtimeSyncConnectionClosed = () => {
  metrics.active_connections = Math.max(0, metrics.active_connections - 1);
};

export const realtimeSyncMessageSent = (payload: unknown) => {
  metrics.messages_sent += 1;
  metrics.bytes_transferred += getByteLength(payload);
};

export const realtimeSyncMessageReceived = (payload: unknown) => {
  metrics.messages_received += 1;
  metrics.bytes_transferred += getByteLength(payload);
};

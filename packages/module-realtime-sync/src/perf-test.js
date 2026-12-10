'use strict';

const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PERF_PORT || 8099);
const OPS_COUNT = Number(process.env.PERF_OPS || 100);
const TIMEOUT_MS = 15_000;

function startServer() {
  const wss = new WebSocketServer({ port: PORT });

  wss.on('connection', (socket) => {
    socket.on('message', (data) => {
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return;
      }

      if (message && message.type === 'crdt-ops') {
        const raw = data.toString();
        wss.clients.forEach((client) => {
          if (client !== socket && client.readyState === WebSocket.OPEN) {
            client.send(raw);
          }
        });
      }
    });
  });

  return wss;
}

function connectClient(name) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
    ws.once('open', () => resolve(ws));
    ws.once('error', (error) => reject(new Error(`Client ${name} failed: ${error.message}`)));
  });
}

function makeOp(seq) {
  return {
    type: 'crdt-ops',
    storeName: 'perf-test',
    namespace: 'perf',
    updatedAt: Date.now(),
    siteId: 'client-a',
    seq,
    ops: [
      {
        type: 'insert',
        id: `client-a:${String(seq).padStart(6, '0')}`,
        prev: seq === 0 ? null : `client-a:${String(seq - 1).padStart(6, '0')}`,
        value: 'x',
      },
    ],
  };
}

function run() {
  const wss = startServer();

  return new Promise((resolve, reject) => {
    wss.once('listening', async () => {
      let clientA;
      let clientB;
      let timer;

      const cleanup = () => {
        clearTimeout(timer);
        if (clientA) clientA.close();
        if (clientB) clientB.close();
        wss.close();
      };

      try {
        clientA = await connectClient('A');
        clientB = await connectClient('B');
      } catch (error) {
        cleanup();
        reject(error);
        return;
      }

      let received = 0;
      let sentBytes = 0;
      let receivedBytes = 0;
      const sendTimestamps = new Map();
      const latencies = [];

      timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timed out: received ${received}/${OPS_COUNT} operations`));
      }, TIMEOUT_MS);

      clientB.on('message', (data) => {
        const now = performance.now();
        const raw = data.toString();
        receivedBytes += Buffer.byteLength(raw);

        let message;
        try {
          message = JSON.parse(raw);
        } catch {
          return;
        }

        if (!message || message.type !== 'crdt-ops') {
          return;
        }

        const sentAt = sendTimestamps.get(message.seq);
        if (sentAt !== undefined) {
          latencies.push(now - sentAt);
        }

        received += 1;

        if (received === OPS_COUNT) {
          const totalElapsedMs = now - startedAt;
          const totalSeconds = totalElapsedMs / 1000;
          const averageLatencyMs = latencies.reduce((sum, value) => sum + value, 0) / latencies.length;
          const messagesPerSecond = OPS_COUNT / totalSeconds;
          const totalBytes = sentBytes + receivedBytes;

          console.log('Realtime sync performance test');
          console.log('----------------------------------------');
          console.log(`Operations sent:      ${OPS_COUNT}`);
          console.log(`Operations received:  ${received}`);
          console.log(`Total elapsed:        ${totalElapsedMs.toFixed(2)} ms`);
          console.log(`Average latency:      ${averageLatencyMs.toFixed(3)} ms/op`);
          console.log(`Messages per second:  ${messagesPerSecond.toFixed(2)} msg/s`);
          console.log(`Bytes sent (A->srv):  ${sentBytes} B`);
          console.log(`Bytes received (B):   ${receivedBytes} B`);
          console.log(`Total bytes on wire:  ${totalBytes} B`);
          console.log(`Avg bytes per op:     ${(totalBytes / OPS_COUNT).toFixed(2)} B`);

          cleanup();
          resolve();
        }
      });

      const startedAt = performance.now();

      for (let seq = 0; seq < OPS_COUNT; seq += 1) {
        const payload = JSON.stringify(makeOp(seq));
        sentBytes += Buffer.byteLength(payload);
        sendTimestamps.set(seq, performance.now());
        clientA.send(payload);
      }
    });

    wss.once('error', (error) => {
      wss.close();
      reject(error);
    });
  });
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });

import { WebSocketServer } from 'ws';

const port = 8081;
const wss = new WebSocketServer({ port, host: '127.0.0.1' });

wss.on('connection', (socket) => {
  socket.on('message', (data) => {
    const raw = data.toString();
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  });
});

wss.on('listening', () => {
  console.log([e2e-ws] listening on ws://127.0.0.1:);
});

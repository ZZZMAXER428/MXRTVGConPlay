// GAMEVERSE TV local signaling server
// Run: npm install ws && node server.js
const http = require("http");
const WebSocket = require("ws");

const PORT = 8080;
const server = http.createServer((req, res) => {
  res.writeHead(200, {"Content-Type":"text/plain"});
  res.end("GAMEVERSE signaling server is running.");
});
const wss = new WebSocket.Server({ server });
const rooms = new Map();

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function relay(room, from, data) {
  const peers = rooms.get(room);
  if (!peers) return;
  for (const peer of peers) if (peer !== from) send(peer, data);
}
wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const room = String(msg.room || "gameverse").slice(0, 40);
    if (msg.type === "join") {
      ws.room = room;
      ws.role = String(msg.role || "unknown");
      if (!rooms.has(room)) rooms.set(room, new Set());
      rooms.get(room).add(ws);
      send(ws, {type:"joined", room, role:ws.role});
      relay(room, ws, {type:"peer-joined", role:ws.role});
      return;
    }
    if (!ws.room) return;
    // Only pass signaling and controller packets within the joined room.
    if (["offer","answer","ice","controller","sender-ready","stream-status"].includes(msg.type)) {
      relay(ws.room, ws, msg);
    }
  });
  ws.on("close", () => {
    if (ws.room && rooms.has(ws.room)) {
      const peers = rooms.get(ws.room);
      peers.delete(ws);
      relay(ws.room, ws, {type:"peer-left", role:ws.role || "unknown"});
      if (!peers.size) rooms.delete(ws.room);
    }
  });
});
server.listen(PORT, "0.0.0.0", () => {
  console.log(`GAMEVERSE server listening on port ${PORT}`);
  console.log("Connect TV and phone to the same Wi-Fi.");
});

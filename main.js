const WebSocket = require('ws');
const Room = require('./libraries/Room.js');
const rooms = Object.create(null);

const MIN_TIME_BETWEEN_MESSAGES_OF_ONE_CLIENT = 40;
const MAX_ROOMS = 5000;
 
function heartbeat() {
  this.isAlive = true;
}

function joinRoom (socket, room) {
  if (typeof room !== 'string' || room.length < 5 || room.length > 20) {
    socket.terminate();
    return;
  }
  if (!rooms[room]) {
    if (Object.keys(rooms).length >= MAX_ROOMS) {
      socket.terminate();
      return;
    }
    rooms[room] = new Room(room);
  }

  rooms[room].join(socket);
  socket.room = rooms[room];
}

function cleanEmptyRooms () {
  // For every room ensureActiveClients
  // if clients < 1, remove
  // TODO
  // TODO also call this every so often
}

function decodeMessage (message, isBinary) {
  if (isBinary) return null;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return Buffer.concat(message).toString('utf8');
  if (message instanceof ArrayBuffer) return Buffer.from(message).toString('utf8');
  if (Buffer.isBuffer(message)) return message.toString('utf8');
  return null;
}

function handleMessage (message, isBinary) {
  if (Date.now() - this.lastSent < MIN_TIME_BETWEEN_MESSAGES_OF_ONE_CLIENT) return;
  message = decodeMessage(message, isBinary);
  if (message === null) return;
  if (!this.room) return joinRoom(this, message);
  if (message.length > 128) return;
  this.room.broadcastFrom(this, message);
  this.lastSent = Date.now();
}
 
const wss = new WebSocket.Server({
  port: 8080,
  maxPayload: 1024
});
 
wss.on('connection', function connection(ws, req) {
  ws.isAlive = true;
  ws.ip = req.socket.remoteAddress;
  ws.on('pong', heartbeat);
  ws.on('message', handleMessage);
  ws.on('close', function close() {
    if (!ws.room) return;
    ws.room.leave(ws);
    if (ws.room.sockets.length === 0) delete rooms[ws.room.name];
  });
  ws.lastSent = 0;
});
 
const interval = setInterval(function ping() {
  wss.clients.forEach(function each(ws) {
    if (ws.isAlive === false) return ws.terminate();
 
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);
 
wss.on('close', function close() {
  clearInterval(interval);
});
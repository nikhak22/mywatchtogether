const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();
const lastReturnToastAt = new Map();
const ALLOWED_EMOJIS = ["🔥", "😂", "❤️", "😮", "👏", "💀"];

function sanitizeNick(raw) {
  const cleaned = String(raw || "").trim().slice(0, 24);
  return cleaned || "Гість";
}

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      source: { type: "none", value: "", meta: "" },
      isPlaying: false,
      currentTime: 0,
      updatedAt: Date.now(),
      users: new Map()
    });
  }
  return rooms.get(roomId);
}

function getEffectiveTime(room) {
  if (!room.isPlaying) {
    return room.currentTime;
  }
  const elapsedSec = (Date.now() - room.updatedAt) / 1000;
  return Math.max(0, room.currentTime + elapsedSec);
}

function emitRoomUsers(roomId, room) {
  const list = Array.from(room.users.values()).map((u) => ({
    id: u.id,
    nick: u.nick,
    online: true
  }));
  io.to(roomId).emit("room:users", list);
}

io.on("connection", (socket) => {
  const roomId = String(socket.handshake.query.room || "default").slice(0, 64);
  let nickname = sanitizeNick(socket.handshake.query.nick);

  socket.join(roomId);
  const room = getOrCreateRoom(roomId);
  room.users.set(socket.id, { id: socket.id, nick: nickname });

  socket.emit("room:state", {
    roomId,
    source: room.source,
    isPlaying: room.isPlaying,
    currentTime: getEffectiveTime(room),
    serverNow: Date.now()
  });

  emitRoomUsers(roomId, room);

  socket.to(roomId).emit("chat:system", {
    text: `${nickname} приєднався до кімнати`,
    ts: Date.now()
  });

  // Зміна ніку без перезавантаження сторінки
  socket.on("nick:update", ({ nick } = {}) => {
    const prev = nickname;
    const next = sanitizeNick(nick);
    if (prev === next) return;
    nickname = next;

    const u = room.users.get(socket.id);
    if (u) u.nick = next;

    emitRoomUsers(roomId, room);
    io.to(roomId).emit("chat:system", {
      text: `${prev} тепер ${next}`,
      ts: Date.now()
    });
  });

  // Тост «повернувся і натиснув Play» з антиспамом 30 сек
  socket.on("player:returned_play", () => {
    const key = `${roomId}:${socket.id}`;
    const ts = Date.now();
    const prev = lastReturnToastAt.get(key) || 0;
    if (ts - prev < 30_000) return;

    lastReturnToastAt.set(key, ts);
    io.to(roomId).emit("room:toast", {
      text: `${nickname} повернувся і натиснув Play`,
      ts
    });
  });

  // Зміна джерела відео
  socket.on("media:change", ({ source } = {}) => {
    if (!source || !source.type) return;
    room.source = {
      type: String(source.type),
      value: String(source.value || ""),
      meta: String(source.meta || "")
    };
    room.isPlaying = false;
    room.currentTime = 0;
    room.updatedAt = Date.now();

    io.to(roomId).emit("media:change", {
      source: room.source,
      isPlaying: room.isPlaying,
      currentTime: 0,
      by: nickname
    });
  });

  // Play
  socket.on("player:play", ({ currentTime } = {}) => {
    room.isPlaying = true;
    room.currentTime = typeof currentTime === "number" ? currentTime : getEffectiveTime(room);
    room.updatedAt = Date.now();

    socket.to(roomId).emit("player:play", {
      currentTime: room.currentTime,
      updatedAt: room.updatedAt,
      by: nickname
    });
  });

  // Pause
  socket.on("player:pause", ({ currentTime } = {}) => {
    room.isPlaying = false;
    room.currentTime = typeof currentTime === "number" ? currentTime : getEffectiveTime(room);
    room.updatedAt = Date.now();

    socket.to(roomId).emit("player:pause", {
      currentTime: room.currentTime,
      updatedAt: room.updatedAt,
      by: nickname
    });
  });

  // Seek
  socket.on("player:seek", ({ currentTime, isPlaying } = {}) => {
    if (typeof currentTime !== "number") return;
    room.currentTime = Math.max(0, currentTime);
    if (typeof isPlaying === "boolean") {
      room.isPlaying = isPlaying;
    }
    room.updatedAt = Date.now();

    socket.to(roomId).emit("player:seek", {
      currentTime: room.currentTime,
      isPlaying: room.isPlaying,
      updatedAt: room.updatedAt,
      by: nickname
    });
  });

  // Heartbeat
  socket.on("player:heartbeat", ({ currentTime, isPlaying } = {}) => {
    if (typeof currentTime !== "number") return;
    room.currentTime = Math.max(0, currentTime);
    if (typeof isPlaying === "boolean") {
      room.isPlaying = isPlaying;
    }
    room.updatedAt = Date.now();

    socket.to(roomId).emit("player:sync_tick", {
      currentTime: room.currentTime,
      isPlaying: room.isPlaying,
      updatedAt: room.updatedAt
    });
  });

  // Чат
  socket.on("chat:message", ({ text } = {}) => {
    const clean = String(text || "").trim().slice(0, 500);
    if (!clean) return;
    io.to(roomId).emit("chat:message", {
      author: nickname,
      text: clean,
      ts: Date.now()
    });
  });

  // Літаючі реакції
  socket.on("reaction:send", ({ emoji } = {}) => {
    if (!ALLOWED_EMOJIS.includes(emoji)) return;
    io.to(roomId).emit("reaction:show", {
      emoji,
      by: nickname,
      author: nickname,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    });
  });

  socket.on("disconnect", () => {
    room.users.delete(socket.id);
    lastReturnToastAt.delete(`${roomId}:${socket.id}`);

    if (room.users.size === 0) {
      rooms.delete(roomId);
      return;
    }

    emitRoomUsers(roomId, room);
    socket.to(roomId).emit("chat:system", {
      text: `${nickname} вийшов з кімнати`,
      ts: Date.now()
    });
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

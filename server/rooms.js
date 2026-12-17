"use strict";

/**
 * Pokoje: jeden serwer może prowadzić wiele stołów naraz. Każdy pokój ma
 * krótki kod (np. K7QX), własną grę z katalogu GAMES i własnego hosta.
 * Logika gry zostaje w module gry (np. server/game.js) i nie wie o pokojach.
 */

const { createGame: createPoker, MAX_PLAYERS } = require("./game");
const { createMinefield, MAX_PLAYERS: MINEFIELD_MAX } = require("./minefield");

// Katalog gier. Nowa gra to nowy wpis z fabryką o tym samym API co createGame.
const GAMES = {
  poker: {
    id: "poker",
    title: "Poker na shoty",
    maxPlayers: MAX_PLAYERS,
    create: (random, onChange) => createPoker(random, onChange),
  },
  minefield: {
    id: "minefield",
    title: "Pole minowe",
    maxPlayers: MINEFIELD_MAX,
    create: (random, onChange) => createMinefield(random, onChange),
  },
};

// Bez liter i cyfr, które łatwo pomylić (0/O, 1/I/L).
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;
// Pusty pokój (nikt nie siedzi i nikt nie jest połączony) znika po tym czasie.
const IDLE_MS = 30 * 60 * 1000;

function normalizeCode(raw) {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
  return code;
}

function cleanLabel(raw, max = 32) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
}

function createRooms({ random = Math.random, onRoomChange = () => {}, now = () => Date.now() } = {}) {
  const rooms = new Map();

  function newCode() {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      let code = "";
      for (let i = 0; i < CODE_LENGTH; i += 1) {
        code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
    throw new Error("Brak wolnych kodów pokoi");
  }

  function create({ game = "poker", hostId = null, hostName = "" } = {}) {
    const def = GAMES[game];
    if (!def) return { ok: false, code: "unknownGame" };
    const id = newCode();
    const room = {
      id,
      gameId: def.id,
      title: def.title,
      maxPlayers: def.maxPlayers,
      hostName: cleanLabel(hostName),
      createdAt: now(),
      lastActive: now(),
      sockets: new Map(),
      urls: [],
      game: null,
    };
    room.game = def.create(random, () => onRoomChange(room));
    if (hostId) room.game.claimHost(hostId, {});
    rooms.set(id, room);
    return { ok: true, room };
  }

  function get(raw) {
    const code = normalizeCode(raw);
    return code ? rooms.get(code) || null : null;
  }

  function hostNick(room) {
    const view = room.game.view(null);
    const players = Array.isArray(view.players) ? view.players : [];
    // Moduł gry nie wystawia id hosta, ale widok gracza mówi, czy to on.
    const host = players.find((player) => {
      const own = room.game.view(player.id);
      return own && own.you && own.you.isHost;
    });
    return (host && host.nick) || room.hostName || "";
  }

  function summary(room) {
    const status = room.game.getStatus();
    return {
      id: room.id,
      game: room.gameId,
      title: room.title,
      host: hostNick(room),
      phase: status.phase,
      playerCount: status.playerCount,
      connectedCount: status.connectedCount,
      maxPlayers: room.maxPlayers,
      createdAt: room.createdAt,
    };
  }

  function list() {
    return [...rooms.values()].sort((a, b) => a.createdAt - b.createdAt).map(summary);
  }

  function touch(room) {
    room.lastActive = now();
  }

  function remove(room) {
    if (!rooms.has(room.id)) return;
    rooms.delete(room.id);
    for (const socket of room.sockets.values()) {
      try {
        socket.emit("roomClosed", { id: room.id });
        socket.disconnect(true);
      } catch (_error) {
        /* ignore */
      }
    }
    room.sockets.clear();
    try {
      room.game.dispose();
    } catch (_error) {
      /* ignore */
    }
  }

  function sweep() {
    const cutoff = now() - IDLE_MS;
    for (const room of [...rooms.values()]) {
      const status = room.game.getStatus();
      if (room.sockets.size === 0 && status.playerCount === 0 && room.lastActive < cutoff) remove(room);
    }
  }

  function totals() {
    let playerCount = 0;
    let connectedCount = 0;
    let phase = null;
    for (const room of rooms.values()) {
      const status = room.game.getStatus();
      playerCount += status.playerCount;
      connectedCount += status.connectedCount;
      if (!phase || (phase === "lobby" && status.phase !== "lobby")) phase = status.phase;
    }
    return { roomCount: rooms.size, playerCount, connectedCount, phase };
  }

  function disposeAll() {
    for (const room of [...rooms.values()]) remove(room);
  }

  return { create, get, list, summary, touch, remove, sweep, totals, disposeAll, all: () => [...rooms.values()] };
}

module.exports = { createRooms, GAMES, normalizeCode, CODE_ALPHABET, CODE_LENGTH };

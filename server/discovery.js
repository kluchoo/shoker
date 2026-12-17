"use strict";

/**
 * Wykrywanie innych serwerów Shokera w tej samej sieci (np. kilka telefonów
 * na jednym Wi-Fi albo hotspocie). Każdy serwer co 2 s rozgłasza po UDP
 * krótki opis swoich pokoi i słucha opisów innych. Przeglądarka nie umie
 * słuchać UDP, więc listę pokoi z całej sieci składa serwer, z którym gość
 * się połączył (GET /api/rooms).
 */

const crypto = require("crypto");
const dgram = require("dgram");
const os = require("os");

const DISCOVERY_PORT = Number(process.env.SHOKER_DISCOVERY_PORT) > 0 ? Number(process.env.SHOKER_DISCOVERY_PORT) : 41234;
const MAX_ROOMS = 24;

function ipToInt(ip) {
  return ip.split(".").reduce((acc, part) => ((acc << 8) | (Number(part) & 255)) >>> 0, 0);
}

function intToIp(value) {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
}

function broadcastTargets() {
  const targets = new Set(["255.255.255.255"]);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list || []) {
      const v4 = item.family === "IPv4" || item.family === 4;
      if (!v4 || item.internal || !item.netmask) continue;
      const ip = ipToInt(item.address);
      const mask = ipToInt(item.netmask);
      targets.add(intToIp((ip & mask) | (~mask >>> 0)));
    }
  }
  return [...targets];
}

function formatUrl(address, port, path) {
  const host = address.includes(":") ? `[${address}]` : address;
  return `http://${host}${Number(port) === 80 ? "" : `:${port}`}${path}`;
}

function createDiscovery({
  getAnnouncement,
  discoveryPort = DISCOVERY_PORT,
  intervalMs = 2000,
  ttlMs = 7000,
  log = () => {},
} = {}) {
  const sid = crypto.randomUUID();
  const peers = new Map();
  let socket = null;
  let timer = null;
  let closed = false;

  function onMessage(buffer, rinfo) {
    let message;
    try {
      message = JSON.parse(buffer.toString("utf8"));
    } catch (_error) {
      return;
    }
    if (!message || message.app !== "shoker" || message.v !== 1 || message.sid === sid) return;
    const port = Number(message.port);
    if (!(port > 0 && port < 65536)) return;
    const rooms = Array.isArray(message.rooms) ? message.rooms.slice(0, MAX_ROOMS) : [];
    peers.set(message.sid, {
      sid: message.sid,
      name: typeof message.name === "string" ? message.name.slice(0, 40) : "",
      address: rinfo.address,
      port,
      rooms,
      seen: Date.now(),
    });
  }

  function send() {
    if (!socket || closed) return;
    let announcement;
    try {
      announcement = getAnnouncement();
    } catch (_error) {
      return;
    }
    if (!announcement) return;
    const payload = Buffer.from(
      JSON.stringify({
        app: "shoker",
        v: 1,
        sid,
        name: announcement.name || "",
        port: announcement.port,
        rooms: (announcement.rooms || []).slice(0, MAX_ROOMS),
      })
    );
    for (const target of broadcastTargets()) {
      socket.send(payload, discoveryPort, target, () => {});
    }
  }

  function start() {
    try {
      socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
    } catch (error) {
      log(`discovery off: ${error.message}`);
      return;
    }
    socket.on("message", onMessage);
    socket.on("error", (error) => {
      log(`discovery error: ${error.message}`);
    });
    try {
      socket.bind(discoveryPort, () => {
        try {
          socket.setBroadcast(true);
        } catch (_error) {
          /* ignore */
        }
        send();
      });
    } catch (error) {
      log(`discovery bind failed: ${error.message}`);
    }
    timer = setInterval(send, intervalMs);
    if (timer.unref) timer.unref();
  }

  function peerRooms() {
    const cutoff = Date.now() - ttlMs;
    const out = [];
    for (const peer of peers.values()) {
      if (peer.seen < cutoff) {
        peers.delete(peer.sid);
        continue;
      }
      for (const room of peer.rooms) {
        if (!room || typeof room.id !== "string") continue;
        out.push({
          id: room.id,
          game: room.game,
          title: room.title,
          host: room.host,
          phase: room.phase,
          playerCount: room.playerCount,
          maxPlayers: room.maxPlayers,
          server: peer.name,
          url: formatUrl(peer.address, peer.port, `/r/${encodeURIComponent(room.id)}`),
          remote: true,
        });
      }
    }
    return out;
  }

  function close() {
    closed = true;
    if (timer) clearInterval(timer);
    timer = null;
    if (socket) {
      try {
        socket.close();
      } catch (_error) {
        /* ignore */
      }
    }
    socket = null;
    peers.clear();
  }

  start();
  return { sid, peerRooms, close, send };
}

module.exports = { createDiscovery, DISCOVERY_PORT, broadcastTargets };

"use strict";

const http = require("http");
const os = require("os");
const path = require("path");
const express = require("express");
const { Server } = require("socket.io");
const QRCode = require("qrcode");
const { createGame, labelDrinks, REVEAL } = require("./server/game");
const { createRooms, GAMES } = require("./server/rooms");
const { createDiscovery } = require("./server/discovery");

const DEFAULT_PORT = 3000;
const ANDROID_PORT = 80;
const FALLBACK_PORT = 8080;
const DHCP_PORT = 67;
const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : DEFAULT_PORT;

function formatHttpUrl(host, port) {
  if (!host) return "";
  const numeric = Number(port);
  if (numeric === 80) return `http://${host}`;
  return `http://${host}:${numeric}`;
}

function sanitizeAndroidPort(raw) {
  const port = Number(raw);
  if (port === DHCP_PORT) return ANDROID_PORT;
  if (Number.isFinite(port) && port > 0 && port < 65536) return port;
  return ANDROID_PORT;
}

function isPrivilegedBindError(error, port) {
  const numeric = Number(port);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric >= 1024) return false;
  const code = error && error.code;
  if (code === "EACCES" || code === "EPERM") return true;
  const text = String((error && error.message) || error || "");
  return /\bEACCES\b/.test(text) || /\bEPERM\b/.test(text);
}

function normalizeAdvertisedHost(name) {
  if (typeof name !== "string") return null;
  const trimmed = name.trim().replace(/\.+$/g, "");
  if (!trimmed) return null;
  const withLocal = /\.local$/i.test(trimmed) ? trimmed : `${trimmed}.local`;
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.local$/i.test(withLocal)) return null;
  return withLocal.toLowerCase();
}

function joinHosts(advertisedHost, ips) {
  const hosts = [];
  const push = (host) => {
    if (!host || hosts.includes(host)) return;
    hosts.push(host);
  };
  push(advertisedHost);
  const list = ips && ips.length ? ips : ["localhost"];
  for (const ip of list) push(ip);
  return hosts;
}

function lanAddresses() {
  const found = [];
  const nets = os.networkInterfaces();
  for (const [name, list] of Object.entries(nets)) {
    if (/vEthernet|WSL|Bluetooth|Loopback|Pseudo/i.test(name)) continue;
    for (const net of list || []) {
      const v4 = net.family === "IPv4" || net.family === 4;
      if (!v4 || net.internal) continue;
      if (net.address.startsWith("169.254.")) continue;
      found.push(net.address);
    }
  }
  return [...new Set(found)].sort((a, b) => rank(a) - rank(b));
}

function rank(ip) {
  if (ip.startsWith("192.168.")) return 0;
  if (ip.startsWith("10.")) return 1;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
  return 3;
}

async function buildUrls(port = PORT, advertisedHost = null, suffix = "") {
  const hosts = joinHosts(normalizeAdvertisedHost(advertisedHost), lanAddresses());
  const urls = [];
  for (const ip of hosts) {
    const url = `${formatHttpUrl(ip, port).replace(/\/$/, "")}${suffix}`;
    let qr = "";
    try {
      qr = await QRCode.toDataURL(url, {
        margin: 1,
        width: 280,
        color: { dark: "#24140f", light: "#f6edd9" },
      });
    } catch (error) {
      qr = "";
    }
    urls.push({ url, qr });
  }
  return urls;
}

function validId(id) {
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
}

function resolvePublicDir(options = {}) {
  return process.env.SHOKER_PUBLIC || options.publicDir || path.join(__dirname, "public");
}

function resolveVendorDir(options = {}) {
  return (
    process.env.SHOKER_VENDOR ||
    options.vendorDir ||
    path.join(__dirname, "node_modules", "gsap", "dist")
  );
}

function resolvePort(options = {}) {
  const raw = options.port != null ? Number(options.port) : PORT;
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_PORT;
}

function isLoopback(req) {
  const raw = req.socket && req.socket.remoteAddress;
  return raw === "127.0.0.1" || raw === "::1" || raw === "::ffff:127.0.0.1";
}

let runtime = null;

function isRunning() {
  return !!(runtime && runtime.running);
}

function describeBind(server) {
  try {
    const addr = server && typeof server.address === "function" ? server.address() : null;
    if (addr && typeof addr === "object") return addr.address || null;
  } catch (_error) {
    /* ignore */
  }
  return null;
}

function getRuntimeStatus() {
  if (!runtime || !runtime.running || !runtime.rooms) {
    return {
      running: false,
      phase: null,
      playerCount: 0,
      connectedCount: 0,
      roomCount: 0,
      rooms: [],
      port: runtime ? runtime.port : resolvePort(),
      portWarning: runtime && runtime.portWarning ? runtime.portWarning : null,
      advertisedHost: null,
      bindHost: null,
    };
  }
  const totals = runtime.rooms.totals();
  return {
    running: true,
    phase: totals.phase,
    playerCount: totals.playerCount,
    connectedCount: totals.connectedCount,
    roomCount: totals.roomCount,
    rooms: runtime.rooms.list(),
    port: runtime.port,
    portWarning: runtime.portWarning || null,
    advertisedHost: runtime.advertisedHost || null,
    bindHost: describeBind(runtime.server),
  };
}

function closeWithTimeout(closeFn, ms = 2000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const timer = setTimeout(finish, ms);
    try {
      closeFn(() => {
        clearTimeout(timer);
        finish();
      });
    } catch (_error) {
      clearTimeout(timer);
      finish();
    }
  });
}

async function stopServer() {
  const current = runtime;
  if (!current) return { ok: true };
  runtime = null;
  current.running = false;
  if (current.sweepTimer) clearInterval(current.sweepTimer);
  if (current.discovery) {
    current.discovery.close();
    current.discovery = null;
  }
  if (current.rooms) {
    try {
      current.rooms.disposeAll();
    } catch (_error) {
      /* ignore */
    }
    current.rooms = null;
  }
  if (current.io) {
    try {
      current.io.disconnectSockets(true);
    } catch (_error) {
      /* ignore */
    }
    await closeWithTimeout((cb) => current.io.close(cb));
    current.io = null;
  }
  if (current.server) {
    try {
      if (typeof current.server.closeAllConnections === "function") {
        current.server.closeAllConnections();
      }
    } catch (_error) {
      /* ignore */
    }
    await closeWithTimeout((cb) => current.server.close(cb));
    current.server = null;
  }
  console.log("SHOKER_STOPPED");
  return { ok: true };
}

async function updateAdvertisedHost(name) {
  if (!runtime || !runtime.running || !runtime.rooms) return { ok: false };
  const host = normalizeAdvertisedHost(name);
  const urls = await buildUrls(runtime.port, host);
  const urlKey = urls.map((item) => item.url).join("|");
  if (urlKey === runtime.urlKey) {
    return { ok: true, advertisedHost: runtime.advertisedHost || null, unchanged: true };
  }
  runtime.advertisedHost = host;
  runtime.urlKey = urlKey;
  if (typeof runtime.refreshRoomUrls === "function") await runtime.refreshRoomUrls();
  return { ok: true, advertisedHost: host, port: runtime.port };
}

async function startServer(options = {}) {
  if (isRunning()) {
    return {
      ok: true,
      already: true,
      port: runtime.port,
      portWarning: runtime.portWarning || null,
    };
  }

  const port = resolvePort(options);
  const publicDir = resolvePublicDir(options);
  const vendorDir = resolveVendorDir(options);
  const urls = await buildUrls(port);
  const serverName = String(options.name || process.env.SHOKER_NAME || os.hostname() || "Shoker").slice(0, 40);

  function roomView(room, clientId) {
    return {
      ...room.game.view(clientId),
      room: { id: room.id, game: room.gameId, title: room.title, host: rooms.summary(room).host },
    };
  }

  function broadcast(room) {
    if (!room || !room.game) return;
    for (const [id, socket] of room.sockets) socket.emit("state", roomView(room, id));
  }

  const rooms = createRooms({ onRoomChange: (room) => broadcast(room) });

  async function applyRoomUrls(room) {
    const host = runtime ? runtime.advertisedHost : null;
    room.urls = await buildUrls(port, host, `/r/${room.id}`);
    room.game.setUrls(room.urls);
  }

  async function refreshRoomUrls() {
    for (const room of rooms.all()) {
      await applyRoomUrls(room);
      broadcast(room);
    }
  }

  const app = express();
  app.use(express.json({ limit: "8kb" }));

  app.get("/api/status", (_req, res) => {
    res.json(getRuntimeStatus());
  });

  app.get("/api/rooms", (_req, res) => {
    const local = rooms.list().map((room) => ({ ...room, url: `/r/${room.id}`, server: serverName, remote: false }));
    const remote = runtime && runtime.discovery ? runtime.discovery.peerRooms() : [];
    res.set("Cache-Control", "no-store");
    res.json({
      server: { name: serverName },
      games: Object.values(GAMES).map((game) => ({ id: game.id, title: game.title, maxPlayers: game.maxPlayers })),
      rooms: [...local, ...remote],
    });
  });

  app.post("/api/rooms", async (req, res) => {
    const body = req.body || {};
    const hostId = validId(body.hostId) ? body.hostId : null;
    const created = rooms.create({ game: body.game || "poker", hostId, hostName: body.hostName || "" });
    if (!created.ok) {
      res.status(400).json(created);
      return;
    }
    await applyRoomUrls(created.room);
    if (runtime && runtime.discovery) runtime.discovery.send();
    res.json({ ok: true, id: created.room.id, path: `/r/${created.room.id}`, room: rooms.summary(created.room) });
  });

  app.post("/api/shutdown", async (req, res) => {
    if (!isLoopback(req)) {
      res.status(403).json({ ok: false, message: "Tylko localhost" });
      return;
    }
    res.json({ ok: true });
    setImmediate(() => {
      stopServer().catch((error) => console.error(error));
    });
  });

  // Link pokoju (/r/K7QX) to ta sama strona: kod czyta klient.
  app.get(["/r/:code", "/r/:code/"], (_req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(publicDir, "index.html"));
  });

  app.use(express.static(publicDir, { maxAge: 0 }));
  app.use("/vendor", express.static(vendorDir, { maxAge: "1d" }));

  const server = http.createServer(app);
  const io = new Server(server);

  function bind(room, socket, clientId) {
    const previous = room.sockets.get(clientId);
    if (previous && previous !== socket) {
      previous.data.replaced = true;
      previous.disconnect(true);
    }
    socket.data.clientId = clientId;
    room.sockets.set(clientId, socket);
  }

  function reply(socket, result) {
    if (result && result.ok === false) {
      socket.emit("toast", {
        code: result.code || null,
        message: result.message,
        params: result.params || null,
      });
    }
  }

  io.on("connection", (socket) => {
    const auth = (socket.handshake && socket.handshake.auth) || {};
    const query = (socket.handshake && socket.handshake.query) || {};
    const room = rooms.get(auth.room || query.room);
    if (!room) {
      socket.emit("roomMissing", { id: auth.room || query.room || null });
      socket.disconnect(true);
      return;
    }
    const game = room.game;

    // Każde zdarzenie gracza idzie do gry jego pokoju.
    function on(event, handler) {
      socket.on(event, (payload = {}) => {
        const clientId = socket.data.clientId;
        if (!clientId || !rooms.get(room.id)) return;
        rooms.touch(room);
        reply(socket, handler(clientId, payload || {}));
      });
    }

    socket.on("hello", ({ clientId } = {}) => {
      if (!validId(clientId)) return;
      bind(room, socket, clientId);
      rooms.touch(room);
      game.setConnected(clientId, true);
    });

    on("host", (clientId, payload) => game.claimHost(clientId, payload));
    on("join", (clientId, { nick }) => game.join(clientId, nick));
    on("settings", (clientId, payload) => game.updateSettings(clientId, payload));
    on("reorder", (clientId, { playerId, direction }) => game.reorder(clientId, playerId, Number(direction)));
    on("kick", (clientId, { playerId }) => game.kick(clientId, playerId));
    on("start", (clientId) => game.start(clientId));
    on("act", (clientId, { type }) => game.act(clientId, type));
    on("reveal", (clientId) => game.reveal(clientId));
    on("winner", (clientId, { playerId }) => game.castVote(clientId, playerId));
    on("ready", (clientId, payload) => game.setReady(clientId, payload.ready !== false));
    on("next", (clientId) => game.nextHand(clientId));
    on("skip", (clientId) => game.skip(clientId));
    // Pole minowe: wszystkie ruchy gracza idą jednym zdarzeniem { type, card, amount, playerId }.
    if (room.gameId === "minefield") on("mf", (clientId, payload) => game.act(clientId, payload));

    socket.on("disconnect", () => {
      if (socket.data.replaced) return;
      const clientId = socket.data.clientId;
      if (!clientId) return;
      if (room.sockets.get(clientId) === socket) {
        room.sockets.delete(clientId);
        rooms.touch(room);
        if (rooms.get(room.id)) game.setConnected(clientId, false);
      }
    });
  });

  const discovery =
    options.discovery === false
      ? null
      : createDiscovery({
          getAnnouncement: () =>
            runtime && runtime.running ? { name: serverName, port, rooms: rooms.list() } : null,
          log: (line) => console.error(line),
        });

  const sweepTimer = setInterval(() => rooms.sweep(), 60 * 1000);
  if (sweepTimer.unref) sweepTimer.unref();

  runtime = {
    running: false,
    port,
    portWarning: typeof options.portWarning === "string" && options.portWarning ? options.portWarning : null,
    advertisedHost: null,
    urlKey: urls.map((item) => item.url).join("|"),
    server,
    io,
    rooms,
    discovery,
    sweepTimer,
    refreshRoomUrls,
    name: serverName,
  };

  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off("listening", onListening);
      try {
        io.close();
      } catch (_error) {
        /* ignore */
      }
      try {
        if (typeof server.closeAllConnections === "function") server.closeAllConnections();
        server.close();
      } catch (_error) {
        /* ignore */
      }
      clearInterval(sweepTimer);
      if (discovery) discovery.close();
      rooms.disposeAll();
      runtime = null;
      reject(error);
    };
    const onListening = () => {
      server.off("error", onError);
      runtime.running = true;
      console.log(`Shoker działa na porcie ${port}`);
      if (runtime.portWarning) console.error("SHOKER_PORT_WARNING", runtime.portWarning);
      console.log("SHOKER_READY");
      urls.forEach((item) => console.log(item.url));
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, "0.0.0.0");
  });

  return { ok: true, port };
}

module.exports = {
  createGame,
  labelDrinks,
  PORT,
  DEFAULT_PORT,
  ANDROID_PORT,
  FALLBACK_PORT,
  DHCP_PORT,
  REVEAL,
  formatHttpUrl,
  sanitizeAndroidPort,
  isPrivilegedBindError,
  normalizeAdvertisedHost,
  joinHosts,
  resolvePort,
  startServer,
  stopServer,
  updateAdvertisedHost,
  isRunning,
  getRuntimeStatus,
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

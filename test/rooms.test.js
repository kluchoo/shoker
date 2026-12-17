"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createRooms, normalizeCode, CODE_LENGTH } = require("../server/rooms");

const HOST = "11111111-2222-4333-8444-555555555555";
const GUEST = "66666666-7777-4888-9999-000000000000";

test("pokój dostaje 4-znakowy kod i gospodarza", () => {
  const rooms = createRooms();
  const { ok, room } = rooms.create({ game: "poker", hostId: HOST, hostName: "Pixel" });
  assert.equal(ok, true);
  assert.equal(room.id.length, CODE_LENGTH);
  assert.equal(rooms.get(room.id.toLowerCase()), room);
  assert.equal(room.game.view(HOST).you.isHost, true);
  assert.equal(rooms.list()[0].host, "Pixel");
  rooms.disposeAll();
});

test("lista pokazuje nick hosta, gdy usiądzie, i liczbę graczy", () => {
  const rooms = createRooms();
  const { room } = rooms.create({ game: "poker", hostId: HOST });
  room.game.join(HOST, "Kidi");
  room.game.join(GUEST, "Ola");
  const [summary] = rooms.list();
  assert.equal(summary.host, "Kidi");
  assert.equal(summary.playerCount, 2);
  assert.equal(summary.game, "poker");
  rooms.disposeAll();
});

test("nieznana gra i błędny kod są odrzucane", () => {
  const rooms = createRooms();
  assert.equal(rooms.create({ game: "nope" }).ok, false);
  assert.equal(rooms.get("ZZ"), null);
  assert.equal(normalizeCode("k7qx"), "K7QX");
  assert.equal(normalizeCode("K0QX"), null);
});

test("pokoje są niezależne, a usunięcie zamyka grę", () => {
  const rooms = createRooms();
  const a = rooms.create({ game: "poker" }).room;
  const b = rooms.create({ game: "poker" }).room;
  assert.notEqual(a.id, b.id);
  a.game.join(GUEST, "Ola");
  assert.equal(b.game.getStatus().playerCount, 0);
  rooms.remove(a);
  assert.equal(rooms.get(a.id), null);
  assert.equal(rooms.list().length, 1);
  rooms.disposeAll();
});

test("pusty pokój znika po bezczynności", () => {
  let clock = 0;
  const rooms = createRooms({ now: () => clock });
  const { room } = rooms.create({ game: "poker" });
  clock = 31 * 60 * 1000;
  rooms.sweep();
  assert.equal(rooms.get(room.id), null);
});

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { createGame } = require("../server/game");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setup(cardMode, extra = {}) {
  const game = createGame(Math.random, () => {}, { showdownMs: 5, ...extra });
  ["a", "b", "c"].forEach((id) => assert.ok(game.join(id, `gracz-${id}`).ok));
  const s = game.view("a").settings;
  assert.ok(game.updateSettings("a", { ...s, cardMode }).ok);
  return game;
}

// Gracz na turze wchodzi, aż ulica się skończy; host odsłania karty.
function playStreet(game) {
  let guard = 0;
  while (game.view("a").phase === "betting" && guard < 10) {
    const turn = game.view("a").decision.playerId;
    assert.ok(game.act(turn, "enter").ok);
    guard += 1;
  }
  if (game.view("a").phase === "reveal") assert.ok(game.reveal("a").ok);
}

test("tryb fizyczny: bez kart w stanie", () => {
  const game = setup("physical");
  game.start("a");
  const view = game.view("a");
  assert.deepStrictEqual(view.myCards, []);
  assert.deepStrictEqual(view.board, []);
  assert.strictEqual(view.showdownHands, null);
  game.dispose();
});

test("tryb kart zmienia się tylko w lobby, brak pola nic nie zmienia", () => {
  const game = setup("virtual");
  const s = game.view("a").settings;
  assert.strictEqual(s.cardMode, "virtual");
  assert.strictEqual(game.updateSettings("a", { ...s, cardMode: "wat" }).code, "cardModeInvalid");
  const { cardMode, ...noMode } = s;
  assert.ok(game.updateSettings("a", noMode).ok);
  assert.strictEqual(game.view("a").settings.cardMode, "virtual");
  game.start("a");
  game.act(game.view("a").decision.playerId, "fold");
  game.dispose();
});

test("tryb wirtualny: prywatne karty, board tylko odsłonięty", () => {
  const game = setup("virtual");
  game.start("a");
  const views = ["a", "b", "c"].map((id) => game.view(id));
  views.forEach((view) => assert.strictEqual(view.myCards.length, 2));
  const all = views.flatMap((view) => view.myCards);
  assert.strictEqual(new Set(all).size, 6);
  assert.deepStrictEqual(views[0].board, []);
  // Widok gracza nie zawiera cudzych kart ani nieodsłoniętego boardu.
  const json = JSON.stringify(views[0]);
  views[1].myCards.forEach((card) => assert.ok(!json.includes(`"${card}"`)));
  playStreet(game);
  assert.strictEqual(game.view("a").board.length, 3);
  playStreet(game);
  assert.strictEqual(game.view("a").board.length, 4);
  game.dispose();
});

test("tryb wirtualny: serwer sam rozstrzyga showdown", async () => {
  const game = setup("virtual");
  game.start("a");
  for (let i = 0; i < 4; i += 1) playStreet(game);
  let view = game.view("b");
  assert.strictEqual(view.phase, "showdown");
  assert.strictEqual(view.vote, null);
  assert.strictEqual(view.board.length, 5);
  assert.strictEqual(view.showdownHands.length, 3);
  assert.ok(view.showdownHands.some((row) => row.winner));
  assert.strictEqual(game.castVote("b", "a").ok, false);
  await wait(30);
  let guard = 0;
  while (game.view("a").phase === "roulette" && guard < 10) {
    game.finishRouletteNow();
    guard += 1;
  }
  view = game.view("a");
  assert.strictEqual(view.phase, "handEnd");
  const winners = view.showdownHands.filter((row) => row.winner).map((row) => row.playerId);
  assert.deepStrictEqual(view.winnerIds, winners);
  assert.deepStrictEqual(view.summary.winnerIds, winners);
  game.dispose();
});

test("ruletka pasującego kręci się od razu po pasie", () => {
  const game = setup("physical");
  game.start("a");
  playStreet(game); // wszyscy weszli przed flopem → flop
  const turn = game.view("a").decision.playerId;
  assert.ok(game.act(turn, "fold").ok);
  let view = game.view("a");
  assert.strictEqual(view.phase, "roulette");
  assert.strictEqual(view.roulette.playerId, turn);
  assert.strictEqual(view.roulette.trigger, "fold");
  assert.strictEqual(view.roulette.loaded, 1);
  game.finishRouletteNow();
  view = game.view("a");
  assert.strictEqual(view.phase, "betting");
  assert.notStrictEqual(view.decision.playerId, turn);
  assert.strictEqual(view.players.find((p) => p.id === turn).stake, 0);
  game.dispose();
});

test("pas przed flopem: bez ruletki, tylko komunikat", () => {
  const game = setup("physical");
  game.start("a");
  const first = game.view("a").decision.playerId;
  game.act(first, "enter");
  const second = game.view("a").decision.playerId;
  game.act(second, "fold");
  const view = game.view("a");
  assert.strictEqual(view.phase, "betting");
  assert.strictEqual(view.notice.key, "notice.foldSafe");
  assert.strictEqual(view.notice.params.nick, `gracz-${second}`);
  game.act(view.decision.playerId, "enter");
  assert.strictEqual(game.view("a").notice, null);
  game.dispose();
});

test("ostatni pas kończy rozdanie po obrocie", () => {
  const game = setup("physical");
  game.start("a");
  playStreet(game);
  game.act(game.view("a").decision.playerId, "fold");
  game.finishRouletteNow();
  game.act(game.view("a").decision.playerId, "fold");
  assert.strictEqual(game.view("a").phase, "roulette");
  game.finishRouletteNow();
  let guard = 0;
  while (game.view("a").phase === "roulette" && guard < 10) {
    game.finishRouletteNow();
    guard += 1;
  }
  const view = game.view("a");
  assert.strictEqual(view.phase, "handEnd");
  assert.strictEqual(view.winnerIds.length, 1);
  game.dispose();
});

test("deterministyczne rozdanie: poker do dziewiątki wygrywa", async () => {
  // randomInt(n) = n - 1 → brak zamian, talia w kolejności, rozdawanie z końca.
  const game = setup("virtual", { randomInt: (n) => n - 1 });
  game.start("a");
  assert.deepStrictEqual(game.view("a").myCards, ["Ac", "Jc"]);
  assert.deepStrictEqual(game.view("c").myCards, ["Qc", "9c"]);
  for (let i = 0; i < 4; i += 1) playStreet(game);
  const view = game.view("a");
  assert.deepStrictEqual(view.board, ["4c", "5c", "6c", "7c", "8c"]);
  assert.strictEqual(view.showdownHands[0].playerId, "c");
  assert.strictEqual(view.showdownHands[0].hand.key, "hand.straightFlush");
  assert.strictEqual(view.showdownHands[0].hand.name, "Poker do dziewiątki (trefl)");
  assert.deepStrictEqual(view.showdownHands.filter((r) => r.winner).map((r) => r.playerId), ["c"]);
  await wait(30);
  game.dispose();
});

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { createMinefield } = require("../server/minefield");

// Deterministyczny "random": zawsze 0 → pierwszy element listy.
function setup(extra = {}) {
  const game = createMinefield(() => 0, () => {}, { resultMs: 0, ...extra });
  ["a", "b", "c"].forEach((id) => assert.ok(game.join(id, `gracz-${id}`).ok));
  return game;
}

function act(game, id, payload) {
  const out = game.act(id, payload);
  assert.ok(out.ok, `${id} ${JSON.stringify(payload)}: ${out.code}`);
  return out;
}

function placeAll(game, cards = { a: "O", b: "O", c: "O" }) {
  Object.entries(cards).forEach(([id, card]) => act(game, id, { type: "place", card }));
}

test("start wymaga trzech graczy i daje każdemu 3 Ogórki i 2 Kieliszki", () => {
  const game = createMinefield(() => 0, () => {}, { resultMs: 0 });
  game.join("a", "Ania");
  game.join("b", "Bartek");
  assert.strictEqual(game.start("a").code, "needPlayers");
  game.join("c", "Kuba");
  assert.ok(game.start("a").ok);
  const view = game.view("b");
  assert.strictEqual(view.phase, "place");
  assert.deepStrictEqual(view.myHand, { O: 3, K: 2 });
  game.dispose();
});

test("pierwszą kartę kładą wszyscy naraz, potem zaczyna gracz zaczynający", () => {
  const game = setup();
  game.start("a");
  const starter = game.view("a").starterId;
  act(game, "a", { type: "place", card: "K" });
  assert.strictEqual(game.act("a", { type: "place", card: "O" }).code, "alreadyPlaced");
  assert.strictEqual(game.view("a").phase, "place");
  act(game, "b", { type: "place", card: "O" });
  act(game, "c", { type: "place", card: "O" });
  const view = game.view("a");
  assert.strictEqual(view.phase, "build");
  assert.strictEqual(view.turnId, starter);
  game.dispose();
});

test("cudze karty na stole są zakryte w widoku", () => {
  const game = setup();
  game.start("a");
  placeAll(game, { a: "K", b: "O", c: "O" });
  const json = JSON.stringify(game.view("b").players.find((p) => p.id === "a").stack);
  assert.ok(!json.includes('"K"'));
  assert.deepStrictEqual(game.view("a").myStack, ["K"]);
  game.dispose();
});

test("udane odkrycie daje tyle punktów, ile wynosi stawka", () => {
  const game = setup();
  game.start("a");
  placeAll(game);
  const order = ["a", "b", "c"];
  const starter = game.view("a").turnId;
  act(game, starter, { type: "bid", amount: 2 });
  let turn = game.view("a").turnId;
  // Pozostali pasują.
  while (game.view("a").phase === "bid") {
    act(game, turn, { type: "pass" });
    turn = game.view("a").turnId;
  }
  const view = game.view("a");
  assert.strictEqual(view.phase, "reveal");
  assert.strictEqual(view.reveal.revealerId, starter);
  const other = order.find((id) => id !== starter);
  assert.strictEqual(game.act(starter, { type: "reveal", playerId: other }).code, "ownFirst");
  act(game, starter, { type: "reveal", playerId: starter });
  act(game, starter, { type: "reveal", playerId: other });
  const done = game.view(starter);
  assert.strictEqual(done.phase, "result");
  assert.strictEqual(done.result.type, "success");
  assert.strictEqual(done.players.find((p) => p.id === starter).points, 2);
  game.advanceNow();
  assert.strictEqual(game.view("a").phase, "place");
  game.dispose();
});

test("stawka nie przekracza liczby kart, a obstawienie maksimum kończy licytację", () => {
  const game = setup();
  game.start("a");
  placeAll(game);
  const starter = game.view("a").turnId;
  assert.strictEqual(game.act(starter, { type: "bid", amount: 4 }).code, "bidRange");
  act(game, starter, { type: "bid", amount: 3 });
  assert.strictEqual(game.view("a").phase, "reveal");
  game.dispose();
});

test("podbicie musi przebić stawkę, a po licytacji nikt nie dokłada", () => {
  const game = setup();
  game.start("a");
  placeAll(game);
  const first = game.view("a").turnId;
  act(game, first, { type: "add", card: "O" });
  const second = game.view("a").turnId;
  act(game, second, { type: "bid", amount: 1 });
  const third = game.view("a").turnId;
  assert.strictEqual(game.act(third, { type: "add", card: "O" }).code, "notNow");
  assert.strictEqual(game.act(third, { type: "bid", amount: 1 }).code, "bidLow");
  act(game, third, { type: "bid", amount: 2 });
  game.dispose();
});

test("Kieliszek: odkrywający pije, traci kartę, inni nie widzą jaką", () => {
  const game = setup();
  game.start("a");
  placeAll(game, { a: "O", b: "K", c: "K" });
  const starter = game.view("a").turnId;
  act(game, starter, { type: "bid", amount: 3 });
  act(game, starter, { type: "reveal", playerId: starter });
  const victimView = game.view(starter);
  if (victimView.phase === "reveal") {
    const target = victimView.reveal.targets.find((id) => id !== starter);
    act(game, starter, { type: "reveal", playerId: target });
  }
  const view = game.view(starter);
  assert.strictEqual(view.phase, "result");
  assert.strictEqual(view.result.type, "hit");
  assert.strictEqual(view.players.find((p) => p.id === starter).owed, 1);
  assert.ok(view.result.lostCard);
  const other = ["a", "b", "c"].find((id) => id !== starter);
  assert.strictEqual(game.view(other).result.lostCard, null);
  game.advanceNow();
  assert.strictEqual(game.view(starter).players.find((p) => p.id === starter).cards, 4);
  game.dispose();
});

test("zaczynający zmienia się co rundę", () => {
  const game = setup();
  game.start("a");
  const first = game.view("a").starterId;
  placeAll(game);
  act(game, first, { type: "bid", amount: 3 });
  act(game, first, { type: "reveal", playerId: first });
  while (game.view("a").phase === "reveal") {
    const target = game.view("a").reveal.targets[0];
    act(game, first, { type: "reveal", playerId: target });
  }
  game.advanceNow();
  assert.notStrictEqual(game.view("a").starterId, first);
  game.dispose();
});

test("15 punktów kończy grę: zwycięzca +1 wygrana, reszta pije, nowa gra zeruje punkty", () => {
  const game = setup();
  game.start("a");
  let guard = 0;
  while (game.view("a").phase !== "gameEnd" && guard < 40) {
    guard += 1;
    placeAll(game);
    const starter = game.view("a").turnId;
    act(game, starter, { type: "bid", amount: 3 });
    while (game.view("a").phase === "reveal") {
      const target = game.view("a").reveal.targets[0];
      act(game, starter, { type: "reveal", playerId: target });
    }
    game.advanceNow();
  }
  const end = game.view("a");
  assert.strictEqual(end.phase, "gameEnd");
  const winner = end.players.find((p) => p.id === end.summary.winnerId);
  assert.ok(winner.points >= 15);
  assert.strictEqual(winner.wins, 1);
  end.players.filter((p) => p.id !== winner.id).forEach((p) => assert.strictEqual(p.owed, 1));
  assert.ok(end.summary.history.length >= 2);
  assert.ok(end.summary.awards.saper);
  assert.ok(game.nextHand("a").ok);
  const fresh = game.view("a");
  assert.strictEqual(fresh.phase, "place");
  fresh.players.forEach((p) => {
    assert.strictEqual(p.points, 0);
    assert.strictEqual(p.cards, 5);
  });
  game.dispose();
});

test("ustawienia: cel 5–30 i tylko w lobby", () => {
  const game = setup();
  assert.strictEqual(game.updateSettings("a", { target: 3 }).code, "targetRange");
  assert.ok(game.updateSettings("a", { target: 10, hitDrinks: 0.5 }).ok);
  assert.strictEqual(game.view("a").settings.target, 10);
  game.start("a");
  assert.strictEqual(game.updateSettings("a", { target: 12 }).code, "settingsLocked");
  game.dispose();
});

test("gracz bez kart odpada, ostatni z kartami wygrywa grę", () => {
  const game = setup();
  game.start("a");
  let guard = 0;
  // b i c zawsze kładą Kieliszek na wierzch i licytują maksimum, więc w końcu się wykańczają.
  while (game.view("a").phase !== "gameEnd" && guard < 60) {
    guard += 1;
    const view = game.view("a");
    view.players
      .filter((p) => p.status === "playing")
      .forEach((p) => {
        const hand = game.view(p.id).myHand;
        act(game, p.id, { type: "place", card: hand.K ? "K" : "O" });
      });
    const starter = game.view("a").turnId;
    act(game, starter, { type: "bid", amount: game.view("a").maxBid });
    while (game.view("a").phase === "reveal") {
      const target = game.view("a").reveal.targets[0];
      act(game, starter, { type: "reveal", playerId: target });
    }
    game.advanceNow();
  }
  const end = game.view("a");
  assert.strictEqual(end.phase, "gameEnd");
  assert.ok(end.summary.winnerId);
  game.dispose();
});

test("host może pominąć zawieszonego gracza", () => {
  const game = setup();
  game.start("a");
  act(game, "a", { type: "place", card: "O" });
  assert.ok(game.skip("a").ok);
  assert.strictEqual(game.view("a").phase, "build");
  assert.ok(game.skip("a").ok);
  game.dispose();
});

test("wyrzucenie gracza w trakcie rundy zaczyna ją od nowa", () => {
  const game = createMinefield(() => 0, () => {}, { resultMs: 0 });
  ["a", "b", "c", "d"].forEach((id) => game.join(id, `gracz-${id}`));
  game.start("a");
  act(game, "a", { type: "place", card: "O" });
  assert.ok(game.kick("a", "d").ok);
  const view = game.view("a");
  assert.strictEqual(view.phase, "place");
  assert.strictEqual(view.players.length, 3);
  assert.deepStrictEqual(view.myHand, { O: 3, K: 2 });
  assert.ok(game.kick("a", "c").ok);
  assert.strictEqual(game.view("a").phase, "lobby");
  game.dispose();
});

test("view(null) działa i getStatus liczy graczy", () => {
  const game = setup();
  assert.strictEqual(game.view(null).you.seated, false);
  assert.deepStrictEqual(game.getStatus(), { phase: "lobby", playerCount: 3, connectedCount: 3 });
  game.dispose();
});

test("losowe partie nie wywracają gry", () => {
  for (let run = 0; run < 150; run += 1) {
    const game = createMinefield(Math.random, () => {}, { resultMs: 0 });
    const ids = ["a", "b", "c", "d", "e"].slice(0, 3 + (run % 3));
    ids.forEach((id) => game.join(id, `gracz-${id}`));
    game.start("a");
    let steps = 0;
    while (game.view("a").phase !== "gameEnd" && steps < 3000) {
      steps += 1;
      const view = game.view("a");
      if (view.phase === "result") {
        game.advanceNow();
        continue;
      }
      if (view.phase === "place") {
        view.players
          .filter((p) => p.status === "playing" && !p.placed)
          .forEach((p) => {
            const hand = game.view(p.id).myHand;
            const card = hand.O && (!hand.K || Math.random() < 0.6) ? "O" : "K";
            assert.ok(game.act(p.id, { type: "place", card }).ok);
          });
        continue;
      }
      const id = view.turnId;
      const mine = game.view(id);
      if (view.phase === "build") {
        const canAdd = mine.myHand.O + mine.myHand.K > 0;
        if (canAdd && Math.random() < 0.5) {
          const card = mine.myHand.O ? "O" : "K";
          assert.ok(game.act(id, { type: "add", card }).ok);
        } else {
          assert.ok(game.act(id, { type: "bid", amount: 1 + Math.floor(Math.random() * view.maxBid) }).ok);
        }
      } else if (view.phase === "bid") {
        if (view.minBid <= view.maxBid && Math.random() < 0.3) {
          assert.ok(game.act(id, { type: "bid", amount: view.minBid }).ok);
        } else {
          assert.ok(game.act(id, { type: "pass" }).ok);
        }
      } else if (view.phase === "reveal") {
        const targets = view.reveal.targets;
        assert.ok(targets.length > 0);
        const target = targets[Math.floor(Math.random() * targets.length)];
        assert.ok(game.act(id, { type: "reveal", playerId: target }).ok);
      }
    }
    assert.strictEqual(game.view("a").phase, "gameEnd", `partia ${run} utknęła`);
    const total = game.view("a").players.reduce((s, p) => s + p.cards, 0);
    assert.ok(total >= 0);
    game.dispose();
  }
});

test("odkrywanie zaczyna się od wierzchniej karty własnego stosu, potem dowolny stos", () => {
  const game = setup();
  game.start("a");
  placeAll(game, { a: "K", b: "K", c: "K" });
  const starter = game.view("a").turnId;
  // Zaczynający dokłada Ogórka na swój Kieliszek: odkrycie ma trafić w Ogórka (ostatnio położonego).
  act(game, starter, { type: "add", card: "O" });
  let turn = game.view("a").turnId;
  while (turn !== starter) {
    act(game, turn, { type: "add", card: "O" });
    turn = game.view("a").turnId;
  }
  act(game, starter, { type: "bid", amount: 2 });
  while (game.view("a").phase === "bid") act(game, game.view("a").turnId, { type: "pass" });
  const other = ["a", "b", "c"].find((id) => id !== starter);
  assert.strictEqual(game.act(starter, { type: "reveal", playerId: other }).code, "ownFirst");
  act(game, starter, { type: "reveal", playerId: starter });
  const view = game.view(starter);
  const own = view.players.find((p) => p.id === starter).stack;
  assert.deepStrictEqual(own.map((card) => card.revealed), [false, true]);
  assert.strictEqual(view.reveal.found, 1);
  assert.ok(view.reveal.ownFirstDone);
  assert.ok(view.reveal.targets.includes(other));
  act(game, starter, { type: "reveal", playerId: other });
  assert.strictEqual(game.view(starter).result.type, "success");
  game.dispose();
});

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const poker = require("../server/poker");

const ev = (s) => poker.evaluate(s.split(" "));

test("talia ma 52 unikalne karty, tasowanie ich nie gubi", () => {
  const deck = poker.newDeck();
  assert.strictEqual(deck.length, 52);
  assert.strictEqual(new Set(deck).size, 52);
  const shuffled = poker.shuffle(deck);
  assert.strictEqual(new Set(shuffled).size, 52);
  assert.deepStrictEqual([...shuffled].sort(), [...deck].sort());
});

test("rozpoznaje wszystkie kategorie", () => {
  const cases = [
    ["Ah Kh Qh Jh Th 2c 3d", "royalFlush"],
    ["9s 8s 7s 6s 5s Ah Ad", "straightFlush"],
    ["As 2s 3s 4s 5s Kd Qd", "straightFlush"],
    ["7c 7d 7h 7s Kd 2c 3c", "quads"],
    ["Qc Qd Qh 7s 7d 2c 3c", "fullHouse"],
    ["Qc Qd Qh 7s 7d 7c 3c", "fullHouse"],
    ["2h 9h Jh Kh 4h 4d 4c", "flush"],
    ["Ah 2d 3c 4s 5h Kd Kc", "straight"],
    ["Th Jd Qc Ks Ah 2d 2c", "straight"],
    ["8c 8d 8h As Kd 2c 4c", "trips"],
    ["Jc Jd 4h 4s Ad 2c 9c", "twoPair"],
    ["Jc Jd 4h 7s Ad 2c 9c", "pair"],
    ["Jc 3d 4h 7s Ad 2c 9c", "highCard"],
  ];
  for (const [cards, key] of cases) assert.strictEqual(ev(cards).key, key, cards);
});

test("strit koło to strit do piątki, a nie do asa", () => {
  const wheel = ev("Ah 2d 3c 4s 5h 9d Kc");
  const six = ev("6h 2d 3c 4s 5h 9d Kc");
  assert.strictEqual(wheel.params.r1, "5");
  assert.ok(poker.compare(six, wheel) > 0);
});

test("kicker rozstrzyga pary, trzecia para się nie liczy", () => {
  const a = ev("Ac Ad Kh 7s 5d 3c 2c");
  const b = ev("Ac Ad Qh 7s 5d 3c 2c");
  assert.ok(poker.compare(a, b) > 0);
  const three = ev("Kc Kd 9h 9s 4d 4c Qc");
  assert.strictEqual(three.key, "twoPair");
  assert.deepStrictEqual(three.score, [2, 13, 9, 12]);
  assert.strictEqual(three.best.length, 5);
});

test("najlepszy układ zawsze ma 5 kart przy 7 kartach", () => {
  for (let i = 0; i < 2000; i += 1) {
    const deck = poker.shuffle(poker.newDeck());
    const hand = poker.evaluate(deck.slice(0, 7));
    assert.strictEqual(hand.best.length, 5);
    assert.strictEqual(new Set(hand.best).size, 5);
  }
});

test("showdown: remis przy grze z boardu, inaczej jeden zwycięzca", () => {
  const board = "Ah Kh Qh Jh Th".split(" ");
  const tie = poker.showdown(
    [
      { id: "a", cards: ["2c", "3d"] },
      { id: "b", cards: ["4c", "5d"] },
    ],
    board
  );
  assert.ok(tie.every((row) => row.winner));
  const one = poker.showdown(
    [
      { id: "a", cards: ["2c", "2d"] },
      { id: "b", cards: ["9c", "9d"] },
    ],
    "2h 9h Ks 7c 4d".split(" ")
  );
  assert.deepStrictEqual(one.filter((r) => r.winner).map((r) => r.id), ["b"]);
  assert.strictEqual(one[0].hand.key, "trips");
});

test("polskie nazwy układów", () => {
  assert.strictEqual(ev("Qc Qd Qh 7s 7d 2c 3c").name, "Full: damy na siódemkach");
  assert.strictEqual(ev("Jc Jd 4h 4s Ad 2c 9c").name, "Dwie pary: walety i czwórki");
  assert.strictEqual(ev("8c 8d 8h As Kd 2c 4c").name, "Trójka ósemek");
  assert.strictEqual(ev("Ah 2d 3c 4s 5h Kd Kc").name, "Strit do piątki");
  assert.strictEqual(ev("Ac Ad").name, "Para asów");
});

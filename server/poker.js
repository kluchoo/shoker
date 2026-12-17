"use strict";

// Texas Hold'em: talia, tasowanie i ocena układów.
// Karta to string "Qh": ranga z RANKS, kolor z SUITS (s pik, h kier, d karo, c trefl).
// Bez zależności i bez API nowszych niż Node 18 (nodejs-mobile na Androidzie).

const crypto = require("crypto");

const RANKS = "23456789TJQKA";
const SUITS = "shdc";

const CATEGORY = {
  highCard: 0,
  pair: 1,
  twoPair: 2,
  trips: 3,
  straight: 4,
  flush: 5,
  fullHouse: 6,
  quads: 7,
  straightFlush: 8,
  royalFlush: 9,
};
const CATEGORY_KEYS = Object.keys(CATEGORY);

// Odmiana rang: mianownik l.poj., mianownik l.mn., dopełniacz l.poj., dopełniacz l.mn., miejscownik l.mn.
const RANK_PL = {
  2: ["dwójka", "dwójki", "dwójki", "dwójek", "dwójkach"],
  3: ["trójka", "trójki", "trójki", "trójek", "trójkach"],
  4: ["czwórka", "czwórki", "czwórki", "czwórek", "czwórkach"],
  5: ["piątka", "piątki", "piątki", "piątek", "piątkach"],
  6: ["szóstka", "szóstki", "szóstki", "szóstek", "szóstkach"],
  7: ["siódemka", "siódemki", "siódemki", "siódemek", "siódemkach"],
  8: ["ósemka", "ósemki", "ósemki", "ósemek", "ósemkach"],
  9: ["dziewiątka", "dziewiątki", "dziewiątki", "dziewiątek", "dziewiątkach"],
  10: ["dziesiątka", "dziesiątki", "dziesiątki", "dziesiątek", "dziesiątkach"],
  11: ["walet", "walety", "waleta", "waletów", "waletach"],
  12: ["dama", "damy", "damy", "dam", "damach"],
  13: ["król", "króle", "króla", "króli", "królach"],
  14: ["as", "asy", "asa", "asów", "asach"],
};
const SUIT_PL = { s: "pik", h: "kier", d: "karo", c: "trefl" };

function rankValue(card) {
  return RANKS.indexOf(card[0]) + 2;
}

function rankChar(value) {
  return RANKS[value - 2];
}

function isCard(card) {
  return typeof card === "string" && card.length === 2 && RANKS.includes(card[0]) && SUITS.includes(card[1]);
}

function newDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push(rank + suit);
  }
  return deck;
}

function cryptoInt(max) {
  return crypto.randomInt(max);
}

// Fisher-Yates. randomInt(n) zwraca liczbę całkowitą z [0, n).
function shuffle(deck, randomInt = cryptoInt) {
  const list = deck.slice();
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Najwyższa karta strita w zbiorze wartości (koło A-2-3-4-5 = 5) albo 0.
function straightHigh(values) {
  const set = new Set(values);
  if (set.has(14)) set.add(1);
  for (let high = 14; high >= 5; high -= 1) {
    let ok = true;
    for (let v = high; v > high - 5; v -= 1) {
      if (!set.has(v)) {
        ok = false;
        break;
      }
    }
    if (ok) return high;
  }
  return 0;
}

function straightCards(cards, high) {
  const out = [];
  for (let v = high; v > high - 5; v -= 1) {
    const want = v === 1 ? 14 : v;
    out.push(cards.find((card) => rankValue(card) === want));
  }
  return out;
}

function byRankDesc(a, b) {
  return rankValue(b) - rankValue(a);
}

// Ocena najlepszego układu z 1–7 kart.
// Zwraca { category, key, score: [kategoria, ...rozstrzygające], best: [karty], params }.
function evaluate(cardsIn) {
  const cards = cardsIn.filter(isCard).slice().sort(byRankDesc);
  if (!cards.length) return null;

  const bySuit = {};
  for (const card of cards) (bySuit[card[1]] = bySuit[card[1]] || []).push(card);
  const flushSuit = Object.keys(bySuit).find((suit) => bySuit[suit].length >= 5) || null;

  if (flushSuit) {
    const suited = bySuit[flushSuit];
    const high = straightHigh(suited.map(rankValue));
    if (high) {
      const key = high === 14 ? "royalFlush" : "straightFlush";
      return result(key, [high], straightCards(suited, high), { r1: rankChar(high), suit: flushSuit });
    }
  }

  const groups = {};
  for (const card of cards) (groups[rankValue(card)] = groups[rankValue(card)] || []).push(card);
  // Grupy od największej liczności, przy równej od najwyższej rangi.
  const ordered = Object.keys(groups)
    .map(Number)
    .sort((a, b) => groups[b].length - groups[a].length || b - a);
  const kickers = (used, count) =>
    cards.filter((card) => !used.includes(card)).slice(0, count);

  const quads = ordered.find((v) => groups[v].length === 4);
  if (quads) {
    const kick = kickers(groups[quads], 1);
    return result("quads", [quads, ...kick.map(rankValue)], [...groups[quads], ...kick], { r1: rankChar(quads) });
  }

  const tripsList = ordered.filter((v) => groups[v].length === 3);
  const pairsList = ordered.filter((v) => groups[v].length === 2);
  if (tripsList.length) {
    const top = tripsList[0];
    const fillers = [...tripsList.slice(1), ...pairsList].sort((a, b) => b - a);
    if (fillers.length) {
      const pairValue = fillers[0];
      const best = [...groups[top], ...groups[pairValue].slice(0, 2)];
      return result("fullHouse", [top, pairValue], best, { r1: rankChar(top), r2: rankChar(pairValue) });
    }
  }

  if (flushSuit) {
    const best = bySuit[flushSuit].slice(0, 5);
    return result("flush", best.map(rankValue), best, { r1: best[0][0], suit: flushSuit });
  }

  const high = straightHigh(cards.map(rankValue));
  if (high) {
    return result("straight", [high], straightCards(cards, high), { r1: rankChar(high) });
  }

  if (tripsList.length) {
    const top = tripsList[0];
    const kick = kickers(groups[top], 2);
    return result("trips", [top, ...kick.map(rankValue)], [...groups[top], ...kick], { r1: rankChar(top) });
  }

  if (pairsList.length >= 2) {
    const [hi, lo] = pairsList;
    const used = [...groups[hi], ...groups[lo]];
    const kick = kickers(used, 1);
    return result("twoPair", [hi, lo, ...kick.map(rankValue)], [...used, ...kick], {
      r1: rankChar(hi),
      r2: rankChar(lo),
    });
  }

  if (pairsList.length === 1) {
    const pair = pairsList[0];
    const kick = kickers(groups[pair], 3);
    return result("pair", [pair, ...kick.map(rankValue)], [...groups[pair], ...kick], { r1: rankChar(pair) });
  }

  const best = cards.slice(0, 5);
  return result("highCard", best.map(rankValue), best, { r1: best[0][0] });
}

function result(key, tiebreak, best, params) {
  const category = CATEGORY[key];
  return { category, key, score: [category, ...tiebreak], best, params, name: handName(key, params) };
}

// >0 gdy a lepszy, <0 gdy b lepszy, 0 remis.
function compare(a, b) {
  const len = Math.max(a.score.length, b.score.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (a.score[i] || 0) - (b.score[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

function handName(key, params = {}) {
  const r1 = params.r1 ? RANK_PL[rankValue(params.r1 + "s")] : null;
  const r2 = params.r2 ? RANK_PL[rankValue(params.r2 + "s")] : null;
  const suit = params.suit ? SUIT_PL[params.suit] : "";
  switch (key) {
    case "royalFlush":
      return `Poker królewski (${suit})`;
    case "straightFlush":
      return `Poker do ${r1[2]} (${suit})`;
    case "quads":
      return `Kareta ${r1[3]}`;
    case "fullHouse":
      return `Full: ${r1[1]} na ${r2[4]}`;
    case "flush":
      return `Kolor ${suit} do ${r1[2]}`;
    case "straight":
      return `Strit do ${r1[2]}`;
    case "trips":
      return `Trójka ${r1[3]}`;
    case "twoPair":
      return `Dwie pary: ${r1[1]} i ${r2[1]}`;
    case "pair":
      return `Para ${r1[3]}`;
    default:
      return `Wysoka karta: ${r1 ? r1[0] : "?"}`;
  }
}

// entries: [{ id, cards: [2 karty] }], board: 5 kart.
// Zwraca wyniki posortowane od najlepszego z flagą winner (remisy = kilku zwycięzców).
function showdown(entries, board) {
  const rows = entries.map((entry) => {
    const hand = evaluate([...entry.cards, ...board]);
    return { ...entry, hand };
  });
  rows.sort((a, b) => compare(b.hand, a.hand));
  const top = rows[0];
  rows.forEach((row) => {
    row.winner = !!top && compare(row.hand, top.hand) === 0;
  });
  return rows;
}

module.exports = {
  RANKS,
  SUITS,
  CATEGORY,
  CATEGORY_KEYS,
  newDeck,
  shuffle,
  evaluate,
  compare,
  handName,
  showdown,
  isCard,
  rankValue,
};

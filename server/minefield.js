"use strict";

/**
 * Pole minowe: gra w blef i licytację. Każdy ma 3 Ogórki (O) i 2 Kieliszki (K).
 * Runda: wszyscy naraz kładą kartę → po kolei dokładają albo ktoś licytuje →
 * licytacja (podbij / pas) → zwycięzca licytacji odkrywa karty → wynik.
 * Kto pierwszy zbierze `target` punktów, wygrywa grę, reszta pije, punkty się zerują.
 *
 * Czysty JS bez I/O, ten sam kształt API co createGame z server/game.js.
 */

const MAX_PLAYERS = 8;
const MIN_PLAYERS = 3;
const START_HAND = ["O", "O", "O", "K", "K"];
const RESULT_MS = { success: 4500, hit: 9000 };
const HISTORY_LIMIT = 400;

const ERRORS = {
  nickInvalid: "Nick musi mieć 2–16 znaków",
  nickTaken: "Nick zajęty",
  tableFull: "Stół jest pełny",
  hostTaken: "Stół ma już hosta",
  hostOnly: "Tylko host",
  settingsLocked: "Ustawienia zmienisz między grami",
  targetRange: "Cel od 5 do 30 punktów",
  drinksRange: "Kieliszki od 0,5 do 5",
  reorderFail: "Nie da się przesunąć",
  playerMissing: "Nie ma takiego gracza",
  gameAlreadyStarted: "Gra już trwa",
  needPlayers: "Potrzeba co najmniej trzech graczy",
  notNow: "Teraz nie ta chwila",
  notYourTurn: "To nie twoja kolej",
  seatFirst: "Najpierw usiądź",
  notPlaying: "Nie grasz w tej rundzie",
  noSuchCard: "Nie masz takiej karty",
  alreadyPlaced: "Już położyłeś kartę",
  bidRange: "Stawka od 1 do liczby kart na stole",
  bidLow: "Musisz przebić obecną stawkę",
  mustBid: "Nie masz kart, musisz licytować",
  ownFirst: "Najpierw odkryj kartę ze swojego stosu",
  stackDone: "Ten stos jest już odkryty",
  unknownAct: "Nieznana akcja",
  notEnoughPlayers: "Za mało graczy.",
};

function fail(code, params) {
  return { ok: false, code, message: ERRORS[code] || code, params: params || null };
}

function isNickChar(ch) {
  if (ch === " " || ch === "_" || ch === "." || ch === "-") return true;
  const cp = ch.codePointAt(0);
  if (cp >= 0x30 && cp <= 0x39) return true;
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) return true;
  if (cp >= 0x00c0 && cp <= 0x00d6) return true;
  if (cp >= 0x00d8 && cp <= 0x00f6) return true;
  if (cp >= 0x00f8 && cp <= 0x024f) return true;
  if (cp >= 0x1e00 && cp <= 0x1eff) return true;
  return false;
}

function cleanNick(nick) {
  const value = String(nick || "").trim().replace(/\s+/g, " ");
  if (value.length < 2 || value.length > 16) return null;
  for (const ch of value) if (!isNickChar(ch)) return null;
  return value;
}

function half(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const stepped = Math.round(number * 2) / 2;
  if (Math.abs(stepped - number) > 1e-6 || stepped < min || stepped > max) return null;
  return stepped;
}

function newStats() {
  return {
    hits: {}, // ofiara → { właściciel Kieliszka → ile razy }
    drinks: {}, // gracz → kieliszki
    reveals: {}, // gracz → próby odkrywania
    wins: {}, // gracz → udane odkrywania
    passes: {}, // gracz → pasy
    ogorki: {}, // gracz → odkryte Ogórki
    bestBid: null, // { playerId, amount } największa udana stawka
    worstBid: null, // { playerId, amount, ownerId } największa stawka zakończona Kieliszkiem
  };
}

function bump(map, id, by = 1) {
  map[id] = (map[id] || 0) + by;
}

function createMinefield(random = Math.random, onChange = () => {}, options = {}) {
  const resultMs = options.resultMs != null ? options.resultMs : RESULT_MS;
  const minPlayers = options.minPlayers || MIN_PLAYERS;
  const players = [];
  let resultTimer = null;
  let noticeSeq = 0;
  const table = {
    hostId: null,
    urls: [],
    phase: "lobby", // lobby | place | build | bid | reveal | result | gameEnd
    settings: { target: 15, hitDrinks: 1, loseDrinks: 1 },
    gameNumber: 0,
    round: 0,
    starterId: null,
    turnId: null,
    bid: null, // { amount, playerId }
    revealerId: null,
    found: 0,
    result: null,
    summary: null,
    history: [],
    gameStats: newStats(),
    nightStats: newStats(),
    notice: null,
  };

  function emit() {
    onChange();
  }

  function pick(list) {
    return list[Math.floor(random() * list.length) % list.length];
  }

  function setNotice(key, params) {
    noticeSeq += 1;
    table.notice = { id: noticeSeq, key, params: params || null };
  }

  function stopResultTimer() {
    if (resultTimer) clearTimeout(resultTimer);
    resultTimer = null;
  }

  function find(id) {
    return players.find((player) => player.id === id) || null;
  }

  // Gracze, którzy grają w tej rundzie (mają karty i nie czekają na następną grę).
  function inRound() {
    return players.filter((player) => player.status === "playing");
  }

  function cardsOnTable() {
    return players.reduce((sum, player) => sum + player.stack.length, 0);
  }

  function totalCards(player) {
    return player.hand.length + player.stack.length;
  }

  function nextFrom(fromId, list) {
    if (!list.length) return null;
    const order = players.filter((player) => list.includes(player));
    const index = players.findIndex((player) => player.id === fromId);
    for (let step = 1; step <= players.length; step += 1) {
      const candidate = players[(index + step + players.length) % players.length];
      if (order.includes(candidate)) return candidate.id;
    }
    return order[0].id;
  }

  function freshPlayer(player) {
    player.hand = START_HAND.slice();
    player.stack = [];
    player.revealed = [];
    player.points = 0;
    player.passed = false;
    player.status = "playing";
  }

  function addPlayer(clientId, nick) {
    const clean = cleanNick(nick);
    if (!clean) return fail("nickInvalid");
    const existing = find(clientId);
    const taken = players.some((p) => p.id !== clientId && p.nick.toLowerCase() === clean.toLowerCase());
    if (taken) return fail("nickTaken");
    if (existing) {
      existing.nick = clean;
      existing.connected = true;
      return { ok: true };
    }
    if (players.length >= MAX_PLAYERS) return fail("tableFull");
    players.push({
      id: clientId,
      nick: clean,
      connected: true,
      status: table.phase === "lobby" ? "lobby" : "waiting",
      hand: [],
      stack: [],
      revealed: [],
      points: 0,
      passed: false,
      ready: false,
      wins: 0,
      owed: 0,
      lost: null,
    });
    return { ok: true };
  }

  function claimHost(clientId, opts = {}) {
    if (table.hostId && table.hostId !== clientId) return fail("hostTaken");
    if (opts.sit) {
      const seated = addPlayer(clientId, opts.nick);
      if (!seated.ok) return seated;
    }
    table.hostId = clientId;
    emit();
    return { ok: true };
  }

  function join(clientId, nick) {
    const seated = addPlayer(clientId, nick);
    if (!seated.ok) return seated;
    if (!table.hostId) table.hostId = clientId;
    emit();
    return { ok: true };
  }

  function setConnected(clientId, connected) {
    const player = find(clientId);
    if (player) player.connected = connected;
    emit();
    return { ok: true };
  }

  function updateSettings(clientId, input = {}) {
    if (clientId !== table.hostId) return fail("hostOnly");
    if (table.phase !== "lobby" && table.phase !== "gameEnd") return fail("settingsLocked");
    const target = Math.round(Number(input.target != null ? input.target : table.settings.target));
    if (!Number.isFinite(target) || target < 5 || target > 30) return fail("targetRange");
    const hitDrinks = half(input.hitDrinks != null ? input.hitDrinks : table.settings.hitDrinks, 0.5, 5);
    const loseDrinks = half(input.loseDrinks != null ? input.loseDrinks : table.settings.loseDrinks, 0.5, 5);
    if (hitDrinks == null || loseDrinks == null) return fail("drinksRange");
    table.settings = { target, hitDrinks, loseDrinks };
    emit();
    return { ok: true };
  }

  function reorder(clientId, playerId, direction) {
    if (clientId !== table.hostId) return fail("hostOnly");
    const index = players.findIndex((player) => player.id === playerId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= players.length) return fail("reorderFail");
    const [player] = players.splice(index, 1);
    players.splice(target, 0, player);
    emit();
    return { ok: true };
  }

  // ---------- Przebieg ----------

  function startGame() {
    stopResultTimer();
    table.gameNumber += 1;
    table.round = 0;
    table.history = [];
    table.gameStats = newStats();
    table.summary = null;
    players.forEach((player) => {
      freshPlayer(player);
      player.ready = false;
      player.lost = null;
    });
    table.history.push({ round: 0, points: pointsMap(), revealerId: null, hit: false });
    if (!table.starterId || !find(table.starterId)) table.starterId = pick(players).id;
    startRound(true);
  }

  function startRound(keepStarter) {
    stopResultTimer();
    table.round += 1;
    // Gracze, którzy dosiedli się w trakcie, wchodzą z pełną ręką i 0 pkt.
    players.forEach((player) => {
      if (player.status === "waiting") freshPlayer(player);
      if (player.status === "playing") {
        player.hand = player.hand.concat(player.stack);
        player.stack = [];
        player.revealed = [];
        player.passed = false;
      }
    });
    const live = inRound();
    if (!keepStarter || !live.some((player) => player.id === table.starterId)) {
      table.starterId = nextFrom(table.starterId, live);
    }
    table.phase = "place";
    table.turnId = null;
    table.bid = null;
    table.revealerId = null;
    table.found = 0;
    table.result = null;
  }

  function start(clientId) {
    if (clientId !== table.hostId) return fail("hostOnly");
    if (table.phase !== "lobby") return fail("gameAlreadyStarted");
    if (players.length < minPlayers) return fail("needPlayers");
    startGame();
    emit();
    return { ok: true };
  }

  function takeCard(player, card) {
    const index = player.hand.indexOf(card);
    if (index < 0) return false;
    player.hand.splice(index, 1);
    player.stack.push(card);
    player.revealed.push(false);
    return true;
  }

  function place(player, card) {
    if (table.phase !== "place") return fail("notNow");
    if (player.stack.length) return fail("alreadyPlaced");
    if (!takeCard(player, card)) return fail("noSuchCard");
    if (inRound().every((item) => item.stack.length > 0)) {
      table.phase = "build";
      table.turnId = table.starterId;
    }
    return { ok: true };
  }

  function add(player, card) {
    if (table.phase !== "build") return fail("notNow");
    if (table.turnId !== player.id) return fail("notYourTurn");
    if (!player.hand.length) return fail("mustBid");
    if (!takeCard(player, card)) return fail("noSuchCard");
    table.turnId = nextFrom(player.id, inRound());
    return { ok: true };
  }

  function bidders() {
    return inRound().filter((player) => !player.passed);
  }

  function openReveal(playerId) {
    table.phase = "reveal";
    table.turnId = playerId;
    table.revealerId = playerId;
    table.found = 0;
    // Pierwsze odkrycie musi być z własnego stosu (wierzchnia karta), potem dowolny stos.
    table.ownDone = false;
    bump(table.gameStats.reveals, playerId);
    bump(table.nightStats.reveals, playerId);
  }

  function bid(player, amountIn) {
    if (table.phase !== "build" && table.phase !== "bid") return fail("notNow");
    if (table.turnId !== player.id) return fail("notYourTurn");
    const max = cardsOnTable();
    const amount = Math.round(Number(amountIn));
    if (!Number.isFinite(amount) || amount < 1 || amount > max) return fail("bidRange", { max });
    if (table.bid && amount <= table.bid.amount) return fail("bidLow", { min: table.bid.amount + 1 });
    table.bid = { amount, playerId: player.id };
    table.phase = "bid";
    if (amount === max || bidders().length <= 1) {
      openReveal(player.id);
      return { ok: true };
    }
    table.turnId = nextFrom(player.id, bidders());
    return { ok: true };
  }

  function pass(player) {
    if (table.phase !== "bid") return fail("notNow");
    if (table.turnId !== player.id) return fail("notYourTurn");
    player.passed = true;
    bump(table.gameStats.passes, player.id);
    bump(table.nightStats.passes, player.id);
    const left = bidders();
    if (left.length === 1) openReveal(left[0].id);
    else table.turnId = nextFrom(player.id, left);
    return { ok: true };
  }

  function topHidden(owner) {
    for (let index = owner.stack.length - 1; index >= 0; index -= 1) {
      if (!owner.revealed[index]) return index;
    }
    return -1;
  }

  function reveal(player, ownerId) {
    if (table.phase !== "reveal") return fail("notNow");
    if (table.revealerId !== player.id) return fail("notYourTurn");
    const owner = find(ownerId);
    if (!owner || owner.status !== "playing") return fail("playerMissing");
    if (!table.ownDone && owner.id !== player.id) return fail("ownFirst");
    const index = topHidden(owner);
    if (index < 0) return fail("stackDone");
    table.ownDone = true;
    owner.revealed[index] = true;
    const card = owner.stack[index];
    if (card === "O") {
      table.found += 1;
      bump(table.gameStats.ogorki, player.id);
      bump(table.nightStats.ogorki, player.id);
      if (table.found >= table.bid.amount) finishRound(player, null);
    } else {
      finishRound(player, owner);
    }
    return { ok: true };
  }

  function pointsMap() {
    const map = {};
    players.forEach((player) => {
      if (player.status === "playing" || player.points) map[player.id] = player.points;
    });
    return map;
  }

  function drink(player, amount) {
    player.owed += amount;
    bump(table.gameStats.drinks, player.id, amount);
    bump(table.nightStats.drinks, player.id, amount);
  }

  function finishRound(revealer, mineOwner) {
    const amount = table.bid.amount;
    const stats = [table.gameStats, table.nightStats];
    if (!mineOwner) {
      revealer.points += amount;
      stats.forEach((s) => {
        bump(s.wins, revealer.id);
        if (!s.bestBid || amount > s.bestBid.amount) s.bestBid = { playerId: revealer.id, amount };
      });
      table.result = { type: "success", revealerId: revealer.id, bid: amount, points: amount };
    } else {
      drink(revealer, table.settings.hitDrinks);
      stats.forEach((s) => {
        s.hits[revealer.id] = s.hits[revealer.id] || {};
        bump(s.hits[revealer.id], mineOwner.id);
        if (!s.worstBid || amount > s.worstBid.amount) {
          s.worstBid = { playerId: revealer.id, amount, ownerId: mineOwner.id };
        }
      });
      // Mistrz Gry zabiera losową kartę ze wszystkich kart gracza (zdejmujemy ją po ekranie wyniku).
      const all = revealer.hand.concat(revealer.stack);
      const lost = all[Math.floor(random() * all.length) % all.length];
      revealer.lost = { round: table.round, card: lost, pending: true };
      table.result = {
        type: "hit",
        revealerId: revealer.id,
        ownerId: mineOwner.id,
        self: mineOwner.id === revealer.id,
        bid: amount,
        drinks: table.settings.hitDrinks,
        cardsLeft: totalCards(revealer) - 1,
        out: totalCards(revealer) === 1,
      };
    }
    table.history.push({
      round: table.round,
      points: pointsMap(),
      revealerId: revealer.id,
      bid: amount,
      hit: !!mineOwner,
      ownerId: mineOwner ? mineOwner.id : null,
    });
    if (table.history.length > HISTORY_LIMIT) table.history.shift();
    table.phase = "result";
    table.turnId = null;
    stopResultTimer();
    const wait = typeof resultMs === "number" ? resultMs : resultMs[mineOwner ? "hit" : "success"];
    if (wait > 0) resultTimer = setTimeout(() => advance(), wait);
  }

  function advance() {
    stopResultTimer();
    if (table.phase !== "result") return;
    players.forEach((player) => {
      if (!player.lost || !player.lost.pending) return;
      player.hand = player.hand.concat(player.stack);
      player.stack = [];
      player.revealed = [];
      const index = player.hand.indexOf(player.lost.card);
      if (index >= 0) player.hand.splice(index, 1);
      player.lost.pending = false;
    });
    // Kto stracił ostatnią kartę, odpada do końca gry.
    players.forEach((player) => {
      if (player.status === "playing" && totalCards(player) === 0) player.status = "out";
    });
    const live = inRound();
    const champ = players.find((player) => player.status === "playing" && player.points >= table.settings.target);
    if (champ) endGame(champ, "target");
    else if (live.length <= 1) endGame(live[0] || null, "lastStanding");
    else startRound(false);
    emit();
  }

  function award(stats, picker) {
    let best = null;
    Object.keys(stats).forEach((id) => {
      if (!find(id)) return;
      const value = picker ? picker(id) : stats[id];
      if (value > 0 && (!best || value > best.value)) best = { playerId: id, value };
    });
    return best;
  }

  function buildAwards(stats) {
    let bait = null;
    Object.keys(stats.hits).forEach((victim) => {
      const self = (stats.hits[victim] || {})[victim] || 0;
      if (self > 0 && find(victim) && (!bait || self > bait.value)) bait = { playerId: victim, value: self };
    });
    return {
      bestBid: stats.bestBid && find(stats.bestBid.playerId) ? stats.bestBid : null,
      worstBid: stats.worstBid && find(stats.worstBid.playerId) ? stats.worstBid : null,
      bait,
      drinks: award(stats.drinks),
      saper: award(stats.ogorki),
      coward: award(stats.passes),
    };
  }

  function personal(stats, id) {
    const mine = stats.hits[id] || {};
    let nemesis = null;
    Object.keys(mine).forEach((owner) => {
      if (owner === id || !find(owner)) return;
      if (!nemesis || mine[owner] > nemesis.count) nemesis = { playerId: owner, count: mine[owner] };
    });
    let victim = null;
    Object.keys(stats.hits).forEach((other) => {
      if (other === id || !find(other)) return;
      const count = (stats.hits[other] || {})[id] || 0;
      if (count > 0 && (!victim || count > victim.count)) victim = { playerId: other, count };
    });
    return {
      nemesis,
      victim,
      reveals: stats.reveals[id] || 0,
      wins: stats.wins[id] || 0,
      drinks: stats.drinks[id] || 0,
      ogorki: stats.ogorki[id] || 0,
    };
  }

  function endGame(winner, reason) {
    stopResultTimer();
    table.phase = "gameEnd";
    table.turnId = null;
    if (winner) {
      winner.wins += 1;
      players.forEach((player) => {
        if (player.id !== winner.id && player.status !== "waiting" && player.status !== "lobby") {
          drink(player, table.settings.loseDrinks);
        }
      });
    }
    table.summary = {
      gameNumber: table.gameNumber,
      winnerId: winner ? winner.id : null,
      reason,
      rounds: table.round,
      loseDrinks: table.settings.loseDrinks,
      standings: players
        .map((player) => ({ id: player.id, nick: player.nick, points: player.points }))
        .sort((a, b) => b.points - a.points),
    };
    players.forEach((player) => {
      player.ready = false;
    });
  }

  function setReady(clientId, ready = true) {
    if (table.phase !== "gameEnd") return fail("notNow");
    const player = find(clientId);
    if (!player) return fail("seatFirst");
    player.ready = !!ready;
    const crowd = players.filter((item) => item.connected);
    const everyone = crowd.length ? crowd : players;
    if (players.length >= minPlayers && everyone.every((item) => item.ready)) startGame();
    emit();
    return { ok: true };
  }

  function nextHand(clientId) {
    if (clientId !== table.hostId) return fail("hostOnly");
    if (table.phase === "result") {
      advance();
      return { ok: true };
    }
    if (table.phase !== "gameEnd") return fail("notNow");
    if (players.length < minPlayers) {
      backToLobby();
      emit();
      return { ok: true };
    }
    startGame();
    emit();
    return { ok: true };
  }

  function backToLobby() {
    stopResultTimer();
    table.phase = "lobby";
    table.turnId = null;
    table.bid = null;
    table.revealerId = null;
    table.result = null;
    players.forEach((player) => {
      player.status = "lobby";
      player.hand = [];
      player.stack = [];
      player.revealed = [];
      player.points = 0;
      player.passed = false;
    });
    setNotice("mf.notice.lobby");
  }

  function kick(clientId, playerId) {
    if (clientId !== table.hostId) return fail("hostOnly");
    const index = players.findIndex((player) => player.id === playerId);
    if (index < 0) return fail("playerMissing");
    const [gone] = players.splice(index, 1);
    if (table.starterId === gone.id) table.starterId = players.length ? players[index % players.length].id : null;
    const midRound = ["place", "build", "bid", "reveal"].includes(table.phase);
    if (players.length < minPlayers && table.phase !== "lobby") {
      backToLobby();
    } else if (midRound && gone.status === "playing") {
      // Runda bez tego gracza nie ma sensu: karty wracają do rąk, nowa runda.
      table.round -= 1;
      startRound(true);
      if (inRound().length <= 1) endGame(inRound()[0] || null, "lastStanding");
      setNotice("mf.notice.roundReset", { nick: gone.nick });
    } else if (table.phase === "result" && inRound().length <= 1) {
      advance();
    }
    emit();
    return { ok: true };
  }

  // Host pomija gracza, który się zawiesił: wykonuje za niego najbezpieczniejszy ruch.
  function skip(clientId) {
    if (clientId !== table.hostId) return fail("hostOnly");
    if (table.phase === "place") {
      inRound()
        .filter((player) => !player.stack.length)
        .forEach((player) => place(player, pick(player.hand)));
    } else if (table.phase === "build") {
      const player = find(table.turnId);
      if (player.hand.length) add(player, pick(player.hand));
      else bid(player, 1);
    } else if (table.phase === "bid") {
      pass(find(table.turnId));
    } else if (table.phase === "reveal") {
      const player = find(table.revealerId);
      const target = !table.ownDone ? player : pick(inRound().filter((item) => topHidden(item) >= 0));
      reveal(player, target.id);
    } else if (table.phase === "result") {
      advance();
      return { ok: true };
    } else {
      return fail("notNow");
    }
    emit();
    return { ok: true };
  }

  // Akcje gracza: { type: "place" | "add", card: "O"|"K" } · { type: "bid", amount } · { type: "pass" }
  // · { type: "reveal", playerId } · { type: "continue" } (koniec ekranu wyniku).
  function act(clientId, payload = {}) {
    const player = find(clientId);
    if (!player) return fail("seatFirst");
    const type = payload && payload.type;
    if (type === "continue") {
      if (table.phase !== "result") return fail("notNow");
      if (clientId !== table.revealerId && clientId !== table.hostId) return fail("notYourTurn");
      advance();
      return { ok: true };
    }
    if (player.status !== "playing") return fail("notPlaying");
    let out;
    if (type === "place") out = place(player, payload.card);
    else if (type === "add") out = add(player, payload.card);
    else if (type === "bid") out = bid(player, payload.amount);
    else if (type === "pass") out = pass(player);
    else if (type === "reveal") out = reveal(player, payload.playerId);
    else out = fail("unknownAct");
    if (out.ok) emit();
    return out;
  }

  function setUrls(urls) {
    table.urls = urls;
  }

  function stackView(player, clientId) {
    const showAll = table.phase === "result" || table.phase === "gameEnd";
    return player.stack.map((card, index) => ({
      revealed: !!player.revealed[index],
      card: player.revealed[index] || (showAll && player.id === clientId) ? card : null,
      first: index === 0,
    }));
  }

  function view(clientId) {
    const me = find(clientId);
    const live = inRound();
    const onTable = cardsOnTable();
    const myHand = me ? { O: me.hand.filter((c) => c === "O").length, K: me.hand.filter((c) => c === "K").length } : null;
    let revealInfo = null;
    if (table.phase === "reveal" || table.phase === "result") {
      const revealer = find(table.revealerId);
      revealInfo = {
        revealerId: table.revealerId,
        found: table.found,
        need: table.bid ? table.bid.amount : 0,
        ownFirstDone: !!table.ownDone,
        targets:
          table.phase === "reveal" && revealer
            ? table.ownDone
              ? live.filter((player) => topHidden(player) >= 0).map((player) => player.id)
              : [revealer.id]
            : [],
      };
    }
    const result = table.result
      ? {
          ...table.result,
          lostCard:
            table.result.type === "hit" && clientId === table.result.revealerId && me && me.lost
              ? me.lost.card
              : null,
        }
      : null;
    let summary = null;
    if (table.summary) {
      summary = {
        ...table.summary,
        history: table.history.map((entry) => ({ ...entry, points: { ...entry.points } })),
        awards: buildAwards(table.gameStats),
        night: buildAwards(table.nightStats),
        personal: me ? personal(table.gameStats, me.id) : null,
        nightPersonal: me ? personal(table.nightStats, me.id) : null,
      };
    }
    return {
      game: "minefield",
      urls: table.urls,
      phase: table.phase,
      settings: { ...table.settings },
      gameNumber: table.gameNumber,
      round: table.round,
      starterId: table.starterId,
      turnId: table.turnId,
      bid: table.bid ? { ...table.bid } : null,
      cardsOnTable: onTable,
      maxBid: onTable,
      minBid: table.bid ? table.bid.amount + 1 : 1,
      reveal: revealInfo,
      result,
      summary,
      notice: table.notice,
      myHand,
      myStack: me ? me.stack.slice() : [],
      players: players.map((player) => ({
        id: player.id,
        nick: player.nick,
        connected: player.connected,
        status: player.status,
        points: player.points,
        wins: player.wins,
        owed: player.owed,
        cards: player.hand.length + player.stack.length,
        handCount: player.hand.length,
        stack: stackView(player, clientId),
        placed: player.stack.length > 0,
        passed: !!player.passed,
        turn: player.id === table.turnId,
        starter: player.id === table.starterId,
        ready: !!player.ready,
      })),
      ready:
        table.phase === "gameEnd"
          ? { count: players.filter((p) => p.ready).length, total: players.length, mine: !!(me && me.ready) }
          : null,
      host: {
        start: table.phase === "lobby" && players.length >= minPlayers,
        minPlayers,
        next: table.phase === "gameEnd" || table.phase === "result",
        skip: ["place", "build", "bid", "reveal", "result"].includes(table.phase),
        settings: table.phase === "lobby" || table.phase === "gameEnd",
        reorder: true,
      },
      you: {
        id: me ? me.id : null,
        isHost: clientId === table.hostId,
        seated: !!me,
        nick: me ? me.nick : null,
        playing: !!(me && me.status === "playing"),
      },
    };
  }

  function getStatus() {
    return {
      phase: table.phase,
      playerCount: players.length,
      connectedCount: players.filter((player) => player.connected).length,
    };
  }

  function dispose() {
    stopResultTimer();
  }

  return {
    claimHost,
    join,
    setConnected,
    updateSettings,
    reorder,
    kick,
    start,
    act,
    setReady,
    nextHand,
    skip,
    setUrls,
    view,
    getStatus,
    dispose,
    advanceNow: advance,
  };
}

module.exports = { createMinefield, MAX_PLAYERS, MIN_PLAYERS, START_HAND };

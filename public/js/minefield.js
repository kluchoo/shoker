// Pole minowe: widok w przeglądarce. Czyste funkcje HTML + mały stan UI (wybrana karta, szkic stawki).
// client.js woła minefieldHtml(), gdy state.game === "minefield", i przekazuje kliknięcia data-act="mf*".
import { esc, drinkNumber } from "./format.js";
import { getLocale } from "./i18n.js";
import { inApp } from "./app-bridge.js";
import { avatarHtml, icon } from "./ui.js";
import * as fx from "./minefield-fx.js";

// Kolory linii na wykresie: po kolejności przy stole, żeby się nie powtarzały.
const LINE_COLORS = ["#f4c56a", "#5aa9e6", "#b48cf0", "#f29ac0", "#7cc4a4", "#f29a7a", "#7fd0e0", "#e8e3d6"];

const STRINGS = {
  pl: {
    title: "Pole minowe",
    round: "Runda {n}",
    target: "do {n} pkt",
    host: "Host",
    guest: "Gość",
    atTable: "Przy stole: {n}",
    order: "Kolejność przy stole",
    you: "Ty",
    present: "jest",
    offline: "rozłączony",
    wins: "wygrane: {n}",
    drank: "wypił {n}",
    settings: "Ustawienia",
    setTarget: "Gra do",
    setHit: "Za trafiony Kieliszek",
    setLose: "Za przegraną grę",
    pts: "{n} pkt",
    glasses: "{n} kiel.",
    start: "Zaczynamy",
    needPlayers: "Potrzeba co najmniej {n} graczy.",
    waitStart: "Czekamy, aż host zacznie grę.",
    seatToo: "Usiądź też",
    seatNick: "Twój nick",
    rulesHead: "Jak się gra",
    rules:
      "Każdy ma 3 Ogórki i 2 Kieliszki. Wszyscy kładą kartę zakrytą, potem po kolei dokładacie albo ktoś licytuje, ile Ogórków odkryje. Kto wygra licytację, odkrywa: najpierw wierzchnią kartę ze swojego stosu, potem dowolne stosy. Trafisz Kieliszek, to pijesz i tracisz losową kartę.",
    placeKicker: "Wszyscy naraz",
    firstCard: "Pierwsza karta",
    placeTitle: "Którą kartę kładziesz?",
    placeHint: "Runda rusza, gdy położą wszyscy. Jeśli wygrasz licytację, zaczynasz odkrywanie od swojego stosu.",
    placeBtn: "Połóż {card} zakryty",
    placed: "Położone",
    waitingFor: "Czekamy na: {names}",
    choosing: "wybiera…",
    ready: "gotowe",
    yourMove: "Twój ruch",
    buildTitle: "Dokładasz czy licytujesz?",
    onTable: "Na stole",
    cardsN: "{n} kart",
    maxBid: "Maks. stawka",
    ogorkiN: "{n} Ogórków",
    addBtn: "Dołóż",
    addSub: "{card} na stos",
    bidBtn: "Licytuj",
    bidFrom: "od {n} Ogórka",
    noCards: "Nie masz kart w ręce, musisz licytować.",
    yourHand: "Twoja ręka · {n}",
    pickCard: "wybierz kartę",
    decides: "{nick} decyduje",
    decidesHint: "Dokłada kartę albo zaczyna licytację.",
    bidKicker: "{nick} obstawił {n}",
    bidTitle: "Podbijasz?",
    bidHint: "Jeśli wygrasz, musisz odkryć tyle Ogórków bez trafienia Kieliszka.",
    openTitle: "Ile Ogórków odkryjesz?",
    openHint: "Od teraz nikt nie dokłada kart. Inni mogą tylko podbić albo spasować.",
    pass: "Pas",
    passSub: "nie ryzykujesz",
    raiseTo: "Podbij do {n}",
    bidOpen: "Obstaw {n}",
    back: "Wróć",
    less: "Mniej",
    more: "Więcej",
    ogorki: "Ogórki · maks. {n}",
    stake: "stawka {n}",
    passed: "pas",
    waits: "czeka",
    lead: "prowadzi · {n}",
    raiseWait: "Teraz {nick}: podbija albo pasuje.",
    youPassed: "Spasowałeś. Patrzysz, kto wygra licytację.",
    revealYou: "Odkrywasz",
    revealOther: "{nick} odkrywa",
    progress: "{a} z {b} Ogórków",
    ifDone: "+{n} pkt, jeśli dojdziesz",
    ifDoneOther: "+{n} pkt dla {nick}",
    tapOwn: "Najpierw odkryj kartę ze swojego stosu.",
    tapAny: "Stuknij dowolny stos, żeby odkryć jego wierzchnią kartę.",
    tap: "stuknij",
    firstDone: "własna karta ✓",
    hidden: "{n} zakr.",
    success: "{nick} +{n} pkt",
    successHint: "Same Ogórki. Brawo!",
    hitYou: "Pijesz!",
    hitOther: "{nick} pije!",
    hitKicker: "Trafiony · Kieliszek gracza {owner}",
    hitSelf: "Trafiony · własny Kieliszek",
    hitChip: "{n} · 0 pkt w tej rundzie",
    lostHead: "Mistrz Gry zabiera losową kartę",
    lostLeft: "Zostaje ci {n}. Bez kart odpadasz do końca gry.",
    lostOut: "To była twoja ostatnia karta. Odpadasz do końca gry.",
    lostCard: "Straciłeś: {card}. Inni nie widzą, którą kartę.",
    lostOther: "{nick} traci losową kartę.",
    drunk: "Wypite",
    next: "Dalej",
    skip: "Pomiń gracza",
    out: "Nie masz już kart. Oglądasz do końca tej gry.",
    waitingNext: "Dołączysz od następnej rundy.",
    winTitle: "{nick} zdobywa szczyt!",
    winLast: "{nick} zostaje ostatni z kartami!",
    gameKicker: "Gra {g} · {r}",
    othersDrink: "Reszta pije: {n}",
    climb: "Droga na szczyt",
    climbHint: "Czerwona kropka: trafiony Kieliszek.",
    yourGame: "Twoja gra",
    nemesis: "Najczęściej skuwał cię {nick} ({n}×).",
    victim: "Twoja ofiara: {nick} ({n}×).",
    accuracy: "Skuteczność: {a} z {b} odkryć.",
    noReveals: "Nie odkrywałeś w tej grze.",
    aBest: "Najodważniejsza licytacja",
    aBestV: "{n} Ogórków za jednym razem",
    aWorst: "Największa wpadka",
    aWorstV: "stawka {n}, Kieliszek: {owner}",
    aBait: "Nieudany bait",
    aBaitV: "własny Kieliszek {n}×",
    aDrinks: "Najwięcej wypitych",
    aDrinksV: "{n} kiel.",
    aSaper: "Saper",
    aSaperV: "{n} odkrytych Ogórków",
    aCoward: "Tchórz",
    aCowardV: "{n} pasów",
    nightWins: "Wygrane gry tego wieczoru",
    gameStats: "Ta gra",
    nightStats: "Cały wieczór",
    nextGame: "Następna gra",
    imReady: "Gotowy",
    readyCount: "Gotowi: {a}/{b}",
    readyWait: "Czekamy na resztę ({a}/{b})",
    rounds: "{n} rund",
    bnBid: "Licytacja!",
    bnReveal: "Odkrywanie!",
    boom: "BUM!",
    risk: "Ryzyko",
    card_O: "Ogórek",
    card_K: "Kieliszek",
    cardAcc_O: "Ogórka",
    cardAcc_K: "Kieliszek",
  },
  en: {
    title: "Minefield",
    round: "Round {n}",
    target: "to {n} pts",
    host: "Host",
    guest: "Guest",
    atTable: "At the table: {n}",
    order: "Seating order",
    you: "You",
    present: "here",
    offline: "offline",
    wins: "wins: {n}",
    drank: "drank {n}",
    settings: "Settings",
    setTarget: "Play to",
    setHit: "Hit a Shot glass",
    setLose: "Lose a game",
    pts: "{n} pts",
    glasses: "{n} shots",
    start: "Start",
    needPlayers: "You need at least {n} players.",
    waitStart: "Waiting for the host to start.",
    seatToo: "Sit down too",
    seatNick: "Your nick",
    rulesHead: "How to play",
    rules:
      "Everyone has 3 Pickles and 2 Shot glasses. All place a card face down, then in turn you add a card or someone bids how many Pickles they can reveal. The highest bidder reveals: the top card of their own stack first, then any stacks. Hit a Shot glass and you drink and lose a random card.",
    placeKicker: "Everyone at once",
    firstCard: "First card",
    placeTitle: "Which card do you place?",
    placeHint: "The round starts when everyone has placed. If you win the bid, you start revealing from your own stack.",
    placeBtn: "Place {card} face down",
    placed: "Placed",
    waitingFor: "Waiting for: {names}",
    choosing: "choosing…",
    ready: "ready",
    yourMove: "Your move",
    buildTitle: "Add a card or bid?",
    onTable: "On the table",
    cardsN: "{n} cards",
    maxBid: "Max bid",
    ogorkiN: "{n} Pickles",
    addBtn: "Add",
    addSub: "{card} to your stack",
    bidBtn: "Bid",
    bidFrom: "from {n} Pickle",
    noCards: "No cards in hand, you must bid.",
    yourHand: "Your hand · {n}",
    pickCard: "pick a card",
    decides: "{nick} decides",
    decidesHint: "Adds a card or starts the bidding.",
    bidKicker: "{nick} bid {n}",
    bidTitle: "Raise?",
    bidHint: "If you win, you must reveal that many Pickles without hitting a Shot glass.",
    openTitle: "How many Pickles will you reveal?",
    openHint: "From now on nobody adds cards. Others can only raise or pass.",
    pass: "Pass",
    passSub: "no risk",
    raiseTo: "Raise to {n}",
    bidOpen: "Bid {n}",
    back: "Back",
    less: "Less",
    more: "More",
    ogorki: "Pickles · max {n}",
    stake: "bid {n}",
    passed: "pass",
    waits: "waits",
    lead: "leads · {n}",
    raiseWait: "Now {nick}: raise or pass.",
    youPassed: "You passed. Watch who wins the bid.",
    revealYou: "You reveal",
    revealOther: "{nick} reveals",
    progress: "{a} of {b} Pickles",
    ifDone: "+{n} pts if you make it",
    ifDoneOther: "+{n} pts for {nick}",
    tapOwn: "First reveal a card from your own stack.",
    tapAny: "Tap any stack to reveal its top card.",
    tap: "tap",
    firstDone: "own card ✓",
    hidden: "{n} hidden",
    success: "{nick} +{n} pts",
    successHint: "All Pickles. Nice!",
    hitYou: "Drink!",
    hitOther: "{nick} drinks!",
    hitKicker: "Hit · {owner}'s Shot glass",
    hitSelf: "Hit · own Shot glass",
    hitChip: "{n} · 0 pts this round",
    lostHead: "The Game Master takes a random card",
    lostLeft: "You have {n} left. With no cards you are out for this game.",
    lostOut: "That was your last card. You are out for this game.",
    lostCard: "You lost: {card}. Others don't see which.",
    lostOther: "{nick} loses a random card.",
    drunk: "Done",
    next: "Next",
    skip: "Skip player",
    out: "You have no cards left. Watching until this game ends.",
    waitingNext: "You join from the next round.",
    winTitle: "{nick} reaches the summit!",
    winLast: "{nick} is the last one with cards!",
    gameKicker: "Game {g} · {r}",
    othersDrink: "Everyone else drinks: {n}",
    climb: "Road to the summit",
    climbHint: "Red dot: a Shot glass was hit.",
    yourGame: "Your game",
    nemesis: "{nick} got you most often ({n}×).",
    victim: "Your victim: {nick} ({n}×).",
    accuracy: "Accuracy: {a} of {b} reveals.",
    noReveals: "You did not reveal this game.",
    aBest: "Boldest bid",
    aBestV: "{n} Pickles in one go",
    aWorst: "Biggest fail",
    aWorstV: "bid {n}, glass of {owner}",
    aBait: "Failed bait",
    aBaitV: "own Shot glass {n}×",
    aDrinks: "Most drinks",
    aDrinksV: "{n} shots",
    aSaper: "Sapper",
    aSaperV: "{n} Pickles revealed",
    aCoward: "Chicken",
    aCowardV: "{n} passes",
    nightWins: "Games won tonight",
    gameStats: "This game",
    nightStats: "Whole night",
    nextGame: "Next game",
    imReady: "Ready",
    readyCount: "Ready: {a}/{b}",
    readyWait: "Waiting for others ({a}/{b})",
    rounds: "{n} rounds",
    bnBid: "Bidding!",
    bnReveal: "Reveal!",
    boom: "BOOM!",
    risk: "Risk",
    card_O: "Pickle",
    card_K: "Shot glass",
    cardAcc_O: "a Pickle",
    cardAcc_K: "a Shot glass",
  },
};

// Polskie liczebniki: 1 karta, 2–4 karty, 5+ kart.
const PL_PLURAL = {
  cardsN: ["{n} karta", "{n} karty", "{n} kart"],
  ogorkiN: ["{n} Ogórek", "{n} Ogórki", "{n} Ogórków"],
  aBestV: ["{n} Ogórek za jednym razem", "{n} Ogórki za jednym razem", "{n} Ogórków za jednym razem"],
  aSaperV: ["{n} odkryty Ogórek", "{n} odkryte Ogórki", "{n} odkrytych Ogórków"],
  aCowardV: ["{n} pas", "{n} pasy", "{n} pasów"],
  rounds: ["{n} runda", "{n} rundy", "{n} rund"],
  progress: ["{a} z {b} Ogórka", "{a} z {b} Ogórków", "{a} z {b} Ogórków"],
  yourHand: ["Twoja ręka · {n} karta", "Twoja ręka · {n} karty", "Twoja ręka · {n} kart"],
  lostLeft: [
    "Zostaje ci {n} karta. Bez kart odpadasz do końca gry.",
    "Zostają ci {n} karty. Bez kart odpadasz do końca gry.",
    "Zostaje ci {n} kart. Bez kart odpadasz do końca gry.",
  ],
};

function plForm(n) {
  const v = Math.abs(Number(n));
  if (v === 1) return 0;
  if (v % 10 >= 2 && v % 10 <= 4 && (v % 100 < 10 || v % 100 >= 20)) return 1;
  return 2;
}

function s(key, params) {
  const table = STRINGS[getLocale()] || STRINGS.pl;
  let text = table[key] != null ? table[key] : STRINGS.pl[key] != null ? STRINGS.pl[key] : key;
  if (getLocale() === "pl" && PL_PLURAL[key] && params) {
    const n = params.n != null ? params.n : params.b;
    text = PL_PLURAL[key][plForm(n)];
  }
  if (params) text = text.replace(/\{(\w+)\}/g, (_m, name) => (params[name] != null ? params[name] : ""));
  return text;
}

// Arkusz stylów gry ładujemy raz, bez zmian w index.html.
(function loadStyles() {
  if (typeof document === "undefined" || document.getElementById("mf-css")) return;
  const link = document.createElement("link");
  link.id = "mf-css";
  link.rel = "stylesheet";
  link.href = "/minefield.css";
  document.head.appendChild(link);
})();

// ---------- Karty (te same rysunki co w makietach) ----------

export function mfCardSvg(kind, label = true) {
  if (kind === "O") {
    return `<svg class="mf-svg" viewBox="0 0 100 140" role="img" aria-label="${esc(s("card_O"))}">
      <rect x=".75" y=".75" width="98.5" height="138.5" rx="9" fill="#fbf8f2" stroke="#d9d2c3" stroke-width="1.5"/>
      <rect x="4" y="4" width="92" height="132" rx="6.5" fill="none" stroke="#2f7d4f" stroke-opacity=".18"/>
      <text x="9" y="19" font-size="13" font-weight="700" fill="#2f7d4f" font-family="Space Grotesk, Inter, sans-serif">+1</text>
      <g transform="rotate(-28 50 66)">
        <rect x="35" y="28" width="30" height="78" rx="15" fill="#5c9a45" stroke="#2c5a26" stroke-width="2.5"/>
        <circle cx="43" cy="44" r="2.6" fill="#3f7a33"/><circle cx="56" cy="54" r="2.6" fill="#3f7a33"/>
        <circle cx="44" cy="68" r="2.6" fill="#3f7a33"/><circle cx="57" cy="80" r="2.6" fill="#3f7a33"/><circle cx="45" cy="92" r="2.6" fill="#3f7a33"/>
        <path d="M40 40Q38 66 42 96" stroke="#a9d68e" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="M50 28Q52 20 57 18" stroke="#2c5a26" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
      ${label ? `<text x="50" y="126" font-size="10" font-weight="700" fill="#2f7d4f" text-anchor="middle" letter-spacing="1.5" font-family="Space Grotesk, Inter, sans-serif">${esc(s("card_O").toUpperCase())}</text>` : ""}
    </svg>`;
  }
  if (kind === "K") {
    return `<svg class="mf-svg" viewBox="0 0 100 140" role="img" aria-label="${esc(s("card_K"))}">
      <rect x=".75" y=".75" width="98.5" height="138.5" rx="9" fill="#fbf8f2" stroke="#d9d2c3" stroke-width="1.5"/>
      <rect x="4" y="4" width="92" height="132" rx="6.5" fill="none" stroke="#c93a26" stroke-opacity=".2"/>
      <text x="9" y="19" font-size="13" font-weight="700" fill="#c93a26" font-family="Space Grotesk, Inter, sans-serif">!</text>
      <path d="M28 32H72L65 100H35Z" fill="#eef1f4" stroke="#1d2029" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M31 56H69L65 100H35Z" fill="#e2553f"/><path d="M31 56H69" stroke="#f28b7e" stroke-width="2"/>
      <rect x="32" y="100" width="36" height="7" rx="2" fill="#1d2029"/>
      <path d="M36 38L40 92" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      <circle cx="54" cy="72" r="2" fill="#ffd2c9"/><circle cx="60" cy="84" r="1.6" fill="#ffd2c9"/><circle cx="48" cy="88" r="1.4" fill="#ffd2c9"/>
      ${label ? `<text x="50" y="126" font-size="10" font-weight="700" fill="#c93a26" text-anchor="middle" letter-spacing="1.5" font-family="Space Grotesk, Inter, sans-serif">${esc(s("card_K").toUpperCase())}</text>` : ""}
    </svg>`;
  }
  return `<span class="mf-back" aria-hidden="true"></span>`;
}

// Chipy z ustawieniami stołu na ekranie dołączania (menu.js), zamiast pól pokera.
export function mfChipsHtml(state) {
  const set = state.settings || {};
  return `
    <span class="chip gold">${esc(s("target", { n: set.target }))}</span>
    <span class="chip">${esc(`${s("setHit")}: ${s("glasses", { n: drinkNumber(set.hitDrinks) })}`)}</span>
    <span class="chip">${esc(`${s("setLose")}: ${s("glasses", { n: drinkNumber(set.loseDrinks) })}`)}</span>
  `;
}

// ---------- Stan UI (lokalny, nie z serwera) ----------

const ui = { selected: null, bidDraft: null, bidOpen: false, key: "", tab: "game", bump: false, beam: null };

function resetUiIfNeeded(state) {
  const key = `${state.gameNumber}|${state.round}|${state.phase}|${state.turnId}|${state.bid ? state.bid.amount : 0}`;
  if (key !== ui.key) {
    ui.key = key;
    ui.bidOpen = false;
    ui.bidDraft = null;
    if (state.phase !== "place" && state.phase !== "build") ui.selected = null;
  }
}

function nickOf(state, id) {
  const player = state.players.find((item) => item.id === id);
  return player ? player.nick : "?";
}

function defaultCard(state) {
  const hand = state.myHand || { O: 0, K: 0 };
  if (ui.selected && hand[ui.selected] > 0) return ui.selected;
  return hand.O > 0 ? "O" : hand.K > 0 ? "K" : null;
}

function bidValue(state) {
  const min = state.minBid;
  const max = state.maxBid;
  const value = ui.bidDraft == null ? min : ui.bidDraft;
  return Math.max(min, Math.min(max, value));
}

// Samo słowo z odmienionego liczebnika: "3 Ogórki" -> "Ogórki".
function wordOf(key, n) {
  return s(key, { n }).replace(String(n), "").trim();
}

// ---------- Co się zmieniło od ostatniego stanu (tylko do efektów, logika jest na serwerze) ----------

let prev = null;
const NO_FRESH = { first: false, round: false, phase: false, bid: false, result: false, drops: new Set(), opens: new Set() };
let fr = NO_FRESH;

function snapshot(state) {
  const stacks = {};
  const shown = {};
  const passed = {};
  state.players.forEach((p) => {
    stacks[p.id] = p.stack.length;
    shown[p.id] = p.stack.map((card, i) => (card.revealed ? i : -1)).filter((i) => i >= 0);
    passed[p.id] = !!p.passed;
  });
  return { g: state.gameNumber, r: state.round, phase: state.phase, bid: state.bid ? state.bid.amount : 0, stacks, shown, passed };
}

function detect(state) {
  const now = snapshot(state);
  const old = prev;
  prev = now;
  const fresh = { first: !old, round: false, phase: false, bid: false, result: false, drops: new Set(), opens: new Set() };
  const events = [];
  if (!old) {
    fresh.round = true;
    fresh.phase = true;
    return { fresh, events };
  }
  const sameRound = old.g === now.g && old.r === now.r;
  if (!sameRound) fresh.round = true;
  if (!sameRound || old.phase !== now.phase) {
    fresh.phase = true;
    fresh.result = now.phase === "result";
    events.push({ type: "phase", from: old.phase });
  }
  if (!sameRound) return { fresh, events };
  state.players.forEach((p) => {
    if (now.stacks[p.id] > (old.stacks[p.id] || 0) && (now.phase === "place" || now.phase === "build" || now.phase === "bid")) {
      fresh.drops.add(p.id);
      events.push({ type: "drop", id: p.id });
    }
    const before = old.shown[p.id] || [];
    now.shown[p.id].forEach((index) => {
      if (before.includes(index)) return;
      fresh.opens.add(`${p.id}|${index}`);
      events.push({ type: "open", id: p.id, kind: p.stack[index].card });
    });
    if (now.passed[p.id] && !old.passed[p.id]) events.push({ type: "pass", id: p.id });
  });
  if (now.bid > old.bid && state.bid) {
    fresh.bid = true;
    events.push({ type: "bid", id: state.bid.playerId, amount: state.bid.amount });
  }
  return { fresh, events };
}

function later(ms, fn) {
  setTimeout(fn, ms);
}

function playEvents(events, state, clientId) {
  events.forEach((event) => {
    if (event.type === "phase") {
      if (state.phase === "place") {
        fx.banner(s("round", { n: state.round }), "gold", s("firstCard"));
        fx.sfx.whoosh();
      } else if (state.phase === "bid" && state.bid) {
        fx.banner(s("bnBid"), "hot", `${nickOf(state, state.bid.playerId)} · ${s("ogorkiN", { n: state.bid.amount })}`);
        fx.sfx.whoosh();
      } else if (state.phase === "reveal" && state.reveal) {
        const mine = state.reveal.revealerId === clientId;
        fx.banner(s("bnReveal"), "lime", mine ? s("revealYou") : s("revealOther", { nick: nickOf(state, state.reveal.revealerId) }));
        fx.sfx.whoosh();
      } else if (state.phase === "result" && state.result && state.result.type === "success") {
        later(700, () => {
          fx.confetti();
          fx.sfx.win();
          fx.buzz([30, 40, 30, 40, 80]);
        });
      } else if (state.phase === "result" && state.result) {
        later(1000, () => fx.shake(false));
      } else if (state.phase === "gameEnd") {
        fx.sfx.fanfare();
        fx.confetti(140);
        later(500, () => fx.fireworks(8));
      }
    } else if (event.type === "drop") {
      const at = fx.seatPoint(event.id);
      later(260, () => {
        fx.dust(at.x, at.y);
        fx.sfx.drop();
      });
    } else if (event.type === "open") {
      const at = fx.seatPoint(event.id);
      fx.sfx.flip();
      if (event.kind === "K") {
        later(330, () => {
          fx.explosion(at.x, at.y);
          fx.flash("red");
          fx.shake(true);
          fx.sfx.boom();
          fx.buzz([80, 40, 260]);
          fx.floatText(at.x, at.y - 30, s("boom"), "hot big");
        });
      } else {
        const found = state.reveal ? state.reveal.found : 1;
        const last = state.phase === "result";
        later(300, () => {
          fx.pickleBurst(at.x, at.y, last ? 1.5 : 1);
          fx.sfx.ding(found);
          fx.buzz(18);
          fx.floatText(at.x, at.y - 30, "+1", "lime");
        });
      }
    } else if (event.type === "bid") {
      const at = fx.seatPoint(event.id);
      fx.floatText(at.x, at.y - 34, `${event.amount}!`, "gold");
      fx.sfx.bid(event.amount);
    } else if (event.type === "pass") {
      const at = fx.seatPoint(event.id);
      fx.floatText(at.x, at.y - 34, s("passed").toUpperCase(), "mute");
      fx.sfx.pass();
    }
  });
}

// ---------- Kliknięcia ----------

// Zwraca true, gdy kliknięcie było nasze. emit(event, payload) wysyła do serwera, rerender() odświeża widok.
export function minefieldClick(button, state, { emit, rerender }) {
  const act = button.dataset.act;
  if (!act || !act.startsWith("mf")) return false;
  fx.unlock();
  if (act === "mf-pick") {
    ui.selected = button.dataset.card;
    fx.sfx.tick(button.dataset.card === "K" ? 0 : 3);
    rerender();
  } else if (act === "mf-bid-open") {
    ui.bidOpen = true;
    ui.bidDraft = state.minBid;
    ui.bump = true;
    fx.sfx.tick(2);
    rerender();
  } else if (act === "mf-bid-close") {
    ui.bidOpen = false;
    rerender();
  } else if (act === "mf-step") {
    ui.bidDraft = bidValue(state) + Number(button.dataset.dir || 0);
    ui.bump = true;
    fx.sfx.tick(bidValue(state));
    rerender();
  } else if (act === "mf-tab") {
    ui.tab = button.dataset.tab === "night" ? "night" : "game";
    rerender();
  } else if (act === "mf-set") {
    const field = button.dataset.field;
    const step = Number(button.dataset.step || 1);
    const settings = { ...state.settings };
    settings[field] = Math.round((Number(settings[field]) + step) * 2) / 2;
    emit("settings", settings);
  } else if (act === "mf") {
    const type = button.dataset.type;
    const payload = { type };
    if (type === "place" || type === "add") payload.card = defaultCard(state);
    if (type === "bid") payload.amount = bidValue(state);
    if (type === "reveal") payload.playerId = button.dataset.id;
    emit("mf", payload);
  }
  return true;
}

// ---------- Widoki ----------

export function minefieldHtml(state, clientId, opts = {}) {
  resetUiIfNeeded(state);
  const change = detect(state);
  fr = change.fresh;
  let html;
  if (state.phase === "lobby") html = lobbyHtml(state, clientId, opts);
  else if (state.phase === "gameEnd") html = summaryHtml(state, clientId);
  else html = tableHtml(state, clientId);
  fr = NO_FRESH;
  ui.bump = false;
  if (typeof requestAnimationFrame === "function") {
    // Po podmianie HTML: wyrównaj zapętlone animacje i odpal efekty w miejscach graczy.
    requestAnimationFrame(() => {
      fx.syncLoops();
      if (change.events.length) playEvents(change.events, state, clientId);
    });
  }
  return html;
}

function bgHtml() {
  return `<div class="mf-bg" aria-hidden="true"><i class="mf-bg-grid"></i><i class="mf-bg-glow"></i><i class="mf-bg-vig"></i></div>`;
}

function shareHtml(state, shareIndex) {
  if (!state.urls || !state.urls.length) return "";
  const item = state.urls[Math.min(shareIndex || 0, state.urls.length - 1)];
  const label = item.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `
    <div class="share-card">
      ${item.qr ? `<span class="share-qr"><img alt="QR" src="${item.qr}" /></span>` : ""}
      <div class="share-main">
        <small>${esc(s("title"))}${state.room ? ` · ${esc(state.room.id)}` : ""}</small>
        <a class="share-url" href="${esc(item.url)}">${esc(label)}</a>
        <div class="share-actions">
          ${inApp ? `<button type="button" data-act="app-share" data-url="${esc(item.url)}">Wyślij</button>` : ""}
          <button type="button" data-act="copy" data-url="${esc(item.url)}">Kopiuj</button>
          ${state.urls.length > 1 ? `<button type="button" data-act="share-next">Inny adres</button>` : ""}
        </div>
      </div>
    </div>`;
}

function settingRow(label, field, value, text, step) {
  return `
    <div class="mf-set">
      <span>${esc(label)}</span>
      <div class="mf-set-ctl">
        <button class="mf-mini" type="button" data-act="mf-set" data-field="${field}" data-step="${-step}" aria-label="${esc(s("less"))}">−</button>
        <b>${esc(text)}</b>
        <button class="mf-mini" type="button" data-act="mf-set" data-field="${field}" data-step="${step}" aria-label="${esc(s("more"))}">+</button>
      </div>
    </div>`;
}

function lobbyHtml(state, clientId, opts) {
  const host = state.you.isHost;
  const set = state.settings;
  const people = state.players
    .map((player, index) => {
      const bits = [];
      if (player.id === clientId) bits.push(s("you"));
      bits.push(player.connected ? s("present") : s("offline"));
      if (player.wins) bits.push(s("wins", { n: player.wins }));
      return `
        <div class="person" style="--k:${index}">
          ${avatarHtml(player)}
          <span class="person-main"><b>${esc(player.nick)}</b><small class="${player.connected ? "" : "off"}">${esc(bits.join(" · "))}</small></span>
          ${player.owed ? `<span class="person-side">${esc(s("drank", { n: drinkNumber(player.owed) }))}</span>` : ""}
          ${
            host
              ? `<span class="person-tools">
                  <button class="tool" type="button" data-act="up" data-id="${esc(player.id)}" aria-label="↑" ${index === 0 ? "disabled" : ""}>${icon("up")}</button>
                  <button class="tool" type="button" data-act="down" data-id="${esc(player.id)}" aria-label="↓" ${index === state.players.length - 1 ? "disabled" : ""}>${icon("down")}</button>
                  ${player.id === clientId ? "" : `<button class="tool danger" type="button" data-act="kick" data-id="${esc(player.id)}" aria-label="✕">${icon("close")}</button>`}
                </span>`
              : ""
          }
        </div>`;
    })
    .join("");
  const tape = `${s("title")} · ${s("card_O")} +1 · ${s("card_K")} ! · `.toUpperCase();
  return `
    <section class="lobby mf mf-lobby${fr.phase ? " is-enter" : ""}">
      ${bgHtml()}
      <div class="mf-logo">
        <span class="mf-logo-cards" aria-hidden="true">${mfCardSvg("O", false)}${mfCardSvg("K", false)}</span>
        <div class="mf-logo-text">
          <p class="kicker gold">${esc(host ? s("host") : s("guest"))}</p>
          <h1 class="mf-logo-title" data-text="${esc(s("title"))}">${esc(s("title"))}</h1>
        </div>
      </div>
      <div class="mf-tape" aria-hidden="true"><span>${esc(tape.repeat(4))}</span></div>
      <div class="lobby-head">
        <h1 class="page-title">${esc(s("atTable", { n: state.players.length }))}</h1>
      </div>
      ${shareHtml(state, opts.shareIndex)}
      <div class="section-head"><h2>${esc(s("order"))}</h2><span>${state.players.length} / 8</span></div>
      <div class="people">${people}</div>
      ${
        host && !state.you.seated
          ? `<form id="seat-form" style="display:grid;gap:8px;margin-top:10px">
              <input id="seat-nick" class="nick" maxlength="16" placeholder="${esc(s("seatNick"))}" />
              <button class="btn ghost small" type="submit">${esc(s("seatToo"))}</button>
            </form>`
          : ""
      }
      <div class="section-head"><h2>${esc(s("settings"))}</h2></div>
      <div class="mf-settings">
        ${
          host
            ? settingRow(s("setTarget"), "target", set.target, s("pts", { n: set.target }), 1) +
              settingRow(s("setHit"), "hitDrinks", set.hitDrinks, s("glasses", { n: drinkNumber(set.hitDrinks) }), 0.5) +
              settingRow(s("setLose"), "loseDrinks", set.loseDrinks, s("glasses", { n: drinkNumber(set.loseDrinks) }), 0.5)
            : `<div class="mf-set"><span>${esc(s("setTarget"))}</span><b>${esc(s("pts", { n: set.target }))}</b></div>
               <div class="mf-set"><span>${esc(s("setHit"))}</span><b>${esc(s("glasses", { n: drinkNumber(set.hitDrinks) }))}</b></div>
               <div class="mf-set"><span>${esc(s("setLose"))}</span><b>${esc(s("glasses", { n: drinkNumber(set.loseDrinks) }))}</b></div>`
        }
      </div>
      <details class="mf-rules"><summary>${esc(s("rulesHead"))}</summary><p>${esc(s("rules"))}</p></details>
      <div class="cta">
        ${
          host
            ? `<button class="btn solid mf-go" type="button" data-act="start" ${state.host.start ? "" : "disabled"}>${esc(s("start"))}${icon("next")}</button>
               ${state.host.start ? "" : `<p class="hint">${esc(s("needPlayers", { n: state.host.minPlayers || 3 }))}</p>`}`
            : `<p class="hint mf-waitline">${esc(s("waitStart"))}</p>`
        }
      </div>
    </section>`;
}

function stackHtml(state, player) {
  const cards = player.stack || [];
  const shown = cards.slice(-5);
  const offset = cards.length - shown.length;
  const items = shown
    .map((card, i) => {
      const index = offset + i;
      const style = `--i:${i}`;
      const drop = fr.drops.has(player.id) && index === cards.length - 1 ? " is-drop" : "";
      if (card.card) {
        // Obrót karty animujemy tylko wtedy, gdy właśnie ją odkryto.
        const fresh = card.revealed && fr.opens.has(`${player.id}|${index}`);
        return `<span class="mf-pc face ${card.card === "K" ? "is-k" : "is-o"}${fresh ? " is-open" : ""}" style="${style}">${mfCardSvg(card.card, false)}</span>`;
      }
      return `<span class="mf-pc back${index === 0 ? " first" : ""}${drop}" style="${style}"></span>`;
    })
    .join("");
  return `<span class="mf-stack" style="--n:${shown.length}">${items || `<span class="mf-slot"></span>`}</span>`;
}

// Gracze siedzą na elipsie; ty zawsze na dole, reszta po kolei zgodnie z ruchem wskazówek zegara.
function seatsHtml(state, clientId, mode) {
  const seated = state.players.filter((player) => player.status === "playing" || player.status === "out");
  const n = seated.length || 1;
  const mine = Math.max(0, seated.findIndex((player) => player.id === clientId));
  const target = Math.max(1, state.settings.target);
  let turnAngle = null;
  const html = seated
    .map((player, i) => {
      const k = (i - mine + n) % n;
      const angle = 90 + (k * 360) / n;
      const rad = (angle * Math.PI) / 180;
      const me = player.id === clientId;
      let line = "";
      let tone = "";
      const classes = ["mf-seat"];
      if (me) classes.push("is-me");
      if (player.status === "out") {
        classes.push("is-out");
        line = "✕";
      } else if (state.phase === "place") {
        line = player.placed ? s("ready") : s("choosing");
        tone = player.placed ? "safe" : "pending";
      } else if (state.phase === "bid") {
        if (player.passed) {
          line = s("passed");
          classes.push("is-passed");
        } else if (state.bid && state.bid.playerId === player.id) {
          line = s("lead", { n: state.bid.amount });
          tone = "strong";
          classes.push("is-lead");
        } else line = s("waits");
      } else if ((state.phase === "reveal" || state.phase === "result") && state.reveal) {
        const hidden = player.stack.filter((card) => !card.revealed).length;
        line = player.id === state.reveal.revealerId && state.reveal.ownFirstDone ? s("firstDone") : s("hidden", { n: hidden });
        if (player.id === state.reveal.revealerId) classes.push("is-revealer");
      } else {
        line = s("cardsN", { n: player.stack.length });
      }
      const turn = player.turn && state.phase !== "result";
      if (turn) {
        classes.push("is-turn");
        turnAngle = angle;
      }
      const isTarget = mode === "reveal" && state.reveal && state.reveal.targets.includes(player.id);
      const canTap = isTarget && state.reveal.revealerId === clientId;
      if (isTarget) classes.push("is-target");
      const style = `--x:${Math.cos(rad).toFixed(4)};--y:${Math.sin(rad).toFixed(4)};--k:${k}`;
      const pct = Math.max(0, Math.min(100, Math.round((player.points / target) * 100)));
      const inner = `
          <span class="mf-halo" aria-hidden="true"></span>
          ${canTap ? `<span class="mf-reticle" aria-hidden="true"><i></i></span>` : ""}
          ${stackHtml(state, player)}
          <span class="mf-plate"><b class="mf-nick">${esc(me ? s("you") : player.nick)}</b><i class="mf-score" title="${esc(s("pts", { n: player.points }))}">${player.points}</i>${player.starter ? '<i class="mf-dot" title="start"></i>' : ""}</span>
          <span class="mf-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
          <small class="mf-status ${tone}">${esc(line)}</small>`;
      if (canTap) {
        return `<button type="button" class="${classes.join(" ")}" style="${style}" data-seat="${esc(player.id)}" data-act="mf" data-type="reveal" data-id="${esc(player.id)}">${inner}<span class="mf-tap">${esc(s("tap"))}</span></button>`;
      }
      return `<div class="${classes.join(" ")}" style="${style}" data-seat="${esc(player.id)}">${inner}</div>`;
    })
    .join("");
  // Snop światła obraca się od poprzedniego gracza do tego, który ma teraz ruch.
  let beam = "";
  if (turnAngle != null) {
    const ang = turnAngle + 90;
    let from = ui.beam == null ? ang - 60 : ui.beam;
    while (from - ang > 180) from -= 360;
    while (ang - from > 180) from += 360;
    beam = `<i class="mf-beam${from !== ang ? " is-move" : ""}" style="--ang:${ang.toFixed(1)}deg;--from:${from.toFixed(1)}deg"></i>`;
    ui.beam = ang;
  }
  return { seats: html, beam, count: n };
}

// Pierścień z segmentów wokół środka stołu: stawka albo postęp odkrywania.
function ringSvg(total, filled, tone) {
  if (!total) return "";
  const R = 46;
  const C = 2 * Math.PI * R;
  const gap = total > 1 ? Math.min(5, (C / total) * 0.3) : 0;
  const seg = C / total - gap;
  const on = [];
  for (let i = 0; i < Math.min(filled, total); i += 1) on.push(`${seg.toFixed(2)} ${gap.toFixed(2)}`);
  return `<svg class="mf-ring ${tone}" viewBox="0 0 100 100" aria-hidden="true">
    <circle class="track" cx="50" cy="50" r="${R}" stroke-dasharray="${seg.toFixed(2)} ${gap.toFixed(2)}"/>
    ${on.length ? `<circle class="fill" cx="50" cy="50" r="${R}" stroke-dasharray="${on.join(" ")} 0 ${C.toFixed(2)}"/>` : ""}
  </svg>`;
}

function riskTone(value, max) {
  const ratio = max ? value / max : 0;
  return ratio > 0.7 ? "hot" : ratio > 0.4 ? "gold" : "lime";
}

function coreHtml({ kicker, tone = "gold", big, label, ring = "", pop = false }) {
  return `<div class="mf-core ${tone}${fr.phase ? " is-enter" : ""}">
    ${ring}
    <div class="mf-core-in">
      ${kicker ? `<p class="mf-core-kicker">${esc(kicker)}</p>` : ""}
      <b class="mf-core-big${pop ? " is-pop" : ""}">${esc(big)}</b>
      ${label ? `<span class="mf-core-label">${esc(label)}</span>` : ""}
    </div>
  </div>`;
}

function arenaHtml(state, clientId, mode, core) {
  const { seats, beam, count } = seatsHtml(state, clientId, mode);
  return `<div class="mf-arena n${count}${mode === "reveal" ? " is-reveal" : ""}${fr.round ? " is-enter" : ""}">
    <div class="mf-disc" aria-hidden="true"><i class="mf-disc-felt"></i><i class="mf-disc-rings"></i><i class="mf-sweep"></i>${beam}</div>
    ${core}
    ${seats}
  </div>`;
}

function handHtml(state, pickable) {
  const hand = state.myHand || { O: 0, K: 0 };
  const chosen = defaultCard(state);
  const cards = [];
  ["O", "K"].forEach((kind) => {
    for (let i = 0; i < hand[kind]; i += 1) cards.push(kind);
  });
  let usedChosen = false;
  const mid = (cards.length - 1) / 2;
  return `<div class="mf-hand${pickable ? " is-pick" : " is-idle"}">
    ${cards
      .map((kind, i) => {
        const on = pickable && !usedChosen && kind === chosen;
        if (on) usedChosen = true;
        // Wachlarz: karty rozchylone i lekko opuszczone na brzegach.
        const style = `--r:${((i - mid) * 7).toFixed(1)}deg;--d:${(Math.abs(i - mid) ** 2 * 3.2).toFixed(1)}px;--k:${i}`;
        return pickable
          ? `<button type="button" class="mf-hc is-${kind.toLowerCase()}${on ? " is-on" : ""}" style="${style}" data-act="mf-pick" data-card="${kind}" aria-pressed="${on}" aria-label="${esc(s(`card_${kind}`))}">${mfCardSvg(kind)}</button>`
          : `<span class="mf-hc is-${kind.toLowerCase()}" style="${style}">${mfCardSvg(kind)}</span>`;
      })
      .join("")}
  </div>`;
}

function headHtml(state, title) {
  return `<header class="mf-hud">
    <span class="mf-hud-round"><small>${esc(wordOf("round", state.round))}</small><b>${state.round}</b></span>
    <div class="mf-hud-title"><p class="kicker">${esc(s("title"))}</p><h1>${esc(title)}</h1></div>
    <span class="mf-hud-target">${esc(s("target", { n: state.settings.target }))}</span>
  </header>`;
}

function hostBar(state) {
  if (!state.you.isHost || !state.host.skip) return "";
  if (state.turnId === state.you.id || (state.phase === "place" && state.you.playing && !state.players.find((p) => p.id === state.you.id)?.placed)) return "";
  if (state.phase === "result") return "";
  return `<div class="mf-hostbar"><button class="btn ghost small" type="button" data-act="skip">${esc(s("skip"))}</button></div>`;
}

function promptHtml(title, hint, tone = "") {
  return `<div class="mf-prompt ${tone}${fr.phase ? " is-enter" : ""}">
    <h2>${esc(title)}</h2>
    ${hint ? `<p class="hint">${esc(hint)}</p>` : ""}
  </div>`;
}

// Licytacja: minus, miernik ryzyka, plus. Sama liczba świeci na środku stołu.
function bidBarHtml(state) {
  const value = bidValue(state);
  const max = state.maxBid;
  const segs = [];
  for (let i = 1; i <= max; i += 1) segs.push(`<i class="${i <= value ? "on" : ""}${i === value ? " top" : ""}"></i>`);
  return `<div class="mf-bidbar ${riskTone(value, max)}">
    <button class="mf-step" type="button" data-act="mf-step" data-dir="-1" aria-label="${esc(s("less"))}" ${value <= state.minBid ? "disabled" : ""}>−</button>
    <div class="mf-risk">
      <div class="mf-risk-top"><span>${esc(s("risk"))}</span><b>${value} / ${max}</b></div>
      <div class="mf-risk-segs">${segs.join("")}</div>
      <small>${esc(s("ogorki", { n: max }))}</small>
    </div>
    <button class="mf-step" type="button" data-act="mf-step" data-dir="1" aria-label="${esc(s("more"))}" ${value >= max ? "disabled" : ""}>+</button>
  </div>`;
}

function dock(inner, size) {
  return { html: `<div class="mf-dock${fr.phase ? " is-enter" : ""}">${inner}</div>`, size };
}

function twoButtons(left, right) {
  return `<div class="mf-two">${left}${right}</div>`;
}

function btn(act, label, sub, kind = "", extra = "") {
  return `<button type="button" class="mf-btn ${kind}" ${act} ${extra}><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</button>`;
}

function tableHtml(state, clientId) {
  const me = state.players.find((player) => player.id === clientId);
  const playing = state.you.playing;
  const myTurn = state.turnId === clientId;
  const live = state.players.filter((p) => p.status === "playing");
  let head = "";
  let core = "";
  let prompt = "";
  let bottom = null;
  let mode = "";
  let over = "";

  if (state.phase === "place") {
    head = headHtml(state, s("firstCard"));
    const done = live.filter((p) => p.placed).length;
    core = coreHtml({
      kicker: s("placeKicker"),
      big: `${done}/${live.length}`,
      label: s("placed"),
      ring: ringSvg(live.length, done, "gold"),
      pop: fr.drops.size > 0,
    });
    if (playing && me && !me.placed) {
      prompt = promptHtml(s("placeTitle"), s("placeHint"));
      const card = defaultCard(state);
      bottom = dock(
        `<div class="mf-dock-row"><span>${esc(s("yourHand", { n: me.cards }))}</span><span>${esc(s("pickCard"))}</span></div>
        ${handHtml(state, true)}
        <button class="btn solid mf-go" type="button" data-act="mf" data-type="place">${esc(s("placeBtn", { card: s(`card_${card}`) }))}</button>`,
        "l"
      );
    } else {
      const waiting = live.filter((p) => !p.placed).map((p) => p.nick);
      prompt = promptHtml(s("waitingFor", { names: waiting.join(", ") }), "", "is-wait");
      if (playing) bottom = dock(`<div class="mf-dock-row"><span>${esc(s("yourHand", { n: me.cards }))}</span></div>${handHtml(state, false)}`, "s");
    }
  } else if (state.phase === "build" || state.phase === "bid") {
    head = headHtml(state, state.phase === "build" ? s("addBtn") : s("bidBtn"));
    const turnNick = nickOf(state, state.turnId);
    const bidding = myTurn && (state.phase === "bid" || ui.bidOpen);
    if (bidding) {
      const value = bidValue(state);
      core = coreHtml({
        kicker: state.phase === "bid" ? s("raiseTo", { n: "" }).trim() : s("bidBtn"),
        tone: riskTone(value, state.maxBid),
        big: String(value),
        label: wordOf("ogorkiN", value),
        ring: ringSvg(state.maxBid, value, riskTone(value, state.maxBid)),
        pop: ui.bump || fr.phase,
      });
      prompt =
        state.phase === "bid"
          ? promptHtml(s("bidTitle"), s("bidKicker", { nick: nickOf(state, state.bid.playerId), n: state.bid.amount }) + ". " + s("bidHint"))
          : promptHtml(s("openTitle"), s("openHint"));
      bottom = dock(
        bidBarHtml(state) +
          (state.phase === "bid"
            ? twoButtons(
                btn('data-act="mf" data-type="pass"', s("pass"), s("passSub"), "ghost"),
                btn('data-act="mf" data-type="bid"', s("raiseTo", { n: value }), s("ogorkiN", { n: value }), "solid")
              )
            : twoButtons(
                btn('data-act="mf-bid-close"', s("back"), "", "ghost"),
                btn('data-act="mf" data-type="bid"', s("bidOpen", { n: value }), s("ogorkiN", { n: value }), "solid")
              )),
        "m"
      );
    } else if (state.phase === "bid") {
      core = coreHtml({
        kicker: nickOf(state, state.bid.playerId),
        tone: riskTone(state.bid.amount, state.maxBid),
        big: String(state.bid.amount),
        label: wordOf("ogorkiN", state.bid.amount),
        ring: ringSvg(state.maxBid, state.bid.amount, riskTone(state.bid.amount, state.maxBid)),
        pop: fr.bid || fr.phase,
      });
      prompt = me && me.passed ? promptHtml(s("youPassed"), "", "is-wait") : promptHtml(s("raiseWait", { nick: turnNick }), "", "is-wait");
      if (playing && state.myHand)
        bottom = dock(`<div class="mf-dock-row"><span>${esc(s("yourHand", { n: state.myHand.O + state.myHand.K }))}</span></div>${handHtml(state, false)}`, "s");
    } else {
      core = coreHtml({
        kicker: myTurn ? s("yourMove") : s("decides", { nick: turnNick }),
        tone: myTurn ? "gold" : "calm",
        big: String(state.cardsOnTable),
        label: `${wordOf("cardsN", state.cardsOnTable)} · ${s("onTable").toLowerCase()}`,
        pop: fr.drops.size > 0,
      });
      if (myTurn) {
        prompt = promptHtml(s("buildTitle"), `${s("maxBid")}: ${s("ogorkiN", { n: state.maxBid })}`);
        const hasCards = state.myHand && state.myHand.O + state.myHand.K > 0;
        const card = defaultCard(state);
        bottom = dock(
          `${hasCards ? `<div class="mf-dock-row"><span>${esc(s("yourHand", { n: state.myHand.O + state.myHand.K }))}</span><span>${esc(s("pickCard"))}</span></div>${handHtml(state, true)}` : `<p class="hint mf-center">${esc(s("noCards"))}</p>`}
          ${twoButtons(
            btn('data-act="mf" data-type="add"', s("addBtn"), hasCards ? s("addSub", { card: s(`card_${card}`) }) : "", "ghost", hasCards ? "" : "disabled"),
            btn('data-act="mf-bid-open"', s("bidBtn"), s("bidFrom", { n: state.minBid }), "solid")
          )}`,
          hasCards ? "l" : "m"
        );
      } else {
        prompt = promptHtml(s("decidesHint"), "", "is-wait");
        if (playing && state.myHand)
          bottom = dock(`<div class="mf-dock-row"><span>${esc(s("yourHand", { n: state.myHand.O + state.myHand.K }))}</span></div>${handHtml(state, false)}`, "s");
      }
    }
  } else if (state.phase === "reveal" || state.phase === "result") {
    mode = "reveal";
    const info = state.reveal || { found: 0, need: 0 };
    const revealer = state.reveal ? state.reveal.revealerId : state.result && state.result.revealerId;
    const mine = revealer === clientId;
    head = headHtml(state, mine ? s("revealYou") : s("revealOther", { nick: nickOf(state, revealer) }));
    core = coreHtml({
      kicker: mine ? s("revealYou") : nickOf(state, revealer),
      tone: "lime",
      big: `${info.found}/${info.need}`,
      label: wordOf("ogorkiN", info.need),
      ring: ringSvg(info.need, info.found, "lime"),
      pop: fr.opens.size > 0,
    });
    const reward = mine ? s("ifDone", { n: info.need }) : s("ifDoneOther", { n: info.need, nick: nickOf(state, revealer) });
    if (state.phase === "reveal") {
      prompt = mine
        ? promptHtml(state.reveal.ownFirstDone ? s("tapAny") : s("tapOwn"), reward, "is-go")
        : promptHtml(s("progress", { a: info.found, b: info.need }), reward, "is-wait");
    } else {
      over = resultHtml(state, clientId);
    }
  } else {
    head = headHtml(state, s("title"));
    core = coreHtml({ kicker: "", big: String(state.cardsOnTable), label: s("onTable") });
  }

  if (me && me.status === "out") prompt = promptHtml(s("out"), "", "is-wait");
  if (me && me.status === "waiting") prompt = promptHtml(s("waitingNext"), "", "is-wait");
  const classes = ["mf", "mf-table", `phase-${state.phase}`];
  if (bottom) classes.push("has-dock", `dock-${bottom.size}`);
  if (myTurn && state.phase !== "result") classes.push("is-myturn");
  return `<section class="${classes.join(" ")}">
    ${bgHtml()}
    ${myTurn && state.phase !== "result" ? `<i class="mf-edge" aria-hidden="true"></i>` : ""}
    ${head}
    ${arenaHtml(state, clientId, mode, core)}
    ${prompt}
    ${hostBar(state)}
    ${bottom ? bottom.html : ""}
    ${over}
  </section>`;
}

function resultHtml(state, clientId) {
  const result = state.result;
  const mine = result.revealerId === clientId;
  const who = nickOf(state, result.revealerId);
  const canGo = mine || state.you.isHost;
  const fresh = fr.result ? " is-fresh" : "";
  if (result.type === "success") {
    return `<div class="mf-overlay is-success${fresh}" role="status">
      <i class="mf-rays" aria-hidden="true"></i>
      <div class="mf-ov-in">
        <p class="kicker safe">${esc(s("successHint"))}</p>
        <div class="mf-ov-card">${mfCardSvg("O")}</div>
        <h2 class="mf-slam"><small>${esc(mine ? s("you") : who)}</small><b>+${result.points}</b><i>${esc(wordOf("pts", result.points))}</i></h2>
        ${canGo ? `<button class="btn solid mf-go" type="button" data-act="mf" data-type="continue">${esc(s("next"))}</button>` : ""}
      </div>
    </div>`;
  }
  const kicker = result.self ? s("hitSelf") : s("hitKicker", { owner: nickOf(state, result.ownerId) });
  let lost = "";
  if (mine) {
    const left = result.cardsLeft;
    const backs = [];
    for (let i = 0; i < Math.min(left, 4); i += 1) backs.push(`<span class="mf-pc back flat"></span>`);
    lost = `<div class="mf-lost">
      <b>${esc(s("lostHead"))}</b>
      <span class="hint">${esc(result.out ? s("lostOut") : s("lostLeft", { n: left }))}</span>
      <div class="mf-lost-row">${backs.join("")}${result.lostCard ? `<span class="mf-lost-card">${mfCardSvg(result.lostCard, false)}<svg viewBox="0 0 48 67" aria-hidden="true"><path d="M10 14L38 53M38 14L10 53"/></svg></span>` : ""}</div>
      ${result.lostCard ? `<span class="hint">${esc(s("lostCard", { card: s(`card_${result.lostCard}`) }))}</span>` : ""}
    </div>`;
  } else {
    lost = `<p class="hint">${esc(s("lostOther", { nick: who }))}</p>`;
  }
  const shout = mine ? s("hitYou") : s("hitOther", { nick: who });
  return `<div class="mf-overlay is-hit${fresh}" role="alert">
    <i class="mf-rays" aria-hidden="true"></i>
    <div class="mf-ov-in">
      <p class="kicker danger">${esc(kicker)}</p>
      <div class="mf-ov-card hit"><span class="mf-stamp" aria-hidden="true">${esc(s("boom"))}</span>${mfCardSvg("K")}</div>
      <h2 class="mf-glitch" data-text="${esc(shout)}">${esc(shout)}</h2>
      <span class="mf-chip">${esc(s("hitChip", { n: s("glasses", { n: drinkNumber(result.drinks) }) }))}</span>
      ${lost}
      ${canGo ? `<button class="btn mf-danger" type="button" data-act="mf" data-type="continue">${esc(mine ? s("drunk") : s("next"))}</button>` : ""}
    </div>
  </div>`;
}

// ---------- Koniec gry: droga na szczyt + statystyki ----------

function chartHtml(state) {
  const sum = state.summary;
  const history = sum.history || [];
  const target = state.settings.target;
  const ids = state.players.map((p) => p.id).filter((id) => history.some((h) => h.points[id] != null));
  const colorFor = (id) => LINE_COLORS[Math.max(0, state.players.findIndex((p) => p.id === id)) % LINE_COLORS.length];
  // Wykres rysuje się animacją tylko za pierwszym razem dla danej gry.
  if (ui.drawnGame !== sum.gameNumber) {
    ui.drawnGame = sum.gameNumber;
    ui.drawnAt = Date.now();
  }
  const animate = Date.now() - ui.drawnAt < 4500;
  const rounds = Math.max(1, history.length - 1);
  const W = 360;
  const H = 290;
  const x0 = 34;
  const x1 = 334;
  const yBase = 262;
  const yTop = 30;
  const top = Math.max(target, ...ids.map((id) => Math.max(0, ...history.map((h) => h.points[id] || 0))));
  const X = (i) => x0 + ((x1 - x0) * i) / rounds;
  const Y = (p) => yBase - ((yBase - yTop) * Math.min(p, top)) / top;
  const nudge = (k) => [0, 3, -3, 6, -6, 9, -9, 12][k] || 0;
  const lines = ids
    .map((id, k) => {
      const pts = history.map((h, i) => `${X(i).toFixed(1)},${(Y(h.points[id] || 0) + nudge(k)).toFixed(1)}`).join(" ");
      const win = id === sum.winnerId;
      return `<polyline class="mf-ln" pathLength="1" stroke="${colorFor(id)}" stroke-width="${win ? 4 : 3}" points="${pts}"/>`;
    })
    .join("");
  const mines = history
    .map((h, i) => {
      if (!h.hit) return "";
      const k = ids.indexOf(h.revealerId);
      const y = Y(h.points[h.revealerId] || 0) + nudge(k);
      return `<g><circle cx="${X(i)}" cy="${y}" r="7" fill="#e2553f" stroke="#13261e" stroke-width="2"/><path d="M${X(i) - 3} ${y - 3}h6l-1 6h-4z" fill="#fff"/></g>`;
    })
    .join("");
  const ends = ids
    .map((id, k) => {
      const last = history[history.length - 1];
      const y = Y(last.points[id] || 0) + nudge(k);
      const x = X(history.length - 1);
      if (id === sum.winnerId) {
        return `<path d="M${x} ${y}V${y - 24}" stroke="#f3f1ec" stroke-width="2"/><path d="M${x} ${y - 24}l18 6-18 6z" fill="#f4c56a"/><circle cx="${x}" cy="${y}" r="8" fill="${colorFor(id)}" stroke="#13261e" stroke-width="2"/>`;
      }
      return `<circle cx="${x}" cy="${y}" r="6" fill="${colorFor(id)}"/>`;
    })
    .join("");
  const mid = Math.round(top / 3);
  const grid = [0, mid, mid * 2]
    .map((v) => `<path d="M${x0} ${Y(v)}H${W - 20}" stroke="rgba(255,255,255,.1)"/><text x="26" y="${Y(v) + 4}" text-anchor="end">${v}</text>`)
    .join("");
  const labelRounds = [0, Math.round(rounds / 3), Math.round((rounds * 2) / 3), rounds]
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((r) => `<text x="${X(r)}" y="284" text-anchor="middle">${r === 0 ? "start" : r}</text>`)
    .join("");
  const legend = ids
    .map((id) => {
      const p = state.players.find((item) => item.id === id);
      return `<span class="mf-leg"><i style="background:${colorFor(id)}"></i><b>${esc(p.nick)}</b><small>${esc(s("pts", { n: p.points }))}</small></span>`;
    })
    .join("");
  return `<div class="mf-chart${animate ? " is-anim" : ""}">
    <p class="kicker">${esc(s("climb"))}</p>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s("climb"))}">
      <g font-size="11" fill="rgba(255,255,255,.6)">${grid}</g>
      <path d="M${x0} ${Y(target)}H${W - 20}" stroke="#f4c56a" stroke-width="1.5" stroke-dasharray="5 5" opacity=".7"/>
      <text x="26" y="${Y(target) + 4}" text-anchor="end" font-size="11" fill="#f4c56a" font-weight="700">${target}</text>
      <g font-size="10" fill="rgba(255,255,255,.5)">${labelRounds}</g>
      ${lines}${mines}<g class="mf-end">${ends}</g>
    </svg>
    <div class="mf-legend">${legend}</div>
    <p class="hint">${esc(s("climbHint"))}</p>
  </div>`;
}

function awardsHtml(state, awards) {
  const tile = (label, award, value) =>
    award
      ? `<div class="mf-tile mf-award"><span>${esc(label)}</span><b>${esc(nickOf(state, award.playerId))}</b><small>${esc(value)}</small></div>`
      : "";
  return `<div class="mf-awards">
    ${tile(s("aBest"), awards.bestBid, awards.bestBid && s("aBestV", { n: awards.bestBid.amount }))}
    ${tile(s("aWorst"), awards.worstBid, awards.worstBid && s("aWorstV", { n: awards.worstBid.amount, owner: nickOf(state, awards.worstBid.ownerId) }))}
    ${tile(s("aBait"), awards.bait, awards.bait && s("aBaitV", { n: awards.bait.value }))}
    ${tile(s("aDrinks"), awards.drinks, awards.drinks && s("aDrinksV", { n: drinkNumber(awards.drinks.value) }))}
    ${tile(s("aSaper"), awards.saper, awards.saper && s("aSaperV", { n: awards.saper.value }))}
    ${tile(s("aCoward"), awards.coward, awards.coward && s("aCowardV", { n: awards.coward.value }))}
  </div>`;
}

function personalHtml(state, p) {
  if (!p) return "";
  const lines = [];
  if (p.nemesis) lines.push(s("nemesis", { nick: nickOf(state, p.nemesis.playerId), n: p.nemesis.count }));
  if (p.victim) lines.push(s("victim", { nick: nickOf(state, p.victim.playerId), n: p.victim.count }));
  lines.push(p.reveals ? s("accuracy", { a: p.wins, b: p.reveals }) : s("noReveals"));
  return `<div class="mf-personal"><p class="kicker gold">${esc(s("yourGame"))}</p><span>${esc(lines.join(" "))}</span></div>`;
}

function summaryHtml(state, clientId) {
  const sum = state.summary;
  const night = ui.tab === "night";
  const winner = sum.winnerId ? nickOf(state, sum.winnerId) : "—";
  const wins = state.players
    .filter((p) => p.wins > 0)
    .sort((a, b) => b.wins - a.wins)
    .map((p) => `${p.nick} ${p.wins}`)
    .join(" · ");
  const ready = state.ready || { count: 0, total: 0, mine: false };
  const title = sum.reason === "lastStanding" ? s("winLast", { nick: winner }) : s("winTitle", { nick: winner });
  return `<section class="mf mf-summary${fr.phase ? " is-enter" : ""}">
    ${bgHtml()}
    <div class="mf-champ">
      <i class="mf-rays" aria-hidden="true"></i>
      <svg class="mf-crown" viewBox="0 0 64 48" aria-hidden="true"><path d="M6 40L2 12l16 12L32 4l14 20 16-12-4 28z" /><rect x="6" y="40" width="52" height="6" rx="2"/><circle cx="32" cy="4" r="3.5"/><circle cx="2.5" cy="12" r="2.5"/><circle cx="61.5" cy="12" r="2.5"/></svg>
      <p class="kicker gold">${esc(s("gameKicker", { g: sum.gameNumber, r: s("rounds", { n: sum.rounds }) }))}</p>
      <h1>${esc(title)}</h1>
      ${sum.winnerId ? `<span class="mf-chip">${esc(s("othersDrink", { n: s("glasses", { n: drinkNumber(sum.loseDrinks) }) }))}</span>` : ""}
    </div>
    ${chartHtml(state)}
    <div class="mf-tabs" role="tablist">
      <button type="button" role="tab" aria-selected="${!night}" class="${night ? "" : "is-on"}" data-act="mf-tab" data-tab="game">${esc(s("gameStats"))}</button>
      <button type="button" role="tab" aria-selected="${night}" class="${night ? "is-on" : ""}" data-act="mf-tab" data-tab="night">${esc(s("nightStats"))}</button>
    </div>
    ${personalHtml(state, night ? sum.nightPersonal : sum.personal)}
    ${awardsHtml(state, night ? sum.night : sum.awards)}
    ${wins ? `<div class="mf-wins"><span>${esc(s("nightWins"))}</span><b>${esc(wins)}</b></div>` : ""}
    <div class="${state.you.isHost ? "mf-two " : ""}mf-sum-cta">
      ${
        ready.mine
          ? `<button type="button" class="mf-btn ghost" disabled><b>${esc(s("readyWait", { a: ready.count, b: ready.total }))}</b></button>`
          : `<button type="button" class="mf-btn ghost" data-act="ready"><b>${esc(s("imReady"))}</b><span>${esc(s("readyCount", { a: ready.count, b: ready.total }))}</span></button>`
      }
      ${state.you.isHost ? `<button type="button" class="mf-btn solid" data-act="next"><b>${esc(s("nextGame"))}</b></button>` : ""}
    </div>
  </section>`;
}

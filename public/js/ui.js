// Wspólne kawałki UI: ikony, kolory graczy, karty (twarze z cards.js, gdy jest).
import { esc } from "./format.js";

const PALETTE = ["#f4c56a", "#7cc4a4", "#8da8f7", "#f29a7a", "#c9a2f2", "#e8e3d6", "#7fd0e0", "#f2b8d0"];

export function colorFor(id) {
  let hash = 0;
  const key = String(id || "");
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function avatarHtml(player, extra = "") {
  const nick = player && player.nick ? player.nick : "?";
  return `<span class="avatar ${extra}" style="--av:${colorFor(player && player.id)}" aria-hidden="true">${esc(
    nick.slice(0, 1).toUpperCase()
  )}</span>`;
}

const ICONS = {
  back: '<path d="M15 6l-6 6 6 6"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  people:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.5 3.5 5.2"/>',
  phone: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M10.5 18h3"/>',
  cards: '<rect x="3" y="6" width="11" height="15" rx="2"/><path d="M9 3.5l9.5 2.2a2 2 0 0 1 1.5 2.4l-2.6 11"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
};

export function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---- Karty ---- */

let cardsModule = null;
let cardsTried = false;

export function loadCards(onReady) {
  if (cardsTried) return;
  cardsTried = true;
  import("./cards.js")
    .then((mod) => {
      if (mod && typeof mod.cardSvg === "function") {
        cardsModule = mod;
        if (onReady) onReady();
      }
    })
    .catch(() => {});
}

const RANKS = { T: "10", J: "J", Q: "Q", K: "K", A: "A" };
const SUITS = { s: "♠", h: "♥", d: "♦", c: "♣" };

export function parseCard(code) {
  const text = String(code || "");
  if (text.length < 2) return null;
  const rank = text.slice(0, -1).toUpperCase();
  const suit = text.slice(-1).toLowerCase();
  if (!SUITS[suit]) return null;
  return { code: text, rank: RANKS[rank] || rank, suit, pip: SUITS[suit], red: suit === "h" || suit === "d" };
}

export function cardFaceHtml(code, extra = "") {
  const card = parseCard(code);
  if (!card) return "";
  const label = `${card.rank}${card.pip}`;
  if (cardsModule) {
    try {
      return `<span class="pcard svg ${extra}" role="img" aria-label="${esc(label)}">${cardsModule.cardSvg(code)}</span>`;
    } catch (_error) {
      /* fallback below */
    }
  }
  return `<span class="pcard ${card.red ? "red" : ""} ${extra}" role="img" aria-label="${esc(label)}">
    <span class="pcard-corner" aria-hidden="true"><span>${esc(card.rank)}</span><span>${card.pip}</span></span>
    <span class="pcard-pip" aria-hidden="true">${card.pip}</span>
  </span>`;
}

export function cardBackHtml(extra = "") {
  if (cardsModule && typeof cardsModule.cardBackSvg === "function") {
    try {
      return `<span class="pcard svg back ${extra}" aria-hidden="true">${cardsModule.cardBackSvg()}</span>`;
    } catch (_error) {
      /* fallback below */
    }
  }
  return `<span class="pcard back ${extra}" aria-hidden="true"></span>`;
}

export function isVirtual(state) {
  return !!(state && state.settings && state.settings.cardMode === "virtual");
}

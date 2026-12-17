// Grafika kart do trybu wirtualnego: czyste SVG jako string, bez plików graficznych.
// Karta to "Qh": ranga z "23456789TJQKA", kolor s (pik), h (kier), d (karo), c (trefl).
//
//   cardSvg("Qh")                       → awers
//   cardSvg("Qh", { fourColor: false }) → klasyczne dwa kolory (czerwony / czarny)
//   cardBackSvg()                       → rewers
//
// SVG ma viewBox 0 0 100 140 (proporcje 5:7) i width/height 100%, więc rozmiar ustala CSS rodzica.

const RANK_LABEL = { T: "10", J: "J", Q: "Q", K: "K", A: "A" };
const RANK_NAME = {
  2: "Dwójka", 3: "Trójka", 4: "Czwórka", 5: "Piątka", 6: "Szóstka", 7: "Siódemka", 8: "Ósemka",
  9: "Dziewiątka", T: "Dziesiątka", J: "Walet", Q: "Dama", K: "Król", A: "As",
};
const SUIT_NAME = { s: "pik", h: "kier", d: "karo", c: "trefl" };

// Kolory: 4-kolorowa talia jest czytelniejsza na małym ekranie (kier ≠ karo, pik ≠ trefl).
const FOUR_COLOR = { s: "#1d2029", h: "#e0364f", d: "#2f73d9", c: "#14935a" };
const TWO_COLOR = { s: "#1d2029", h: "#e0364f", d: "#e0364f", c: "#1d2029" };

// Kształty kolorów w polu 100 × 100.
const SUIT_SHAPE = {
  h: '<path d="M50 92C22 70 4 54 4 32 4 15 16 5 30 5c9 0 16 5 20 13 4-8 11-13 20-13 14 0 26 10 26 27 0 22-18 38-46 60z"/>',
  d: '<path d="M50 3Q68 28 90 50 68 72 50 97 32 72 10 50 32 28 50 3z"/>',
  s: '<path d="M50 4C78 28 96 44 96 62c0 14-10 23-23 23-8 0-15-4-19-10 1 9 5 15 12 21H34c7-6 11-12 12-21-4 6-11 10-19 10-13 0-23-9-23-23C4 44 22 28 50 4z"/>',
  c: '<circle cx="50" cy="27" r="21"/><circle cx="26" cy="58" r="21"/><circle cx="74" cy="58" r="21"/>' +
    '<path d="M46 52h8c0 20 3 32 13 44H33c10-12 13-24 13-44z"/>',
};

function parse(card) {
  const value = String(card || "");
  const rank = value[0];
  const suit = value[1];
  if (!"23456789TJQKA".includes(rank) || !"shdc".includes(suit) || value.length !== 2) return null;
  return { rank, suit };
}

export function cardLabel(card) {
  const parsed = parse(card);
  if (!parsed) return "";
  return `${RANK_NAME[parsed.rank]} ${SUIT_NAME[parsed.suit]}`;
}

export function suitColor(suit, fourColor = true) {
  return (fourColor ? FOUR_COLOR : TWO_COLOR)[suit] || FOUR_COLOR.s;
}

function suitAt(suit, x, y, size, color, extra = "") {
  const scale = size / 100;
  return `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${scale})" fill="${color}"${extra}>${SUIT_SHAPE[suit]}</g>`;
}

function corner(label, suit, color) {
  const narrow = label.length > 1;
  return (
    `<text x="${narrow ? 7.5 : 9}" y="25" fill="${color}" font-family="'Segoe UI', system-ui, sans-serif" ` +
    `font-size="${narrow ? 20 : 23}" font-weight="800" letter-spacing="${narrow ? -1.5 : 0}">${label}</text>` +
    suitAt(suit, 16, 37, 13, color)
  );
}

function centerArt(rank, suit, color) {
  if (rank === "A") {
    return suitAt(suit, 50, 72, 54, color);
  }
  if (rank === "J" || rank === "Q" || rank === "K") {
    // Figury: nowoczesny monogram zamiast klasycznych portretów.
    return (
      `<rect x="28" y="38" width="44" height="64" rx="8" fill="${color}" fill-opacity="0.09"/>` +
      `<rect x="28" y="38" width="44" height="64" rx="8" fill="none" stroke="${color}" stroke-opacity="0.35" stroke-width="1.3"/>` +
      crown(rank, color) +
      `<text x="50" y="86" text-anchor="middle" fill="${color}" font-family="'Segoe UI', system-ui, sans-serif" ` +
      `font-size="31" font-weight="800">${rank}</text>` +
      suitAt(suit, 50, 94.5, 8, color)
    );
  }
  return suitAt(suit, 50, 72, 40, color);
}

function crown(rank, color) {
  // K: korona z trzema szpicami, Q: diadem z kulką, J: prosta opaska.
  if (rank === "K") {
    return `<path d="M40 56l3-10 5 6 2-8 2 8 5-6 3 10z" fill="${color}"/>`;
  }
  if (rank === "Q") {
    return `<path d="M41 56q9-9 18 0z" fill="${color}"/><circle cx="50" cy="46" r="2.8" fill="${color}"/>`;
  }
  return `<rect x="41" y="51" width="18" height="4.5" rx="2.25" fill="${color}"/>`;
}

export function cardSvg(card, options = {}) {
  const parsed = parse(card);
  if (!parsed) return cardBackSvg(options);
  const { rank, suit } = parsed;
  const color = suitColor(suit, options.fourColor !== false);
  const label = RANK_LABEL[rank] || rank;
  const cls = options.className ? ` class="${options.className}"` : "";
  return (
    `<svg${cls} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="100%" height="100%" ` +
    `role="img" aria-label="${cardLabel(card)}" data-card="${rank}${suit}">` +
    `<rect x="0.75" y="0.75" width="98.5" height="138.5" rx="9" fill="#fbf8f2" stroke="#d9d2c3" stroke-width="1.5"/>` +
    `<rect x="4" y="4" width="92" height="132" rx="6.5" fill="none" stroke="${color}" stroke-opacity="0.12"/>` +
    corner(label, suit, color) +
    `<g transform="rotate(180 50 70)">${corner(label, suit, color)}</g>` +
    centerArt(rank, suit, color) +
    `</svg>`
  );
}

export function cardBackSvg(options = {}) {
  const cls = options.className ? ` class="${options.className}"` : "";
  const gold = "#f4c56a";
  return (
    `<svg${cls} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="100%" height="100%" ` +
    `role="img" aria-label="Zakryta karta">` +
    `<defs>` +
    `<linearGradient id="shk-back-bg" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#262a35"/><stop offset="1" stop-color="#0f1116"/></linearGradient>` +
    `<pattern id="shk-back-grid" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<path d="M0 0v10" stroke="${gold}" stroke-opacity="0.13" stroke-width="1.2"/></pattern>` +
    `</defs>` +
    `<rect x="0.75" y="0.75" width="98.5" height="138.5" rx="9" fill="url(#shk-back-bg)" stroke="#3a3f4c" stroke-width="1.5"/>` +
    `<rect x="7" y="7" width="86" height="126" rx="6" fill="url(#shk-back-grid)" stroke="${gold}" stroke-opacity="0.55" stroke-width="1.2"/>` +
    `<circle cx="50" cy="70" r="21" fill="#14161d" stroke="${gold}" stroke-width="1.6"/>` +
    `<text x="50" y="80" text-anchor="middle" fill="${gold}" font-family="'Segoe UI', system-ui, sans-serif" ` +
    `font-size="28" font-weight="800">S</text>` +
    `</svg>`
  );
}

export const DECK = (() => {
  const out = [];
  for (const suit of "shdc") for (const rank of "23456789TJQKA") out.push(rank + suit);
  return out;
})();

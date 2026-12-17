import { esc } from "./format.js";
import { mfCardSvg } from "./minefield.js";
import { t } from "./i18n.js";
import { cardFaceHtml, icon } from "./ui.js";

// Pokoje. Adres /r/K7QX prowadzi do konkretnego stołu, a sam adres serwera
// pokazuje listę pokoi z całej sieci i pozwala założyć nowy.

const CODE = /^[A-HJ-NP-Z2-9]{4}$/;
const GAME_MARK = { poker: "♠", minefield: "!" };
const SOON = [
  { mark: "⚃", key: "games.dice" },
  { mark: "?", key: "games.whoDrinks" },
  { mark: "+", key: "games.more" },
];

export function roomCodeFromUrl(loc = window.location) {
  const fromPath = /^\/r\/([^/?#]+)/i.exec(loc.pathname);
  const fromQuery = new URLSearchParams(loc.search).get("room");
  const raw = String((fromPath && decodeURIComponent(fromPath[1])) || fromQuery || "").toUpperCase();
  return CODE.test(raw) ? raw : null;
}

export function normalizeCode(raw) {
  const code = String(raw || "").trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

export async function fetchRooms() {
  const res = await fetch("/api/rooms", { cache: "no-store" });
  if (!res.ok) throw new Error(`rooms ${res.status}`);
  return res.json();
}

export async function createRoom(game, hostId) {
  const res = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game, hostId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.code || `create ${res.status}`);
  return data;
}

function phaseLabel(room) {
  if (room.playerCount >= room.maxPlayers) return { text: t("rooms.full"), tone: "" };
  return room.phase === "lobby" ? { text: t("rooms.lobby"), tone: "live" } : { text: t("rooms.live"), tone: "" };
}

function roomCardHtml(room) {
  const state = phaseLabel(room);
  const host = room.host ? t("rooms.host", { nick: room.host }) : t("rooms.noHost");
  const where = room.remote && room.server ? `<small class="room-where">${esc(t("rooms.other", { name: room.server }))}</small>` : "";
  return `
    <a class="room-card" href="${esc(room.url)}" data-room="${esc(room.id)}">
      <span class="room-mark" aria-hidden="true">${esc(GAME_MARK[room.game] || "★")}</span>
      <span class="room-main">
        <b>${esc(room.title || room.game)}</b>
        <small>${esc(host)} · ${esc(t("rooms.code", { id: room.id }))}</small>
        ${where}
      </span>
      <span class="room-side">
        <b>${esc(t("rooms.players", { n: room.playerCount, max: room.maxPlayers }))}</b>
        <span class="badge${state.tone ? ` ${state.tone}` : ""}">${esc(state.text)}</span>
      </span>
    </a>
  `;
}

export function roomListHtml(data) {
  if (!data) return `<p class="rooms-wait"><span class="dot-pulse"></span>${esc(t("rooms.searching"))}</p>`;
  if (!data.rooms.length) {
    return `
      <div class="rooms-empty">
        <p><span class="dot-pulse"></span>${esc(t("rooms.searching"))}</p>
        <small>${esc(t("rooms.empty"))}</small>
      </div>`;
  }
  return data.rooms.map(roomCardHtml).join("");
}

export function roomsHtml(data, { creating = false } = {}) {
  const count = data ? data.rooms.length : 0;
  return `
    <section class="home rooms">
      <div class="brand">
        <span class="brand-mark"><svg viewBox="0 0 18 20" aria-hidden="true"><path d="M5 1h8v4H5zM3 7h12l-2 12H5z"/></svg></span>
        <span class="brand-name">Shoker</span>
      </div>
      <div class="home-hello">
        <p class="kicker">${esc(t("rooms.kicker"))}</p>
        <h1 class="page-title">${esc(t("rooms.title"))}</h1>
      </div>
      <div class="section-head">
        <h2>${esc(t("rooms.list"))}</h2>
        <span id="rooms-count">${count ? esc(String(count)) : ""}</span>
      </div>
      <div class="room-list" id="room-list">${roomListHtml(data)}</div>
      <form class="code-form" id="code-form" autocomplete="off">
        <label class="field-label" for="room-code">${esc(t("rooms.codeLabel"))}</label>
        <div class="code-row">
          <input id="room-code" class="nick code-input" maxlength="4" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="K7QX" />
          <button class="btn" type="submit">${esc(t("rooms.codeGo"))}</button>
        </div>
      </form>
      <div class="section-head">
        <h2>${esc(t("rooms.create"))}</h2>
        <span>${esc(t("games.count"))}</span>
      </div>
      <p class="hint rooms-create-hint">${esc(t("rooms.createSub"))}</p>
      <button class="game-hero" type="button" data-act="create-room" data-game="poker"${creating ? " disabled" : ""}>
        <span class="game-hero-cards" aria-hidden="true">${cardFaceHtml("As")}${cardFaceHtml("Kh")}</span>
        <span class="game-hero-body">
          <span class="badge">${esc(t("rooms.newRoom"))}</span>
          <span class="game-hero-title" style="display:block">${esc(t("games.poker"))}</span>
          <span class="game-hero-sub" style="display:block">${esc(t("games.pokerSub"))}</span>
          <span class="game-hero-foot">
            <span>${esc(t("rooms.youHost"))}</span>
            <span class="game-hero-go">${esc(creating ? t("rooms.creating") : t("games.play"))}</span>
          </span>
        </span>
      </button>
      <button class="game-hero" type="button" data-act="create-room" data-game="minefield"${creating ? " disabled" : ""}>
        <span class="game-hero-cards mf-hero-cards" aria-hidden="true">${mfCardSvg("O", false)}${mfCardSvg("K", false)}</span>
        <span class="game-hero-body">
          <span class="badge">${esc(t("rooms.newRoom"))}</span>
          <span class="game-hero-title" style="display:block">${esc(t("games.minefield"))}</span>
          <span class="game-hero-sub" style="display:block">${esc(t("games.minefieldSub"))}</span>
          <span class="game-hero-foot">
            <span>${esc(t("rooms.youHost"))}</span>
            <span class="game-hero-go">${esc(creating ? t("rooms.creating") : t("games.play"))}</span>
          </span>
        </span>
      </button>
      <div class="soon-grid">
        ${SOON.map(
          (game) => `
          <div class="soon" aria-disabled="true">
            <span class="soon-mark" aria-hidden="true">${esc(game.mark)}</span>
            <span><b>${esc(t(game.key))}</b><small>${esc(t("games.soon"))}</small></span>
          </div>`
        ).join("")}
      </div>
      <p class="legal">${icon("info").replace("<svg", '<svg width="14" height="14" style="fill:none;stroke:currentColor;stroke-width:2"')}${esc(
        t("games.legal")
      )}</p>
    </section>
  `;
}

export function roomGoneHtml(code) {
  return `
    <section class="home rooms-gone">
      <div class="home-hello">
        <p class="kicker">${esc(code ? t("rooms.code", { id: code }) : t("rooms.kicker"))}</p>
        <h1 class="page-title">${esc(t("rooms.gone"))}</h1>
        <p class="hint">${esc(t("rooms.goneSub"))}</p>
      </div>
      <div class="cta">
        <a class="btn solid" href="/">${esc(t("rooms.all"))}</a>
      </div>
    </section>
  `;
}

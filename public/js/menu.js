import { esc } from "./format.js";
import { t } from "./i18n.js";
import { avatarHtml, cardFaceHtml, icon, isVirtual } from "./ui.js";

// Wejście do pokoju. Krok "join" to wpisanie nicku przy stole; krok "home" został jako stara biblioteka gier
// (listę pokoi i tworzenie nowych pokazuje teraz rooms.js).

const SOON = [
  { mark: "K", key: "games.dice" },
  { mark: "?", key: "games.whoDrinks" },
  { mark: "+", key: "games.more" },
];

export function menuHtml(state, step) {
  return step === "join" ? joinHtml(state) : homeHtml(state);
}

function homeHtml(state) {
  const count = state ? state.players.length : 0;
  const live = state && state.phase !== "lobby";
  const tableLine = count
    ? t(live ? "games.tableLive" : "games.tableOpen", { n: count })
    : t("games.tableEmpty");
  return `
    <section class="home">
      <div class="brand">
        <span class="brand-mark"><svg viewBox="0 0 18 20" aria-hidden="true"><path d="M5 1h8v4H5zM3 7h12l-2 12H5z"/></svg></span>
        <span class="brand-name">Shoker</span>
      </div>
      <div class="home-hello">
        <p class="kicker">${esc(t("games.kicker"))}</p>
        <h1 class="page-title">${esc(t("games.title"))}</h1>
      </div>
      <div class="section-head">
        <h2>${esc(t("games.list"))}</h2>
        <span>${esc(t("games.count"))}</span>
      </div>
      <button class="game-hero" type="button" data-menu="join">
        <span class="game-hero-cards" aria-hidden="true">${cardFaceHtml("As")}${cardFaceHtml("Kh")}</span>
        <span class="game-hero-body">
          <span class="badge${count ? " live" : ""}">${esc(tableLine)}</span>
          <span class="game-hero-title" style="display:block">${esc(t("games.poker"))}</span>
          <span class="game-hero-sub" style="display:block">${esc(t("games.pokerSub"))}</span>
          <span class="game-hero-foot">
            <span>${esc(isVirtual(state) ? t("mode.virtual") : t("mode.physical"))}</span>
            <span class="game-hero-go">${esc(t("games.play"))}</span>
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

function joinHtml(state) {
  const settings = state ? state.settings : null;
  return `
    <section class="join">
      <div class="topline">
        <button class="icon-btn" type="button" data-menu="home" aria-label="${esc(t("common.back"))}">${icon("back")}</button>
        <div class="topline-text">
          <p class="kicker">${esc(roomLine(state))}</p>
          <p class="topline-title">${esc((state && state.room && state.room.title) || t("games.poker"))}</p>
        </div>
      </div>
      ${
        settings
          ? `<div class="table-info chips" id="menu-chips">${chipsHtml(state)}</div>`
          : ""
      }
      <h1 class="page-title" style="margin-top:26px">${esc(t("join.title"))}</h1>
      <form id="enter-form">
        <label class="field-label" for="nick">${esc(t("join.nickLabel"))}</label>
        <input id="nick" class="nick" maxlength="16" autocomplete="nickname" enterkeyhint="go" placeholder="${esc(
          t("menu.nick")
        )}" />
        <div class="section-head">
          <h2>${esc(t("menu.atTable"))}</h2>
          <span id="menu-count"></span>
        </div>
        <div id="menu-players" class="people"></div>
        <p id="menu-note" class="note" hidden></p>
        <div class="cta">
          <button class="btn solid" type="submit">${esc(t("menu.sit"))}</button>
        </div>
      </form>
    </section>
  `;
}

function roomLine(state) {
  const room = state && state.room;
  if (!room) return t("join.kicker");
  const code = t("rooms.code", { id: room.id });
  return room.host ? `${code} · ${t("rooms.host", { nick: room.host })}` : code;
}

export function chipsHtml(state) {
  const s = state.settings;
  const finalEntry = s.finalEntry != null ? s.finalEntry : s.entry;
  return `
    <span class="chip gold">${esc(isVirtual(state) ? t("mode.virtual") : t("mode.physical"))}</span>
    <span class="chip">${esc(t("chips.entry", { n: fmt(s.entry) }))}</span>
    <span class="chip">${esc(t("chips.river", { n: fmt(finalEntry) }))}</span>
    <span class="chip">${esc(t("chips.allin", { n: fmt(s.allIn) }))}</span>
    <span class="chip">${esc(t("chips.chambers", { n: s.chambers, soplica: s.soplica }))}</span>
  `;
}

function fmt(n) {
  const r = Math.round(Number(n) * 2) / 2;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace(".", ",");
}

export function updateMenuPlayers(state) {
  const list = document.getElementById("menu-players");
  const note = document.getElementById("menu-note");
  const count = document.getElementById("menu-count");
  const chips = document.getElementById("menu-chips");
  if (!state) return;
  if (chips) chips.innerHTML = chipsHtml(state);
  if (count) count.textContent = `${state.players.length} / 8`;
  if (list) {
    list.innerHTML = state.players.length
      ? state.players
          .map(
            (player) => `
          <div class="person">
            ${avatarHtml(player, "sm")}
            <span class="person-main"><b>${esc(player.nick)}</b></span>
            <span class="person-side">${esc(player.connected ? t("lobby.present") : t("lobby.offline"))}</span>
          </div>`
          )
          .join("")
      : `<div class="person is-empty">${esc(t("menu.empty"))}</div>`;
  }
  if (!note) return;
  if (state.phase !== "lobby" && state.phase !== "handEnd") {
    note.hidden = false;
    note.textContent = t("menu.gameRunning");
  } else if (state.phase === "handEnd") {
    note.hidden = false;
    note.textContent = t("menu.handEnding");
  } else {
    note.hidden = true;
    note.textContent = "";
  }
}

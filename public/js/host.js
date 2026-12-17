import { inApp } from "./app-bridge.js";
import { drinkNumber, esc, minAllInForEntry } from "./format.js";
import { t } from "./i18n.js";
import { avatarHtml, icon, isVirtual } from "./ui.js";

// Wspólne klocki ekranu tworzenia stołu (lobby hosta) i zarządzania stołem
// w trakcie gry (arkusz „Stół”): gracze, tryb kart, stawki, zaproszenie.

export const PRESETS = [
  { id: "light", values: { entry: 0.5, finalEntry: 1, allIn: 1.5, chambers: 6, soplica: 15 } },
  { id: "classic", values: { entry: 1, finalEntry: 1, allIn: 3, chambers: 5, soplica: 5 } },
  { id: "hard", values: { entry: 1, finalEntry: 2, allIn: 5, chambers: 5, soplica: 0 } },
];

export function presetValues(id) {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) return null;
  const values = { ...preset.values };
  values.allIn = Math.max(values.allIn, minAllInForEntry(values.entry));
  return values;
}

function activePreset(settings) {
  const finalEntry = settings.finalEntry != null ? settings.finalEntry : settings.entry;
  const match = PRESETS.find(
    (preset) =>
      preset.values.entry === settings.entry &&
      preset.values.finalEntry === finalEntry &&
      preset.values.allIn === settings.allIn &&
      preset.values.chambers === settings.chambers &&
      preset.values.soplica === settings.soplica
  );
  return match ? match.id : "custom";
}

/* ---------- Zaproszenie ---------- */

export function inviteCardHtml(state, shareIndex = 0) {
  const urls = state.urls || [];
  const item = urls.length ? urls[Math.min(shareIndex, urls.length - 1)] : null;
  const code = state.room ? state.room.id : "";
  const label = item ? item.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  return `
    <div class="invite">
      ${
        item && item.qr
          ? `<button class="invite-qr" type="button" data-act="qr-zoom" aria-label="${esc(t("host.qrZoom"))}"><img alt="${esc(
              t("lobby.qr")
            )}" src="${item.qr}" /></button>`
          : ""
      }
      <div class="invite-main">
        <small>${esc(t("host.inviteKicker"))}</small>
        ${code ? `<b class="invite-code" aria-label="${esc(t("rooms.code", { id: code }))}">${esc(code)}</b>` : ""}
        ${item ? `<span class="invite-url">${esc(label)}</span>` : ""}
      </div>
      ${
        item
          ? `<div class="invite-actions">
          ${inApp ? `<button class="pill-btn gold" type="button" data-act="app-share" data-url="${esc(item.url)}">${esc(t("lobby.send"))}</button>` : ""}
          <button class="pill-btn" type="button" data-act="copy" data-url="${esc(item.url)}">${esc(t("lobby.copy"))}</button>
          ${urls.length > 1 ? `<button class="pill-btn" type="button" data-act="share-next">${esc(t("lobby.otherAddress"))}</button>` : ""}
        </div>`
          : ""
      }
    </div>
  `;
}

export function qrZoomHtml(state, shareIndex = 0) {
  const urls = state.urls || [];
  const item = urls.length ? urls[Math.min(shareIndex, urls.length - 1)] : null;
  if (!item || !item.qr) return "";
  return `
    <div class="qr-zoom" data-act="qr-close" role="dialog" aria-modal="true">
      <div class="qr-zoom-card">
        <img alt="${esc(t("lobby.qr"))}" src="${item.qr}" />
        ${state.room ? `<b>${esc(state.room.id)}</b>` : ""}
        <small>${esc(item.url.replace(/^https?:\/\//, ""))}</small>
        <span class="hint">${esc(t("host.qrClose"))}</span>
      </div>
    </div>
  `;
}

/* ---------- Gracze ---------- */

function statusLine(state, player, _clientId, inGame, statusText) {
  const bits = [];
  if (inGame && statusText) bits.push(statusText);
  else bits.push(player.connected ? t("lobby.present") : t("lobby.offline"));
  if (inGame && !player.connected) bits.push(t("lobby.offline"));
  if (player.dealer && inGame) bits.push(t("status.deals"));
  return bits.join(" · ");
}

/**
 * Wiersz gracza. Host stuka w wiersz i dostaje akcje pod spodem,
 * zamiast stałego rzędu strzałek i krzyżyków przy każdym graczu.
 */
export function playerRowHtml(state, player, index, clientId, ui = {}) {
  const host = state.you.isHost;
  const inGame = state.phase !== "lobby";
  const open = host && ui.expanded === player.id;
  const live = player.inHand && inGame && state.phase !== "handEnd";
  const amount = live ? player.stake || 0 : player.owed || 0;
  const amountLabel = live ? t("sheet.stake") : t("sheet.drank");
  const turn = state.phase === "betting" && state.decision && state.decision.playerId === player.id;
  const confirmKick = ui.kickConfirm === player.id;
  const main = `
      <span class="prow-order">${index + 1}</span>
      ${avatarHtml(player, player.connected ? "" : "off")}
      <span class="prow-main">
        <b>${esc(player.nick)}${player.id === clientId ? ` <em>${esc(t("lobby.youCap"))}</em>` : ""}</b>
        <small class="${turn ? "gold" : !player.connected ? "off" : ""}">${esc(
          statusLine(state, player, clientId, inGame, ui.statusText ? ui.statusText(player) : "")
        )}</small>
      </span>
      ${
        amount > 0 || inGame
          ? `<span class="prow-amount" data-owed-id="${esc(`${ui.scope || "row"}-${player.id}`)}" data-owed="${amount}"><small>${esc(
              amountLabel
            )}</small>${esc(drinkNumber(amount))}</span>`
          : ""
      }
      ${host ? `<span class="prow-more" aria-hidden="true">${icon(open ? "up" : "down")}</span>` : ""}`;
  const head = host
    ? `<button class="prow-head" type="button" data-act="player-menu" data-id="${esc(player.id)}" aria-expanded="${open}">${main}</button>`
    : `<div class="prow-head">${main}</div>`;
  const actions = open
    ? `
      <div class="prow-actions">
        <button class="pill-btn" type="button" data-act="up" data-id="${esc(player.id)}" ${
          index === 0 || !state.host.reorder ? "disabled" : ""
        }>${icon("up")}${esc(t("host.moveUp"))}</button>
        <button class="pill-btn" type="button" data-act="down" data-id="${esc(player.id)}" ${
          index === state.players.length - 1 || !state.host.reorder ? "disabled" : ""
        }>${icon("down")}${esc(t("host.moveDown"))}</button>
        ${
          turn && state.host.skip
            ? `<button class="pill-btn" type="button" data-act="skip">${icon("next")}${esc(t("host.skipTurn"))}</button>`
            : ""
        }
        ${
          player.id === clientId
            ? ""
            : `<button class="pill-btn danger${confirmKick ? " is-armed" : ""}" type="button" data-act="kick" data-id="${esc(
                player.id
              )}">${icon("close")}${esc(confirmKick ? t("host.kickConfirm") : t("lobby.kick"))}</button>`
        }
      </div>`
    : "";
  return `<div class="prow${open ? " is-open" : ""}${turn ? " is-turn" : ""}">${head}${actions}</div>`;
}

export function playersListHtml(state, clientId, ui = {}) {
  if (!state.players.length) return `<div class="prow is-empty">${esc(t("lobby.empty"))}</div>`;
  return state.players.map((player, index) => playerRowHtml(state, player, index, clientId, ui)).join("");
}

/* ---------- Tryb kart ---------- */

export function modeSegmentHtml(state) {
  const current = isVirtual(state) ? "virtual" : "physical";
  const locked = !(state.host && state.host.cardMode !== false && state.phase === "lobby");
  const option = (id, iconName) => `
    <button class="seg-opt${current === id ? " is-on" : ""}" type="button" data-act="mode" data-mode="${id}"
      aria-pressed="${current === id}" ${locked && current !== id ? "disabled" : ""}>
      ${icon(iconName)}<span>${esc(t(`mode.${id}`))}</span>
    </button>`;
  return `
    <div class="seg" role="group" aria-label="${esc(t("mode.question"))}">
      <span class="seg-thumb${current === "physical" ? " is-right" : ""}" aria-hidden="true"></span>
      ${option("virtual", "phone")}
      ${option("physical", "cards")}
    </div>
    <p class="hint seg-desc">${esc(t(`mode.${current}Desc`))}</p>
  `;
}

/* ---------- Stawki ---------- */

function stepper(field, value, minOff, maxOff, can, suffix = "") {
  return `
    <span class="stepper">
      <button type="button" data-act="minus" data-field="${field}" aria-label="${esc(t("common.less"))}" ${
        minOff || !can ? "disabled" : ""
      }>−</button>
      <b data-owed-id="setting-${field}" data-owed="${value}">${esc(String(drinkNumber(value)))}${suffix}</b>
      <button type="button" data-act="plus" data-field="${field}" aria-label="${esc(t("common.more"))}" ${
        maxOff || !can ? "disabled" : ""
      }>+</button>
    </span>`;
}

export function stakesPanelHtml(state) {
  const s = state.settings;
  const can = !!(state.you.isHost && state.host.settings);
  const minAllIn = minAllInForEntry(s.entry);
  const finalEntry = s.finalEntry != null ? s.finalEntry : s.entry;
  const preset = activePreset(s);
  const curve = `${[0, 1, 2, 3]
    .map((step) => Math.round(((s.chambers - Math.min(step, s.chambers)) / s.chambers) * 100))
    .join("·")}%`;
  const row = (label, sub, control) => `
    <div class="set-row">
      <span class="set-label"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>
      ${control}
    </div>`;
  return `
    ${
      can
        ? `<div class="presets" role="group" aria-label="${esc(t("host.presets"))}">
        ${PRESETS.map(
          (item) =>
            `<button class="preset${preset === item.id ? " is-on" : ""}" type="button" data-act="preset" data-preset="${item.id}">${esc(
              t(`host.preset.${item.id}`)
            )}</button>`
        ).join("")}
        <span class="preset ghost${preset === "custom" ? " is-on" : ""}">${esc(t("host.preset.custom"))}</span>
      </div>`
        : `<p class="hint set-locked">${icon("info")}${esc(t("host.settingsLocked"))}</p>`
    }
    <div class="set-list${can ? "" : " is-locked"}">
      ${row(t("settings.entry"), t("host.entrySub"), stepper("entry", s.entry, s.entry <= 0.5, s.entry >= 20, can))}
      ${row(t("settings.finalEntry"), t("host.finalSub"), stepper("finalEntry", finalEntry, finalEntry <= 0.5, finalEntry >= 20, can))}
      ${row(t("settings.allIn"), t("host.allInSub", { n: drinkNumber(minAllIn) }), stepper("allIn", s.allIn, s.allIn <= minAllIn, s.allIn >= 60, can))}
      ${row(t("settings.chambers"), t("host.chambersSub", { curve }), stepper("chambers", s.chambers, s.chambers <= 5, s.chambers >= 12, can))}
      <label class="set-row set-slider">
        <span class="set-label"><b>${esc(t("settings.soplicaLabel"))}</b><small>${esc(t("host.soplicaSub"))}</small></span>
        <b class="set-readout" id="soplica-readout">${s.soplica}%</b>
        <input id="soplica" class="slider" type="range" min="0" max="100" value="${s.soplica}" ${can ? "" : "disabled"} />
      </label>
    </div>
  `;
}

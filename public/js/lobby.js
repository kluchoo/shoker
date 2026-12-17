import { drinkNumber, esc, glassesHtml, minAllInForEntry } from "./format.js";
import { inApp } from "./app-bridge.js";
import { t } from "./i18n.js";
import { chipsHtml } from "./menu.js";
import { avatarHtml, icon, isVirtual } from "./ui.js";

export function lobbyHtml(state, clientId, ui = {}) {
  const host = state.you.isHost;
  return `
    <section class="lobby">
      <div class="lobby-head">
        <p class="kicker gold">${esc(
          `${host ? t("lobby.kickerHost") : t("lobby.kickerGuest")} · ${isVirtual(state) ? t("mode.virtualShort") : t("mode.physicalShort")}`
        )}</p>
        <h1 class="page-title">${esc(t("lobby.atTableCount", { n: state.players.length }))}</h1>
      </div>
      ${shareBlock(state, ui.shareIndex || 0)}
      <div class="section-head">
        <h2>${esc(host ? t("lobby.order") : t("menu.atTable"))}</h2>
        <span>${esc(`${state.players.length} / 8`)}</span>
      </div>
      <div class="people">
        ${
          state.players.map((player, index) => personHtml(state, player, index, clientId, host)).join("") ||
          `<div class="person is-empty">${esc(t("lobby.empty"))}</div>`
        }
      </div>
      ${
        host && !state.you.seated
          ? `
        <form id="seat-form" class="stack" style="display:grid;gap:8px;margin-top:10px">
          <input id="seat-nick" class="nick" maxlength="16" placeholder="${esc(t("lobby.seatNick"))}" />
          <button class="btn ghost small" type="submit">${esc(t("lobby.seatToo"))}</button>
        </form>`
          : ""
      }
      ${host ? hostSettingsHtml(state) : guestStakesHtml(state)}
      <div class="cta">
        ${
          host
            ? `<button class="btn solid" type="button" data-act="start" ${state.host.start ? "" : "disabled"}>
                ${esc(isVirtual(state) ? t("lobby.startVirtual") : t("lobby.start"))}${icon("next")}
              </button>
              ${state.players.length < 2 ? `<p class="hint">${esc(t("lobby.needTwo"))}</p>` : ""}`
            : `<p class="hint">${esc(t("lobby.waitStart"))}</p>`
        }
      </div>
    </section>
  `;
}

function shareBlock(state, shareIndex) {
  if (!state.urls || !state.urls.length) return "";
  const index = Math.min(shareIndex, state.urls.length - 1);
  const item = state.urls[index];
  const label = item.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `
    <div class="share-card">
      ${item.qr ? `<span class="share-qr"><img alt="${esc(t("lobby.qr"))}" src="${item.qr}" /></span>` : ""}
      <div class="share-main">
        <small>${esc(t("lobby.share"))}</small>
        <a class="share-url" href="${esc(item.url)}">${esc(label)}</a>
        <div class="share-actions">
          ${inApp ? `<button type="button" data-act="app-share" data-url="${esc(item.url)}">${esc(t("lobby.send"))}</button>` : ""}
          <button type="button" data-act="copy" data-url="${esc(item.url)}">${esc(t("lobby.copy"))}</button>
          ${
            state.urls.length > 1
              ? `<button type="button" data-act="share-next">${esc(t("lobby.otherAddress"))}</button>`
              : ""
          }
        </div>
      </div>
    </div>
    <p class="hint share-hint">${esc(t("lobby.wifiShort"))}</p>
  `;
}

function personHtml(state, player, index, clientId, host) {
  const bits = [];
  let tone = "";
  if (player.id === clientId) bits.push(t("lobby.you"));
  if (!player.connected) {
    bits.push(t("lobby.offline"));
    tone = "off";
  } else if (player.id !== clientId) bits.push(t("lobby.present"));
  const owed = player.owed || 0;
  return `
    <div class="person">
      ${avatarHtml(player)}
      <span class="person-main">
        <b>${esc(player.nick)}</b>
        <small class="${tone}">${esc(bits.join(" · "))}</small>
      </span>
      ${owed > 0 ? `<span class="person-side">${esc(t("lobby.drank", { n: drinkNumber(owed) }))}</span>` : ""}
      ${
        host
          ? `
        <span class="person-tools">
          <button class="tool" type="button" data-act="up" data-id="${esc(player.id)}" aria-label="${esc(t("lobby.moveUp"))}" ${
            index === 0 || !state.host.reorder ? "disabled" : ""
          }>${icon("up")}</button>
          <button class="tool" type="button" data-act="down" data-id="${esc(player.id)}" aria-label="${esc(t("lobby.moveDown"))}" ${
            index === state.players.length - 1 || !state.host.reorder ? "disabled" : ""
          }>${icon("down")}</button>
          ${
            player.id === clientId
              ? ""
              : `<button class="tool danger" type="button" data-act="kick" data-id="${esc(player.id)}" aria-label="${esc(
                  t("lobby.kickNick", { nick: player.nick })
                )}">${icon("close")}</button>`
          }
        </span>`
          : ""
      }
    </div>
  `;
}

function modePickHtml(state) {
  const current = isVirtual(state) ? "virtual" : "physical";
  const locked = !(state.host && state.host.cardMode !== false && state.phase === "lobby");
  const option = (id, iconName) => `
    <button class="mode${current === id ? " is-on" : ""}" type="button" data-act="mode" data-mode="${id}"
      aria-pressed="${current === id}" ${locked && current !== id ? "disabled" : ""}>
      <span class="mode-icon">${icon(iconName)}</span>
      <span class="mode-text"><b>${esc(t(`mode.${id}`))}</b><small>${esc(t(`mode.${id}Desc`))}</small></span>
      <span class="mode-radio" aria-hidden="true"></span>
    </button>`;
  return `
    <div class="section-head"><h2>${esc(t("mode.question"))}</h2></div>
    <div class="mode-list">
      ${option("virtual", "phone")}
      ${option("physical", "cards")}
    </div>
  `;
}

function hostSettingsHtml(state) {
  return `
    ${modePickHtml(state)}
    ${settingsHtml(state)}
  `;
}

export function settingsHtml(state) {
  const s = state.settings;
  const can = !!state.host.settings;
  const minAllIn = minAllInForEntry(s.entry);
  const finalEntry = s.finalEntry != null ? s.finalEntry : s.entry;
  const curve = [0, 1, 2, 3]
    .map((step) => `${Math.round(((s.chambers - Math.min(step, s.chambers)) / s.chambers) * 100)}%`)
    .join(" · ");
  const stake = (field, label, value, minOff, maxOff) => `
    <div class="stake">
      <small>${esc(label)}</small>
      <span class="stake-value" data-owed-id="setting-${field}" data-owed="${value}">${esc(drinkNumber(value))}</span>
      <span class="stake-btns">
        <button class="step" type="button" data-act="minus" data-field="${field}" aria-label="${esc(t("common.less"))}" ${
          minOff || !can ? "disabled" : ""
        }>−</button>
        <button class="step" type="button" data-act="plus" data-field="${field}" aria-label="${esc(t("common.more"))}" ${
          maxOff || !can ? "disabled" : ""
        }>+</button>
      </span>
    </div>`;
  return `
    <div class="section-head">
      <h2>${esc(t("settings.title"))}</h2>
      ${can ? "" : `<span>${esc(t("settings.lockedShort"))}</span>`}
    </div>
    <div class="stake-grid">
      ${stake("entry", t("settings.entry"), s.entry, s.entry <= 0.5, s.entry >= 20)}
      ${stake("finalEntry", t("settings.finalEntry"), finalEntry, finalEntry <= 0.5, finalEntry >= 20)}
      ${stake("allIn", t("settings.allIn"), s.allIn, s.allIn <= minAllIn, s.allIn >= 60)}
    </div>
    <div class="rows">
      <div class="row">
        <span class="row-label">${esc(t("settings.chambers"))}</span>
        <span class="row-ctrl">
          <button class="step" type="button" data-act="minus" data-field="chambers" aria-label="${esc(t("common.less"))}" ${
            s.chambers <= 5 || !can ? "disabled" : ""
          }>−</button>
          <b>${s.chambers}</b>
          <button class="step" type="button" data-act="plus" data-field="chambers" aria-label="${esc(t("common.more"))}" ${
            s.chambers >= 12 || !can ? "disabled" : ""
          }>+</button>
        </span>
      </div>
      <label class="row slider-row">
        <span class="row-top"><span class="row-label">${esc(t("settings.soplicaLabel"))}</span><b id="soplica-readout">${
          s.soplica
        }%</b></span>
        <input id="soplica" class="slider" type="range" min="0" max="100" value="${s.soplica}" ${can ? "" : "disabled"} />
      </label>
    </div>
    <p class="hint curve">${esc(t("lobby.curveShort", { curve }))}</p>
  `;
}

function guestStakesHtml(state) {
  return `
    <div class="section-head"><h2>${esc(t("settings.title"))}</h2></div>
    <div class="chips">${chipsHtml(state)}</div>
  `;
}

export function stakesHtml(state) {
  return guestStakesHtml(state);
}

export { glassesHtml };

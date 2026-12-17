import { drinkNumber, esc, glassesHtml, minAllInForEntry } from "./format.js";
import { inApp } from "./app-bridge.js";
import { t } from "./i18n.js";
import { chipsHtml } from "./menu.js";
import { inviteCardHtml, modeSegmentHtml, playersListHtml, qrZoomHtml, stakesPanelHtml } from "./host.js";
import { avatarHtml, icon, isVirtual } from "./ui.js";

export function lobbyHtml(state, clientId, ui = {}) {
  const host = state.you.isHost;
  const room = state.room;
  const kicker = [room ? t("rooms.code", { id: room.id }) : null, host ? t("lobby.kickerHost") : t("lobby.kickerGuest")]
    .filter(Boolean)
    .join(" · ");
  return `
    <section class="lobby setup">
      <div class="setup-head">
        <div>
          <p class="kicker gold">${esc(kicker)}</p>
          <h1 class="page-title">${esc(host ? t("host.title") : t("host.guestTitle"))}</h1>
          <p class="setup-sub">${esc((room && room.title) || t("games.poker"))} · ${esc(
            t("lobby.atTableCount", { n: state.players.length })
          )}</p>
        </div>
      </div>
      ${inviteCardHtml(state, ui.shareIndex || 0)}
      <section class="setup-block">
        <div class="section-head">
          <h2>${esc(host ? t("lobby.order") : t("menu.atTable"))}</h2>
          <span>${esc(`${state.players.length} / 8`)}</span>
        </div>
        ${host && state.players.length > 1 ? `<p class="hint setup-tip">${esc(t("host.tapPlayer"))}</p>` : ""}
        <div class="plist">${playersListHtml(state, clientId, { ...ui, scope: "lobby" })}</div>
        ${
          host && !state.you.seated
            ? `
          <form id="seat-form" class="seat-inline">
            <input id="seat-nick" class="nick" maxlength="16" placeholder="${esc(t("lobby.seatNick"))}" />
            <button class="pill-btn gold" type="submit">${esc(t("lobby.seatToo"))}</button>
          </form>`
            : ""
        }
      </section>
      ${
        host
          ? `
      <section class="setup-block">
        <div class="section-head"><h2>${esc(t("mode.question"))}</h2></div>
        ${modeSegmentHtml(state)}
      </section>
      <section class="setup-block">
        <div class="section-head"><h2>${esc(t("settings.title"))}</h2></div>
        ${stakesPanelHtml(state)}
      </section>`
          : guestStakesHtml(state)
      }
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
      ${ui.qrZoom ? qrZoomHtml(state, ui.shareIndex || 0) : ""}
    </section>
  `;
}

function guestStakesHtml(state) {
  return `
    <section class="setup-block">
      <div class="section-head"><h2>${esc(t("settings.title"))}</h2></div>
      <div class="chips">${chipsHtml(state)}</div>
    </section>
  `;
}

export function stakesHtml(state) {
  return guestStakesHtml(state);
}

export { glassesHtml };

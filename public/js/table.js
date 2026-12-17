import { inApp } from "./app-bridge.js";
import { drinkNumber, esc, glassesHtml, labelDrinks, pickLine, waitLineFor } from "./format.js";
import { getLocale, promptText, streetText, t } from "./i18n.js";
import { inviteCardHtml, playersListHtml, qrZoomHtml, stakesPanelHtml } from "./host.js";
import { chipsHtml } from "./menu.js";
import { avatarHtml, cardBackHtml, cardFaceHtml, icon, isVirtual } from "./ui.js";

export function boardRevealed(street) {
  const step = Math.max(0, Math.min(3, Number(street) || 0));
  if (step <= 0) return 0;
  if (step === 1) return 3;
  if (step === 2) return 4;
  return 5;
}

export function drinkOdds(state, clientId) {
  const den = state.settings.chambers;
  const streetLoaded = Math.min(state.street || 0, den);
  const streetPct = den ? Math.round((streetLoaded / den) * 100) : 0;
  const allInPct = Math.max(0, Math.min(100, Math.round(100 - state.settings.soplica)));
  const mine = state.decision && state.decision.playerId === clientId;
  const decidingIntoAllIn = !!(mine && state.decision.allInLive);
  const useAllIn = !!(state.allInActive && !decidingIntoAllIn);
  const pct = useAllIn ? allInPct : streetPct;
  return {
    pct,
    streetPct,
    allInPct,
    useAllIn,
    decidingIntoAllIn,
    revealed: boardRevealed(state.street),
    hidden: 5 - boardRevealed(state.street),
  };
}

/* ---------- Karty wspólne ---------- */

function boardCodes(state) {
  if (!isVirtual(state)) return [];
  return [...(state.board || []), ...(state.revealing || [])];
}

function boardHtml(state) {
  const revealed = boardRevealed(state.street);
  const revealTo = state.phase === "reveal" ? boardRevealed(Math.min(3, (state.street || 0) + 1)) : revealed;
  const codes = boardCodes(state);
  const virtual = isVirtual(state);
  const best = bestCodes(state);
  const cards = [];
  for (let i = 0; i < 5; i += 1) {
    const open = i < revealed;
    const code = codes[i];
    const face = virtual && code;
    const dim = best && face ? (best.has(code) ? " is-best" : " is-dim") : "";
    cards.push(`
      <div class="card${open ? " is-open" : ""}" data-card="${i}" data-open="${open ? "1" : "0"}">
        <div class="card-inner">
          <div class="card-face card-back" aria-hidden="true"><span class="card-mark">S</span></div>
          <div class="card-face card-front${face ? " has-face" : ""}" aria-hidden="true">
            ${face ? cardFaceHtml(code, dim) : esc(t("table.flipPhysical"))}
            <span class="card-gleam"></span>
          </div>
        </div>
      </div>
    `);
  }
  return `
    <div class="board${virtual ? " is-virtual" : ""}" data-revealed="${revealed}" data-reveal-to="${revealTo}" data-hand="${state.handNumber || 0}">
      <div class="board-row" aria-label="${esc(t("table.boardAria", { open: revealed, hidden: 5 - revealed }))}">
        ${cards.join("")}
      </div>
      <p class="board-count">${boardLine(state, revealed)}</p>
    </div>
  `;
}

function boardLine(state, revealed) {
  if (isVirtual(state)) {
    if (state.phase === "handEnd") return "";
    const pot = state.players.reduce((sum, player) => sum + (player.stake || 0), 0);
    return esc(t("table.pot", { pot: labelDrinks(pot) }));
  }
  if (state.phase === "betting" && revealed > 0 && revealed < 5) {
    return t("table.boardOpen", { open: revealed, hidden: 5 - revealed });
  }
  return t("table.boardOpen", { open: revealed, hidden: 5 - revealed });
}

function bestCodes(state) {
  const hands = state.showdownHands;
  if (!isVirtual(state) || !hands || !hands.length) return null;
  if (state.phase === "betting" || state.phase === "reveal") return null;
  const winners = hands.filter((hand) => hand.winner);
  if (!winners.length) return null;
  return new Set(winners.flatMap((hand) => hand.best || []));
}

/* ---------- Gracze ---------- */

export function playerStatus(player) {
  if (player.winner) return t("status.wins");
  if (!player.inHand) return t("status.nextHand");
  if (player.status === "folded") return t("status.fold");
  if (player.status === "allin") return t("status.allin");
  if (player.turn) return t("status.turn");
  if (player.acted && player.stake > 0) return t("status.inStake", { n: drinkNumber(player.stake) });
  if (player.status === "waiting") return t("status.waiting");
  return t("status.in");
}

function seatsHtml(state, clientId) {
  return `
    <div class="seats" role="list">
      ${state.players
        .map((player) => {
          const cls = [
            "seat",
            player.turn ? "is-turn" : "",
            player.status === "folded" || !player.inHand ? "is-folded" : "",
            player.status === "allin" ? "is-allin" : "",
            player.winner ? "is-winner" : "",
            player.connected ? "" : "is-off",
          ]
            .filter(Boolean)
            .join(" ");
          const nick = player.id === clientId ? t("lobby.youCap") : player.nick;
          return `
          <div class="${cls}" role="listitem" data-seat="${esc(player.id)}">
            ${avatarHtml(player)}
            <b>${esc(nick)}${player.dealer ? `<span class="seat-dealer" title="${esc(t("status.deals"))}">D</span>` : ""}</b>
            <small>${esc(playerStatus(player))}</small>
          </div>`;
        })
        .join("")}
    </div>
  `;
}

export function rosterSheetHtml(state, clientId, ui = {}) {
  const host = state.you.isHost;
  const tab = ui.tab || "players";
  const room = state.room;
  const kicker = [room ? t("rooms.code", { id: room.id }) : null, state.handNumber ? t("host.handN", { n: state.handNumber }) : null]
    .filter(Boolean)
    .join(" · ");
  const tabBtn = (id, label) =>
    `<button class="seg-opt${tab === id ? " is-on" : ""}" type="button" data-act="sheet-tab" data-tab="${id}" aria-pressed="${tab === id}">${esc(
      label
    )}</button>`;
  const deciding =
    state.phase === "betting" && state.decision ? state.players.find((player) => player.id === state.decision.playerId) : null;
  let body = "";
  if (tab === "players") {
    body = `
      ${
        host && deciding && state.host.skip && deciding.id !== clientId
          ? `<button class="quick-skip" type="button" data-act="skip">${icon("next")}<span><b>${esc(
              t("watch.skipNick", { nick: deciding.nick })
            )}</b><small>${esc(t("host.skipSub"))}</small></span></button>`
          : ""
      }
      ${host ? `<p class="hint setup-tip">${esc(t("host.tapPlayer"))}</p>` : ""}
      <div class="plist">${playersListHtml(state, clientId, { ...ui, scope: "sheet", statusText: playerStatus })}</div>`;
  } else if (tab === "table") {
    body = `
      ${
        host
          ? `<div class="section-head"><h2>${esc(t("settings.title"))}</h2></div>${stakesPanelHtml(state)}`
          : `<div class="section-head"><h2>${esc(t("settings.title"))}</h2></div><div class="chips">${chipsHtml(state)}</div>`
      }
      <div class="section-head"><h2>${esc(t("host.device"))}</h2></div>
      <div class="pref-list">
        <button class="pref" type="button" data-sheet="lang"><span>${esc(t("sheet.language"))}</span><b>${esc(
          t(`lang.${getLocale()}`)
        )}</b></button>
        <button class="pref" type="button" data-sheet="mute"><span>${esc(t("host.sound"))}</span><b id="sheet-mute"></b></button>
      </div>`;
  } else {
    body = `
      ${inviteCardHtml(state, ui.shareIndex || 0)}
      <p class="hint">${esc(t("lobby.wifiShort"))}</p>
      ${
        inApp
          ? `<button class="pref app-pref" type="button" data-sheet="app"><span>${esc(t("sheet.appPanel"))}</span>${icon("next")}</button>`
          : ""
      }`;
  }
  return `
    <div class="sheet-backdrop" data-sheet="close"></div>
    <div class="sheet-card" role="dialog" aria-modal="true" aria-label="${esc(t("sheet.title"))}">
      <div class="sheet-handle"></div>
      <div class="sheet-top">
        <div>
          <p class="kicker">${esc(kicker || t("sheet.atTable"))}</p>
          <h2>${esc(t("host.sheetTitle"))}</h2>
        </div>
        <button class="icon-btn" type="button" data-sheet="close" aria-label="${esc(t("sheet.close"))}">${icon("close")}</button>
      </div>
      <div class="seg seg-tabs" role="tablist">
        ${tabBtn("players", t("host.tabPlayers", { n: state.players.length }))}
        ${tabBtn("table", host ? t("host.tabTable") : t("host.tabSettings"))}
        ${tabBtn("invite", t("host.tabInvite"))}
      </div>
      <div class="sheet-body">${body}</div>
      ${ui.qrZoom ? qrZoomHtml(state, ui.shareIndex || 0) : ""}
    </div>
  `;
}

/* ---------- Oglądanie cudzej tury ---------- */

function watchActionLabel(action) {
  if (action === "fold") return t("watch.fold");
  if (action === "allin") return t("watch.allin");
  return t("watch.enter");
}

export function streetQueue(state) {
  if (!state || state.phase !== "betting") return [];
  const turnId =
    (state.decision && state.decision.playerId) || (state.players.find((player) => player.turn) || {}).id;
  if (!turnId) return [];
  const start = state.players.findIndex((player) => player.id === turnId);
  if (start < 0) return [];
  const pending = [];
  for (let step = 0; step < state.players.length; step += 1) {
    const player = state.players[(start + step) % state.players.length];
    if (!player.inHand || player.status === "folded") continue;
    if (player.status === "active" && !player.acted) pending.push(player);
  }
  return pending;
}

function queueHtml(state, clientId, skipFirst) {
  const pending = streetQueue(state);
  const next = skipFirst ? pending.slice(1) : pending;
  if (!next.length) return `<p class="queue-empty">${esc(t("queue.lastOne"))}</p>`;
  return `
    <div class="queue">
      <p class="queue-title">${esc(t("queue.next"))}</p>
      <div class="queue-list">
        ${next
          .slice(0, 5)
          .map((player, index) => {
            const me = player.id === clientId;
            return `
            <div class="queue-item${me ? " is-me" : ""}">
              <span class="queue-pos">${index + 1}</span>
              ${avatarHtml(player, "sm")}
              <b>${esc(me ? t("lobby.youCap") : player.nick)}</b>
              ${me ? `<small>${esc(index === 0 ? t("queue.youNext") : t("queue.youIn", { n: index + 1 }))}</small>` : ""}
            </div>`;
          })
          .join("")}
        ${next.length > 5 ? `<div class="queue-more">+${next.length - 5}</div>` : ""}
      </div>
    </div>
  `;
}

export function watchPanelHtml(state, subject, clientId) {
  const waiting = subject.mode === "wait";
  const player = state.players.find((item) => item.id === subject.playerId) || { id: subject.playerId, nick: subject.nick };
  if (!waiting) {
    return `
      <div class="watch is-done" data-watch-mode="done" data-watch-key="${esc(subject.key)}">
        <div class="watch-verdict watch-verdict-${esc(subject.action)}">
          ${avatarHtml(player)}
          <p class="watch-verdict-nick">${esc(subject.nick)}</p>
          <p class="watch-verdict-label">${esc(watchActionLabel(subject.action))}</p>
          ${subject.action === "fold" ? "" : `<div class="watch-verdict-glasses">${glassesHtml(subject.stake)}</div>`}
        </div>
        ${queueHtml(state, clientId, false)}
      </div>
    `;
  }
  return `
    <div class="watch" data-watch-mode="wait" data-watch-key="${esc(subject.key)}">
      <div class="turn-ring">${avatarHtml(player)}</div>
      <p class="watch-kicker">${esc(t("queue.now"))}</p>
      <h2 class="watch-nick">${esc(subject.nick)}</h2>
      <p class="watch-line">${esc(waitLineFor(subject.nick, subject.key))}</p>
      ${queueHtml(state, clientId, true)}
      ${
        state.you.isHost && state.host.skip
          ? `<button class="btn ghost small watch-skip" type="button" data-act="skip">${esc(t("watch.skipNick", { nick: subject.nick }))}</button>`
          : ""
      }
    </div>
  `;
}

/* ---------- Showdown: głosowanie albo układy ---------- */

function votePanelHtml(state) {
  const vote = state.vote || { need: 1, needPct: 60, total: 0, voters: state.players.length, counts: {}, mine: null };
  const title = t(pickLine(["vote.0", "vote.1", "vote.2"], `${state.handNumber}:vote`));
  return `
    <div class="end-panel vote-panel">
      <p class="end-kicker">${esc(t("vote.kicker"))}</p>
      <h2 class="end-title">${esc(title)}</h2>
      <p class="end-sub">${esc(t("vote.subShort", { need: vote.need, total: vote.total, voters: vote.voters }))}</p>
      <div class="vote-list">
        ${(state.alive || [])
          .map((player) => {
            const count = (vote.counts && vote.counts[player.id]) || 0;
            const mine = vote.mine === player.id;
            const pct = vote.need ? Math.min(100, Math.round((count / vote.need) * 100)) : 0;
            return `
              <button class="vote-card${mine ? " is-mine" : ""}" type="button" data-act="winner" data-id="${esc(player.id)}" aria-pressed="${mine}">
                <span class="vote-bar" style="width:${pct}%"></span>
                <span class="vote-nick">${esc(player.nick)}</span>
                <span class="vote-meta">${esc(t("vote.count", { count, need: vote.need }))}</span>
              </button>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

const RANK_EN = { T: "10", J: "Jack", Q: "Queen", K: "King", A: "Ace" };

export function handName(hand) {
  if (!hand) return "";
  if (getLocale() === "pl" && hand.name) return hand.name;
  const params = {};
  Object.entries(hand.params || {}).forEach(([key, value]) => {
    params[key] = RANK_EN[value] || value;
  });
  const key = `hand.${hand.key}`;
  const text = t(key, params);
  return text === key ? hand.name || "" : text;
}

function showdownHandsHtml(state, clientId, compact = false) {
  const hands = state.showdownHands || [];
  const inHand = new Set(hands.map((hand) => hand.playerId));
  const folded = state.players.filter((player) => !inHand.has(player.id) && player.inHand !== false);
  let place = 0;
  let lastKey = "";
  const rows = hands.map((hand) => {
    const key = hand.winner ? "w" : JSON.stringify(hand.hand);
    if (key !== lastKey) place += 1;
    lastKey = key;
    return `
      <div class="hand-row${hand.winner ? " is-winner" : ""}" data-showdown="${esc(hand.playerId)}">
        <span class="hand-row-place">${place}</span>
        <span class="hand-row-cards">${(hand.cards || []).map((code) => cardFaceHtml(code)).join("")}</span>
        <span class="hand-row-main">
          <b>${esc(hand.playerId === clientId ? t("lobby.youCap") : hand.nick)}</b>
          <small>${esc(handName(hand.hand))}</small>
        </span>
        <span class="tag${hand.winner ? " gold" : ""}">${esc(hand.winner ? t("showdown.wins") : t("showdown.roulette"))}</span>
      </div>`;
  });
  const foldRows = folded.map(
    (player) => `
      <div class="hand-row is-folded">
        <span class="hand-row-place">–</span>
        <span class="hand-row-main"><b>${esc(player.nick)}</b><small>${esc(t("status.fold"))}</small></span>
        <span class="tag mute">${esc(t("status.fold"))}</span>
      </div>`
  );
  return `
    <div class="end-panel">
      ${
        compact
          ? ""
          : `<p class="end-kicker">${esc(t("showdown.kicker"))}</p>
      <h2 class="end-title">${esc(promptText(state) || t("showdown.title"))}</h2>`
      }
      <div class="hands">${rows.join("")}${foldRows.join("")}</div>
    </div>
  `;
}

/* ---------- Podsumowanie ---------- */

function summaryPanelHtml(state, clientId) {
  const summary = state.summary;
  const ready = state.ready || { count: 0, total: state.players.length, mine: false };
  const me = summary
    ? summary.players.find((player) => player.id === clientId)
    : state.players.find((player) => player.id === clientId);
  const myDrank = me ? me.drank || me.handDrank || 0 : 0;
  const myOwed = me ? me.owed || 0 : 0;
  const total = summary ? summary.totalDrank : state.players.reduce((sum, p) => sum + (p.handDrank || 0), 0);
  const rows = summary ? summary.players : state.players;
  const champ = summary && summary.winnerNick ? summary.winnerNick : t("summary.nobody");
  return `
    <div class="end-panel summary-panel">
      <p class="end-kicker">${esc(t("summary.kicker"))}</p>
      <h2 class="end-title">${esc(t("summary.winner", { nick: champ }))}</h2>
      <p class="end-sub">${esc(
        t("summary.sub", { hand: summary ? summary.handNumber : state.handNumber, total: drinkNumber(total) })
      )}</p>
      ${
        state.you.seated
          ? `<div class="summary-hero" data-owed-id="summary-mine" data-owed="${myDrank}">
              <div>
                <span class="summary-hero-label">${esc(t("summary.youThisHand"))}</span>
                <span class="summary-hero-owed">${esc(t("summary.owedTotal", { n: drinkNumber(myOwed) }))}</span>
              </div>
              ${glassesHtml(myDrank)}
            </div>`
          : ""
      }
      <div class="summary-list">
        ${rows
          .map((player) => {
            const drank = player.drank != null ? player.drank : player.handDrank || 0;
            const owed = player.owed || 0;
            const flags = [];
            if (player.winner) flags.push(t("status.wins"));
            if (player.folded) flags.push(t("status.fold"));
            if (player.allin) flags.push(t("status.allin"));
            if (!player.winner && drank > 0) flags.push(t("summary.drinks"));
            const readyPlayer = state.players.find((item) => item.id === player.id);
            if (readyPlayer && readyPlayer.ready) flags.push(t("summary.isReady"));
            return `
              <div class="summary-row${player.winner ? " is-winner" : ""}">
                <div>
                  <b>${esc(player.nick)}</b>
                  <small>${flags.length ? esc(flags.join(" · ")) : esc(t("summary.clean"))}</small>
                </div>
                <div class="summary-row-stats">
                  <span>${esc(t("summary.now", { n: drinkNumber(drank) }))}</span>
                  <span>${esc(t("summary.total", { n: drinkNumber(owed) }))}</span>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

export function summaryCtaHtml(state) {
  const ready = state.ready || { count: 0, total: state.players.length, mine: false };
  return `
    <div class="cta">
      ${
        state.you.seated
          ? `<button class="btn solid" type="button" data-act="ready" ${ready.mine ? "disabled" : ""}>
              ${esc(ready.mine ? t("summary.readyMine") : t("summary.readyBtn"))} · ${ready.count}/${ready.total}
            </button>`
          : ""
      }
      ${state.you.isHost ? `<button class="btn ghost small" type="button" data-act="next">${esc(t("summary.force"))}</button>` : ""}
    </div>
  `;
}

/* ---------- Środek stołu ---------- */

function myTurnHtml(state, clientId) {
  const me = state.players.find((player) => player.id === clientId);
  const stake = me ? me.stake || 0 : 0;
  const d = state.decision;
  const safePct = d.safePct != null ? d.safePct : d.safeDen ? Math.round((d.safeNum / d.safeDen) * 100) : 100;
  const foldRisk = Math.max(0, 100 - safePct);
  return `
    <p class="who gold">${esc(t("headline.yourMove"))}</p>
    <h2 class="name">${esc(d.allInLive ? t("turn.callAllIn") : t("turn.question"))}</h2>
    <div class="tiles">
      <div class="tile" data-owed-id="mine-stake" data-owed="${stake}">
        <small>${esc(t("table.yourPot"))}</small>
        <b>${esc(labelDrinks(stake))}</b>
      </div>
      <div class="tile">
        <small>${esc(t("turn.foldRisk"))}</small>
        <b class="${foldRisk > 0 ? "risk" : ""}">${foldRisk}%</b>
      </div>
    </div>
    ${queueHtml(state, clientId, true)}
  `;
}

function centerHtml(state, clientId, helpers) {
  const turn = state.players.find((player) => player.turn);
  const mine = !!(state.decision && state.decision.playerId === clientId && state.phase === "betting");
  if (state.phase === "reveal") {
    const line = t(pickLine(["reveal.0", "reveal.1", "reveal.2"], `${state.handNumber}:${state.street}:reveal`));
    return `<p class="reveal-line">${esc(line)}</p>${
      state.you.isHost && state.host.reveal
        ? `<button class="btn ghost small" style="max-width:220px;margin-top:14px" type="button" data-act="reveal">${esc(
            t("table.revealNow")
          )}</button>`
        : ""
    }`;
  }
  if (state.phase === "roulette" && state.roulette) {
    return `<p class="who">${esc(t("headline.spin"))}</p><h2 class="name">${esc(state.roulette.nick)}</h2>`;
  }
  if (state.phase === "betting") {
    if (mine) return myTurnHtml(state, clientId);
    if (helpers.isWatchingOthers()) return watchPanelHtml(state, helpers.watchSubject(), clientId);
  }
  if (!turn) return `<h2 class="prompt">${esc(promptText(state) || t("headline.chill"))}</h2>`;
  return `
    <p class="who">${esc(t("headline.queue"))}</p>
    <h2 class="name">${esc(turn.nick)}</h2>
    <p class="hint">${esc(waitLineFor(turn.nick, `${turn.id}:${state.street}:${state.handNumber}`))}</p>
  `;
}

/* ---------- Moja ręka (karty wirtualne) ---------- */

function handHtml(state, ui) {
  if (!isVirtual(state) || !state.you.seated) return "";
  const cards = state.myCards || [];
  if (cards.length !== 2) return "";
  const me = state.players.find((player) => player.id === ui.clientId);
  const folded = me && me.status === "folded";
  const hidden = !!ui.handHidden;
  const name = state.myHand ? handName(state.myHand) : "";
  return `
    <div class="hand${folded ? " is-folded" : ""}">
      <div class="hand-info">
        <small>${esc(folded ? t("hand.foldedLabel") : t("hand.yours"))}</small>
        <span class="hand-name">${esc(hidden ? t("hand.hidden") : name || "—")}</span>
      </div>
      <button class="hand-cards${hidden ? " is-hidden" : ""}" type="button" data-act="toggle-hand"
        aria-label="${esc(hidden ? t("hand.show") : t("hand.hide"))}" aria-pressed="${hidden}">
        ${cards.map((code) => (hidden ? cardBackHtml() : cardFaceHtml(code))).join("")}
      </button>
    </div>
  `;
}

/* ---------- Dock z akcjami ---------- */

export function actionDockHtml(state, clientId) {
  const decision = state.decision;
  if (!decision) return "";
  const odds = drinkOdds(state, clientId);
  const safePct =
    decision.safePct != null
      ? decision.safePct
      : decision.safeDen
        ? Math.round((decision.safeNum / decision.safeDen) * 100)
        : 100;
  const enterPct = decision.allInLive ? odds.allInPct : odds.streetPct;
  const mode = decision.canAllIn ? "has-allin" : "two";
  const foldMeta = safePct >= 100 ? t("dock.foldFree") : t("dock.foldRisk", { pct: 100 - safePct });
  return `
    <div class="dock-panel" data-dock-key="${esc(
      `${getLocale()}:${decision.playerId}:${decision.addAmount}:${decision.allInLive ? 1 : 0}:${state.settings.allIn}:${enterPct}:${safePct}`
    )}">
      <div class="actions ${mode}">
        <button class="act fold" type="button" data-act="fold">
          <span class="act-label">${esc(t("dock.fold"))}</span>
          <span class="act-meta">${esc(foldMeta)}</span>
        </button>
        <button class="act enter" type="button" data-act="enter">
          <span class="act-label">${esc(decision.allInLive ? t("dock.call") : t("dock.enter"))}</span>
          <span class="act-meta">${esc(
            decision.allInLive ? labelDrinks(state.settings.allIn) : t("dock.plus", { n: labelDrinks(decision.addAmount) })
          )}</span>
        </button>
        ${
          decision.canAllIn
            ? `<button class="act allin" type="button" data-act="allin">
                <span class="act-label">${esc(t("dock.allin"))}</span>
                <span class="act-meta">${esc(labelDrinks(state.settings.allIn))}</span>
              </button>`
            : ""
        }
      </div>
    </div>
  `;
}

/* ---------- Cały stół ---------- */

export function tableHtml(state, clientId, helpers) {
  const ui = { clientId, handHidden: helpers.handHidden };
  const voting = state.phase === "showdown";
  const summarizing = state.phase === "handEnd";
  const virtualShowdown =
    isVirtual(state) && (state.showdownHands || []).length && (voting || (state.phase === "roulette" && state.roulette && state.roulette.trigger !== "fold"));
  const street = Math.max(0, Math.min(3, state.street || 0));
  const streetBar = [0, 1, 2, 3].map((i) => `<i class="${i <= street ? "on" : ""}"></i>`).join("");
  let body;
  if (summarizing) {
    body = `${summaryPanelHtml(state, clientId)}${
      isVirtual(state) && (state.showdownHands || []).length ? showdownHandsHtml(state, clientId, true) : ""
    }${summaryCtaHtml(state)}`;
  } else if (virtualShowdown) {
    body = showdownHandsHtml(state, clientId);
  } else if (voting) {
    body = votePanelHtml(state);
  } else {
    body = `<div class="center">${centerHtml(state, clientId, helpers)}</div>${handHtml(state, ui)}`;
  }
  return `
    <section class="table-layout phase-${esc(state.phase)}">
      <div class="topbar">
        <div class="topbar-text">
          <small>${esc(
            `${t("table.hand", { n: state.handNumber || "—" })} · ${isVirtual(state) ? t("mode.virtualShort") : t("mode.physicalShort")}`
          )}</small>
          <b>${esc(streetText(state))}</b>
        </div>
        <button class="roster-btn" type="button" data-roster aria-label="${esc(t("table.rosterHint"))}">
          ${icon("people")}${esc(t("table.roster"))}
        </button>
      </div>
      <div class="street-bar" aria-hidden="true">${streetBar}</div>
      <div class="felt">${boardHtml(state)}</div>
      ${summarizing ? "" : seatsHtml(state, clientId)}
      ${body}
    </section>
  `;
}

export function queueHudHtml() {
  return { hidden: true, html: "" };
}

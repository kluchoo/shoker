import { createAnim } from "./anim.js";
import { appClientId, appOpenPanel, appShare, inApp } from "./app-bridge.js";
import { chime, isAudioOn, toggleAudio, unlockAudio } from "./audio.js";
import { minAllInForEntry } from "./format.js";
import {
  getLocale,
  listLocales,
  onLocaleChange,
  promptText,
  serverMessage,
  setLocale,
  t,
} from "./i18n.js";
import { lobbyHtml } from "./lobby.js";
import { menuHtml, updateMenuPlayers } from "./menu.js";
import { actionDockHtml, queueHudHtml, rosterSheetHtml, tableHtml } from "./table.js";
import { createRoom, fetchRooms, normalizeCode, roomCodeFromUrl, roomGoneHtml, roomListHtml, roomsHtml } from "./rooms.js";
import { presetValues } from "./host.js";
import { minefieldClick, minefieldHtml } from "./minefield.js";
import { loadCards } from "./ui.js";

const root = document.getElementById("root");
const overlay = document.getElementById("overlay");
const sheet = document.getElementById("sheet");
const toast = document.getElementById("toast");
const net = document.getElementById("net");
const live = document.getElementById("live");
const muteBtn = document.getElementById("mute");
const langBtn = document.getElementById("lang");
const langMenu = document.getElementById("lang-menu");
const langList = document.getElementById("lang-list");
const langTitle = document.getElementById("lang-menu-title");
const queueHud = document.getElementById("queue-hud");
const dock = document.getElementById("dock");

const clientId = loadId();
document.body.classList.toggle("in-app", inApp);
const ctx = {
  state: null,
  overlay,
  reduceMotion: false,
  pourTl: null,
  lastPourKey: "",
  revealTl: null,
  lastRevealKey: "",
  cardTl: null,
  lastBoardKey: "",
  lastRevealed: -1,
  lastOddsPct: null,
  owedMap: {},
  lastStake: "",
  lastWho: "",
  lastPrompt: "",
  spinTl: null,
  verdictTw: null,
  shownSpin: null,
  dockTl: null,
  dockOpen: false,
  dockKey: "",
  chooseView,
};

let mounted = "";
let toastTimer = null;
let sheetOpen = false;
let watchFlash = null;
let watchFlashTimer = null;
let lastTableDomKey = "";
let menuStep = "join";
// Kod pokoju z adresu (/r/K7QX). Bez kodu strona pokazuje listę pokoi w sieci.
const roomCode = roomCodeFromUrl();
let roomGone = false;
let roomsData = null;
let roomsKey = "";
let creatingRoom = false;
let shareIndex = 0;
// Zarządzanie stołem: rozwinięty gracz, potwierdzenie wyrzucenia, zakładka arkusza, powiększony QR.
let expandedPlayer = null;
let kickConfirm = null;
let sheetTab = "players";
let qrZoom = false;
let handHidden = false;
let lastNoticeId = null;

const anim = createAnim(ctx);

if (window.gsap) {
  gsap.defaults({ ease: "power3.out", overwrite: "auto" });
  gsap.matchMedia().add("(prefers-reduced-motion: reduce)", () => {
    ctx.reduceMotion = true;
    return () => {
      ctx.reduceMotion = false;
    };
  });
}

const socket = io({ autoConnect: false, auth: { room: roomCode || "" } });

function syncChrome() {
  document.documentElement.lang = getLocale();
  muteBtn.textContent = isAudioOn() ? t("mute.on") : t("mute.off");
  muteBtn.setAttribute("aria-label", muteBtn.textContent);
  net.textContent = t("net.offline");
  if (langBtn) {
    langBtn.setAttribute("aria-label", t("prefs.title"));
    langBtn.title = t("prefs.title");
  }
  if (langTitle) langTitle.textContent = t("lang.choose");
  const sheetMute = document.getElementById("sheet-mute");
  if (sheetMute) sheetMute.textContent = isAudioOn() ? t("host.on") : t("host.off");
  renderLangMenu();
}

function renderLangMenu() {
  if (!langList) return;
  langList.innerHTML = listLocales()
    .map(
      (item) => `
      <button type="button" class="lang-option${item.code === getLocale() ? " is-active" : ""}" data-lang="${item.code}">
        <span class="lang-flag">${item.flag}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join("");
}

function closeLangMenu() {
  if (!langMenu) return;
  langMenu.hidden = true;
  langBtn?.setAttribute("aria-expanded", "false");
}

function toggleLangMenu() {
  if (!langMenu) return;
  const open = langMenu.hidden;
  langMenu.hidden = !open;
  langBtn?.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) renderLangMenu();
}

syncChrome();
loadCards(() => {
  mounted = "";
  lastTableDomKey = "";
  render();
});
onLocaleChange(() => {
  syncChrome();
  mounted = "";
  lastTableDomKey = "";
  render();
});

muteBtn.addEventListener("click", () => {
  toggleAudio();
  syncChrome();
  unlockAudio();
});

langBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleLangMenu();
});

langMenu?.addEventListener("click", (event) => {
  const option = event.target.closest("[data-lang]");
  if (!option) return;
  setLocale(option.dataset.lang);
  closeLangMenu();
});

document.addEventListener("click", (event) => {
  if (!langMenu || langMenu.hidden) return;
  if (event.target.closest("#lang") || event.target.closest("#lang-menu")) return;
  closeLangMenu();
});

socket.on("connect", () => {
  net.hidden = true;
  socket.emit("hello", { clientId });
  // W aplikacji telefon jest hostem stołu, nawet zanim usiądzie do gry.
  if (inApp) socket.emit("host", {});
});

socket.on("disconnect", () => {
  net.hidden = false;
});

socket.on("state", (next) => {
  const had = ctx.state;
  const wasTurn = had && had.decision && had.decision.playerId === clientId && had.phase === "betting";
  captureWatchAction(had, next);
  ctx.state = next;
  if (next.notice && next.notice.id != null && next.notice.id !== lastNoticeId) {
    const first = lastNoticeId === null && !had;
    lastNoticeId = next.notice.id;
    if (!first) showToast(t(next.notice.key, next.notice.params || undefined) || next.notice.text);
  }
  if (ctx.state.phase !== "betting") clearWatchFlash(false);
  const nowTurn = ctx.state.decision && ctx.state.decision.playerId === clientId && ctx.state.phase === "betting";
  if (had && nowTurn && !wasTurn) {
    if (navigator.vibrate) navigator.vibrate(40);
    chime(660, 0.08, "triangle", 0.05);
  }
  render();
});

socket.on("toast", (payload) => showToast(serverMessage(payload)));
function onRoomGone() {
  roomGone = true;
  ctx.state = null;
  socket.io.opts.reconnection = false;
  socket.disconnect();
  net.hidden = true;
  render();
}
socket.on("roomMissing", onRoomGone);
socket.on("roomClosed", onRoomGone);
if (roomCode) socket.connect();
else startRoomBrowser();

function startRoomBrowser() {
  net.hidden = true;
  const load = () =>
    fetchRooms()
      .then((data) => {
        roomsData = data;
        render();
      })
      .catch(() => {});
  load();
  setInterval(load, 2500);
}

root.addEventListener("click", onClick);
dock?.addEventListener("click", onClick);
root.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "code-form") {
    const field = document.getElementById("room-code");
    const code = normalizeCode(field && field.value);
    if (code) window.location.href = `/r/${code}`;
    else showToast(t("rooms.badCode"));
    return;
  }
  sendJoin();
});
root.addEventListener("input", (event) => {
  if (event.target.id !== "soplica") return;
  const readout = document.getElementById("soplica-readout") || sheet.querySelector("#soplica-readout");
  if (readout) readout.textContent = `${event.target.value}%`;
});
root.addEventListener("change", (event) => {
  if (event.target.id !== "soplica") return;
  sendSettings({ soplica: Number(event.target.value) });
});
sheet.addEventListener("click", onSheetClick);
sheet.addEventListener("input", (event) => {
  if (event.target.id !== "soplica") return;
  const readout = sheet.querySelector("#soplica-readout");
  if (readout) readout.textContent = `${event.target.value}%`;
});
sheet.addEventListener("change", (event) => {
  if (event.target.id !== "soplica") return;
  sendSettings({ soplica: Number(event.target.value) });
});

function loadId() {
  const fromApp = appClientId();
  if (fromApp) return fromApp;
  const key = "shoker-id";
  let id = localStorage.getItem(key);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = uuid();
    localStorage.setItem(key, id);
  }
  return id;
}

function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function renderRooms(fresh) {
  if (dock) dock.hidden = true;
  document.body.classList.remove("table-view", "dock-open");
  if (fresh) {
    roomsKey = "";
    root.innerHTML = roomsHtml(roomsData, { creating: creatingRoom });
  }
  const key = JSON.stringify(roomsData ? roomsData.rooms : null);
  if (key === roomsKey) return;
  roomsKey = key;
  const list = document.getElementById("room-list");
  const count = document.getElementById("rooms-count");
  if (list) list.innerHTML = roomListHtml(roomsData);
  if (count) count.textContent = roomsData && roomsData.rooms.length ? String(roomsData.rooms.length) : "";
}

function chooseView(current) {
  if (!roomCode) return "rooms";
  if (roomGone) return "gone";
  if (!current) return "wait";
  if (!current.you.isHost && !current.you.seated) return "menu";
  return current.phase === "lobby" ? "lobby" : "table";
}

function render() {
  const state = ctx.state;
  const view = chooseView(state);
  const viewChanged = (view === "menu" ? `menu:${menuStep}` : view) !== mounted;
  document.body.classList.toggle(
    "your-turn",
    !!(state && state.phase === "betting" && state.decision && state.decision.playerId === clientId)
  );
  if (view !== "menu") menuStep = "join";
  const mountKey = view === "menu" ? `menu:${menuStep}` : view;
  if (view === "rooms") {
    renderRooms(mountKey !== mounted);
    mounted = mountKey;
    return;
  }
  if (mountKey !== mounted) {
    mounted = mountKey;
    if (view === "gone") root.innerHTML = roomGoneHtml(roomCode);
    if (view === "menu") root.innerHTML = menuHtml(state, menuStep);
    if (view === "wait") root.innerHTML = `<p class="wait">${t("wait.connecting")}</p>`;
  }
  if (state && state.game === "minefield" && (view === "lobby" || view === "table")) {
    renderMinefield(state, view);
    return;
  }
  lastMinefieldHtml = "";
  if (view === "menu") updateMenuPlayers(state);
  if (view === "lobby") {
    lastTableDomKey = "";
    const field = document.getElementById("seat-nick");
    const typing = field && document.activeElement === field;
    const draft = field ? field.value : "";
    root.innerHTML = lobbyHtml(state, clientId, { shareIndex, expanded: expandedPlayer, kickConfirm, qrZoom });
    const again = document.getElementById("seat-nick");
    if (again && draft) {
      again.value = draft;
      if (typing) again.focus();
    }
  }
  if (view === "table") {
    const key = tableDomKey(state);
    const revealBusy =
      state.phase === "reveal" &&
      !!ctx.revealTl &&
      lastTableDomKey.startsWith(`reveal|${state.street}|${state.handNumber}|`);
    if (key !== lastTableDomKey && !revealBusy) {
      lastTableDomKey = key;
      root.innerHTML = tableHtml(state, clientId, {
        isWatchingOthers,
        watchSubject,
        handHidden,
      });
    }
  } else if (view !== "lobby") {
    lastTableDomKey = "";
  }
  document.body.classList.toggle("table-view", view === "table" || view === "lobby");
  document.body.classList.toggle("lobby-view", view === "lobby");
  document.body.classList.toggle("watching", view === "table" && isWatchingOthers());
  document.body.classList.toggle("is-revealing", view === "table" && state && state.phase === "reveal");
  document.body.classList.toggle("is-voting", view === "table" && state && state.phase === "showdown");
  document.body.classList.toggle("is-summary", view === "table" && state && state.phase === "handEnd");
  syncQueueHud();
  syncDock();
  syncSheet();
  anim.syncRoulette();
  syncLive();
  anim.animate(viewChanged);
}

// Pole minowe ma własny widok (public/js/minefield.js); stół pokera i dok zostają ukryte.
let lastMinefieldHtml = "";
let lastMinefieldTurn = null;
function renderMinefield(state, view) {
  const field = document.getElementById("seat-nick");
  const typing = field && document.activeElement === field;
  const draft = field ? field.value : "";
  const html = minefieldHtml(state, clientId, { shareIndex });
  if (html !== lastMinefieldHtml) {
    lastMinefieldHtml = html;
    root.innerHTML = html;
    const again = document.getElementById("seat-nick");
    if (again && draft) {
      again.value = draft;
      if (typing) again.focus();
    }
  }
  lastTableDomKey = "";
  const myTurn = state.turnId === clientId && ["build", "bid", "reveal"].includes(state.phase);
  if (myTurn && lastMinefieldTurn !== `${state.round}|${state.phase}|${state.turnId}`) {
    if (navigator.vibrate) navigator.vibrate(40);
    chime(660, 0.08, "triangle", 0.05);
  }
  lastMinefieldTurn = myTurn ? `${state.round}|${state.phase}|${state.turnId}` : null;
  document.body.classList.toggle("table-view", true);
  document.body.classList.toggle("lobby-view", view === "lobby");
  document.body.classList.remove("watching", "is-revealing", "is-voting", "is-summary", "your-turn");
  syncDock();
  syncSheet();
}

function syncDock() {
  if (!dock) return;
  const state = ctx.state;
  const want =
    !!state &&
    chooseView(state) === "table" &&
    state.phase === "betting" &&
    state.decision &&
    state.decision.playerId === clientId;

  if (!want) {
    anim.hideDock();
    return;
  }

  const html = actionDockHtml(state, clientId);
  const nextKey = html.match(/data-dock-key="([^"]*)"/)?.[1] || "";
  if (!ctx.dockOpen || nextKey !== ctx.dockKey) {
    ctx.dockKey = nextKey;
    dock.hidden = false;
    dock.innerHTML = html;
    document.body.classList.add("dock-open");
    anim.showDock();
  }
}

function tableDomKey(current) {
  if (!current) return "";
  const watch = isWatchingOthers() ? watchSubject().key : "play";
  const people = current.players
    .map(
      (player) =>
        `${player.id}:${player.status}:${player.acted ? 1 : 0}:${player.turn ? 1 : 0}:${player.ready ? 1 : 0}:${
          player.votedFor || ""
        }:${player.stake}:${player.owed}:${player.handDrank || 0}:${player.connected ? 1 : 0}`
    )
    .join(",");
  const vote = current.vote ? `${current.vote.total}:${current.vote.mine || ""}` : "";
  const ready = current.ready ? `${current.ready.count}:${current.ready.mine ? 1 : 0}` : "";
  return [
    current.phase,
    current.street,
    current.handNumber || 0,
    current.allInActive ? 1 : 0,
    current.promptKey || current.prompt || "",
    current.decision ? current.decision.playerId : "",
    current.decision && current.decision.allInLive ? 1 : 0,
    watch,
    people,
    current.winnerId || "",
    vote,
    ready,
    current.summary ? current.summary.totalDrank : "",
    getLocale(),
    current.settings ? current.settings.cardMode || "" : "",
    (current.board || []).join(""),
    (current.revealing || []).join(""),
    (current.myCards || []).join(""),
    current.myHand ? current.myHand.key + JSON.stringify(current.myHand.params || {}) : "",
    (current.showdownHands || []).map((hand) => `${hand.playerId}:${hand.winner ? 1 : 0}`).join(","),
    current.roulette ? `${current.roulette.id}:${current.roulette.trigger || ""}` : "",
    handHidden ? 1 : 0,
  ].join("|");
}

function syncSheet() {
  if (!sheet) return;
  if (chooseView(ctx.state) !== "table") {
    sheetOpen = false;
    sheet.hidden = true;
    sheet.innerHTML = "";
    return;
  }
  if (!sheetOpen) {
    sheet.hidden = true;
    return;
  }
  sheet.hidden = false;
  const scroll = sheet.querySelector(".sheet-card")?.scrollTop || 0;
  sheet.innerHTML = rosterSheetHtml(ctx.state, clientId, {
    tab: sheetTab,
    expanded: expandedPlayer,
    kickConfirm,
    shareIndex,
    qrZoom,
  });
  const card = sheet.querySelector(".sheet-card");
  if (card) card.scrollTop = scroll;
  const sheetMute = document.getElementById("sheet-mute");
  if (sheetMute) sheetMute.textContent = isAudioOn() ? t("host.on") : t("host.off");
}

function openSheet() {
  if (!ctx.state || chooseView(ctx.state) !== "table") return;
  sheetOpen = true;
  sheetTab = "players";
  expandedPlayer = null;
  kickConfirm = null;
  qrZoom = false;
  syncSheet();
  if (navigator.vibrate) navigator.vibrate(18);
  if (window.gsap) {
    const card = sheet.querySelector(".sheet-card");
    if (card) {
      gsap.from(card, {
        y: 48,
        autoAlpha: 0,
        duration: anim.motion(0.35),
        clearProps: "transform,opacity,visibility",
      });
    }
  }
}

function closeSheet() {
  sheetOpen = false;
  if (!sheet) return;
  sheet.hidden = true;
  sheet.innerHTML = "";
}

function onSheetClick(event) {
  const close = event.target.closest("[data-sheet='close']");
  if (close) {
    closeSheet();
    return;
  }
  if (event.target.closest("[data-sheet='app']")) {
    closeSheet();
    appOpenPanel();
    return;
  }
  const pref = event.target.closest("[data-sheet='lang'], [data-sheet='mute']");
  if (pref) {
    if (pref.dataset.sheet === "mute") {
      toggleAudio();
      unlockAudio();
      syncChrome();
    } else {
      const codes = listLocales().map((item) => item.code);
      setLocale(codes[(codes.indexOf(getLocale()) + 1) % codes.length]);
      syncSheet();
      syncChrome();
    }
    return;
  }
  const button = event.target.closest("[data-act]");
  if (!button || button.disabled) return;
  onClick(event);
}

function isWatchingOthers() {
  if (!ctx.state || ctx.state.phase !== "betting") return false;
  if (watchFlash) return true;
  return !!(ctx.state.decision && ctx.state.decision.playerId !== clientId);
}

function clearWatchFlash(rerender) {
  if (watchFlashTimer) {
    clearTimeout(watchFlashTimer);
    watchFlashTimer = null;
  }
  const had = !!watchFlash;
  watchFlash = null;
  if (had && rerender) render();
}

function captureWatchAction(prev, next) {
  if (!prev || !next) return;
  if (prev.phase !== "betting" || !prev.decision) return;
  const actorId = prev.decision.playerId;
  if (!actorId || actorId === clientId) return;
  const before = prev.players.find((player) => player.id === actorId);
  const after = next.players.find((player) => player.id === actorId);
  if (!before || !after) return;
  const turnMoved = !next.decision || next.decision.playerId !== actorId || next.phase !== "betting";
  const folded = before.status !== "folded" && after.status === "folded";
  const wentAllIn = before.status !== "allin" && after.status === "allin";
  const entered = (after.stake || 0) > (before.stake || 0);
  if (!turnMoved && !folded && !wentAllIn && !entered) return;
  let action = "enter";
  if (folded) action = "fold";
  else if (wentAllIn) action = "allin";
  else if (entered) action = "enter";
  else return;
  if (watchFlashTimer) clearTimeout(watchFlashTimer);
  watchFlash = {
    playerId: actorId,
    nick: after.nick,
    action,
    stake: after.stake || 0,
    id: `${actorId}:${action}:${Date.now()}`,
  };
  watchFlashTimer = setTimeout(() => {
    watchFlashTimer = null;
    watchFlash = null;
    render();
  }, ctx.reduceMotion ? 700 : 1700);
}

function watchSubject() {
  if (watchFlash) {
    return {
      mode: "done",
      key: watchFlash.id,
      nick: watchFlash.nick,
      stake: watchFlash.stake,
      action: watchFlash.action,
      playerId: watchFlash.playerId,
    };
  }
  const turn =
    ctx.state.players.find((player) => player.turn) ||
    ctx.state.players.find((player) => ctx.state.decision && player.id === ctx.state.decision.playerId);
  return {
    mode: "wait",
    key: `wait:${turn ? turn.id : "none"}:${ctx.state.street}:${ctx.state.handNumber}`,
    nick: turn ? turn.nick : "…",
    stake: turn ? turn.stake || 0 : 0,
    playerId: turn ? turn.id : null,
  };
}

function syncQueueHud() {
  if (!queueHud) return;
  const next = queueHudHtml(ctx.state, clientId, chooseView);
  queueHud.hidden = next.hidden;
  queueHud.innerHTML = next.html;
}

function syncLive() {
  if (!ctx.state) return;
  let text = "";
  if (ctx.state.phase === "betting" && ctx.state.decision) {
    const player = ctx.state.players.find((item) => item.id === ctx.state.decision.playerId);
    text = player ? t("live.turn", { nick: player.nick }) : "";
  } else if (ctx.state.promptKey || ctx.state.prompt) text = promptText(ctx.state);
  if (live.textContent !== text) live.textContent = text;
}

function onClick(event) {
  const roster = event.target.closest("[data-roster]");
  if (roster) {
    openSheet();
    return;
  }
  const menuLink = event.target.closest("[data-menu]");
  if (menuLink && menuLink.dataset.menu === "home") {
    // Wstecz z poczekalni pokoju: w aplikacji arkusz stołu, w przeglądarce lista pokoi.
    if (!appOpenPanel()) window.location.href = "/";
    return;
  }
  if (menuLink) {
    menuStep = menuLink.dataset.menu === "join" ? "join" : "home";
    render();
    if (menuStep === "join") document.getElementById("nick")?.focus({ preventScroll: true });
    return;
  }
  const button = event.target.closest("[data-act]");
  if (!button || button.disabled) return;
  unlockAudio();
  const act = button.dataset.act;
  if (
    ctx.state &&
    ctx.state.game === "minefield" &&
    minefieldClick(button, ctx.state, {
      emit: (event, payload) => socket.emit(event, payload),
      rerender: () => {
        lastMinefieldHtml = "";
        render();
      },
    })
  ) {
    return;
  }
  if (act === "start") socket.emit("start");
  if (act === "enter" || act === "fold" || act === "allin") socket.emit("act", { type: act });
  if (act === "reveal") socket.emit("reveal");
  if (act === "next") socket.emit("next");
  if (act === "ready") socket.emit("ready", { ready: true });
  if (act === "skip") socket.emit("skip");
  if (act === "kick") {
    // Pierwsze stuknięcie uzbraja przycisk, drugie wyrzuca.
    if (kickConfirm !== button.dataset.id) {
      kickConfirm = button.dataset.id;
      if (navigator.vibrate) navigator.vibrate(20);
      render();
      return;
    }
    kickConfirm = null;
    expandedPlayer = null;
    socket.emit("kick", { playerId: button.dataset.id });
  }
  if (act === "player-menu") {
    expandedPlayer = expandedPlayer === button.dataset.id ? null : button.dataset.id;
    kickConfirm = null;
    render();
  }
  if (act === "sheet-tab") {
    sheetTab = button.dataset.tab || "players";
    expandedPlayer = null;
    kickConfirm = null;
    syncSheet();
  }
  if (act === "preset") {
    const values = presetValues(button.dataset.preset);
    if (values) sendSettings(values);
  }
  if (act === "qr-zoom" || act === "qr-close") {
    qrZoom = act === "qr-zoom";
    render();
  }
  if (act === "winner") socket.emit("winner", { playerId: button.dataset.id });
  if (act === "up" || act === "down") {
    socket.emit("reorder", { playerId: button.dataset.id, direction: act === "up" ? -1 : 1 });
  }
  if (act === "minus" || act === "plus") bump(button.dataset.field, act === "plus" ? 1 : -1);
  if (act === "mode") sendSettings({ cardMode: button.dataset.mode === "virtual" ? "virtual" : "physical" });
  if (act === "share-next") {
    shareIndex += 1;
    if (ctx.state && ctx.state.urls && shareIndex >= ctx.state.urls.length) shareIndex = 0;
    render();
  }
  if (act === "copy") copyText(button.dataset.url || "");
  if (act === "app-share") appShare(button.dataset.url || "");
  if (act === "create-room" && !creatingRoom) {
    creatingRoom = true;
    mounted = "";
    render();
    createRoom(button.dataset.game || "poker", clientId)
      .then((data) => {
        window.location.href = data.path;
      })
      .catch(() => {
        creatingRoom = false;
        mounted = "";
        render();
        showToast(t("rooms.createFail"));
      });
  }
  if (act === "toggle-hand") {
    handHidden = !handHidden;
    if (navigator.vibrate) navigator.vibrate(12);
    render();
  }
}

function copyText(text) {
  const done = () => showToast(t("lobby.copied"));
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  try {
    document.execCommand("copy");
    done();
  } catch (_error) {
    showToast(text);
  }
  field.remove();
}

function nickValue() {
  const field = document.getElementById("nick") || document.getElementById("seat-nick");
  return field ? field.value : "";
}

function sendJoin() {
  const nick = nickValue();
  if (ctx.state && ctx.state.you.isHost && !ctx.state.you.seated) {
    socket.emit("host", { sit: true, nick });
    return;
  }
  socket.emit("join", { nick });
}

function bump(field, direction) {
  if (!ctx.state || !ctx.state.you.isHost || !ctx.state.host.settings) return;
  const settings = { ...ctx.state.settings };
  const step = field === "chambers" || field === "soplica" ? 1 : 0.5;
  const delta = direction * step;
  if (field === "entry") {
    settings.entry = Math.round((settings.entry + delta) * 2) / 2;
    settings.entry = Math.min(20, Math.max(0.5, settings.entry));
    const minAllIn = minAllInForEntry(settings.entry);
    settings.allIn = Math.max(settings.allIn, minAllIn);
    settings.allIn = Math.min(60, settings.allIn);
  } else if (field === "finalEntry") {
    const current = settings.finalEntry != null ? settings.finalEntry : settings.entry;
    settings.finalEntry = Math.round((current + delta) * 2) / 2;
    settings.finalEntry = Math.min(20, Math.max(0.5, settings.finalEntry));
  } else if (field === "allIn") {
    const minAllIn = minAllInForEntry(settings.entry);
    settings.allIn = Math.round((settings.allIn + delta) * 2) / 2;
    settings.allIn = Math.min(60, Math.max(minAllIn, settings.allIn));
  } else if (field === "chambers") {
    settings.chambers = Math.min(12, Math.max(5, settings.chambers + delta));
  } else if (field === "soplica") {
    settings.soplica = Math.min(100, Math.max(0, settings.soplica + delta));
  } else {
    return;
  }
  socket.emit("settings", settings);
}

function sendSettings(patch) {
  if (!ctx.state) return;
  socket.emit("settings", { ...ctx.state.settings, ...patch });
}

function showToast(message) {
  if (!message) return;
  toast.hidden = false;
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

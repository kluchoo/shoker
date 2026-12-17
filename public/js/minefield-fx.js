// Pole minowe: warstwa efektów. Cząsteczki na canvasie, wstrząsy, banery, napisy w locie i dźwięki.
// Nie zna zasad gry: minefield.js mówi tylko, co się stało i gdzie.
import { isAudioOn } from "./audio.js";
import { inApp } from "./app-bridge.js";

const hasDom = typeof document !== "undefined";
const reduced = () => hasDom && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let layer = null;
let canvas = null;
let g = null;
let parts = [];
let raf = 0;
let last = 0;
let dpr = 1;
let W = 0;
let H = 0;

// Jakość efektów: 1 = pełna, mniej = mniej cząsteczek. Telefon hostujący grę (aplikacja) i słabsze
// urządzenia startują w trybie oszczędnym, a gdy klatki zaczynają gubić się w trakcie, schodzimy niżej.
let quality = 1;
let slow = 0;
function setQuality(q) {
  quality = Math.max(0.3, Math.min(1, q));
  if (!hasDom) return;
  document.documentElement.classList.toggle("mf-lite", quality < 0.75);
  if (canvas) resize();
  try {
    sessionStorage.setItem("mf-quality", String(quality));
  } catch (_err) {
    /* brak pamięci sesji nie przeszkadza */
  }
}
(function initQuality() {
  if (!hasDom) return;
  let q = 1;
  let saved = NaN;
  try {
    saved = Number(sessionStorage.getItem("mf-quality"));
  } catch (_err) {
    saved = NaN;
  }
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  if (saved > 0) q = saved;
  else if (inApp) q = 0.5;
  else if (cores <= 4 || mem <= 3) q = 0.6;
  setQuality(q);
})();
const n = (count) => Math.max(1, Math.round(count * quality));

function ensure() {
  if (!hasDom) return false;
  if (layer && layer.isConnected) return true;
  layer = document.createElement("div");
  layer.id = "mf-fx";
  layer.setAttribute("aria-hidden", "true");
  canvas = document.createElement("canvas");
  layer.appendChild(canvas);
  document.body.appendChild(layer);
  g = canvas.getContext("2d");
  resize();
  window.addEventListener("resize", resize);
  return true;
}

function resize() {
  if (!canvas) return;
  // Cząsteczki są małe i szybkie: połowa gęstości ekranu wystarcza, a płótno jest 4x lżejsze.
  dpr = quality < 0.75 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function add(p) {
  const cap = Math.round(420 * quality);
  if (parts.length > cap) parts.splice(0, parts.length - cap);
  parts.push({ life: 0, rot: 0, vr: 0, drag: 0.985, grav: 0, ...p });
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
}

function tick(now) {
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw);
  last = now;
  // Kilkanaście wolnych klatek z rzędu = urządzenie nie nadąża, zmniejszamy efekty na resztę sesji.
  if (raw > 0.034 && raw < 0.5) slow += 1;
  else if (slow > 0) slow -= 0.25;
  if (slow > 14 && quality > 0.3) {
    slow = 0;
    setQuality(quality * 0.65);
    parts.splice(0, Math.floor(parts.length / 2));
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const keep = [];
  for (let i = 0; i < parts.length; i += 1) {
    const p = parts[i];
    p.life += dt;
    if (p.delay && p.life < p.delay) {
      keep.push(p);
      continue;
    }
    const age = p.life - (p.delay || 0);
    const k = age / p.max;
    if (k >= 1) continue;
    if (p.shape !== "ring") {
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    if (p.y > H + 40) continue;
    keep.push(p);
    const fade = p.hold ? Math.min(1, (1 - k) / (1 - p.hold)) : 1 - k;
    g.globalAlpha = Math.max(0, Math.min(1, fade)) * (p.alpha || 1);
    g.globalCompositeOperation = p.glow && quality >= 0.75 ? "lighter" : "source-over";
    if (p.shape === "ring") {
      const ease = 1 - Math.pow(1 - k, 3);
      g.lineWidth = p.size * (1 - k) + 0.5;
      g.strokeStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * ease, 0, Math.PI * 2);
      g.stroke();
    } else if (p.shape === "rect") {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      // Konfetti "obraca się" w 3D: ściskamy je w jednej osi.
      g.scale(1, Math.cos(p.rot * 1.7 + p.seed));
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
      g.restore();
    } else if (p.shape === "shard") {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.beginPath();
      g.moveTo(-p.size * 0.5, p.size * 0.4);
      g.lineTo(0, -p.size * 0.6);
      g.lineTo(p.size * 0.55, p.size * 0.3);
      g.closePath();
      g.fill();
      g.restore();
    } else if (p.shape === "spark") {
      g.strokeStyle = p.color;
      g.lineWidth = p.size;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      g.stroke();
    } else {
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (p.grow ? 1 + k * p.grow : 1 - k * 0.5), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  parts = keep;
  raf = parts.length ? requestAnimationFrame(tick) : 0;
  if (!raf) g.clearRect(0, 0, W, H);
}

function radial(x, y, count, speedMin, speedMax, make) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(speedMin, speedMax);
    add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...make(i) });
  }
}

// ---------- Efekty wizualne ----------

const GREENS = ["#b8f24a", "#7be36b", "#e6ffb0", "#3ddc84"];
const FIRE = ["#fff3c4", "#ffd23f", "#ff8a2a", "#ff4d4d", "#ff2e63"];
const PARTY = ["#ffd23f", "#b8f24a", "#38e1ff", "#ff5d8f", "#f3f1ec", "#b48cf0"];

// Karta wylądowała na stosie: obłoczek kurzu.
export function dust(x, y) {
  if (reduced() || !ensure()) return;
  add({ shape: "ring", x, y, r0: 6, r1: 38, size: 3, color: "rgba(255,210,63,.8)", max: 0.4 });
  radial(x, y + 14, n(8), 30, 110, () => ({ shape: "dot", size: rand(1.5, 3), color: "rgba(255,255,255,.55)", max: rand(0.3, 0.55), drag: 0.9 }));
}

// Odkryty Ogórek: zielona fala i iskry.
export function pickleBurst(x, y, power = 1) {
  if (reduced() || !ensure()) return;
  add({ shape: "ring", x, y, r0: 10, r1: 90 * power, size: 6, color: "#b8f24a", max: 0.55, glow: true });
  add({ shape: "ring", x, y, r0: 4, r1: 54 * power, size: 3, color: "#e6ffb0", max: 0.4, delay: 0.06, glow: true });
  radial(x, y, n(26 * power), 120, 420, () => ({ shape: "spark", size: rand(1.5, 3), color: pick(GREENS), max: rand(0.35, 0.7), drag: 0.93, grav: 300, glow: true }));
  radial(x, y, n(10), 40, 160, () => ({ shape: "dot", size: rand(2, 4.5), color: pick(GREENS), max: rand(0.5, 0.9), drag: 0.95, grav: -40, glow: true }));
}

// Trafiony Kieliszek: wybuch z odłamkami i dymem.
export function explosion(x, y) {
  if (!ensure()) return;
  if (reduced()) return;
  add({ shape: "dot", x, y, vx: 0, vy: 0, size: 70, color: "rgba(255,243,196,.95)", max: 0.22, glow: true });
  add({ shape: "ring", x, y, r0: 10, r1: 260, size: 14, color: "#ff8a2a", max: 0.6, glow: true });
  add({ shape: "ring", x, y, r0: 6, r1: 170, size: 7, color: "#fff3c4", max: 0.45, delay: 0.05, glow: true });
  add({ shape: "ring", x, y, r0: 20, r1: Math.max(W, H) * 0.8, size: 4, color: "rgba(255,77,77,.7)", max: 0.9, delay: 0.08 });
  radial(x, y, n(60), 200, 900, () => ({ shape: "spark", size: rand(1.5, 3.5), color: pick(FIRE), max: rand(0.4, 1), drag: 0.94, grav: 520, glow: true }));
  radial(x, y, n(20), 160, 620, () => ({ shape: "shard", size: rand(7, 16), color: pick(["#fbf8f2", "#e2553f", "#f28b7e", "#ffd2c9"]), max: rand(0.8, 1.5), drag: 0.975, grav: 900, vr: rand(-12, 12), hold: 0.7 }));
  radial(x, y, n(12), 20, 150, () => ({ shape: "dot", size: rand(10, 22), color: "rgba(40,22,20,.55)", max: rand(0.7, 1.3), drag: 0.93, grav: -60, grow: 1.6 }));
}

// Konfetti z góry ekranu.
export function confetti(amount = 90) {
  if (reduced() || !ensure()) return;
  const total = n(amount);
  for (let i = 0; i < total; i += 1) {
    add({
      shape: "rect",
      x: rand(0, W),
      y: rand(-H * 0.35, -10),
      vx: rand(-70, 70),
      vy: rand(120, 360),
      grav: 260,
      drag: 0.992,
      size: rand(7, 13),
      color: pick(PARTY),
      max: rand(2, 3.4),
      delay: rand(0, 0.5),
      vr: rand(-7, 7),
      seed: rand(0, 6),
      hold: 0.85,
    });
  }
  // Dwa wystrzały z dolnych rogów.
  [0, 1].forEach((side) => {
    const burst = n(26);
    for (let i = 0; i < burst; i += 1) {
      const a = side ? rand(-2.2, -1.75) : rand(-1.4, -0.95);
      const v = rand(500, 1150);
      add({ shape: "rect", x: side ? W + 6 : -6, y: H * 0.86, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 900, drag: 0.975, size: rand(6, 12), color: pick(PARTY), max: rand(1.6, 2.6), vr: rand(-9, 9), seed: rand(0, 6), hold: 0.8 });
    }
  });
}

// Fajerwerki na koniec gry.
export function fireworks(shots = 7) {
  if (reduced() || !ensure()) return;
  const rays = n(40);
  shots = Math.max(3, n(shots));
  for (let s = 0; s < shots; s += 1) {
    const x = rand(W * 0.15, W * 0.85);
    const y = rand(H * 0.1, H * 0.42);
    const color = pick(PARTY);
    const delay = s * 0.42 + rand(0, 0.15);
    add({ shape: "ring", x, y, r0: 4, r1: 70, size: 4, color, max: 0.5, delay, glow: true });
    for (let i = 0; i < rays; i += 1) {
      const a = (i / rays) * Math.PI * 2 + rand(-0.05, 0.05);
      const v = rand(160, 380);
      add({ shape: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(1.5, 3), color: i % 5 ? color : "#ffffff", max: rand(0.8, 1.4), delay, drag: 0.955, grav: 140, glow: true });
    }
    setTimeout(() => sfx.pop(s), delay * 1000);
  }
}

function restartClass(el, cls, ms) {
  el.classList.remove(cls);
  // Wymuszamy przeliczenie stylu, żeby animacja ruszyła od zera.
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el[`_${cls}`]);
  el[`_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
}

// Wstrząs ekranu: "big" przy wybuchu, zwykły przy mocnym lądowaniu.
export function shake(big) {
  if (!hasDom || reduced()) return;
  restartClass(document.body, big ? "mf-quake" : "mf-bump", big ? 750 : 320);
}

// Krótki błysk na całym ekranie.
export function flash(tone) {
  if (reduced() || !ensure()) return;
  const el = document.createElement("i");
  el.className = `mf-flash ${tone || ""}`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

// Pas z napisem przelatujący przez ekran przy zmianie fazy.
export function banner(text, tone, sub) {
  if (!ensure()) return;
  layer.querySelectorAll(".mf-banner").forEach((el) => el.remove());
  const el = document.createElement("div");
  el.className = `mf-banner ${tone || ""}${reduced() ? " is-still" : ""}`;
  const strip = document.createElement("div");
  strip.className = "mf-banner-strip";
  const b = document.createElement("b");
  b.textContent = text;
  strip.appendChild(b);
  if (sub) {
    const small = document.createElement("small");
    small.textContent = sub;
    strip.appendChild(small);
  }
  el.appendChild(strip);
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

// Napis wyskakujący nad miejscem gracza ("+1", "PAS", "3!").
export function floatText(x, y, text, tone) {
  if (!ensure()) return;
  const el = document.createElement("span");
  el.className = `mf-float ${tone || ""}`;
  el.textContent = text;
  el.style.left = `${Math.max(40, Math.min(W - 40, x))}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

// Środek stosu kart danego gracza na ekranie (albo środek ekranu, gdy go nie widać).
export function seatPoint(id) {
  if (!hasDom) return { x: 0, y: 0 };
  const seat = id && document.querySelector(`[data-seat="${window.CSS && CSS.escape ? CSS.escape(id) : id}"]`);
  const el = seat && (seat.querySelector(".mf-stack") || seat);
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// Zapętlone animacje (radar, pulsowanie) startują od zera po każdej podmianie HTML.
// Ustawiamy im ujemne opóźnienie liczone z jednego zegara, żeby nie przeskakiwały.
const LOOPS = [1.2, 1.6, 2.4, 3, 4, 6, 9, 14, 24];
export function syncLoops() {
  if (!hasDom) return;
  const el = document.querySelector("#root .mf");
  if (!el || el._mfSync) return;
  el._mfSync = true;
  const now = performance.now() / 1000;
  LOOPS.forEach((d) => el.style.setProperty(`--s${String(d).replace(".", "_")}`, `${-(now % d).toFixed(3)}s`));
  const arena = el.querySelector(".mf-arena");
  if (arena) {
    // Elipsa, po której siedzą gracze: tarcza radaru i snop światła dostają te same proporcje.
    const w = arena.clientWidth / 2 - 42;
    const h = arena.clientHeight / 2 - 64;
    if (w > 0 && h > 0) arena.style.setProperty("--sy", (h / w).toFixed(3));
  }
}

export function buzz(pattern) {
  if (hasDom && navigator.vibrate) navigator.vibrate(pattern);
}

// ---------- Dźwięki (Web Audio, bez plików) ----------

let ac = null;
let noiseBuf = null;

function audio() {
  if (!hasDom || !isAudioOn()) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!ac) ac = new Ctx();
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}

export function unlock() {
  audio();
}

function tone(freq, dur, { type = "sine", vol = 0.06, at = 0, to = null, attack = 0.005 } = {}) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.2, at = 0, from = 1200, to = 80, q = 0.7, type = "lowpass" } = {}) {
  const ctx = audio();
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];

export const sfx = {
  tick(n = 0) {
    tone(420 + n * 60, 0.05, { type: "square", vol: 0.025 });
  },
  drop() {
    noise(0.09, { vol: 0.12, from: 2400, to: 300 });
    tone(150, 0.1, { type: "sine", vol: 0.09, to: 70 });
  },
  bid(n = 1) {
    const f = SCALE[Math.min(SCALE.length - 1, n - 1)] / 2;
    tone(f, 0.09, { type: "square", vol: 0.035 });
    tone(f * 1.5, 0.14, { type: "square", vol: 0.035, at: 0.07 });
  },
  pass() {
    tone(330, 0.16, { type: "triangle", vol: 0.05, to: 180 });
  },
  whoosh() {
    noise(0.45, { vol: 0.07, from: 300, to: 4200, type: "bandpass", q: 1.2 });
  },
  turn() {
    tone(660, 0.09, { type: "triangle", vol: 0.06 });
    tone(990, 0.16, { type: "triangle", vol: 0.06, at: 0.09 });
  },
  flip() {
    noise(0.07, { vol: 0.07, from: 5000, to: 1500, type: "highpass" });
  },
  // Kolejny Ogórek brzmi coraz wyżej: napięcie rośnie.
  ding(n = 1) {
    const f = SCALE[Math.min(SCALE.length - 1, n)];
    tone(f, 0.35, { type: "triangle", vol: 0.08 });
    tone(f * 2, 0.5, { type: "sine", vol: 0.04, at: 0.02 });
  },
  boom() {
    noise(1.1, { vol: 0.5, from: 1800, to: 40 });
    noise(0.25, { vol: 0.25, from: 6000, to: 800, type: "highpass" });
    tone(140, 0.9, { type: "sine", vol: 0.5, to: 28 });
    tone(70, 0.5, { type: "sawtooth", vol: 0.12, to: 30 });
  },
  win() {
    [0, 2, 4, 7].forEach((step, i) => tone(SCALE[step], 0.22, { type: "triangle", vol: 0.07, at: i * 0.09 }));
    tone(SCALE[7] * 1, 0.7, { type: "sine", vol: 0.06, at: 0.36 });
    noise(0.5, { vol: 0.03, from: 3000, to: 9000, type: "highpass", at: 0.3 });
  },
  fanfare() {
    const seq = [392, 523, 659, 784, 659, 784, 1047];
    seq.forEach((f, i) => {
      tone(f, i === seq.length - 1 ? 0.9 : 0.16, { type: "square", vol: 0.04, at: i * 0.13 });
      tone(f / 2, i === seq.length - 1 ? 0.9 : 0.16, { type: "triangle", vol: 0.06, at: i * 0.13 });
    });
  },
  pop(n = 0) {
    noise(0.3, { vol: 0.08, from: 2600 + n * 200, to: 200 });
    tone(900 + n * 40, 0.25, { type: "sine", vol: 0.03, to: 300 });
  },
};

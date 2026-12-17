import { esc, glassesHtml } from "./format.js";
import { playSpinSounds } from "./audio.js";
import { t } from "./i18n.js";

export function createAnim(ctx) {
  function motion(duration) {
    return ctx.reduceMotion ? 0 : duration;
  }


  function animateWatch() {
    const watch = document.querySelector(".watch");
    if (!watch || !window.gsap) {
      if (!watch) ctx.lastPourKey = "";
      return;
    }
    const key = watch.dataset.watchKey || "";
    if (key === ctx.lastPourKey) return;
    ctx.lastPourKey = key;
    if (watch.dataset.watchMode === "done") {
      const verdict = watch.querySelector(".watch-verdict");
      if (verdict) {
        gsap.from(verdict, { y: 24, scale: 0.9, autoAlpha: 0, duration: motion(0.45), ease: "back.out(1.6)", clearProps: "transform,opacity,visibility" });
      }
      const label = watch.querySelector(".watch-verdict-label");
      if (label) gsap.from(label, { scale: 1.4, duration: motion(0.5), ease: "expo.out", clearProps: "transform" });
    } else {
      const ring = watch.querySelector(".turn-ring");
      if (ring) gsap.from(ring, { scale: 0.5, autoAlpha: 0, duration: motion(0.5), ease: "back.out(1.8)", clearProps: "transform,opacity,visibility" });
      gsap.from(watch.querySelectorAll(".watch-kicker, .watch-nick, .watch-line"), { y: 14, autoAlpha: 0, duration: motion(0.38), stagger: 0.06, clearProps: "transform,opacity,visibility" });
    }
    const items = watch.querySelectorAll(".queue-item, .queue-more");
    if (items.length) {
      gsap.from(items, { x: 28, autoAlpha: 0, duration: motion(0.4), stagger: 0.07, delay: motion(0.15), clearProps: "transform,opacity,visibility" });
    }
  }

  function stopPour() {
    ctx.lastPourKey = "";
  }

  function stopRevealCinema() {
    if (ctx.revealTl) {
      ctx.revealTl.kill();
      ctx.revealTl = null;
    }
    const row = document.querySelector(".board-row");
    if (row && window.gsap) gsap.set(row, { clearProps: "transform" });
    const count = document.querySelector(".board-count");
    if (count && window.gsap) gsap.set(count, { clearProps: "opacity,visibility" });
  }

  function updateBoardCount(openCount) {
    const count = document.querySelector(".board-count");
    if (!count || count.closest(".board.is-virtual")) return;
    const hidden = Math.max(0, 5 - openCount);
    count.innerHTML = t("table.boardOpen", { open: openCount, hidden });
    const row = document.querySelector(".board-row");
    if (row) row.setAttribute("aria-label", t("table.boardAria", { open: openCount, hidden }));
  }

  function revealLift() {
    const row = document.querySelector(".board-row");
    const stage = document.querySelector(".stage-main") || document.querySelector(".stage");
    if (!row || !stage) return { x: 0, y: -28, scale: 1.2 };
    gsap.set(row, { x: 0, y: 0, scale: 1, transformOrigin: "50% 50%" });
    const rowRect = row.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    if (!rowRect.width || !stageRect.width) return { x: 0, y: -28, scale: 1.2 };
    const scale = Math.min(1.32, Math.max(1.14, (stageRect.width * 0.9) / rowRect.width));
    const targetX = stageRect.left + stageRect.width / 2;
    const targetY = stageRect.top + Math.min(stageRect.height * 0.36, 168);
    return {
      x: targetX - (rowRect.left + rowRect.width / 2),
      y: targetY - (rowRect.top + rowRect.height / 2),
      scale,
    };
  }

  function animateRevealSequence() {
    const board = document.querySelector(".board");
    const line = document.querySelector(".reveal-line");
    const row = document.querySelector(".board-row");
    if (!board || !window.gsap) return;

    const from = Number(board.dataset.revealed) || 0;
    const to = Number(board.dataset.revealTo) || from;
    const hand = board.dataset.hand || "0";
    const key = `${hand}:${ctx.state.street}:reveal`;
    if (key === ctx.lastRevealKey && ctx.revealTl) return;
    if (key === ctx.lastRevealKey && !ctx.revealTl && ctx.lastRevealed >= to) return;

    stopRevealCinema();
    if (ctx.cardTl) {
      ctx.cardTl.kill();
      ctx.cardTl = null;
    }
    ctx.lastRevealKey = key;

    const cards = [...board.querySelectorAll(".card")];
    const inners = cards.map((card) => card.querySelector(".card-inner"));
    inners.forEach((inner, index) => {
      gsap.set(inner, { rotationY: index < from ? 180 : 0 });
    });
    updateBoardCount(from);

    const fresh = inners.slice(from, to);
    const count = board.querySelector(".board-count");
    const finish = () => {
      ctx.lastRevealed = to;
      ctx.lastBoardKey = `${hand}:${to}`;
      updateBoardCount(to);
      fresh.forEach((_, i) => {
        const card = cards[from + i];
        if (card) card.classList.add("is-open");
      });
      if (row) gsap.set(row, { clearProps: "transform" });
      if (count) gsap.set(count, { clearProps: "opacity,visibility" });
    };

    if (ctx.reduceMotion || !fresh.length) {
      fresh.forEach((inner) => gsap.set(inner, { rotationY: 180 }));
      if (line) gsap.set(line, { autoAlpha: 1 });
      finish();
      return;
    }

    const lift = revealLift();
    if (line) gsap.set(line, { autoAlpha: 0, y: 16 });
    if (count) gsap.set(count, { autoAlpha: 0 });
    if (row) gsap.set(row, { transformOrigin: "50% 50%", x: 0, y: 0, scale: 1 });

    ctx.revealTl = gsap.timeline({
      defaults: { ease: "power2.out" },
      onComplete: () => {
        ctx.revealTl = null;
        finish();
      },
    });

    ctx.revealTl
      .to(
        row || board,
        {
          x: lift.x,
          y: lift.y,
          scale: lift.scale,
          duration: motion(0.55),
          ease: "power3.out",
        },
        0
      )
      .to(line, { autoAlpha: 1, y: 0, duration: motion(0.38) }, 0.18)
      .to(
        fresh,
        {
          rotationY: 180,
          duration: motion(0.62),
          stagger: 0.1,
          ease: "power2.inOut",
          onStart: () => updateBoardCount(to),
        },
        0.48
      )
      .to({}, { duration: motion(0.55) })
      .to(
        row || board,
        {
          x: 0,
          y: 0,
          scale: 1,
          duration: motion(0.5),
          ease: "power2.inOut",
        },
        "<0.04"
      )
      .to(count, { autoAlpha: 1, duration: motion(0.28) }, "-=0.18");
  }

  function animateBoard() {
    if (ctx.state && ctx.state.phase === "reveal") return;
    const board = document.querySelector(".board");
    if (!board || !window.gsap) return;
    const revealed = Number(board.dataset.revealed) || 0;
    const hand = board.dataset.hand || "0";
    const key = `${hand}:${revealed}`;
    const cards = [...board.querySelectorAll(".card")];
    const inners = cards.map((card) => card.querySelector(".card-inner"));
    const dealFresh =
      key !== ctx.lastBoardKey && (ctx.lastBoardKey === "" || !String(ctx.lastBoardKey).startsWith(`${hand}:`));
    const prevRevealed = ctx.lastRevealed < 0 || dealFresh ? 0 : ctx.lastRevealed;

    if (ctx.cardTl) {
      ctx.cardTl.kill();
      ctx.cardTl = null;
    }

    inners.forEach((inner, index) => {
      const open = index < revealed;
      const alreadyOpen = index < prevRevealed && !dealFresh;
      if (alreadyOpen) gsap.set(inner, { rotationY: 180 });
      else if (!open) gsap.set(inner, { rotationY: 0 });
    });

    if (dealFresh) {
      ctx.cardTl = gsap.timeline({ defaults: { ease: "power3.out" } });
      ctx.cardTl.from(cards, {
        y: 36,
        rotation: (i) => (i - 2) * 4,
        autoAlpha: 0,
        duration: motion(0.5),
        stagger: 0.05,
        clearProps: "transform,opacity,visibility",
      });
      const toFlip = inners.filter((_, index) => index < revealed);
      if (toFlip.length) {
        ctx.cardTl.to(
          toFlip,
          { rotationY: 180, duration: motion(0.55), stagger: 0.08, ease: "power2.inOut" },
          "-=0.15"
        );
      }
    } else {
      inners.forEach((inner, index) => {
        gsap.set(inner, { rotationY: index < revealed ? 180 : 0 });
      });
    }

    const oddsEl = document.querySelector(".odds-num");
    const oddsBlock = document.querySelector(".odds");
    const pct = oddsBlock ? Number(oddsBlock.dataset.pct) : null;
    if (oddsEl && pct != null && pct !== ctx.lastOddsPct) {
      const from = ctx.lastOddsPct == null ? 0 : ctx.lastOddsPct;
      const counter = { value: from };
      gsap.to(counter, {
        value: pct,
        duration: motion(0.45),
        ease: "power2.out",
        onUpdate: () => {
          oddsEl.innerHTML = `${Math.round(counter.value)}<small>%</small>`;
        },
      });
      ctx.lastOddsPct = pct;
    } else if (pct != null) {
      ctx.lastOddsPct = pct;
    }

    ctx.lastBoardKey = key;
    ctx.lastRevealed = revealed;
  }

  function animate(viewChanged) {
    if (!window.gsap) return;
    const stakeKey = ctx.state ? `${ctx.state.settings.entry}:${ctx.state.settings.allIn}` : "";
    if (viewChanged) {
      gsap.from("#root > *", {
        y: 24,
        autoAlpha: 0,
        duration: motion(0.55),
        stagger: 0.06,
        clearProps: "transform,opacity,visibility",
      });
    }
    document.querySelectorAll("[data-owed-id]").forEach((node) => {
      const id = node.dataset.owedId;
      const amount = Number(node.dataset.owed);
      const previous = ctx.owedMap[id];
      if (!viewChanged && previous != null && amount !== previous && !node.querySelector(".shot")) {
        gsap.fromTo(node, { scale: 1.25, color: "#f4c56a" }, { scale: 1, color: "", duration: motion(0.45), ease: "back.out(2)", clearProps: "transform,color" });
      }
      if (!viewChanged && previous != null && amount > previous) {
        gsap.from(node.querySelectorAll(".shot"), {
          y: 16,
          scale: 0.6,
          autoAlpha: 0,
          stagger: 0.05,
          duration: motion(0.45),
          ease: "back.out(1.8)",
          clearProps: "transform,opacity,visibility",
        });
      }
      ctx.owedMap[id] = amount;
    });
    animateHand();
    animateShowdown();
    if (ctx.chooseView(ctx.state) === "table") {
      if (ctx.state.phase === "reveal") {
        stopPour();
        animateRevealSequence();
      } else {
        if (ctx.state.phase !== "reveal") ctx.lastRevealKey = "";
        stopRevealCinema();
        animateBoard();
        animateWatch();
      }
    } else {
      stopPour();
      stopRevealCinema();
      ctx.lastRevealKey = "";
      ctx.lastBoardKey = "";
      ctx.lastRevealed = -1;
      ctx.lastOddsPct = null;
    }
    if (viewChanged) {
      ctx.lastStake = stakeKey;
      const shownName = document.querySelector(".name");
      const shownPrompt = document.querySelector(".prompt");
      if (shownName) ctx.lastWho = shownName.textContent;
      if (shownPrompt) ctx.lastPrompt = shownPrompt.textContent;
      return;
    }
    if (stakeKey !== ctx.lastStake) {
      ctx.lastStake = stakeKey;
      gsap.from(".stepper .liquid, .stakes .liquid, .stake-row .liquid", {
        scaleY: 0,
        transformOrigin: "50% 100%",
        stagger: 0.04,
        duration: motion(0.4),
        ease: "power2.out",
      });
    }
    const name = document.querySelector(".name");
    if (name && name.textContent !== ctx.lastWho) {
      ctx.lastWho = name.textContent;
      gsap.from(name, { y: 18, autoAlpha: 0, duration: motion(0.4), clearProps: "transform,opacity,visibility" });
    }
    const prompt = document.querySelector(".prompt");
    if (prompt && prompt.textContent !== ctx.lastPrompt) {
      ctx.lastPrompt = prompt.textContent;
      gsap.from(prompt, { y: 16, autoAlpha: 0, duration: motion(0.4), clearProps: "transform,opacity,visibility" });
    }
  }

  function animateHand() {
    const box = document.querySelector(".hand-cards");
    if (!box || !window.gsap) {
      if (!box) ctx.lastHandKey = "";
      return;
    }
    const key = `${ctx.state.handNumber}:${(ctx.state.myCards || []).join("")}`;
    if (key === ctx.lastHandKey) return;
    ctx.lastHandKey = key;
    const cards = box.querySelectorAll(".pcard");
    gsap.from(cards, {
      y: 160,
      x: (i) => (i ? -40 : 40),
      rotation: (i) => (i ? 30 : -30),
      autoAlpha: 0,
      duration: motion(0.65),
      stagger: 0.14,
      delay: motion(0.35),
      ease: "power3.out",
      clearProps: "opacity,visibility,x,y",
      onComplete: () => gsap.set(cards, { clearProps: "transform" }),
    });
    gsap.from(".hand-info", { autoAlpha: 0, y: 10, duration: motion(0.4), delay: motion(0.8), clearProps: "opacity,visibility,transform" });
  }

  function animateShowdown() {
    const rows = document.querySelectorAll(".hand-row, .vote-card");
    if (!rows.length || !window.gsap) {
      if (!rows.length) ctx.lastShowdownKey = "";
      return;
    }
    const key = `${ctx.state.handNumber}:${ctx.state.phase === "handEnd" ? "end" : "sd"}`;
    if (key === ctx.lastShowdownKey) return;
    ctx.lastShowdownKey = key;
    gsap.from(rows, { y: 22, autoAlpha: 0, duration: motion(0.42), stagger: 0.09, clearProps: "transform,opacity,visibility" });
    document.querySelectorAll(".hand-row-cards").forEach((group, row) => {
      gsap.from(group.children, {
        rotationY: 90,
        duration: motion(0.4),
        stagger: 0.08,
        delay: motion(0.15 + row * 0.09),
        ease: "power2.out",
        clearProps: "transform",
      });
    });
  }

  function finalAngle(spin) {
    return -(360 * 5 + spin.landing * (360 / spin.chambers));
  }

  function drawWheel(spin) {
    const size = spin.chambers >= 10 ? 34 : spin.chambers >= 8 ? 42 : 52;
    const hotCount = spin.hot.filter(Boolean).length;
    const kicker =
      spin.trigger === "fold" ? t("spin.afterFold") : spin.trigger === "showdown" ? t("spin.atShowdown") : t("headline.spin");
    const step = 360 / spin.chambers;
    const chambers = spin.hot
      .map((hot, index) => {
        const rad = ((index * step) - 90) * Math.PI / 180;
        const left = 50 + Math.cos(rad) * 37;
        const top = 50 + Math.sin(rad) * 37;
        return `<i class="chamber ${hot ? "hot" : "safe"}" style="left:${left}%;top:${top}%;--ch:${size}px"></i>`;
      })
      .join("");
    ctx.overlay.hidden = false;
    ctx.overlay.className = "";
    ctx.overlay.innerHTML = `
    <div class="spin-flash"></div>
    <div class="spin">
      <div class="spin-head">
        <p class="kicker">${esc(kicker)}</p>
        <h2 class="spin-title">${esc(spin.nick)}</h2>
        <span class="spin-chip${hotCount ? "" : " safe"}">${esc(t("spin.hot", { hot: hotCount, all: spin.chambers }))}</span>
      </div>
      <div class="wheel-wrap">
        <div class="pointer"></div>
        <div class="wheel">${chambers}</div>
      </div>
      <div class="spin-copy" hidden>
        <p class="spin-kicker"></p>
        <h2></h2>
        <p class="hint"></p>
      </div>
    </div>
  `;
  }

  function verdictFx(kind) {
    if (!window.gsap || ctx.reduceMotion) return;
    const flash = ctx.overlay.querySelector(".spin-flash");
    const wrap = ctx.overlay.querySelector(".wheel-wrap");
    const title = ctx.overlay.querySelector(".spin-copy h2");
    if (flash) gsap.fromTo(flash, { autoAlpha: 1 }, { autoAlpha: 0, duration: 1.1, ease: "power2.out" });
    if (kind === "drink" && wrap) {
      gsap.fromTo(wrap, { x: 0 }, { x: 0, duration: 0.5, ease: "none",
        keyframes: [{ x: -10 }, { x: 9 }, { x: -7 }, { x: 5 }, { x: -2 }, { x: 0 }] });
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
    }
    if (title) {
      gsap.fromTo(title, { scale: kind === "drink" ? 1.35 : 0.7, autoAlpha: 0 },
        { scale: 1, autoAlpha: 1, duration: 0.55, ease: kind === "drink" ? "expo.out" : "back.out(2)" });
    }
    if (kind === "soplica" && wrap) {
      gsap.fromTo(wrap, { rotation: 0 }, { rotation: 360, duration: 0.9, ease: "power2.inOut", clearProps: "transform" });
    }
  }

  function revealSpin(spin) {
    const wheel = ctx.overlay.querySelector(".wheel");
    if (wheel) {
      const chamber = wheel.children[spin.landing];
      if (chamber) chamber.classList.add("landed");
    }
    const copy = ctx.overlay.querySelector(".spin-copy");
    if (!copy) return;
    copy.hidden = false;
    const kicker = copy.querySelector(".spin-kicker");
    const title = copy.querySelector("h2");
    const hint = copy.querySelector(".hint");
    kicker.textContent = spin.nick;
    ctx.overlay.classList.remove("safe", "drink", "soplica");
    if (spin.kind === "allin") {
      title.textContent = t("spin.chamber");
      hint.textContent = "";
      const verdict = () => {
        if (ctx.shownSpin !== spin.id) return;
        if (spin.outcome === "soplica") {
          ctx.overlay.classList.add("soplica");
          verdictFx("soplica");
          title.textContent = t("spin.soplica");
          hint.textContent = t("spin.safe");
        } else {
          ctx.overlay.classList.add("drink");
          verdictFx("drink");
          title.textContent = t("spin.drink");
          hint.innerHTML = glassesHtml(spin.drinks, 6);
        }
        if (window.gsap) {
          gsap.from(copy, { y: 18, autoAlpha: 0, duration: motion(0.4), clearProps: "transform,opacity,visibility" });
        }
      };
      if (window.gsap && !ctx.reduceMotion) {
        if (ctx.verdictTw) ctx.verdictTw.kill();
        ctx.verdictTw = gsap.delayedCall(0.9, verdict);
      } else {
        verdict();
      }
      return;
    }
    if (spin.outcome === "soplica") {
      ctx.overlay.classList.add("soplica");
          verdictFx("soplica");
      title.textContent = t("spin.soplica");
      hint.textContent = t("spin.safe");
    } else if (spin.outcome === "drink") {
      ctx.overlay.classList.add("drink");
          verdictFx("drink");
      title.textContent = t("spin.drink");
      hint.innerHTML = glassesHtml(spin.drinks, 6);
    } else {
      ctx.overlay.classList.add("safe");
      verdictFx("safe");
      title.textContent = t("spin.safe");
      hint.textContent = t("spin.safePct", {
        pct: Math.round(((spin.chambers - spin.loaded) / spin.chambers) * 100),
      });
    }
    if (window.gsap) {
      gsap.from(copy, { y: 18, autoAlpha: 0, duration: motion(0.4), clearProps: "transform,opacity,visibility" });
    }
  }

  function syncRoulette() {
    const spin = ctx.state && ctx.state.roulette;
    if (!spin) {
      if (ctx.spinTl) {
        ctx.spinTl.kill();
        ctx.spinTl = null;
      }
      if (ctx.verdictTw) {
        ctx.verdictTw.kill();
        ctx.verdictTw = null;
      }
      ctx.overlay.hidden = true;
      ctx.overlay.innerHTML = "";
      ctx.shownSpin = null;
      return;
    }
    if (ctx.shownSpin === spin.id) return;
    ctx.shownSpin = spin.id;
    drawWheel(spin);
    const wheel = ctx.overlay.querySelector(".wheel");
    const wrap = ctx.overlay.querySelector(".wheel-wrap");
    if (ctx.spinTl) ctx.spinTl.kill();
    const spinSeconds = motion(3.1);
    playSpinSounds(Math.max(spinSeconds, 0.05) * 1000, spin);
    if (!window.gsap) {
      wheel.style.transform = `rotate(${finalAngle(spin)}deg)`;
      revealSpin(spin);
      return;
    }
    if (ctx.reduceMotion) {
      gsap.set(wheel, { rotation: finalAngle(spin) });
      revealSpin(spin);
      return;
    }
    gsap.set(wheel, { rotation: 0 });
    ctx.spinTl = gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete: () => {
        if (ctx.shownSpin === spin.id) revealSpin(spin);
      },
    });
    ctx.spinTl
      .from(ctx.overlay.querySelector(".spin-head"), { y: -16, autoAlpha: 0, duration: 0.35 }, 0)
      .from(wrap, { scale: 0.7, rotation: -40, autoAlpha: 0, duration: 0.45, ease: "back.out(1.6)" }, 0)
      .to(wheel, { rotation: finalAngle(spin), duration: spinSeconds, ease: "power4.out" }, 0.12);
  }

  function showDock() {
    const dock = document.getElementById("dock");
    if (!dock) return;
    ctx.dockOpen = true;
    dock.hidden = false;
    document.body.classList.add("dock-open");
    if (ctx.dockTl) ctx.dockTl.kill();
    const panel = dock.querySelector(".dock-panel");
    const buttons = dock.querySelectorAll(".act");
    if (!window.gsap || ctx.reduceMotion) return;
    ctx.dockTl = gsap.timeline({ defaults: { ease: "power3.out" } });
    if (panel) {
      gsap.set(panel, { y: 28, autoAlpha: 0 });
      ctx.dockTl.to(panel, { y: 0, autoAlpha: 1, duration: motion(0.42) }, 0);
    }
    if (buttons.length) {
      gsap.set(buttons, { y: 16, autoAlpha: 0, scale: 0.96 });
      ctx.dockTl.to(
        buttons,
        {
          y: 0,
          autoAlpha: 1,
          scale: 1,
          duration: motion(0.38),
          stagger: 0.05,
          ease: "back.out(1.4)",
          clearProps: "transform,opacity,visibility",
        },
        0.08
      );
    }
  }

  function hideDock() {
    const dock = document.getElementById("dock");
    if (!dock) return;
    if (!ctx.dockOpen && dock.hidden) {
      ctx.dockKey = "";
      return;
    }
    ctx.dockOpen = false;
    ctx.dockKey = "";
    document.body.classList.remove("dock-open");
    if (ctx.dockTl) ctx.dockTl.kill();
    const panel = dock.querySelector(".dock-panel");
    const finish = () => {
      dock.hidden = true;
      dock.innerHTML = "";
    };
    if (!window.gsap || ctx.reduceMotion || !panel) {
      finish();
      return;
    }
    ctx.dockTl = gsap.timeline({
      onComplete: finish,
    });
    ctx.dockTl.to(panel, {
      y: 24,
      autoAlpha: 0,
      duration: motion(0.28),
      ease: "power2.in",
    });
  }

  return {
    motion,
    stopPour,
    animateWatch,
    stopRevealCinema,
    updateBoardCount,
    animateRevealSequence,
    animateBoard,
    animate,
    syncRoulette,
    showDock,
    hideDock,
  };
}

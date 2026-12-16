// ==================== V7.0 MINIMAL COMMERCIAL COMBAT HUD & SERIF FLOATS ====================
// Replaces cluttered admin-panel combat banners, boxy enemy bars, and dense floating text walls
// with refined Oriental-fantasy ink/jade/cinnabar HUD styling and quiet crisp serif damage numerals.

const V7Hud = (() => {
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  let bodyModeApplied = "";

  // Synchronize clean CSS combat state attributes so top-right / redundant clutter hides automatically
  // in active combat while keeping Sanctum & Exploration buttons effortlessly reachable.
  function syncBattleChrome() {
    if (typeof document === "undefined" || !document.body) return;
    const inCombat = Boolean(
      typeof arena !== "undefined" && arena && !arena.sanctumMode &&
      arena.enemies && arena.enemies.some(e => e.hp > 0 && !e.isTreasure && !e.isDummy)
    );
    const mode = inCombat ? "combat" : (typeof arena !== "undefined" && arena?.sanctumMode ? "sanctum" : "explore");
    if (mode !== bodyModeApplied) {
      bodyModeApplied = mode;
      document.body.dataset.v7StageMode = mode;
    }
    document.body.classList.add("v7-hud-active");
  }

  // Draw crisp, understated 4px ink-and-cinnabar enemy life threads (ONLY when damaged or elite/locked —
  // never clutters healthy fodder wolves with boxy status walls!). Bosses use the top-center ornate bar.
  function drawEnemyLifeThreads2D(ctx2d, enemies, worldTransform, w, h) {
    if (!ctx2d || !enemies || !enemies.length) return;
    if (typeof photoMode !== "undefined" && photoMode.active && photoMode.uiHidden) return;

    const locked = (typeof duelControl !== "undefined" && duelControl.subject) || null;
    ctx2d.save();
    for (const e of enemies) {
      if (!e || e.hp <= 0 || e.isBoss || e.isTitan || e.isTreasure) continue;
      const hpRatio = clamp(e.hp / Math.max(1, e.maxHp || 1), 0, 1);
      const isDamaged = hpRatio < 0.995;
      const isStun = e.state === "stun";
      const isLocked = locked === e;
      if (!isDamaged && !isStun && !isLocked && !e.isElite && !e.isDummy) continue;

      const lift = e.airborneZ || 0;
      const headOffset = e.id === "wolf" ? 76 : 104;
      const wp = worldTransform
        ? worldTransform.transformPoint({ x: e.x, y: e.y - headOffset - lift })
        : { x: e.x, y: e.y - headOffset - lift };
      if (wp.x < -60 || wp.x > w + 60 || wp.y < -40 || wp.y > h + 40) continue;

      const barW = e.isElite ? 68 : 48;
      const barH = e.isElite ? 5 : 4;
      const bx = Math.round(wp.x - barW * 0.5);
      const by = Math.round(wp.y);

      // Ink shadow backing
      ctx2d.fillStyle = "rgba(7, 13, 18, 0.78)";
      ctx2d.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

      // Cinnabar life fill
      ctx2d.fillStyle = isStun ? "#ffe28a" : (e.isElite ? "#ff6859" : "#d94646");
      ctx2d.fillRect(bx, by, Math.max(1, Math.round(barW * hpRatio)), barH);

      // Hairline posture filament (2px below HP) ONLY when posture > 8%
      const postRatio = clamp((e.posture || 0) / Math.max(1, e.maxPosture || 100), 0, 1);
      if (postRatio > 0.08 || isStun) {
        ctx2d.fillStyle = "rgba(7, 13, 18, 0.65)";
        ctx2d.fillRect(bx, by + barH + 2, barW, 2);
        ctx2d.fillStyle = isStun ? "#fff4b8" : "#f2c96b";
        ctx2d.fillRect(bx, by + barH + 2, Math.round(barW * (isStun ? 1 : postRatio)), 2);
      }

      // Subtle jade sword-mark dots (max 6 tiny 2.5px diamonds — replaces big text badges)
      const marks = Math.min(6, e.swordMarks || 0);
      if (marks > 0) {
        const startX = wp.x - (marks - 1) * 4.5;
        ctx2d.fillStyle = "#76f7e2";
        for (let m = 0; m < marks; m++) {
          const mx = startX + m * 9;
          const my = by - 6;
          ctx2d.beginPath();
          ctx2d.moveTo(mx, my - 2.6);
          ctx2d.lineTo(mx + 2.6, my);
          ctx2d.lineTo(mx, my + 2.6);
          ctx2d.lineTo(mx - 2.6, my);
          ctx2d.closePath();
          ctx2d.fill();
        }
      }
    }
    ctx2d.restore();
  }

  // Render crisp serif combat numerals & capped quiet callouts (max 14 simultaneous on screen)
  function drawQuietFloats2D(ctx2d, floats, worldTransform) {
    if (!ctx2d || !floats || !floats.length) return;
    const active = floats.length > 14 ? floats.slice(floats.length - 14) : floats;
    ctx2d.save();
    ctx2d.textAlign = "center";
    ctx2d.textBaseline = "middle";

    for (const f of active) {
      const rawTxt = f ? (f.text ?? f.txt) : "";
      if (!f || f.alpha <= 0.02 || !rawTxt) continue;
      // Suppress noisy skill slogans / banner walls during combat — show ONLY crisp damage numerals & short 2-5 char cues!
      if (f.isBannerFloat && bodyModeApplied === "combat") continue;
      const txt = String(rawTxt).replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF⚠💥🛡🗡⚡☄⛰★✦🤜🌊🕊👥🖌🏞]+\s*/u, "").trim();
      if (!txt) continue;
      const isNumeric = /^[-+]?\d+[!?]?$/.test(txt) || /^暴\s*-?\d+/.test(txt) || /^\d+\s*暴击/.test(txt);
      const isShortCallout = txt.length <= 5;
      if (!isNumeric && !isShortCallout && bodyModeApplied === "combat") continue;

      const pt = worldTransform ? worldTransform.transformPoint({ x: f.x, y: f.y }) : { x: f.x, y: f.y };
      const sz = isNumeric ? Math.min(22, Math.max(13, Math.round((f.size || 16) * 0.94))) : Math.min(16, Math.max(12, Math.round((f.size || 13) * 0.85)));
      ctx2d.globalAlpha = clamp(f.alpha, 0, 1);
      ctx2d.font = `${(f.bold || isNumeric) ? "700" : "600"} ${sz}px "Noto Serif SC", "Songti SC", Georgia, serif`;
      ctx2d.lineWidth = 3.0;
      ctx2d.strokeStyle = "rgba(6, 12, 16, 0.84)";
      ctx2d.strokeText(txt, pt.x, pt.y);
      ctx2d.fillStyle = f.color || "#f5ecd8";
      ctx2d.fillText(txt, pt.x, pt.y);
    }
    ctx2d.restore();
  }

  return {
    syncBattleChrome,
    drawEnemyLifeThreads2D,
    drawQuietFloats2D
  };
})();

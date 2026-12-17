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
    document.body.classList.toggle("combat-hot", inCombat);
    document.body.classList.add("v7-hud-active");
  }

  // V7.3: Curated 2-4 char classical Chinese tactical stamps (strips all emojis & verbose keycap lessons!)
  const TACTICAL_STAMP_RULES = [
    ["正面玄盾格挡", "玄盾格挡"],
    ["崩甲破盾", "崩甲破势"],
    ["绕背破防", "绕背破防"],
    ["心魔识破弹反", "心魔弹反"],
    ["破除心魔", "破心魔势"],
    ["破镜碎反", "破镜碎反"],
    ["镜反", "铜镜反震"],
    ["护山金阵击碎", "金身击碎"],
    ["破势失衡", "破势失衡"],
    ["崩岳破势", "崩岳真伤"],
    ["破壁崩震", "破壁崩震"],
    ["阵眼升起", "阵眼开启"],
    ["阵眼全破", "逆转天象"],
    ["击毁阵眼", "阵眼击破"],
    ["雷泽感电", "雷泽感电"],
    ["冰封百里", "玄冰封脉"],
    ["风助火势", "风助火势"],
    ["焚世真炎", "丹炎燎原"],
    ["八方裂碑", "残碑剑罡"],
    ["护脉丹障", "丹障御雷"],
    ["御空越过", "踏波凌霄"],
    ["下段裂地波", "下段裂波"],
    ["凌空追击", "凌空追击"],
    ["妖躯霸体", "妖躯霸体"],
    ["一剑开天门", "剑开天门"],
    ["处决", "一剑诛邪"],
    ["拼刀大胜", "拼刀破军"],
    ["识破剑反", "识破金反"],
    ["太虚凝时", "太虚凝时"],
    ["仙葫回酿", "剑反回酿"],
    ["帅旗折断", "帅旗折断"],
    ["灵障破灭", "灵障破灭"],
    ["先机破阵", "先机破阵"],
    ["侧翼敌袭", "侧翼敌袭"],
    ["霜雷超导", "霜雷超导"],
    ["太虚幻杀", "太虚幻杀"],
    ["陨星破岳", "陨星破岳"],
    ["万剑归宗", "万剑归宗"],
    ["风卷残炎", "风卷残炎"],
    ["霜风凝脉", "霜风凝脉"],
    ["破军直刺", "破军直刺"],
    ["旋风敛阵", "旋风敛阵"],
    ["掠影退步", "掠影退步"],
    ["镇岳震步", "镇岳震步"],
    ["青莲掠影", "青莲掠影"],
    ["剑环斩弹", "剑环斩弹"],
    ["巨阙天降", "巨阙天降"],
    ["追魂齐出", "追魂齐出"],
    ["剑反回酿", "剑反回酿"],
    ["踏波凌霄", "踏波凌霄"],
    ["剑心出鞘", "剑心出鞘"],
    ["一剑破核", "破核断招"],
    ["部位破坏", "破核断招"]
  ];

  function normalizeTacticalStamp(rawText) {
    if (!rawText) return "";
    const stripped = String(rawText)
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF⚠💥🛡🗡⚡☄⛰★✦🤜🌊🕊👥🖌🏞🔥❄🌪🩸☯🐾👶🦊🐢🦅🗼🏠🏯🎲✨🎯🔒💧💊🍶🌿]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!stripped) return "";
    for (let i = 0; i < TACTICAL_STAMP_RULES.length; i++) {
      if (stripped.includes(TACTICAL_STAMP_RULES[i][0])) return TACTICAL_STAMP_RULES[i][1];
    }
    return stripped;
  }

  // Draw crisp, understated 4px ink-and-cinnabar enemy life threads + destructible tactical prop bars!
  function drawEnemyLifeThreads2D(ctx2d, enemies, worldTransform, w, h, props = null) {
    if (!ctx2d) return;
    if (typeof photoMode !== "undefined" && photoMode.active && photoMode.uiHidden) return;

    const locked = (typeof duelControl !== "undefined" && duelControl.subject) || null;
    const nowSec = performance.now() * 0.001;
    ctx2d.save();

    // 1. Destructible tactical props (Ward Pylons, Vanguard War Banner, Sword Remnant, Elemental Crystals, Rough Jade)
    if (Array.isArray(props) && props.length) {
      ctx2d.textAlign = "center";
      ctx2d.textBaseline = "bottom";
      for (const pr of props) {
        if (!pr || !pr.destructible || (pr.hp || 0) <= 0) continue;
        const alwaysShow = pr.kind === "ward_pylon" || pr.kind === "vanguard_banner";
        const isDamaged = pr.hp < (pr.maxHp || 1);
        if (!alwaysShow && !isDamaged && locked !== pr) continue;
        const yLift = pr.kind === "ward_pylon" || pr.kind === "vanguard_banner" ? 96 : 74;
        const wp = worldTransform
          ? worldTransform.transformPoint({ x: pr.x, y: pr.y - yLift })
          : { x: pr.x, y: pr.y - yLift };
        if (wp.x < -60 || wp.x > w + 60 || wp.y < -40 || wp.y > h + 40) continue;
        const barW = alwaysShow ? 52 : 44;
        const bx = Math.round(wp.x - barW * 0.5);
        const by = Math.round(wp.y);
        const ratio = clamp(pr.hp / Math.max(1, pr.maxHp || 1), 0, 1);
        ctx2d.fillStyle = "rgba(7, 13, 18, 0.82)";
        ctx2d.fillRect(bx - 1, by - 1, barW + 2, 5);
        ctx2d.fillStyle = pr.kind === "frost_crystal" ? "#80ecff"
          : pr.kind === "vanguard_banner" ? "#ff7b6b"
          : pr.kind === "ward_pylon" ? "#ffd166"
          : "#ffaa5c";
        ctx2d.fillRect(bx, by, Math.max(1, Math.round(barW * ratio)), 3);
        const shortTag = pr.kind === "ward_pylon" ? "护法阵眼"
          : pr.kind === "vanguard_banner" ? "聚煞战旗"
          : pr.kind === "sword_remnant" ? "古剑残碑"
          : pr.kind === "frost_crystal" ? "玄冰灵晶"
          : pr.kind === "fire_brazier" ? "赤铜丹炉"
          : pr.kind === "rough_jade" ? "剑意原石" : "";
        if (shortTag) {
          ctx2d.font = '600 10.5px "Noto Serif SC", "Songti SC", serif';
          ctx2d.strokeStyle = "rgba(6, 12, 16, 0.86)";
          ctx2d.lineWidth = 2.6;
          ctx2d.strokeText(shortTag, wp.x, by - 3);
          ctx2d.fillStyle = pr.kind === "vanguard_banner" ? "#ffb4aa" : "#ffe6a8";
          ctx2d.fillText(shortTag, wp.x, by - 3);
        }
      }
    }

    // 2. Active Enemies (minimal life threads + posture + 6-mark sword lotus)
    if (Array.isArray(enemies) && enemies.length) {
      for (const e of enemies) {
        if (!e || e.hp <= 0 || e.isBoss || e.isTitan) continue;
        const hpRatio = clamp(e.hp / Math.max(1, e.maxHp || 1), 0, 1);
        const isDamaged = hpRatio < 0.995;
        const isStun = e.state === "stun";
        const isLocked = locked === e;
        if (e.isTreasure) {
          const wpT = worldTransform
            ? worldTransform.transformPoint({ x: e.x, y: e.y - 62 })
            : { x: e.x, y: e.y - 62 };
          const bwT = 46, bxT = Math.round(wpT.x - bwT * 0.5), byT = Math.round(wpT.y);
          ctx2d.fillStyle = "rgba(7, 13, 18, 0.82)";
          ctx2d.fillRect(bxT - 1, byT - 1, bwT + 2, 5);
          ctx2d.fillStyle = "#ffe270";
          ctx2d.fillRect(bxT, byT, Math.max(1, Math.round(bwT * hpRatio)), 3);
          ctx2d.textAlign = "center";
          ctx2d.textBaseline = "bottom";
          ctx2d.font = '700 10.5px "Noto Serif SC", "Songti SC", serif';
          ctx2d.strokeStyle = "rgba(6, 12, 16, 0.86)";
          ctx2d.lineWidth = 2.4;
          const secLeft = Math.max(0, e.timer || 0).toFixed(0);
          const tLbl = `聚宝金灵 ${secLeft}s`;
          ctx2d.strokeText(tLbl, wpT.x, byT - 3);
          ctx2d.fillStyle = "#fff2a8";
          ctx2d.fillText(tLbl, wpT.x, byT - 3);
          continue;
        }
        if (!isDamaged && !isStun && !isLocked && !e.isElite && !e.isDummy && !e.elemBarrier) continue;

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

        // Subtle jade sword-mark dots (max 6 diamonds; pulses gold with lotus thread when full 6 marks!)
        const marks = Math.min(6, e.swordMarks || 0);
        if (marks > 0) {
          const full = marks >= 6;
          const startX = wp.x - (marks - 1) * 4.5;
          const my = by - 6;
          if (full) {
            ctx2d.strokeStyle = `rgba(255, 226, 138, ${(0.55 + 0.35 * Math.sin(nowSec * 9)).toFixed(2)})`;
            ctx2d.lineWidth = 1.4;
            ctx2d.beginPath();
            ctx2d.moveTo(startX - 3, my);
            ctx2d.lineTo(startX + (marks - 1) * 9 + 3, my);
            ctx2d.stroke();
          }
          ctx2d.fillStyle = full ? "#ffe68a" : "#76f7e2";
          const rad = full ? 3.2 : 2.6;
          for (let m = 0; m < marks; m++) {
            const mx = startX + m * 9;
            ctx2d.beginPath();
            ctx2d.moveTo(mx, my - rad);
            ctx2d.lineTo(mx + rad, my);
            ctx2d.lineTo(mx, my + rad);
            ctx2d.lineTo(mx - rad, my);
            ctx2d.closePath();
            ctx2d.fill();
          }
        }
      }
    }
    ctx2d.restore();
  }

  // Render crisp serif combat numerals + at most 2 concise 2-4 char classical tactical stamps during combat
  function drawQuietFloats2D(ctx2d, floats, worldTransform) {
    if (!ctx2d || !floats || !floats.length) return;
    const active = floats.length > 16 ? floats.slice(floats.length - 16) : floats;
    ctx2d.save();
    ctx2d.textAlign = "center";
    ctx2d.textBaseline = "middle";

    // Pre-select at most the 2 newest non-numeric tactical stamps in active combat so visuals stay razor-clean!
    const keptStamps = new Set();
    if (bodyModeApplied === "combat") {
      let stampCount = 0;
      for (let i = active.length - 1; i >= 0 && stampCount < 2; i--) {
        const f = active[i];
        const raw = f ? (f.text ?? f.txt) : "";
        if (!f || f.alpha <= 0.04 || !raw) continue;
        const clean = normalizeTacticalStamp(raw);
        if (!clean) continue;
        const isNum = /^[-+]?\d+[!?]?$/.test(clean) || /^暴\s*-?\d+/.test(clean) || /^\d+\s*暴击/.test(clean);
        if (!isNum && clean.length <= 6) {
          keptStamps.add(f);
          stampCount++;
        }
      }
    }

    for (const f of active) {
      const rawTxt = f ? (f.text ?? f.txt) : "";
      if (!f || f.alpha <= 0.02 || !rawTxt) continue;
      const txt = normalizeTacticalStamp(rawTxt);
      if (!txt) continue;
      const isNumeric = /^[-+]?\d+[!?]?$/.test(txt) || /^暴\s*-?\d+/.test(txt) || /^\d+\s*暴击/.test(txt);
      if (bodyModeApplied === "combat" && !isNumeric && !keptStamps.has(f)) continue;
      const isKeyTutorialSpam = !isNumeric && !(typeof arena !== "undefined" && arena && arena.sanctumMode) && /(空格|右键|左键|按\s*[A-Z]|凌空剑势)/.test(txt);
      if (isKeyTutorialSpam) continue;

      const pt = worldTransform ? worldTransform.transformPoint({ x: f.x, y: f.y }) : { x: f.x, y: f.y };
      const sz = isNumeric
        ? Math.min(22, Math.max(13, Math.round((f.size || 16) * 0.94)))
        : Math.min(16, Math.max(13, Math.round((f.size || 14) * 0.88)));
      ctx2d.globalAlpha = clamp(f.alpha, 0, 1);
      ctx2d.font = `${(f.bold || isNumeric) ? "700" : "600"} ${sz}px "Noto Serif SC", "Songti SC", Georgia, serif`;
      ctx2d.lineWidth = 3.0;
      ctx2d.strokeStyle = "rgba(6, 12, 16, 0.86)";
      ctx2d.strokeText(txt, pt.x, pt.y);
      ctx2d.fillStyle = f.color || "#f5ecd8";
      ctx2d.fillText(txt, pt.x, pt.y);
    }
    ctx2d.restore();
  }

  return {
    syncBattleChrome,
    drawEnemyLifeThreads2D,
    drawQuietFloats2D,
    normalizeTacticalStamp
  };
})();

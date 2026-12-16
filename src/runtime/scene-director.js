  // ==================== V6.0 SCENE DIRECTOR, INTERRUPTION GOVERNANCE & SANCTUM 3-STATE ====================
  // Single authoritative decision point queried by Canvas, DOM, Mouse, Keyboard, and Gamepad.
  const SCHOOLS = Object.freeze({
    sword: Object.freeze({ id: "sword", name: "青霜御剑" }),
    talisman: Object.freeze({ id: "talisman", name: "紫霄雷符" })
  });

  const V6_SANCTUM_ZONES = [
    { id: "sanctum_spirit_eye",      key: "spirit_eye",      title: "聚气灵眼", sub: "吐纳 · 渡劫 · 洞府营造",     xFrac: 0.48, yFrac: 0.50, art: "world_sanctum_spirit_eye",      workbench: "spirit_eye" },
    { id: "sanctum_craft_wing",      key: "craft_wing",      title: "百工院",   sub: "丹鼎 · 控温 · 剑炉 · 仙葫 · 切玉", xFrac: 0.24, yFrac: 0.49, art: "world_sanctum_craft_wing",      workbench: "craft_wing" },
    { id: "sanctum_council_hall",    key: "council_hall",    title: "议事堂",   sub: "藏经 · 悬赏 · 商旅 · 远征 · 护山", xFrac: 0.72, yFrac: 0.40, art: "world_sanctum_council_hall",    workbench: "council_hall" },
    { id: "sanctum_friends_veranda", key: "friends_veranda", title: "故人廊",   sub: "邀约 · 茶叙 · 赠礼 · 切磋",   xFrac: 0.36, yFrac: 0.73, art: "world_sanctum_friends_veranda", workbench: "friends_veranda" },
    { id: "sanctum_dojo_terrace",    key: "dojo_terrace",    title: "试剑坪",   sub: "木桩 · 反制课 · 试装对练",    xFrac: 0.73, yFrac: 0.64, art: "world_sanctum_dojo_rack",       workbench: "dojo_terrace" },
    { id: "sanctum_mountain_gate",   key: "mountain_gate",   title: "出征山门", sub: "重赴秘境 · 九州舆图",        xFrac: 0.50, yFrac: 0.24, art: "world_sanctum_mountain_gate",   workbench: "mountain_gate" }
  ];

  const V6_TACTICAL_COMBAT_PROPS = new Set(["ravine_zipline", "elem_stele"]);
  const V6_INTERACTIVE_PROP_KINDS = new Set([
    "immortal_spring", "ravine_zipline", "sect_defense_trigger", "pedestal",
    "branch_portal", "sanctum_portal", "merchant_npc", "companion_npc",
    "blood_altar", "spire_wager_altar", "bounty_board", "encounter_stele", "elem_stele",
    "cauldron", "taixu_craft_alchemy", "taixu_craft_forge", "portal",
    "tower_next", "ascend_gate", "boon_stele", "map_node_gate", "sanctum_upgrade",
    "sanctum_spirit_eye", "sanctum_craft_wing", "sanctum_council_hall",
    "sanctum_friends_veranda", "sanctum_dojo_terrace", "sanctum_mountain_gate",
    "field_merchant_stall", "field_traveler_altar", "shrine_relic_table",
    "search_cache", "shen_rescue_talk"
  ]);

  let sanctumGuideOpen = false;
  let sanctumWhisperDismissedEpoch = -1;
  let lastClearStripSig = "";
  let lastSanctumNavSig = "";
  let lastSceneBodyClassSig = "";

  function createFreshRoomLootLedger() {
    return {
      roomTitle: "",
      stones: 0,
      xp: 0,
      mats: {},
      gearEquipped: [],
      gearBagged: [],
      gearOverflow: [],
      specialPending: 0,
      shown: false,
      dismissed: false
    };
  }

  function bumpRoomToken(reason = "transition") {
    if (!arena) return "0:init:0";
    arena.roomEnterSeq = (arena.roomEnterSeq || 0) + 1;
    const nodePart = arena.sanctumMode
      ? ("sanctum_" + (arena.sanctumScene || "rest"))
      : (arena.dungeonMap && arena.dungeonMap.currentNodeId)
        ? arena.dungeonMap.currentNodeId
        : ("w" + (arena.waveIdx || 0));
    arena.roomToken = `${arena.stageEpoch || 0}:${nodePart}:${arena.roomEnterSeq}`;
    arena.roomEnterAt = performance.now();
    arena.roomClearSettledToken = null;
    arena.roomLootLedger = createFreshRoomLootLedger();
    arena.deferredRoomProps = [];
    arena.pendingRoomSettle = null;
    hideBattleClearStrip();
    return arena.roomToken;
  }

  function isRoomTokenCurrent(tok) {
    return Boolean(tok && arena && arena.roomToken === tok);
  }

  function recordRoomLootGain(kind, payload) {
    if (!arena) return;
    if (!arena.roomLootLedger) arena.roomLootLedger = createFreshRoomLootLedger();
    const lg = arena.roomLootLedger;
    if (kind === "stone") {
      lg.stones += Math.max(0, Math.round(num(payload, 0)));
    } else if (kind === "xp") {
      lg.xp += Math.max(0, Math.round(num(payload, 0)));
    } else if (kind === "mat" && payload && payload.id) {
      lg.mats[payload.id] = (lg.mats[payload.id] || 0) + Math.max(1, Math.round(num(payload.qty, 1)));
    } else if (kind === "gear_equipped" && payload) {
      if (!lg.gearEquipped.includes(payload)) lg.gearEquipped.push(payload);
    } else if (kind === "gear_bag" && payload) {
      if (!lg.gearBagged.includes(payload)) lg.gearBagged.push(payload);
    } else if (kind === "gear_overflow" && payload) {
      if (!lg.gearOverflow.includes(payload)) lg.gearOverflow.push(payload);
    } else if (kind === "special_pending") {
      lg.specialPending += 1;
    }
  }

  function isSanctumRest() {
    return Boolean(arena && arena.sanctumMode && (arena.sanctumScene || "rest") === "rest" && !arena.tribulation && !(arena.sectDefense && arena.sectDefense.active));
  }

  function isSanctumDojoState() {
    return Boolean(arena && arena.sanctumMode && arena.sanctumScene === "dojo" && !arena.tribulation && !(arena.sectDefense && arena.sectDefense.active));
  }

  function isSanctumDefenseState() {
    return Boolean(arena && arena.sectDefense && arena.sectDefense.active && arena.sanctumScene === "defense");
  }

  function canAutoTargetWorldObjects() {
    if (!game || !arena) return false;
    if (arena.paused || cutscene.active) return false;
    if (isSanctumRest()) return false;
    if (arena.sanctumMode && arena.sanctumScene === "dojo") {
      // In dojo, only attack explicitly spawned training dummies, never decorative or jade props
      return false;
    }
    return true;
  }

  function hasActivePerilSignal() {
    if (!arena) return false;
    if (arena.bladeClash || arena.titanDualClash) return true;
    return Boolean(arena.lastPerilSignalActive);
  }

  function getBattleScenePhase() {
    if (!game || !arena) return "roam";
    const bd = document.getElementById("modal-backdrop");
    if ((bd && bd.classList.contains("open")) || drawerOpen || photoMode.active || cutscene.active) {
      return "inspect";
    }
    if (isSanctumRest()) return "roam";
    if (arena.tribulation || (arena.cloudFlight && arena.cloudFlight.active) || isSanctumDefenseState()) {
      return hasActivePerilSignal() ? "counter_urgent" : "clash";
    }
    const liveHostiles = Array.isArray(arena.enemies) && arena.enemies.some(e => e && e.hp > 0 && !e.isDummy && !e.isTreasure);
    if (hasActivePerilSignal()) return "counter_urgent";
    if (liveHostiles || (arena.bossRush && arena.bossRush.active && arena.enemies.length > 0)) {
      const enterAge = performance.now() - (arena.roomEnterAt || 0);
      if (enterAge < 320 && !arena.player.slashCd) return "entering";
      return "clash";
    }
    if (arena.pendingRoomSettle || isClearSettling() || (typeof hasHostileHazards === "function" && hasHostileHazards()) || arena.waveTransitioning) {
      return "settling";
    }
    return "roam";
  }

  function getSceneState() {
    const phase = getBattleScenePhase();
    const sanctumScene = arena && arena.sanctumMode ? (arena.sanctumScene || "rest") : null;
    const combatHot = phase === "clash" || phase === "counter_urgent" || phase === "settling" || phase === "entering";
    return {
      domain: arena && arena.sanctumMode ? "sanctum" : "battle",
      battlePhase: phase,
      sanctumScene,
      roomToken: arena ? arena.roomToken : null,
      combatHot,
      allowAutoPopup: false,
      allowPassiveCompare: false,
      allowAutoSwordTarget: canAutoTargetWorldObjects(),
      allowWorldAnnotations: phase !== "counter_urgent",
      hudDensity: phase === "counter_urgent" ? "minimal" : combatHot ? "combat" : "calm"
    };
  }

  function canInterruptWithPopup(kind) {
    // Only N0 blockers and mandatory floor curio draft may take focus proactively
    return Boolean(
      kind === "defeat" ||
      kind === "save_conflict" ||
      kind === "storage_error" ||
      kind === "ending" ||
      kind === "tribulation_end" ||
      kind === "spire_curio_draft" ||
      kind === "lifespan_exhausted" ||
      kind === "volume_recap"
    );
  }

  function canInteractPropNow(pr, inputKind = "click") {
    if (!pr || !V6_INTERACTIVE_PROP_KINDS.has(pr.kind)) return false;
    if (arena.paused || cutscene.active || arena.defeatPending) return false;
    const phase = getBattleScenePhase();
    if (phase === "clash" || phase === "counter_urgent" || phase === "entering") {
      // During active combat, left click ALWAYS attacks; only explicit Enter/key may use tactical props
      if (inputKind === "click") return false;
      return V6_TACTICAL_COMBAT_PROPS.has(pr.kind);
    }
    if (phase === "settling") return false;
    if (isSanctumDefenseState()) {
      return pr.kind === "sect_core";
    }
    return true;
  }

  function pickInteractiveProp(mode = "confirm") {
    if (!game || !arena || !Array.isArray(arena.props)) return null;
    const p = arena.player;
    if (mode === "click" || mode === "hover") {
      const candidates = arena.props
        .filter(pr => pr && !pr.destructible && canInteractPropNow(pr, mode))
        .map(pr => {
          const yOff = pr.art && pr.art.startsWith("actor_") ? 32 : (pr.kind && pr.kind.startsWith("sanctum_") ? 16 : 10);
          const d = Math.hypot(pointer.x - pr.x, (pointer.y - pr.y + yOff) * 0.78);
          return { pr, d };
        })
        .filter(o => o.d < (o.pr.r || 36) + 26)
        .sort((a, b) => a.d - b.d);
      return candidates.length ? candidates[0].pr : null;
    }
    // "confirm" (Enter / Gamepad A): prefer hovered valid prop if close, else nearest nearbyProp
    const hovered = pickInteractiveProp("hover");
    if (hovered && p && Math.hypot(p.x - hovered.x, p.y - hovered.y) < (hovered.r || 40) + 120) {
      return hovered;
    }
    if (arena.nearbyProp && arena.props.includes(arena.nearbyProp) && canInteractPropNow(arena.nearbyProp, "confirm")) {
      return arena.nearbyProp;
    }
    return null;
  }

  function validateRoomPropSpacing(props, w, h, opts = {}) {
    if (!Array.isArray(props) || props.length === 0) return props;
    const minDist = (w < 1180 || h < 740) ? 74 : 90;
    const placed = [];
    for (const pr of props) {
      if (!pr) continue;
      let pos = clampToPlaza(pr.x, pr.y, w, h);
      pr.x = pos.x;
      pr.y = pos.y;
      if (opts.clearLaneY && Math.abs(pr.y - opts.clearLaneY) < 54 && pr.x > (opts.laneX0 || 0) && pr.x < (opts.laneX1 || w)) {
        const shiftY = pr.y < opts.clearLaneY ? -62 : 62;
        pos = clampToPlaza(pr.x, pr.y + shiftY, w, h);
        pr.x = pos.x;
        pr.y = pos.y;
      }
      for (let tries = 0; tries < 6; tries++) {
        const clash = placed.find(o => Math.hypot(o.x - pr.x, o.y - pr.y) < minDist);
        if (!clash) break;
        const ang = Math.atan2(pr.y - clash.y, pr.x - clash.x) || (0.6 + tries * 0.9);
        const push = minDist - Math.hypot(clash.x - pr.x, clash.y - pr.y) + 14;
        pos = clampToPlaza(pr.x + Math.cos(ang) * push, pr.y + Math.sin(ang) * push * 0.72, w, h);
        pr.x = pos.x;
        pr.y = pos.y;
      }
      placed.push(pr);
    }
    return placed;
  }

  function revealDeferredRoomProps() {
    if (!arena || !Array.isArray(arena.deferredRoomProps) || arena.deferredRoomProps.length === 0) return 0;
    const canvas = document.getElementById("fx-canvas");
    const w = (canvas && canvas.width) || 1440;
    const h = (canvas && canvas.height) || 900;
    const toAdd = arena.deferredRoomProps.splice(0);
    for (const pr of toAdd) {
      if (!pr || arena.props.some(x => x.id === pr.id)) continue;
      arena.props.push(pr);
      addRipple(pr.x, pr.y + 18, 56, "#99e5db");
    }
    validateRoomPropSpacing(arena.props, w, h);
    return toAdd.length;
  }

  function getSanctumPreDepartureWhisper() {
    if (!game) return null;
    const r = REALMS[game.realm];
    const nextIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
    const nextStg = STAGES[nextIdx];
    const bossGate = typeof getBreakthroughBossGate === "function" ? getBreakthroughBossGate(game) : null;
    if (r && r.xpCap > 0 && game.xp >= r.xpCap && (!bossGate || !bossGate.locked)) {
      return { tag: "渡劫将至", text: `修为已满，可前往庭心聚气灵眼（或按 B）稳渡${r.name}大劫。`, act: "open-spirit-eye" };
    }
    const pendingCnt = (Array.isArray(game.pendingRewards) ? game.pendingRewards.length : 0);
    const compareCnt = (typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue)) ? pendingCompareQueue.length : 0;
    if (pendingCnt > 0 || compareCnt > 0) {
      return { tag: "战获待整", text: `行囊有 ${compareCnt + pendingCnt} 项新获装备/待办，可随时整理或直接出征。`, act: "open-loot-triage" };
    }
    if (game.pinnedMaterialId && ITEMS[game.pinnedMaterialId]) {
      const mName = ITEMS[game.pinnedMaterialId].name;
      return { tag: "缺料追踪", text: `已标记缺料【${mName}】，可由出征山门前往对应秘境采集。`, act: "open-world-map" };
    }
    if (game.luRouteAdvice && game.luRouteAdvice.text) {
      return { tag: "陆执事嘱托", text: game.luRouteAdvice.text, act: "open-mountain-gate" };
    }
    const hints = [
      "青岚多近身扑击狼群，可留心金芒迎反与红爪侧闪。",
      "青云仙台守山石卫善发青色裂地波，按 Z 跃起可借力反打。",
      "照影寒潭多寒霜扇弹，按 Y 切剑轮阵可顺手斩碎弹幕。",
      "古修剑冢剑傀会启铜镜反震，一闪或爆剑可直破镜阵。",
      "九霄星盘落雷频繁，先离红圈再趁回气倾泻剑印。"
    ];
    return {
      tag: nextStg ? nextStg.name : "整备建议",
      text: hints[nextIdx] || hints[0],
      act: "open-mountain-gate"
    };
  }

  function dismissSanctumWhisper() {
    sanctumWhisperDismissedEpoch = arena ? arena.stageEpoch : 0;
    renderSanctumHudShell();
  }

  function toggleSanctumGuideOverlay(force = null) {
    if (!isSanctumRest()) {
      sanctumGuideOpen = false;
    } else {
      sanctumGuideOpen = force !== null ? Boolean(force) : !sanctumGuideOpen;
    }
    renderSanctumHudShell();
    return sanctumGuideOpen;
  }

  function renderSanctumHudShell() {
    const cornerEl = document.getElementById("sanctum-corner-nav");
    const guideEl = document.getElementById("sanctum-guide-bar");
    const whisperEl = document.getElementById("sanctum-whisper-note");
    const onWelcome = typeof isWelcomeScreenVisible === "function" && isWelcomeScreenVisible();
    const showRest = Boolean(game && !onWelcome && isSanctumRest() && !cutscene.active && !photoMode.active);
    if (!showRest) {
      sanctumGuideOpen = false;
      if (cornerEl) cornerEl.hidden = true;
      if (guideEl) guideEl.hidden = true;
      if (whisperEl) whisperEl.hidden = true;
      lastSanctumNavSig = "";
      return;
    }
    const pendingCnt = (Array.isArray(game.pendingRewards) ? game.pendingRewards.length : 0);
    const compareCnt = (typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue))
      ? pendingCompareQueue.filter(it => game.gearBag && game.gearBag.includes(it)).length
      : 0;
    const bagBadge = pendingCnt + compareCnt;
    const departureIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
    const departureName = (STAGES[departureIdx] && STAGES[departureIdx].name) || "青岚";
    const whisper = sanctumWhisperDismissedEpoch === arena.stageEpoch ? null : getSanctumPreDepartureWhisper();
    const sig = `${bagBadge}|${sanctumGuideOpen ? 1 : 0}|${departureName}|${whisper ? whisper.tag + whisper.text : ""}|${game.realm}`;
    if (sig === lastSanctumNavSig && cornerEl && !cornerEl.hidden) return;
    lastSanctumNavSig = sig;

    if (cornerEl) {
      cornerEl.hidden = false;
      cornerEl.innerHTML = `
        <button type="button" class="sanctum-chip-btn" data-action="open-loot-triage">
          <span>行囊</span>${bagBadge > 0 ? `<b class="sanctum-badge-num">${bagBadge}</b>` : ""}
        </button>
        <button type="button" class="sanctum-chip-btn ${sanctumGuideOpen ? "active" : ""}" data-action="toggle-sanctum-guide">
          <span>${sanctumGuideOpen ? "收起导览" : "院落导览"}</span>
        </button>
        <button type="button" class="sanctum-chip-btn primary" data-action="depart-from-sanctum">
          <span>出征 · ${escapeHtml(departureName.replace(/·.*/, "").trim())}</span>
        </button>
      `;
    }
    if (guideEl) {
      guideEl.hidden = !sanctumGuideOpen;
      if (sanctumGuideOpen) {
        const rank = rankOf(game.realm);
        const unlockHints = [
          rank < 1 ? "炼气启：太虚丹剑 · 灵宠 · 锁妖塔" : "",
          rank < 2 ? "筑基启：护山夜战 · 镇妖魂印 · 三兵双姿" : "",
          rank < 4 ? "元婴启：九州远征 · 登仙台 · 万剑冢" : ""
        ].filter(Boolean);
        guideEl.innerHTML = `
          <div class="sg-head">
            <strong>听雨洞府 · 六景直达</strong>
            <span>点选直入工作台，无需往返跑路</span>
            <button type="button" class="sg-close" data-action="toggle-sanctum-guide">收起 ×</button>
          </div>
          <div class="sg-grid">
            ${V6_SANCTUM_ZONES.map(z => `
              <button type="button" class="sg-zone-btn" data-sanctum-zone="${z.workbench}">
                <strong>${escapeHtml(z.title)}</strong>
                <small>${escapeHtml(z.sub)}</small>
              </button>
            `).join("")}
          </div>
          ${unlockHints.length ? `<div class="sg-unlock-note">后续解封：${escapeHtml(unlockHints.join("　·　"))}</div>` : ""}
        `;
      }
    }
    if (whisperEl) {
      if (!whisper || sanctumGuideOpen) {
        whisperEl.hidden = true;
      } else {
        whisperEl.hidden = false;
        whisperEl.innerHTML = `
          <span class="sw-tag">${escapeHtml(whisper.tag)}</span>
          <span class="sw-text">${escapeHtml(whisper.text)}</span>
          <button type="button" class="sw-go" data-whisper-act="${escapeHtml(whisper.act)}">查看</button>
          <button type="button" class="sw-close" data-action="dismiss-sanctum-whisper" aria-label="忽略提示">×</button>
        `;
      }
    }
  }

  function hideBattleClearStrip() {
    const el = document.getElementById("battle-clear-strip");
    if (el) {
      el.hidden = true;
      el.innerHTML = "";
    }
    lastClearStripSig = "";
  }

  function renderBattleClearStrip() {
    const el = document.getElementById("battle-clear-strip");
    if (!el) return;
    const onWelcome = typeof isWelcomeScreenVisible === "function" && isWelcomeScreenVisible();
    if (!game || !arena || onWelcome || arena.sanctumMode || cutscene.active || photoMode.active || arena.tribulation || arena.defeatPending || arena.stageClearPending) {
      hideBattleClearStrip();
      return;
    }
    const phase = getBattleScenePhase();
    if (phase !== "roam") {
      el.hidden = true;
      return;
    }
    const lg = arena.roomLootLedger;
    const dm = arena.dungeonMap;
    const curNode = dm ? dm.nodes[dm.currentNodeId] : null;
    const roomSpec = curNode ? DUNGEON_ROOM_TYPES[curNode.type] : null;
    const isPrologueWaiting = Boolean(arena.props.some(p => p.kind === "shen_rescue_talk"));
    const selectableNext = typeof getSelectableNextNodeIds === "function" ? getSelectableNextNodeIds() : [];
    const hasBoonStele = Boolean(arena.props.some(p => p.kind === "boon_stele"));
    const hasTowerNext = Boolean(arena.towerMode && arena.props.some(p => p.kind === "tower_next"));

    if (!isPrologueWaiting && !selectableNext.length && !hasTowerNext && (!lg || (!lg.shown && !lg.stones && !lg.xp && !lg.gearEquipped.length && !lg.gearBagged.length && !lg.gearOverflow.length))) {
      el.hidden = true;
      return;
    }
    if (lg && lg.dismissed && !isPrologueWaiting) {
      el.hidden = true;
      return;
    }

    const totalGear = (lg ? lg.gearEquipped.length + lg.gearBagged.length + lg.gearOverflow.length : 0);
    const overflowCnt = lg ? lg.gearOverflow.length : 0;
    const eqCnt = lg ? lg.gearEquipped.length : 0;
    const matSum = lg ? Object.values(lg.mats || {}).reduce((a, b) => a + b, 0) : 0;
    const parts = [];
    if (lg && lg.stones > 0) parts.push(`灵石 +${lg.stones}`);
    if (lg && lg.xp > 0) parts.push(`修为 +${lg.xp}`);
    if (matSum > 0) parts.push(`灵材 ×${matSum}`);
    if (totalGear > 0) {
      let gTxt = `装备 ${totalGear}`;
      const subNotes = [];
      if (eqCnt > 0) subNotes.push(`${eqCnt} 已穿戴`);
      if (overflowCnt > 0) subNotes.push(`含 ${overflowCnt} 件待安置`);
      if (subNotes.length) gTxt += `（${subNotes.join(" · ")}）`;
      parts.push(gTxt);
    }
    const pendingTotal = (Array.isArray(game.pendingRewards) ? game.pendingRewards.length : 0) +
      ((typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue))
        ? pendingCompareQueue.filter(it => game.gearBag && game.gearBag.includes(it)).length
        : 0);

    const titleTxt = isPrologueWaiting
      ? "妖狼已退"
      : arena.towerMode
        ? `第 ${Math.max(1, (game.towerFloor || 2) - 1)} 层已破`
        : roomSpec
          ? (roomSpec.peaceful ? `${roomSpec.name} · 静歇` : `${roomSpec.name}已清`)
          : "本波已清";

    const sig = `${titleTxt}|${parts.join(",")}|${pendingTotal}|${hasBoonStele ? 1 : 0}|${selectableNext.length}|${hasTowerNext ? 1 : 0}|${isPrologueWaiting ? 1 : 0}`;
    if (sig === lastClearStripSig && !el.hidden) return;
    lastClearStripSig = sig;
    el.hidden = false;
    el.innerHTML = `
      <div class="bcs-left">
        <strong class="bcs-title">${escapeHtml(titleTxt)}</strong>
        <span class="bcs-summary">${escapeHtml(parts.length ? parts.join("　·　") : (isPrologueWaiting ? "沈清禾在檐下候你叙话" : "前方通路已开，可径直前行"))}</span>
      </div>
      <div class="bcs-actions">
        ${(totalGear > 0 || pendingTotal > 0) ? `<button type="button" class="bcs-btn" data-action="open-loot-triage">查看战获${pendingTotal > 0 ? ` (${pendingTotal})` : ""}</button>` : ""}
        ${hasBoonStele ? `<button type="button" class="bcs-btn accent" data-action="open-room-boon">择道韵</button>` : ""}
        ${isPrologueWaiting ? `<button type="button" class="bcs-btn primary" data-action="talk-shen-rescue">与沈清禾说话</button>` : ""}
        ${selectableNext.length ? `<button type="button" class="bcs-btn primary" data-action="open-dungeon-map" title="${hasBoonStele ? "离开本层将放弃当前未取的道韵" : "展开五层秘境星图择路"}">前往星图 <kbd>9</kbd>${hasBoonStele ? `<small class="bcs-warn">· 未取道韵</small>` : ""}</button>` : ""}
        ${hasTowerNext ? `<button type="button" class="bcs-btn primary" data-action="advance-tower-next">冲第 ${game.towerFloor} 层</button>` : ""}
        <button type="button" class="bcs-dismiss" data-action="dismiss-clear-strip" aria-label="收起战果条">×</button>
      </div>
    `;
  }

  function syncSceneVisualClasses() {
    if (!document || !document.body) return;
    const st = getSceneState();
    const isRest = isSanctumRest();
    const isDojo = isSanctumDojoState();
    const isDef = isSanctumDefenseState();
    const urgent = st.battlePhase === "counter_urgent";
    const sig = `${st.combatHot ? 1 : 0}|${urgent ? 1 : 0}|${isRest ? 1 : 0}|${isDojo ? 1 : 0}|${isDef ? 1 : 0}`;
    if (sig !== lastSceneBodyClassSig) {
      lastSceneBodyClassSig = sig;
      document.body.classList.toggle("combat-hot", st.combatHot);
      document.body.classList.toggle("combat-urgent", urgent);
      document.body.classList.toggle("sanctum-rest", isRest);
      document.body.classList.toggle("sanctum-dojo", isDojo);
      document.body.classList.toggle("sanctum-defense", isDef);
    }
    renderSanctumHudShell();
    renderBattleClearStrip();
  }

  function syncHudEdgeYield(w, h) {
    if (!game || !arena || !arena.player || !w || !h) return;
    const phase = getBattleScenePhase();
    const hot = phase === "clash" || phase === "counter_urgent";
    const px = arena.player.x;
    const py = arena.player.y;
    const topLeft = document.querySelector("#top-hud .hud-left-stack");
    const cueEl = document.getElementById("blade-cue");
    const dockEl = document.getElementById("action-skill-dock");
    if (topLeft) topLeft.classList.toggle("hud-edge-yield", hot && px < 330 && py < 168);
    if (cueEl) cueEl.classList.toggle("hud-edge-yield", hot && px < 360 && py > h - 185);
    if (dockEl) dockEl.classList.toggle("hud-edge-yield", hot && Math.abs(px - w * 0.5) < 310 && py > h - 165);
  }

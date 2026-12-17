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

  const V6_SANCTUM_BUILDING_KINDS = new Set([
    "sanctum_spirit_eye", "sanctum_craft_wing", "sanctum_council_hall",
    "sanctum_friends_veranda", "sanctum_dojo_terrace", "sanctum_mountain_gate",
    "sanctum_cauldron", "sanctum_anvil", "sanctum_jade_desk", "sanctum_gourd_mat",
    "sanctum_scripture_stand", "sanctum_sandtable",
    "sanctum_weapon_rack", "sanctum_banner_stand", "sanctum_pet_perch"
  ]);

  const V6_TACTICAL_COMBAT_PROPS = new Set(["ravine_zipline", "elem_stele"]);
  const V6_INTERACTIVE_PROP_KINDS = new Set([
    "immortal_spring", "ravine_zipline", "sect_defense_trigger", "pedestal",
    "branch_portal", "merchant_npc", "companion_npc",
    "blood_altar", "spire_wager_altar", "bounty_board", "encounter_stele", "elem_stele",
    "cauldron", "taixu_craft_alchemy", "taixu_craft_forge",
    "sanctum_upgrade",
    "sanctum_spirit_eye", "sanctum_craft_wing", "sanctum_council_hall",
    "sanctum_friends_veranda", "sanctum_dojo_terrace", "sanctum_mountain_gate",
    "sanctum_cauldron", "sanctum_anvil", "sanctum_jade_desk", "sanctum_gourd_mat",
    "sanctum_scripture_stand", "sanctum_sandtable",
    "sanctum_weapon_rack", "sanctum_banner_stand", "sanctum_pet_perch",
    "field_merchant_stall", "field_traveler_altar", "shrine_relic_table",
    "search_cache", "shen_rescue_talk", "past_life_sword_stele"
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
    arena.departureCollapsed = false;
    arena.departureCommitLock = null;
    arena.departurePointerDown = null;
    arena.stageClearDeparture = null;
    arena.towerFloorCleared = false;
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
          // Generous full-silhouette hit testing for architectural Sanctum pavilions & companions!
          if (pr.kind && V6_SANCTUM_BUILDING_KINDS.has(pr.kind)) {
            const halfW = pr.kind === "sanctum_mountain_gate" ? 132
              : (pr.kind === "sanctum_council_hall" || pr.kind === "sanctum_craft_wing") ? 122
              : 108;
            const topY = pr.kind === "sanctum_mountain_gate" ? (pr.y - 246)
              : (pr.kind === "sanctum_council_hall" || pr.kind === "sanctum_craft_wing") ? (pr.y - 224)
              : (pr.y - 192);
            const botY = pr.y + 38;
            const inBox = Math.abs(pointer.x - pr.x) <= halfW && pointer.y >= topY && pointer.y <= botY;
            const d = inBox ? Math.hypot(pointer.x - pr.x, (pointer.y - (pr.y - 84)) * 0.72) : 9999;
            return { pr, d, hit: inBox };
          }
          if (pr.art && pr.art.startsWith("actor_")) {
            const inNpc = Math.abs(pointer.x - pr.x) <= 54 && pointer.y >= pr.y - 134 && pointer.y <= pr.y + 32;
            const d = inNpc ? Math.hypot(pointer.x - pr.x, (pointer.y - (pr.y - 48)) * 0.75) : 9999;
            return { pr, d, hit: inNpc };
          }
          const d = Math.hypot(pointer.x - pr.x, (pointer.y - pr.y + 12) * 0.78);
          return { pr, d, hit: d < (pr.r || 36) + 28 };
        })
        .filter(o => o.hit)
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
    const r = REALMS[game.realm];
    const bossGate = typeof getBreakthroughBossGate === "function" ? getBreakthroughBossGate(game) : null;
    const eyeReady = Boolean(
      (r && r.xpCap > 0 && game.xp >= r.xpCap && (!bossGate || !bossGate.locked)) ||
      (typeof SANCTUM_BUILDINGS !== "undefined" && typeof canAffordSanctumUpgrade === "function" && SANCTUM_BUILDINGS.some(b => canAffordSanctumUpgrade(game, b.id))) ||
      (typeof canAffordPetFeed === "function" && canAffordPetFeed(game))
    );
    const craftReady = Boolean(
      (game.inventory?.herb || 0) >= 2 ||
      ((game.stones || 0) >= 60 && typeof isAllDaoLawsCollected === "function" && !isAllDaoLawsCollected(game))
    );
    const councilReady = Boolean(
      (typeof SECT_BOUNTY_CHAINS !== "undefined" && typeof getBountySpec === "function" && SECT_BOUNTY_CHAINS.some(ch => getBountySpec(game, ch).ready)) ||
      (game.expedition && ((game.expedition.bankedStones || 0) > 0 || (game.expedition.bankedStars || 0) > 0))
    );
    const friendsReady = Boolean(
      typeof isCompanionActivityDoneThisRealm === "function" &&
      ["shen", "pei", "lu", "yan"].some(id => !isCompanionActivityDoneThisRealm(id))
    );
    const sig = `${bagBadge}|${eyeReady ? 1 : 0}|${craftReady ? 1 : 0}|${councilReady ? 1 : 0}|${friendsReady ? 1 : 0}|${departureName}|${whisper ? whisper.tag + whisper.text : ""}|${game.realm}`;
    if (sig === lastSanctumNavSig && cornerEl && !cornerEl.hidden) return;
    lastSanctumNavSig = sig;

    if (cornerEl) {
      cornerEl.hidden = false;
      cornerEl.classList.add("sanctum-unified-dock");
      const readyMap = { spirit_eye: eyeReady, craft_wing: craftReady, council_hall: councilReady, friends_veranda: friendsReady };
      cornerEl.innerHTML = `
        <div class="sanctum-dock-zones">
          ${V6_SANCTUM_ZONES.filter(z => z.workbench !== "mountain_gate").map(z => `
            <button type="button" class="sanctum-dock-btn" data-sanctum-zone="${z.workbench}" data-sanctum-hover-prop="${z.id}" title="${escapeHtml(z.title)} · ${escapeHtml(z.sub)}">
              <span>${escapeHtml(z.title)}</span>${readyMap[z.workbench] ? `<i class="sanctum-ready-dot" aria-hidden="true"></i>` : ""}
            </button>
          `).join("")}
        </div>
        <span class="sanctum-dock-sep" aria-hidden="true"></span>
        <div class="sanctum-dock-actions">
          <button type="button" class="sanctum-chip-btn" data-action="open-loot-triage">
            <span>行囊</span>${bagBadge > 0 ? `<b class="sanctum-badge-num">${bagBadge}</b>` : ""}
          </button>
          <button type="button" class="sanctum-chip-btn primary" data-action="depart-from-sanctum" data-sanctum-hover-prop="sanctum_mountain_gate">
            <span>出征 · ${escapeHtml(departureName.replace(/·.*/, "").trim())}</span>
          </button>
        </div>
      `;
    }
    if (guideEl) {
      guideEl.hidden = true;
    }
    if (whisperEl) {
      if (!whisper) {
        whisperEl.hidden = true;
      } else {
        whisperEl.hidden = false;
        whisperEl.innerHTML = `
          <span class="sw-tag">${escapeHtml(whisper.tag)}</span>
          <span class="sw-text">${escapeHtml(whisper.text)}</span>
          <button type="button" class="sw-go" data-whisper-act="${escapeHtml(whisper.act)}">前往</button>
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
      el.classList.remove("is-collapsed", "side-left", "side-right");
    }
    if (document && document.body) {
      document.body.classList.remove("departure-strip-open");
    }
    lastClearStripSig = "";
  }

  function hasUnclaimedRoomBoon() {
    const dm = arena && arena.dungeonMap;
    if (!dm || !dm.nodes || arena.sanctumMode || arena.towerMode) return false;
    const cur = dm.nodes[dm.currentNodeId];
    if (!cur) return false;
    const spec = DUNGEON_ROOM_TYPES[cur.type];
    return Boolean(spec && spec.grantsBoon && Array.isArray(dm.clearedIds) && dm.clearedIds.includes(cur.id) &&
      (!Array.isArray(dm.boonClaimedNodeIds) || !dm.boonClaimedNodeIds.includes(cur.id)));
  }

  function collapseDepartureStrip(reason = "manual") {
    if (!arena) return;
    if (!arena.departureCollapsed) {
      // Pick safe side once when folding so the pill never flees under pointer!
      const cv = document.getElementById("fx-canvas");
      const cw = (cv && cv.width) || window.innerWidth || 1440;
      const px = arena.player ? arena.player.x : cw * 0.5;
      arena.departureCollapseSide = px > cw * 0.58 ? "left" : "right";
    }
    arena.departureCollapsed = true;
    arena.departurePointerDown = null;
    const el = document.getElementById("battle-clear-strip");
    if (el && document.activeElement && el.contains(document.activeElement)) {
      if (typeof focusBattlefield === "function") focusBattlefield();
    }
    renderBattleClearStrip();
  }

  function expandDepartureStrip(focusFirst = false) {
    if (!arena) return;
    arena.departureCollapsed = false;
    arena.departurePointerDown = null;
    renderBattleClearStrip();
    if (focusFirst) {
      const el = document.getElementById("battle-clear-strip");
      const firstBtn = el && el.querySelector('button[data-depart-act]:not([disabled])');
      if (firstBtn && typeof firstBtn.focus === "function") {
        try { firstBtn.focus({ preventScroll: true }); } catch (e) {}
      }
    }
  }

  // Single authoritative pure-query source of truth for post-battle departure & room exit UI.
  // Never mutates gameplay state, spawns arena props, grants rewards, or writes saves.
  function describeDeparture() {
    const empty = {
      roomToken: arena ? arena.roomToken : null,
      context: "none",
      visible: false,
      collapsed: false,
      collapseSide: (arena && arena.departureCollapseSide) || "right",
      title: "",
      summary: "",
      lootCount: 0,
      actions: []
    };
    const onWelcome = typeof isWelcomeScreenVisible === "function" && isWelcomeScreenVisible();
    if (!game || !arena || onWelcome || arena.sanctumMode || cutscene.active || photoMode.active ||
        arena.tribulation || arena.defeatPending || arena.stageClearPending ||
        (arena.cloudFlight && arena.cloudFlight.active) ||
        (arena.sectDefense && arena.sectDefense.active) ||
        (arena.bossRush && arena.bossRush.active) ||
        (arena.celestialSpire && arena.celestialSpire.active) ||
        (typeof swordRoom !== "undefined" && swordRoom.active)) {
      return empty;
    }
    if (getBattleScenePhase() !== "roam") return empty;
    // Re-check live hazards & wave transitions defensively
    if ((typeof hasHostileHazards === "function" && hasHostileHazards()) || arena.waveTransitioning) return empty;

    const lg = arena.roomLootLedger;
    const totalGear = lg ? (lg.gearEquipped.length + lg.gearBagged.length + lg.gearOverflow.length) : 0;
    const pendingTotal = (Array.isArray(game.pendingRewards) ? game.pendingRewards.length : 0) +
      ((typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue))
        ? pendingCompareQueue.filter(it => game.gearBag && game.gearBag.includes(it)).length
        : 0);
    const lootCount = Math.max(totalGear, pendingTotal);
    const lootAction = lootCount > 0 ? {
      id: "loot_triage",
      label: `战获 ${lootCount}`,
      shortLabel: `战获 ${lootCount}`,
      desc: "查看本场新获仙装与待安置奖励",
      primary: false,
      accent: false,
      disabled: false,
      confirm: false
    } : null;

    const isPad = typeof GamepadSystem !== "undefined" && GamepadSystem.inputMode === "pad";
    const keyHintMap = (kb, pad) => (isPad ? pad : kb);
    const collapsed = Boolean(arena.departureCollapsed);
    const collapseSide = arena.departureCollapseSide || "right";

    // 1. Prologue waiting for Shen Qinghe's thanks
    const shenTalk = arena.stageIdx === 0 && !arena.towerMode && !game.openingChoice &&
      arena.props.some(p => p.kind === "shen_rescue_talk");
    if (shenTalk) {
      const actions = [];
      if (lootAction) actions.push(lootAction);
      actions.push({
        id: "talk_shen",
        label: "与沈清禾说话",
        shortLabel: "与沈清禾说话",
        desc: "上前听沈清禾答谢，并定下初缘",
        keyHint: keyHintMap("Enter", "A"),
        primary: true,
        disabled: false,
        confirm: false
      });
      return {
        roomToken: arena.roomToken,
        context: "prologue_thanks",
        visible: true,
        collapsed,
        collapseSide,
        title: "妖狼已退",
        summary: "沈清禾在檐下候你叙话",
        lootCount,
        actions
      };
    }

    // 2. Prologue gift chosen, standing cleanly in Qinglan temple courtyard awaiting departure
    const prologueDepart = arena.stageIdx === 0 && !arena.towerMode && Boolean(game.openingChoice) && game.prologueStage === "await_depart";
    if (prologueDepart) {
      const actions = [];
      if (lootAction) actions.push(lootAction);
      actions.push({
        id: "go_sanctum",
        label: "回洞府",
        shortLabel: "回府",
        desc: "先休整，再从山门出发",
        primary: false,
        disabled: false,
        confirm: false
      });
      actions.push({
        id: "chase_wolf",
        label: "追击狼王",
        shortLabel: "追击狼王",
        desc: "进入青岚荒野，开始第一卷五层秘境",
        primary: true,
        disabled: false,
        confirm: false
      });
      return {
        roomToken: arena.roomToken,
        context: "prologue_depart",
        visible: true,
        collapsed,
        collapseSide,
        title: "初缘已定",
        summary: "",
        lootCount,
        actions
      };
    }

    // 3. Final Volume (Act 5) Clear Departure
    const clearDep = arena.stageClearDeparture;
    if (clearDep && clearDep.stageIdx === STAGES.length - 1) {
      const isAscended = game.status === "ascended";
      const isSpirit = game.realm === "spirit";
      const rNow = REALMS[game.realm];
      const xpFull = Boolean(rNow && rNow.xpCap > 0 && game.xp >= rNow.xpCap);
      const actions = [];
      if (lootAction) actions.push(lootAction);
      if (lastVolumeRecapArgs) {
        actions.push({ id: "open_recap", label: "战果", shortLabel: "战果", desc: "重开本卷战果与故人余话", primary: false, disabled: false, confirm: false });
      }
      actions.push({ id: "go_sanctum", label: "回洞府", shortLabel: "回府", desc: "返回听雨洞府休整", primary: false, disabled: false, confirm: false });
      actions.push({ id: "go_tower", label: "锁妖试剑", shortLabel: "试剑", desc: "前往太虚锁妖古塔无尽试剑", primary: false, disabled: false, confirm: false });
      actions.push({
        id: "ascend_gate",
        label: isAscended ? "查看道果" : isSpirit ? "叩门飞升" : (xpFull ? "登台化神" : "化神台"),
        shortLabel: isAscended ? "道果" : isSpirit ? "飞升" : "化神",
        desc: isAscended ? "查看本世五维道果金榜" : isSpirit ? "引动终极飞升天劫，择定三大证道结局" : (xpFull ? "修为圆满，引动化神天劫晋升化神期" : `需先攒满元婴修为（${Math.floor(num(game.xp, 0))}/${rNow ? rNow.xpCap : 0}）再引动化神劫`),
        primary: true,
        disabled: false,
        confirm: false
      });
      return {
        roomToken: arena.roomToken,
        context: "final_volume",
        visible: true,
        collapsed,
        collapseSide,
        title: isAscended ? "仙途已成" : isSpirit ? "天门已破" : "先遣已破",
        summary: "",
        lootCount,
        actions
      };
    }

    // 4. Normal Volume Clear (Acts 1-4)
    if (clearDep && clearDep.stageIdx < STAGES.length - 1) {
      const nextIdx = Math.min(STAGES.length - 1, clearDep.stageIdx + 1);
      const nextStg = STAGES[nextIdx];
      const reqRealm = (nextStg && nextStg.min) || "mortal";
      const unlocked = rankOf(game.realm) >= rankOf(reqRealm);
      const rNow = REALMS[game.realm];
      const xpReady = Boolean(rNow && rNow.xpCap > 0 && game.xp >= rNow.xpCap);
      const actions = [];
      if (lootAction) actions.push(lootAction);
      if (lastVolumeRecapArgs) {
        actions.push({ id: "open_recap", label: "本卷战果", shortLabel: "战果", desc: "重开本卷战果与故人余话", primary: false, disabled: false, confirm: false });
      }
      actions.push({ id: "go_sanctum", label: "回洞府", shortLabel: "回府", desc: "先休整炼丹，再从山门出发", primary: false, disabled: false, confirm: false });
      actions.push({
        id: "next_stage",
        label: unlocked ? `赴${nextStg.name.replace(/·.*/, "").trim()}` : (xpReady ? "准备渡劫" : `需${REALMS[reqRealm].name}期`),
        shortLabel: unlocked ? "下一卷" : (xpReady ? "渡劫" : "需破境"),
        desc: unlocked
          ? `贯通下一卷秘境：${nextStg.name}`
          : (xpReady ? `修为已满，先渡劫晋升【${REALMS[reqRealm].name}期】即可踏入${nextStg.name}` : `境界结界封锁：前往${nextStg.name}需先晋升【${REALMS[reqRealm].name}期】`),
        primary: true,
        disabled: false,
        locked: !unlocked,
        xpReady,
        nextIdx,
        confirm: false
      });
      return {
        roomToken: arena.roomToken,
        context: "volume_clear",
        visible: true,
        collapsed,
        collapseSide,
        title: "本卷已破",
        summary: "",
        lootCount,
        actions
      };
    }

    // 5. Demon Tower Floor Clear
    if (arena.towerMode && arena.towerFloorCleared) {
      const actions = [];
      if (lootAction) actions.push(lootAction);
      if (arena.towerBoonReady) {
        actions.push({
          id: "tower_boon",
          label: "领悟古塔道韵",
          shortLabel: "古塔道韵",
          desc: "每通关 3 层锁妖古塔，可领悟或升阶一道局内道韵",
          accent: true,
          primary: false,
          disabled: false,
          confirm: false
        });
      }
      actions.push({ id: "go_sanctum", label: "回洞府", shortLabel: "回府", desc: "携战获返回听雨洞府休整", primary: false, disabled: false, confirm: false });
      actions.push({
        id: "tower_next",
        label: `冲第 ${game.towerFloor} 层`,
        shortLabel: `第${game.towerFloor}层`,
        desc: `开启镇妖古塔第 ${game.towerFloor} 层试剑`,
        primary: true,
        disabled: false,
        confirm: false
      });
      return {
        roomToken: arena.roomToken,
        context: "tower_clear",
        visible: true,
        collapsed,
        collapseSide,
        title: `第 ${Math.max(1, (game.towerFloor || 2) - 1)} 层已破`,
        summary: arena.towerLawName ? `${arena.towerLawName} · 已破` : "",
        lootCount,
        actions
      };
    }

    // 6. Regular 5-Layer Dungeon Room Clear
    const dm = arena.dungeonMap;
    const curNode = dm && dm.nodes ? dm.nodes[dm.currentNodeId] : null;
    const roomSpec = curNode ? DUNGEON_ROOM_TYPES[curNode.type] : null;
    const selectableNext = typeof getSelectableNextNodeIds === "function" ? getSelectableNextNodeIds() : [];
    const boonAvail = hasUnclaimedRoomBoon();
    if (dm && curNode && (selectableNext.length > 0 || boonAvail)) {
      const actions = [];
      if (lootAction) actions.push(lootAction);
      if (boonAvail) {
        actions.push({
          id: "pick_boon",
          label: "择道韵",
          shortLabel: "道韵",
          desc: "选取或升阶本房秘境道韵（支持天机换韵）",
          accent: true,
          primary: false,
          disabled: false,
          confirm: false
        });
      }
      actions.push({
        id: "go_sanctum",
        label: "回洞府",
        shortLabel: "回府",
        desc: "返回听雨洞府（将重置当前五层星图与临时道韵）",
        primary: false,
        disabled: false,
        confirm: true
      });
      if (selectableNext.length > 0) {
        const luScouted = typeof isStageScoutedByLu === "function" && isStageScoutedByLu(game, dm.stageIdx);
        const stgNow = STAGES[dm.stageIdx] || STAGES[0];
        const isVanguard = dm.stageIdx === 4 && game.realm === "nascent";
        // Direct 1-click next-node buttons right on the bottom strip for effortless room chaining
        selectableNext.forEach((nid, idx) => {
          const nd = dm.nodes[nid];
          if (!nd) return;
          const rSp = DUNGEON_ROOM_TYPES[nd.type] || { name: "秘境" };
          const afSp = nd.affix && typeof DUNGEON_ROUTE_AFFIXES !== "undefined" ? DUNGEON_ROUTE_AFFIXES[nd.affix] : null;
          const masked = Boolean(nd.affix === "mist_veil" && !nd.revealed && !luScouted);
          const roomName = masked ? "迷雾奇域" : (nd.type === "boss" ? (isVanguard ? "道影先遣" : stgNow.bossName) : rSp.name);
          const afTag = afSp ? `[${nd.affix === "mist_veil" && luScouted ? "勘破" : afSp.short}]` : "";
          actions.push({
            id: "direct_node_" + nid,
            directNodeId: nid,
            label: `${roomName}${afTag}`,
            shortLabel: roomName,
            desc: `${masked ? "迷雾奇域：入内显形 · 双倍灵材" : rSp.reward}${afSp ? " · " + afSp.badge : ""}${boonAvail ? "（提醒：当前尚有未取道韵）" : ""}`,
            primary: idx === 0 && !boonAvail,
            disabled: false,
            confirm: false
          });
        });
        actions.push({
          id: "open_map",
          label: "星图",
          shortLabel: "星图",
          desc: boonAvail ? "展开五层秘境星图择路（离开将放弃本房未取道韵）" : "展开五层秘境星图，查看全部路线与词缀",
          keyHint: keyHintMap("9", "Y"),
          warn: boonAvail ? "未取道韵" : "",
          primary: false,
          disabled: false,
          confirm: false
        });
      }
      return {
        roomToken: arena.roomToken,
        context: "dungeon_room",
        visible: true,
        collapsed,
        collapseSide,
        title: roomSpec ? (roomSpec.peaceful ? `${roomSpec.name} · 静歇` : `${roomSpec.name}已清`) : "本房已清",
        summary: "",
        lootCount,
        actions
      };
    }

    return empty;
  }

  // Single transactional departure executor (guards roomToken, duplicate clicks, tribulation, realm gates, and key hold)
  function executeDepartureAction(actionId, opts = {}) {
    if (!game || !arena || !actionId) return false;
    if (arena.paused || cutscene.active || arena.defeatPending) return false;
    if (opts.roomToken && opts.roomToken !== arena.roomToken) return false;
    if (opts.fromKeyboard) {
      const held = Boolean(
        (cutscene.heldKeysUntilRelease && cutscene.heldKeysUntilRelease.size > 0) ||
        (modalInputGuard && modalInputGuard.heldKeysUntilRelease && modalInputGuard.heldKeysUntilRelease.size > 0)
      );
      if (held) return false;
    }
    const desc = describeDeparture();
    if (!desc.visible) return false;
    const actSpec = desc.actions.find(a => a.id === actionId);
    if (!actSpec || actSpec.disabled) return false;

    // Non-scene-transition actions do not consume commit lock
    if (actionId === "loot_triage") {
      openUnifiedLootTriageModal();
      return true;
    }
    if (actionId === "talk_shen") {
      openPrologueRescueDialogue();
      return true;
    }
    if (actionId === "pick_boon") {
      if (!guardNotInTribulation("秘境道韵")) return false;
      const dm = arena.dungeonMap;
      const curNode = dm && dm.nodes ? dm.nodes[dm.currentNodeId] : null;
      if (!curNode) return false;
      openRunBoonDraftModal(curNode.id, false);
      return true;
    }
    if (actionId === "tower_boon") {
      if (!guardNotInTribulation("古塔道韵")) return false;
      if (!arena.towerBoonReady) return false;
      openRunBoonDraftModal("tower_" + Math.max(1, (game.towerFloor || 2) - 1), false);
      return true;
    }
    if (actionId === "open_map") {
      if (!guardNotInTribulation("秘境星图")) return false;
      openDungeonMapModal();
      return true;
    }
    if (actionId === "open_recap") {
      if (lastVolumeRecapArgs) {
        openVolumeEndRecapModal(lastVolumeRecapArgs.stageIdx, lastVolumeRecapArgs.payload, lastVolumeRecapArgs.onDismiss, "summary");
        return true;
      }
      return false;
    }
    if (actionId === "ascend_gate") {
      if (!guardNotInTribulation("九霄仙门")) return false;
      triggerAscendGateAction();
      return true;
    }

    // Scene transition actions: enforce single-commit lock per roomToken
    if (arena.departureCommitLock && arena.departureCommitLock === arena.roomToken) return false;

    if (actionId.startsWith("direct_node_") && actSpec.directNodeId) {
      if (!guardNotInTribulation("切换秘境节点")) return false;
      arena.departureCommitLock = arena.roomToken;
      const entered = typeof enterDungeonNode === "function" ? enterDungeonNode(actSpec.directNodeId) : false;
      if (!entered) arena.departureCommitLock = null;
      return Boolean(entered);
    }

    if (actionId === "go_sanctum") {
      if (!guardNotInTribulation("返回听雨洞府")) return false;
      if (actSpec.confirm) {
        openReturnSanctumConfirmModal();
        return true;
      }
      arena.departureCommitLock = arena.roomToken;
      if (game.prologueStage === "await_depart") game.prologueStage = "departed";
      const ok = enterSanctumHub();
      if (ok === false) arena.departureCommitLock = null;
      return true;
    }

    if (actionId === "chase_wolf") {
      if (!guardNotInTribulation("前往青岚荒野")) return false;
      arena.departureCommitLock = arena.roomToken;
      game.prologueStage = "departed";
      const saved = saveGame({ userInitiated: true });
      if (!saved && storageWriteError) {
        arena.departureCommitLock = null;
        showToast("存档写入失败，已留在原地；请释放存储空间或检查权限后再试。");
        return false;
      }
      Sound.fanfare();
      initArenaStage(0, false);
      return true;
    }

    if (actionId === "tower_next") {
      if (!guardNotInTribulation("锁妖塔冲关")) return false;
      arena.departureCommitLock = arena.roomToken;
      arena.towerFloorCleared = false;
      Sound.fanfare();
      hideBattleClearStrip();
      spawnCurrentWave();
      return true;
    }

    if (actionId === "go_tower") {
      if (!guardNotInTribulation("太虚锁妖塔")) return false;
      arena.departureCommitLock = arena.roomToken;
      Sound.fanfare();
      initArenaStage(3, true);
      return true;
    }

    if (actionId === "next_stage") {
      if (!guardNotInTribulation("前往下一卷")) return false;
      const nextIdx = Number.isInteger(actSpec.nextIdx) ? actSpec.nextIdx : Math.min(STAGES.length - 1, (arena.stageIdx || 0) + 1);
      const nextStg = STAGES[nextIdx];
      if (!nextStg) return false;
      const reqRealm = nextStg.min || "mortal";
      if (rankOf(game.realm) < rankOf(reqRealm)) {
        const rNow = REALMS[game.realm];
        const xpReady = Boolean(rNow && rNow.xpCap > 0 && game.xp >= rNow.xpCap);
        showToast(`境界结界封锁：前往【${nextStg.name}】需先晋升【${REALMS[reqRealm].name}期】！${xpReady ? "修为已满，已为你展开渡劫仪轨。" : "请先在当前秘境历练或吐纳攒满修为。"}`);
        if (xpReady) openTribulationPrepModal();
        return false;
      }
      arena.departureCommitLock = arena.roomToken;
      Sound.fanfare();
      initArenaStage(nextIdx, false);
      return true;
    }

    return false;
  }

  function renderBattleClearStrip() {
    const el = document.getElementById("battle-clear-strip");
    if (!el) return;
    const desc = describeDeparture();
    if (!desc.visible) {
      if (!el.hidden) hideBattleClearStrip();
      return;
    }

    const isPad = typeof GamepadSystem !== "undefined" && GamepadSystem.inputMode === "pad";
    const actSig = desc.actions.map(a => `${a.id}:${a.label}:${a.disabled ? 1 : 0}:${a.warn || ""}:${a.keyHint || ""}`).join(",");
    const sig = `${desc.roomToken}|${desc.context}|${desc.collapsed ? 1 : 0}|${desc.collapseSide}|${desc.title}|${desc.lootCount}|${actSig}|${isPad ? 1 : 0}`;
    if (sig === lastClearStripSig && !el.hidden) return;
    lastClearStripSig = sig;

    const prevFocusAct = (document.activeElement && el.contains(document.activeElement))
      ? (document.activeElement.getAttribute("data-depart-act") || document.activeElement.getAttribute("data-action") || "")
      : "";

    el.hidden = false;
    el.dataset.roomToken = desc.roomToken || "";
    el.dataset.context = desc.context;
    el.classList.toggle("is-collapsed", desc.collapsed);
    el.classList.toggle("side-left", desc.collapsed && desc.collapseSide === "left");
    el.classList.toggle("side-right", desc.collapsed && desc.collapseSide !== "left");
    if (document && document.body) {
      document.body.classList.toggle("departure-strip-open", !desc.collapsed);
    }

    if (desc.collapsed) {
      el.innerHTML = `
        <button type="button" class="bcs-pill-expand" data-action="expand-departure-strip" aria-label="展开战后去向">
          <span class="bcs-diamond" aria-hidden="true">◆</span>
          <span>去向</span>
          ${desc.lootCount > 0 ? `<small class="bcs-pill-badge">${desc.lootCount}</small>` : ""}
          <span class="bcs-chev" aria-hidden="true">▲</span>
        </button>
      `;
    } else {
      const btnsHtml = desc.actions.map(a => {
        const cls = a.primary ? "bcs-btn primary" : a.accent ? "bcs-btn accent" : (a.id === "loot_triage" ? "bcs-btn loot" : "bcs-btn");
        const kbd = a.keyHint ? `<kbd>${escapeHtml(a.keyHint)}</kbd>` : "";
        const warn = a.warn ? `<small class="bcs-warn">· ${escapeHtml(a.warn)}</small>` : "";
        return `<button type="button" class="${cls}" data-depart-act="${escapeHtml(a.id)}" data-depart-token="${escapeHtml(desc.roomToken || "")}" data-tip="${escapeHtml(a.label)}|${escapeHtml(a.desc || "")}" title="${escapeHtml(a.desc || a.label)}" ${a.disabled ? "disabled" : ""}>
          <span class="bcs-lbl-full">${escapeHtml(a.label)}</span>
          <span class="bcs-lbl-short">${escapeHtml(a.shortLabel || a.label)}</span>${kbd}${warn}
        </button>`;
      }).join("");
      el.innerHTML = `
        <div class="bcs-rule" aria-hidden="true"></div>
        <div class="bcs-inner">
          <div class="bcs-left">
            <strong class="bcs-title">${escapeHtml(desc.title)}</strong>
            ${desc.summary ? `<span class="bcs-summary">${escapeHtml(desc.summary)}</span>` : ""}
          </div>
          <div class="bcs-actions" role="toolbar" aria-label="战后去向">
            ${btnsHtml}
            <button type="button" class="bcs-dismiss" data-action="collapse-departure-strip" title="收起为去向小签" aria-label="收起战后去向">▾</button>
          </div>
        </div>
        <div class="bcs-rule" aria-hidden="true"></div>
      `;
    }

    if (prevFocusAct) {
      const targetBtn = el.querySelector(`[data-depart-act="${prevFocusAct}"], [data-action="${prevFocusAct}"]`);
      if (targetBtn && typeof targetBtn.focus === "function") {
        try { targetBtn.focus({ preventScroll: true }); } catch (e) {}
      }
    }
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

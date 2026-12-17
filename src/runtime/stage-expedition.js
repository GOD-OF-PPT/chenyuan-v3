  // ==================== 6. SANCTUM HUB, CLEAN EXPEDITION ROOMS & 2-WAY BRANCHING PORTALS ====================
  function initScarfRibbon() {
    arena.player.scarfPts = [];
    for (let i = 0; i < 7; i++) {
      arena.player.scarfPts.push({ x: arena.player.x - i * 8, y: arena.player.y - 18 + i * 2 });
    }
  }

  function initAmbientEcosystem() {
    arena.ambientMotes = [];
    for (let i = 0; i < 28; i++) {
      arena.ambientMotes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.8 + Math.random() * 3.2,
        vx: (Math.random() - 0.5) * 0.0008,
        vy: -0.0005 - Math.random() * 0.0012,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // G12: Safe-zone-scoped meditation drop magnet configuration
  const DROP_MAGNET_CONFIG = {
    normalRadius: 240,
    normalSpeed: 10.8,
    safeMeditateRadius: 1800,
    safeMeditateSpeed: 22.0,
    combatMeditateRadius: 200,
    combatMeditateSpeed: 10.8,
    gearRadius: 115
  };

  function isMeditationSafeZone() {
    if (!arena) return false;
    if (arena.tribulation) return false;
    if (arena.cloudFlight && arena.cloudFlight.active) return false;
    if (arena.sectDefense && arena.sectDefense.active) return false;
    if (arena.waveTransitioning) return false;
    const hasLiveHostiles = Array.isArray(arena.enemies) &&
      arena.enemies.some(e => e && e.hp > 0 && !e.isDummy && !e.isTreasure);
    if (hasLiveHostiles) return false;
    return true;
  }

  function hasHostileHazards() {
    if (!arena) return false;
    if (Array.isArray(arena.projectiles) && arena.projectiles.some(pr => pr && !pr.friendly && (pr.life === undefined || pr.life > 0))) return true;
    if (Array.isArray(arena.shockRings) && arena.shockRings.some(sr => sr && !sr.hitPlayer && (sr.r || 0) < (sr.maxR || 0))) return true;
    if (Array.isArray(arena.groundSweeps) && arena.groundSweeps.some(gs => gs && !gs.hitPlayer && !gs.vaulted && (gs.r || 0) < (gs.maxR || 0) && num(gs.dmg, 0) > 0)) return true;
    if (Array.isArray(arena.bossBeams) && arena.bossBeams.some(bm => bm && num(bm.t, 0) < num(bm.dur, 0))) return true;
    if (arena.bladeClash || arena.titanDualClash || arena.titanClimbCine) return true;
    return false;
  }

  function isCombatCalm() {
    if (!game || !arena) return false;
    const ws = document.getElementById("welcome-screen");
    if (ws && ws.style.display !== "none") return false;
    if (arena.tribulation || arena.defeatPending || cutscene.active) return false;
    if (arena.stageClearPending || pendingVolumeRecapOnDismiss || deferredVolumeRecapModal || arena.waveTransitioning || isClearSettling()) return false;
    if (arena.cloudFlight && arena.cloudFlight.active) return false;
    if (arena.sectDefense && arena.sectDefense.active) return false;
    const hasAnyAliveEnemy = Array.isArray(arena.enemies) && arena.enemies.some(e => e && e.hp > 0);
    if (arena.bossRush && arena.bossRush.active && hasAnyAliveEnemy) return false;
    if (arena.celestialSpire && arena.celestialSpire.active && hasAnyAliveEnemy) return false;
    if (arena.customSeedRun && arena.customSeedRun.active && hasAnyAliveEnemy) return false;
    const hasLiveHostiles = Array.isArray(arena.enemies) &&
      arena.enemies.some(e => e && e.hp > 0 && !e.isDummy && !e.isTreasure);
    if (hasLiveHostiles || hasHostileHazards()) return false;
    return true;
  }

  function queueMaterialPickupFloat(matKey, matName, gainAmt, color) {
    if (!arena) return;
    if (!arena.pickupAgg || typeof arena.pickupAgg !== "object") arena.pickupAgg = {};
    if (!isCombatCalm()) {
      pushCombatInbox(`+${matName} ×${gainAmt}`, "mat", gainAmt);
    }
    const existing = arena.pickupAgg[matKey];
    if (existing) {
      existing.count += gainAmt;
      existing.timer = 1.5;
    } else {
      arena.pickupAgg[matKey] = { name: matName, count: gainAmt, color: color || "#ffe28a", timer: 1.5 };
    }
  }

  function stepPickupAggregator(dt, forceFlush = false) {
    if (!arena || !arena.pickupAgg) return;
    const keys = Object.keys(arena.pickupAgg);
    if (!keys.length) return;
    const px = arena.player ? arena.player.x : 720;
    const py = arena.player ? arena.player.y : 450;
    for (const k of keys) {
      const agg = arena.pickupAgg[k];
      if (!agg) { delete arena.pickupAgg[k]; continue; }
      agg.timer -= dt;
      if (forceFlush || agg.timer <= 0) {
        delete arena.pickupAgg[k];
        addFloat(`+${agg.name}${agg.count > 1 ? " ×" + agg.count : ""}`, px, py - 34, agg.color, 13, false, { banner: false, kind: "pickup" });
      }
    }
  }

  function hasPendingCalmWork() {
    if (!game) return false;
    if (combatInboxUnread > 0) return true;
    if (Array.isArray(game.pendingRewards) && game.pendingRewards.some(r => r && r.status !== "active")) return true;
    const hasQueuedCompare = Boolean(
      (pendingCompareGear && game.gearBag && game.gearBag.includes(pendingCompareGear)) ||
      (typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue) && pendingCompareQueue.some(it => game.gearBag && game.gearBag.includes(it)))
    );
    if (hasQueuedCompare) {
      const cmpEl = document.getElementById("gear-compare-card");
      if (cmpEl && cmpEl.style.display === "none") return true;
    }
    if (!sandboxMode && (activeUnlockCardId || pendingUnlockCardQueue.length > 0)) {
      const ulEl = document.getElementById("new-unlock-card");
      if (ulEl && ulEl.style.display === "none") return true;
    }
    return false;
  }

  function isCalmUiBlocked() {
    const ws = document.getElementById("welcome-screen");
    if (ws && ws.style.display !== "none") return true;
    const bd = document.getElementById("modal-backdrop");
    return Boolean(
      (bd && bd.classList.contains("open")) ||
      drawerOpen ||
      cutscene.active ||
      isClearSettling() ||
      photoMode.active ||
      saveConflictState ||
      storageReadError ||
      storageWriteError ||
      saveReadOnlyMode ||
      arena.defeatPending ||
      arena.stageClearPending ||
      pendingVolumeRecapOnDismiss ||
      deferredVolumeRecapModal
    );
  }

  function requestCalmReevaluation({ immediate = false } = {}) {
    syncPendingRewardsBadge();
    if (!game) {
      if (document && document.body) document.body.classList.remove("combat-hot");
      return false;
    }
    const calm = isCombatCalm();
    if (typeof syncSceneVisualClasses === "function") syncSceneVisualClasses();
    if (!calm) {
      arena.calmT = 0;
      arena.calmFlushed = false;
      renderGearCompareCard();
      renderActiveUnlockCard();
      return false;
    }
    if (immediate) {
      arena.calmT = Math.max(arena.calmT || 0, COMBAT_CALM_GRACE_SEC);
    }
    arena.calmFlushed = false;
    if (!isCalmUiBlocked() && (arena.calmT || 0) >= COMBAT_CALM_GRACE_SEC) {
      stepPickupAggregator(0, true);
      return flushCombatCalmQueue();
    }
    return false;
  }

  function stepCombatCalmScheduler(dt) {
    if (!game) {
      if (document && document.body) document.body.classList.remove("combat-hot");
      return;
    }
    stepPickupAggregator(dt, false);
    const calm = isCombatCalm();
    if (!calm) {
      arena.calmT = 0;
      arena.calmFlushed = false;
      const cmpEl = document.getElementById("gear-compare-card");
      if ((cmpEl && cmpEl.style.display !== "none") || compareSmeltConfirm) {
        clearCompareSmeltConfirm();
        renderGearCompareCard();
      }
      const ulEl = document.getElementById("new-unlock-card");
      if (ulEl && ulEl.style.display !== "none") {
        renderActiveUnlockCard();
      }
      return;
    }
    if (!isCalmUiBlocked()) {
      arena.calmT = Math.min(10, (arena.calmT || 0) + dt);
      if (arena.calmT >= COMBAT_CALM_GRACE_SEC && (!arena.calmFlushed || hasPendingCalmWork())) {
        stepPickupAggregator(0, true);
        flushCombatCalmQueue();
      }
    }
  }

  function getDropMagnetParams() {
    const meditating = Boolean(arena && arena.player && arena.player.meditating);
    const safeZone = isMeditationSafeZone();
    if (!meditating) {
      return { radius: DROP_MAGNET_CONFIG.normalRadius, speed: DROP_MAGNET_CONFIG.normalSpeed, safeZone, meditating: false };
    }
    return {
      radius: safeZone ? DROP_MAGNET_CONFIG.safeMeditateRadius : DROP_MAGNET_CONFIG.combatMeditateRadius,
      speed: safeZone ? DROP_MAGNET_CONFIG.safeMeditateSpeed : DROP_MAGNET_CONFIG.combatMeditateSpeed,
      safeZone,
      meditating: true
    };
  }

  function toggleMeditation(forceState = null) {
    if (!game) return false;
    const p = arena.player;
    const next = forceState !== null ? forceState : !p.meditating;
    if (next && !guardNotInTribulation("周天吐纳")) return false;
    if (p.meditating === next) return false;
    p.meditating = next;
    p.meditateAgeTick = 0;
    if (next) {
      p.meditateAgedDirty = false;
      pointer.moveTarget = null;
      if (typeof collapseDepartureStrip === "function") collapseDepartureStrip("meditate");
      Sound.qiOrb(2);
      addRipple(p.x, p.y + 28, 72, "#ffe28a");
      const safeMed = isMeditationSafeZone();
      addFloat(
        arena.sanctumMode && safeMed ? "洞府聚灵 · 吐纳加速" : safeMed ? "安全吐纳 · 全屏吸纳" : "战中吐纳 · 近身聚气",
        p.x, p.y - 54, "#ffe28a", 18, true
      );
    } else if (p.meditateAgedDirty) {
      p.meditateAgedDirty = false;
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
    }
    updateHud();
    return true;
  }

  function consumeZenEmpowerment() {
    const p = arena.player;
    if (p.meditating) {
      p.meditating = false;
      p.meditateAgeTick = 0;
      if (p.meditateAgedDirty) {
        p.meditateAgedDirty = false;
        if (!sandboxMode && !isPracticeModeActive()) saveGame();
      }
    }
    if ((p.zenStacks || 0) > 0) {
      const stacks = p.zenStacks;
      p.zenStacks = 0;
      Sound.clang(1.28, 0.12);
      addRipple(p.x, p.y + 24, 96, "#ffe28a");
      arena.slashes.push({ x: p.x, y: p.y, r: 135, ang: 0, t: 0, color: "#ffe28a", heavy: true });
      addFloat(`剑心出鞘 ×${stacks}！`, p.x, p.y - 62, "#ffe28a", 19, true);
      updateHud();
      return 1 + stacks * 0.40;
    }
    return 1.0;
  }

  function syncFlyingSwords() {
    if (!game) return;
    const targetCount = Math.max(0, Math.floor(num(getSwordCount(game), 2)));
    while (arena.swords.length < targetCount) {
      arena.swords.push({
        idx: arena.swords.length,
        x: arena.player.x, y: arena.player.y,
        vx: 0, vy: 0,
        state: "orbit",
        target: null, timer: Math.random() * 0.32,
        ringHitCd: 0,
        angle: (arena.swords.length * Math.PI * 2) / Math.max(1, targetCount),
        trail: []
      });
    }
    if (arena.swords.length > targetCount) arena.swords.length = targetCount;
  }

  function cycleSwordStance() {
    if (!game) return;
    arena.stanceIdx = (arena.stanceIdx + 1) % SWORD_STANCES.length;
    const st = SWORD_STANCES[arena.stanceIdx];
    Sound.clang(1.15, 0.11);
    arena.swords.forEach(sw => { sw.state = "orbit"; sw.timer = 0.08; });
    const p = arena.player;
    if (st.id === "giant") {
      arena.giantSword.x = p.x;
      arena.giantSword.y = p.y - 20;
      arena.giantSword.z = 65;
      arena.giantSword.state = "hover";
      arena.giantSword.timer = 0.35;
    }
    // V7.3 Stance-Shift Active Pulse (3.0s internal CD)
    const hasCombatFoes = (arena.enemies || []).some(e => e && e.hp > 0);
    if (hasCombatFoes && !(arena.stancePulseCd > 0)) {
      arena.stancePulseCd = 3.0;
      if (st.id === "ring") {
        let swept = 0;
        for (let i = arena.projectiles.length - 1; i >= 0; i--) {
          const pr = arena.projectiles[i];
          if (!pr.friendly && Math.hypot(pr.x - p.x, pr.y - p.y) < 128) {
            spawnSparks(pr.x, pr.y, 6, 0, 3.14, "#70ffe6");
            arena.projectiles.splice(i, 1);
            swept++;
          }
        }
        addRipple(p.x, p.y + 24, 128, "#70ffe6");
        addFloat(swept > 0 ? "剑环斩弹" : "护身剑环", p.x, p.y - 58, "#70ffe6", 17, true);
      } else if (st.id === "giant") {
        const tgtG = (typeof duelControl !== "undefined" && duelControl.subject && duelControl.subject.hp > 0)
          ? duelControl.subject
          : arena.enemies.find(e => e && e.hp > 0);
        if (tgtG) {
          arena.giantSword.x = tgtG.x;
          arena.giantSword.y = tgtG.y;
          arena.giantSword.targetX = tgtG.x;
          arena.giantSword.targetY = tgtG.y;
          arena.giantSword.z = 78;
          arena.giantSword.state = "slam";
          arena.giantSword.timer = 0.14;
          addFloat("巨阙天降", tgtG.x, tgtG.y - 68, "#ffe28a", 17, true);
        }
      } else if (st.id === "hunt") {
        const foes = arena.enemies.filter(e => e && e.hp > 0);
        if (foes.length) {
          arena.swords.forEach((sw, idx) => {
            const tgt = foes[idx % foes.length];
            Object.assign(sw, { state: "strike", target: tgt, isActiveSynergy: true, timer: 0.42, maxStrikeT: 0.42, curveSign: idx % 2 ? -1 : 1, zDepth: 1 });
          });
          addFloat("追魂齐出", p.x, p.y - 58, "#70ffe6", 17, true);
        }
      }
    } else {
      addFloat(`剑阵 · ${st.name}`, p.x, p.y - 58, st.color, 17, true);
    }
    addRipple(p.x, p.y + 28, 64, st.color);
    showToast(`${st.name} · ${st.badge}`);
    saveGame();
    updateHud();
  }

  function getFeaturedSanctumVisitor(g) {
    if (!g) return "shen";
    const order = ["shen", "pei", "lu", "yan"];
    // 1. Companion with an immediately playable unread story
    for (const id of order) {
      const hasStory = STORIES.some(s => s.npc === id && !g.choices[s.id] && rankOf(g.realm) >= rankOf(s.min) && (!s.requires || !!g.choices[s.requires]));
      if (hasStory) return id;
    }
    // 2. Companion with unclaimed realm tea/spar activity
    for (const id of order) {
      const ck = `${id}_${g.realm}`;
      const sparDone = Boolean(g.sanctumChatStage && g.sanctumChatStage["spar_" + ck]);
      if (!sparDone && (getCompanionBondTier(g, id) >= 1 || id === "shen")) return id;
    }
    // 3. Highest bond tier companion
    let best = "shen", bestScore = -1;
    for (const id of order) {
      const sc = getCompanionBondTier(g, id);
      if (sc > bestScore) { bestScore = sc; best = id; }
    }
    return best;
  }

  function performSanctumArrivalRefill(silent = false) {
    if (!game) return;
    const st = getCombatStats(game);
    game.hp = st.maxHp;
    game.mp = st.maxMp;
    refillImmortalGourd();
    if (hasDestinyFruit(game, "lotus_body")) {
      arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(st.maxHp * 0.35));
    }
    if (!silent && !swordRoom.active) {
      Sound.qiOrb(3);
    }
  }

  function buildSanctumRestProps(w, h) {
    const wb = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: w || 2400, h: h || 1400 };
    w = wb.w; h = wb.h;
    const lvMap = ensureSanctumLevels(game);
    const departureStage = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
    const departureName = (STAGES[departureStage] && STAGES[departureStage].name) || "青岚";
    const visitorId = getFeaturedSanctumVisitor(game);
    const visitorMeta = NPC_META[visitorId] || NPC_META.shen;
    const props = [];

    // V8.0 2400x1400 Living Courtyard Zoning — spacious garden with distinct interactive stations & zero-modal props!
    const eyePos       = clampToPlaza(w * 0.492, h * 0.515, w, h);
    const craftPos     = clampToPlaza(w * 0.220, h * 0.435, w, h);
    const cauldronPos  = clampToPlaza(w * 0.190, h * 0.535, w, h);
    const anvilPos     = clampToPlaza(w * 0.270, h * 0.560, w, h);
    const jadePos      = clampToPlaza(w * 0.185, h * 0.655, w, h);
    const gourdPos     = clampToPlaza(w * 0.268, h * 0.675, w, h);
    const councilPos   = clampToPlaza(w * 0.745, h * 0.365, w, h);
    const scripturePos = clampToPlaza(w * 0.695, h * 0.455, w, h);
    const sandtablePos = clampToPlaza(w * 0.798, h * 0.468, w, h);
    const verandaPos   = clampToPlaza(w * 0.295, h * 0.795, w, h);
    const rackPos      = clampToPlaza(w * 0.700, h * 0.625, w, h);
    const dojoPos      = clampToPlaza(w * 0.795, h * 0.655, w, h);
    const gatePos      = clampToPlaza(w * 0.500, h * 0.235, w, h);
    const bannerPos    = clampToPlaza(w * 0.422, h * 0.275, w, h);
    const petPerchPos  = clampToPlaza(w * 0.578, h * 0.475, w, h);

    // 1. Center: Spirit Eye Lotus Pond (walk in + B to meditate, click for Inner-Vision Meridian Scroll!)
    props.push({
      id: "sanctum_spirit_eye", kind: "sanctum_spirit_eye", art: "world_sanctum_spirit_eye",
      name: `聚气灵眼 · Lv.${lvMap.spirit_eye}`,
      badge: "内视任督冲脉 · 实景天劫渡境 · 步入池心按 B 入定",
      x: eyePos.x, y: eyePos.y, r: 54, sanctumKey: "spirit_eye"
    });

    // 2. West Craft Wing Pavilion + 4 Physical Tactile Workstations
    props.push({
      id: "sanctum_craft_wing", kind: "sanctum_craft_wing", art: "world_sanctum_craft_wing",
      name: `百工院 · 五殿营造`,
      badge: "洞府五殿升阶与灵脉导引 · 院前四案各司丹剑玉葫",
      x: craftPos.x, y: craftPos.y, r: 54, sanctumKey: "cauldron"
    });
    props.push({
      id: "sanctum_cauldron", kind: "sanctum_cauldron", art: "world_furnace_taixu_alchemy",
      name: `紫微丹鼎 · Lv.${lvMap.cauldron}`,
      badge: "实景三段投药控火 · 镇毒收丹（上品解封丹童代炼）",
      x: cauldronPos.x, y: cauldronPos.y, r: 44, sanctumKey: "cauldron", station: "alchemy"
    });
    props.push({
      id: "sanctum_anvil", kind: "sanctum_anvil", art: "world_anvil_tiangong_forge",
      name: `天工剑炉 · Lv.${lvMap.sword_forge}`,
      badge: "实景红铁落锤锻剑 · 寒泉淬火 · 在身仙装强化",
      x: anvilPos.x, y: anvilPos.y, r: 44, sanctumKey: "sword_forge", station: "forge"
    });
    props.push({
      id: "sanctum_jade_desk", kind: "sanctum_jade_desk", art: "item_rough_jade",
      name: "相玉切石案",
      badge: "灵灯透视玉脉 · 亲手挥剑划切原石解玉",
      x: jadePos.x, y: jadePos.y, r: 40, station: "jade_gourd", subTab: "jade"
    });
    props.push({
      id: "sanctum_gourd_mat", kind: "sanctum_gourd_mat", art: "item_dew",
      name: "九转仙葫席",
      badge: "实景药碗投材酿酒 · 混搭双泡材即时品鉴",
      x: gourdPos.x, y: gourdPos.y, r: 40, station: "jade_gourd", subTab: "gourd"
    });

    // 3. Northeast Council Hall + Scripture Stand & Kyushu Live Sandtable
    props.push({
      id: "sanctum_council_hall", kind: "sanctum_council_hall", art: "world_sanctum_council_hall",
      name: `云岚商旅 · 悬赏司`,
      badge: "行商珍品 · 正魔特供 · 宗门悬赏委托",
      x: councilPos.x, y: councilPos.y, r: 54, sanctumKey: "scripture_hall"
    });
    props.push({
      id: "sanctum_scripture_stand", kind: "sanctum_scripture_stand", art: "world_library",
      name: `藏经剑谱台 · Lv.${lvMap.scripture_hall}`,
      badge: "三枚玉简流派翻牌 · 案旁四式剑招实时演练",
      x: scripturePos.x, y: scripturePos.y, r: 44, sanctumKey: "scripture_hall", station: "sandtable_scripture", subTab: "scripture"
    });
    props.push({
      id: "sanctum_sandtable", kind: "sanctum_sandtable", art: "world_bounty_jade_board",
      name: `九州灵脉沙盘 · 护山Lv.${lvMap.guard_array}`,
      badge: "活态魔潮异动抉择 · 驻防故人 · 启护山三波大阵",
      x: sandtablePos.x, y: sandtablePos.y, r: 44, sanctumKey: "guard_array", station: "sandtable_scripture", subTab: "sandtable"
    });

    // 4. Southwest Bamboo Friends Veranda + Seated Bonded Companions (zero-modal tea & walk-over spar!)
    const bondedList = ["shen", "pei", "lu", "yan"].filter(cid => getCompanionBondTier(game, cid) >= 1);
    const verandaGuests = bondedList.length ? bondedList : [visitorId];
    props.push({
      id: "sanctum_friends_veranda", kind: "sanctum_friends_veranda", art: "world_sanctum_friends_veranda",
      name: `故人茶廊 · ${verandaGuests.length > 1 ? `${verandaGuests.length}位故人在座` : `${visitorMeta.name}在座`}`,
      badge: "清茶话旧 · 赠礼交心 · 邀赴东坪实景论剑",
      npcId: visitorId,
      x: verandaPos.x, y: verandaPos.y, r: 48
    });
    const guestOffsets = [
      { dx: 112, dy: 14 },
      { dx: -116, dy: 22 },
      { dx: 168, dy: -26 },
      { dx: -164, dy: -28 }
    ];
    verandaGuests.forEach((cid, idx) => {
      const cMeta = NPC_META[cid] || NPC_META.shen;
      const cTier = getCompanionBondTier(game, cid);
      const off = guestOffsets[idx] || { dx: 96 + idx * 42, dy: 10 };
      const gPos = clampToPlaza(verandaPos.x + off.dx, verandaPos.y + off.dy, w, h);
      props.push({
        id: idx === 0 ? "hub_featured_visitor" : ("hub_visitor_" + cid),
        kind: "companion_npc",
        npcId: cid,
        art: "actor_" + cid,
        name: `${cMeta.name} · ${COMPANION_KEEPSAKES[cid].tierTitles[cTier]}`,
        badge: cid === "shen" ? "奉茶赠礼 · 青囊配药"
          : cid === "pei" ? "奉茶赠礼 · 步赴东坪真身论剑"
          : cid === "lu" ? "奉茶赠礼 · 九州星图勘破"
          : "奉茶赠礼 · 0.75×古镜拆招",
        x: gPos.x, y: gPos.y, r: 36, progress: 0
      });
    });

    // 5. East Dojo Terrace + Zero-Modal Weapon Rack
    const wfNames = { sword: "青霜剑", spear: "龙胆长枪", chakram: "玄风灵轮" };
    const curWf = wfNames[(game && game.weaponForm) || "sword"] || "青霜剑";
    props.push({
      id: "sanctum_weapon_rack", kind: "sanctum_weapon_rack", art: "weapon_arsenal_trio",
      name: `百兵剑架 · 当前【${curWf}】`,
      badge: "点击就地易兵（剑 / 枪 / 轮 · 零弹窗试手）",
      x: rackPos.x, y: rackPos.y, r: 40
    });
    props.push({
      id: "sanctum_dojo_terrace", kind: "sanctum_dojo_terrace", art: "world_sanctum_dojo_rack",
      name: "东侧 · 试剑演武坪",
      badge: "就地唤出真怪演武 · 0.75×慢镜 · 试装双栏对比",
      x: dojoPos.x, y: dojoPos.y, r: 52
    });

    // 6. North Mountain Gate + Zero-Modal War Banner Stand + Zero-Modal Spirit Pet Perch
    const gateBannerNames = { bulwark: "镇岳护脉旗", breaker: "破军斩将旗", seeker: "百宝寻踪旗" };
    const activeBannerLabel = (game.sanctumGateBanner && gateBannerNames[game.sanctumGateBanner]) || "未悬旗";
    props.push({
      id: "sanctum_banner_stand", kind: "sanctum_banner_stand", art: "world_prop_vanguard_banner",
      name: `出征战旗 · ${activeBannerLabel}`,
      badge: "点击就地轮换山门实体战旗（护盾 / 破势 / 寻宝）",
      x: bannerPos.x, y: bannerPos.y, r: 40
    });
    const petSpec = (game.pet && game.pet.id && typeof SPIRIT_PETS !== "undefined" && SPIRIT_PETS[game.pet.id]) ? SPIRIT_PETS[game.pet.id] : null;
    props.push({
      id: "sanctum_pet_perch", kind: "sanctum_pet_perch", art: petSpec ? petSpec.art : "pet_fox",
      name: petSpec ? `灵兽栖木 · ${petSpec.name} Lv.${game.pet.level || 1}` : "灵兽栖木 · 唤灵契",
      badge: petSpec ? "点击就地投喂升阶（满级则轮换灵兽 · 零弹窗）" : "点击契约初阶灵兽伴行",
      x: petPerchPos.x, y: petPerchPos.y, r: 38
    });
    props.push({
      id: "sanctum_mountain_gate", kind: "sanctum_mountain_gate", art: "world_sanctum_mountain_gate",
      name: `出征山门 · ${departureName}`,
      badge: `点击直赴本卷秘境，或按 M 展九州舆图 · 当前${activeBannerLabel}`,
      nextIdx: departureStage, toTower: false,
      x: gatePos.x, y: gatePos.y, r: 58
    });
    return props;
  }

  function setupSanctumRestScene(opts = {}) {
    if (!game) return;
    arena.sanctumMode = true;
    arena.sanctumScene = "rest";
    const wb = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2400, h: 1400 };
    const w = wb.w, h = wb.h;
    arena.dojoEngageTimer = 0;
    arena.enemies = [];
    arena.projectiles = [];
    arena.drops = [];
    arena.zones = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.frostPools = [];
    arena.groundSweeps = [];
    arena.shockRings = [];
    arena.bossBeams = [];
    arena.props = buildSanctumRestProps(w, h);
    arena.nearbyProp = null;
    hideDojoControlBar();
    const dojoHud = document.getElementById("dojo-training-hud");
    if (dojoHud) dojoHud.classList.remove("active");
    const dojoBar = document.getElementById("sanctum-dojo-bar");
    if (dojoBar) dojoBar.hidden = true;
    const defBar = document.getElementById("defense-interwave-bar");
    if (defBar) defBar.hidden = true;
    if (opts.restorePos) {
      const pPos = clampToPlaza(opts.restorePos.x, opts.restorePos.y, w, h);
      arena.player.x = pPos.x;
      arena.player.y = pPos.y;
    } else {
      const startPos = clampToPlaza(w * 0.492, h * 0.615, w, h);
      arena.player.x = startPos.x;
      arena.player.y = startPos.y;
    }
    initScarfRibbon();
    syncFlyingSwords();
    if (typeof V7CombatFeel !== "undefined" && V7CombatFeel.snapCameraToPlayer) V7CombatFeel.snapCameraToPlayer();
    bumpRoomToken("sanctum_rest");
    renderPropInteractHud();
    if (typeof syncSceneVisualClasses === "function") syncSceneVisualClasses();
    updateHud();
  }

  // Enter Peaceful Immortal Sanctuary Hub (`[H] 听雨洞府` — defaults to quiet `rest` state!)
  function enterSanctumHub(opts = {}) {
    if (!game) return;
    if (typeof V8SanctumTables !== "undefined") { V8SanctumTables.close(); V8SanctumTables.closeCompanionStrip(); }
    if (typeof V9Systems !== "undefined") V9Systems.closeDestinyScroll();
    const wasAlreadyRest = Boolean(arena.sanctumMode && arena.sanctumScene === "rest" && !arena.sectDefense?.active);
    const wasPractice = isPracticeModeActive();
    if (arena.dojoFormalGearSnapshot && typeof restoreDojoTrialLoadout === "function") {
      restoreDojoTrialLoadout({ silent: true });
    }
    if (!wasPractice) {
      flushAndEndMeditation();
    } else if (arena.player) {
      arena.player.meditating = false;
      arena.player.meditateAgeTick = 0;
      arena.player.meditateAgedDirty = false;
    }
    celestialState.lastDawnShieldAt = 0;
    const skipSave = !!(opts && opts.skipSave) || wasPractice;
    const preserveSupply = Boolean(opts && opts.preserveSupply) || wasAlreadyRest;

    resetStageTransitionState();
    releasePauseToken(defeatPauseToken); defeatPauseToken = null;
    arena.stageEpoch += 1;
    arena.waveTransitioning = false;
    arena.sanctumMode = true;
    arena.sanctumScene = "rest";
    arena.dojoEngageTimer = 0;
    arena.towerMode = false;
    arena.bossRush = null;
    arena.dungeonMap = null;
    arena.cloudFlight = null;
    arena.sectDefense = null;
    arena.celestialSpire = null;
    restoreCustomSeedTempCurio();
    arena.customSeedRun = null;
    arena.bladeClash = null;
    if (wasPractice || practiceFormalSnapshot) {
      endPracticeModeIsolation();
    }
    purgeTransientCombatEntities({ clearPlayerBuffs: true, clearOverdriveCds: true });
    if (!skipSave && game.openingChoice && (game.tutorialStep || 0) === 2) {
      advanceOnboardingStep(2);
    }
    if (!skipSave && game.prologueStage === "await_depart") {
      game.prologueStage = "departed";
    }
    arena.calmT = COMBAT_CALM_GRACE_SEC;
    arena.calmFlushed = false;
    arena.runBoons = [];
    arena.runBoonTiers = {};
    arena.bonusGourdCap = 0;
    arena.fieldTigerElixir = false;
    arena.bloodSwordFury = false;
    arena.towerBoonReady = false;
    arena.towerLawName = "";
    arena.outpostWave2Pending = false;
    arena.roomCombatStartAt = 0;
    arena.roomTechTriggered = false;
    arena.weaponSwapStrikeCd = 0;
    arena.stancePulseCd = 0;
    arena.boonRerollsLeft = 1;
    arena.slashEchoCounter = 0;
    arena.player.boonOverloadTimer = 0;
    arena.defeatRevivesUsed = 0;
    arena.defeatPending = null;
    resetEncounterTelemetry();
    arena.nearbyProp = null;
    renderPropInteractHud();
    renderRunBoonStrip();
    renderGearCompareCard();
    arena.enemies = [];
    arena.projectiles = [];
    arena.drops = [];
    arena.props = [];
    arena.zones = [];
    arena.slashes = [];
    arena.lightnings = [];
    arena.decals = [];
    arena.sparks = [];
    arena.ripples = [];
    arena.qiStreams = [];
    arena.deathAnims = [];
    arena.tribulation = null;
    pointer.moveTarget = null;
    arena.qimenArray = null;
    arena.qimenCd = 0;
    arena.domain = null;
    arena.activeAllies = [];
    arena.skyBolts = [];
    arena.shockRings = [];
    arena.bossBeams = [];
    arena.bladeArcs = [];
    arena.lotusVortexes = [];
    arena.thunderOrbs = [];
    arena.jadeDecoys = [];
    arena.frostPools = [];
    arena.witchTime = 0;
    arena.hitStop = 0;
    arena.bossDomain = null;
    arena.camFocusT = 0;
    if (game) game.location = "cave";
    playtestTelemetry.sanctumEnterCount += 1;
    transitionStageScene("arena_sanctum_hub", "hub");
    initAmbientEcosystem();
    if (!game.marketStock || !game.marketStock.length) refreshMarketStock();

    if (!preserveSupply) {
      performSanctumArrivalRefill(Boolean(opts && opts.silentArrival));
    }
    arena.groundSweeps = [];
    arena.meteorBursts = [];
    arena.blinkStreaks = [];
    arena.player.z = 0; arena.player.vz = 0; arena.player.plunging = false;
    arena.player.animState = "idle"; arena.player.animT = 0; arena.player.hitFlash = 0;

    setupSanctumRestScene({ restorePos: opts && opts.restorePos });

    const recapCard = document.getElementById("stage-recap-card");
    if (recapCard) recapCard.classList.remove("open");
    if (!skipSave) saveGame();
    focusBattlefield();
    updateHud();
    requestCalmReevaluation({ immediate: true });
  }

  function initArenaStage(stageIdx, towerMode = false, opts = {}) {
    if (typeof V8SanctumTables !== "undefined") { V8SanctumTables.close(); V8SanctumTables.closeCompanionStrip(); }
    if (typeof V9Systems !== "undefined") V9Systems.closeDestinyScroll();
    arena.burnedLifespanThisRun = false;
    const wasPractice = isPracticeModeActive();
    const wasSanctum = !!arena.sanctumMode;
    if (!wasPractice) {
      flushAndEndMeditation();
    } else if (arena.player) {
      arena.player.meditating = false;
      arena.player.meditateAgeTick = 0;
      arena.player.meditateAgedDirty = false;
    }
    celestialState.lastDawnShieldAt = 0;
    const canvas = document.getElementById("fx-canvas");
    const w = canvas.width || window.innerWidth;
    const h = canvas.height || window.innerHeight;

    resetStageTransitionState();
    releasePauseToken(defeatPauseToken); defeatPauseToken = null;
    arena.stageEpoch += 1;
    arena.waveTransitioning = false;
    arena.sanctumMode = false;
    arena.sanctumScene = null;
    if (wasSanctum) resetSanctumDojoCombatGauges();
    else purgeTransientCombatEntities({ clearPlayerBuffs: true });
    arena.bossRush = null;
    arena.sectDefense = null;
    arena.cloudFlight = null;
    arena.celestialSpire = null;
    restoreCustomSeedTempCurio();
    arena.customSeedRun = null;
    arena.bladeClash = null;
    if (wasPractice || practiceFormalSnapshot) {
      endPracticeModeIsolation();
    }
    arena.calmT = 0;
    arena.calmFlushed = false;
    arena.defeatRevivesUsed = 0;
    arena.defeatPending = null;
    resetEncounterTelemetry();
    arena.nearbyProp = null;
    arena.stageIdx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(num(stageIdx, 0))));
    arena.stageTechDone = false;
    arena.maxStageCombo = 0;
    arena.waveIdx = 0;
    arena.roomBranch = "outpost";
    arena.towerMode = towerMode;
    arena.runBoons = [];
    arena.runBoonTiers = {};
    arena.bonusGourdCap = 0;
    arena.fieldTigerElixir = false;
    arena.bloodSwordFury = false;
    arena.towerBoonReady = false;
    arena.towerLawName = "";
    arena.outpostWave2Pending = false;
    arena.roomCombatStartAt = 0;
    arena.roomTechTriggered = false;
    arena.weaponSwapStrikeCd = 0;
    arena.stancePulseCd = 0;
    arena.boonRerollsLeft = 1 + (game ? getSanctumBonuses(game).bonusBoonRerolls : 0);
    arena.slashEchoCounter = 0;
    arena.player.boonOverloadTimer = 0;
    arena.dungeonMap = towerMode ? null : generateDungeonMap(arena.stageIdx);
    renderPropInteractHud();
    renderRunBoonStrip();
    renderGearCompareCard();
    arena.midEventSpawned = false;
    arena.stageElement = null;
    arena.qimenArray = null;
    arena.qimenCd = 0;
    arena.domain = null;
    arena.hitStop = 0;
    arena.player.meditating = false;
    arena.player.meditateAgeTick = 0;
    arena.player.meditateAgedDirty = false;
    arena.player.petBuffTimer = 0;
    arena.enemies = [];
    arena.projectiles = [];
    arena.drops = [];
    arena.props = [];
    arena.zones = [];
    arena.slashes = [];
    arena.lightnings = [];
    arena.decals = [];
    arena.sparks = [];
    arena.ripples = [];
    arena.qiStreams = [];
    arena.deathAnims = [];
    arena.activeAllies = [];
    arena.skyBolts = [];
    arena.shockRings = [];
    arena.bossBeams = [];
    arena.bladeArcs = [];
    arena.lotusVortexes = [];
    arena.thunderOrbs = [];
    arena.jadeDecoys = [];
    arena.frostPools = [];
    arena.witchTime = 0;
    arena.bossDomain = null;
    arena.reversedDomainTimer = 0;
    arena.waterPools = [];
    arena.fireZones = [];
    arena.softLockTarget = null;
    arena.groundSweeps = [];
    arena.meteorBursts = [];
    arena.blinkStreaks = [];
    arena.player.z = 0; arena.player.vz = 0; arena.player.plunging = false;
    arena.player.animState = "idle"; arena.player.animT = 0; arena.player.hitFlash = 0;
    if (game) {
      refillImmortalGourd();
      // Apply active Sanctum companion preparation blessings cleanly at sortie start
      const stInit = getCombatStats(game);
      if (game.shenSachetBuff && game.shenSachetBuff.primary) {
        const sb = game.shenSachetBuff;
        if (sb.primary === "chamomile") arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(stInit.maxHp * 0.22));
        else if (sb.primary === "lingzhi") arena.player.gourdCritTimer = Math.max(arena.player.gourdCritTimer || 0, 16.0);
        else if (sb.primary === "snow_lotus") { game.mp = stInit.maxMp; arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 40); }
        if (sb.helper === "pine") arena.player.shieldHp = (arena.player.shieldHp || 0) + 80;
        else if (sb.helper === "amber") arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 25);
        game.shenSachetBuff = null;
      }
      if (game.sanctumGateBanner) {
        if (game.sanctumGateBanner === "bulwark") {
          arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(stInit.maxHp * 0.16));
        } else if (game.sanctumGateBanner === "breaker") {
          arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 45);
        } else if (game.sanctumGateBanner === "seeker") {
          game.stones = (game.stones || 0) + 20;
        }
      }
      if (game.peiSparInsight) {
        arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 35);
      }
      if (game.shenSortieBuff && game.shenSortieBuff.kind) {
        if (game.shenSortieBuff.kind === "shen_ward") {
          arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(stInit.maxHp * 0.20));
        } else if (game.shenSortieBuff.kind === "shen_fury") {
          arena.player.gourdCritTimer = Math.max(arena.player.gourdCritTimer || 0, 14.0);
        } else if (game.shenSortieBuff.kind === "shen_calm") {
          game.mp = stInit.maxMp;
          arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 35);
        }
        game.shenSortieBuff = null;
      }
      if (game.luDoctrine && game.luDoctrine.id) {
        arena.activeLuDoctrine = game.luDoctrine.id;
        if (game.luDoctrine.id === "steady_flank") {
          arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(stInit.maxHp * 0.14));
        } else if (game.luDoctrine.id === "spearhead_elite") {
          arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 45);
        } else if (game.luDoctrine.id === "omen_harvest") {
          game.stones = (game.stones || 0) + 18;
        }
        game.luDoctrine = null;
      }
    }
    arena.camFocusT = 0;
    arena.tribulation = null;
    hideDojoControlBar();
    syncDojoTrainingHudVisibility();
    const recapCard = document.getElementById("stage-recap-card");
    if (recapCard) recapCard.classList.remove("open");
    pointer.moveTarget = null;
    if (game && (!game.marketStock || !game.marketStock.length)) refreshMarketStock();

    const stg = towerMode ? STAGES[3] : STAGES[arena.stageIdx];
    game.location = stg.loc;
    if (arena.stageIdx === 0 && !towerMode && playtestTelemetry.sanctumEnterCount > 0 && playtestTelemetry.returnToWildernessSec === null) {
      playtestTelemetry.returnToWildernessSec = Number(((Date.now() - playtestTelemetry.sessionStartedAt) / 1000).toFixed(2));
    }
    transitionStageScene(stg.arenaArt, towerMode ? "tower" : ("stg_" + arena.stageIdx));
    initAmbientEcosystem();

    const wbStage = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w, h };
    const sw = wbStage.w, sh = wbStage.h;
    const startPos = clampToPlaza(sw * 0.34, sh * 0.54, sw, sh);
    arena.player.x = startPos.x;
    arena.player.y = startPos.y;
    arena.giantSword.x = startPos.x;
    arena.giantSword.y = startPos.y - 24;
    initScarfRibbon();
    syncFlyingSwords();
    if (typeof V7CombatFeel !== "undefined" && V7CombatFeel.snapCameraToPlayer) V7CombatFeel.snapCameraToPlayer();

    if (arena.stageIdx === 0 && !towerMode && opts && opts.restorePrologue && game.prologueStage === "await_thanks" && !game.openingChoice) {
      // Restored mid-prologue save: 3 wolves already defeated, Shen waiting cleanly for dialogue
      bumpRoomToken("prologue_thanks_restore");
      const shenPos = clampToPlaza(sw * 0.68, sh * 0.52, sw, sh);
      arena.props.push({
        id: "shen_rescue", kind: "shen_rescue_talk", art: "actor_shen", name: "沈清禾",
        badge: "与沈清禾说话", x: shenPos.x, y: shenPos.y, r: 46, rescued: true, bubble: ""
      });
      if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
      focusBattlefield();
    } else if (arena.stageIdx === 0 && !towerMode && opts && opts.restorePrologue && game.prologueStage === "await_depart" && game.openingChoice) {
      // Restored post-thanks temple courtyard: zero wolves, zero portals, clean bottom departure bar
      bumpRoomToken("prologue_depart_restore");
      if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
      focusBattlefield();
    } else if (arena.stageIdx === 0 && !towerMode && !game.openingChoice) {
      // Prologue Rescue Scene: Clean rainy temple courtyard with Shen Qinghe & 3 wolves (zero permanent bubble!)
      game.prologueStage = "rescue";
      bumpRoomToken("prologue_rescue");
      const shenPos = clampToPlaza(sw * 0.68, sh * 0.52, sw, sh);
      arena.props.push({
        id: "shen_rescue", kind: "npc_ward", art: "actor_shen", name: "沈清禾",
        x: shenPos.x, y: shenPos.y, r: 46, rescued: false, bubble: ""
      });
      spawnEnemyPack(["wolf", "wolf", "wolf"], sw * 0.52, sh * 0.55, 110, 1.0);
      arena.enemies.forEach((wolf, i) => {
        wolf.rescueWolf = true;
        wolf.timer = 1.25 + i * 1.05;
        wolf.windupDur = 0.98;
        wolf.heavy = Math.round(wolf.heavy * 0.68);
      });
      focusBattlefield();
    } else {
      // V6.0 F3: Choice-free chapter entry lore does NOT block spawning! Record passedCutscenes separately so unread lore remains replayable in Star-Map / Chronicle.
      if (game && game.openingChoice && game.prologueStage !== "departed") {
        game.prologueStage = "departed";
      }
      bumpRoomToken("stage_init");
      const enterKey = !towerMode ? ({ 1: "enter_sect", 2: "enter_secret", 3: "enter_sword_mound", 4: game.realm === "nascent" ? "enter_vanguard" : "enter_terrace" }[arena.stageIdx] || null) : null;
      if (enterKey && game) {
        if (!game.passedCutscenes || typeof game.passedCutscenes !== "object") game.passedCutscenes = {};
        game.passedCutscenes[enterKey] = true;
      }
      spawnCurrentWave(opts);
      focusBattlefield();
    }
    updateHud();
    requestCalmReevaluation();
  }

  const KEEPER_PATTERNS = {
    wolf:       ["gold", "red", "gold"],
    warden:     ["gold", "low", "red"],
    serpent:    ["red", "gold", "low", "grab"],
    puppet:     ["gold", "red", "grab", "low"],
    trial_gate: ["red", "grab", "gold", "low"]
  };

  function getBossMechLabel(id) {
    if (id === "wolf") return "金芒将尽迎击，红爪临身侧闪。收招后再爆剑。";
    if (id === "warden") return "重击碎金盾，青色地波临身时按 Z 跃起。";
    if (id === "trial_gate") return "让开落雷，见擒字重击拼刀。";
    if (id === "sentinel") return "重击、爆剑或一闪破开金盾。";
    if (id === "puppet") return "【镜照剑反】展开铜镜架势时，用空格一闪或爆剑击碎反噬！";
    if (id === "shadow" || id === "trial_heart") return "【噬影瞬步】瞬移绕后突袭，开启Y键剑轮阵或一闪弹反！";
    return "距霜池远些，按 Y 切剑轮阵斩碎霜弹。";
  }

  function isStageScoutedByLu(g, stageIdx) {
    if (!g || !g.luScoutedStages || typeof g.luScoutedStages !== "object") return false;
    return Boolean(g.luScoutedStages[String(stageIdx)]);
  }

  // ==================== M2/V7.3: DYNAMIC 5-LAYER 9–10 NODE STAR-MAP & RUN-SCOPED BOONS ====================
  function generateDungeonMap(stageIdx) {
    const climKeys = Object.keys(DUNGEON_CLIMATES);
    const affixKeys = typeof DUNGEON_ROUTE_AFFIXES !== "undefined" ? Object.keys(DUNGEON_ROUTE_AFFIXES) : [];
    const pickClim = (offset) => climKeys[(stageIdx + offset + Math.floor(Math.random() * climKeys.length)) % climKeys.length];
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    };

    const shapes = [[2, 3, 2], [2, 2, 3], [3, 2, 2], [3, 2, 3]];
    const midCounts = shapes[Math.floor(Math.random() * shapes.length)];
    const layerCounts = [1, midCounts[0], midCounts[1], midCounts[2], 1];

    const poolByLayer = {
      1: shuffle(["elite_loot", "merchant_event", "elemental_vault", "vanguard_clash"]),
      2: shuffle(["elemental_vault", "spirit_spring", "elite_loot", "vanguard_clash", "merchant_event"]),
      3: shuffle(["vanguard_clash", "mystery_shrine", "elite_loot", "spirit_spring"])
    };

    const chosenTypes = {
      0: ["outpost"],
      1: poolByLayer[1].slice(0, layerCounts[1]),
      2: poolByLayer[2].slice(0, layerCounts[2]),
      3: poolByLayer[3].slice(0, layerCounts[3]),
      4: ["boss"]
    };

    const allMidTypes = () => [...chosenTypes[1], ...chosenTypes[2], ...chosenTypes[3]];
    if (!allMidTypes().some(t => t === "merchant_event" || t === "spirit_spring")) {
      const target = chosenTypes[2].includes("spirit_spring") ? "merchant_event" : "spirit_spring";
      if (!chosenTypes[2].includes(target)) chosenTypes[2][chosenTypes[2].length - 1] = target;
    }
    if (!allMidTypes().some(t => t === "elite_loot" || t === "elemental_vault")) {
      if (!chosenTypes[1].includes("elite_loot")) chosenTypes[1][0] = "elite_loot";
    }
    if (!allMidTypes().some(t => t === "vanguard_clash" || t === "mystery_shrine")) {
      if (!chosenTypes[3].includes("vanguard_clash")) chosenTypes[3][0] = "vanguard_clash";
    }

    const layers = [];
    const nodes = {};
    for (let l = 0; l < 5; l++) {
      const colIds = [];
      const usedClims = new Set();
      for (let r = 0; r < layerCounts[l]; r++) {
        const id = `n${l}_${r}`;
        colIds.push(id);
        const rType = chosenTypes[l][r];
        let clim = l === 4 ? (stageIdx >= 3 ? "blood_haze" : "thunder_loom") : (rType === "spirit_spring" ? "spirit_mist" : pickClim(l + r));
        if (usedClims.has(clim)) {
          clim = climKeys.find(ck => !usedClims.has(ck)) || clim;
        }
        usedClims.add(clim);
        const isPeaceful = Boolean(DUNGEON_ROOM_TYPES[rType] && DUNGEON_ROOM_TYPES[rType].peaceful);
        let affix = null;
        if (l >= 1 && l <= 3 && affixKeys.length && Math.random() < 0.56) {
          const allowed = isPeaceful ? affixKeys.filter(k => k !== "demon_surge") : affixKeys;
          affix = allowed[Math.floor(Math.random() * allowed.length)] || null;
        }
        nodes[id] = {
          id, layer: l, row: r, type: rType, climate: clim,
          affix,
          revealed: affix !== "mist_veil",
          next: []
        };
      }
      layers.push(colIds);
    }

    // Guarantee at least 2 mid-layer nodes have a route affix so every expedition offers risk/reward choices
    const midNodes = [...layers[1], ...layers[2], ...layers[3]].map(id => nodes[id]);
    let affixCount = midNodes.filter(nd => Boolean(nd.affix)).length;
    if (affixCount < 2 && affixKeys.length) {
      for (const nd of shuffle(midNodes)) {
        if (affixCount >= 2) break;
        if (nd.affix) continue;
        const isPeaceful = Boolean(DUNGEON_ROOM_TYPES[nd.type] && DUNGEON_ROOM_TYPES[nd.type].peaceful);
        const allowed = isPeaceful ? affixKeys.filter(k => k !== "demon_surge") : affixKeys;
        nd.affix = allowed[Math.floor(Math.random() * allowed.length)] || "spirit_vein";
        nd.revealed = nd.affix !== "mist_veil";
        affixCount++;
      }
    }

    // Planar non-crossing DAG edge wiring (every node in L1..L4 has inDeg >= 1 and L0..L3 has outDeg >= 1)
    for (let l = 0; l < 4; l++) {
      const curCol = layers[l];
      const nxtCol = layers[l + 1];
      const m = curCol.length, n = nxtCol.length;
      if (m === 1) {
        nodes[curCol[0]].next = nxtCol.slice();
      } else if (n === 1) {
        curCol.forEach(cid => { nodes[cid].next = [nxtCol[0]]; });
      } else if (m === 2 && n === 3) {
        nodes[curCol[0]].next = [nxtCol[0], nxtCol[1]];
        nodes[curCol[1]].next = [nxtCol[1], nxtCol[2]];
      } else if (m === 3 && n === 2) {
        nodes[curCol[0]].next = [nxtCol[0]];
        nodes[curCol[1]].next = [nxtCol[0], nxtCol[1]];
        nodes[curCol[2]].next = [nxtCol[1]];
      } else if (m === 2 && n === 2) {
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) {
          nodes[curCol[0]].next = [nxtCol[0], nxtCol[1]];
          nodes[curCol[1]].next = [nxtCol[1]];
        } else if (roll === 1) {
          nodes[curCol[0]].next = [nxtCol[0]];
          nodes[curCol[1]].next = [nxtCol[0], nxtCol[1]];
        } else {
          nodes[curCol[0]].next = [nxtCol[0], nxtCol[1]];
          nodes[curCol[1]].next = [nxtCol[0], nxtCol[1]];
        }
      } else {
        // 3 -> 3 planar
        nodes[curCol[0]].next = [nxtCol[0], nxtCol[1]];
        nodes[curCol[1]].next = [nxtCol[1]];
        nodes[curCol[2]].next = [nxtCol[1], nxtCol[2]];
      }
    }

    return {
      stageIdx,
      layers,
      nodes,
      currentNodeId: "n0_0",
      clearedIds: [],
      boonClaimedNodeIds: [],
      activeClimate: nodes.n0_0.climate
    };
  }

  function getCurrentDungeonNode() {
    if (!arena.dungeonMap) return null;
    return arena.dungeonMap.nodes[arena.dungeonMap.currentNodeId] || null;
  }

  function getSelectableNextNodeIds() {
    const dm = arena.dungeonMap;
    if (!dm) return [];
    const cur = dm.nodes[dm.currentNodeId];
    if (!cur || !cur.next || !cur.next.length) return [];
    const roomSpec = DUNGEON_ROOM_TYPES[cur.type];
    const hostiles = arena.enemies.filter(e => !e.isTreasure && e.hp > 0).length;
    const isCleared = dm.clearedIds.includes(cur.id) || (roomSpec && roomSpec.peaceful);
    if (!isCleared || hostiles > 0) return [];
    return cur.next.slice();
  }

  function renderRunBoonStrip() {
    const el = document.getElementById("run-boon-strip");
    if (!el) return;
    if (!game || arena.sanctumMode || !arena.runBoons || !arena.runBoons.length) {
      el.innerHTML = "";
      return;
    }
    const boonChips = arena.runBoons.map(bid => {
      const b = RUN_BOONS.find(x => x.id === bid);
      if (!b) return "";
      const tier = typeof getRunBoonTier === "function" ? getRunBoonTier(bid) : 1;
      const tipDesc = tier >= 2 && b.lv2Desc ? `${b.desc} ${b.lv2Desc}` : b.desc;
      return `<span class="run-boon-chip ${tier >= 2 ? "tier2" : ""}" data-tip="${escTip("秘境道韵 · " + b.name + (tier >= 2 ? " II" : ""), tipDesc)}">✦ ${b.name}${tier >= 2 ? " II" : ""}</span>`;
    });
    const syns = typeof getActiveRunBoonSynergies === "function" ? getActiveRunBoonSynergies() : [];
    const synChips = syns.map(s => `<span class="run-boon-chip synergy" data-tip="${escTip("双道韵羁绊 · " + s.name, s.desc)}">◈ ${s.name}</span>`);
    el.innerHTML = [...boonChips, ...synChips].join("");
  }

  function openRunBoonDraftModal(sourceNodeId = null, isReroll = false) {
    if (!game) return;
    if (!guardNotInTribulation("秘境道韵")) return;
    const unowned = RUN_BOONS.filter(b => !arena.runBoons.includes(b.id));
    const upgradable = RUN_BOONS.filter(b => arena.runBoons.includes(b.id) && (typeof getRunBoonTier !== "function" || getRunBoonTier(b.id) < 2));
    if (!unowned.length && !upgradable.length) {
      showToast("本趟秘境十二道韵皆已臻至二阶极意！");
      return;
    }
    if (isReroll) {
      if ((arena.boonRerollsLeft || 0) <= 0) return;
      arena.boonRerollsLeft -= 1;
    }
    arena.pendingBoonNodeId = sourceNodeId || (arena.dungeonMap ? arena.dungeonMap.currentNodeId : null);

    const choices = [];
    const shufUp = upgradable.slice().sort(() => Math.random() - 0.5);
    const shufNew = unowned.slice().sort(() => Math.random() - 0.5);
    // Offer up to 1 Lv.1 -> Lv.2 evolution card when player already owns at least 1 Lv.1 boon (or more if all 12 owned)
    if (shufUp.length > 0 && (sourceNodeId === "spring_temper" || shufNew.length < 3 || Math.random() < 0.72)) {
      choices.push({ ...shufUp[0], _isUpgrade: true });
    }
    for (const b of shufNew) {
      if (choices.length >= 3) break;
      choices.push({ ...b, _isUpgrade: false });
    }
    for (const b of shufUp) {
      if (choices.length >= 3) break;
      if (!choices.some(c => c.id === b.id)) choices.push({ ...b, _isUpgrade: true });
    }
    activeRunBoonChoices = choices;
    const isTowerDraft = typeof sourceNodeId === "string" && sourceNodeId.startsWith("tower_");
    const isSpringDraft = sourceNodeId === "spring_temper";
    const headerTitle = isTowerDraft ? "古塔悟道 · 择一秘境道韵或升阶极意"
      : isSpringDraft ? "灵泉淬韵 · 升阶极意或领悟新韵"
      : "秘境悟道 · 择一局内机制变体";
    const synList = typeof RUN_BOON_SYNERGIES !== "undefined" ? RUN_BOON_SYNERGIES : [];
    const totalPool = unowned.length + upgradable.length;

    openModal(`
      <div class="drawer-mural-banner" style="height:92px;">
        <img src="${ART.banner_relic}" alt="秘境道韵三选一" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">${isTowerDraft ? "锁妖古塔道韵" : isSpringDraft ? "太初灵泉淬韵" : "秘境临时道韵"}</span>
            <h2 style="font-family:var(--font-serif);font-size:21px;color:var(--gold-bright);margin-top:4px;">${headerTitle}</h2>
          </div>
          <span class="tag-chip mythic">本趟已悟 ${arena.runBoons.length} 道</span>
        </div>
      </div>
      <div style="font-size:12px;color:var(--text-sub);padding:2px 2px;">
        秘境道韵可升阶至【极意 II】，成对组合更可激活六大【双道韵羁绊】，塑造截然不同的局内剑派！
      </div>
      <div class="law-draft-grid">
        ${activeRunBoonChoices.map(b => {
          const isUp = Boolean(b._isUpgrade);
          const matchingSyn = !isUp ? synList.find(s => s.pair.includes(b.id) && s.pair.some(other => other !== b.id && arena.runBoons.includes(other))) : null;
          return `
          <button type="button" class="law-card-btn ${isUp ? "tier2-upgrade" : ""}" data-pick-run-boon="${b.id}" style="${isUp ? "border-color:#ffd865;box-shadow:inset 0 0 18px rgba(255,216,101,0.16);" : ""}">
            <img src="${ART[b.art]}" alt="${b.name}" />
            <div style="font-family:var(--font-serif);font-size:18px;font-weight:700;color:${isUp ? "#ffe28a" : "#fff3c4"};">${b.name}${isUp ? " · II" : ""}</div>
            <span class="tag-chip ${isUp ? "mythic" : "done"}" style="font-size:11px;padding:2px 9px;">${isUp ? "★ 极意升阶 Lv.1 → Lv.2" : "★ " + b.badge}</span>
            ${matchingSyn ? `<span class="tag-chip" style="font-size:10.5px;padding:1px 8px;color:#70ffe6;border-color:#70ffe6;background:rgba(16,66,68,0.75);">◈ 激活羁绊 · ${matchingSyn.name}</span>` : ""}
            <span style="font-size:11.5px;color:var(--text-sub);line-height:1.45;">${isUp && b.lv2Desc ? b.lv2Desc : b.desc}</span>
          </button>`;
        }).join("")}
      </div>
      <div class="draft-reroll-bar">
        <span>局内流派构筑：成对道韵自动激活双韵羁绊</span>
        ${(arena.boonRerollsLeft || 0) > 0 && totalPool > 3
          ? `<button type="button" class="btn-jade" data-action="reroll-run-boon">天机换韵（免费剩余 ${arena.boonRerollsLeft} 次）</button>`
          : `<button type="button" class="btn-ghost" data-modal-close="1">暂缓稍后择取</button>`}
      </div>
    `, true, { kind: "run_boon" });
  }

  function applyPickedRunBoon(boonId) {
    const spec = RUN_BOONS.find(b => b.id === boonId);
    if (!spec || !game) return;
    const prevSyns = new Set((typeof getActiveRunBoonSynergies === "function" ? getActiveRunBoonSynergies() : []).map(s => s.id));
    let upgraded = false;
    if (arena.runBoons.includes(spec.id)) {
      upgraded = typeof upgradeRunBoonTier === "function" ? upgradeRunBoonTier(spec.id) : true;
    } else {
      arena.runBoons.push(spec.id);
      if (!arena.runBoonTiers || typeof arena.runBoonTiers !== "object") arena.runBoonTiers = {};
      arena.runBoonTiers[spec.id] = 1;
    }
    const srcId = arena.pendingBoonNodeId;
    if (typeof srcId === "string" && srcId.startsWith("tower_")) {
      arena.towerBoonReady = false;
    } else if (arena.dungeonMap && srcId && srcId !== "spring_temper" && srcId !== "field_merchant_boon" && !arena.dungeonMap.boonClaimedNodeIds.includes(srcId)) {
      arena.dungeonMap.boonClaimedNodeIds.push(srcId);
    }
    arena.props = arena.props.filter(pr => pr.kind !== "boon_stele");
    if (arena.nearbyProp && arena.nearbyProp.kind === "boon_stele") arena.nearbyProp = null;
    closeModal();
    Sound.fanfare();
    addRipple(arena.player.x, arena.player.y + 18, 120, "#ffe28a");
    if (upgraded) {
      addFloat(`极意·${spec.name}`, arena.player.x, arena.player.y - 58, "#ffe28a", 20, true);
      showToast(`✦ 道韵升阶【${spec.name} II】：${spec.lv2Desc || spec.desc}`);
    } else {
      addFloat(`悟道·${spec.name}`, arena.player.x, arena.player.y - 58, "#ffe28a", 20, true);
      showToast(`✦ 悟得局内道韵【${spec.name}】：${spec.desc}`);
    }
    const nowSyns = typeof getActiveRunBoonSynergies === "function" ? getActiveRunBoonSynergies() : [];
    const unlockedSyn = nowSyns.find(s => !prevSyns.has(s.id));
    if (unlockedSyn) {
      addRipple(arena.player.x, arena.player.y + 18, 155, unlockedSyn.col || "#70ffe6");
      addFloat(`羁绊·${unlockedSyn.name}`, arena.player.x, arena.player.y - 90, unlockedSyn.col || "#70ffe6", 20, true);
      showToast(`◈ 双道韵羁绊激活【${unlockedSyn.name}】：${unlockedSyn.desc}`);
    }
    renderRunBoonStrip();
    renderPropInteractHud();
    if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
    updateHud();
  }

  function spawnMapExitGateAndBoon() {
    const dm = arena.dungeonMap;
    if (!dm || arena.towerMode || arena.sanctumMode) return;
    const cur = dm.nodes[dm.currentNodeId];
    if (!cur) return;
    if (!dm.clearedIds.includes(cur.id)) dm.clearedIds.push(cur.id);
    const canvas = document.getElementById("fx-canvas");
    const w = canvas.width || 1440, h = canvas.height || 900;

    // V6.5 Departure Overhaul: Do NOT push redundant boon_stele / map_node_gate navigation entities onto combat floor.
    // Boon eligibility and next-node star-map travel are queried directly from dungeonMap state inside describeDeparture().
    // Real gameplay props (search_cache, springs, altars, field merchants) are revealed & spaced normally.
    arena.props = arena.props.filter(p => p.kind !== "map_node_gate" && p.kind !== "boon_stele");
    if (typeof revealDeferredRoomProps === "function") revealDeferredRoomProps();
    if (typeof validateRoomPropSpacing === "function") validateRoomPropSpacing(arena.props, w, h);
    if (arena.roomLootLedger) arena.roomLootLedger.shown = true;
    arena.departureCollapsed = false;
    if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
    updateHud();
  }

  let selectedDungeonPreviewNodeId = null;
  let dungeonTransitionLocked = false;

  function openDungeonMapModal(previewNodeId = null) {
    if (!guardNotInTribulation("秘境星图")) return;
    if (!game || !arena.dungeonMap || arena.sanctumMode || arena.towerMode) {
      showToast("进入任意一卷秘境后可按 9 查看 5 层秘境分支星图！");
      return;
    }
    dungeonTransitionLocked = false;
    const dm = arena.dungeonMap;
    const stg = STAGES[dm.stageIdx] || STAGES[0];
    const selectable = getSelectableNextNodeIds();
    const curNode = dm.nodes[dm.currentNodeId];
    const clim = getActiveDungeonClimate();
    const layerNames = ["一 · 试剑", "二 · 奇遇", "三 · 灵脉", "四 · 破阵", "五 · 镇守"];
    const isVanguard = dm.stageIdx === 4 && game.realm === "nascent";
    const curCleared = dm.clearedIds.includes(curNode.id);
    const hasUnclaimedBoon = Boolean(DUNGEON_ROOM_TYPES[curNode.type]?.grantsBoon && !dm.boonClaimedNodeIds.includes(curNode.id));

    const sigils = {
      outpost: "icon_blade", elite_loot: "world_prop_sword_remnant", merchant_event: "world_prop_field_merchant",
      spirit_spring: "world_prop_immortal_spring", elemental_vault: "world_prop_frost_crystal",
      vanguard_clash: "world_prop_ward_pylon", mystery_shrine: "world_prop_blood_altar",
      boss: ENEMIES[stg.boss].art
    };
    const prizes = {
      outpost: "灵石 · 妖材", elite_loot: "必出仙装 · 道韵", merchant_event: "商旅 · 野炼 · 奇遇",
      spirit_spring: "满态恢复 · 道韵", elemental_vault: "双倍灵材 · 道韵",
      vanguard_clash: "高额修为 · 道韵", mystery_shrine: "血坛飞剑 · 原石",
      boss: isVanguard ? "化神门槛" : "九州星辉"
    };
    const risks = {
      outpost: "常规妖群", elite_loot: "精英围攻 · 借碑破围", merchant_event: "安全小驿",
      spirit_spring: "安全休整", elemental_vault: "元素机关 · 追捕宝灵",
      vanguard_clash: "盾卫妖师影袭协同", mystery_shrine: "献血 25% 抉择",
      boss: isVanguard ? "天门落雷" : "镇守首领二阶段"
    };
    if (previewNodeId && dm.nodes[previewNodeId]) selectedDungeonPreviewNodeId = previewNodeId;
    else if (!selectedDungeonPreviewNodeId || !dm.nodes[selectedDungeonPreviewNodeId]) {
      selectedDungeonPreviewNodeId = selectable[0] || curNode.id;
    }
    const selNd = dm.nodes[selectedDungeonPreviewNodeId] || curNode;
    const luScouted = isStageScoutedByLu(game, dm.stageIdx);
    const isNodeMasked = (nd) => Boolean(nd && nd.affix === "mist_veil" && !nd.revealed && !luScouted);
    const selMasked = isNodeMasked(selNd);
    const selRoom = DUNGEON_ROOM_TYPES[selNd.type];
    const selClim = DUNGEON_CLIMATES[selNd.climate];
    const selAffix = selNd.affix && typeof DUNGEON_ROUTE_AFFIXES !== "undefined" ? DUNGEON_ROUTE_AFFIXES[selNd.affix] : null;
    const selCanGo = selectable.includes(selNd.id);
    const loreKey = selNd.type === "boss"
      ? (isVanguard ? "boss_pre_vanguard" : `boss_pre_stage${dm.stageIdx}`)
      : ({ 1: "enter_sect", 2: "enter_secret", 3: "enter_sword_mound", 4: isVanguard ? "enter_vanguard" : "enter_terrace" }[dm.stageIdx] || null);
    const hasLore = Boolean(loreKey && typeof CHAPTER_CUTSCENES !== "undefined" && CHAPTER_CUTSCENES[loreKey]);
    const loreSeen = Boolean(loreKey && game.seenCutscenes && game.seenCutscenes[loreKey]);
    const status = selectable.length ? "本层已清 · 择一可达节点" : curCleared ? "本卷已清" : "退敌后可择路";
    const activeSyns = typeof getActiveRunBoonSynergies === "function" ? getActiveRunBoonSynergies() : [];

    openModal(`
      <section class="journey atlas">
        <img class="journey-land" alt="" src="${ART[stg.arenaArt]}">
        <header>
          <div>
            <small>秘境星图　·　${isVanguard ? "第五卷" : CAMPAIGN_ACTS[dm.stageIdx].actLabel}${luScouted ? "　·　玄松勘破" : ""}</small>
            <h2>${escapeHtml(stg.name)}</h2>
          </div>
          <div class="atlas-here">
            <b>${status}</b>
            <span>${clim ? escapeHtml(clim.name + " · " + clim.badge) : ""}</span>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">返回秘境</button>
        </header>
        <div class="atlas-scroll">
        <div class="dmap-stage" id="dmap-stage">
          <svg class="dmap-svg-edges" id="dmap-svg-edges" aria-hidden="true"></svg>
          <div class="dmap-layers-grid">
            ${dm.layers.map((col, cIdx) => `
              <div class="dmap-col">
                <div class="dmap-col-hdr">${layerNames[cIdx]}</div>
                ${col.map(nid => {
                  const nd = dm.nodes[nid];
                  const rSpec = DUNGEON_ROOM_TYPES[nd.type];
                  const cSpec = DUNGEON_CLIMATES[nd.climate];
                  const afSpec = nd.affix && typeof DUNGEON_ROUTE_AFFIXES !== "undefined" ? DUNGEON_ROUTE_AFFIXES[nd.affix] : null;
                  const masked = isNodeMasked(nd);
                  const isCur = dm.currentNodeId === nid;
                  const cleared = dm.clearedIds.includes(nid);
                  const canPick = selectable.includes(nid);
                  const isSel = selNd.id === nid;
                  const cls = `${isCur ? "current" : canPick ? "selectable" : cleared ? "cleared" : "locked"}${isSel ? " is-previewing" : ""}`;
                  const state = isCur ? "所在" : canPick ? "可达" : cleared ? "已过" : "";
                  const name = masked ? "迷雾奇域" : (nd.type === "boss" ? (isVanguard ? "道影先遣" : stg.bossName) : rSpec.name);
                  const iconArt = masked ? ART.icon_seal : (ART[sigils[nd.type]] || ART.icon_blade);
                  const prizeText = masked ? "双倍本卷灵材" : prizes[nd.type];
                  const riskText = masked ? "入内方现真容" : risks[nd.type];
                  return `
                    <button type="button" class="dmap-node-card ${cls}" data-dmap-node-id="${nid}" data-dmap-preview="${nid}">
                      <span class="route-token"><img alt="" src="${iconArt}">
                        ${state ? `<i>${state}</i>` : ""}
                      </span>
                      <strong>${escapeHtml(name)}</strong>
                      ${afSpec ? `<span class="dmap-affix-pill" style="color:${afSpec.col};">${escapeHtml(nd.affix === "mist_veil" && luScouted ? "勘破·双倍灵材" : afSpec.short)}</span>` : ""}
                      <span>${escapeHtml(prizeText)}</span>
                      <small>${escapeHtml(cSpec.name)} · ${escapeHtml(riskText)}</small>
                    </button>`;
                }).join("")}
              </div>
            `).join("")}
          </div>
        </div>
        </div>
        <div class="wb-ledger" style="margin-top:6px;">
          <div class="wb-ledger-flow" style="flex-direction:column;align-items:flex-start;gap:3px;">
            <div>
              <strong style="color:#ffe28a;font-family:var(--font-serif);font-size:14px;">${escapeHtml(selMasked ? "迷雾奇域（未知房型）" : (selNd.type === "boss" ? (isVanguard ? "天门道影 · 先遣" : stg.bossName) : selRoom.name))}</strong>
              <span style="margin-left:8px;color:#99e5db;">天候：${escapeHtml(selClim.name)}（${escapeHtml(selClim.badge)}）</span>
              ${selAffix ? `<span style="margin-left:8px;color:${selAffix.col};font-weight:700;">词缀：${escapeHtml(selAffix.name)}（${escapeHtml(selAffix.badge)}）</span>` : ""}
            </div>
            <div style="font-size:11.5px;color:rgba(255,245,214,0.78);">
              主要收益：${escapeHtml(selMasked ? "清场额外获双倍本卷灵材（洞府陆玄松星图可提前勘破）" : prizes[selNd.type])}　·　主要风险：${escapeHtml(selMasked ? "迷雾遮掩，入内即刻显形" : risks[selNd.type])}${hasUnclaimedBoon && selCanGo ? "　·　<b style='color:#ffd865;'>提示：离开本层将放弃当前未取道韵</b>" : ""}
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            ${hasLore ? `<button type="button" class="btn-ghost" data-listen-lore="${escapeHtml(loreKey)}" data-lore-enter-node="${selCanGo ? escapeHtml(selNd.id) : ""}">${loreSeen ? "重温听闻" : "听闻轶事"}</button>` : ""}
            ${selCanGo
              ? `<button type="button" class="btn-gold" data-dungeon-node="${escapeHtml(selNd.id)}">${selNd.type === "boss" ? "直接迎战 ▸" : "前往此节点 ▸"}</button>`
              : `<span style="font-size:11.5px;color:var(--text-sub);">${selNd.id === curNode.id ? "当前所在" : dm.clearedIds.includes(selNd.id) ? "已通行（无法折返）" : curCleared ? "未与当前节点相连" : "退敌后方可前往"}</span>`}
          </div>
        </div>
        <footer>
          <span>本趟道韵　${arena.runBoons.length ? arena.runBoons.map(id => {
            const b = RUN_BOONS.find(x => x.id === id);
            const t = typeof getRunBoonTier === "function" ? getRunBoonTier(id) : 1;
            return b ? (b.name + (t >= 2 ? " II" : "")) : "";
          }).join(" · ") : "尚未领悟"}${activeSyns.length ? "　|　羁绊　" + activeSyns.map(s => s.name).join(" · ") : ""}</span>
          <span>离开后无法折返　·　通关耗寿 6 月</span>
        </footer>
      </section>
    `, true, { kind: "dungeon_map" });

    const drawDungeonMapEdges = () => {
      const stageEl = document.getElementById("dmap-stage");
      const svgEl = document.getElementById("dmap-svg-edges");
      if (!stageEl || !svgEl) return;
      const sRect = stageEl.getBoundingClientRect();
      if (!sRect.width || !sRect.height) return;
      svgEl.setAttribute("viewBox", `0 0 ${sRect.width.toFixed(1)} ${sRect.height.toFixed(1)}`);
      const rects = {};
      stageEl.querySelectorAll("[data-dmap-node-id]").forEach(el => {
        rects[el.getAttribute("data-dmap-node-id")] = el.querySelector(".route-token").getBoundingClientRect();
      });
      const svgParts = [];
      Object.values(dm.nodes).forEach(nd => {
        const aR = rects[nd.id];
        if (!aR) return;
        const x1 = aR.right - sRect.left;
        const y1 = aR.top + aR.height * 0.5 - sRect.top;
        (nd.next || []).forEach(tid => {
          const bR = rects[tid];
          if (!bR) return;
          const x2 = bR.left - sRect.left;
          const y2 = bR.top + bR.height * 0.5 - sRect.top;
          const activeEdge = nd.id === dm.currentNodeId && selectable.includes(tid);
          const passedEdge = dm.clearedIds.includes(nd.id) && (dm.clearedIds.includes(tid) || dm.currentNodeId === tid);
          const col = activeEdge ? "#58f3dc" : passedEdge ? "rgba(153,229,219,0.36)" : "rgba(226,195,147,0.22)";
          const sw = activeEdge ? 2.8 : passedEdge ? 1.8 : 1.3;
          const dashAttr = (!activeEdge && !passedEdge) ? 'stroke-dasharray="4 5"' : "";
          const dx = Math.max(12, (x2 - x1) * 0.52);
          svgParts.push(
            `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" ${dashAttr} />`
          );
          if (activeEdge) {
            svgParts.push(`<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.4" fill="#99e5db" />`);
            svgParts.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3.4" fill="#ffd865" />`);
          } else if (passedEdge) {
            svgParts.push(`<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.2" fill="rgba(153,229,219,0.42)" />`);
          }
        });
      });
      svgEl.innerHTML = svgParts.join("");
    };
    drawDungeonMapEdges();
    requestAnimationFrame(drawDungeonMapEdges);
    const routeStage = document.getElementById("dmap-stage");
    if (routeStage && typeof ResizeObserver === "function") {
      const reflow = new ResizeObserver(() => {
        if (!routeStage.isConnected) reflow.disconnect();
        else drawDungeonMapEdges();
      });
      reflow.observe(routeStage);
    }
  }

  function enterDungeonNode(nodeId) {
    if (dungeonTransitionLocked) return false;
    if (!guardNotInTribulation("切换秘境节点")) return false;
    const dm = arena.dungeonMap;
    if (!dm || !dm.nodes[nodeId]) return false;
    const selectable = getSelectableNextNodeIds();
    if (!selectable.includes(nodeId)) {
      showToast("请先清扫当前节点妖潮，再选择相连的前行节点！");
      return false;
    }
    dungeonTransitionLocked = true;
    const nd = dm.nodes[nodeId];
    nd.revealed = true;
    arena.outpostWave2Pending = false;
    arena.roomTechTriggered = false;
    arena.roomCombatStartAt = performance.now();
    const canvas = document.getElementById("fx-canvas");
    const w = canvas.width || 1440, h = canvas.height || 900;
    closeModal();
    // Vacuum any uncollected drops before leaving cleared room, then explicitly clear drops & bump room token!
    if (arena.drops.length > 0 && arena.player && game) {
      vacuumArenaDrops(arena.player, getCombatStats(game));
    }
    arena.drops = [];
    dm.currentNodeId = nodeId;
    dm.activeClimate = nd.climate;
    arena.waveIdx = nd.layer;
    arena.roomBranch = nd.type;
    arena.props = [];
    arena.deferredRoomProps = [];
    arena.projectiles = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.frostPools = [];
    arena.enemies = [];
    arena.groundSweeps = [];
    arena.shockRings = [];
    arena.bossBeams = [];
    arena.softLockTarget = null;
    arena.nearbyProp = null;
    selectedDungeonPreviewNodeId = null;
    bumpRoomToken("enter_node_" + nodeId);
    clearCombatOverlaysAndResetCombo({ clearToasts: false, resetCombo: true, clearSettle: true });
    arena.rainIntensity = 1.0;
    renderPropInteractHud();
    const wbNode = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w, h };
    const startPos = clampToPlaza(wbNode.w * 0.28, wbNode.h * 0.54, wbNode.w, wbNode.h);
    arena.player.x = startPos.x;
    arena.player.y = startPos.y;
    if (typeof V7CombatFeel !== "undefined" && V7CombatFeel.snapCameraToPlayer) V7CombatFeel.snapCameraToPlayer();
    addRipple(startPos.x, startPos.y + 24, 78, "#70ffe6");
    Sound.fanfare();
    spawnCurrentWave();
    dungeonTransitionLocked = false;
    return true;
  }

  // Backward-compatible wrapper if any legacy portal invokes branching room portals
  function spawnBranchingRoomPortals() {
    spawnMapExitGateAndBoon();
  }

  function enterChosenBranchRoom(branchKind) {
    if (!guardNotInTribulation("切换秘境分支")) return;
    const dm = arena.dungeonMap;
    if (dm) {
      const selectable = getSelectableNextNodeIds();
      const target = selectable.find(nid => dm.nodes[nid].type === branchKind) || selectable[0];
      if (target) { enterDungeonNode(target); return; }
    }
    spawnCurrentWave();
  }

  function computeVolumeEndNextObjective(stageIdx, g) {
    if (!g) return "继续踏破九州秘境，问鼎九霄天门。";
    const r = REALMS[g.realm];
    if (stageIdx < STAGES.length - 1) {
      const nextIdx = stageIdx + 1;
      const nextAct = CAMPAIGN_ACTS[nextIdx] || CAMPAIGN_ACTS[STAGES.length - 1];
      const nextStg = STAGES[nextIdx];
      const reqRealm = nextStg ? nextStg.min : "mortal";
      if (rankOf(g.realm) < rankOf(reqRealm)) {
        const remaining = Math.max(0, Math.ceil(r.xpCap - g.xp));
        return (remaining ? `还差 ${remaining} 修为，可回府吐纳。` : "修为已满。") +
          `按 B 准备渡劫，晋入${REALMS[reqRealm].name}后可赴${nextAct.mapName}。`;
      }
      return `境界已足，合卷后可直接前往${nextStg.name}。`;
    }
    if (g.status === "ascended") {
      return "本世已白日飞升证道！可查阅【道果金榜】，或开启更高劫火周目、勇闯太虚锁妖内坛刷新纪录。";
    }
    if (g.realm !== "spirit") {
      return "试剑星阶单独记录。修为圆满后按 B 渡劫，再返星盘击破本体，取得最后三颗星。";
    }
    return "踏入眼前【九霄仙门】引动终极飞升天劫，择定三大证道结局！";
  }

  let volumeRecapActiveTab = "summary";

  function openVolumeEndRecapModal(stageIdx, payload, onDismiss, tab = "summary") {
    if (!game) {
      if (onDismiss) onDismiss();
      return;
    }
    volumeRecapActiveTab = tab === "epilogue" ? "epilogue" : "summary";
    const act = CAMPAIGN_ACTS[stageIdx] || CAMPAIGN_ACTS[0];
    const isVol5NascentTrial = stageIdx === 4 && game.realm === "nascent";
    const meta = isVol5NascentTrial
      ? {
          stageIdx: 4,
          volEndLabel: "第五卷 · 元神试剑",
          title: "法则共鸣 · 元神试剑圆满",
          chronicle: "雷散之后，星盘上只留一道剑痕。你击退了天门道影的分身。待渡过化神劫，再循剑痕直入天门。"
        }
      : (VOLUME_RECAP_META[stageIdx] || VOLUME_RECAP_META[0]);
    const earned = Math.max(1, Math.min(3, Math.floor(num(payload && payload.earned, 1))));
    const prevStars = Math.max(0, Math.min(3, Math.floor(num(payload && payload.prevStars, 0))));
    const bestStars = Math.max(prevStars, earned);
    const newRecord = !!(payload && payload.newRecord);
    const gotTech = !!(payload && payload.gotTech);
    const gotHp = !!(payload && payload.gotHp);
    const totalStars = getTotalStageStars(game);
    const starIcons = `${"★".repeat(earned)}${"☆".repeat(3 - earned)}`;
    const earnedGrade = stageStarsToGrade(earned);
    const bestGrade = stageStarsToGrade(bestStars);
    const realmName = (REALMS[game.realm] && REALMS[game.realm].name) || "凡人";
    const nextObjective = computeVolumeEndNextObjective(stageIdx, game);
    const ksRecap = getKarmaState(game);
    const bondedRecapIds = getBondedCompanionIds(game);
    const bondedRecapNames = bondedRecapIds.map(id => NPC_META[id].name);
    const clearSceneKey = isVol5NascentTrial ? "clear_vanguard" : `clear_stage${stageIdx}`;
    const epilogueLines = (typeof resolveCutsceneLines === "function") ? resolveCutsceneLines(clearSceneKey) : [];
    const nextIdx = Math.min(STAGES.length - 1, stageIdx + 1);
    const nextStg = stageIdx < STAGES.length - 1 ? STAGES[nextIdx] : null;
    const nextUnlocked = Boolean(nextStg && rankOf(game.realm) >= rankOf(nextStg.min || "mortal"));
    const onDismissFn = typeof onDismiss === "function" ? onDismiss : null;
    const recapArgs = { stageIdx, payload, onDismiss: onDismissFn, stageEpoch: arena.stageEpoch };
    pendingVolumeRecapOnDismiss = onDismissFn;
    lastVolumeRecapArgs = recapArgs;
    if (volumeRecapActiveTab === "epilogue" && game.seenCutscenes) {
      game.seenCutscenes[clearSceneKey] = true;
      saveGame();
    }
    const opened = openModal(`
      <section class="journey recap">
        <header>
          <img class="journey-land" src="${ART[act.arenaArt]}" alt="">
          <img class="recap-foe" src="${ART[ENEMIES[act.boss].art]}" alt="">
          <div>
            <small>${escapeHtml(meta.volEndLabel)}　·　${isVol5NascentTrial ? "天门道影先遣" : escapeHtml(act.bossName)}已破</small>
            <h2>${escapeHtml(meta.title)}</h2>
            <span class="recap-record">${escapeHtml(game.name)}　${escapeHtml(realmName)}　·　九州星辉 ${totalStars}/15</span>
          </div>
          <div class="recap-mark" aria-label="本次评级 ${earnedGrade} 级">${earnedGrade}</div>
        </header>
        <div class="recap-tabs">
          <button type="button" class="wb-tab-btn ${volumeRecapActiveTab === "summary" ? "active" : ""}" data-recap-tab="summary">本卷战果</button>
          ${epilogueLines.length ? `<button type="button" class="wb-tab-btn ${volumeRecapActiveTab === "epilogue" ? "active" : ""}" data-recap-tab="epilogue">故人余话（${epilogueLines.length} 句）</button>` : ""}
        </div>
        ${volumeRecapActiveTab === "summary" ? `
          <div class="recap-score">
            <span>${newRecord ? "新纪录" : "最高 " + bestGrade + " 级"}　<b>${starIcons}</b></span>
            <span>识破　<b>${arena.encounterTelemetry?.parryCount || 0}</b></span>
            <span>凝时　<b>${arena.encounterTelemetry?.dodgeCount || 0}</b></span>
            <span>最高连击　<b>${arena.maxStageCombo || 0}</b></span>
          </div>
          <div class="recap-requirements">
            <span class="achieved">斩破首领</span>
            <span class="${gotTech ? "achieved" : ""}">技巧或十二连击</span>
            <span class="${gotHp ? "achieved" : ""}">剩余气血 ≥ 35%</span>
          </div>
          <p>${escapeHtml(meta.chronicle)}</p>
          <div id="volume-recap-companion-echo">
            <strong>${escapeHtml(ksRecap.label.replace(/\s*\+0$/, ""))}</strong>
            ${bondedRecapNames.length ? "同心故人　" + escapeHtml(bondedRecapNames.join("、")) : "独行问道"}
          </div>
        ` : `
          <div class="recap-epilogue-box">
            ${epilogueLines.map(ln => `
              <div class="recap-epilogue-line">
                <img src="${ART[ln.art] || ART.char_player}" alt="">
                <div>
                  <strong style="color:#e2c393;">${escapeHtml(ln.speaker === "顾长青" ? game.name : ln.speaker)}</strong>
                  <span style="font-size:10.5px;color:#99e5db;margin-left:6px;">${escapeHtml(ln.role || "")}</span>
                  <div style="color:#fff5d6;margin-top:2px;">${escapeHtml(ln.text)}</div>
                </div>
              </div>
            `).join("")}
          </div>
        `}
        <footer>
          <span>${escapeHtml(nextObjective)}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-ghost" data-action="recap-go-sanctum">返回听雨洞府</button>
            ${nextStg && nextUnlocked ? `<button type="button" class="btn-jade" data-recap-next-stage="${nextIdx}">前往${escapeHtml(nextStg.name)}</button>` : ""}
            <button type="button" id="btn-volume-recap-confirm" class="btn-gold" data-action="confirm-volume-recap">留在场中 ▸</button>
          </div>
        </footer>
      </section>
    `, true, { kind: "volume_recap" });
    if (!opened) {
      pendingVolumeRecapOnDismiss = null;
      lastVolumeRecapArgs = null;
      deferredVolumeRecapModal = recapArgs;
    }
    return opened;
  }

  function spawnStageClearPortals(stageIdx, payload = {}) {
    if (!game) return;
    const stg = STAGES[stageIdx] || STAGES[0];
    const earned = Math.max(1, Math.min(3, Math.floor(num(payload.earned, (game.stageStars && game.stageStars[stageIdx]) || 1))));
    const earnedGrade = stageStarsToGrade(earned);
    const starStr = `${"★".repeat(earned)}${"☆".repeat(3 - earned)}`;

    // V6.5 Departure Overhaul: NEVER spawn portal_next / portal_sanctum / ascend_gate / portal_tower_end onto combat floor!
    // Expose all state-aware departure actions cleanly via arena.stageClearDeparture + #battle-clear-strip.
    arena.props = arena.props.filter(p => !["portal", "sanctum_portal", "ascend_gate"].includes(p.kind));
    arena.stageClearDeparture = { stageIdx, earned, token: arena.roomToken };
    arena.departureCollapsed = false;

    if (stageIdx === STAGES.length - 1) {
      const isSpirit = game.realm === "spirit";
      showToast(isSpirit
        ? `${earnedGrade} 级 (${starStr}) 天门道影已破！可于下方【去向】叩门飞升证道。`
        : `${earnedGrade} 级 (${starStr}) 先遣已破。修为圆满后可于下方【去向】登台化神。`);
    } else {
      addFloat(`${earnedGrade} 级 (${"★".repeat(earned)}) 秘境荡平！(${stg.name})`, arena.player.x, arena.player.y - 72, "#ffe28a", 21, true);
      showToast(`✦ 【${stg.name}】达成 ${earnedGrade} 级 (${starStr}) · 可于下方【去向】择路或回洞府`);
      renderStageDamageRecap(true);
    }
    if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
    updateHud();
  }

  function spawnCurrentWave(opts = {}) {
    if (!game || arena.sanctumMode) return;
    arena.waveTransitioning = false;
    const wbWave = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2200, h: 1300 };
    const w = wbWave.w;
    const h = wbWave.h;

    if (arena.towerMode) {
      arena.props = [];
      arena.waterPools = [];
      arena.fireZones = [];
      arena.frostPools = [];
      arena.zones = [];
      const fl = Math.max(1, Math.floor(num(game.towerFloor, 1)));
      const pool = ["wolf", "warden", "serpent", "puppet", "shadow", "sentinel"];
      const bossId = pool[(fl - 1) % pool.length];
      const minions = [pool[fl % pool.length], pool[(fl + 1) % pool.length]];
      const rb = getRealmCombatBaseline(game.realm);
      const calSpec = getCalamityCycleSpec(game);
      const pactHp = hasPact(game, "frenzy_hp") ? 1.25 : 1.0;
      const flHpMult = 0.50 * Math.pow(1.13, Math.min(25, fl - 1)) * (fl > 26 ? 1 + (fl - 26) * 0.12 : 1);
      const flAtkMult = Math.min(1.65, 0.72 + (fl - 1) * 0.055);

      // V7.3 Tower 5-Floor Rotating Tactical Laws
      const lawIdx = (fl - 1) % 5;
      const TOWER_LAWS = [
        { name: "疾风破阵层", mech: "先斩后方【聚煞战旗】断其护盾，或借剑索飞渡直切阵眼。" },
        { name: "玄冰封脉层", mech: "击碎场中玄冰灵晶引爆寒霜冲击，冻结群妖与首领破绽。" },
        { name: "丹炎雷狱层", mech: "引妖入导电水潭施展雷符，或破丹炉燃起烈焰灼烧！" },
        { name: "残碑剑煞层", mech: "击裂两座古剑残碑引动双碑共鸣波，瞬间大幅削崩架势！" },
        { name: "镇塔妖尊层", mech: "纯净决斗台 · 斩破镇塔妖尊必落高品仙装与双倍灵石！" }
      ];
      const lawSpec = TOWER_LAWS[lawIdx];
      arena.towerLawName = lawSpec.name;

      if (lawIdx === 0) {
        spawnRoomTacticalLayout("vanguard_clash", 3);
      } else if (lawIdx === 1) {
        arena.waterPools.push({ x: w * 0.52, y: h * 0.56, r: 105, electroTimer: 0, frozenTimer: 0 });
        const c1 = clampToPlaza(w * 0.45, h * 0.40, w, h);
        const c2 = clampToPlaza(w * 0.66, h * 0.68, w, h);
        arena.props.push(
          { id: "tower_ice_1_" + fl, kind: "frost_crystal", art: "world_prop_frost_crystal", name: "玄冰灵晶", badge: "击碎冻裂周围", x: c1.x, y: c1.y, r: 30, hp: 55, maxHp: 55, destructible: true },
          { id: "tower_ice_2_" + fl, kind: "frost_crystal", art: "world_prop_frost_crystal", name: "玄冰灵晶", badge: "击碎冻裂周围", x: c2.x, y: c2.y, r: 30, hp: 55, maxHp: 55, destructible: true }
        );
      } else if (lawIdx === 2) {
        arena.waterPools.push({ x: w * 0.56, y: h * 0.54, r: 112, electroTimer: 0, frozenTimer: 0 });
        const b1 = clampToPlaza(w * 0.46, h * 0.42, w, h);
        arena.props.push(
          { id: "tower_fire_" + fl, kind: "fire_brazier", art: "world_prop_fire_brazier", name: "赤铜丹炉", badge: "击碎燃焰灼妖", x: b1.x, y: b1.y, r: 32, hp: 55, maxHp: 55, destructible: true }
        );
      } else if (lawIdx === 3) {
        const s1 = clampToPlaza(w * 0.47, h * 0.42, w, h);
        const s2 = clampToPlaza(w * 0.64, h * 0.66, w, h);
        arena.props.push(
          { id: "tower_rem_1_" + fl, kind: "sword_remnant", art: "world_prop_sword_remnant", name: "古剑残碑", badge: "击裂引动破势震波", x: s1.x, y: s1.y, r: 34, hp: 85, maxHp: 85, destructible: true, halfBurstDone: false, resonanceCharge: 0 },
          { id: "tower_rem_2_" + fl, kind: "sword_remnant", art: "world_prop_sword_remnant", name: "古剑残碑", badge: "击裂引动破势震波", x: s2.x, y: s2.y, r: 34, hp: 85, maxHp: 85, destructible: true, halfBurstDone: false, resonanceCharge: 0 }
        );
      }

      if (lawIdx !== 4) {
        const startIdx = arena.enemies.length;
        spawnEnemyPack(minions, w * 0.60, h * 0.52, 110, 1.0, lawIdx === 0);
        const mobHp = Math.max(160, Math.round(rb.mobHp * flHpMult * 0.80 * pactHp * calSpec.hpMult));
        const mobAtk = Math.max(8, Math.round(rb.atk * flAtkMult * 0.72 * calSpec.atkMult));
        const mobHeavy = Math.max(14, Math.round(rb.heavy * flAtkMult * 0.70 * calSpec.atkMult));
        for (let mi = startIdx; mi < arena.enemies.length; mi++) {
          const m = arena.enemies[mi];
          m.hp = mobHp; m.maxHp = mobHp; m.atk = mobAtk; m.heavy = mobHeavy;
        }
      }

      const guardianMult = lawIdx === 4 ? 1.24 : 1.0;
      spawnSingleEnemy(bossId, w * 0.65, h * 0.54, 1.0, true, `锁妖塔#${fl} · ${ENEMIES[bossId].name}`);
      const tBoss = arena.enemies[arena.enemies.length - 1];
      if (tBoss) {
        const bossHp = Math.max(1600, Math.round(rb.bossHp * flHpMult * guardianMult * pactHp * calSpec.hpMult));
        tBoss.hp = bossHp;
        tBoss.maxHp = bossHp;
        tBoss.partHp = Math.max(160, Math.round(bossHp * 0.28));
        tBoss.maxPartHp = tBoss.partHp;
        tBoss.atk = Math.max(12, Math.round(rb.atk * flAtkMult * calSpec.atkMult));
        tBoss.heavy = Math.max(20, Math.round(rb.heavy * flAtkMult * calSpec.atkMult));
        if (lawIdx === 4) {
          tBoss.guaranteedGearRarity = Math.min(4, 2 + Math.floor(fl / 5));
          tBoss.isTowerGuardianBoss = true;
        }
      }

      showBossCutIn(ENEMIES[bossId].art, `锁妖塔 #${fl} · ${lawSpec.name}`, `${lawSpec.mech}`);
      updateHud();
      return;
    }

    const stg = STAGES[arena.stageIdx];
    const dm = arena.dungeonMap;
    const curNode = dm ? dm.nodes[dm.currentNodeId] : null;
    const roomType = curNode ? curNode.type : (arena.waveIdx >= 4 ? "boss" : "outpost");
    const stageScale = STAGE_SCALING[arena.stageIdx] || 1.0;

    // Volume Boss beaten (waveIdx > 4) -> Phase A (Immediate Persistence) -> Phase B (clear_stage* -> Volume-End Recap Card -> Portals!)
    if (arena.waveIdx > 4) {
      if (arena.stageClearHandledEpoch === arena.stageEpoch) {
        updateHud();
        return;
      }
      arena.stageClearHandledEpoch = arena.stageEpoch;
      const stageIdx = arena.stageIdx;
      const act = CAMPAIGN_ACTS[stageIdx] || CAMPAIGN_ACTS[0];
      const meta = VOLUME_RECAP_META[stageIdx] || VOLUME_RECAP_META[0];
      const vanguard = stageIdx === 4 && game.realm === "nascent";
      const wasAlreadyDefeated = vanguard ? hasClearedVanguard(game) : isStageBossDefeated(game, stageIdx);
      const prevStars = Math.max(0, Math.min(3, Math.floor(num(vanguard ? game.vanguardStars : game.stageStars && game.stageStars[stageIdx], 0))));
      const stClear = getCombatStats(game);
      const gotTech = Boolean(arena.stageTechDone || (arena.maxStageCombo || 0) >= 12);
      const gotHp = game.hp >= stClear.maxHp * 0.35;
      const earned = 1 + (gotTech ? 1 : 0) + (gotHp ? 1 : 0);
      const bestStars = Math.max(prevStars, earned);
      const newRecord = earned > prevStars;
      const starStr = `${"★".repeat(earned)}${"☆".repeat(3 - earned)}`;

      // Phase A: Immediate persistence BEFORE cutscene & recap modal so reload never loses Boss kill or soft-locks progression
      unlockAchievement("ach_exp");
      if (vanguard) {
        game.vanguardStars = bestStars;
      } else {
        if (!game.defeatedStageBosses) game.defeatedStageBosses = {};
        game.defeatedStageBosses[stageIdx] = true;
        if (stageIdx === STAGES.length - 1) {
          game.trialCompleted = true;
          game.needsGateDuel = false;
        }
        if (!game.stageStars) game.stageStars = {};
        game.stageStars[stageIdx] = bestStars;
      }
      advanceLifespanMonths(6, "stage_clear", { silentToast: true });
      if (!vanguard && typeof V9Systems !== "undefined") {
        V9Systems.recordChronicle(
          `boss_clear_${stageIdx}`,
          `剑斩【${act.bossName}】`,
          `于【${(STAGES[stageIdx] && STAGES[stageIdx].name) || "秘境"}】破除首领威压（${starStr}），名动九州。`,
          { kind: "boss" }
        );
      }
      if (Array.isArray(game.journal)) {
        game.journal.unshift(vanguard
          ? `【第五卷 · 元神试剑】击退天门道影先遣（${starStr}）`
          : `【${meta.volEndLabel}】斩破【${act.bossName}】（${starStr}）`);
      }
      if (stageIdx === STAGES.length - 1) {
        spawnGearDrop(w * 0.56, h * 0.53, 4);
      } else {
        if (act && act.bossMats) {
          act.bossMats.forEach((mk, mi) => spawnDrop(mk, w * 0.53 + mi * 18, h * 0.52, 1));
        } else {
          spawnDrop("herb", w * 0.54, h * 0.52);
        }
        spawnDrop("stone", w * 0.57, h * 0.55, 48 + stageIdx * 16);
      }
      saveGame();

      const clearPayload = { stageIdx, earned, prevStars, bestStars, newRecord, gotTech, gotHp, wasAlreadyDefeated, starStr };

      // Non-campaign modes (e.g. sandboxMode) bypass volume-end cutscene & recap card
      if (!isNormalCampaignStage()) {
        arena.stageClearPending = false;
        spawnStageClearPortals(stageIdx, clearPayload);
        updateHud();
        return;
      }

      // Phase B (V6.0 F3): Single unified Volume-End page (Results + Optional Epilogue tab) — never chains cutscene + toast + recap + damage card!
      // Spawn portals once after Phase A persistence so skipping reading still allows immediate departure.
      arena.stageClearPending = true;
      const clearEpoch = arena.stageEpoch;
      const finalize = () => {
        arena.stageClearPending = false;
        if (!game || arena.stageEpoch !== clearEpoch || !isNormalCampaignStage()) return;
        spawnStageClearPortals(stageIdx, clearPayload);
        updateHud();
      };
      if (arena.drops.length > 0 && arena.player) {
        vacuumArenaDrops(arena.player, getCombatStats(game));
      }
      arena.pendingClearSummary = null;
      openVolumeEndRecapModal(stageIdx, clearPayload, finalize, "summary");
      updateHud();
      return;
    }

    if (roomType === "merchant_event") {
      // V6.0 F2: Calm Wayside Post — ONLY 2 clean landmarks (Wayside Stall + Ancient Traveler Altar) + Exit Gate
      refreshMarketStock();
      const mPos = clampToPlaza(w * 0.41, h * 0.47, w, h);
      const tPos = clampToPlaza(w * 0.59, h * 0.48, w, h);
      const steleElem = (arena.stageIdx % 2 === 0) ? "frost" : "thunder";
      arena.props.push({
        id: "field_merchant_stall", kind: "field_merchant_stall", art: "world_prop_field_merchant",
        name: "云游商摊", badge: "百宝交易 · 或灵脉野炼（耗 2 凝气草）",
        x: mPos.x, y: mPos.y, r: 44, progress: 0
      });
      arena.props.push({
        id: "field_traveler_altar", kind: "field_traveler_altar", art: "world_prop_search_cache",
        name: "古道旅人 · 奇遇剑碑", badge: "奇遇抉择 · 或寒霜/紫电附刃（各自结算）",
        elem: steleElem, encounterDone: false, steleDone: false,
        x: tPos.x, y: tPos.y, r: 42, progress: 0
      });
      spawnMapExitGateAndBoon();
      return;
    }

    if (roomType === "spirit_spring") {
      // V6.0 F2: Serene Spirit Spring — ONLY 1 spring pool
      const spPos = clampToPlaza(w * 0.47, h * 0.51, w, h);
      arena.props.push({
        id: "node_spring_" + Date.now(), kind: "immortal_spring", art: "world_prop_immortal_spring",
        name: "太初灵泉", badge: "主动沐浴恢复全状态 · 永久剑攻+8",
        x: spPos.x, y: spPos.y, r: 46, progress: 0, used: false
      });
      spawnMapExitGateAndBoon();
      return;
    }

    if (roomType === "mystery_shrine") {
      // V6.0 F2: Blood Altar Shrine — Center Blood Altar + Side Relic Table (Encounter & Raw Jade independently preserved)
      const altPos = clampToPlaza(w * 0.46, h * 0.48, w, h);
      const tblPos = clampToPlaza(w * 0.61, h * 0.62, w, h);
      arena.props.push({
        id: "blood_altar", kind: "blood_altar", art: "world_prop_blood_altar",
        name: "心魔血剑坛", badge: "献血前预览损血与余血 · 飞剑+2",
        x: altPos.x, y: altPos.y, r: 44, progress: 0
      });
      arena.props.push({
        id: "shrine_relic_table", kind: "shrine_relic_table", art: "world_prop_search_cache",
        name: "古冢奇物台", badge: "太古奇遇 · 剑冢原石（各自独立）",
        encounterDone: false, jadeDone: false,
        x: tblPos.x, y: tblPos.y, r: 42, progress: 0
      });
      spawnMapExitGateAndBoon();
      return;
    }

    if (roomType === "boss") {
      // V6.0 F2: Phase 1 Boss Arena is 100% pure (zero generic hazards/pools/walls!); choice-free boss_pre lore is optional via Star-Map [听闻]
      arena.props = [];
      arena.waterPools = [];
      arena.fireZones = [];
      const bId = stg.boss;
      const vanguard = arena.stageIdx === 4 && game.realm === "nascent";
      const bossTitle = vanguard ? "天门道影 · 先遣" : stg.bossTitle || ENEMIES[bId].name;
      const resonant = vanguard && buildVol5ResonanceSnapshot(game).s5LawsDone;
      const preKey = vanguard ? "boss_pre_vanguard" : `boss_pre_stage${arena.stageIdx}`;
      if (game) {
        if (!game.passedCutscenes || typeof game.passedCutscenes !== "object") game.passedCutscenes = {};
        game.passedCutscenes[preKey] = true;
      }
      spawnSingleEnemy(bId, w * 0.64, h * 0.53, stageScale, true, bossTitle);
      const foe = arena.enemies[arena.enemies.length - 1];
      foe.gatekeeper = isNormalCampaignStage();
      if (foe.gatekeeper) {
        foe.timer = 0.36;
        foe.weakpointExposed = false;
      }
      if (vanguard) {
        foe.vanguard = true;
        foe.hp = foe.maxHp = Math.round(foe.hp * 0.74);
        foe.partHp = foe.maxPartHp = Math.round(foe.maxHp * 0.28);
        if (resonant) foe.wardHp = Math.ceil(foe.maxWardHp / 2);
      }
      Sound.drum(0.24);
      if (game && game.sanctumGateBanner) {
        const bNames = { bulwark: "镇岳护脉", breaker: "破军斩将", seeker: "百宝寻踪" };
        const bCols = { bulwark: "#70ffe6", breaker: "#ff9a68", seeker: "#ffe28a" };
        if (bNames[game.sanctumGateBanner]) {
          addRipple(arena.player.x, arena.player.y + 20, 118, bCols[game.sanctumGateBanner]);
          addFloat(bNames[game.sanctumGateBanner], arena.player.x, arena.player.y - 68, bCols[game.sanctumGateBanner], 16, true);
        }
      }
      updateHud();
      requestCalmReevaluation();
      return;
    }

    // Combat rooms: data-driven per-room tactical layout (F2 + V7.3 8-room rework!)
    arena.roomCombatStartAt = performance.now();
    arena.roomTechTriggered = false;
    arena.outpostWave2Pending = false;
    spawnRoomTacticalLayout(roomType, arena.stageIdx);
    if (roomType === "elite_loot") {
      spawnEnemyPack(stg.waves[1], w * 0.64, h * 0.54, 115, stageScale * 1.18, true);
      if (arena.enemies.length > 0) {
        arena.enemies[0].isElite = true;
        arena.enemies[0].guaranteedGearRarity = Math.min(4, 2 + Math.floor(arena.stageIdx / 2) + (getActiveDungeonClimate() && getActiveDungeonClimate().id === "blood_haze" ? 1 : 0));
      }
    } else if (roomType === "elemental_vault") {
      spawnTreasureSpirit(w * 0.62, h * 0.64);
      const startVaultIdx = arena.enemies.length;
      spawnEnemyPack(stg.waves[1], w * 0.64, h * 0.49, 110, stageScale * 1.05, false);
      const vaultBarrier = (arena.stageIdx === 0 || arena.stageIdx === 2) ? "frost" : "fire";
      for (let vi = startVaultIdx; vi < arena.enemies.length; vi++) {
        if (arena.enemies[vi] && !arena.enemies[vi].isTreasure) {
          arena.enemies[vi].elemBarrier = vaultBarrier;
        }
      }
    } else if (roomType === "vanguard_clash") {
      spawnEnemyPack(stg.waves[2], w * 0.65, h * 0.53, 120, stageScale * 1.24, true);
    } else {
      const wave0 = Array.isArray(stg.waves[0]) ? stg.waves[0] : ["wolf", "wolf"];
      const initialIds = wave0.length >= 3 ? wave0.slice(0, 2) : wave0;
      spawnEnemyPack(initialIds, w * 0.65, h * 0.54, 112, stageScale, false);
      arena.outpostWave2Pending = true;
    }

    // Apply V7.3 Route Affixes for the active dungeon node
    if (curNode && curNode.affix === "demon_surge") {
      const surgeId = (stg.waves[1] && stg.waves[1][0]) || "warden";
      spawnSingleEnemy(surgeId, w * 0.72, h * 0.44, stageScale * 1.22, false, `妖潮精锐 · ${(ENEMIES[surgeId] && ENEMIES[surgeId].name) || "妖将"}`);
      const se = arena.enemies[arena.enemies.length - 1];
      if (se) { se.isElite = true; se.isSurgeExtra = true; }
      addFloat("妖潮涌动", w * 0.66, h * 0.36, "#ff8c78", 16, true);
    } else if (curNode && curNode.affix === "spirit_vein") {
      const vp = clampToPlaza(w * 0.48, h * 0.56, w, h);
      arena.zones.push({ x: vp.x, y: vp.y, r: 108, isVein: true, color: "#70ffe6", t: 0, life: 999 });
      addFloat("地脉涌灵", vp.x, vp.y - 46, "#70ffe6", 15, true);
    }

    if (!(opts && opts.skipSave) && game && game.vol1PedestalMeta && !game.vol1PedestalMeta.payoffShown && arena.enemies.length > 0) {
      game.vol1PedestalMeta.payoffShown = true;
      saveGame();
    }
    updateHud();
  }

  function spawnGearDrop(x, y, minRarity = 1) {
    if (isPracticeModeActive()) return;
    const canvas = document.getElementById("fx-canvas");
    const pos = clampToPlaza(x, y, canvas.width || 1440, canvas.height || 900);
    const gear = rollGearItem(arena.stageIdx, minRarity);
    arena.drops.push({
      kind: "gear", gear, x: pos.x, y: pos.y,
      vx: (Math.random() - 0.5) * 3.2,
      vy: (Math.random() - 0.5) * 2.8,
      val: 1
    });
  }

  function spawnTreasureSpirit(x, y) {
    const wbT = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2200, h: 1300 };
    const pos = clampToPlaza(x, y, wbT.w, wbT.h);
    const scaledHp = Math.round(95 * (1 + (arena.stageIdx || 0) * 0.45));
    arena.enemies.push({
      uid: "treasure_" + Date.now(),
      id: "wolf", art: "world_prop_treasure_spirit",
      name: "聚宝金灵", isBoss: false, isTreasure: true, enraged: false,
      mech: null, wardHp: 0, maxWardHp: 0, mirrorTimer: 0, blinkCd: 99,
      x: pos.x, y: pos.y, vx: 2.6, vy: -2.2, kx: 0, ky: 0, sx: 1, sy: 1, facing: 1,
      r: 28, hp: scaledHp, maxHp: scaledHp, posture: 50, maxPosture: 50,
      atk: 0, heavy: 0, state: "flee", timer: 11.5, maxTimer: 11.5, dropTick: 2.2, wpIdx: 0, windupDur: 1,
      aimX: 0, aimY: 0, attackType: "none", hitFlash: 0, swordMarks: 0, chillTimer: 0, burnTimer: 0
    });
  }

  function spawnEnemyPack(ids, cx, cy, spread, mult = 1.0, forceTacticalSquad = false) {
    const startIdx = arena.enemies.length;
    ids.forEach((id, i) => {
      const ang = (i * Math.PI * 2) / ids.length + Math.random() * 0.4;
      const dist = 45 + Math.random() * spread;
      spawnSingleEnemy(id, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.65, mult, false);
    });
    // M2 3-Role Tactical Squad Synergy: keep Stage 0 Layer 0 ("outpost") in Mortal realm as clean pack wolves (F28)
    const spawned = arena.enemies.slice(startIdx);
    const isMortalVol1Outpost = Boolean(game && rankOf(game.realm) === 0 && arena.stageIdx === 0 && !arena.towerMode && arena.roomBranch === "outpost");
    const allowTactical = forceTacticalSquad || (!isMortalVol1Outpost && game && (game.openingChoice || arena.stageIdx > 0 || arena.towerMode));
    if (spawned.length >= 2 && allowTactical) {
      const van = spawned.find(e => e.id === "warden" || e.id === "puppet" || e.id === "sentinel") || spawned[0];
      van.tacticalRole = "shield_vanguard";
      van.frontShieldHp = Math.max(40, Math.round(van.maxPosture * 0.90));
      van.maxFrontShieldHp = van.frontShieldHp;
      van.shieldFacing = Math.PI;
      const chanter = spawned.slice().reverse().find(e => e !== van);
      if (chanter) {
        chanter.tacticalRole = "hex_chanter";
        chanter.attackType = "shot";
      }
      const flanker = spawned.find(e => e !== van && e !== chanter);
      if (flanker) {
        flanker.tacticalRole = "flank_assassin";
        flanker.flankCd = 3.2 + Math.random() * 1.4;
        flanker.flankTelegraph = 0;
        flanker.flankTargetX = flanker.x;
        flanker.flankTargetY = flanker.y;
      }
    }
  }

  function spawnSingleEnemy(id, x, y, mult = 1.0, isBoss = false, customName = null) {
    const spec = ENEMIES[id] || ENEMIES.wolf;
    if (!sandboxMode && !isPracticeModeActive() && !metaState.seenEnemies.includes(id)) {
      metaState.seenEnemies.push(id);
      saveMeta();
    }
    const wbE = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2200, h: 1300 };
    const pos = clampToPlaza(x, y, wbE.w, wbE.h);
    const pactHpMult = game && hasPact(game, "frenzy_hp") ? 1.25 : 1.0;
    const pactPosMult = (isBoss && game && hasPact(game, "iron_posture")) ? 1.35 : 1.0;
    const calSpec = game ? getCalamityCycleSpec(game) : CALAMITY_CYCLES[0];
    const clim = getActiveDungeonClimate();
    const climAtkMult = (clim && clim.id === "blood_haze") ? COMBAT_RULE_PARAMS.climates.blood_haze.enemyAtkMult : 1.0;
    const isMainlineScaled = Boolean(
      game &&
      !arena.towerMode &&
      !(arena.bossRush && arena.bossRush.active) &&
      !(arena.celestialSpire && arena.celestialSpire.active) &&
      !(arena.sectDefense && arena.sectDefense.active) &&
      !(arena.cloudFlight && arena.cloudFlight.active) &&
      !(arena.customSeedRun && arena.customSeedRun.active)
    );
    const rs = isMainlineScaled
      ? computeMainlineRealmScaling(arena.stageIdx, game.realm, isBoss)
      : { active: false, delta: 0, hpMult: 1, atkMult: 1, postureMult: 1, stoneMult: 1 };
    const bossMultTable = [10.0, 10.5, 10.6, 9.0, 5.3];
    const effStage = arena.towerMode ? Math.min(4, Math.floor(Math.max(0, ((game && game.towerFloor) || 1) - 1) / 3)) : arena.stageIdx;
    const alphaWolfBonus = (isBoss && id === "wolf") ? 1.25 : 1.0;
    const bossHpMult = (bossMultTable[effStage] || 5.3) * alphaWolfBonus;
    const hp = Math.round(spec.hp * mult * (isBoss ? bossHpMult : 1.0) * pactHpMult * calSpec.hpMult * rs.hpMult);
    const maxPos = Math.round((isBoss ? (160 + effStage * 55) : (58 + effStage * 16)) * pactPosMult * calSpec.postureMult * rs.postureMult);
    const stageVariants = (!isBoss && !customName && !arena.towerMode) ? CHAPTER_ENEMY_VARIANTS[arena.stageIdx] : null;
    const vSpec = stageVariants ? (stageVariants[id] || null) : null;
    const hasWard = (id === "warden" && isBoss) || id === "sentinel" || id === "trial_gate" || !!(vSpec && vSpec.wardRatio && arena.stageIdx >= 1);
    const wardVal = hasWard ? Math.round(maxPos * (vSpec && vSpec.wardRatio && !isBoss ? vSpec.wardRatio : 0.65)) : 0;
    const atkScale = Math.max(0.75, 1 + (mult - 1) * 0.72) * ((isBoss && id === "wolf") ? 1.08 : 1.0);
    const bossHeavyAmp = isBoss ? 1.08 : 1.0;
    const resolvedName = customName || ((isBoss && id === "wolf") ? "雾隐狼王" : (vSpec ? vSpec.name : spec.name));

    arena.enemies.push({
      uid: "e_" + Math.random().toString(36).slice(2),
      id, art: spec.art,
      name: resolvedName,
      variantTag: vSpec ? vSpec.tag : null,
      variantColor: vSpec ? vSpec.auraColor : null,
      variantTrait: vSpec ? vSpec.trait : null,
      isBoss, isTreasure: false, enraged: !!(isBoss && game && hasPact(game, "blood_moon")), beamCd: 3.0,
      realmScaledDelta: rs.delta,
      realmStoneMult: rs.stoneMult,
      mech: hasWard ? "ward" : (vSpec && vSpec.trait === "mirror_pulse" ? "mirror" : spec.mech),
      wardHp: wardVal, maxWardHp: wardVal,
      mirrorTimer: 0,
      blinkCd: (id === "shadow" || id === "trial_heart" || (vSpec && vSpec.trait === "blink_swift")) ? 3.2 : 999,
      x: pos.x, y: pos.y, vx: 0, vy: 0, kx: 0, ky: 0, sx: 1, sy: 1,
      facing: pos.x > (arena.player ? arena.player.x : 520) ? -1 : 1,
      r: isBoss ? 48 : 31,
      hp, maxHp: hp,
      posture: maxPos, maxPosture: maxPos,
      atk: Math.max(8, Math.round(spec.attack * atkScale * climAtkMult * calSpec.atkMult * rs.atkMult)),
      heavy: Math.max(16, Math.round(spec.heavy * atkScale * bossHeavyAmp * climAtkMult * calSpec.atkMult * rs.atkMult)),
      state: "chase",
      timer: 0.65 + Math.random() * 0.65,
      windupDur: (isBoss ? 0.88 : 0.74) * (vSpec && vSpec.windupMult ? vSpec.windupMult : 1.0),
      aimX: 0, aimY: 0,
      attackType: (id === "warden" || id === "sentinel" || id === "trial_thunder") ? "slam" : (id === "serpent" || id === "shadow") ? "shot" : "charge",
      partHp: isBoss ? Math.max(120, Math.round(hp * 0.28)) : 0,
      maxPartHp: isBoss ? Math.max(120, Math.round(hp * 0.28)) : 0,
      weakpointExposed: isBoss,
      partSevered: false,
      flinchCount: 0,
      poiseArmorTimer: 0,
      airborneZ: 0,
      airborneVz: 0,
      wallSplatCd: 0,
      hitFlash: 0,
      swordMarks: 0,
      chillTimer: 0,
      burnTimer: 0
    });
  }

  function spawnDrop(kind, x, y, val = 1) {
    if (isPracticeModeActive() && kind !== "essence") return;
    const canvas = document.getElementById("fx-canvas");
    const pos = clampToPlaza(x, y, canvas.width || 1440, canvas.height || 900);
    arena.drops.push({
      kind, x: pos.x, y: pos.y,
      vx: (Math.random() - 0.5) * 4.4,
      vy: (Math.random() - 0.5) * 3.8,
      val
    });
  }

// ==================== V7.0 MASTER WEBGL2 SCENE RENDERER ====================
// Orchestrates the entire V7.0 visual pipeline:
//   Pass 1 (Reflection FBO): Live animated Gu Changqing, wolves/enemies, companions, spirits
//   Pass 2 (Scene FBO):      Lit courtyard backdrop -> Rain-rippled planar reflections ->
//                            Ground ripples/pools/diegetic floor telegraphs ->
//                            Y-sorted props, Sanctum buildings, enemies, companions,
//                            Verlet scarf + Hero, high-altitude flying swords ->
//                            Living spirits, Feibai blade smears, eye glints, rain & sparks
//   Pass 3 (Post-Process):   Radial space-warp shockwaves, witch-time grade, atmospheric vignette
//   Pass 4 (2D #fx-canvas):  Minimal crisp 4px enemy life threads, quiet serif damage numerals,
//                            Sanctum building hover nameplates, special modes & photo seal.

const V7Renderer = (() => {
  const { sin, cos, atan2, hypot, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  let initialized = false;
  let lastRenderAt = performance.now();

  function ensureInit(w, h) {
    if (!initialized) {
      initialized = V7GL.init();
      // Hide static DOM bg when WebGL2 renders the lit & shockwave-warped scene backdrop directly!
      const bgEl = document.getElementById("stage-bg-img");
      if (initialized && bgEl) bgEl.dataset.v7GlActive = "1";
    }
    if (initialized && V7GL.ready) {
      V7GL.resize(w, h);
    }
    return initialized && V7GL.ready;
  }

  function cellWidth(key, cols, rows, h) {
    const t = V7GL.getTexture(key);
    if (!t || !t.h) return h;
    return h * ((t.w / Math.max(1, cols)) / (t.h / Math.max(1, rows)));
  }

  function resolveBiomeAmbient() {
    if (typeof arena === "undefined" || !arena) return [0.78, 0.86, 0.95, 0.65];
    if (arena.sanctumMode) return [0.95, 0.88, 0.78, 0.55];
    if (arena.stageIdx === 0 || (typeof swordRoom !== "undefined" && swordRoom.rainy)) {
      // Rainy Qinglan temple night: moody cool blue-slate ambient so warm lanterns & azure jade pop!
      return [0.68, 0.79, 0.94, 0.76];
    }
    if (arena.stageIdx === 2) return [0.76, 0.90, 1.00, 0.68];
    if (arena.stageIdx === 3 || arena.bossRush?.active) return [0.96, 0.72, 0.62, 0.72];
    return [0.82, 0.88, 0.94, 0.64];
  }

  function drawSceneBackdrop(worldW, worldH, bgKey) {
    const key = (bgKey && V7GL.getTexture(bgKey)) ? bgKey
      : (V7GL.getTexture("arena_wilderness") ? "arena_wilderness" : null);
    if (!key) return false;
    const t = V7GL.getTexture(key);
    // V8.0 True 2.5D Scrollable Stage Backdrop: sized to cover full world bounds (2400x1400 / 2200x1300) cleanly
    const overscan = 1.06;
    const scale = Math.max(((worldW + 140) * overscan) / t.w, ((worldH + 110) * overscan) / t.h);
    const dw = t.w * scale;
    const dh = t.h * scale;
    V7GL.drawSprite(key, {
      x: worldW * 0.5, y: worldH * 0.5, w: dw, h: dh, px: 0.5, py: 0.5,
      lit: 0.35 // Subtle dynamic light spill onto the actual wet courtyard stones!
    });
    return true;
  }

  function drawContactShadowGL(cx, cy, rx, ry, alpha = 0.62) {
    V7GL.drawDiegeticFloor({
      mode: 4,
      x: cx, y: cy, rx, ry, angle: 0,
      progress: 0, readyFlag: 0, assist: 0,
      r: 0.01, g: 0.025, b: 0.045, a: alpha,
      isSweep: 0
    });
  }

  // Main render entry called from `renderArenaCanvas` whenever WebGL2 is available.
  // Returns `true` if V7 handled the full render (skipping obsolete legacy 2D actor/telegraph code).
  function render(ctx2d, w, h, nowSec) {
    if (!ensureInit(w, h)) return false;

    const nowMs = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastRenderAt) * 0.001));
    lastRenderAt = nowMs;

    V7GL.stepFx(dt);
    V7Vfx.step(dt);
    V7Hud.syncBattleChrome();

    const rm = typeof isReducedMotionActive === "function" && isReducedMotionActive();
    const inPhoto = typeof photoMode !== "undefined" && photoMode.active;

    // 1. Solve V7 dynamic camera + subtle impact shake
    const cam = inPhoto
      ? { x: photoMode.panX || 0, y: photoMode.panY || 0, scale: photoMode.zoom || 1 }
      : V7CombatFeel.solveCamera(w, h, dt);
    const effShake = (!rm && !inPhoto && arena.shake > 0.2) ? Math.min(18, arena.shake) : 0;
    const shakeX = effShake ? (Math.random() - 0.5) * effShake : 0;
    const shakeY = effShake ? (Math.random() - 0.5) * effShake * 0.72 : 0;
    const kickX = (!rm && !inPhoto) ? (arena.camKickX || 0) : 0;
    const kickY = (!rm && !inPhoto) ? (arena.camKickY || 0) : 0;

    // Keep duelControl's screen->world pointer matrix 100% locked to the stable non-shake camera!
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.save();
    ctx2d.translate(w * 0.5 + cam.x, h * 0.5 + cam.y);
    ctx2d.scale(cam.scale, cam.scale);
    ctx2d.translate(-w * 0.5, -h * 0.5);
    const stableTransform = ctx2d.getTransform();
    if (!inPhoto && typeof duelControl !== "undefined" && duelControl.camera) {
      duelControl.camera(stableTransform);
    }
    ctx2d.restore();

    // Apply visual shake & kick to WebGL2 camera
    V7GL.setCamera(cam.x + kickX + shakeX * cam.scale, cam.y + kickY + shakeY * cam.scale, cam.scale);

    // 2. Query threat signals & sample hero + enemies ONCE for both reflections and main pass
    const opp = (!inPhoto || !photoMode.uiHidden) && typeof combatIntent !== "undefined"
      ? combatIntent.describeCounterOpportunities()
      : { signals: [], primary: null, hasImminent: false, hasThreat: false };
    const signals = opp.signals || [];
    arena.lastPerilSignalActive = Boolean(opp.hasImminent || signals.some(s => s.ready));
    if (typeof syncHudEdgeYield === "function") syncHudEdgeYield(w, h);
    const dWeight = typeof combatIntent !== "undefined"
      ? combatIntent.stepDangerBlend(dt, opp.hasImminent)
      : (signals.length ? 1 : 0);

    const onMount = Boolean(arena.mountState?.active);
    const heroSample = (game && arena.player) ? V7Anim.sampleHero(arena.player, dt, nowSec, onMount) : null;
    const enemySamples = new Map();
    for (const e of (arena.enemies || [])) {
      if (e && e.hp > 0 && !e.isTreasure) enemySamples.set(e, V7Anim.sampleEnemy(e, dt, nowSec));
    }

    // 3. Populate dynamic GPU point light pool for this frame (max 12 real-time lights!)
    V7GL.clearLights();
    const amb = resolveBiomeAmbient();
    V7GL.setAmbient(amb[0], amb[1], amb[2], amb[3]);

    const isRainy = Boolean(
      (typeof swordRoom !== "undefined" && swordRoom.rainy) ||
      (!arena.sanctumMode && (arena.stageIdx === 0 || (typeof STAGES !== "undefined" && STAGES[arena.stageIdx]?.particleKind === "rain_mist")))
    );
    const isBloodRain = arena.bossDomain?.weather === "blood_rain";

    // Atmospheric temple lantern / moonlight rim pools (anchored in scrollable world coordinates!)
    const wb = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w, h };
    const worldW = wb.w, worldH = wb.h;
    if (arena.sanctumMode) {
      V7GL.pushLight(worldW * 0.492, worldH * 0.514, 420, 0.52, 0.96, 0.88, 0.56, 1.0);
      V7GL.pushLight(worldW * 0.22, worldH * 0.48, 360, 1.00, 0.72, 0.36, 0.58, 1.0);
      V7GL.pushLight(worldW * 0.76, worldH * 0.40, 360, 1.00, 0.76, 0.42, 0.52, 1.0);
    } else if (arena.stageIdx === 0 || (typeof swordRoom !== "undefined" && swordRoom.rainy)) {
      // Qinglan ruined temple warm corner lanterns + cool overhead moonlight
      V7GL.pushLight(worldW * 0.22, worldH * 0.36, 400, 1.00, 0.68, 0.30, 0.58, 1.2);
      V7GL.pushLight(worldW * 0.78, worldH * 0.38, 380, 1.00, 0.66, 0.28, 0.52, 1.2);
      V7GL.pushLight(worldW * 0.50, worldH * 0.16, 560, 0.58, 0.82, 1.00, 0.45, 1.3);
    }
    // Subtle celadon spirit aura following Gu Changqing
    if (heroSample && arena.player) {
      const pLightCol = arena.player.meditating ? [1.0, 0.86, 0.46]
        : (arena.weaponPosture === "xuanzhong" ? [1.0, 0.70, 0.32] : [0.42, 0.92, 0.86]);
      V7GL.pushLight(arena.player.x, arena.player.y - 24, arena.player.meditating ? 220 : 155,
        pLightCol[0], pLightCol[1], pLightCol[2], arena.player.meditating ? 0.68 : 0.36, 1.1);
    }

    // 4. PASS 1 — Localized Planar Water-Zone Reflection FBO (ONLY composites inside real puddles/ponds!)
    const waterMask = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWaterZonesScreenUV)
      ? V8StageSpace.getWaterZonesScreenUV(w, h, V7GL.getCamMat3())
      : { buf: null, count: 0 };
    const reflAlpha = (!rm && waterMask.count > 0)
      ? ((arena.sanctumMode || isRainy || arena.stageIdx === 2) ? 0.30 : 0.22)
      : 0;
    if (reflAlpha > 0.02) {
      V7GL.beginReflectionPass();
      if (heroSample) {
        const hw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height);
        V7GL.drawSprite(heroSample.sheet, {
          cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
          x: heroSample.x, y: heroSample.floorY + heroSample.liftZ * 0.65,
          w: hw, h: heroSample.height * 0.56,
          px: heroSample.ax, py: 0.04, flipX: heroSample.flipX, flipY: true,
          a: Math.max(0.25, 1 - heroSample.liftZ / 130), lit: 0.35
        });
      }
      for (const [e, es] of enemySamples.entries()) {
        const ew = cellWidth(es.sheet, es.cols, es.rows, es.height);
        V7GL.drawSprite(es.sheet, {
          cols: es.cols, rows: es.rows, frame: es.frame,
          x: es.x, y: es.y + (e.airborneZ || 0) * 0.65,
          w: ew, h: es.height * 0.52,
          px: es.ax, py: 0.05, flipX: es.flipX, flipY: true,
          a: 0.85 * Math.max(0.25, 1 - (e.airborneZ || 0) / 110), lit: 0.35
        });
      }
      V7Vfx.drawLivingSpirits(V7GL, nowSec, true);
    }

    // 5. PASS 2 — Main Lit Scene FBO
    V7GL.beginScenePass();

    // 5a. Lit 2.5D Scrollable Courtyard Backdrop
    const bgKey = (typeof sceneTransitionState !== "undefined" && sceneTransitionState.artKey)
      || (arena.sanctumMode ? "arena_sanctum_hub" : (typeof STAGES !== "undefined" && STAGES[arena.stageIdx]?.bg) || "arena_wilderness");
    const drewBg = drawSceneBackdrop(worldW, worldH, bgKey);
    const bgDom = document.getElementById("stage-bg-img");
    if (bgDom) bgDom.style.opacity = drewBg ? "0" : "1";

    // 5b. Composite Localized Water-Masked Planar Reflections (ZERO ghost reflections on dry land!)
    if (reflAlpha > 0.02) {
      V7GL.compositeReflections(reflAlpha, isRainy ? 1.15 : 0.70, waterMask.buf, waterMask.count);
    }

    // 5c. Ground Water Pools, Fire Zones, Frost Pools, Tribulation Strikes, Qimen/Shanhe Domains, ShockRings, Rifts, Ripples & Aim Reticles
    V7Vfx.drawGroundReactionsAndHazards(V7GL, nowSec, dWeight, rm);
    for (const rp of (arena.ripples || [])) {
      if (rp.alpha <= 0.02) continue;
      const [rr, rg, rb] = V7Vfx.hexToRgb(rp.color || "#99e5db");
      V7GL.drawDiegeticFloor({
        mode: 2, x: rp.x, y: rp.y, rx: Math.max(12, rp.r), ry: Math.max(7, rp.r * 0.54),
        progress: 0.9, liveRatio: 0.92, isSweep: 1.0, r: rr, g: rg, b: rb, a: rp.alpha * 0.65
      });
    }
    if (arena.cloudFlight && arena.cloudFlight.active) {
      V7Vfx.drawCloudFlightPass(V7GL, w, h, nowSec);
    }

    // 5d. Diegetic Floor Telegraphs (ZERO yellow CAD boxes!) + Player Spirit Aim Floor Corridor
    V7Telegraph.drawFloorPass(V7GL, signals);
    V7Telegraph.drawPlayerAimPass(V7GL);

    // 5e. Grounded Loot Drops
    const dropsInCombat = Boolean(arena.enemies && arena.enemies.length > 0 && !arena.sanctumMode);
    for (const d of (arena.drops || [])) {
      const art = (d.kind === "gear" && d.gear) ? d.gear.art
        : d.kind === "herb" ? "item_herb"
        : d.kind === "stone" ? "item_stone"
        : d.kind === "pill" ? "item_pill" : "item_stone";
      const rCol = (d.kind === "gear" && d.gear && typeof RARITIES !== "undefined") ? V7Vfx.hexToRgb(RARITIES[d.gear.rarity]?.color) : [0.55, 0.96, 0.86];
      const sz = dropsInCombat ? 24 : 32;
      V7GL.drawDiegeticFloor({ mode: 2, x: d.x, y: d.y + 6, rx: 16, ry: 9, progress: 0.4, r: rCol[0], g: rCol[1], b: rCol[2], a: dropsInCombat ? 0.35 : 0.62 });
      const dw = cellWidth(art, 1, 1, sz);
      V7GL.drawSprite(art, { x: d.x, y: d.y - 4 + (rm ? 0 : sin(nowSec * 3.5 + d.x) * 2), w: dw, h: sz, px: 0.5, py: 0.5, a: dropsInCombat ? 0.82 : 1.0, rimR: rCol[0], rimG: rCol[1], rimB: rCol[2], rimA: 0.55 });
    }

    // 5f. Y-Sorted World Actors (Props, Sanctum Buildings, Companions, Enemies, Hero + Scarf + Swords)
    const curStance = typeof SWORD_STANCES !== "undefined" ? SWORD_STANCES[arena.stanceIdx]?.id : "orbit";
    const chargingVolley = typeof duelControl !== "undefined" && duelControl.charging;
    const stunnedBoss = (arena.enemies || []).find(e => e.isBoss && e.state === "stun");
    const karmaMode = (game && typeof getKarmaState === "function") ? getKarmaState(game).mode : "neutral";
    const swordTint = (arena.comboCount >= 18 || (arena.player?.zenStacks || 0) > 0) ? "gold"
      : arena.stageElement === "frost" ? "frost"
      : (arena.stageElement === "thunder" || (game && game.school === "talisman")) ? "thunder"
      : (karmaMode === "demonic" && (!game?.cosmetics?.swordAura || game.cosmetics.swordAura === "azure_jade")) ? "crimson"
      : "jade";

    const actors = [
      ...(arena.props || []).map(pr => ({ kind: "prop", y: pr.y + 24, obj: pr })),
      ...(arena.sectDefense && arena.sectDefense.active ? (arena.sectDefense.towers || []).map(tw => ({ kind: "defense_tower", y: tw.y + 26, obj: tw })) : []),
      ...(arena.activeAllies || []).map(al => ({ kind: "ally", y: al.y + 31, obj: al })),
      ...(arena.enemies || []).filter(e => e && e.hp > 0).map(e => ({ kind: "enemy", y: e.y + (e.r || 28) * 0.68, obj: e })),
      ...(heroSample ? [{ kind: "player", y: arena.player.y + 42, obj: arena.player }] : []),
      ...(game && game.pet?.id && arena.petActor && typeof SPIRIT_PETS !== "undefined" && SPIRIT_PETS[game.pet.id] ? [{ kind: "pet", y: arena.petActor.y + 24, obj: arena.petActor }] : []),
      ...(game && arena.coop2P?.active ? [{ kind: "coop2p", y: arena.coop2P.y + 34, obj: arena.coop2P }] : [])
    ].sort((a, b) => a.y - b.y);

    const sanctumOverlays = [];
    const inSanctumRest = Boolean(typeof isSanctumRest === "function" && isSanctumRest());
    const dockHoverKind = (arena && arena._v7HoverPropKind) || null;
    const hoveredInteractive = (inSanctumRest && typeof pickInteractiveProp === "function") ? pickInteractiveProp("hover") : null;

    // V7.2 Sanctum Courtyard Leyline Conduit Glow: visibly channels Spirit Eye qi toward active leyline focus!
    if (inSanctumRest && game && Array.isArray(arena.props)) {
      const leyFocus = game.sanctumLeylineFocus || "cauldron";
      const targetKindMap = {
        cauldron: "sanctum_craft_wing",
        sword_forge: "sanctum_craft_wing",
        scripture_hall: "sanctum_council_hall",
        guard_array: "sanctum_mountain_gate"
      };
      const leyColorMap = {
        cauldron: [1.0, 0.72, 0.32],
        sword_forge: [1.0, 0.56, 0.28],
        scripture_hall: [0.56, 0.94, 0.86],
        guard_array: [0.96, 0.86, 0.44]
      };
      const eyePr = arena.props.find(p0 => p0 && p0.kind === "sanctum_spirit_eye");
      const dstPr = arena.props.find(p0 => p0 && p0.kind === (targetKindMap[leyFocus] || "sanctum_craft_wing"));
      if (eyePr && dstPr) {
        const lc = leyColorMap[leyFocus] || [0.52, 0.96, 0.88];
        const steps = 7;
        for (let i = 1; i < steps; i++) {
          const frac = i / steps;
          const lx = eyePr.x + (dstPr.x - eyePr.x) * frac;
          const ly = eyePr.y + 18 + ((dstPr.y + 18) - (eyePr.y + 18)) * frac;
          const wave = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * sin(nowSec * 3.8 - frac * 5.2), 2);
          V7GL.drawDiegeticFloor({
            mode: 2, x: lx, y: ly, rx: 14 + wave * 6, ry: (14 + wave * 6) * 0.48,
            progress: 0.65, readyFlag: 1.0, isSweep: 0.0, liveRatio: 0.92,
            r: lc[0], g: lc[1], b: lc[2], a: (rm ? 0.28 : 0.42 * wave)
          });
        }
      }
    }

    // Dynamic Sanctum cursor: calm default in peaceful courtyard, crisp pointer over buildings/companions!
    const stageEl = document.getElementById("visual-stage");
    if (stageEl) {
      const nextCur = inSanctumRest ? (hoveredInteractive ? "pointer" : "default") : "crosshair";
      if (stageEl.style.cursor !== nextCur) stageEl.style.cursor = nextCur;
    }

    for (const ac of actors) {
      if (ac.kind === "prop") {
        const pr = ac.obj;
        const isSanctumZone = Boolean(inSanctumRest && typeof V6_SANCTUM_BUILDING_KINDS !== "undefined" && V6_SANCTUM_BUILDING_KINDS.has(pr.kind));
        const isHovered = Boolean(
          hoveredInteractive === pr ||
          (dockHoverKind && pr.kind === dockHoverKind) ||
          (typeof pointer !== "undefined" && hypot(pointer.x - pr.x, (pointer.y - pr.y + (isSanctumZone ? 54 : 16)) * 0.72) <= (pr.r || 36) + (isSanctumZone ? 46 : 22))
        );
        const prDepth = (typeof V8StageSpace !== "undefined" && V8StageSpace.getDepthScale) ? V8StageSpace.getDepthScale(pr.y) : 1.0;
        drawContactShadowGL(pr.x, pr.y + 22, (pr.r || 34) * 1.08 * prDepth, (pr.r || 34) * 0.44 * prDepth, 0.50);

        let artKey = pr.art;
        let sz = 92;
        if (isSanctumZone) {
          sz = pr.kind === "sanctum_mountain_gate" ? 278
            : pr.kind === "sanctum_council_hall" ? 260
            : pr.kind === "sanctum_craft_wing" ? 246
            : pr.kind === "sanctum_friends_veranda" ? 222
            : pr.kind === "sanctum_spirit_eye" ? 194
            : pr.kind === "sanctum_cauldron" || pr.kind === "sanctum_anvil" ? 136
            : pr.kind === "sanctum_jade_desk" || pr.kind === "sanctum_gourd_mat" || pr.kind === "sanctum_scripture_stand" || pr.kind === "sanctum_sandtable" ? 124
            : pr.kind === "sanctum_weapon_rack" || pr.kind === "sanctum_banner_stand" || pr.kind === "sanctum_pet_perch" ? 116
            : 178;
          artKey = (pr.art && V7GL.getTexture(pr.art)) ? pr.art : "world_library";
          const focusNow = Boolean(pr.nearby || isHovered);
          // Progressive Lv.1 -> Lv.5 Architectural & Prop Evolution in Courtyard!
          const bLv = (game && pr.sanctumKey && typeof getSanctumLevel === "function") ? getSanctumLevel(game, pr.sanctumKey) : 1;
          const hasVaultReady = (pr.kind === "sanctum_council_hall" || pr.kind === "sanctum_sandtable") && game?.expeditions && (game.expeditions.bankedStones > 0 || game.expeditions.bankedStars > 0);
          if (pr.kind === "sanctum_spirit_eye") {
            const pulse = 0.55 + 0.18 * sin(nowSec * 2.2);
            const ringR = (pr.r || 48) + 28 + (bLv - 1) * 14;
            V7GL.drawDiegeticFloor({
              mode: 2, x: pr.x, y: pr.y + 22, rx: ringR, ry: ringR * 0.48,
              progress: 0.45 + bLv * 0.1, readyFlag: bLv >= 3 ? 1.0 : 0.0, isSweep: 1.0, liveRatio: 0.92,
              r: 0.44, g: 0.96, b: 0.88, a: (0.30 + bLv * 0.10) * pulse
            });
            // Lv.1..Lv.5 floating lotus spirit lanterns orbiting the pond!
            for (let li = 0; li < Math.min(5, bLv); li++) {
              const la = nowSec * 0.45 + (li * PI * 2) / Math.max(1, bLv);
              const lx = pr.x + cos(la) * (ringR * 0.92);
              const ly = pr.y + 16 + sin(la) * (ringR * 0.46) - 18 - sin(nowSec * 2.4 + li) * 4;
              V7GL.drawDiegeticFloor({ mode: 2, x: lx, y: ly + 18, rx: 14, ry: 7, progress: 0.7, readyFlag: 1, r: 0.62, g: 0.98, b: 0.88, a: 0.55 });
              if (li === 0) V7GL.pushLight(lx, ly, 160 + bLv * 20, 0.50, 0.96, 0.88, 0.36 + bLv * 0.06, 1.2);
            }
          } else if (pr.kind === "sanctum_craft_wing" || pr.kind === "sanctum_cauldron" || pr.kind === "sanctum_anvil") {
            const fLv = (game && typeof getSanctumLevel === "function") ? Math.max(getSanctumLevel(game, "cauldron"), getSanctumLevel(game, "sword_forge")) : 1;
            const hearthPulse = 0.72 + 0.28 * sin(nowSec * 3.4);
            const fCol = fLv >= 4 ? [0.88, 0.56, 1.0] : fLv >= 2 ? [1.0, 0.76, 0.34] : [1.0, 0.58, 0.26];
            V7GL.pushLight(pr.x - 10, pr.y - 32, 185 + fLv * 24, fCol[0], fCol[1], fCol[2], (0.32 + fLv * 0.07) * hearthPulse, 1.2);
          } else if ((pr.kind === "sanctum_council_hall" || pr.kind === "sanctum_scripture_stand" || pr.kind === "sanctum_sandtable") && (bLv >= 2 || hasVaultReady)) {
            V7GL.pushLight(pr.x, pr.y - 44, 200, 0.96, 0.84, 0.48, hasVaultReady ? 0.62 : 0.36, 1.2);
          } else if (pr.kind === "sanctum_mountain_gate") {
            const arrLv = (game && typeof getSanctumLevel === "function") ? getSanctumLevel(game, "guard_array") : 1;
            // Lv.1..Lv.5 Guardian Sword Pylons flanking Mountain Gate!
            const pairs = Math.min(3, Math.ceil(arrLv / 2));
            for (let pi = 0; pi < pairs; pi++) {
              const ox = 112 + pi * 54;
              const oy = 18 + pi * 14;
              V7GL.drawDiegeticFloor({ mode: 2, x: pr.x - ox, y: pr.y + oy, rx: 18, ry: 9, progress: 0.75, readyFlag: 1, r: 0.98, g: 0.84, b: 0.44, a: 0.56 });
              V7GL.drawDiegeticFloor({ mode: 2, x: pr.x + ox, y: pr.y + oy, rx: 18, ry: 9, progress: 0.75, readyFlag: 1, r: 0.98, g: 0.84, b: 0.44, a: 0.56 });
            }
            if (game && game.sanctumGateBanner) {
              const bCol = game.sanctumGateBanner === "bulwark" ? [0.46, 0.94, 0.84] : game.sanctumGateBanner === "breaker" ? [1.0, 0.62, 0.34] : [1.0, 0.88, 0.44];
              V7GL.pushLight(pr.x + 86, pr.y - 54, 155, bCol[0], bCol[1], bCol[2], 0.58, 1.2);
            }
          } else if (pr.kind === "sanctum_banner_stand" && game && game.sanctumGateBanner) {
            const bCol = game.sanctumGateBanner === "bulwark" ? [0.46, 0.94, 0.84] : game.sanctumGateBanner === "breaker" ? [1.0, 0.62, 0.34] : [1.0, 0.88, 0.44];
            V7GL.drawDiegeticFloor({ mode: 2, x: pr.x, y: pr.y + 18, rx: 44, ry: 22, progress: 0.82, readyFlag: 1, r: bCol[0], g: bCol[1], b: bCol[2], a: 0.72 });
            V7GL.pushLight(pr.x, pr.y - 46, 155, bCol[0], bCol[1], bCol[2], 0.58, 1.2);
          }

          // Ground selection halo & warm illumination when hovered or approached in Sanctum!
          if (focusNow) {
            V7GL.drawDiegeticFloor({
              mode: 2, x: pr.x, y: pr.y + 22, rx: (pr.r || 50) + 46, ry: ((pr.r || 50) + 46) * 0.48,
              progress: 0.85, readyFlag: 1.0, isSweep: 1.0, liveRatio: 0.90,
              r: 0.52, g: 0.96, b: 0.88, a: 0.88
            });
            V7GL.pushLight(pr.x, pr.y - 48, 250, 0.96, 0.84, 0.52, 0.64, 1.3);
          } else {
            // Subtle calm golden ground plinth shimmer so all 6 courtyard facilities read as interactive!
            V7GL.drawDiegeticFloor({
              mode: 2, x: pr.x, y: pr.y + 22, rx: (pr.r || 48) + 28, ry: ((pr.r || 48) + 28) * 0.48,
              progress: 0.35, readyFlag: 0.0, isSweep: 1.0, liveRatio: 0.92,
              r: 0.88, g: 0.76, b: 0.52, a: 0.28
            });
          }
          // Always show sleek architectural plaque in Sanctum rest (expands with subtitle & [点击/E] on hover/nearby!)
          sanctumOverlays.push({ pr, yOff: -sz * 0.88 - 8, focus: focusNow, isSanctumZone: true });
        } else if (pr.art && pr.art.startsWith("actor_")) {
          const facing = (game && arena.player && arena.player.x < pr.x) ? -1 : 1;
          const comp = V7Anim.sampleCompanion(pr.art, pr.x, pr.y + 24, facing, arena.sanctumMode ? 128 : 146, nowSec, false, false, pr.kind === "npc_ward" && !pr.rescued);
          const cw = cellWidth(comp.sheet, comp.cols, comp.rows, comp.height);
          const focusNpc = Boolean(pr.nearby || isHovered);
          if (inSanctumRest && focusNpc) {
            V7GL.drawDiegeticFloor({
              mode: 2, x: pr.x, y: pr.y + 24, rx: 46, ry: 22,
              progress: 0.85, readyFlag: 1.0, isSweep: 1.0, liveRatio: 0.90,
              r: 0.56, g: 0.96, b: 0.88, a: 0.82
            });
          }
          V7GL.drawSprite(comp.sheet, {
            cols: comp.cols, rows: comp.rows, frame: comp.frame,
            x: comp.x, y: comp.y, w: cw, h: comp.height, px: comp.ax, py: comp.ay,
            flipX: comp.flipX,
            rimR: focusNpc ? 0.96 : 0.70, rimG: focusNpc ? 0.92 : 0.94, rimB: focusNpc ? 0.68 : 0.92,
            rimA: (pr.kind === "shen_rescue_talk" || focusNpc) ? 0.82 : 0.42
          });
          if (pr.kind === "shen_rescue_talk" || inSanctumRest || focusNpc) {
            sanctumOverlays.push({ pr, yOff: -124, focus: focusNpc, diamondOnly: pr.kind === "shen_rescue_talk", isNpc: true });
          }
          continue;
        } else if (pr.kind === "branch_portal") {
          artKey = pr.portalArt || "portal_golden_lantern"; sz = 136;
          sanctumOverlays.push({ pr, yOff: -98, focus: pr.nearby || isHovered });
        } else if (pr.kind === "sect_core") {
          artKey = V7GL.getTexture("world_defense_core_altar") ? "world_defense_core_altar" : "prop_guardian_sword_pylon"; sz = 136;
        } else if (pr.kind === "field_merchant_stall") {
          artKey = V7GL.getTexture("world_prop_field_merchant") ? "world_prop_field_merchant" : "world_bazaar"; sz = 126;
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -82, focus: pr.nearby || isHovered });
        } else if (pr.kind === "immortal_spring") {
          artKey = V7GL.getTexture("world_prop_immortal_spring") ? "world_prop_immortal_spring" : "prop_bagua_secret_gate"; sz = 124;
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -72, focus: pr.nearby || isHovered });
        } else if (pr.kind === "blood_altar" || pr.kind === "spire_wager_altar") {
          artKey = V7GL.getTexture("world_prop_blood_altar") ? "world_prop_blood_altar" : "icon_blade"; sz = 118;
          V7GL.drawDiegeticFloor({ mode: 2, x: pr.x, y: pr.y + 20, rx: 46, ry: 23, progress: 0.72, r: 1.0, g: 0.36, b: 0.34, a: 0.52 });
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -78, focus: pr.nearby || isHovered });
        } else if (pr.kind === "search_cache" || pr.kind === "field_traveler_altar" || pr.kind === "shrine_relic_table") {
          artKey = V7GL.getTexture("world_prop_search_cache") ? "world_prop_search_cache" : "lotus_pedestal_shrine"; sz = 104;
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -66, focus: pr.nearby || isHovered });
        } else if (pr.kind === "rough_jade") {
          artKey = "world_rough_jade"; sz = 92;
        } else if (pr.kind === "frost_crystal") {
          artKey = V7GL.getTexture("world_prop_frost_crystal") ? "world_prop_frost_crystal" : pr.art; sz = 106;
          V7GL.pushLight(pr.x, pr.y - 16, 130, 0.52, 0.94, 1.0, 0.45, 1.2);
        } else if (pr.kind === "fire_brazier") {
          artKey = V7GL.getTexture("world_furnace") ? "world_furnace" : pr.art; sz = 104;
          V7GL.pushLight(pr.x, pr.y - 18, 140, 1.0, 0.54, 0.22, 0.55, 1.2);
        } else if (pr.kind === "elem_stele") {
          artKey = V7GL.getTexture("world_prop_bagua_secret_gate") ? "world_prop_bagua_secret_gate" : pr.art; sz = 108;
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -74, focus: pr.nearby || isHovered });
        } else if (pr.kind === "ravine_zipline") {
          artKey = V7GL.getTexture("world_prop_guardian_sword_pylon") ? "world_prop_guardian_sword_pylon" : pr.art; sz = 112;
          V7GL.drawDiegeticFloor({ mode: 2, x: pr.x, y: pr.y + 20, rx: 42, ry: 21, progress: 0.78, readyFlag: 1.0, isSweep: 1.0, liveRatio: 0.90, r: 0.48, g: 0.98, b: 0.90, a: 0.65 });
          if (pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -76, focus: true });
        } else if (pr.kind === "sword_remnant") {
          artKey = V7GL.getTexture("world_prop_sword_remnant") ? "world_prop_sword_remnant" : pr.art; sz = 120;
          const resPulse = 0.55 + 0.35 * sin(nowSec * 3.8 + (pr.resonanceCharge || 0) * 0.2);
          const charged = (pr.resonanceCharge || 0) >= 3;
          V7GL.drawDiegeticFloor({
            mode: 2, x: pr.x, y: pr.y + 20, rx: charged ? 72 : 54, ry: (charged ? 72 : 54) * 0.52,
            progress: clamp((pr.resonanceCharge || 0) / 5, 0.2, 1.0), readyFlag: charged ? 1.0 : 0.0,
            r: 1.0, g: 0.86, b: 0.44, a: 0.48 * resPulse
          });
          V7GL.pushLight(pr.x, pr.y - 32, charged ? 185 : 130, 1.0, 0.86, 0.44, charged ? 0.72 : 0.38, 1.2);
        } else if (pr.kind === "ward_pylon") {
          artKey = V7GL.getTexture("world_prop_ward_pylon") ? "world_prop_ward_pylon" : pr.art; sz = 128;
          const linkedBoss = (arena.enemies || []).find(e => e && e.hp > 0 && (e.isBoss || e.isDummy));
          if (linkedBoss) {
            const mx = (pr.x + linkedBoss.x) * 0.5;
            const my = (pr.y - 46 + linkedBoss.y - 28) * 0.5 - 18 + sin(nowSec * 6.5) * 6;
            V7GL.drawRibbon([
              { x: pr.x, y: pr.y - 46, halfW: 2.2, r: 1.0, g: 0.86, b: 0.42, a: 0.85 },
              { x: mx, y: my, halfW: 4.0, r: 1.0, g: 0.96, b: 0.74, a: 0.95 },
              { x: linkedBoss.x, y: linkedBoss.y - 28, halfW: 2.2, r: 1.0, g: 0.86, b: 0.42, a: 0.85 }
            ], 1, "add");
          }
          V7GL.drawDiegeticFloor({ mode: 2, x: pr.x, y: pr.y + 20, rx: 48, ry: 24, progress: 0.85, readyFlag: 1.0, r: 1.0, g: 0.82, b: 0.38, a: 0.65 });
          V7GL.pushLight(pr.x, pr.y - 42, 165, 1.0, 0.84, 0.40, 0.66, 1.2);
        } else if (pr.kind === "past_life_sword_stele") {
          // V9.0 Cross-Life Past-Life Sword Mound Stele (`前世遗剑碑`) from v9_mounts_sheet frame 3!
          const steleH = 158 * prDepth;
          const focusStele = Boolean(pr.nearby || isHovered);
          V7GL.drawDiegeticFloor({
            mode: 2, x: pr.x, y: pr.y + 20, rx: 56, ry: 27,
            progress: 0.72, readyFlag: focusStele ? 1.0 : 0.2, isSweep: 1.0, liveRatio: 0.92,
            r: 0.54, g: 0.96, b: 0.88, a: focusStele ? 0.82 : 0.44
          });
          V7GL.pushLight(pr.x, pr.y - 46, 185, 0.58, 0.96, 0.88, 0.56, 1.25);
          if (V7GL.getTexture("v9_mounts_sheet")) {
            const stW = cellWidth("v9_mounts_sheet", 2, 2, steleH);
            V7GL.drawSprite("v9_mounts_sheet", {
              cols: 2, rows: 2, frame: 3,
              x: pr.x, y: pr.y + 24, w: stW, h: steleH, px: 0.5, py: 0.92,
              a: pr.used ? 0.60 : 1.0,
              rimR: 0.62, rimG: 0.98, rimB: 0.90, rimA: focusStele ? 0.88 : 0.48
            });
            if (!dropsInCombat || focusStele) sanctumOverlays.push({ pr, yOff: -steleH * 0.88, focus: focusStele });
            continue;
          }
          artKey = "world_prop_sword_remnant"; sz = 128;
          if (!dropsInCombat || focusStele) sanctumOverlays.push({ pr, yOff: -96, focus: focusStele });
        } else if (pr.kind === "vanguard_banner") {
          artKey = V7GL.getTexture("world_prop_vanguard_banner") ? "world_prop_vanguard_banner" : "world_prop_ward_pylon"; sz = 140;
          // Crimson-violet formation command tethers linking banner to all live vanguard soldiers!
          for (const foe of (arena.enemies || [])) {
            if (!foe || foe.hp <= 0 || foe.isTreasure || foe.isDummy) continue;
            const mx = (pr.x + foe.x) * 0.5;
            const my = (pr.y - 68 + foe.y - 22) * 0.5 - 14 + sin(nowSec * 5.5 + foe.x * 0.02) * 5;
            V7GL.drawRibbon([
              { x: pr.x, y: pr.y - 68, halfW: 1.6, r: 0.92, g: 0.34, b: 0.42, a: 0.78 },
              { x: mx, y: my, halfW: 3.0, r: 0.86, g: 0.50, b: 0.96, a: 0.88 },
              { x: foe.x, y: foe.y - 22, halfW: 1.6, r: 0.92, g: 0.34, b: 0.42, a: 0.78 }
            ], 1, "add");
          }
          V7GL.drawDiegeticFloor({ mode: 2, x: pr.x, y: pr.y + 20, rx: 52, ry: 26, progress: 0.85, readyFlag: 1.0, r: 0.92, g: 0.36, b: 0.48, a: 0.66 });
          V7GL.pushLight(pr.x, pr.y - 64, 175, 0.88, 0.44, 0.92, 0.68, 1.3);
        }

        if (artKey && V7GL.getTexture(artKey)) {
          const scaledSz = sz * prDepth;
          const pw = cellWidth(artKey, 1, 1, scaledSz);
          V7GL.drawSprite(artKey, {
            x: pr.x, y: pr.y + 24, w: pw, h: scaledSz, px: 0.5, py: 0.92,
            a: pr.used ? 0.55 : 1.0,
            flashA: (pr.hitFlash || 0) > 0 ? 0.85 : 0,
            rimR: (pr.nearby || isHovered) ? 0.96 : 0.65, rimG: (pr.nearby || isHovered) ? 0.88 : 0.78, rimB: 0.62,
            rimA: (pr.nearby || isHovered) ? 0.70 : 0.22
          });
        }
      } else if (ac.kind === "defense_tower") {
        const tw = ac.obj;
        const docId = (game && game.sanctumDefenseDoctrine) || "sword_rain";
        const tc = docId === "xuanwu_rock" ? [0.96, 0.82, 0.44] : docId === "thunder_bond" ? [0.76, 0.56, 1.0] : [0.44, 0.96, 0.86];
        const firing = (tw.cd || 0) > 0.75;
        drawContactShadowGL(tw.x, tw.y + 24, 42, 18, 0.54);
        V7GL.drawDiegeticFloor({
          mode: 2, x: tw.x, y: tw.y + 22, rx: 46, ry: 22,
          progress: firing ? 0.95 : 0.45, readyFlag: firing ? 1.0 : 0.0, isSweep: 1.0, liveRatio: 0.90,
          r: tc[0], g: tc[1], b: tc[2], a: firing ? 0.82 : 0.44
        });
        const tArt = V7GL.getTexture("world_defense_sword_tower") ? "world_defense_sword_tower" : "prop_guardian_sword_pylon";
        const tSz = 162;
        const twW = cellWidth(tArt, 1, 1, tSz);
        V7GL.drawSprite(tArt, {
          x: tw.x, y: tw.y + 24, w: twW, h: tSz, px: 0.5, py: 0.92,
          flashR: tc[0], flashG: tc[1], flashB: tc[2], flashA: firing ? 0.35 : 0,
          rimR: tc[0], rimG: tc[1], rimB: tc[2], rimA: firing ? 0.85 : 0.42
        });
        V7GL.pushLight(tw.x, tw.y - 84, firing ? 185 : 120, tc[0], tc[1], tc[2], firing ? 0.72 : 0.34, 1.2);
      } else if (ac.kind === "pet" && game && game.pet?.id && typeof SPIRIT_PETS !== "undefined" && SPIRIT_PETS[game.pet.id]) {
        // V9.0 Living Y-Sorted Multi-Frame Spirit Pet Entity (`arena.petActor` — ZERO teleporting shoulder sticker!)
        const pa = ac.obj;
        const sp = SPIRIT_PETS[game.pet.id];
        const petLv = Math.max(1, Math.min(5, Math.floor(Number(game.pet.level) || 1)));
        const ps = V7Anim.samplePet(sp.id, pa, petLv, nowSec);
        const [prR, prG, prB] = V7Vfx.hexToRgb(sp.color || "#70ffe6");
        const shRad = (ps.isAerial ? 18 : 24) * ps.depthScale * (petLv >= 5 ? 1.12 : 1.0);
        drawContactShadowGL(ps.x, ps.shadowY, shRad, shRad * 0.45, ps.isAerial ? 0.36 : 0.54);
        if (petLv >= 5 || (pa.dharmaBoost || 0) > 0) {
          V7GL.drawDiegeticFloor({
            mode: 2, x: ps.x, y: ps.shadowY, rx: shRad * 1.55, ry: shRad * 0.72,
            progress: 0.78, readyFlag: (pa.dharmaBoost || 0) > 0 ? 1.0 : 0.25, isSweep: 1.0, liveRatio: 0.92,
            r: prR, g: prG, b: prB, a: (pa.dharmaBoost || 0) > 0 ? 0.78 : 0.38
          });
          V7GL.pushLight(ps.x, ps.y - 16, (pa.dharmaBoost || 0) > 0 ? 190 : 120, prR, prG, prB, (pa.dharmaBoost || 0) > 0 ? 0.68 : 0.32, 1.2);
        }
        const petW = cellWidth(ps.sheet, ps.cols, ps.rows, ps.height);
        V7GL.drawSprite(ps.sheet, {
          cols: ps.cols, rows: ps.rows, frame: ps.frame,
          x: ps.x, y: ps.y, w: petW, h: ps.height, px: ps.ax, py: ps.ay,
          flipX: ps.flipX,
          flashR: 1.0, flashG: 0.96, flashB: 0.84, flashA: pa.animState === "attack" ? 0.22 : 0,
          rimR: prR, rimG: prG, rimB: prB, rimA: petLv >= 3 ? 0.72 : 0.48
        });
      } else if (ac.kind === "ally" || ac.kind === "coop2p") {
        const al = ac.obj;
        const artKey = ac.kind === "coop2p" ? ((typeof PLAYABLE_COMPANIONS !== "undefined" && PLAYABLE_COMPANIONS[al.partnerId]?.sprite) || "actor_shen") : al.art;
        const comp = V7Anim.sampleCompanion(artKey, al.x, al.y + 32, al.facing || 1, 140, nowSec, (al.atkCd || 0) > 0.8 || (al.slashCd || 0) > 0, hypot(al.vx || 0, al.vy || 0) > 0.25, false);
        drawContactShadowGL(al.x, al.y + 32, 32, 14, 0.55);
        // Spirit-link tether between hero and active companion
        if (arena.player && !al.downed) {
          const [ar, ag, ab] = V7Vfx.hexToRgb(al.color || "#70ffe6");
          V7GL.drawRibbon([
            { x: arena.player.x, y: arena.player.y - 10, halfW: 1.5, r: 1.0, g: 0.90, b: 0.58, a: 0.55 },
            { x: (arena.player.x + al.x) * 0.5, y: (arena.player.y + al.y) * 0.5 - 12 + sin(nowSec * 12) * 5, halfW: 2.6, r: ar, g: ag, b: ab, a: 0.72 },
            { x: al.x, y: al.y - 10, halfW: 1.5, r: ar, g: ag, b: ab, a: 0.55 }
          ], 1, "add");
        }
        const cw = cellWidth(comp.sheet, comp.cols, comp.rows, comp.height);
        V7GL.drawSprite(comp.sheet, {
          cols: comp.cols, rows: comp.rows, frame: comp.frame,
          x: comp.x, y: comp.y, w: cw, h: comp.height, px: comp.ax, py: comp.ay,
          flipX: comp.flipX, a: al.downed ? 0.55 : 1.0,
          flashA: (al.hitFlash || 0) > 0 ? 0.85 : 0,
          rimR: 0.50, rimG: 0.96, rimB: 0.90, rimA: 0.55
        });
      } else if (ac.kind === "enemy") {
        const e = ac.obj;
        // V7.3 Dedicated Golden Treasure Spirit (`聚宝金灵`) — bespoke RGBA sprite + hourglass escape ring!
        if (e.isTreasure) {
          const hop = rm ? 0 : Math.abs(sin(nowSec * 9.5)) * 12;
          const escProg = clamp(1 - (e.timer || 0) / Math.max(1, e.maxTimer || 11.5), 0, 1);
          drawContactShadowGL(e.x, e.y + 20, 30 * (1 - hop / 60), 13 * (1 - hop / 60), 0.54);
          V7GL.drawDiegeticFloor({
            mode: 2, x: e.x, y: e.y + 18, rx: 42, ry: 22,
            progress: escProg, readyFlag: escProg > 0.72 ? 1.0 : 0.2,
            r: 1.0, g: 0.86, b: 0.34, a: 0.78
          });
          const tKey = V7GL.getTexture("world_prop_treasure_spirit") ? "world_prop_treasure_spirit" : "item_jade";
          const th = 76;
          const tw = cellWidth(tKey, 1, 1, th);
          V7GL.drawSprite(tKey, {
            x: e.x, y: e.y + 18 - hop, w: tw, h: th, px: 0.5, py: 0.88,
            flipX: (e.facing || 1) < 0,
            flashR: 1, flashG: 0.98, flashB: 0.82, flashA: (e.hitFlash || 0) > 0 ? 0.88 : 0,
            rimR: 1.0, rimG: 0.90, rimB: 0.44, rimA: 0.85
          });
          V7GL.pushLight(e.x, e.y - 12, 145, 1.0, 0.88, 0.42, 0.65, 1.3);
          continue;
        }
        const es = enemySamples.get(e);
        if (!es) continue;
        const lift = e.airborneZ || 0;
        const shScale = Math.max(0.42, 1 - lift / 135);
        drawContactShadowGL(e.x, e.y + (e.r || 28) * 0.68, (e.r || 28) * 1.15 * shScale, (e.r || 28) * 0.46 * shScale, 0.58 * shScale);
        if (e.state === "stun") {
          V7GL.drawDiegeticFloor({ mode: 2, x: e.x, y: e.y + (e.r || 28) * 0.62, rx: (e.r || 28) + 22, ry: ((e.r || 28) + 22) * 0.54, progress: 0.8, readyFlag: 1, r: 1.0, g: 0.88, b: 0.46, a: 0.72 });
        }
        // Hex-Chanter violet tether & Flank-Assassin blink target marker
        if (e.tacticalRole === "hex_chanter" && e.hexLinkTarget && e.hexLinkTarget.hp > 0) {
          V7GL.drawRibbon([
            { x: e.x, y: e.y - 24, halfW: 1.8, r: 0.86, g: 0.48, b: 1.0, a: 0.82 },
            { x: (e.x + e.hexLinkTarget.x) * 0.5, y: (e.y + e.hexLinkTarget.y) * 0.5 - 30 + sin(nowSec * 9) * 5, halfW: 3.2, r: 0.94, g: 0.66, b: 1.0, a: 0.92 },
            { x: e.hexLinkTarget.x, y: e.hexLinkTarget.y - 24, halfW: 1.8, r: 0.86, g: 0.48, b: 1.0, a: 0.82 }
          ], 1, "add");
        }
        if (e.tacticalRole === "flank_assassin" && (e.flankTelegraph || 0) > 0 && Number.isFinite(e.flankTargetX)) {
          V7GL.drawRibbon([
            { x: e.x, y: e.y - 16, halfW: 1.4, r: 1.0, g: 0.34, b: 0.42, a: 0.78 },
            { x: e.flankTargetX, y: e.flankTargetY - 12, halfW: 2.6, r: 1.0, g: 0.46, b: 0.50, a: 0.92 }
          ], 1, "add");
          V7Vfx.drawArcRibbon(V7GL, e.flankTargetX, e.flankTargetY + 12, 28, 13, 0, PI * 2, 2.4, 1.0, 0.36, 0.42, 0.90, 14, "add");
        }
        // Elemental Vault Barrier Ring (`五行元素护障`)
        if (e.elemBarrier) {
          const bc = e.elemBarrier === "frost" ? [0.54, 0.94, 1.0] : [1.0, 0.52, 0.24];
          V7Vfx.drawArcRibbon(V7GL, e.x, e.y - 12 - lift, (e.r || 30) + 12, ((e.r || 30) + 12) * 0.78, 0, PI * 2, 3.0, bc[0], bc[1], bc[2], 0.82, 16, "add");
        }
        const ew = cellWidth(es.sheet, es.cols, es.rows, es.height);
        V7GL.drawSprite(es.sheet, {
          cols: es.cols, rows: es.rows, frame: es.frame,
          x: es.x, y: es.y, w: ew, h: es.height,
          px: es.ax, py: es.ay, flipX: es.flipX,
          r: es.tint[0], g: es.tint[1], b: es.tint[2], a: es.tint[3],
          flashR: 1.0, flashG: 0.96, flashB: 0.86, flashA: es.hitFlash,
          rimR: es.rim[0], rimG: es.rim[1], rimB: es.rim[2], rimA: es.rim[3]
        });
        // Directional Frontline Iron Shield Arc (`架盾妖卫`)
        if ((e.frontShieldHp || 0) > 0) {
          const sf = Number.isFinite(e.shieldFacing) ? e.shieldFacing : ((e.facing || 1) >= 0 ? 0 : PI);
          const shPct = clamp(e.frontShieldHp / Math.max(1, e.maxFrontShieldHp || e.frontShieldHp), 0.25, 1);
          V7Vfx.drawArcRibbon(V7GL, e.x, e.y - 10 - lift, (e.r || 30) + 13, ((e.r || 30) + 13) * 0.78, sf - 1.12, sf + 1.12, 4.4 * shPct + 1.4, 1.0, 0.78, 0.34, 0.92, 10, "add");
          V7Vfx.drawArcRibbon(V7GL, e.x, e.y - 10 - lift, (e.r || 30) + 15, ((e.r || 30) + 15) * 0.78, sf - 0.82, sf + 0.82, 1.6, 1.0, 0.98, 0.86, 0.85, 8, "add");
        }
        // Hexagonal Golden Ward Barrier (`护山金钟`)
        if ((e.wardHp || 0) > 0) {
          const wr = (e.r || 36) + 16;
          const hexPts = [];
          for (let hIdx = 0; hIdx <= 6; hIdx++) {
            const ha = nowSec * 0.8 + (hIdx * PI) / 3;
            hexPts.push({ x: e.x + cos(ha) * wr, y: e.y - 14 - lift + sin(ha) * wr * 0.68, halfW: 2.8, r: 1.0, g: 0.86, b: 0.42, a: 0.88 });
          }
          V7GL.drawRibbon(hexPts, 1, "add");
        }
        // Cloud Mirror Counter Emblem (`铜镜反震`)
        if ((e.mirrorTimer || 0) > 0 && V7GL.getTexture("relic_cloud_mirror")) {
          const mFace = e.facing !== undefined ? e.facing : -1;
          V7GL.drawSprite("relic_cloud_mirror", {
            x: e.x + mFace * 34, y: e.y - 22 - lift, w: 46, h: 46, px: 0.5, py: 0.5,
            rot: nowSec * 5.0, a: 0.92, rimR: 1.0, rimG: 0.90, rimB: 0.52, rimA: 0.85
          });
        }
        // Boss Weakpoint Core Reticle (`本命妖丹破核准星`)
        if (!inPhoto && e.isBoss && !e.isTitan && !e.partSevered && (e.partHp || 0) > 0 && (e.weakpointExposed || e.state === "windup" || e.state === "stun" || e.enraged)) {
          const isH = arena.weaponPosture === "xuanzhong";
          const wc = isH ? [1.0, 0.40, 0.36] : [1.0, 0.84, 0.42];
          V7Vfx.drawArcRibbon(V7GL, e.x, e.y - 38 - lift, 18, 18, 0, PI * 2, 2.0, wc[0], wc[1], wc[2], 0.88, 14, "add");
          for (let q = 0; q < 4; q++) {
            const qa = -nowSec * 3.2 + q * PI * 0.5;
            V7GL.drawRibbon([
              { x: e.x + cos(qa) * 12, y: e.y - 38 - lift + sin(qa) * 12, halfW: 1.6, r: wc[0], g: wc[1], b: wc[2], a: 0.92 },
              { x: e.x + cos(qa) * 25, y: e.y - 38 - lift + sin(qa) * 25, halfW: 1.0, r: 1, g: 0.96, b: 0.84, a: 0.85 }
            ], 1, "add");
          }
        }
        // Inner Demon 8 Orbiting Mirror Swords & Parry Stance Ring (`太虚心魔镜像`)
        if (e.isInnerDemon) {
          const dc = e.demonPosture === "xuanzhong" ? [1.0, 0.82, 0.38] : [0.82, 0.56, 1.0];
          for (let ms = 0; ms < 8; ms++) {
            const ma = (e.swordOrbitAng || nowSec * 4) + (ms * PI * 2) / 8;
            const mx = e.x + cos(ma) * 76, my = e.y - 24 + sin(ma) * 42;
            const dir = ma + PI * 0.5;
            V7GL.drawRibbon([
              { x: mx - cos(dir) * 16, y: my - sin(dir) * 16, halfW: 0.8, r: dc[0], g: dc[1], b: dc[2], a: 0.6 },
              { x: mx, y: my, halfW: 3.8, r: 0.98, g: 0.96, b: 1.0, a: 0.96 },
              { x: mx + cos(dir) * 18, y: my + sin(dir) * 18, halfW: 0.5, r: dc[0], g: dc[1], b: dc[2], a: 0.95 }
            ], 0, "add");
          }
          if ((e.demonParryTimer || 0) > 0) {
            V7Vfx.drawArcRibbon(V7GL, e.x, e.y + 8, (e.r || 46) + 26, ((e.r || 46) + 26) * 0.56, 0, PI * 2, 3.6, 0.88, 0.68, 1.0, 0.94, 20, "add");
          }
        }
        // Colossal Titan 3 Independently Lockable Parts & Forehead Eye Sweeping Laser (`太古烛龙`)
        if (e.isTitan && e.titanParts && typeof getTitanPartWorldPos === "function") {
          for (const pk of ["left_claw", "brow_eye", "right_halberd"]) {
            const pt = e.titanParts[pk];
            if (!pt || pt.broken) continue;
            const wp = getTitanPartWorldPos(e, pk);
            const isLk = arena.lockedTitanPart === pk;
            const tc = isLk ? [0.46, 1.0, 0.90] : (pk === "brow_eye" ? [1.0, 0.88, 0.50] : [1.0, 0.62, 0.28]);
            V7Vfx.drawArcRibbon(V7GL, wp.x, wp.y, isLk ? 28 : 21, isLk ? 28 : 21, 0, PI * 2, isLk ? 3.2 : 2.0, tc[0], tc[1], tc[2], 0.92, 16, "add");
          }
          if ((e.laserSweepTimer || 0) > 0) {
            const eyePos = getTitanPartWorldPos(e, "brow_eye");
            const lx2 = eyePos.x + cos(e.laserAng || PI) * 780;
            const ly2 = eyePos.y + sin(e.laserAng || PI) * 520;
            V7GL.drawRibbon([
              { x: eyePos.x, y: eyePos.y, halfW: 14, r: 1.0, g: 0.34, b: 0.28, a: 0.92 },
              { x: lx2, y: ly2, halfW: 18, r: 1.0, g: 0.42, b: 0.30, a: 0.82 }
            ], 0, "add");
            V7GL.drawRibbon([
              { x: eyePos.x, y: eyePos.y, halfW: 5, r: 1.0, g: 0.98, b: 0.86, a: 0.98 },
              { x: lx2, y: ly2, halfW: 6, r: 1.0, g: 0.94, b: 0.72, a: 0.94 }
            ], 0, "add");
          }
        }
      } else if (ac.kind === "player" && heroSample) {
        const p = ac.obj;
        const perilDim = dWeight > 0.4;
        // Back-layer high-altitude flying swords
        if (!(curStance === "giant" && !chargingVolley && !stunnedBoss)) {
          V7Vfx.drawFlyingSwordsLayer(V7GL, "back", swordTint, nowSec, perilDim);
        }
        // Jade Decoys (`闪避残影剑分身`)
        for (const dc of (arena.jadeDecoys || [])) {
          const dw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height);
          V7GL.drawSprite(heroSample.sheet, {
            cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
            x: dc.x, y: dc.y + 34, w: dw, h: heroSample.height,
            px: heroSample.ax, py: heroSample.ay, flipX: dc.facing < 0,
            r: 0.42, g: 0.98, b: 0.90, a: 0.58 * clamp((dc.life || 0) / 0.35, 0.2, 1), lit: 0.2, blend: "add"
          });
        }
        // Soul Dharma Avatars (`镇妖魂印·妖王法相`)
        for (const sa of (arena.soulAvatars || [])) {
          const sf = sin(clamp(sa.t || 0, 0, 1) * PI);
          if (sf > 0.03 && sa.art && V7GL.getTexture(sa.art)) {
            const sh = 178 + (sa.t || 0) * 24;
            const sw = cellWidth(sa.art, 1, 1, sh);
            V7GL.drawSprite(sa.art, {
              x: sa.x, y: sa.y - 16 - (sa.t || 0) * 14, w: sw, h: sh, px: 0.5, py: 0.65,
              flipX: sa.facing < 0, a: 0.78 * sf, lit: 0.15, blend: "add",
              rimR: 1.0, rimG: 0.84, rimB: 0.46, rimA: 0.90
            });
          }
        }
        // Astral Giant Dharma Form (`法天象地`) towering translucent silhouette behind hero
        if (arena.astralForm && arena.astralForm.active) {
          const af = arena.astralForm;
          const acCol = af.mode === "demonic" ? [1.0, 0.38, 0.44] : [0.56, 0.98, 0.90];
          const aw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height * 2.05);
          V7GL.drawSprite(heroSample.sheet, {
            cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
            x: heroSample.x, y: heroSample.y + 12, w: aw, h: heroSample.height * 2.05,
            px: heroSample.ax, py: heroSample.ay, flipX: heroSample.flipX,
            r: acCol[0], g: acCol[1], b: acCol[2], a: 0.44, lit: 0.1, blend: "add"
          });
          V7GL.pushLight(p.x, p.y - 80, 260, acCol[0], acCol[1], acCol[2], 0.75, 1.3);
        }
        // Mythic Mount (`山海灵骑`) carrying hero — dedicated v9_mounts_sheet (Qilin=0, Qingluan=1, Baize=2)!
        if (onMount && arena.mountState) {
          const mId = arena.mountState.mountId || "qilin";
          const hasV9Mounts = Boolean(V7GL.getTexture("v9_mounts_sheet"));
          if (hasV9Mounts) {
            const mFrame = mId === "qingluan" ? 1 : mId === "baize" ? 2 : 0;
            const mh = 128 * (heroSample.depthScale || 1.0);
            const mw = cellWidth("v9_mounts_sheet", 2, 2, mh);
            const mCol = mId === "qingluan" ? [0.46, 0.98, 0.88] : mId === "baize" ? [0.64, 0.92, 1.0] : [1.0, 0.78, 0.36];
            V7GL.drawSprite("v9_mounts_sheet", {
              cols: 2, rows: 2, frame: mFrame,
              x: p.x, y: p.y + 30 - heroSample.liftZ, w: mw, h: mh, px: 0.5, py: 0.84,
              flipX: p.facing < 0, rimR: mCol[0], rimG: mCol[1], rimB: mCol[2], rimA: 0.85
            });
            V7GL.pushLight(p.x, p.y + 12, 175, mCol[0], mCol[1], mCol[2], 0.60, 1.2);
          } else {
            const mSpec = (typeof MYTHIC_MOUNTS !== "undefined" && MYTHIC_MOUNTS[mId]) || null;
            const mKey = (mSpec && mSpec.art && V7GL.getTexture(mSpec.art)) ? mSpec.art : (V7GL.getTexture("mount_ink_qilin") ? "mount_ink_qilin" : "pet_fox");
            if (V7GL.getTexture(mKey)) {
              const mh = 118;
              const mw = cellWidth(mKey, 1, 1, mh);
              V7GL.drawSprite(mKey, {
                x: p.x, y: p.y + 26 - heroSample.liftZ, w: mw, h: mh, px: 0.5, py: 0.82,
                flipX: p.facing < 0, rimR: 1.0, rimG: 0.84, rimB: 0.42, rimA: 0.85
              });
            }
          }
        }
        // Sanqing Tri-Clones (`一气化三清`) flanking hero
        if (arena.sanqingState && arena.sanqingState.active) {
          const cw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height * 0.94);
          const offsets = [
            { dx: -56, dy: -10, col: [0.44, 0.98, 0.90] },
            { dx:  56, dy: -10, col: [0.84, 0.62, 1.00] }
          ];
          for (const ofst of offsets) {
            V7GL.drawSprite(heroSample.sheet, {
              cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
              x: heroSample.x + ofst.dx, y: heroSample.y + ofst.dy, w: cw, h: heroSample.height * 0.94,
              px: heroSample.ax, py: heroSample.ay, flipX: heroSample.flipX,
              r: ofst.col[0], g: ofst.col[1], b: ofst.col[2], a: 0.68, lit: 0.2, blend: "add"
            });
          }
        }
        // Dash afterimages (crisp translucent cyan silhouettes)
        for (let i = 0; !rm && i < (p.afterimages || []).length; i += Math.max(1, Math.ceil(p.afterimages.length / 4))) {
          const af = p.afterimages[i];
          if (hypot(p.x - af.x, p.y - af.y) > 14) {
            const aw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height);
            V7GL.drawSprite(heroSample.sheet, {
              cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
              x: af.x, y: af.y + 34, w: aw, h: heroSample.height,
              px: heroSample.ax, py: heroSample.ay, flipX: af.facing < 0,
              r: 0.45, g: 0.96, b: 0.92, a: af.a * 0.42, lit: 0.2, blend: "add"
            });
          }
        }
        // Grounded shadow + invulnerability / posture / shield rim on floor (depth-scaled!)
        const pDepth = heroSample.depthScale || 1.0;
        const shScale = Math.max(0.45, 1 - heroSample.liftZ / 150) * pDepth;
        drawContactShadowGL(p.x, p.y + 34, 38 * shScale, 14 * shScale, 0.62 * Math.min(1, shScale));
        if (p.invuln > 0) {
          V7GL.drawDiegeticFloor({ mode: 2, x: p.x, y: p.y + 34, rx: 42, ry: 18, progress: 0.9, readyFlag: 1, isSweep: 1, liveRatio: 0.92, r: 0.54, g: 1.0, b: 0.92, a: 0.85 });
        } else if (arena.weaponPosture === "xuanzhong" || (p.hyperArmorTimer || 0) > 0) {
          V7GL.drawDiegeticFloor({ mode: 2, x: p.x, y: p.y + 34, rx: 40, ry: 16, progress: 0.7, isSweep: 1, liveRatio: 0.9, r: 1.0, g: 0.72, b: 0.30, a: 0.74 });
        } else if ((p.shieldHp || 0) > 0) {
          V7Vfx.drawArcRibbon(V7GL, p.x, p.y + 24, 44, 21, 0, PI * 2, 2.2, 1.0, 0.88, 0.52, 0.72, 16, "add");
        }

        // Flowing Verlet Celadon Scarf trailing smoothly from Gu Changqing's shoulder!
        V7Vfx.drawHeroScarf(V7GL, heroSample);

        // Animated Lit Gu Changqing Sprite!
        const hw = cellWidth(heroSample.sheet, heroSample.cols, heroSample.rows, heroSample.height);
        const rimCol = p.invuln > 0 ? [0.55, 1.0, 0.94, 0.96]
          : (arena.weaponPosture === "xuanzhong" ? [1.0, 0.76, 0.36, 0.82] : [0.46, 0.94, 0.88, 0.56]);
        V7GL.drawSprite(heroSample.sheet, {
          cols: heroSample.cols, rows: heroSample.rows, frame: heroSample.frame,
          x: heroSample.x, y: heroSample.y, w: hw, h: heroSample.height,
          px: heroSample.ax, py: heroSample.ay, flipX: heroSample.flipX,
          flashR: 1.0, flashG: 0.95, flashB: 0.85, flashA: heroSample.hitFlash,
          rimR: rimCol[0], rimG: rimCol[1], rimB: rimCol[2], rimA: rimCol[3]
        });

        // V8.0 Dynamic Hand-Socket Weapon Sprite (Greatsword / Dragon Spear / Wind Chakram!)
        if (heroSample.weaponSocket && heroSample.weaponSocket.visible && V7GL.getTexture("v8_weapons_sheet")) {
          const ws = heroSample.weaponSocket;
          const wRim = ws.frame === 1 ? [1.0, 0.78, 0.34] : ws.frame === 2 ? [1.0, 0.90, 0.56] : [0.78, 0.58, 1.0];
          V7GL.drawSprite("v8_weapons_sheet", {
            cols: 2, rows: 2, frame: ws.frame,
            x: ws.x, y: ws.y, w: ws.size, h: ws.size,
            px: ws.frame === 3 ? 0.5 : 0.24, py: 0.5,
            rot: ws.rot,
            rimR: wRim[0], rimG: wRim[1], rimB: wRim[2], rimA: 0.72
          });
        }

        // Golden-Armored Pill Acolyte Guardian (`金甲丹童`)
        if (arena.pillAcolyte && arena.pillAcolyte.active && V7GL.getTexture("actor_golden_pill_acolyte")) {
          const pa = arena.pillAcolyte;
          const paBob = rm ? 0 : sin(nowSec * 6.0) * 5;
          const paw = cellWidth("actor_golden_pill_acolyte", 1, 1, 76);
          V7GL.drawSprite("actor_golden_pill_acolyte", {
            x: pa.x, y: pa.y + paBob, w: paw, h: 76, px: 0.5, py: 0.6, flipX: pa.facing < 0,
            rimR: 1.0, rimG: 0.86, rimB: 0.44, rimA: 0.80
          });
        }

        // Front-layer active striking flying swords (V9.0 Spirit Pet is now rendered as its own Y-sorted world actor!)
        if (!(curStance === "giant" && !chargingVolley && !stunnedBoss)) {
          V7Vfx.drawFlyingSwordsLayer(V7GL, "front", swordTint, nowSec, perilDim);
        }
      }
    }

    // 5g. Projectiles (GPU glowing ribbons & orbs)
    for (const pr of (arena.projectiles || [])) {
      const [cr, cg, cb] = V7Vfx.hexToRgb(pr.color || (pr.friendly ? "#70ffe6" : "#ff5e57"));
      const ang = pr.ang || atan2(pr.vy || 0, pr.vx || 1);
      const len = pr.kind === "crescent" || pr.kind === "twin_x" ? (pr.r || 42) * 1.15 : (pr.r || 16) * 2.1;
      if (pr.kind === "crescent" || pr.kind === "twin_x") {
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          const a = ang + (u - 0.5) * 1.9;
          pts.push({ x: pr.x + cos(a) * (pr.r || 42) * 0.78, y: pr.y + sin(a) * (pr.r || 42) * 0.58, halfW: 9.5 * sin(u * PI), r: cr, g: cg, b: cb, a: 0.95 });
        }
        V7GL.drawRibbon(pts, 0, "add");
      } else {
        V7GL.drawRibbon([
          { x: pr.x - cos(ang) * len, y: pr.y - sin(ang) * len, halfW: 1.0, r: cr, g: cg, b: cb, a: 0.1 },
          { x: pr.x, y: pr.y, halfW: (pr.r || 14) * 0.72, r: cr, g: cg, b: cb, a: 0.98 },
          { x: pr.x + cos(ang) * (pr.r || 14) * 0.5, y: pr.y + sin(ang) * (pr.r || 14) * 0.5, halfW: 1.5, r: 1, g: 1, b: 0.96, a: 1.0 }
        ], 0, "add");
      }
      V7GL.pushLight(pr.x, pr.y, (pr.r || 20) * 3.4, cr, cg, cb, 0.52, 1.1);
    }

    // 5h. Living Animated Spirits (Flapping Crane + Swimming Koi), 18-Segment Ink Dragon, Feibai Blade Smears & Foreground Combat VFX!
    V7Vfx.drawLivingSpirits(V7GL, nowSec, false);
    V7Vfx.drawSpiritDragons(V7GL, nowSec);
    V7Vfx.drawBladeSmears(V7GL, dWeight);
    V7Vfx.drawForegroundCombatFx(V7GL, nowSec, dWeight);

    // 5i. Diegetic Eye/Blade Glint Stars right over telegraphing enemies!
    V7Telegraph.drawGlintPass(V7GL, signals, enemySamples, nowSec);

    // 5j. GPU Rain Streaks & Sparks (spanning full scrollable worldW x worldH!)
    V7Vfx.drawWeatherAndSparks(V7GL, worldW, worldH, nowSec, isRainy || isBloodRain, isBloodRain, dWeight);

    // 5k. V8.0 Foreground Parallax Occlusion Layer (1.14x parallax with proximity alpha-fade!)
    if (arena.sanctumMode && V7GL.getTexture("world_sanctum_fg_eaves")) {
      V7GL.drawSprite("world_sanctum_fg_eaves", {
        x: worldW * 0.5, y: worldH * 0.5, w: worldW + 40, h: worldH + 30, px: 0.5, py: 0.5,
        a: (typeof isSanctumDefenseState === "function" && isSanctumDefenseState()) ? 0.35 : 0.72,
        lit: 0.25
      });
    }
    if (!rm && typeof V8StageSpace !== "undefined" && V8StageSpace.getForegroundOccluders && V7GL.getTexture("v8_fg_canopy_sheet")) {
      const occluders = V8StageSpace.getForegroundOccluders(worldW, worldH);
      const invScale = 1 / Math.max(0.25, cam.scale || 1);
      const camCenterX = w * 0.5 - cam.x * invScale;
      const camCenterY = h * 0.5 - cam.y * invScale;
      for (const fg of occluders) {
        const pFactor = (fg.parallax || 1.14) - 1.0;
        const drawX = fg.x + (fg.x - camCenterX) * pFactor;
        const drawY = fg.y + (fg.y - camCenterY) * pFactor;
        const distP = arena.player ? hypot(arena.player.x - drawX, arena.player.y - drawY) : 999;
        const fade = distP < 210 ? (0.26 + 0.62 * clamp((distP - 70) / 140, 0, 1)) : 0.88;
        V7GL.drawSprite("v8_fg_canopy_sheet", {
          cols: 2, rows: 2, frame: fg.frame,
          x: drawX, y: drawY, w: fg.size, h: fg.size,
          px: 0.5, py: 0.5, flipX: Boolean(fg.flipX),
          a: fade, lit: 0.30
        });
      }
    }

    // 6. PASS 3 — Post-Process Composite (Radial Shockwave Refraction + Witch-Time + Subtle Vignette)
    const flashCol = arena.flashColor ? V7Vfx.hexToRgb(arena.flashColor) : [1, 0.94, 0.80];
    const flashA = (!rm && arena.flash > 0.01) ? Math.min(arena.flash, signals.length ? 0.09 : 0.24) : 0;
    V7GL.endFrameAndPost({
      witchAmt: clamp((arena.witchTime || 0) * 0.85, 0, 0.72),
      vignette: arena.sanctumMode ? 0.20 : 0.30,
      flashAlpha: flashA,
      flashCol
    });

    // 7. PASS 4 — Lightweight Transparent 2D Overlay (#fx-canvas)
    // Draws ONLY crisp serif floats, minimal 4px enemy life threads, Sanctum building hover tags,
    // lightning/beams/special-mode vectors, and optional Assist/First-Time whisper!
    ctx2d.save();
    ctx2d.setTransform(stableTransform);

    // Lightning chains & sweeping boss beams (crisp vector bolts)
    if (arena.lightnings && arena.lightnings.length) {
      ctx2d.save();
      ctx2d.globalCompositeOperation = "lighter";
      for (const ln of arena.lightnings) {
        ctx2d.globalAlpha = Math.max(0, 1 - (ln.t || 0));
        ctx2d.strokeStyle = ln.color || "#d69eff";
        ctx2d.lineWidth = 2.8;
        ctx2d.beginPath();
        ctx2d.moveTo(ln.x1, ln.y1);
        ctx2d.lineTo((ln.x1 + ln.x2) * 0.5 + sin(nowSec * 90 + ln.x1) * 14, (ln.y1 + ln.y2) * 0.5 + cos(nowSec * 80 + ln.y1) * 12);
        ctx2d.lineTo(ln.x2, ln.y2);
        ctx2d.stroke();
      }
      ctx2d.restore();
    }
    if (arena.bossBeams && arena.bossBeams.length) {
      for (const bm of arena.bossBeams) {
        ctx2d.save();
        ctx2d.translate(bm.x, bm.y);
        ctx2d.rotate(bm.t < 0 ? bm.startAng : bm.curAng);
        ctx2d.strokeStyle = bm.t < 0 ? "rgba(255, 110, 100, 0.58)" : (bm.color || "#ff6b6b");
        ctx2d.lineWidth = bm.t < 0 ? 2.2 : 14;
        ctx2d.beginPath(); ctx2d.moveTo(0, 0); ctx2d.lineTo(bm.len, 0); ctx2d.stroke();
        if (bm.t >= 0) {
          ctx2d.strokeStyle = "#fff8e8"; ctx2d.lineWidth = 4;
          ctx2d.beginPath(); ctx2d.moveTo(0, 0); ctx2d.lineTo(bm.len * 0.9, 0); ctx2d.stroke();
        }
        ctx2d.restore();
      }
    }
    // Sanctum / Portal / Shen crisp architectural plaques (drawn directly in screen space — never dropped!)
    ctx2d.restore();
    if (typeof frameNameplates !== "undefined" && Array.isArray(frameNameplates)) frameNameplates.length = 0;

    // Gentle living Sanctum atmosphere: drifting peach-blossom petals & warm lantern fireflies
    if (inSanctumRest && !rm) {
      ctx2d.save();
      for (let i = 0; i < 16; i++) {
        const seed = i * 137.5;
        const fx = ((seed * 11 + nowSec * (14 + (i % 4) * 5)) % (w + 60)) - 30;
        const fy = ((seed * 7 + nowSec * (9 + (i % 3) * 4) + sin(nowSec * 1.4 + i) * 24) % (h - 90)) + 20;
        const alpha = 0.25 + 0.30 * (0.5 + 0.5 * sin(nowSec * 2.2 + i * 1.7));
        if (i % 3 === 0) {
          // Warm firefly mote
          ctx2d.fillStyle = `rgba(255, 228, 148, ${alpha.toFixed(2)})`;
          ctx2d.beginPath();
          ctx2d.arc(fx, fy, 2.2, 0, PI * 2);
          ctx2d.fill();
        } else {
          // Soft drifting blossom petal
          ctx2d.save();
          ctx2d.translate(fx, fy);
          ctx2d.rotate(nowSec * 0.9 + i);
          ctx2d.fillStyle = `rgba(255, 206, 224, ${(alpha * 0.85).toFixed(2)})`;
          ctx2d.beginPath();
          ctx2d.ellipse(0, 0, 4.2, 2.1, 0, 0, PI * 2);
          ctx2d.fill();
          ctx2d.restore();
        }
      }
      ctx2d.restore();
    }

    if (sanctumOverlays.length && !(inPhoto && photoMode.uiHidden)) {
      ctx2d.save();
      ctx2d.textAlign = "center";
      ctx2d.textBaseline = "middle";
      // Draw unfocused plaques first, focused plaque on top so hover label is never occluded
      sanctumOverlays.sort((a, b) => Number(Boolean(a.focus)) - Number(Boolean(b.focus)));
      for (const ov of sanctumOverlays) {
        const pr = ov.pr;
        const pt = stableTransform.transformPoint({ x: pr.x, y: pr.y + ov.yOff });
        if (ov.diamondOnly) {
          const sy = pt.y + (rm ? 0 : sin(nowSec * 3.1) * 3.5);
          ctx2d.save();
          ctx2d.translate(pt.x, sy);
          ctx2d.fillStyle = "rgba(6, 20, 29, 0.80)";
          ctx2d.beginPath(); ctx2d.moveTo(0, -10); ctx2d.lineTo(8, 0); ctx2d.lineTo(0, 10); ctx2d.lineTo(-8, 0); ctx2d.closePath(); ctx2d.fill();
          ctx2d.fillStyle = ov.focus ? "#fff5d6" : "#e2c393";
          ctx2d.beginPath(); ctx2d.moveTo(0, -6.5); ctx2d.lineTo(5.2, 0); ctx2d.lineTo(0, 6.5); ctx2d.lineTo(-5.2, 0); ctx2d.closePath(); ctx2d.fill();
          ctx2d.restore();
          continue;
        }
        if (!pr.name) continue;
        const title = ov.focus ? pr.name : pr.name.replace(/\s*·\s*.*$/, "");
        const showSub = Boolean(ov.focus && pr.badge);
        const subText = showSub ? pr.badge : "";
        const hintTag = ov.focus ? "点击 / E" : "";

        ctx2d.font = `${ov.focus ? "700 13.5px" : "600 12.5px"} "Noto Serif SC", "Songti SC", Georgia, serif`;
        const titleW = ctx2d.measureText(title).width;
        let subW = 0;
        if (showSub) {
          ctx2d.font = '500 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          subW = ctx2d.measureText(subText).width;
        }
        const hintW = hintTag ? 52 : 0;
        const boxW = Math.max(titleW + hintW + 24, subW + 22);
        const boxH = showSub ? 40 : 25;
        const bx = clamp(pt.x, boxW * 0.5 + 10, w - boxW * 0.5 - 10);
        const by = clamp(pt.y - (ov.focus ? 6 : 0), boxH * 0.5 + 56, h - 98);

        ctx2d.fillStyle = ov.focus ? "rgba(8, 24, 34, 0.92)" : "rgba(7, 17, 25, 0.76)";
        ctx2d.strokeStyle = ov.focus ? "rgba(130, 244, 226, 0.85)" : "rgba(224, 194, 138, 0.44)";
        ctx2d.lineWidth = ov.focus ? 1.5 : 1.0;
        ctx2d.beginPath();
        if (ctx2d.roundRect) ctx2d.roundRect(bx - boxW * 0.5, by - boxH * 0.5, boxW, boxH, 5);
        else ctx2d.rect(bx - boxW * 0.5, by - boxH * 0.5, boxW, boxH);
        ctx2d.fill();
        ctx2d.stroke();

        // Title line
        const titleY = showSub ? by - 8 : by + 0.5;
        const titleX = hintTag ? bx - hintW * 0.5 + 2 : bx;
        ctx2d.font = `${ov.focus ? "700 13.5px" : "600 12.5px"} "Noto Serif SC", "Songti SC", Georgia, serif`;
        ctx2d.fillStyle = ov.focus ? "#fff6dc" : "#ead7b0";
        ctx2d.fillText(title, titleX, titleY);

        // Crisp [点击 / E] key pill on focused plaque
        if (hintTag) {
          const hx = bx + boxW * 0.5 - 29;
          ctx2d.fillStyle = "rgba(74, 210, 184, 0.22)";
          ctx2d.strokeStyle = "rgba(130, 244, 226, 0.65)";
          ctx2d.lineWidth = 0.9;
          ctx2d.beginPath();
          if (ctx2d.roundRect) ctx2d.roundRect(hx - 23, titleY - 8.5, 46, 17, 3);
          else ctx2d.rect(hx - 23, titleY - 8.5, 46, 17);
          ctx2d.fill();
          ctx2d.stroke();
          ctx2d.font = '600 9.5px "PingFang SC", sans-serif';
          ctx2d.fillStyle = "#9effec";
          ctx2d.fillText(hintTag, hx, titleY + 0.5);
        }

        // Subtitle line when focused
        if (showSub) {
          ctx2d.font = '500 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx2d.fillStyle = "#9ee8dc";
          ctx2d.fillText(subText, bx, by + 10);
        }
      }
      ctx2d.restore();
    }

    // Screen-space crisp typography: minimal enemy & destructible prop life threads, quiet serif floats, Qimen/Titan tags, optional Assist whisper!
    V7Hud.drawEnemyLifeThreads2D(ctx2d, arena.enemies, stableTransform, w, h, arena.props);
    V7Hud.drawQuietFloats2D(ctx2d, arena.floats, stableTransform);
    V7Telegraph.drawAssistOverlay2D(ctx2d, signals, stableTransform, w, h);

    // Subtle Qimen gate seal & locked Titan part label in crisp screen-space serif
    if (!(inPhoto && photoMode.uiHidden)) {
      if (arena.qimenArray && arena.qimenArray.active && arena.qimenArray.gate) {
        const qa = arena.qimenArray;
        const qp = stableTransform.transformPoint({ x: qa.x, y: qa.y + qa.r * 0.60 + 18 });
        ctx2d.save();
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";
        ctx2d.font = '700 11.5px "Noto Serif SC", "Songti SC", serif';
        ctx2d.strokeStyle = "rgba(6, 12, 16, 0.88)";
        ctx2d.lineWidth = 3;
        const qTxt = `${qa.gate.name} · ${qa.gate.sub || ""}`.replace(/\s*·\s*$/, "");
        ctx2d.strokeText(qTxt, qp.x, qp.y);
        ctx2d.fillStyle = qa.gate.color || "#ffe28a";
        ctx2d.fillText(qTxt, qp.x, qp.y);
        ctx2d.restore();
      }
      const titanFoe = (arena.enemies || []).find(e => e && e.hp > 0 && e.isTitan && e.titanParts);
      if (titanFoe && arena.lockedTitanPart && titanFoe.titanParts[arena.lockedTitanPart] && !titanFoe.titanParts[arena.lockedTitanPart].broken && typeof getTitanPartWorldPos === "function") {
        const ptObj = titanFoe.titanParts[arena.lockedTitanPart];
        const wp = getTitanPartWorldPos(titanFoe, arena.lockedTitanPart);
        const sp = stableTransform.transformPoint({ x: wp.x, y: wp.y - 34 });
        ctx2d.save();
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";
        ctx2d.font = '700 12px "Noto Serif SC", "Songti SC", serif';
        ctx2d.strokeStyle = "rgba(6, 12, 16, 0.88)";
        ctx2d.lineWidth = 3;
        ctx2d.strokeText(ptObj.name, sp.x, sp.y);
        ctx2d.fillStyle = "#70ffe6";
        ctx2d.fillText(ptObj.name, sp.x, sp.y);
        ctx2d.restore();
      }
    }

    // V7.2 Sect Defense Top Spirit-Vein Core Status Bar (visible during 3-wave defense!)
    if (arena.sectDefense && arena.sectDefense.active) {
      const sd = arena.sectDefense;
      const pct = Math.max(0, Math.min(1, (sd.coreHp || 0) / Math.max(1, sd.maxCoreHp || 1)));
      const remainFoes = (arena.enemies || []).filter(e => e && e.hp > 0 && !e.isDummy && !e.isTreasure).length;
      const docNameMap = { sword_rain: "飞剑星雨阵", xuanwu_rock: "玄武磐石阵", thunder_bond: "紫霄雷链阵" };
      const docTitle = docNameMap[(game && game.sanctumDefenseDoctrine) || "sword_rain"] || "护山剑阵";
      const barW = Math.min(440, w - 180);
      const bx = (w - barW) * 0.5;
      const by = 56;
      ctx2d.save();
      ctx2d.fillStyle = "rgba(8, 20, 30, 0.86)";
      ctx2d.strokeStyle = sd.coreHitFlash > 0 ? "rgba(255, 118, 108, 0.92)" : "rgba(224, 194, 136, 0.58)";
      ctx2d.lineWidth = 1.4;
      ctx2d.beginPath();
      if (ctx2d.roundRect) ctx2d.roundRect(bx - 14, by - 22, barW + 28, 52, 8);
      else ctx2d.rect(bx - 14, by - 22, barW + 28, 52);
      ctx2d.fill();
      ctx2d.stroke();
      ctx2d.font = '700 12.5px "Noto Serif SC", "Songti SC", serif';
      ctx2d.fillStyle = "#ffe8b4";
      ctx2d.textAlign = "left";
      ctx2d.textBaseline = "middle";
      ctx2d.fillText(`护山灵脉中枢 · 第 ${sd.wave}/${sd.maxWaves} 波`, bx, by - 7);
      ctx2d.textAlign = "right";
      ctx2d.font = '600 11px "PingFang SC", sans-serif';
      ctx2d.fillStyle = "#9cf4e6";
      ctx2d.fillText(`${docTitle} · 剩余妖敌 ${remainFoes} · 灵脉 ${Math.ceil(sd.coreHp)}/${sd.maxCoreHp}`, bx + barW, by - 7);
      // Core HP gauge
      ctx2d.fillStyle = "rgba(18, 36, 48, 0.92)";
      ctx2d.fillRect(bx, by + 9, barW, 10);
      const grad = ctx2d.createLinearGradient(bx, 0, bx + barW, 0);
      if (pct > 0.45) { grad.addColorStop(0, "#46c8b6"); grad.addColorStop(1, "#9effea"); }
      else { grad.addColorStop(0, "#d64e44"); grad.addColorStop(1, "#ffaa68"); }
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(bx, by + 9, barW * pct, 10);
      ctx2d.strokeStyle = "rgba(255, 240, 200, 0.35)";
      ctx2d.lineWidth = 1;
      ctx2d.strokeRect(bx, by + 9, barW, 10);
      ctx2d.restore();
    }

    // Low-HP crimson pulse vignette
    if (game && typeof getCombatStats === "function") {
      const stV = getCombatStats(game);
      if (game.hp > 0 && game.hp / Math.max(1, stV.maxHp) < 0.32) {
        const pulse = rm ? 0.16 : (0.14 + 0.08 * sin(nowSec * 5.2));
        const g = ctx2d.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, `rgba(175, 22, 26, ${pulse.toFixed(3)})`);
        ctx2d.fillStyle = g;
        ctx2d.fillRect(0, 0, w, h);
      }
    }

    return true;
  }

  return {
    render,
    get ready() { return initialized && V7GL.ready; }
  };
})();

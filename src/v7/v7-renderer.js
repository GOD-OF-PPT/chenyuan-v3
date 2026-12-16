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

  function drawSceneBackdrop(w, h, bgKey) {
    const key = (bgKey && V7GL.getTexture(bgKey)) ? bgKey
      : (V7GL.getTexture("arena_wilderness") ? "arena_wilderness" : null);
    if (!key) return false;
    const t = V7GL.getTexture(key);
    // Cover-fit image cleanly inside screen with small overscan so camera pan/shake never exposes borders!
    const overscan = 1.09;
    const scale = Math.max((w * overscan) / t.w, (h * overscan) / t.h);
    const dw = t.w * scale;
    const dh = t.h * scale;
    V7GL.drawSprite(key, {
      x: w * 0.5, y: h * 0.5, w: dw, h: dh, px: 0.5, py: 0.5,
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
      if (e && e.hp > 0) enemySamples.set(e, V7Anim.sampleEnemy(e, dt, nowSec));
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

    // Atmospheric temple lantern / moonlight rim pools
    if (arena.sanctumMode) {
      V7GL.pushLight(w * 0.50, h * 0.44, 340, 0.52, 0.96, 0.88, 0.52, 1.0);
      V7GL.pushLight(w * 0.22, h * 0.42, 260, 1.00, 0.72, 0.36, 0.55, 1.0);
      V7GL.pushLight(w * 0.78, h * 0.42, 260, 1.00, 0.76, 0.42, 0.50, 1.0);
    } else if (arena.stageIdx === 0 || (typeof swordRoom !== "undefined" && swordRoom.rainy)) {
      // Qinglan ruined temple warm corner lanterns + cool overhead moonlight
      V7GL.pushLight(w * 0.20, h * 0.34, 320, 1.00, 0.68, 0.30, 0.58, 1.2);
      V7GL.pushLight(w * 0.82, h * 0.36, 300, 1.00, 0.66, 0.28, 0.52, 1.2);
      V7GL.pushLight(w * 0.50, h * 0.14, 480, 0.58, 0.82, 1.00, 0.45, 1.3);
    }
    // Subtle celadon spirit aura following Gu Changqing
    if (heroSample && arena.player) {
      const pLightCol = arena.player.meditating ? [1.0, 0.86, 0.46]
        : (arena.weaponPosture === "xuanzhong" ? [1.0, 0.70, 0.32] : [0.42, 0.92, 0.86]);
      V7GL.pushLight(arena.player.x, arena.player.y - 24, arena.player.meditating ? 220 : 155,
        pLightCol[0], pLightCol[1], pLightCol[2], arena.player.meditating ? 0.68 : 0.36, 1.1);
    }

    // 4. PASS 1 — Planar Wet-Stone Reflection FBO (flips animated hero, wolves, spirits vertically!)
    const reflAlpha = (arena.sanctumMode || isRainy || arena.stageIdx === 2 || arena.stageIdx === 4) ? 0.26 : 0.14;
    if (!rm && reflAlpha > 0.02) {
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

    // 5a. Lit Courtyard Backdrop
    const bgKey = (typeof sceneTransitionState !== "undefined" && sceneTransitionState.artKey)
      || (arena.sanctumMode ? "arena_sanctum_hub" : (typeof STAGES !== "undefined" && STAGES[arena.stageIdx]?.bg) || "arena_wilderness");
    const drewBg = drawSceneBackdrop(w, h, bgKey);
    const bgDom = document.getElementById("stage-bg-img");
    if (bgDom) bgDom.style.opacity = drewBg ? "0" : "1";

    // 5b. Composite Animated Rain-Rippled Planar Reflections onto Wet Stones!
    if (!rm && reflAlpha > 0.02) {
      V7GL.compositeReflections(reflAlpha, isRainy ? 1.15 : 0.65);
    }

    // 5c. Ground Water Pools, Fire Zones, Frost Pools & Ripples (all GPU diegeticFloor)
    for (const wp of (arena.waterPools || [])) {
      const col = wp.electroTimer > 0 ? [0.74, 0.48, 1.0] : wp.frozenTimer > 0 ? [0.68, 0.94, 1.0] : [0.22, 0.72, 0.86];
      V7GL.drawDiegeticFloor({ mode: 2, x: wp.x, y: wp.y, rx: wp.r, ry: wp.r * 0.56, progress: 0.5, r: col[0], g: col[1], b: col[2], a: 0.45 });
    }
    for (const fz of (arena.fireZones || [])) {
      V7GL.drawDiegeticFloor({ mode: 2, x: fz.x, y: fz.y, rx: fz.r, ry: fz.r * 0.56, progress: 0.75, r: 1.0, g: 0.46, b: 0.16, a: 0.62 });
      V7GL.pushLight(fz.x, fz.y, fz.r * 1.4, 1.0, 0.48, 0.18, 0.65, 1.2);
    }
    for (const fp of (arena.frostPools || [])) {
      V7GL.drawDiegeticFloor({ mode: 2, x: fp.x, y: fp.y, rx: fp.r, ry: fp.r * 0.56, progress: 0.55, r: 0.52, g: 0.92, b: 1.0, a: 0.56 });
    }
    for (const z of (arena.zones || [])) {
      V7GL.drawDiegeticFloor({ mode: 2, x: z.x, y: z.y + 16, rx: z.r, ry: z.r * 0.56, progress: 0.5, r: 0.45, g: 0.96, b: 0.86, a: 0.58 });
    }
    for (const rp of (arena.ripples || [])) {
      if (rp.alpha <= 0.02) continue;
      const [rr, rg, rb] = V7Vfx.hexToRgb(rp.color || "#99e5db");
      V7GL.drawDiegeticFloor({
        mode: 2, x: rp.x, y: rp.y, rx: Math.max(12, rp.r), ry: Math.max(7, rp.r * 0.54),
        progress: 0.9, liveRatio: 0.92, isSweep: 1.0, r: rr, g: rg, b: rb, a: rp.alpha * 0.65
      });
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
    const swordTint = (arena.comboCount >= 18 || (arena.player?.zenStacks || 0) > 0) ? "gold"
      : arena.stageElement === "frost" ? "frost"
      : (arena.stageElement === "thunder" || (game && game.school === "talisman")) ? "thunder" : "jade";

    const actors = [
      ...(arena.props || []).map(pr => ({ kind: "prop", y: pr.y + 24, obj: pr })),
      ...(arena.sectDefense && arena.sectDefense.active ? (arena.sectDefense.towers || []).map(tw => ({ kind: "defense_tower", y: tw.y + 26, obj: tw })) : []),
      ...(arena.activeAllies || []).map(al => ({ kind: "ally", y: al.y + 31, obj: al })),
      ...(arena.enemies || []).filter(e => e && e.hp > 0).map(e => ({ kind: "enemy", y: e.y + (e.r || 28) * 0.68, obj: e })),
      ...(heroSample ? [{ kind: "player", y: arena.player.y + 42, obj: arena.player }] : []),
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
        drawContactShadowGL(pr.x, pr.y + 22, (pr.r || 34) * 1.08, (pr.r || 34) * 0.44, 0.50);

        let artKey = pr.art;
        let sz = 92;
        if (isSanctumZone) {
          sz = pr.kind === "sanctum_mountain_gate" ? 272
            : pr.kind === "sanctum_council_hall" ? 256
            : pr.kind === "sanctum_craft_wing" ? 242
            : pr.kind === "sanctum_friends_veranda" ? 216
            : pr.kind === "sanctum_spirit_eye" ? 188
            : 178;
          artKey = (pr.art && V7GL.getTexture(pr.art)) ? pr.art : "world_library";
          const focusNow = Boolean(pr.nearby || isHovered);
          // Progressive Architectural Growth Aura: buildings visibly shine brighter as Lv.1 -> Lv.5!
          const bLv = (game && pr.sanctumKey && typeof getSanctumLevel === "function") ? getSanctumLevel(game, pr.sanctumKey) : 1;
          const hasVaultReady = pr.kind === "sanctum_council_hall" && game?.expeditions && (game.expeditions.bankedStones > 0 || game.expeditions.bankedStars > 0);
          if (pr.kind === "sanctum_spirit_eye") {
            const pulse = 0.55 + 0.18 * sin(nowSec * 2.2);
            const ringR = (pr.r || 48) + 22 + (bLv - 1) * 9;
            V7GL.drawDiegeticFloor({
              mode: 2, x: pr.x, y: pr.y + 22, rx: ringR, ry: ringR * 0.48,
              progress: 0.45 + bLv * 0.1, readyFlag: bLv >= 3 ? 1.0 : 0.0, isSweep: 1.0, liveRatio: 0.92,
              r: 0.44, g: 0.96, b: 0.88, a: (0.28 + bLv * 0.10) * pulse
            });
            if (bLv >= 3) {
              V7GL.pushLight(pr.x, pr.y - 24, 210 + bLv * 24, 0.48, 0.96, 0.88, 0.34 + bLv * 0.06, 1.2);
            }
          } else if (pr.kind === "sanctum_craft_wing") {
            const fLv = (game && typeof getSanctumLevel === "function") ? Math.max(getSanctumLevel(game, "cauldron"), getSanctumLevel(game, "sword_forge")) : 1;
            const hearthPulse = 0.72 + 0.28 * sin(nowSec * 3.4);
            V7GL.pushLight(pr.x - 18, pr.y - 36, 185 + fLv * 24, 1.0, 0.68, 0.30, (0.30 + fLv * 0.07) * hearthPulse, 1.2);
          } else if (pr.kind === "sanctum_council_hall" && (bLv >= 2 || hasVaultReady)) {
            V7GL.pushLight(pr.x, pr.y - 44, 200, 0.96, 0.84, 0.48, hasVaultReady ? 0.62 : 0.36, 1.2);
          } else if (pr.kind === "sanctum_mountain_gate" && game && game.sanctumGateBanner) {
            const bCol = game.sanctumGateBanner === "bulwark" ? [0.46, 0.94, 0.84] : game.sanctumGateBanner === "breaker" ? [1.0, 0.62, 0.34] : [1.0, 0.88, 0.44];
            V7GL.pushLight(pr.x + 86, pr.y - 54, 145, bCol[0], bCol[1], bCol[2], 0.54, 1.2);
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
        } else if (pr.kind === "blood_altar") {
          artKey = V7GL.getTexture("world_prop_blood_altar") ? "world_prop_blood_altar" : "icon_blade"; sz = 118;
          if (!dropsInCombat || pr.nearby || isHovered) sanctumOverlays.push({ pr, yOff: -78, focus: pr.nearby || isHovered });
        } else if (pr.kind === "rough_jade") {
          artKey = "world_rough_jade"; sz = 92;
        } else if (pr.kind === "ward_pylon") {
          sz = 124;
        }

        if (artKey && V7GL.getTexture(artKey)) {
          const pw = cellWidth(artKey, 1, 1, sz);
          V7GL.drawSprite(artKey, {
            x: pr.x, y: pr.y + 24, w: pw, h: sz, px: 0.5, py: 0.92,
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
      } else if (ac.kind === "ally" || ac.kind === "coop2p") {
        const al = ac.obj;
        const artKey = ac.kind === "coop2p" ? ((typeof PLAYABLE_COMPANIONS !== "undefined" && PLAYABLE_COMPANIONS[al.partnerId]?.sprite) || "actor_shen") : al.art;
        const comp = V7Anim.sampleCompanion(artKey, al.x, al.y + 32, al.facing || 1, 140, nowSec, (al.atkCd || 0) > 0.8 || (al.slashCd || 0) > 0, hypot(al.vx || 0, al.vy || 0) > 0.25, false);
        drawContactShadowGL(al.x, al.y + 32, 32, 14, 0.55);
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
        const es = enemySamples.get(e);
        if (!es) continue;
        const lift = e.airborneZ || 0;
        const shScale = Math.max(0.42, 1 - lift / 135);
        drawContactShadowGL(e.x, e.y + (e.r || 28) * 0.68, (e.r || 28) * 1.15 * shScale, (e.r || 28) * 0.46 * shScale, 0.58 * shScale);
        if (e.state === "stun") {
          V7GL.drawDiegeticFloor({ mode: 2, x: e.x, y: e.y + (e.r || 28) * 0.62, rx: (e.r || 28) + 22, ry: ((e.r || 28) + 22) * 0.54, progress: 0.8, readyFlag: 1, r: 1.0, g: 0.88, b: 0.46, a: 0.72 });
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
      } else if (ac.kind === "player" && heroSample) {
        const p = ac.obj;
        const perilDim = dWeight > 0.4;
        // Back-layer high-altitude flying swords
        if (!(curStance === "giant" && !chargingVolley && !stunnedBoss)) {
          V7Vfx.drawFlyingSwordsLayer(V7GL, "back", swordTint, nowSec, perilDim);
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
        // Grounded shadow + invulnerability / posture rim on floor
        const shScale = Math.max(0.45, 1 - heroSample.liftZ / 150);
        drawContactShadowGL(p.x, p.y + 34, 38 * shScale, 14 * shScale, 0.62 * shScale);
        if (p.invuln > 0) {
          V7GL.drawDiegeticFloor({ mode: 2, x: p.x, y: p.y + 34, rx: 42, ry: 18, progress: 0.9, readyFlag: 1, isSweep: 1, liveRatio: 0.92, r: 0.54, g: 1.0, b: 0.92, a: 0.85 });
        } else if (arena.weaponPosture === "xuanzhong" || (p.hyperArmorTimer || 0) > 0) {
          V7GL.drawDiegeticFloor({ mode: 2, x: p.x, y: p.y + 34, rx: 40, ry: 16, progress: 0.7, isSweep: 1, liveRatio: 0.9, r: 1.0, g: 0.72, b: 0.30, a: 0.74 });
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

        // Spirit Pet floating lightly at shoulder
        if (game.pet?.id && typeof SPIRIT_PETS !== "undefined" && SPIRIT_PETS[game.pet.id]) {
          const sp = SPIRIT_PETS[game.pet.id];
          const pxPet = p.x - p.facing * 56;
          const pyPet = p.y - 22 + (rm ? 0 : sin(nowSec * 3.8) * 5);
          const pw = cellWidth(sp.art, 1, 1, 52);
          V7GL.drawSprite(sp.art, { x: pxPet, y: pyPet, w: pw, h: 52, px: 0.5, py: 0.5, flipX: p.facing < 0, rimR: 0.65, rimG: 0.95, rimB: 0.90, rimA: 0.5 });
        }

        // Front-layer active striking flying swords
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

    // 5h. Living Animated Spirits (Flapping Crane + Swimming Koi), 18-Segment Ink Dragon, Feibai Blade Smears!
    V7Vfx.drawLivingSpirits(V7GL, nowSec, false);
    V7Vfx.drawSpiritDragons(V7GL, nowSec);
    V7Vfx.drawBladeSmears(V7GL, dWeight);

    // 5i. Diegetic Eye/Blade Glint Stars right over telegraphing enemies!
    V7Telegraph.drawGlintPass(V7GL, signals, enemySamples, nowSec);

    // 5j. GPU Rain Streaks & Sparks
    V7Vfx.drawWeatherAndSparks(V7GL, w, h, nowSec, isRainy || isBloodRain, isBloodRain, dWeight);

    // 5k. Sanctum Foreground Eaves Occlusion Layer (preserves V6.0 Sanctum depth!)
    if (arena.sanctumMode && V7GL.getTexture("world_sanctum_fg_eaves")) {
      V7GL.drawSprite("world_sanctum_fg_eaves", {
        x: w * 0.5, y: h * 0.5, w: w + 28, h: h + 20, px: 0.5, py: 0.5,
        a: (typeof isSanctumDefenseState === "function" && isSanctumDefenseState()) ? 0.40 : 0.86,
        lit: 0.25
      });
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

    // Screen-space crisp typography: minimal enemy life threads, quiet serif floats, optional Assist whisper!
    V7Hud.drawEnemyLifeThreads2D(ctx2d, arena.enemies, stableTransform, w, h);
    V7Hud.drawQuietFloats2D(ctx2d, arena.floats, stableTransform);
    V7Telegraph.drawAssistOverlay2D(ctx2d, signals, stableTransform, w, h);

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

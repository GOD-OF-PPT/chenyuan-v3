// ==================== V7.0 MULTI-FRAME ANIMATION ATLAS ENGINE & VERLET CLOTH ====================
// Replaces V6 static whole-body pose swapping and `moon_layers` cutout rigs with true multi-frame
// sprite-sheet animation clips, movement-vs-aim facing separation, enemy state-driven clips,
// living spirit-beast wingbeat/swim cycles, and 8-node Verlet celadon scarf simulation.

const V7Anim = (() => {
  const { sin, cos, atan2, hypot, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  // Authoritative atlas registry — every packed VP8X RGBA sprite sheet declares its grid,
  // normalized anchor (`ax`, `ay`), display height multiplier, and named animation clips.
  const ATLAS = {
    // ── Protagonist: Gu Changqing (integral sword in hand, GPU Feibai ribbon adds elemental smear) ──
    v7_hero_idle:         { cols: 3, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.00 },
    v7_hero_run:          { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.02 },
    v7_hero_combo_a:      { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.08 },
    v7_hero_combo_b:      { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.12 },
    v7_hero_thrust_parry: { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.08 },
    v7_hero_spirit_cast:  { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.06 },
    v7_hero_react_air:    { cols: 3, rows: 2, ax: 0.50, ay: 0.95, hScale: 1.06 },

    // ── Demon Wolf (Qinglan Temple showcase & Vol 1 packs + Wolf King) ──
    v7_wolf_run:          { cols: 4, rows: 2, ax: 0.50, ay: 0.95, hScale: 1.00 },
    v7_wolf_attack:       { cols: 4, rows: 2, ax: 0.50, ay: 0.95, hScale: 1.06 },
    v7_wolf_react:        { cols: 3, rows: 2, ax: 0.50, ay: 0.95, hScale: 1.00 },

    // ── Full Enemy & Boss Roster Atlases (Phase 3 rollout) ──
    v7_warden_anim:       { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.06 },
    v7_serpent_anim:      { cols: 4, rows: 2, ax: 0.50, ay: 0.94, hScale: 1.04 },
    v7_puppet_anim:       { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.05 },
    v7_shadow_anim:       { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.05 },
    v7_sentinel_anim:     { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.08 },
    v7_boss_roc_anim:     { cols: 3, rows: 2, ax: 0.50, ay: 0.88, hScale: 1.18 },
    v7_boss_zhulong_anim: { cols: 3, rows: 2, ax: 0.50, ay: 0.92, hScale: 1.24 },

    // ── Companions ──
    v7_shen_anim:         { cols: 3, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.00 },
    v7_pei_anim:          { cols: 3, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.02 },
    v9_lu_anim:           { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.03 },
    v9_yan_anim:          { cols: 4, rows: 2, ax: 0.50, ay: 0.96, hScale: 1.03 },

    // ── Living Spirit Beasts, V9 Multi-Frame Pets, Mounts & V8.0 Hand-Socket Weapons ──
    v7_crane_flight:      { cols: 4, rows: 2, ax: 0.50, ay: 0.52, hScale: 1.00 },
    v7_carp_swim:         { cols: 4, rows: 2, ax: 0.50, ay: 0.52, hScale: 1.00 },
    v9_pet_fox_anim:      { cols: 3, rows: 2, ax: 0.50, ay: 0.92, hScale: 1.00 },
    v9_pet_turtle_anim:   { cols: 3, rows: 2, ax: 0.50, ay: 0.92, hScale: 1.00 },
    v9_pet_roc_anim:      { cols: 3, rows: 2, ax: 0.50, ay: 0.60, hScale: 1.00 },
    v9_pet_sword_anim:    { cols: 3, rows: 2, ax: 0.50, ay: 0.64, hScale: 1.00 },
    v9_mounts_sheet:      { cols: 2, rows: 2, ax: 0.50, ay: 0.90, hScale: 1.00 },
    v8_weapons_sheet:     { cols: 2, rows: 2, ax: 0.24, ay: 0.50, hScale: 1.00 }
  };

  function hasAtlas(key) {
    if (!key) return false;
    const im = typeof IMG_CACHE !== "undefined" ? IMG_CACHE[key] : null;
    return Boolean(im && im.complete && im.naturalWidth > 16);
  }

  // Hero animation clips: each maps to an atlas key + exact frame index list + playback style.
  // Clips gracefully fall back to the nearest loaded hero atlas if a secondary sheet is absent.
  const HERO_CLIPS = {
    idle:            { sheet: "v7_hero_idle",         frames: [0, 1, 2, 3, 4, 5],       fps: 7.5,  loop: true,  neck: [0.02, -0.78] },
    run:             { sheet: "v7_hero_run",          frames: [0, 1, 2, 3, 4, 5, 6, 7], fps: 13.0, loop: true,  neck: [0.08, -0.76] },
    backstep:        { sheet: "v7_hero_run",          frames: [7, 6, 5, 4, 3, 2, 1, 0], fps: 11.5, loop: true,  neck: [0.04, -0.76] },
    // 4-step sword combo (斜月 → 双龙 → 剑轮 → 落星)
    light1:          { sheet: "v7_hero_combo_a",      frames: [0, 1, 2, 3],       fps: 16.0, loop: false, neck: [0.08, -0.74], activeFrame: 1 },
    light2:          { sheet: "v7_hero_combo_a",      frames: [4, 5, 6, 7],       fps: 16.0, loop: false, neck: [0.06, -0.76], activeFrame: 5 },
    light3:          { sheet: "v7_hero_combo_b",      frames: [0, 1, 2, 3],       fps: 15.5, loop: false, neck: [0.02, -0.72], activeFrame: 1 },
    light4:          { sheet: "v7_hero_combo_b",      frames: [4, 5, 6, 7],       fps: 13.5, loop: false, neck: [0.10, -0.70], activeFrame: 5 },
    // Derived heavy / weapon morphs
    thrust:          { sheet: "v7_hero_thrust_parry", frames: [0, 1, 2, 3],       fps: 16.0, loop: false, neck: [0.14, -0.70], activeFrame: 1 },
    heavy:           { sheet: "v7_hero_combo_b",      frames: [4, 5, 6, 7],       fps: 12.5, loop: false, neck: [0.10, -0.70], activeFrame: 5 },
    dash:            { sheet: "v7_hero_thrust_parry", frames: [4, 5],             fps: 14.0, loop: false, neck: [0.16, -0.66] },
    parry:           { sheet: "v7_hero_thrust_parry", frames: [6, 7],             fps: 14.0, loop: false, neck: [0.04, -0.75] },
    // Spirit cast & charge (剑指聚灵 → 蓄势循环 → 放灵 → 收肘 → 回风追招)
    spirit_gather:   { sheet: "v7_hero_spirit_cast",  frames: [0, 1],             fps: 12.0, loop: false, neck: [-0.02, -0.76] },
    spirit_hold:     { sheet: "v7_hero_spirit_cast",  frames: [2, 3],             fps: 6.0,  loop: true,  neck: [-0.04, -0.74] },
    spirit_send:     { sheet: "v7_hero_spirit_cast",  frames: [4, 5, 6],          fps: 14.0, loop: false, neck: [0.12, -0.74], activeFrame: 4 },
    spirit_recast:   { sheet: "v7_hero_spirit_cast",  frames: [7, 6],             fps: 12.0, loop: false, neck: [0.04, -0.76] },
    // Air, plunge, hurt, knockdown, rise
    air_cut:         { sheet: "v7_hero_react_air",    frames: [0, 1],             fps: 14.0, loop: false, neck: [0.06, -0.72] },
    plunge:          { sheet: "v7_hero_react_air",    frames: [2],                fps: 10.0, loop: true,  neck: [0.06, -0.66] },
    hurt:            { sheet: "v7_hero_react_air",    frames: [3],                fps: 10.0, loop: false, neck: [-0.10, -0.72] },
    knockdown:       { sheet: "v7_hero_react_air",    frames: [4],                fps: 8.0,  loop: false, neck: [-0.18, -0.40] },
    rise:            { sheet: "v7_hero_react_air",    frames: [5],                fps: 10.0, loop: false, neck: [0.02, -0.64] },
    victory:         { sheet: "v7_hero_idle",         frames: [0, 1, 2, 3, 4, 5], fps: 6.0,  loop: true,  neck: [0.02, -0.78] }
  };

  // Hero persistent animation clock + Verlet celadon scarf state
  const heroState = {
    clip: "idle",
    t: 0,
    facing: 1,
    scarf: [],
    lastFootIdx: -1,
    parryGlow: 0,
    lastSample: null
  };

  // Per-enemy animation state WeakMap
  const enemyStates = new WeakMap();

  function pickFrameFromClip(clip, t, normPhase = null) {
    const frames = clip.frames;
    if (!frames || !frames.length) return 0;
    if (normPhase !== null && !clip.loop) {
      const idx = Math.min(frames.length - 1, Math.floor(clamp(normPhase, 0, 0.9999) * frames.length));
      return frames[idx];
    }
    const raw = Math.floor(Math.max(0, t) * (clip.fps || 10));
    const idx = clip.loop ? (raw % frames.length) : Math.min(frames.length - 1, raw);
    return frames[idx];
  }

  function resolveHeroClipName(p, onMount) {
    if (!p) return "idle";
    const st = p.animState || "idle";
    if (st === "knockdown") return "knockdown";
    if (p.meditating) return "meditate";
    if (onMount) return "idle";
    if (p.plunging) return "plunge";
    if ((p.z || 0) > 12) return "air_cut";
    if (p.dashTimer > 0) {
      return (p.parryFlashTimer > 0 || (p.invuln > 0.35 && arena && arena.witchTime > 0)) ? "parry" : "dash";
    }
    if ((p.parryPoseTimer || 0) > 0) return "parry";

    const cast = (typeof playerAction !== "undefined" && playerAction.current && !playerAction.current.interrupted)
      ? playerAction.current
      : null;
    const holdingCharge = Boolean(typeof duelControl !== "undefined" && duelControl.holdingRight);
    const castAllowsCharge = !cast || cast.elapsed >= cast.recoverAt;
    const activeCast = Boolean(cast && !(holdingCharge && castAllowsCharge));

    if (activeCast) {
      const id = cast.moveId || "";
      if (id === "spirit_crane_recast" || id === "spirit_carp_recast") return "spirit_recast";
      if (id === "spirit_crane" || id === "spirit_carp" || id === "volley_release") return "spirit_send";
      if (id === "follow_chuanyun" || id === "blink_strike" || cast.form === "spear") return "thrust";
      if (id === "parry_counter" || id === "guard_counter") return "parry";
      if (id === "light1_xieyue" || id === "follow_tiaoyue") return "light1";
      if (id === "light2_shuanglong" || id === "follow_guichao") return "light2";
      if (id === "light3_jianlun" || id === "follow_zhuanlun") return "light3";
      if (id === "light4_luoxing" || id === "follow_luoxing" || id === "aspect_juque") return "light4";
      return "heavy";
    }
    if (holdingCharge) {
      const held = (typeof duelControl !== "undefined" && duelControl.chargeHoldSec) || 0;
      return held < 0.14 ? "spirit_gather" : "spirit_hold";
    }
    if (st === "hit" && (p.hitFlash || 0) > 0.04) return "hurt";
    if (st === "light1") return "light1";
    if (st === "light2") return "light2";
    if (st === "light3") return "light3";
    if (st === "light4") return "light4";
    if (st === "heavy") return "heavy";
    if (p.isMoving) {
      // Movement vs Combat Facing separation: moving opposite to combat facing plays nimble backstep!
      const moveX = p.moveDirX || 0;
      if (Math.abs(moveX) > 0.25 && heroState.facing * moveX < -0.15) return "backstep";
      return "run";
    }
    return "idle";
  }

  // Natural Combat Facing Solver:
  // Keeps hero facing the engaged/locked target or aim cursor instead of mysteriously turning back!
  function resolveHeroFacing(p, clipName) {
    if (!p) return 1;
    const cast = (typeof playerAction !== "undefined" && playerAction.current && !playerAction.current.interrupted)
      ? playerAction.current
      : null;
    if (cast && Number.isFinite(cast.aim)) {
      const c = cos(cast.aim);
      if (Math.abs(c) > 0.08) return c >= 0 ? 1 : -1;
    }
    if (typeof duelControl !== "undefined" && duelControl.holdingRight && typeof pointer !== "undefined") {
      const dx = pointer.x - p.x;
      if (Math.abs(dx) > 10) return dx >= 0 ? 1 : -1;
    }
    if (p.dashTimer > 0 && Math.abs(p.vx || 0) > 0.2) {
      return p.vx >= 0 ? 1 : -1;
    }
    // During active combat, if player is not sprinting far away, gently orient toward locked/nearest foe
    // when strafing or standing idle so hero never stands with back to a charging wolf!
    if (typeof arena !== "undefined" && arena.enemies && arena.enemies.length > 0 && !arena.sanctumMode) {
      const subj = (typeof duelControl !== "undefined" && duelControl.subject && duelControl.subject.hp > 0)
        ? duelControl.subject
        : null;
      let focus = subj;
      if (!focus) {
        let bestD = 380;
        for (const e of arena.enemies) {
          if (e.hp <= 0 || e.isTreasure) continue;
          const d = hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) { bestD = d; focus = e; }
        }
      }
      if (focus) {
        const dxF = focus.x - p.x;
        // 18px horizontal hysteresis deadzone prevents melee facing flicker when overlapping closely!
        const movingAwayHard = p.isMoving && Math.abs(p.moveDirX || 0) > 0.65 && (p.moveDirX * dxF < 0) && hypot(dxF, focus.y - p.y) > 250;
        if (!movingAwayHard && Math.abs(dxF) > 18) {
          return dxF >= 0 ? 1 : -1;
        }
        if (!movingAwayHard && Math.abs(dxF) <= 18) {
          return heroState.facing || ((p.facing || 1) < 0 ? -1 : 1);
        }
      }
    }
    if (p.isMoving && Math.abs(p.moveDirX || 0) > 0.15) {
      return p.moveDirX >= 0 ? 1 : -1;
    }
    return (p.facing || 1) < 0 ? -1 : 1;
  }

  function stepVerletScarf(anchorX, anchorY, facing, vx, vy, dt, nowSec, attackPulse) {
    const N = 8;
    const segLen = 9.5;
    if (heroState.scarf.length !== N) {
      heroState.scarf = Array.from({ length: N }, (_, i) => ({
        x: anchorX - facing * i * segLen,
        y: anchorY + i * 2.5,
        ox: anchorX - facing * i * segLen,
        oy: anchorY + i * 2.5
      }));
    }
    const pts = heroState.scarf;
    // Teleport guard if room changed
    if (hypot(pts[0].x - anchorX, pts[0].y - anchorY) > 160) {
      for (let i = 0; i < N; i++) {
        pts[i].x = pts[i].ox = anchorX - facing * i * segLen;
        pts[i].y = pts[i].oy = anchorY + i * 2.5;
      }
    }
    pts[0].x = pts[0].ox = anchorX;
    pts[0].y = pts[0].oy = anchorY;

    const windX = -facing * (145 + attackPulse * 140) - (vx || 0) * 18 + sin(nowSec * 5.2) * 38;
    const windY = 38 + cos(nowSec * 6.4) * 26 - (vy || 0) * 10;
    const d2 = Math.min(0.035, Math.max(0.004, dt));
    const step2 = d2 * d2;
    const drag = 0.88;

    for (let i = 1; i < N; i++) {
      const pt = pts[i];
      const dvx = (pt.x - pt.ox) * drag;
      const dvy = (pt.y - pt.oy) * drag;
      pt.ox = pt.x;
      pt.oy = pt.y;
      const wave = sin(nowSec * 9.5 - i * 0.72) * (16 + i * 5);
      pt.x += dvx + (windX + wave * 0.4) * step2;
      pt.y += dvy + (windY + wave) * step2;
    }
    // Distance constraints (3 relaxation iterations)
    for (let iter = 0; iter < 3; iter++) {
      pts[0].x = anchorX;
      pts[0].y = anchorY;
      for (let i = 1; i < N; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = hypot(dx, dy) || 0.001;
        const diff = (d - segLen) / d;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.35;
          a.y += dy * diff * 0.35;
          b.x -= dx * diff * 0.65;
          b.y -= dy * diff * 0.65;
        }
      }
    }
    return pts;
  }

  function sampleHero(p, dt, nowSec, onMount = false) {
    if (!p) return null;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const activeSpec = typeof getActivePlayableSpec === "function" ? getActivePlayableSpec() : { id: "player", sprite: "actor_player_battle" };
    const isGu = activeSpec.id === "player";

    const clipName = resolveHeroClipName(p, onMount);
    if (clipName !== heroState.clip) {
      heroState.clip = clipName;
      heroState.t = 0;
    } else {
      heroState.t += safeDt;
    }
    const facing = resolveHeroFacing(p, clipName);
    heroState.facing = facing;
    if (!p.meditating && p.animState !== "knockdown") p.facing = facing;

    const clip = HERO_CLIPS[clipName] || HERO_CLIPS.idle;
    const cast = (typeof playerAction !== "undefined" && playerAction.current && !playerAction.current.interrupted)
      ? playerAction.current
      : null;
    let normPhase = null;
    if (!clip.loop && cast && ["light1", "light2", "light3", "light4", "heavy", "thrust", "spirit_send", "spirit_recast", "parry"].includes(clipName)) {
      normPhase = clamp(cast.elapsed / Math.max(0.09, cast.duration), 0, 0.999);
    } else if (!clip.loop && ["light1", "light2", "light3", "light4", "heavy"].includes(clipName)) {
      normPhase = clamp((p.animT || 0) / Math.max(0.09, p.animDur || 0.26), 0, 0.999);
    }

    // Choose atlas sheet (with clean fallback chain if any non-hero companion is active or sheet still loading)
    let sheet = isGu ? clip.sheet : null;
    let cols = 1, rows = 1, frame = 0;
    let hScale = 1.0, ax = 0.5, ay = 0.96;

    if (clipName === "meditate") {
      sheet = "char_player_seated";
      cols = 1; rows = 1; frame = 0; ax = 0.5; ay = 0.88; hScale = 0.96;
    } else if (isGu && hasAtlas(sheet)) {
      const def = ATLAS[sheet];
      cols = def.cols; rows = def.rows; ax = def.ax; ay = def.ay; hScale = def.hScale;
      frame = pickFrameFromClip(clip, heroState.t, normPhase);
    } else if (isGu && hasAtlas("v7_hero_run")) {
      const def = ATLAS.v7_hero_run;
      sheet = "v7_hero_run";
      cols = def.cols; rows = def.rows; ax = def.ax; ay = def.ay; hScale = def.hScale;
      frame = p.isMoving ? pickFrameFromClip(HERO_CLIPS.run, heroState.t) : 0;
    } else if (!isGu) {
      // Playable companion (Shen / Pei / Lu / Yan) — all 4 have full multi-frame atlases in V9.0!
      const compSheet = activeSpec.id === "shen" ? "v7_shen_anim"
        : activeSpec.id === "pei" ? "v7_pei_anim"
        : activeSpec.id === "lu" ? "v9_lu_anim"
        : activeSpec.id === "yan" ? "v9_yan_anim"
        : null;
      if (compSheet && hasAtlas(compSheet)) {
        const def = ATLAS[compSheet];
        sheet = compSheet;
        cols = def.cols; rows = def.rows; ax = def.ax; ay = def.ay; hScale = def.hScale;
        const is8f = (cols * rows) >= 8;
        const compFrames = (clipName.startsWith("light") || clipName === "heavy" || clipName === "spirit_send")
          ? (is8f ? [4, 5, 6] : [3, 4, 5])
          : p.isMoving ? (is8f ? [2, 3] : [1, 2]) : [0, 1];
        frame = pickFrameFromClip({ frames: compFrames, fps: p.isMoving ? 8.5 : 4.5, loop: true }, heroState.t);
      } else {
        sheet = activeSpec.sprite || "actor_player_battle";
      }
    } else {
      sheet = activeSpec.sprite || "actor_player_battle";
    }

    const mountOff = onMount ? 36 : 0;
    const liftZ = p.z || 0;
    const inSanctum = Boolean(typeof arena !== "undefined" && arena.sanctumMode && !(typeof swordRoom !== "undefined" && swordRoom.active));
    const depthScale = (typeof V8StageSpace !== "undefined" && V8StageSpace.getDepthScale) ? V8StageSpace.getDepthScale(p.y) : 1.0;
    const baseH = (onMount ? 132 : inSanctum ? 142 : 164) * hScale * depthScale;
    const floorY = p.y + 34 - mountOff - liftZ;

    // Subtle organic breathing & run bounce only on static fallback — real multi-frame atlases own their motion!
    const isMultiFrame = cols * rows > 1;
    const breathY = (!isMultiFrame && !isReducedMotionActive()) ? sin(nowSec * 3.0) * 2.2 : 0;
    const hitFlash = (p.hitFlash || 0) > 0 ? clamp(p.hitFlash / 0.16, 0, 1) : 0;

    // Step Verlet celadon scarf attached cleanly to Gu Changqing's shoulder/collar socket
    const neck = clip.neck || [0.02, -0.76];
    const neckX = p.x + facing * neck[0] * baseH;
    const neckY = floorY + neck[1] * baseH;
    const attackPulse = (clipName.startsWith("light") || clipName === "heavy" || clipName === "thrust" || clipName === "dash") ? 1 : 0;
    const scarfPts = (isGu && !p.meditating && !isReducedMotionActive())
      ? stepVerletScarf(neckX, neckY, facing, (p.moveDirX || 0) * 6, 0, safeDt, nowSec, attackPulse)
      : null;

    // Estimate fingertip / weapon world anchor cleanly for spirit casts & hit VFX
    const fingertipWorld = {
      x: p.x + facing * baseH * (clipName === "spirit_send" ? 0.36 : 0.24),
      y: floorY - baseH * 0.56
    };

    // V8.0 Dynamic Hand-Socket Weapon Renderer (syncs Greatsword / Dragon Spear / Wind Chakram visually to hand & swing!)
    const activePosture = (typeof arena !== "undefined" && arena) ? arena.weaponPosture : "qinglian";
    const activeForm = (typeof arena !== "undefined" && arena) ? (arena.weaponForm || "sword") : "sword";
    let weaponFrame = 0;
    let weaponVisible = false;
    if (isGu && !p.meditating && hasAtlas("v8_weapons_sheet")) {
      if (activePosture === "xuanzhong") {
        weaponFrame = 1; // Xuanzhong Heavy Greatsword
        weaponVisible = true;
      } else if (activeForm === "spear") {
        weaponFrame = 2; // Dragon-Gall Spear
        weaponVisible = true;
      } else if (activeForm === "chakram") {
        weaponFrame = 3; // Profound-Wind Chakram
        weaponVisible = true;
      }
    }
    const isAttackingClip = ["light1", "light2", "light3", "light4", "heavy", "thrust"].includes(clipName);
    let weaponRot = facing > 0 ? -0.32 : (PI + 0.32);
    let socketDx = facing * baseH * 0.14;
    let socketDy = -baseH * 0.44;
    if (weaponVisible) {
      const phase = normPhase ?? 0;
      const aimAng = (cast && Number.isFinite(cast.aim)) ? cast.aim : (facing > 0 ? 0 : PI);
      if (weaponFrame === 3) {
        // Chakram hovers/spins crisply around hand and whips outward during swings
        weaponRot = nowSec * (isAttackingClip ? 18.0 : 5.2);
        socketDx = facing * baseH * (isAttackingClip ? (0.30 + sin(phase * PI) * 0.22) : 0.20);
        socketDy = -baseH * (0.48 + sin(nowSec * 4.0) * 0.03);
      } else if (isAttackingClip) {
        if (clipName === "thrust" || weaponFrame === 2) {
          weaponRot = aimAng;
          const lungeExt = sin(phase * PI) * baseH * 0.28;
          socketDx = cos(aimAng) * (baseH * 0.12 + lungeExt);
          socketDy = -baseH * 0.48 + sin(aimAng) * (baseH * 0.12 + lungeExt) * 0.65;
        } else {
          const swingSign = (clipName === "light2") ? -1 : 1;
          const sweep = (-1.35 + phase * 2.75) * swingSign * facing;
          weaponRot = aimAng + sweep;
          socketDx = cos(weaponRot) * baseH * 0.16;
          socketDy = -baseH * 0.48 + sin(weaponRot) * baseH * 0.12;
        }
      } else if (clipName === "run" || clipName === "backstep") {
        // Swept cleanly behind hip while sprinting
        weaponRot = facing > 0 ? (PI - 0.38 + sin(nowSec * 12) * 0.08) : (0.38 - sin(nowSec * 12) * 0.08);
        socketDx = -facing * baseH * 0.06;
        socketDy = -baseH * 0.40;
      } else {
        // Ready guard carry
        weaponRot = facing > 0 ? (-0.42 + sin(nowSec * 2.4) * 0.05) : (PI + 0.42 - sin(nowSec * 2.4) * 0.05);
      }
    }
    const weaponSocket = {
      visible: weaponVisible,
      frame: weaponFrame,
      x: p.x + socketDx,
      y: floorY + socketDy,
      rot: weaponRot,
      size: (weaponFrame === 1 ? 104 : weaponFrame === 2 ? 116 : 62) * depthScale
    };

    const sample = {
      sheet,
      cols,
      rows,
      frame,
      x: p.x,
      y: floorY + breathY,
      floorY,
      height: baseH,
      depthScale,
      ax,
      ay,
      flipX: facing < 0,
      clipName,
      facing,
      hitFlash,
      liftZ,
      meditating: Boolean(p.meditating),
      scarfPts,
      fingertipWorld,
      weaponSocket,
      normPhase: normPhase ?? 0,
      isMultiFrame
    };
    heroState.lastSample = sample;
    return sample;
  }

  // ── Enemy Multi-Frame Atlas Mapper ──
  function resolveEnemyAtlasSpec(e) {
    if (!e) return null;
    if ((e.id === "pei_spar" || e.art === "actor_pei") && hasAtlas("v7_pei_anim")) {
      return { kind: "pei_spar", sheet: "v7_pei_anim", rim: [0.56, 0.96, 0.90, 0.86] };
    }
    if (e.isInnerDemon && hasAtlas("v7_hero_combo_a")) {
      return { kind: "inner_demon", rim: [0.85, 0.36, 1.0, 0.92], tint: [0.76, 0.62, 0.98, 1.0] };
    }
    if (e.isTitan && hasAtlas("v7_boss_zhulong_anim")) {
      return { kind: "zhulong", sheet: "v7_boss_zhulong_anim", rim: [1.0, 0.52, 0.22, 0.95] };
    }
    if ((e.id === "roc" || e.art === "enemy_roc_sky_general") && hasAtlas("v7_boss_roc_anim")) {
      return { kind: "roc", sheet: "v7_boss_roc_anim", rim: [0.68, 0.88, 1.0, 0.88] };
    }
    if (e.id === "wolf" || e.art === "enemy_wolf") {
      return { kind: "wolf", rim: e.isBoss ? [1.0, 0.28, 0.26, 0.92] : [0.95, 0.35, 0.32, 0.65] };
    }
    const map = {
      warden: "v7_warden_anim",
      enemy_warden: "v7_warden_anim",
      serpent: "v7_serpent_anim",
      enemy_serpent: "v7_serpent_anim",
      puppet: "v7_puppet_anim",
      enemy_puppet: "v7_puppet_anim",
      shadow: "v7_shadow_anim",
      enemy_shadow: "v7_shadow_anim",
      sentinel: "v7_sentinel_anim",
      enemy_sentinel: "v7_sentinel_anim",
      trial_heart: "v7_shadow_anim",
      trial_thunder: "v7_sentinel_anim",
      trial_gate: "v7_warden_anim"
    };
    const key = map[e.id] || map[e.art];
    if (key && hasAtlas(key)) {
      const rim = e.id === "serpent" ? [0.42, 0.88, 1.0, 0.72]
        : (e.id === "shadow" || e.id === "sentinel" || e.id === "trial_thunder") ? [0.78, 0.55, 1.0, 0.78]
        : [1.0, 0.72, 0.36, 0.66];
      return { kind: "generic_sheet", sheet: key, rim };
    }
    return null;
  }

  function sampleEnemy(e, dt, nowSec) {
    if (!e) return null;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    let es = enemyStates.get(e);
    if (!es) {
      es = { prevX: e.x, prevY: e.y, t: Math.random() * 1.4, lastState: e.state || "chase", speed: 0 };
      enemyStates.set(e, es);
    }
    const instSpeed = hypot(e.x - es.prevX, e.y - es.prevY) / safeDt;
    es.speed = es.speed * 0.75 + instSpeed * 0.25;
    es.prevX = e.x;
    es.prevY = e.y;

    const st = e.state || "chase";
    if (st !== es.lastState) {
      es.lastState = st;
      es.t = 0;
    } else {
      es.t += safeDt;
    }

    const facing = e.facing !== undefined ? (e.facing < 0 ? -1 : 1) : ((typeof arena !== "undefined" && arena.player && e.x > arena.player.x) ? -1 : 1);
    const liftZ = e.airborneZ || 0;
    const floorY = e.y + (e.r || 28) * 0.68 - liftZ;
    const hitFlash = (e.hitFlash || 0) > 0 ? clamp(e.hitFlash / 0.14, 0, 1) : 0;
    const spec = resolveEnemyAtlasSpec(e);

    // Base display height tuned for crisp commercial silhouette proportions + V8.0 Y-depth perspective scaling
    const depthScale = (typeof V8StageSpace !== "undefined" && V8StageSpace.getDepthScale) ? V8StageSpace.getDepthScale(e.y) : 1.0;
    let height = (e.isTitan ? 320 : e.isBoss ? 196 : e.isTreasure ? 68 : (e.id === "pei_spar" ? 146 : e.isDummy ? 128 : (e.id === "wolf" ? 116 : 132))) * depthScale;
    let sheet = e.art || "enemy_wolf";
    let cols = 1, rows = 1, frame = 0, ax = 0.5, ay = 0.94;
    let flipX = facing < 0;
    let rim = [0.85, 0.45, 0.35, 0.35];
    let tint = [1, 1, 1, 1];

    if (spec && spec.kind === "pei_spar") {
      sheet = spec.sheet;
      rim = spec.rim;
      const d = ATLAS[sheet];
      cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
      if (st === "stun") frame = 5;
      else if (st === "windup") {
        frame = 2;
        rim = e.perilous ? [1.0, 0.25, 0.25, 0.98] : e.lowSweepWindup ? [0.32, 0.96, 0.86, 0.96] : [1.0, 0.82, 0.32, 0.96];
      } else if (st === "lunge" || st === "swing" || st === "recover") frame = (st === "swing" || es.t < 0.2) ? 3 : 4;
      else frame = Math.floor(es.t * 4.5) % 2;
      height *= d.hScale;
    } else if (spec && spec.kind === "wolf") {
      rim = spec.rim;
      if (st === "stun" && hasAtlas("v7_wolf_react")) {
        sheet = "v7_wolf_react";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = (hitFlash > 0.2) ? 0 : (Math.floor(es.t * 4) % 2 === 0 ? 2 : 3);
      } else if (hitFlash > 0.35 && st !== "windup" && st !== "lunge" && hasAtlas("v7_wolf_react")) {
        sheet = "v7_wolf_react";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = 0;
      } else if (st === "windup" && hasAtlas("v7_wolf_attack")) {
        sheet = "v7_wolf_attack";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        const total = Math.max(0.15, e.curWindupTotal || e.windupDur || 0.85);
        const prog = clamp(1 - (e.timer || 0) / total, 0, 0.999);
        // Frame 0: stalking crouch (0..45%), Frame 1: compressed bristling coil (45..88%), Frame 2: launch spring (88..100%)
        frame = prog < 0.42 ? 0 : prog < 0.86 ? 1 : 2;
        if (prog > 0.45) {
          rim = e.perilous ? [1.0, 0.24, 0.22, 0.98] : [1.0, 0.82, 0.32, 0.95];
        }
      } else if (st === "lunge" && hasAtlas("v7_wolf_attack")) {
        sheet = "v7_wolf_attack";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        const dur = Math.max(0.12, e.lungeDur || 0.28);
        const prog = clamp(1 - (e.timer || 0) / dur, 0, 0.999);
        // Frame 2: launch → Frame 3: mid-air horizontal pounce → Frame 4: downward claw rake!
        frame = prog < 0.18 ? 2 : prog < 0.72 ? 3 : 4;
        rim = e.perilous ? [1.0, 0.30, 0.24, 1.0] : [1.0, 0.85, 0.38, 0.92];
      } else if (st === "recover" && hasAtlas("v7_wolf_attack")) {
        sheet = "v7_wolf_attack";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        const tot = Math.max(0.15, e.recoverTotal || 0.42);
        const prog = clamp(1 - (e.timer || 0) / tot, 0, 0.999);
        // Frame 5: heavy touchdown → Frame 6: braking skid → Frame 7: snarling settle!
        frame = prog < 0.28 ? 5 : prog < 0.68 ? 6 : 7;
      } else if (hasAtlas("v7_wolf_run")) {
        sheet = "v7_wolf_run";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        const runFps = es.speed > 95 ? 14.0 : es.speed > 35 ? 9.5 : 4.2;
        if (es.speed < 28 && hasAtlas("v7_wolf_attack")) {
          // Alert crouched prowl stance when circling/paused
          sheet = "v7_wolf_attack";
          frame = (Math.floor(nowSec * 2.5 + (e.uid || 0)) % 2 === 0) ? 7 : 0;
        } else {
          frame = Math.floor(es.t * runFps) % 8;
        }
      } else {
        // Legacy fallback faces LEFT natively
        flipX = facing >= 0;
      }
      height *= (ATLAS[sheet]?.hScale || 1.0);
    } else if (spec && spec.kind === "inner_demon") {
      rim = spec.rim;
      tint = spec.tint;
      if (st === "windup" || st === "lunge" || st === "swing") {
        sheet = "v7_hero_combo_a";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = st === "windup" ? 0 : (Math.floor(es.t * 14) % 3) + 1;
      } else if (st === "stun" && hasAtlas("v7_hero_react_air")) {
        sheet = "v7_hero_react_air";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = 3;
      } else if (es.speed > 35 && hasAtlas("v7_hero_run")) {
        sheet = "v7_hero_run";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = Math.floor(es.t * 13) % 8;
      } else if (hasAtlas("v7_hero_idle")) {
        sheet = "v7_hero_idle";
        const d = ATLAS[sheet]; cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
        frame = Math.floor(es.t * 7) % 6;
      }
      height = 172 * depthScale;
    } else if (spec && (spec.kind === "generic_sheet" || spec.kind === "roc" || spec.kind === "zhulong")) {
      sheet = spec.sheet;
      rim = spec.rim;
      const d = ATLAS[sheet];
      cols = d.cols; rows = d.rows; ax = d.ax; ay = d.ay;
      const totalCells = cols * rows;
      if (totalCells === 8) {
        // Standard 4×2 Enemy Action Sheet Layout:
        // Row 0: [0,1] walk/idle cycle, [2] coiled windup telegraph, [3] active downward swing / cast
        // Row 1: [4] impact / follow-through, [5] recovery guard, [6] stagger / hit, [7] posture-broken collapse
        if (st === "stun") frame = 7;
        else if (hitFlash > 0.35 && st !== "windup" && st !== "lunge" && st !== "swing") frame = 6;
        else if (st === "windup") {
          frame = 2;
          rim = e.perilous ? [1.0, 0.25, 0.25, 0.98] : e.lowSweepWindup ? [0.32, 0.96, 0.86, 0.96] : [1.0, 0.82, 0.32, 0.95];
        } else if (st === "swing") {
          const sDur = Math.max(0.06, e.swingDur || 0.11);
          const sProg = clamp(1 - (e.timer || 0) / sDur, 0, 0.999);
          frame = sProg < 0.55 ? 3 : 4;
          rim = e.perilous ? [1.0, 0.28, 0.24, 1.0] : [1.0, 0.88, 0.42, 0.96];
        } else if (st === "lunge") frame = 3;
        else if (st === "recover") frame = es.t < 0.20 ? 4 : 5;
        else frame = Math.floor(es.t * (es.speed > 35 ? 6.5 : 3.2)) % 2;
      } else {
        // 3×2 Boss/Flying sheet: [0,1] idle/flap, [2] telegraph, [3,4] unleash, [5] staggered
        if (st === "stun") frame = 5;
        else if (st === "windup") frame = 2;
        else if (st === "swing" || st === "lunge" || st === "recover") frame = (st === "swing" || es.t < 0.22) ? 3 : 4;
        else frame = Math.floor(es.t * 6.0) % 2;
      }
      height *= d.hScale;
    } else {
      // Unmigrated static fallback (e.g. Treasure Goblin / Dojo Dummy): preserve native facing
      const isLeftNative = e.art === "enemy_wolf" || e.art === "enemy_serpent";
      flipX = isLeftNative ? (facing >= 0) : (facing < 0);
    }

    // Status tint adjustments (mirror phantom, chill frost, hex violet, stun gold)
    if (e.isMirrorPhantom) {
      tint = [0.68, 0.96, 0.98, 0.82];
      if (st !== "windup") rim = [0.46, 0.94, 0.96, 0.88];
    }
    if (e.chillTimer > 0) {
      tint = [0.76, 0.94, 1.0, 1.0];
      rim = [0.48, 0.92, 1.0, 0.85];
    } else if (st === "stun") {
      rim = [1.0, 0.88, 0.42, 0.95];
    } else if (e.enraged) {
      rim = [1.0, 0.26, 0.24, 0.92];
    }

    // Eye/weapon glint world anchor for crisp diegetic peak-warning flash (replaces giant yellow box!)
    const eyeWorld = {
      x: e.x + facing * height * (e.id === "wolf" ? 0.34 : 0.18),
      y: floorY - height * (e.id === "wolf" ? 0.56 : 0.72)
    };

    return {
      sheet,
      cols,
      rows,
      frame,
      x: e.x,
      y: floorY,
      height,
      depthScale,
      ax,
      ay,
      flipX,
      facing,
      hitFlash,
      rim,
      tint,
      eyeWorld,
      speed: es.speed,
      isMultiFrame: cols * rows > 1
    };
  }

  function sampleCompanion(artKey, x, floorY, facing, height, nowSec, attacking = false, moving = false, warded = false) {
    const depthScale = (typeof V8StageSpace !== "undefined" && V8StageSpace.getDepthScale) ? V8StageSpace.getDepthScale(floorY - 24) : 1.0;
    const scaledH = height * depthScale;
    const sheetKey = artKey === "actor_shen" ? "v7_shen_anim"
      : artKey === "actor_pei" ? "v7_pei_anim"
      : artKey === "actor_lu" ? "v9_lu_anim"
      : artKey === "actor_yan" ? "v9_yan_anim"
      : null;
    if (sheetKey && hasAtlas(sheetKey)) {
      const d = ATLAS[sheetKey];
      const is8f = (d.cols * d.rows) >= 8;
      const frames = warded ? (is8f ? [6] : [0, 1])
        : attacking ? (is8f ? [4, 5, 6] : [3, 4, 5])
        : moving ? (is8f ? [2, 3] : [1, 2])
        : [0, 1];
      const fps = attacking ? 10 : moving ? 7.5 : 3.5;
      const frame = frames[Math.floor(nowSec * fps) % frames.length];
      return {
        sheet: sheetKey, cols: d.cols, rows: d.rows, frame,
        x, y: floorY, height: scaledH * d.hScale, ax: d.ax, ay: d.ay,
        flipX: facing < 0, isMultiFrame: true
      };
    }
    return {
      sheet: artKey, cols: 1, rows: 1, frame: 0,
      x, y: floorY, height: scaledH, ax: 0.5, ay: 0.90,
      flipX: facing < 0, isMultiFrame: false
    };
  }

  function samplePet(petId, petActor, petLevel, nowSec) {
    const map = {
      fox: "v9_pet_fox_anim",
      turtle: "v9_pet_turtle_anim",
      roc: "v9_pet_roc_anim",
      sword_spirit: "v9_pet_sword_anim"
    };
    const isAerial = petId === "roc" || petId === "sword_spirit";
    const lv = Math.max(1, Math.min(5, Math.floor(Number(petLevel) || 1)));
    const evoScale = lv >= 5 ? 1.15 : lv >= 3 ? 1.00 : 0.86;
    const depthScale = (typeof V8StageSpace !== "undefined" && V8StageSpace.getDepthScale) ? V8StageSpace.getDepthScale(petActor.y) : 1.0;
    const sheetKey = map[petId] || "v9_pet_fox_anim";
    const baseH = (isAerial ? 78 : 70) * evoScale * depthScale * ((petActor.dharmaBoost || 0) > 0 ? 1.32 : 1.0);
    const hoverY = isAerial ? (-26 + sin(nowSec * 4.4) * 6) : 0;
    if (hasAtlas(sheetKey)) {
      const d = ATLAS[sheetKey];
      const st = petActor.animState || "idle";
      let frame = 0;
      if (st === "attack") frame = 4;
      else if (st === "joy") frame = 5;
      else if (st === "move") frame = [2, 3][Math.floor(nowSec * 9.5) % 2];
      else frame = [0, 1][Math.floor(nowSec * 4.2) % 2];
      return {
        sheet: sheetKey, cols: d.cols, rows: d.rows, frame,
        x: petActor.x, y: petActor.y + (isAerial ? 10 : 22) + hoverY,
        shadowY: petActor.y + 22,
        height: baseH * d.hScale, ax: d.ax, ay: d.ay,
        flipX: (petActor.facing || 1) < 0, isAerial, lv, depthScale, isMultiFrame: true
      };
    }
    const fallbackArt = (typeof SPIRIT_PETS !== "undefined" && SPIRIT_PETS[petId]?.art) || "pet_fox";
    return {
      sheet: fallbackArt, cols: 1, rows: 1, frame: 0,
      x: petActor.x, y: petActor.y + 10 + hoverY, shadowY: petActor.y + 22,
      height: baseH * 0.85, ax: 0.5, ay: 0.65,
      flipX: (petActor.facing || 1) < 0, isAerial, lv, depthScale, isMultiFrame: false
    };
  }

  function sampleSpirit(kind, age, phase = "fly") {
    if (kind === "crane" && hasAtlas("v7_crane_flight")) {
      const d = ATLAS.v7_crane_flight;
      // Continuous fluid 8-frame wingbeat at 14fps
      const frame = Math.floor(Math.max(0, age) * 14.5) % 8;
      return { sheet: "v7_crane_flight", cols: d.cols, rows: d.rows, frame, ax: d.ax, ay: d.ay };
    }
    if (kind === "carp" && hasAtlas("v7_carp_swim")) {
      const d = ATLAS.v7_carp_swim;
      // Row 0 [0..3]: graceful S-curve swim; Row 1 [4..7]: coiled breach & arched Dragon-Gate leap!
      const frame = phase === "leap"
        ? 4 + Math.min(3, Math.floor(clamp(age, 0, 0.999) * 4))
        : Math.floor(Math.max(0, age) * 10.5) % 4;
      return { sheet: "v7_carp_swim", cols: d.cols, rows: d.rows, frame, ax: d.ax, ay: d.ay };
    }
    return null;
  }

  return {
    ATLAS,
    HERO_CLIPS,
    hasAtlas,
    sampleHero,
    sampleEnemy,
    sampleCompanion,
    samplePet,
    sampleSpirit,
    get lastHeroSample() { return heroState.lastSample; },
    reset() {
      heroState.clip = "idle";
      heroState.t = 0;
      heroState.scarf = [];
      heroState.lastSample = null;
    }
  };
})();

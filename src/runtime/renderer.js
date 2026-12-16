  // ==================== 10. SHADER-GRADE GUOFENG 2.5D CANVAS RENDERER (WITH SKY LOOT BEAMS!) ====================
  const canvas = document.getElementById("fx-canvas");
  const ctx = canvas.getContext("2d");
  const rainDrops = Array.from({ length: 70 }, (_, i) => ({
    x: (i * .61237) % 1, y: (i * .37192) % 1,
    l: 11 + (i * 7) % 15, speed: .65 + (i * .239) % .66
  }));

  function resizeCanvas() {
    const w = window.innerWidth, h = window.innerHeight;
    if (w < 2 || h < 2 || (canvas.width === w && canvas.height === h)) return;
    if (game && canvas.width && canvas.height) {
      // Playfield coordinates are CSS pixels. Keep the same position on the plaza
      // when toggling fullscreen. Never respawn a room or reset its timers.
      const sx = w / canvas.width, sy = h / canvas.height;
      const seen = new Set();
      const paired = ["aim","target","flankTarget","lungeStart","camFocus","impact","core",
        "start","claw","shoulder","eye","ship","mid"];
      const remap = obj => {
        if (!obj || typeof obj !== "object" || seen.has(obj)) return;
        seen.add(obj);
        if (Array.isArray(obj)) { obj.forEach(remap); return; }
        const scalePoint = (x, y) => {
          if (Number.isFinite(obj[x]) && Number.isFinite(obj[y])) {
            obj[x] *= sx;
            obj[y] *= sy;
          }
        };
        scalePoint("x", "y");
        scalePoint("cx", "cy");
        for (let i=0; i<=2; i++) scalePoint("x"+i, "y"+i);
        for (const p of paired) scalePoint(p+"X", p+"Y");
        for (const k of ["afterimages","scarfPts","trail","strikes","clones","towers","cloudStreaks","laserNets"]) {
          if (Array.isArray(obj[k])) remap(obj[k]);
        }
      };
      remap(arena);
      remap(pointer.moveTarget);
      for (const key of [
        "player","coop2P","enemies","swords","drops","props","projectiles","zones","activeAllies","giantSword",
        "domain","qimenArray","sanqingState","sectDefense","tribulation","ravineGlide","cloudFlight","titanClimbCine",
        "warshipStrike","bladeClash","deathAnims","shockRings","groundSweeps","waterPools","fireZones","frostPools",
        "skyBolts","bossBeams","slashes","bladeArcs","lightnings","decals","sparks","ripples","floats","lotusVortexes",
        "thunderOrbs","jadeDecoys","switchVfxList","meteorBursts","blinkStreaks","soulAvatars","clashVfxList",
        "distortionRings","hoverChakrams","spatialRifts","radialBurst"
      ]) remap(arena[key]);
      remap(arena.ghostRecorder?.frames);
    }
    canvas.width = w;
    canvas.height = h;
  }
  window.addEventListener("resize", resizeCanvas);

  const GLOW_STAMPS = {};
  function getGlowStamp(rgbaCenter) {
    let st = GLOW_STAMPS[rgbaCenter];
    if (!st) {
      const c = document.createElement("canvas");
      c.width = 96; c.height = 96;
      const gctx = c.getContext("2d");
      const g = gctx.createRadialGradient(48, 48, 2, 48, 48, 48);
      g.addColorStop(0, rgbaCenter);
      g.addColorStop(1, "rgba(0,0,0,0)");
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 96, 96);
      st = c;
      GLOW_STAMPS[rgbaCenter] = st;
    }
    return st;
  }

  const SPRITE_ANCHORS = Object.freeze({
    actor_player_battle: { ax: 0.5, ay: 0.86 },
    char_player_seated:  { ax: 0.5, ay: 0.86 },
    actor_shen:          { ax: 0.5, ay: 0.88 },
    actor_lu:            { ax: 0.5, ay: 0.88 },
    actor_pei:           { ax: 0.5, ay: 0.88 },
    actor_yan:           { ax: 0.5, ay: 0.88 },
    enemy_wolf:          { ax: 0.5, ay: 0.82 },
    enemy_warden:        { ax: 0.5, ay: 0.88 },
    enemy_serpent:       { ax: 0.5, ay: 0.86 },
    enemy_puppet:        { ax: 0.5, ay: 0.86 },
    enemy_shadow:        { ax: 0.5, ay: 0.86 },
    enemy_sentinel:      { ax: 0.5, ay: 0.86 },
    lotus_pedestal_shrine: { ax: 0.5, ay: 0.78 },
    prop_puppet_dummy:   { ax: 0.5, ay: 0.88 }
  });

  function setPlayerAnimState(state, dur = 0.26, opts = {}) {
    if (!arena || !arena.player) return;
    const p = arena.player;
    p.animState = state || "idle";
    p.animT = 0;
    p.animDur = Math.max(0.08, Number(dur) || 0.26);
    if (opts && typeof opts.recoilDir === "number") p.recoilDir = opts.recoilDir;
  }

  function computePlayerVisualPose(p, nowSec = 0) {
    const st = (p && p.animState) || "idle";
    const t = Math.max(0, (p && p.animT) || 0);
    const dur = Math.max(0.08, (p && p.animDur) || 0.25);
    const prog = Math.min(1, t / dur);
    const f = (p && p.facing) ? (p.facing < 0 ? -1 : 1) : 1;
    const rm = isReducedMotionActive();
    let ox = 0, oy = 0, sx = 1.0, sy = 1.0, rot = (p && p.lean) || 0;
    if (st === "idle") {
      const br = rm ? 0 : Math.sin(nowSec * 2.8) * 0.024;
      sx = 1 - br * 0.55;
      sy = 1 + br;
      rot = 0;
    } else if (st === "run") {
      const stride = rm ? 0 : Math.sin((p && p.bob) || nowSec * 10);
      oy = rm ? 0 : -Math.abs(stride) * 4.2;
      sx = 1.03;
      sy = 0.97;
      rot = f * 0.095;
    } else if (st === "light1" || st === "light2" || st === "light3" || st === "light4") {
      const stepIdx = Number(st.slice(5)) || 1;
      const swing = Math.sin(prog * Math.PI);
      const reach = stepIdx === 4 ? 13 : (6 + stepIdx * 2);
      ox = f * reach * swing;
      oy = stepIdx === 4 ? -6 * swing : -2.5 * swing;
      sx = 1 + (stepIdx === 4 ? 0.14 : 0.08) * swing;
      sy = 1 - (stepIdx === 4 ? 0.10 : 0.06) * swing;
      rot = f * (stepIdx % 2 === 1 ? 0.16 : -0.11) * swing;
    } else if (st === "heavy") {
      const wave = prog < 0.35 ? -(prog / 0.35) : Math.sin(((prog - 0.35) / 0.65) * Math.PI);
      ox = f * 14 * wave;
      oy = -5 * Math.max(0, wave);
      sx = 1 + 0.15 * Math.max(0, wave) - 0.06 * Math.max(0, -wave);
      sy = 1 - 0.11 * Math.max(0, wave) + 0.08 * Math.max(0, -wave);
      rot = f * 0.21 * wave;
    } else if (st === "dodge") {
      const dashW = 1 - prog * 0.65;
      ox = f * 10 * dashW;
      oy = 4 * dashW;
      sx = 1 + 0.18 * dashW;
      sy = 1 - 0.16 * dashW;
      rot = f * 0.22 * dashW;
    } else if (st === "hit") {
      const rec = 1 - prog;
      const rDir = (p && p.recoilDir) ? (p.recoilDir < 0 ? -1 : 1) : -f;
      ox = rDir * 9 * rec;
      oy = -2 * rec;
      sx = 1 - 0.08 * rec;
      sy = 1 + 0.07 * rec;
      rot = -rDir * 0.16 * rec;
    } else if (st === "knockdown") {
      ox = -f * 8;
      oy = 18;
      sx = 1.12;
      sy = 0.78;
      rot = -f * 0.92;
    } else if (st === "meditate") {
      oy = rm ? -3 : (-4 + Math.sin(nowSec * 2.6) * 2.4);
      rot = 0;
    }
    return {
      state: st,
      ox: Number(ox.toFixed(2)),
      oy: Number(oy.toFixed(2)),
      sx: Number(sx.toFixed(3)),
      sy: Number(sy.toFixed(3)),
      rot: Number(rot.toFixed(3)),
      hitFlash: Boolean(p && (p.hitFlash || 0) > 0)
    };
  }

  function getEnemyAttackSpec(e) {
    if (!e) return { kind: "slam", shape: "ellipse", r: 90, ellY: 0.56, originYOff: 14 };
    const isPeril = !!e.perilous;
    const isGrab = !!e.grabWindup;
    const isLow = !!e.lowSweepWindup;
    const tx = Number.isFinite(e.aimX) && (e.aimX !== 0 || e.aimY !== 0) ? e.aimX : (e.x + (e.facing || 1) * 180);
    const ty = Number.isFinite(e.aimY) && (e.aimX !== 0 || e.aimY !== 0) ? e.aimY : e.y;
    const aimAng = Math.atan2(ty - e.y, tx - e.x);

    if (isLow) {
      return { kind: "sweep", shape: "ellipse", r: e.isDummy ? 255 : e.isBoss ? 310 : 230,
        ellY: 0.56, originYOff: 14, moveName: "地脉裂波" };
    }
    if (isGrab) {
      // The grab resolves after the enemy lunges. Show the destination, not the starting point.
      return { kind: "grab", shape: "target_ellipse", x: e.x + (e.isDummy ? 0 : Math.cos(aimAng) * 62),
        y: e.y + (e.isDummy ? 0 : Math.sin(aimAng) * 40 + 14),
        r: e.r + (e.isDummy ? 90 : 58), ellY: e.isDummy ? 1 : 0.56, originYOff: 0, moveName: "暗金夺命投" };
    }
    if (e.isDummy) {
      return { kind: "drill", shape: "ellipse", r: isPeril ? 235 : e.r + 75,
        ellY: isPeril ? 0.56 : 1, originYOff: isPeril ? 12 : 0, moveName: "木人喂招" };
    }
    if (e.isBoss && e.id === "wolf" && isPeril) {
      return { kind: "blood_claw", shape: "cone", ang: aimAng, spread: e.partSevered ? 0.11 : 0.47,
        len: 310, originYOff: 0, moveName: "血月三连爪" };
    }
    if (e.isBoss && e.id === "serpent" && isPeril) {
      return {
        kind: "frost_barrage",
        shape: "cone",
        ang: aimAng,
        spread: 0.50,
        len: 255,
        originYOff: 0,
        frostPoolR: e.partSevered ? 0 : 92,
        aimX: tx,
        aimY: ty,
        moveName: "幽潭寒煞弹"
      };
    }
    if (e.attackType === "shot" && !isPeril) {
      return {
        kind: "shot_fan",
        shape: "cone",
        ang: aimAng,
        spread: e.enraged ? 0.44 : 0.26,
        len: 225,
        originYOff: 0,
        frostPoolR: 0,
        aimX: tx,
        aimY: ty,
        moveName: e.id === "serpent" ? "寒霜妖弹" : "妖元灵弹"
      };
    }
    // Boss signatures only. Ordinary monsters always use their base move geometry.
    if (e.isBoss && e.id === "puppet" && isPeril) {
      return {
        kind: "cross_crescent",
        shape: "cross",
        ang: aimAng,
        len: 250,
        halfW: 34,
        arms: e.partSevered ? 2 : 4,
        originYOff: 0,
        moveName: "十字剑波"
      };
    }
    if (e.isBoss && isPeril && e.id !== "warden") {
      return {
        kind: "sky_bolt",
        shape: "target_ellipse",
        x: tx,
        y: ty,
        r: 76,
        ellY: 0.56,
        originYOff: 0,
        moveName: "九霄天雷"
      };
    }
    if (e.attackType === "charge" && !isPeril) {
      return {
        kind: "charge",
        shape: "rect",
        len: e.isBoss ? 236 : 210,
        halfW: e.isBoss ? 24 : 18,
        dur: e.enraged ? 0.26 : 0.30,
        originYOff: 12,
        ang: aimAng,
        moveName: e.id === "shadow" ? "噬影疾冲" : "疾冲扑咬"
      };
    }
    return {
      kind: isPeril ? "perilous_slam" : "slam",
      shape: "ellipse",
      r: isPeril ? (e.r + 92) : (e.r + 74),
      ellY: 0.56,
      originYOff: 14,
      moveName: e.id === "sentinel" ? "雷戟镇岳劈" : (isPeril ? "陨岳重击" : "重劈震地")
    };
  }

  function getEnemyStateSnapshot(e) {
    const target = e || (arena && arena.enemies && arena.enemies[0]) || null;
    if (!target) return null;
    return {
      uid: target.uid,
      id: target.id,
      name: target.name,
      state: target.state,
      facing: target.facing || 1,
      x: Number((target.x || 0).toFixed(1)),
      y: Number((target.y || 0).toFixed(1)),
      timer: Number((target.timer || 0).toFixed(3)),
      perilous: !!target.perilous,
      lowSweepWindup: !!target.lowSweepWindup,
      grabWindup: !!target.grabWindup,
      attackType: target.attackType,
      attackSpec: getEnemyAttackSpec(target)
    };
  }

  function drawSprite(key, x, y, size, flipX = false, hitWhite = false, alpha = 1.0, sx = 1.0, sy = 1.0, rot = 0, anchorFoot = false) {
    // Detailed scenic variants have the same anchor as the compact menu icon.
    const im = IMG_CACHE["world_" + key] || IMG_CACHE[key];
    if (!im || !im.complete || im.naturalWidth === 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale((flipX ? -1 : 1) * sx, sy);
    const ratio = im.naturalWidth / im.naturalHeight;
    const dw = ratio >= 1 ? size : size * ratio;
    const dh = ratio >= 1 ? size / ratio : size;
    const anc = anchorFoot ? (SPRITE_ANCHORS[key] || { ax: 0.5, ay: 0.86 }) : { ax: 0.5, ay: 0.5 };
    const dx = -dw * anc.ax;
    const dy = -dh * anc.ay;
    ctx.drawImage(im, dx, dy, dw, dh);
    if (hitWhite) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha *= 0.72;
      ctx.drawImage(im, dx, dy, dw, dh);
    }
    ctx.restore();
  }

  function drawBaguaCircle(x, y, r, color, rot, alpha = 0.65, showGlyphs = true) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(1, 0.56);
    ctx.rotate(rot);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    if (showGlyphs && r >= 34) {
      ctx.font = `bold ${Math.max(9, Math.round(r * 0.22))}px serif`;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillText(BAGUA_GLYPHS[i], Math.cos(a) * r * 0.89, Math.sin(a) * r * 0.89);
      }
    }
    ctx.restore();
  }

  function drawPointLight(x, y, r, rgbaCenter) {
    const stamp = getGlowStamp(rgbaCenter);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(stamp, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  function drawSlicedDeathAnim(da) {
    const im = IMG_CACHE[da.art];
    if (!im || !im.complete || im.naturalWidth === 0) return;
    const ratio = im.naturalWidth / im.naturalHeight;
    const dw = ratio >= 1 ? da.size : da.size * ratio;
    const dh = ratio >= 1 ? da.size / ratio : da.size;
    const alpha = Math.max(0, 1 - da.t);
    const slide = da.t * 26;

    [-1, 1].forEach(half => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(da.x + half * slide, da.y - da.t * 16 + half * 5);
      ctx.rotate(half * da.t * 0.18);
      if (actorMotion.flip(da.art, da.flip)) ctx.scale(-1, 1);
      ctx.beginPath();
      if (half < 0) ctx.rect(-dw, -dh / 2, dw * 2, dh * 0.52);
      else ctx.rect(-dw, 0, dw * 2, dh * 0.55);
      ctx.clip();
      ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      // Fast zero-filter additive flash pass (replaces software ctx.filter stall)
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha * Math.min(0.65, 0.25 + da.t * 0.45);
      ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    });

    if (da.t < 0.45) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (0.45 - da.t) * 2.1;
      ctx.translate(da.x, da.y);
      ctx.rotate(da.ang);
      ctx.strokeStyle = "#fff6cc";
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-dw * 0.65, 0); ctx.lineTo(dw * 0.65, 0); ctx.stroke();
      ctx.restore();
    }
  }

  function drawLuminousSword(x, y, ang, tint = "jade", scale = 1.0) {
    const bSkin = (game && game.cosmetics && game.cosmetics.bladeSkin) || "celadon";
    const sAura = (game && game.cosmetics && game.cosmetics.swordAura) || "azure_jade";
    const auraSpec = sAura !== "azure_jade" ? WARDROBE_OPTIONS.swordAura.find(o => o.id === sAura) : null;
    const glowCol = auraSpec ? auraSpec.col
      : (tint === "crimson" || bSkin === "crimson_demon") ? "#ff4d5e"
      : (tint === "gold" || bSkin === "gold_greatsword") ? "#ffe27a"
      : (tint === "frost" || bSkin === "frost_crystal") ? "#80ecff"
      : tint === "thunder" ? "#d69eff" : "#4ad2b8";
    const edgeCol = auraSpec ? auraSpec.accent : (bSkin === "crimson_demon" ? "#ffd6dc" : tint === "gold" ? "#fff6cc" : tint === "thunder" ? "#f2dcff" : "#e6fffb");
    const halfW = bSkin === "gold_greatsword" ? 5.6 : bSkin === "frost_crystal" ? 4.4 : 3.8;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(scale, scale);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const hg = ctx.createLinearGradient(-16, 0, 25, 0);
    hg.addColorStop(0, "rgba(0,0,0,0)");
    hg.addColorStop(0.5, glowCol);
    hg.addColorStop(1, "#ffffff");
    ctx.strokeStyle = hg;
    ctx.lineWidth = 5.0;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(23, 0); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-7, -halfW);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-7, halfW);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-7, -3.8);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-7, 3.8);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#f8d878";
    ctx.strokeStyle = "#8a5612";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-9, -7.2);
    ctx.lineTo(-11.5, -4.5);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-11.5, 4.5);
    ctx.lineTo(-9, 7.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#9e631b";
    ctx.fillRect(-16.5, -1.5, 6, 3);
    ctx.fillStyle = "#ffe89e";
    ctx.beginPath(); ctx.arc(-17.5, 0, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const GROUND_SHADOW_STAMP = (() => {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const gctx = c.getContext("2d");
    const g = gctx.createRadialGradient(64, 32, 4, 64, 32, 60);
    g.addColorStop(0, "rgba(2, 7, 10, 0.74)");
    g.addColorStop(0.45, "rgba(3, 10, 14, 0.44)");
    g.addColorStop(0.78, "rgba(4, 12, 16, 0.14)");
    g.addColorStop(1, "rgba(4, 12, 16, 0)");
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 128, 64);
    return c;
  })();

  function drawGroundedShadow(x, y, rx, ry, alpha = 1.0) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(GROUND_SHADOW_STAMP, x - rx * 1.32, y - ry * 1.32, rx * 2.64, ry * 2.64);
    ctx.restore();
  }

  let frameNameplates = [];
  function drawNameplatePill(text, subText, x, y, accentCol = "#ffe89e", showSub = false) {
    frameNameplates.push({ text, subText, x, y, accentCol, showSub });
  }

  function drawSingleFlyingSwordWithTrail(sw, swordTint, isRing, alphaMult = 1.0, scaleMult = 1.0, suppressTrail = false) {
    if (!suppressTrail) artsEffects.flight(sw, swordTint, isRing, alphaMult, scaleMult);
    const guide = sw.trail[sw.trail.length - 2];
    const dx = guide ? sw.x - guide.x : 0;
    const dy = guide ? sw.y - guide.y : 0;
    const a = Math.hypot(dx, dy) > 1.2 ? Math.atan2(dy, dx) : (Number.isFinite(sw.restAng) ? sw.restAng : (sw.angle || 0));
    const skin = game?.cosmetics?.bladeSkin;
    const c = skin === "crimson_demon" ? "blood" : skin === "gold_greatsword" ? "ivory" : pigment.tint(swordTint);
    pigment.sabre(sw.x, sw.y, a, (sw.state === "orbit" && !isRing ? 36 : 63) * scaleMult, c, alphaMult);
  }


  // ==================== Q4 (F25) VOL 1 & SANCTUM 3-LAYER ATMOSPHERIC DEPTH + UNIFIED PARALLAX ====================
  let _lastBgTransform = "";
  let _lastBgFilter = "";
  let _lastCanvasFilter = "";
  const visualLayersRuntime = {
    enabled: true,
    reducedMotion: false,
    stageMode: "vol1",
    bgParallaxX: 0,
    bgParallaxY: 0,
    fgOffsetX: 0,
    fgOffsetY: 0,
    fgMarginPct: 0.11,
    activeDrawn: false
  };
  function getVisualLayersState() {
    return Object.assign({}, visualLayersRuntime, {
      enabled: Boolean(a11ySettings && a11ySettings.enhancedVisualLayers),
      reducedMotion: isReducedMotionActive()
    });
  }
  function setVisualLayersEnabled(flag) {
    a11ySettings.enhancedVisualLayers = Boolean(flag);
    saveA11ySettings();
    return getVisualLayersState();
  }
  const trackingCamera={scale:1,x:0,y:0,last:0,epoch:-1};
  function renderArenaCanvas(renderDt = 1 / 60) {
    const safeDt = Math.max(0.001, Math.min(0.05, Number(renderDt) || 1 / 60));
    const w = canvas.width, h = canvas.height;
    const rm = isReducedMotionActive();
    const nowSec = worldArt.artTime(performance.now() * .001, rm);

    // V7.0 Master WebGL2 Scene Pipeline (active for all combat, Sanctum, exploration, Boss Rush, Tower & Dojo;
    // falls back seamlessly ONLY for rare 2D-only minigame cinematics or WebGL2-absent environments).
    const useLegacy2DOnly = Boolean(
      arena.cloudFlight?.active || arena.ravineGlide || arena.titanClimbCine || arena.bladeClash || arena.showHitboxes
    );
    if (!useLegacy2DOnly && typeof V7Renderer !== "undefined" && V7Renderer.render(ctx, w, h, nowSec)) {
      return;
    }
    const bgDomFallback = document.getElementById("stage-bg-img");
    if (bgDomFallback && bgDomFallback.style.opacity === "0") bgDomFallback.style.opacity = "1";

    ctx.clearRect(0, 0, w, h);
    const degLvl = getEffectivePerfDegradeLevel();
    const layersOn = Boolean(a11ySettings && a11ySettings.enhancedVisualLayers) && degLvl < 2;
    const isDepthScene = Boolean(arena.sanctumMode || arena.towerMode || (arena.stageIdx >= 0 && arena.stageIdx < STAGES.length));
    const depthModeKey = swordRoom.rainy ? "vol1" : swordRoom.active ? "practice" : arena.sanctumMode ? "sanctum" : `vol${Math.max(1, Math.min(STAGES.length, (arena.stageIdx || 0) + 1))}`;

    const bgEl = document.getElementById("stage-bg-img");
    const liveEnemies = arena.enemies.filter(e => e.hp > 0);
    const close = Boolean(game && liveEnemies.length > 0 && !photoMode.active && !arena.titanClimbCine && !arena.titanDualClash &&
      !arena.cloudFlight?.active && !arena.tribulation && !arena.sectDefense?.active && !arena.enemies.some(e => e.isTitan) &&
      (!arena.sanctumMode || swordRoom.active));
    const c = trackingCamera;
    const focus = duelControl.subject;
    const unit = arena.player;
    const gap = close ? Math.max(...liveEnemies.map(e => Math.hypot(e.x - unit.x, (e.y - unit.y) * 1.55)), 0) : w;
    const desired = close && !rm ? 1 + Math.min(.24, Math.max(0, (w * .49 - gap) / Math.max(1, w * .78))) : 1;
    const lens = photoMode.active || rm ? 1 : desired * Math.min(1.18, Math.max(1, arena.camZoom || 1));
    const cx = close ? (focus?.hp > 0 ? unit.x * .64 + focus.x * .36 : unit.x) : w * .5;
    const cy = close ? (focus?.hp > 0 ? unit.y * .64 + focus.y * .36 : unit.y) - 18 : h * .5;
    const vx = arena.camFocusT > 0 && Number.isFinite(arena.camFocusX) ? cx * .47 + arena.camFocusX * .53 : cx;
    const vy = arena.camFocusT > 0 && Number.isFinite(arena.camFocusY) ? cy * .47 + arena.camFocusY * .53 : cy;
    const limit = (z, half) => Math.max(-half * (lens - 1), Math.min(half * (lens - 1), (half - z) * lens * .8));
    const mix = rm || photoMode.active || c.epoch !== arena.stageEpoch ? 1 : 1 - Math.exp(-Math.min(.055, Math.max(0, nowSec - c.last)) * 11);
    c.scale += (lens - c.scale) * mix;
    c.x += (limit(vx, w / 2) - c.x) * mix;
    c.y += (limit(vy, h / 2) - c.y) * mix;
    c.epoch = arena.stageEpoch; c.last = nowSec;

    const effZoom = photoMode.active ? Math.max(1 / 1.08, photoMode.zoom) : c.scale;
    const effShakeScale = rm || arena.paused || photoMode.active ? 0 : (a11ySettings.shakeScale || 0);
    const kickX = rm || arena.paused || photoMode.active ? 0 : (arena.camKickX || 0) * effShakeScale;
    const kickY = rm || arena.paused || photoMode.active ? 0 : (arena.camKickY || 0) * effShakeScale;
    // Non-aliased dual-frequency damped shake (eliminates 60Hz Nyquist beating from sin(t*179)!)
    const effShake = arena.shake > 0.2 && effShakeScale > 0.01 ? arena.shake * effShakeScale : 0;
    const shakeX = effShake > 0 ? (Math.sin(nowSec * 73) * 0.62 + Math.cos(nowSec * 137) * 0.38) * effShake * 0.68 : 0;
    const shakeY = effShake > 0 ? (Math.cos(nowSec * 89) * 0.58 + Math.sin(nowSec * 151) * 0.42) * effShake * 0.64 : 0;

    const bleed = Math.max(0, (effZoom * 1.08 - 1) / 2);
    // Synchronize background floor transform with canvas camera, kick & shake so actors never slide on tiles!
    const bgPx = photoMode.active ? Math.max(-bleed * w, Math.min(bleed * w, photoMode.panX)) : (rm ? 0 : (c.x + kickX + shakeX * c.scale));
    const bgPy = photoMode.active ? Math.max(-bleed * h, Math.min(bleed * h, photoMode.panY)) : (rm ? 0 : (c.y + kickY + shakeY * c.scale));
    visualLayersRuntime.enabled = Boolean(a11ySettings && a11ySettings.enhancedVisualLayers);
    visualLayersRuntime.reducedMotion = rm;
    visualLayersRuntime.stageMode = arena.sanctumMode ? "sanctum" : `stage_${arena.stageIdx}`;
    visualLayersRuntime.biomeKey = depthModeKey;
    visualLayersRuntime.bgParallaxX = Number(bgPx.toFixed(2));
    visualLayersRuntime.bgParallaxY = Number(bgPy.toFixed(2));
    visualLayersRuntime.fgOffsetX = rm ? 0 : Number(Math.max(-18, Math.min(18, c.x * -1.1)).toFixed(2));
    visualLayersRuntime.fgOffsetY = rm ? 0 : Number(Math.max(-10, Math.min(10, c.y * -1.1)).toFixed(2));
    visualLayersRuntime.activeDrawn = Boolean(layersOn && isDepthScene);

    const filterCss = photoMode.active
      ? (photoMode.filter === "ink" ? "grayscale(0.88) contrast(1.32) brightness(1.06)"
        : photoMode.filter === "thunder" ? "hue-rotate(28deg) saturate(1.38) contrast(1.14)"
        : photoMode.filter === "ember" ? "sepia(0.38) saturate(1.48) contrast(1.15)" : "none")
      : "none";
    if (bgEl) {
      if (bgEl.style.transition !== (photoMode.active || rm ? "none" : "")) {
        bgEl.style.transition = photoMode.active || rm ? "none" : "";
      }
      if (_lastBgFilter !== filterCss) {
        bgEl.style.filter = filterCss === "none" ? "" : filterCss;
        _lastBgFilter = filterCss;
      }
      const nextTransform = (photoMode.active || Math.abs(effZoom - 1) > 0.002 || Math.abs(bgPx) > 0.05 || Math.abs(bgPy) > 0.05)
        ? `translate(${bgPx.toFixed(1)}px, ${bgPy.toFixed(1)}px) scale(${effZoom.toFixed(3)})`
        : "translate(0px, 0px) scale(1.000)";
      if (_lastBgTransform !== nextTransform) {
        bgEl.style.transform = nextTransform;
        _lastBgTransform = nextTransform;
      }
    }
    if (_lastCanvasFilter !== filterCss) {
      canvas.style.filter = filterCss;
      _lastCanvasFilter = filterCss;
    }

    // Query counter opportunities once per frame & update smooth overlap dimming (120ms recovery)
    const opp = (!photoMode.active || !photoMode.uiHidden) && typeof combatIntent !== "undefined"
      ? combatIntent.describeCounterOpportunities()
      : { signals: [], primary: null, hasImminent: false, hasThreat: false };
    const signals = opp.signals;
    arena.lastPerilSignalActive = Boolean(opp.hasImminent || (signals && signals.some(s => s.ready)));
    if (typeof syncHudEdgeYield === "function") syncHudEdgeYield(w, h);
    const dWeight = typeof combatIntent !== "undefined"
      ? combatIntent.stepDangerBlend(safeDt, opp.hasImminent)
      : (signals.length ? 1 : 0);

    ctx.save();
    if (photoMode.active) {
      ctx.translate(w / 2 + photoMode.panX, h / 2 + photoMode.panY);
      ctx.scale(photoMode.zoom, photoMode.zoom); ctx.translate(-w / 2, -h / 2);
    } else if (!rm) {
      // Stable camera transform (NO shake, NO kick) captured for jitter-free pointer aiming!
      ctx.translate(w / 2 + c.x, h / 2 + c.y);
      ctx.scale(c.scale, c.scale); ctx.translate(-w / 2, -h / 2);
    }
    if (!photoMode.active) duelControl.camera(ctx.getTransform());

    // Now apply transient impact kick & shake for visual punch without affecting aiming!
    if (!photoMode.active && !rm && (Math.abs(kickX) > 0.01 || Math.abs(kickY) > 0.01 || effShake > 0)) {
      ctx.translate(kickX / Math.max(0.5, c.scale) + shakeX, kickY / Math.max(0.5, c.scale) + shakeY);
    }

    const artBiome = arena.cloudFlight ? "sky" : arena.bossRush ? "tomb" : arena.towerMode ? "vol4" : depthModeKey;
    const depthCache = layersOn && isDepthScene
      ? worldArt.depthPass(artBiome, w, h, nowSec, bgPx, bgPy, degLvl)
      : null;

    // 0b. V6.6 Unified Hero Pose Sample + Real-Time Water & Polished White-Jade Planar Character Reflections
    // Computes ONE authoritative `frameHeroSample` used identically by reflections, shadows, hero render, and fingertip VFX!
    let frameHeroSample = null;
    if (game && arena.player) {
      const pRef = arena.player;
      const activeArt = getActivePlayableSpec().sprite;
      const onMountRef = !!arena.mountState?.active;
      const mountOffRef = onMountRef ? 36 : 0;
      const liftRef = pRef.z || 0;
      const pHitRef = pRef.hitFlash > 0 || (!rm && (pRef.hyperArmorTimer || 0) > 0 && Math.floor(nowSec * 14) % 2 === 0);
      frameHeroSample = actorMotion.sampleHero(pRef, activeArt, pRef.y + 34 - mountOffRef - liftRef, nowSec, pHitRef, onMountRef);
    }
    if (game && degLvl < 1) {
      const reflAlpha = (arena.sanctumMode || arena.stageIdx === 0 || arena.stageIdx === 2 || arena.stageIdx === 4) ? 0.19 : 0.12;
      ctx.save();
      const reflSkew = rm ? 0 : Math.sin(nowSec * 3.2) * 0.05;
      const pRef = arena.player;
      if (frameHeroSample) {
        actorMotion.drawHeroReflection(frameHeroSample, reflAlpha, reflSkew, pRef.z || 0);
      }
      for (const e of arena.enemies) {
        const eImg = IMG_CACHE["world_" + e.art] || IMG_CACHE[e.art];
        if (!eImg || !eImg.complete || !eImg.naturalWidth) continue;
        const eh = e.isBoss ? 156 : e.isTreasure ? 64 : 98;
        const ew = eh * (eImg.naturalWidth / Math.max(1, eImg.naturalHeight));
        const eFlip = actorMotion.flip(e.art, e.facing !== undefined ? e.facing < 0 : e.x > pRef.x);
        ctx.save();
        ctx.globalAlpha = reflAlpha * 0.82 * Math.max(0.25, 1 - (e.airborneZ || 0) / 110);
        ctx.translate(e.x, e.y + e.r * 0.68);
        ctx.transform(eFlip ? -1 : 1, 0, -reflSkew, -0.38, 0, 0);
        ctx.drawImage(eImg, -ew / 2, -eh * (e.art === "enemy_wolf" ? 0.86 : 0.96), ew, eh);
        ctx.restore();
      }
      ctx.restore();
    }

    // 1. Central Plaza Spirit Vein Eye (on-demand only: subtle water ripple when distant, rune ONLY when near & idle/meditate-ready)
    const center = getPlazaCenter(w, h);
    const inEye = game && Math.hypot(arena.player.x - center.x, (arena.player.y - center.y) / 0.58) < 76;
    const playerBusyEye = Boolean(
      duelControl.holdingRight ||
      (typeof playerAction !== "undefined" && playerAction.current) ||
      (typeof rainSpirits !== "undefined" && (rainSpirits.windowLeft() > 0 || rainSpirits.current))
    );
    if (game && !cutscene.active && !arena.sanctumMode && arena.enemies.length === 0 && !playerBusyEye && !swordRoom.active) {
      if (inEye) {
        drawBaguaCircle(center.x, center.y, 58, "#ffe28a", nowSec * 0.30, 0.54, true);
        if (!arena.player.meditating && !arena.drops.length && !arena.nearbyProp) {
          drawNameplatePill("灵眼 · " + formatKeyCodeShort(keybinds.meditate.kb) + " 吐纳", "", center.x, center.y + 66);
        }
      } else {
        // Distant empty plaza: faint water surface ripple only (zero distracting full Bagua floor seal!)
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.scale(1, 0.56);
        const rip = rm ? 0.5 : (nowSec * 0.42) % 1;
        ctx.strokeStyle = "rgba(153, 229, 219, 0.20)";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, 18 + rip * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(153, 229, 219, 0.11)";
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    for (const d of arena.decals) {
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.translate(d.x, d.y);
      ctx.scale(1, 0.56);
      ctx.rotate(d.ang);
      if (d.kind === "spider_crack") {
        ctx.fillStyle = "rgba(5, 10, 12, 0.48)";
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(248, 216, 138, 0.62)";
        ctx.lineWidth = 1.8;
        for (let b = 0; b < 7; b++) {
          const ba = (b * Math.PI * 2) / 7 + 0.2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ba) * d.r * 0.52, Math.sin(ba) * d.r * 0.52);
          ctx.lineTo(Math.cos(ba + 0.16) * d.r, Math.sin(ba + 0.16) * d.r);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(10, 22, 26, 0.85)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.62, 0, Math.PI * 2); ctx.stroke();
      } else if (d.kind === "scorch") {
        ctx.fillStyle = "rgba(8, 5, 4, 0.52)";
        ctx.strokeStyle = "rgba(248, 205, 115, 0.48)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(8, 18, 22, 0.65)";
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(-d.r, 0); ctx.lineTo(d.r, 0); ctx.stroke();
      }
      ctx.restore();
    }

    // V16 Conductive Spirit Spring Water Pools (`灵泉水洼` / `雷泽感电` / `寒泉凝冰`) & Alchemical Fire Zones!
    for (const wp of arena.waterPools) {
      ctx.save();
      ctx.translate(wp.x, wp.y);
      ctx.scale(1, 0.56);
      const isElectro = wp.electroTimer > 0;
      const isFrozen = wp.frozenTimer > 0;
      ctx.fillStyle = isElectro ? "rgba(116, 68, 220, 0.36)" : isFrozen ? "rgba(135, 238, 255, 0.42)" : "rgba(28, 128, 152, 0.34)";
      ctx.strokeStyle = isElectro ? "#e2b8ff" : isFrozen ? "#ffffff" : "rgba(112, 245, 235, 0.58)";
      ctx.lineWidth = isElectro ? 2.6 : 1.6;
      ctx.beginPath(); ctx.arc(0, 0, wp.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = isElectro ? "#70ffe6" : "rgba(180, 250, 255, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, wp.r * (0.55 + Math.sin(nowSec * 3) * 0.08), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      if (isElectro) {
        drawPointLight(wp.x, wp.y, wp.r * 1.15, "rgba(195, 130, 255, 0.30)");
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#9effec";
        ctx.lineWidth = 2.0;
        for (let a = 0; a < 3; a++) {
          const ang1 = nowSec * 5 + a * 2.1;
          ctx.beginPath();
          ctx.moveTo(wp.x + Math.cos(ang1) * wp.r * 0.7, wp.y + Math.sin(ang1) * wp.r * 0.35);
          ctx.lineTo(wp.x + Math.cos(ang1 + 1.5) * wp.r * 0.3, wp.y + Math.sin(ang1 + 1.5) * wp.r * 0.18);
          ctx.lineTo(wp.x + Math.cos(ang1 + 2.9) * wp.r * 0.75, wp.y + Math.sin(ang1 + 2.9) * wp.r * 0.38);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const fz of arena.fireZones) {
      drawPointLight(fz.x, fz.y, fz.r * 1.1, "rgba(255, 128, 52, 0.32)");
      drawBaguaCircle(fz.x, fz.y, fz.r, "#ff9f43", nowSec * 1.6, 0.72, false);
    }
    for (const fp of arena.frostPools) {
      const fAlpha = Math.min(0.75, fp.life * 0.4);
      drawPointLight(fp.x, fp.y, fp.r, `rgba(90, 225, 255, ${(fAlpha * 0.35).toFixed(2)})`);
      drawBaguaCircle(fp.x, fp.y, fp.r, "#80ecff", -nowSec * 0.9, fAlpha, false);
    }

    for (const mb of arena.meteorBursts) {
      const mf = Math.max(0, 1 - mb.t);
      drawPointLight(mb.x, mb.y, mb.r * 1.25, `rgba(255, 224, 140, ${(0.45 * mf).toFixed(2)})`);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(mb.x, mb.y);
      ctx.scale(1, 0.62);
      drawSprite("vfx_sky_meteor_plunge", 0, 0, mb.r * (1.75 + mb.t * 0.85), false, false, 0.96 * mf, 1, 1, mb.t * 1.8);
      ctx.restore();
    }
    for (const sv of arena.switchVfxList) {
      const sf = Math.max(0, 1 - sv.t);
      drawPointLight(sv.x, sv.y, sv.r * 1.2, `rgba(255, 220, 130, ${(0.36 * sf).toFixed(2)})`);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(sv.x, sv.y);
      ctx.scale(1, 0.58);
      drawSprite("vfx_switch_yin_yang", 0, 0, sv.r * (1.8 + sv.t * 0.9), false, false, 0.95 * sf, 1, 1, sv.rot + sv.t * 3.8);
      ctx.restore();
    }
    for (const vx of arena.lotusVortexes) {
      const vf = Math.min(1, vx.life / Math.min(0.4, vx.maxLife));
      drawPointLight(vx.x, vx.y, vx.r * 1.15, `rgba(255, 226, 138, ${(0.32 * vf).toFixed(2)})`);
      ctx.save();
      ctx.translate(vx.x, vx.y);
      ctx.scale(1, 0.58);
      drawSprite("vfx_ink_dragon_slash", 0, 0, vx.r * 2.25, false, false, 0.92 * vf, 1, 1, vx.rot);
      ctx.restore();
    }

    for (const rp of arena.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.translate(rp.x, rp.y);
      ctx.scale(1, 0.54);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, rp.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Cast footprints and large silhouettes go under the danger pass (attenuated by dWeight).
    artsEffects.field(w, h, nowSec, rm, degLvl, dWeight);

    bladeShow.ground(rm, dWeight);

    for (const z of arena.zones) {
      drawBaguaCircle(z.x, z.y + 18, z.r, "#78ffe2", -nowSec * 0.85, 0.68, true);
      drawBaguaCircle(z.x, z.y + 18, z.r * 0.64, "#ffe28a", nowSec * 1.1, 0.42, false);
      drawPointLight(z.x, z.y + 10, z.r * 0.9, "rgba(74, 210, 184, 0.14)");
    }

    if (arena.sanctumMode && game) {
      const eyeLv = getSanctumLevel(game, "spirit_eye");
      const guardLv = getSanctumLevel(game, "guard_array");
      const eyeProp = arena.props.find(pr => pr.kind === "sanctum_spirit_eye");
      const ctr = eyeProp ? { x: eyeProp.x, y: eyeProp.y } : getPlazaCenter(w, h);
      const eyeR = 46 + (eyeLv - 1) * 14;
      const eyeCol = eyeLv >= 5 ? "#ffe28a" : eyeLv >= 3 ? "#70ffe6" : "#4ad2b8";
      // Progressive jade water channels radiating from Spirit Eye (Lv.2+ branches, Lv.4+ radiant lotus flow)
      if (!isSanctumDefenseState()) {
        drawBaguaCircle(ctr.x, ctr.y + 12, eyeR, eyeCol, nowSec * (0.24 + eyeLv * 0.06), 0.24 + eyeLv * 0.09, eyeLv >= 2);
        if (eyeLv >= 2) {
          ctx.save();
          ctx.globalAlpha = 0.22 + (eyeLv - 1) * 0.07;
          ctx.strokeStyle = eyeCol;
          ctx.lineWidth = eyeLv >= 4 ? 2.4 : 1.6;
          const branches = Math.min(6, eyeLv + 1);
          for (let bi = 0; bi < branches; bi++) {
            const ba = (bi * Math.PI * 2) / branches + nowSec * 0.05;
            ctx.beginPath();
            ctx.moveTo(ctr.x + Math.cos(ba) * 26, ctr.y + 12 + Math.sin(ba) * 15);
            ctx.lineTo(ctr.x + Math.cos(ba) * (eyeR + 28), ctr.y + 12 + Math.sin(ba) * (eyeR + 28) * 0.56);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (eyeLv >= 3) {
          drawBaguaCircle(ctr.x, ctr.y + 12, eyeR * 0.58, "#ffe28a", -nowSec * 0.45, 0.30 + (eyeLv - 2) * 0.08, false);
        }
        drawPointLight(ctr.x, ctr.y + 6, eyeR * 1.35, eyeLv >= 4 ? "rgba(255, 226, 138, 0.18)" : "rgba(112, 255, 230, 0.14)");
        // Lv.3+ Guard Array subtle north tower stone dais visible in rest courtyard
        if (guardLv >= 3 && isSanctumRest()) {
          const nBase = clampToPlaza(w * 0.50, h * 0.34, w, h);
          drawGroundedShadow(nBase.x, nBase.y + 18, 28, 13, 0.55);
          drawSprite("world_defense_sword_tower", nBase.x, nBase.y - 16, 76, false, false, 0.72);
        }
      }
    }

    for (const pr of arena.props) {
      const bLv = (pr.sanctumKey && game) ? getSanctumLevel(game, pr.sanctumKey) : 1;
      const isBloodProp = pr.kind === "blood_altar" || pr.kind === "spire_wager_altar";
      const ringCol = isBloodProp ? "#ff5e57"
        : pr.kind === "branch_portal" ? (pr.branch === "elite_loot" ? "#ff7870" : "#70ffe6")
        : pr.kind === "sanctum_portal" ? "#70ffe6"
        : pr.kind === "sanctum_upgrade" ? "#b998fa"
        : pr.kind === "encounter_stele" ? "#ffe28a"
        : pr.kind === "elem_stele" ? (pr.elem === "frost" ? "#80ecff" : "#d69eff")
        : pr.kind === "ascend_gate" ? "#ffe270"
        : (pr.kind === "portal" || pr.kind === "tower_next") ? "#ffe699"
        : bLv >= 4 ? "#ffe28a"
        : pr.choice === "help" ? "#4ad2b8" : "#d8b36a";

      // Ritual rings mark active interactions. Navigation portals no longer exist on combat floors.
      const isGate = pr.kind === "branch_portal";
      const isSanctumBuild = Boolean(isSanctumRest() && typeof V6_SANCTUM_BUILDING_KINDS !== "undefined" && V6_SANCTUM_BUILDING_KINDS.has(pr.kind));
      if ((pr.nearby && pr.kind !== "shen_rescue_talk") || isGate || pr.kind === "ward_pylon" || isBloodProp) {
        drawBaguaCircle(pr.x, pr.y + 24, pr.r + 4, ringCol, nowSec * (isGate ? .84 : .32), .64, isGate);
      }
      if (isSanctumBuild || isBloodProp || pr.kind === "ward_pylon" || pr.kind === "immortal_spring" || pr.kind === "field_merchant_stall") {
        drawPointLight(pr.x, pr.y + 8, pr.r * (1.45 + (bLv - 1) * 0.18), (isBloodProp || pr.branch === "elite_loot") ? "rgba(255, 82, 72, 0.18)" : bLv >= 3 ? "rgba(112, 255, 230, 0.22)" : "rgba(248, 215, 130, 0.15)");
      }

      if ((pr.nearby && pr.kind !== "shen_rescue_talk") || pr.progress > 0) {
        const pulse = 0.72 + Math.sin(nowSec * 5.2) * 0.24;
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.strokeStyle = (isBloodProp || pr.branch === "elite_loot") ? "#ff6b6b" : "#70ffe6";
        ctx.globalAlpha = pr.nearby ? pulse : 1;
        ctx.lineWidth = pr.nearby ? 3.8 : 4.5;
        ctx.beginPath();
        const span = pr.progress > 0 ? pr.progress * Math.PI * 2 : Math.PI * 2;
        ctx.ellipse(0, 24, pr.r + 9, (pr.r + 9) * 0.54, 0, -Math.PI / 2, -Math.PI / 2 + span);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Grounded Drops (V6.0 F1: NO sky-piercing beams or floating text during active combat!)
    const dropsInCombat = typeof getBattleScenePhase === "function" && ["clash", "counter_urgent", "entering"].includes(getBattleScenePhase());
    for (const d of arena.drops) {
      if (d.kind === "gear" && d.gear) {
        const rCol = RARITIES[d.gear.rarity].color;
        if (dropsInCombat) {
          // Low-luminance grounded rarity trace only — zero pillar or text obstructing combat readability
          drawPointLight(d.x, d.y + 4, 24, rCol);
          ctx.save();
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = rCol;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(d.x, d.y + 6, 13, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          drawSprite(d.gear.art, d.x, d.y - 2, 24, false, false, 0.82);
          ctx.restore();
          continue;
        }
        drawPointLight(d.x, d.y + 4, 34, rCol);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const bg = ctx.createLinearGradient(d.x, d.y, d.x, d.y - (32 + d.gear.rarity * 8));
        bg.addColorStop(0, rCol);
        bg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = bg;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2.6 + d.gear.rarity * 0.6;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - (32 + d.gear.rarity * 8)); ctx.stroke();
        ctx.restore();
        drawSprite(d.gear.art, d.x, d.y - 5 + Math.sin(nowSec * 3.5) * 2, 30);
        continue;
      }

      const dropLightCol = d.kind === "qi" ? "rgba(74, 210, 184, 0.35)"
        : d.kind === "dew" ? "rgba(128, 236, 255, 0.42)"
        : d.kind === "lotus" ? "rgba(255, 165, 224, 0.44)"
        : d.kind === "soul" ? "rgba(199, 146, 255, 0.46)"
        : d.kind === "dao" ? "rgba(255, 216, 107, 0.52)"
        : "rgba(248, 220, 130, 0.35)";
      drawPointLight(d.x, d.y + 4, 26, dropLightCol);
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.kind === "sacred_core") { drawPointLight(0, 0, 48, "rgba(255, 210, 95, 0.55)"); drawSprite("item_dao", 0, -6 + Math.sin(nowSec * 5) * 4, 38); }
      else if (d.kind === "herb") drawSprite("item_herb", 0, 0, 30);
      else if (d.kind === "dew") drawSprite("item_dew", 0, 0, 28);
      else if (d.kind === "core") drawSprite("item_core", 0, 0, 28);
      else if (d.kind === "jade") drawSprite("item_jade", 0, 0, 29);
      else if (d.kind === "lotus") drawSprite("item_lotus", 0, 0, 30);
      else if (d.kind === "soul") drawSprite("item_soul", 0, 0, 30);
      else if (d.kind === "dao") drawSprite("item_dao", 0, -2 + Math.sin(nowSec * 4) * 3, 32);
      else if (d.kind === "stone") drawSprite("item_jade", 0, 0, 22);
      else {
        ctx.shadowColor = "#4ad2b8";
        ctx.fillStyle = "#80ffea";
        ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 3.0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // PASS 1 of Danger Telegraphs (Under Actors): soft area fill & progress tint
    for (const signal of signals) {
      worldArt.groundSignalFill(signal);
    }

    // Companion Spirit-Link Formation Tethers (`三才同心剑链`) & Jade Decoys & Thunder Orbs!
    if (game && arena.activeAllies.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      arena.activeAllies.forEach(al => {
        const lg = ctx.createLinearGradient(arena.player.x, arena.player.y, al.x, al.y);
        lg.addColorStop(0, "rgba(255, 230, 150, 0.65)");
        lg.addColorStop(0.5, al.color);
        lg.addColorStop(1, "rgba(112, 255, 230, 0.65)");
        ctx.strokeStyle = lg;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(arena.player.x, arena.player.y + 6);
        ctx.lineTo(al.x, al.y + 6);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();
    }

    for (const dc of arena.jadeDecoys) {
      drawPointLight(dc.x, dc.y, 68, "rgba(112, 255, 230, 0.32)");
      drawSprite("actor_player_battle", dc.x, dc.y - 12, 102, dc.facing < 0, true, 0.65);
    }

    // V19 Sanctum Dojo 8s Ghost Avatar Playback (`剑道留影 · 金色半透明演武残影`)
    const ghostSample = getActiveGhostSample();
    if (ghostSample) {
      ctx.save();
      drawBaguaCircle(ghostSample.x, ghostSample.y + 32, 38, "#ffe28a", -nowSec * 2.4, 0.62, false);
      drawPointLight(ghostSample.x, ghostSample.y - 10 - ghostSample.z, 76, "rgba(255, 224, 130, 0.32)");
      drawSprite("actor_player_battle", ghostSample.x, ghostSample.y - 12 - ghostSample.z, 102, ghostSample.facing < 0, true, 0.56);
      if (ghostSample.slash) {
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(255, 230, 140, 0.78)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(ghostSample.x + ghostSample.facing * 24, ghostSample.y - 12 - ghostSample.z, 68, -0.9, 0.9);
        ctx.stroke();
      }
      drawNameplatePill("👻 剑道留影残影", ghostSample.posture === "xuanzhong" ? "玄重巨阙式" : "青莲疾剑式", ghostSample.x, ghostSample.y - 76 - ghostSample.z, "#ffe28a", false);
      ctx.restore();
    }

    // V19 Giant Translucent Boss Soul Dharma Avatars (`太虚镇妖魂印 · 妖王法相真身`)
    for (const sa of arena.soulAvatars) {
      const sf = Math.sin(Math.min(1, sa.t) * Math.PI);
      drawPointLight(sa.x, sa.y, 145, "rgba(255, 195, 110, 0.38)");
      drawBaguaCircle(sa.x, sa.y + 42, 74, sa.color, nowSec * 3.5, 0.78 * sf, true);
      drawSprite(sa.art, sa.x, sa.y - 22 - sa.t * 14, 172 + sa.t * 24, sa.facing < 0, true, 0.78 * sf);
      drawSprite("spirit_seal_emblem", sa.x, sa.y - 98, 54, false, false, 0.92 * sf);
    }

    for (const to of arena.thunderOrbs) artsEffects.thunderOrb(to);

    // V23 Celestial Phase Water Reflections (`星辉/血暮水面流光`) & Spatial Rift Cracks (`3秒太初裂空剑痕`)
    const celPhaseNow = getCurrentCelestialPhase();
    if ((celPhaseNow.id === "star_night" || celPhaseNow.id === "blood_dusk") && arena.waterPools && arena.waterPools.length) {
      for (const wp of arena.waterPools) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = celPhaseNow.waterCol;
        ctx.beginPath();
        ctx.ellipse(wp.x, wp.y, wp.r * 0.72, wp.r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        if (celPhaseNow.id === "star_night") {
          ctx.fillStyle = "#ffffff";
          for (let si = 0; si < 5; si++) {
            const sx = wp.x + Math.cos(nowSec * 1.3 + si * 1.4) * wp.r * 0.45;
            const sy = wp.y + Math.sin(nowSec * 1.7 + si * 2.1) * wp.r * 0.22;
            ctx.fillRect(sx, sy, 2.4, 2.4);
          }
        }
        ctx.restore();
      }
    }
    if (arena.spatialRifts && arena.spatialRifts.length) {
      for (const rf of arena.spatialRifts) {
        const x1 = rf.x - Math.cos(rf.ang) * (rf.len * 0.5), y1 = rf.y - Math.sin(rf.ang) * (rf.len * 0.5);
        const x2 = rf.x + Math.cos(rf.ang) * (rf.len * 0.5), y2 = rf.y + Math.sin(rf.ang) * (rf.len * 0.5);
        const alpha = Math.min(1, rf.life / 0.6);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(182, 118, 255, ${(0.85 * alpha).toFixed(2)})`;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) * 0.5 + Math.sin(nowSec * 24) * 7, (y1 + y2) * 0.5 - Math.cos(nowSec * 24) * 5);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(128, 255, 238, ${(0.95 * alpha).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (arena.qimenArray?.active) {
      const qa = arena.qimenArray;
      drawNameplatePill(qa.gate.name, qa.gate.sub, qa.x, qa.y + qa.r * 0.62 + 22, qa.gate.color, false);
    }
    // V21 Cloud-Sea High-Speed Parallax Streaks, Floating Ruin Pillars, Sky-Thunder Laser Nets & Giant Surf-Sword!
    if (arena.cloudFlight && arena.cloudFlight.active) {
      const cf = arena.cloudFlight;
      ctx.save();
      for (const cs of cf.cloudStreaks) {
        ctx.globalAlpha = cs.layer === 2 ? 0.58 : cs.layer === 1 ? 0.36 : 0.20;
        ctx.strokeStyle = cs.layer === 2 ? "#e2fff9" : cs.layer === 1 ? "#80ffea" : "#ffe28a";
        ctx.lineWidth = cs.layer === 2 ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(cs.x, cs.y);
        ctx.lineTo(cs.x + cs.len, cs.y);
        ctx.stroke();
      }
      // Sweeping Sky-Thunder Laser Nets (`天雷激光网`)
      ctx.globalCompositeOperation = "lighter";
      for (const ln of cf.laserNets) {
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 10;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(ln.x, ln.y - ln.hSpan * 0.5);
        ctx.lineTo(ln.x, ln.y + ln.hSpan * 0.5);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ln.x, ln.y - ln.hSpan * 0.5);
        ctx.lineTo(ln.x, ln.y + ln.hSpan * 0.5);
        ctx.stroke();
      }
      // Giant Luminous Surf-Sword beneath Player (`御剑破云巨剑`) & Octagonal Taixu Deflect Shield!
      const p = arena.player;
      const sy = p.y - (p.z || 42) + 28;
      ctx.globalAlpha = 0.95;
      drawLuminousSword(p.x + 8, sy, 0, "jade", 2.55);
      if ((p.skyDeflectTimer || 0) > 0 || (p.barrelRollTimer || 0) > 0) {
        ctx.strokeStyle = "#80ffea";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x + 12, p.y - (p.z || 42) - 6, 68, -1.25, 1.25);
        ctx.stroke();
        drawBaguaCircle(p.x, sy + 6, 62, "#70ffe6", nowSec * 8, 0.82, true);
      }
      ctx.restore();
    }
    // V20 Ravine Sword-Glide Golden-Jade Cable, Sect Defense Spirit Towers & Off-Hand Hovering Saw Chakrams!
    if (arena.ravineGlide) {
      const rg = arena.ravineGlide;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#70ffe6";
      ctx.lineWidth = 4.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(rg.x0, rg.y0);
      ctx.quadraticCurveTo(rg.cx, rg.cy, rg.x1, rg.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (arena.sectDefense && arena.sectDefense.active) {
      const sd = arena.sectDefense;
      const coreRatio = sd.maxCoreHp > 0 ? sd.coreHp / sd.maxCoreHp : 1;
      const coreCol = coreRatio < 0.35 ? "#ff6471" : coreRatio < 0.65 ? "#ffd865" : "#70ffe6";
      drawBaguaCircle(sd.coreX, sd.coreY + 26, 94, coreCol, nowSec * 1.2, 0.72, true);
      if ((sd.coreHitSideTimer || 0) > 0 && sd.coreHitDirAng != null) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, sd.coreHitSideTimer * 1.4);
        ctx.strokeStyle = "#ff6471";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(sd.coreX, sd.coreY + 20, 108, 60, 0, sd.coreHitDirAng - 0.55, sd.coreHitDirAng + 0.55);
        ctx.stroke();
        ctx.restore();
      }
      const modeLbl = { guard_core: "护核", intercept_near: "拦近", focus_boss: "压首领" };
      for (const tw of sd.towers) {
        const twArt = IMG_CACHE.world_defense_sword_tower ? "world_defense_sword_tower" : "prop_guardian_sword_pylon";
        drawGroundedShadow(tw.x, tw.y + 24, 34, 15, 0.85);
        drawBaguaCircle(tw.x, tw.y + 22, 42, tw.mode === "focus_boss" ? "#ffd865" : "#99e5db", -nowSec * 1.8, 0.55, false);
        drawSprite(twArt, tw.x, tw.y - 22 + Math.sin(nowSec * 3.0) * 3, 118, false, false, 0.98);
        drawNameplatePill(tw.name, modeLbl[tw.mode] || "护核", tw.x, tw.y - 88, "#99e5db", false);
      }
    }
    if (arena.hoverChakrams && arena.hoverChakrams.length) {
      for (const hc of arena.hoverChakrams) {
        pigment.seal(hc.x, hc.y + 8, hc.r * 0.96, -hc.rot * 0.6, hc.heavySaw ? "blood" : "iris", 0.56 * (1 - dWeight * 0.45), 0.62, "vfx_ink_dragon_slash");
        pigment.chakramSprite(hc.x, hc.y, hc.rot, hc.r * 0.84, hc.heavySaw ? "blood" : "iris", 0.94 * (1 - dWeight * 0.45), 0.62);
      }
    }
    // Live expanding groundSweeps are drawn cleanly in worldArt 2-pass danger overlay (never filling safe interior)
    for (const bs of arena.blinkStreaks) {
      const bf = Math.max(0, 1 - bs.t);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = bs.color;
      ctx.globalAlpha = bf;
      ctx.lineWidth = 8 * bf + 1.5;
      ctx.beginPath(); ctx.moveTo(bs.x1, bs.y1); ctx.lineTo(bs.x2, bs.y2); ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6 * bf;
      ctx.beginPath(); ctx.moveTo(bs.x1, bs.y1); ctx.lineTo(bs.x2, bs.y2); ctx.stroke();
      ctx.restore();
    }
    for (const sr of arena.shockRings) {
      const fade = Math.max(0, 1 - sr.r / sr.maxR);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = fade * 0.9;
      ctx.translate(sr.x, sr.y);
      ctx.scale(1, 0.56);
      ctx.strokeStyle = sr.color;
      ctx.shadowColor = sr.color;
      ctx.lineWidth = 5 * fade + 1.5;
      ctx.beginPath(); ctx.arc(0, 0, sr.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    for (const bm of arena.bossBeams) {
      ctx.save();
      ctx.translate(bm.x, bm.y);
      ctx.rotate(bm.t < 0 ? bm.startAng : bm.curAng);
      if (bm.t < 0) {
        ctx.strokeStyle = "rgba(255, 120, 110, 0.72)";
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bm.len, 0); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.globalCompositeOperation = "lighter";
        const lg = ctx.createLinearGradient(0, 0, bm.len, 0);
        lg.addColorStop(0, "#ffffff");
        lg.addColorStop(0.2, bm.color);
        lg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = lg;
        ctx.shadowColor = bm.color;
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bm.len, 0); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bm.len * 0.88, 0); ctx.stroke();
      }
      ctx.restore();
    }

    if (arena.tribulation) {
      for (const s of arena.tribulation.strikes) {
        drawBaguaCircle(s.x, s.y + 14, s.r, s.parried ? "#4ad2b8" : "#d69eff", nowSec * 3, 0.85, false);
        if (s.t < 1.0) {
          ctx.save();
          ctx.translate(s.x, s.y + 14);
          ctx.scale(1, 0.58);
          ctx.strokeStyle = "#fff5cc";
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, s.r * (1 - s.t), 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    }

    for (const da of arena.deathAnims) drawSlicedDeathAnim(da);

    const curStance = SWORD_STANCES[arena.stanceIdx].id;
    const chargingVolley = duelControl.charging;
    const stunnedBoss = arena.enemies.find(e => e.isBoss && e.state === "stun");
    const swordTint = (arena.comboCount >= 18 || (arena.player.zenStacks || 0) > 0) ? "gold" : arena.stageElement === "frost" ? "frost" : (arena.stageElement === "thunder" || hasLaw(game, "yinyang") || (game && game.school === "talisman")) ? "thunder" : "jade";

    // Sort at the shadow contact plane, independently sorting 2P Co-Op as well!
    const actors = [
      ...arena.props.map(pr => ({ kind: "prop", y: pr.y + 24, obj: pr })),
      ...arena.activeAllies.map(al => ({ kind: "ally", y: al.y + 31, obj: al })),
      ...arena.enemies.map(e => ({ kind: "enemy", y: e.y + e.r * 0.68, obj: e })),
      ...(game ? [{ kind: "player", y: arena.player.y + 34 + 9, obj: arena.player }] : []),
      ...(game && arena.coop2P && arena.coop2P.active ? [{ kind: "coop2p", y: arena.coop2P.y + 34, obj: arena.coop2P }] : [])
    ].sort((a, b) => a.y - b.y);

    for (const ac of actors) {
      if (ac.kind === "prop") {
        const pr = ac.obj;
        const pDist = game ? Math.hypot(arena.player.x - pr.x, arena.player.y - pr.y) : 999;
        const isSanctumZone = Boolean(isSanctumRest() && typeof V6_SANCTUM_BUILDING_KINDS !== "undefined" && V6_SANCTUM_BUILDING_KINDS.has(pr.kind));
        const isHovered = Math.hypot(pointer.x - pr.x, (pointer.y - pr.y + (isSanctumZone ? 16 : 12)) * 0.78) <= (pr.r || 36) + 20;
        const showSub = arena.nearbyProp !== pr && (isHovered ||
          pr.kind === "branch_portal" || pr.kind === "pedestal" ||
          (isSanctumZone && typeof sanctumGuideOpen !== "undefined" && sanctumGuideOpen));
        const accentCol = (pr.kind === "blood_altar" || pr.branch === "elite_loot") ? "#ff8780"
          : (pr.kind === "branch_portal") ? "#70ffe6"
          : isSanctumZone ? "#e2c393" : "#ffe89e";

        ctx.save();
        drawGroundedShadow(pr.x, pr.y + 24, pr.r * (isSanctumZone ? 1.15 : 0.96), pr.r * 0.44, isSanctumZone ? 0.72 : 0.92);

        if (isSanctumZone) {
          const zSize = pr.kind === "sanctum_mountain_gate" ? 156 : pr.kind === "sanctum_spirit_eye" ? 136 : pr.kind === "sanctum_craft_wing" || pr.kind === "sanctum_council_hall" ? 150 : 128;
          const focusNow = pr.nearby || isHovered;
          if (focusNow) {
            drawPointLight(pr.x, pr.y - 10, zSize * 0.85, "rgba(255, 224, 148, 0.24)");
          }
          if (pr.kind === "sanctum_craft_wing") {
            const cLv = game ? getSanctumLevel(game, "cauldron") : 1;
            drawPointLight(pr.x - 10, pr.y + 2, 54 + cLv * 9, "rgba(255, 142, 64, 0.24)");
            worldArt.forgeMotes(pr.x - 8, pr.y + 6, "taixu_craft_alchemy", nowSec, rm);
          }
          const artKey = (pr.art && IMG_CACHE[pr.art]) ? pr.art : "world_library";
          drawSprite(artKey, pr.x, pr.y + 24 - zSize * 0.40, zSize, false, false, 1.0);
          if (focusNow || (typeof sanctumGuideOpen !== "undefined" && sanctumGuideOpen)) {
            drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - zSize * 0.52, focusNow ? "#99e5db" : "#e2c393", showSub && !pr.nearby);
          }
        } else if (pr.kind === "sect_core") {
          const coreArt = IMG_CACHE.world_defense_core_altar ? "world_defense_core_altar" : "prop_guardian_sword_pylon";
          drawSprite(coreArt, pr.x, pr.y - 18, 134);
          drawNameplatePill(pr.name, "", pr.x, pr.y - 92, "#99e5db", false);
        } else if (pr.kind === "branch_portal") {
          const pArt = pr.portalArt || "portal_golden_lantern";
          drawSprite(pArt, pr.x, pr.y - 26, 134);
          drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 96, accentCol, showSub);
        } else if (pr.kind === "field_merchant_stall") {
          const mArt = IMG_CACHE.world_prop_field_merchant ? "world_prop_field_merchant" : "world_bazaar";
          drawSprite(mArt, pr.x, pr.y - 18, 126);
          drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 78, "#ffd28c", showSub);
        } else if (pr.kind === "immortal_spring") {
          const sArt = IMG_CACHE.world_prop_immortal_spring ? "world_prop_immortal_spring" : "prop_bagua_secret_gate";
          drawSprite(sArt, pr.x, pr.y - 6, 126, false, false, pr.used ? 0.58 : 1.0);
          drawNameplatePill(pr.used ? "太初灵泉（已汲）" : pr.name, pr.nearby || pr.used ? "" : pr.badge, pr.x, pr.y - 68, pr.used ? "#9ab5b0" : "#99e5db", showSub && !pr.used);
        } else if (pr.kind === "blood_altar") {
          const bArt = IMG_CACHE.world_prop_blood_altar ? "world_prop_blood_altar" : "icon_blade";
          drawSprite(bArt, pr.x, pr.y - 16, 118);
          drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 74, "#ff8780", showSub);
        } else if (pr.kind === "search_cache" || pr.kind === "field_traveler_altar" || pr.kind === "shrine_relic_table") {
          const cArt = IMG_CACHE.world_prop_search_cache ? "world_prop_search_cache" : "lotus_pedestal_shrine";
          drawSprite(cArt, pr.x, pr.y - 10, 102);
          drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 62, "#e2c393", showSub);
        } else if (pr.kind === "merchant_npc" || pr.kind === "sanctum_upgrade") {
          const isMarket = pr.kind === "merchant_npc";
          drawSprite(isMarket ? "world_bazaar" : "world_library", pr.x, pr.y - 14, 104);
          drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 66, isMarket ? "#ffd28c" : "#9cf8e4", showSub);
        } else if (pr.onLotus) {
          drawSprite("lotus_pedestal_shrine", pr.x, pr.y + 24, 82, false, false, 1.0, 1.0, 1.0, 0, true);
          const isFullActor = pr.art && pr.art.startsWith("actor_");
          const hover = rm ? 0 : (isFullActor ? Math.sin(nowSec * 2.4 + pr.x * 0.01) * 2.5 : Math.sin(nowSec * 3.2) * 4.5);
          drawSprite(pr.art, pr.x, pr.y - (isFullActor ? 26 : 14) + hover, isFullActor ? 108 : 54);
          drawNameplatePill(pr.bubble || pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - (isFullActor ? 84 : 58), accentCol, showSub || !!pr.bubble);
        } else if (pr.art && pr.art.startsWith("actor_")) {
          const ward = actorMotion.wardPose(pr, nowSec);
          const left = game && (pr.kind === "npc_ward" || pr.kind === "shen_rescue_talk" || pDist < 260) ? arena.player.x < pr.x : pr.x > w / 2;
          if (pr.kind === "shen_rescue_talk") {
            drawPointLight(pr.x, pr.y - 28, 76, "rgba(255, 224, 148, 0.24)");
          }
          actorMotion.companion(pr.art, pr.x, pr.y + 24, left, arena.sanctumMode ? 121 : 139, nowSec, 0, 0, 0, false, false, ward);
          if (pr.kind === "shen_rescue_talk") {
            // Minimal subtle gold diamond signal above Shen — NEVER pile long title + subtitle + tutorial over her!
            const bobY = rm ? 0 : Math.sin(nowSec * 3.1) * 3.5;
            const sy = pr.y - 122 + bobY;
            ctx.save();
            ctx.translate(pr.x, sy);
            ctx.fillStyle = "rgba(6, 20, 29, 0.78)";
            ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
            ctx.fillStyle = isHovered || pr.nearby ? "#fff5d6" : "#e2c393";
            ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(5.2, 0); ctx.lineTo(0, 6.5); ctx.lineTo(-5.2, 0); ctx.closePath(); ctx.fill();
            ctx.restore();
          } else {
            const showNpcPlate = !dropsInCombat && (isHovered || pr.nearby || (arena.sanctumMode && typeof sanctumGuideOpen !== "undefined" && sanctumGuideOpen));
            if (showNpcPlate) {
              drawNameplatePill(pr.name, pr.nearby ? "" : pr.badge, pr.x, pr.y - 108 + 26 * ward, accentCol, showSub);
            }
          }
        } else if (pr.destructible) {
          const pSize = pr.kind === "ward_pylon" ? 122 : pr.kind === "frost_crystal" ? 104 : pr.kind === "sword_remnant" ? 116 : 88;
          if (pr.kind === "ward_pylon") {
            const linkedBoss = arena.enemies.find(e => e.isBoss || e.isDummy);
            if (linkedBoss) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              ctx.strokeStyle = "rgba(255, 216, 110, 0.78)";
              ctx.lineWidth = 3.2;
              ctx.setLineDash([8, 6]);
              ctx.beginPath(); ctx.moveTo(pr.x, pr.y - 44); ctx.lineTo(linkedBoss.x, linkedBoss.y - 24); ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }
          }
          const dArt = pr.kind === "rough_jade"
            ? "world_rough_jade"
            : (pr.kind === "sword_remnant" && IMG_CACHE.world_prop_sword_remnant) ? "world_prop_sword_remnant"
            : pr.art;
          drawSprite(dArt, pr.x, pr.y - (pr.kind === "ward_pylon" ? 28 : 16), pSize, false, (pr.hitFlash || 0) > 0);
          const pbw = 54, pbx = pr.x - pbw / 2, pby = pr.y - (pr.kind === "ward_pylon" ? 90 : 72);
          if (!photoMode.active && (showSub || pr.hp < pr.maxHp || pr.kind === "ward_pylon")) {
            ctx.fillStyle = "rgba(4, 10, 14, 0.88)";
            ctx.fillRect(pbx - 1, pby - 1, pbw + 2, 6);
            ctx.fillStyle = pr.kind === "frost_crystal" ? "#80ecff" : pr.kind === "ward_pylon" ? "#ffd166" : "#ff9f43";
            ctx.fillRect(pbx, pby, pbw * Math.max(0, pr.hp / pr.maxHp), 4);
          }
          if (isHovered || pr.kind === "ward_pylon" || (!dropsInCombat && arena.enemies.length === 0)) {
            drawNameplatePill(pr.name, isHovered ? pr.badge : "", pr.x, pby - 4, pr.kind === "ward_pylon" ? "#ffd166" : "#80ecff", isHovered);
          }
        } else {
          const facilitySize = pr.kind === "bounty_board" ? 104 : pr.kind === "cauldron" ? 92 :
            pr.kind.startsWith("taixu_craft_") ? 92 : pr.kind === "sect_defense_trigger" ? 86 : pr.kind === "ravine_zipline" ? 84 : 72;
          if (pr.art) drawSprite(pr.kind === "rough_jade" ? "world_rough_jade" : pr.art, pr.x, pr.y + 24 - facilitySize * 0.39, facilitySize);
          if (pr.kind === "cauldron" || pr.kind.startsWith("taixu_craft_")) {
            worldArt.forgeMotes(pr.x, pr.y, pr.kind, nowSec, rm);
          }
          const subTxt = (pr.kind === "cauldron" && game)
            ? ((game.inventory.herb || 0) >= 2 ? "灵草充足 · Enter 凝丹" : `灵草 ${game.inventory.herb || 0}/2`)
            : pr.badge;
          if (!dropsInCombat || isHovered || pr.nearby) {
            drawNameplatePill(pr.name, pr.nearby ? "" : subTxt, pr.x, pr.y - facilitySize * 0.76 + 15, accentCol, showSub);
          }
        }
        ctx.restore();
      } else if (ac.kind === "ally") {
        const al = ac.obj;
        ctx.save();
        drawGroundedShadow(al.x, al.y + 32, 30, 13, 0.90);
        drawBaguaCircle(al.x, al.y + 30, 36, al.color, -nowSec * 2.2, 0.72, false);
        drawPointLight(al.x, al.y - 6, 78, "rgba(112, 255, 230, 0.16)");
        const alPace = rm ? 0 : Math.sin(nowSec * 8 + al.x * 0.02) * (Math.hypot(al.vx || 0, al.vy || 0) > 0.3 ? 0.7 : 0.15);
        actorMotion.companion(al.art, al.x, al.y + 31, al.facing < 0, 134, nowSec, Math.max(0, ((al.atkCd || 0) - 0.83) / 0.32), alPace * 0.12, alPace);
        drawNameplatePill(`${al.name} · 助阵`, `${Math.ceil(al.life)}s`, al.x, al.y - 111, al.color, false);
        ctx.restore();
      } else if (ac.kind === "coop2p") {
        const c2 = ac.obj;
        const p1 = arena.player;
        const sp2 = PLAYABLE_COMPANIONS[c2.partnerId] || PLAYABLE_COMPANIONS.shen;
        const dist12 = Math.hypot(c2.x - p1.x, c2.y - p1.y);
        if (!c2.downed && dist12 >= 24 && dist12 <= 620) {
          const over = (c2.tetherOverchargeT || 0) > 0;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = over ? "rgba(255, 226, 138, 0.88)" : "rgba(112, 255, 230, 0.72)";
          ctx.lineWidth = over ? 4.8 : 3.0;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y - 18 - (p1.z || 0));
          const mx = (p1.x + c2.x) * 0.5 + Math.sin(nowSec * 18) * 7;
          const my = (p1.y + c2.y) * 0.5 - 18 + Math.cos(nowSec * 18) * 5;
          ctx.quadraticCurveTo(mx, my, c2.x, c2.y - 18);
          ctx.stroke();
          ctx.restore();
        }
        for (const af2 of (c2.afterimages || [])) {
          drawSprite(sp2.sprite, af2.x, af2.y - 12, 94, actorMotion.flip(sp2.sprite, af2.facing < 0), true, af2.a * 0.5);
        }
        drawGroundedShadow(c2.x, c2.y + 32, 30, 13, 0.90);
        drawBaguaCircle(c2.x, c2.y + 32, 38, sp2.color, -nowSec * 2.2, 0.68, false);
        ctx.save();
        ctx.globalAlpha *= c2.downed ? 0.58 : 1;
        const c2Pace = rm ? 0 : Math.sin(nowSec * 9.5) * (Math.hypot(c2.vx || 0, c2.vy || 0) > 0.2 ? 0.8 : 0.1);
        actorMotion.companion(sp2.sprite, c2.x, c2.y + 32, c2.facing < 0, 133, nowSec, Math.min(1, (c2.slashCd || 0) / 0.25), c2Pace * 0.12, c2Pace, c2.downed, (c2.hitFlash || 0) > 0);
        ctx.restore();
        ctx.save();
        const bx2 = c2.x - 34, by2 = c2.y - 72;
        ctx.fillStyle = "rgba(6, 16, 22, 0.88)";
        ctx.fillRect(bx2, by2, 68, 7);
        ctx.fillStyle = c2.downed ? "#ff4d5e" : sp2.color;
        ctx.fillRect(bx2 + 1, by2 + 1, Math.max(0, 66 * (c2.hp / Math.max(1, c2.maxHp))), 5);
        ctx.font = "bold 11px sans-serif";
        ctx.fillStyle = "#ffe89e";
        ctx.textAlign = "center";
        ctx.fillText(c2.downed ? `2P·${sp2.name}(待救)` : `2P·${sp2.name}`, c2.x, by2 - 4);
        ctx.restore();
      } else if (ac.kind === "enemy") {
        const e = ac.obj;
        ctx.save();
        drawGroundedShadow(e.x, e.y + e.r * 0.68, e.r * 0.96 * e.sx, e.r * 0.40, 0.95);

        if (e.enraged) {
          drawPointLight(e.x, e.y, e.r * 1.7, "rgba(255, 65, 55, 0.25)");
          drawBaguaCircle(e.x, e.y + e.r * 0.6, e.r * 1.08, "#ff5852", -nowSec * 2, 0.78, false);
        }
        if (e.chillTimer > 0) {
          ctx.strokeStyle = "rgba(128, 236, 255, 0.82)";
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.62, e.r * 0.92, e.r * 0.40, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (e.state === "stun") {
          drawBaguaCircle(e.x, e.y + 8, e.r + 16, "#ffe89e", nowSec * 4.5, 0.95, true);
          if (!e.executedThisStun) {
            ctx.save();
            ctx.translate(e.x, e.y - 12);
            ctx.rotate(nowSec * 3.2);
            ctx.strokeStyle = "#fff3b0";
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
            for (let q = 0; q < 4; q++) {
              const qa = (q * Math.PI) / 2;
              ctx.beginPath();
              ctx.moveTo(Math.cos(qa) * 18, Math.sin(qa) * 18);
              ctx.lineTo(Math.cos(qa) * 32, Math.sin(qa) * 32);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        const liftZ = e.airborneZ || 0;
        // Hex-Chanter Violet-Crimson Buff Tether
        if (e.tacticalRole === "hex_chanter" && e.hexLinkTarget && arena.enemies.includes(e.hexLinkTarget)) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = "rgba(226, 120, 255, 0.78)";
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath(); ctx.moveTo(e.x, e.y - 22); ctx.lineTo(e.hexLinkTarget.x, e.hexLinkTarget.y - 22); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        // M2 Flank Assassin Crimson Blink Telegraph Vector
        if (e.tacticalRole === "flank_assassin" && (e.flankTelegraph || 0) > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = "rgba(255, 92, 108, 0.88)";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath(); ctx.moveTo(e.x, e.y - 14); ctx.lineTo(e.flankTargetX, e.flankTargetY - 14); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.ellipse(e.flankTargetX, e.flankTargetY + 12, 26, 12, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if ((e.hexBuffTimer || 0) > 0) {
          drawBaguaCircle(e.x, e.y + e.r * 0.56, e.r * 0.98, "#d69eff", nowSec * 2.2, 0.52, false);
        }
        if (e.isTitan) {
          // Colossal Half-Screen Dharma-Titan Aura & Sprite (`太古烛龙 · 魔神法相`)
          drawPointLight(e.x, e.y - 24, 290, "rgba(255, 168, 68, 0.38)");
          drawBaguaCircle(e.x, e.y + 56, 175, "#ffae33", nowSec * 0.9, 0.72, true);
          actorMotion.titan(e, e.y - 28 - liftZ, nowSec);
          // Render 3 Independently Lockable Body-Part Target Reticles!
          if (!photoMode.active) ["left_claw", "brow_eye", "right_halberd"].forEach(pk => {
            const pt = e.titanParts[pk];
            if (!pt || pt.broken) return;
            const wp = getTitanPartWorldPos(e, pk);
            const isLocked = arena.lockedTitanPart === pk;
            ctx.save();
            ctx.translate(wp.x, wp.y);
            ctx.strokeStyle = isLocked ? "#70ffe6" : (pk === "brow_eye" ? "#ffe28a" : "#ff9f43");
            ctx.lineWidth = isLocked ? 3.0 : 1.8;
            ctx.beginPath(); ctx.arc(0, 0, isLocked ? 26 : 20, 0, Math.PI * 2); ctx.stroke();
            if (isLocked) {
              ctx.font = 'bold 13px "Microsoft YaHei",sans-serif';
              ctx.fillStyle = "#70ffe6";
              ctx.textAlign = "center";
              ctx.fillText(pt.name, 0, -30);
            }
            ctx.restore();
          });
          if ((e.laserSweepTimer || 0) > 0) {
            const eyePos = getTitanPartWorldPos(e, "brow_eye");
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = "#ff5e57";
            ctx.lineWidth = 22;
            ctx.beginPath(); ctx.moveTo(eyePos.x, eyePos.y); ctx.lineTo(eyePos.x + Math.cos(e.laserAng) * 760, eyePos.y + Math.sin(e.laserAng) * 520); ctx.stroke();
            ctx.strokeStyle = "#fff6cc";
            ctx.lineWidth = 7;
            ctx.beginPath(); ctx.moveTo(eyePos.x, eyePos.y); ctx.lineTo(eyePos.x + Math.cos(e.laserAng) * 760, eyePos.y + Math.sin(e.laserAng) * 520); ctx.stroke();
            ctx.restore();
          }
        } else {
          if (e.variantColor && !e.isBoss && !e.isTreasure) {
            ctx.save();
            ctx.translate(e.x, e.y + 18);
            ctx.scale(1, 0.52);
            ctx.strokeStyle = e.variantColor;
            ctx.globalAlpha = 0.42 + Math.sin(nowSec * 4 + e.x * 0.02) * 0.14;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(0, 0, e.r + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          const eFacing = e.facing !== undefined ? e.facing : (e.x > arena.player.x ? -1 : 1);
          const eSize=e.isBoss?186:e.isTreasure?67:e.isDummy?99:e.art==="enemy_wolf"?102:121;
          actorMotion.enemy(e, e.y + e.r * 0.68 - liftZ, eSize, eFacing < 0, nowSec);
          // Distinct readable windup & recovery cues across all Vol 1-6 archetypes
          if (e.state === "windup" && e.id === "wolf") {
            drawPointLight(e.x + eFacing * (e.isBoss ? 34 : 22), e.y - 16 - liftZ, e.isBoss ? 36 : 24, e.perilous ? "rgba(255, 82, 82, 0.72)" : "rgba(255, 226, 122, 0.68)");
          } else if (e.state === "windup" && (e.id === "warden" || e.id === "sentinel")) {
            drawPointLight(e.x, e.y - (e.isBoss ? 54 : 38) - liftZ, e.isBoss ? 52 : 34, e.id === "sentinel" ? "rgba(214, 158, 255, 0.62)" : "rgba(255, 184, 72, 0.58)");
          } else if (e.state === "windup" && e.id === "serpent") {
            drawPointLight(e.x + eFacing * 28, e.y - 24 - liftZ, e.isBoss ? 44 : 28, "rgba(112, 236, 255, 0.70)");
          } else if (e.state === "windup" && e.id === "puppet") {
            drawPointLight(e.x + eFacing * 20, e.y - 22 - liftZ, e.isBoss ? 42 : 28, e.mirrorTimer > 0 ? "rgba(255, 214, 102, 0.72)" : "rgba(255, 118, 118, 0.70)");
          } else if (e.state === "windup" && e.id === "trial_gate") {
            drawPointLight(e.x, e.y - 62 - liftZ, 58, "rgba(214, 158, 255, 0.74)");
          } else if (e.state === "windup" && e.id === "shadow") {
            drawPointLight(e.x + eFacing * 24, e.y - 18 - liftZ, 30, "rgba(186, 120, 255, 0.68)");
          } else if (e.state === "recover") {
            ctx.save();
            ctx.strokeStyle = "rgba(112, 255, 230, 0.68)";
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.62, e.r * 0.85, e.r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }

        // Frontline Shield-Vanguard Directional Bronze-Jade Shield Arc
        if ((e.frontShieldHp || 0) > 0) {
          const sf = e.shieldFacing || 0;
          ctx.save();
          ctx.translate(e.x, e.y - 6 - liftZ);
          ctx.strokeStyle = "#ffcc66";
          ctx.lineWidth = 5.0;
          ctx.beginPath(); ctx.arc(0, 0, e.r + 10, sf - 1.15, sf + 1.15); ctx.stroke();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, e.r + 13, sf - 0.85, sf + 0.85); ctx.stroke();
          ctx.restore();
        }

        // Inner Demon 8 Orbiting Mirror Flying Swords!
        if (e.isInnerDemon) {
          const dTint = e.demonPosture === "xuanzhong" ? "gold" : "thunder";
          for (let ms = 0; ms < 8; ms++) {
            const ma = (e.swordOrbitAng || 0) + (ms * Math.PI * 2) / 8;
            const mx = e.x + Math.cos(ma) * 74;
            const my = e.y - 14 + Math.sin(ma) * 42;
            drawLuminousSword(mx, my, ma + Math.PI / 2, dTint, 1.05);
          }
          if ((e.demonParryTimer || 0) > 0) {
            drawBaguaCircle(e.x, e.y + 8, e.r + 22, "#e2b8ff", -nowSec * 5, 0.9, false);
          }
        }

        // Boss Weakpoint Core Target Reticle (`◎ 本命妖丹 / 阵核弱点暴露`)
        if (!photoMode.active && e.isBoss && !e.partSevered && (e.partHp || 0) > 0 && (e.weakpointExposed || e.state === "windup" || e.state === "stun" || e.enraged)) {
          const wpCol = arena.weaponPosture === "xuanzhong" ? "#ff6b6b" : "#ffd166";
          ctx.save();
          ctx.translate(e.x, e.y - 26 - liftZ);
          ctx.rotate(-nowSec * 3.6);
          ctx.strokeStyle = wpCol;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-23, 0); ctx.lineTo(-11, 0);
          ctx.moveTo(11, 0);  ctx.lineTo(23, 0);
          ctx.moveTo(0, -23); ctx.lineTo(0, -11);
          ctx.moveTo(0, 11);  ctx.lineTo(0, 23);
          ctx.stroke();
          ctx.restore();
        }

        if ((e.wardHp || 0) > 0) {
          ctx.save();
          ctx.translate(e.x, e.y - 8);
          ctx.strokeStyle = "rgba(255, 224, 130, 0.88)";
          ctx.fillStyle = "rgba(255, 215, 100, 0.13)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let hIdx = 0; hIdx < 6; hIdx++) {
            const ha = nowSec * 0.8 + (hIdx * Math.PI) / 3;
            const hx = Math.cos(ha) * (e.r + 12);
            const hy = Math.sin(ha) * (e.r + 6);
            if (hIdx === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        if (e.mirrorTimer > 0) {
          const mFace = e.facing !== undefined ? e.facing : (e.x > arena.player.x ? -1 : 1);
          drawSprite("relic_cloud_mirror", e.x + (mFace < 0 ? -32 : 32), e.y - 12, 46, false, false, 0.92, 1, 1, nowSec * 5);
        }

        // Vital bars and marks share the final annotation pass.
        ctx.restore();
      } else {
        const p = ac.obj;
        const perilDimSw = dWeight > 0.4;
        if (!(curStance === "giant" && !chargingVolley && !stunnedBoss)) {
          for (const sw of arena.swords) {
            if (sw.state === "orbit" && (sw.zDepth ?? 1) < 0) {
              drawSingleFlyingSwordWithTrail(sw, swordTint, curStance === "ring", perilDimSw ? 0.52 : 0.70, 0.84, perilDimSw || curStance !== "ring");
            }
          }
        }
        drawPointLight(p.x, p.y - 6, p.meditating ? 115 : 64, p.meditating ? "rgba(255, 224, 130, 0.24)" : "rgba(74, 210, 184, 0.09)");

        const activeHeroSpec = getActivePlayableSpec();
        if (hasLaw(game, "void_haste") && !p.meditating && !rm) {
          drawSprite(activeHeroSpec.sprite, p.x - p.facing * 56, p.y - 14 - (p.z || 0), 92, actorMotion.flip(activeHeroSpec.sprite, p.facing < 0), true, 0.36);
        }
        // Limit residual silhouettes to separated samples and fade near the
        // destination, so a blink doesn't turn the arrival pose into a flash.
        for (let i = 0; !rm && i < p.afterimages.length; i += Math.ceil(p.afterimages.length / 4)) {
          const af = p.afterimages[i];
          const dist = Math.hypot(p.x-af.x, p.y-af.y);
          if (dist > 11) drawSprite(activeHeroSpec.id==="player"?"actor_player_dash":activeHeroSpec.sprite, af.x, af.y - 21, 141, actorMotion.flip(activeHeroSpec.sprite, af.facing < 0), true, af.a * 0.48 * Math.min(1,dist/50));
        }

        const liftP = p.z || 0;
        const shadowScale = Math.max(0.45, 1 - liftP / 150);
        const shCenterX = (frameHeroSample && frameHeroSample.leftSoleWorld && frameHeroSample.rightSoleWorld && !p.meditating)
          ? (frameHeroSample.leftSoleWorld.x + frameHeroSample.rightSoleWorld.x) * 0.5
          : p.x;
        const shHalfSpan = (frameHeroSample && frameHeroSample.leftSoleWorld && frameHeroSample.rightSoleWorld && !p.meditating)
          ? Math.max(30, Math.min(54, Math.abs(frameHeroSample.rightSoleWorld.x - frameHeroSample.leftSoleWorld.x) * 0.58 + 14))
          : 34;
        ctx.save();
        drawGroundedShadow(shCenterX, p.y + 34, shHalfSpan * shadowScale, 13 * shadowScale, 0.94 * shadowScale);
        if (liftP > 8) {
          ctx.strokeStyle = "rgba(128, 236, 255, 0.52)";
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(p.x, p.y + 30); ctx.lineTo(p.x, p.y - liftP + 16); ctx.stroke();
          ctx.setLineDash([]);
        }
        // Single-priority ground footing arbiter (replaces stacked 4 concentric rings while keeping critical state & wardrobe visibility!):
        // Priority: meditate -> invuln -> heavy/hyperarmor -> active cast/aim short footing arc -> custom non-default wardrobe accent -> shadow only
        const fAura = (game.cosmetics && game.cosmetics.footAura) || "lotus_step";
        const swAuraId = (game.cosmetics && game.cosmetics.swordAura) || "azure_jade";
        const ksAura = getKarmaState(game);
        if (p.meditating) {
          drawBaguaCircle(p.x, p.y + 28, 56, "#ffe28a", nowSec * 1.5, 0.88, true);
          ctx.save();
          ctx.translate(p.x, p.y + 24);
          ctx.scale(1, 0.56);
          drawSprite("ui_meditation_ink", 0, 0, 124, false, false, 0.72, 1, 1, -nowSec * 1.1);
          ctx.restore();

          for (const qs of arena.qiStreams) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = "#ffe694";
            ctx.beginPath(); ctx.arc(qs.x, qs.y, 3.6, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          const levY = rm ? 0 : Math.sin(nowSec * 4) * 5;
          drawSprite("char_player_seated", p.x, p.y - 20 + levY, 148, p.facing < 0, false);
        } else {
          const isCastingOrAim = Boolean(duelControl.holdingRight || (typeof playerAction !== "undefined" && playerAction.current));
          if (p.invuln > 0) {
            // Priority 1: Critical invulnerability rim
            ctx.save();
            ctx.strokeStyle = "#8affea";
            ctx.lineWidth = 2.6;
            ctx.globalAlpha = 0.88;
            ctx.beginPath(); ctx.ellipse(p.x, p.y + 34, 38, 15, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          } else if (arena.weaponPosture === "xuanzhong" || (p.hyperArmorTimer || 0) > 0) {
            // Priority 2: Heavy posture / hyperarmor short footing arc
            ctx.save();
            ctx.strokeStyle = "#ffb84d";
            ctx.lineWidth = 2.2;
            ctx.globalAlpha = 0.76;
            ctx.beginPath(); ctx.ellipse(p.x, p.y + 34, 36, 14, 0, 0.25, Math.PI - 0.25); ctx.stroke();
            ctx.restore();
          } else if (isCastingOrAim) {
            // Priority 3: Minimal short footing arc (matches v65-aim.webp panel 02)
            ctx.save();
            ctx.strokeStyle = "rgba(153, 229, 219, 0.44)";
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(p.x, p.y + 34, 34, 13, 0, 0.35, Math.PI - 0.35); ctx.stroke();
            ctx.restore();
          } else if (swAuraId !== "azure_jade" || fAura !== "lotus_step" || ksAura.mode === "demonic") {
            // Priority 4: Respect explicit wardrobe / karma customization with ONE clean single ring (never stacking 3 rings!)
            const swSpec = swAuraId !== "azure_jade" ? WARDROBE_OPTIONS.swordAura.find(o => o.id === swAuraId) : null;
            const customCol = swSpec ? swSpec.col
              : ksAura.mode === "demonic" ? "#ff4d5e"
              : fAura === "bagua_array" ? "#ffe28a"
              : fAura === "star_ring" ? "#80ecff"
              : "#ff5263";
            drawBaguaCircle(p.x, p.y + 34, 42, customCol, nowSec * 1.2, 0.42, fAura === "bagua_array");
          }

          // Subtle navigation needle ONLY when roaming Sanctum or looking for off-screen objective (suppressed during aiming & Free Spar!)
          let navTarget = null;
          let navCol = "#ffe28a";
          if (!duelControl.holdingRight && !swordRoom.active) {
            const liveHostile = arena.enemies.find(e => !e.isTreasure && !e.isDummy && Math.hypot(e.x - p.x, e.y - p.y) > 340);
            if (liveHostile) {
              navTarget = liveHostile;
              navCol = "#ffbe76";
            } else if (arena.sanctumMode && isSanctumRest()) {
              navTarget = arena.props.find(pr => pr.kind === "sanctum_mountain_gate");
              navCol = "#70ffe6";
            } else if (!arena.enemies.length) {
              navTarget = arena.props.find(pr => pr.kind === "shen_rescue_talk" || pr.kind === "branch_portal");
              navCol = "#70ffe6";
            }
          }
          if (navTarget && Math.hypot(navTarget.x - p.x, navTarget.y - p.y) > 120) {
            const navAng = Math.atan2((navTarget.y - (p.y + 30)) / 0.54, navTarget.x - p.x);
            const tipX = p.x + Math.cos(navAng) * 48;
            const tipY = p.y + 34 + Math.sin(navAng) * 23;
            const leftX = p.x + Math.cos(navAng - 0.22) * 38;
            const leftY = p.y + 34 + Math.sin(navAng - 0.22) * 18;
            const rightX = p.x + Math.cos(navAng + 0.22) * 38;
            const rightY = p.y + 34 + Math.sin(navAng + 0.22) * 18;
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.fillStyle = navCol;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(leftX, leftY);
            ctx.lineTo(rightX, rightY);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          if (p.samadhiFireReady) drawPointLight(p.x, p.y - 14 - liftP, 78, "rgba(255, 132, 52, 0.36)");
          const onMount = !!arena.mountState?.active;
          const mountOffset = onMount ? 36 : 0;
          if (arena.astralForm?.active) artsEffects.astral(p, arena.astralForm, liftP);
          if (onMount) artsEffects.mount(p, arena.mountState, liftP);
          if (frameHeroSample) {
            actorMotion.drawHeroSample(frameHeroSample);
          } else {
            const pHitFlash = p.hitFlash > 0 || (!rm && (p.hyperArmorTimer || 0) > 0 && Math.floor(nowSec * 14) % 2 === 0);
            actorMotion.hero(p, activeHeroSpec.sprite, p.y + 34 - mountOffset - liftP, nowSec, pHitFlash, swordTint, onMount);
          }

          if (arena.sanqingState?.active) artsEffects.clones(p, arena.sanqingState, liftP);

          // V23 Golden-Armored Pill Acolyte Guardian (`金甲丹童护法`)
          if (arena.pillAcolyte && arena.pillAcolyte.active) {
            const pa = arena.pillAcolyte;
            const paBob = Math.sin(nowSec * 6.2) * 5;
            drawPointLight(pa.x, pa.y, 68, "rgba(255, 212, 102, 0.34)");
            drawSprite("actor_golden_pill_acolyte", pa.x, pa.y + paBob, 78, pa.facing < 0, false, 0.98);
          }
        }

        for (let z = 0; z < (p.zenStacks || 0); z++) {
          const za = nowSec * 3.5 + (z * Math.PI * 2) / 3;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "#ffe694";
          ctx.shadowColor = "#ffe694";
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(za) * 28, p.y - 44 + Math.sin(za) * 8, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if ((p.shieldHp || 0) > 0 || game.pet.id === "turtle") {
          const shCol = (p.shieldHp || 0) > 0 ? "rgba(255, 226, 138, 0.82)" : "rgba(74, 210, 184, 0.68)";
          ctx.save();
          ctx.translate(p.x, p.y + 24);
          ctx.scale(1, 0.52);
          ctx.strokeStyle = shCol;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let hi = 0; hi < 8; hi++) {
            const ha = nowSec * 1.1 + (hi * Math.PI) / 4;
            const hx = Math.cos(ha) * 48, hy = Math.sin(ha) * 48;
            if (hi === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }

        if (game.pet.id && SPIRIT_PETS[game.pet.id]) {
          const sp = SPIRIT_PETS[game.pet.id];
          const pxPet = p.x - p.facing * 52;
          const pyPet = p.y - 16 + Math.cos(p.bob * 1.3) * 5;
          ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
          ctx.beginPath(); ctx.ellipse(pxPet, p.y + 28, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
          drawSprite(sp.art, pxPet, pyPet, 52, p.facing < 0, false);
        }
        ctx.restore();

        if (!(curStance === "giant" && !chargingVolley && !stunnedBoss)) {
          for (const sw of arena.swords) {
            if ((sw.zDepth ?? 1) >= 0 || sw.state !== "orbit") {
              const isPassiveOrbit = sw.state === "orbit" && curStance !== "ring";
              const alphaSw = isPassiveOrbit ? (perilDimSw ? 0.36 : 0.56) : 1.0;
              const scaleSw = isPassiveOrbit ? 0.84 : 1.04;
              drawSingleFlyingSwordWithTrail(sw, swordTint, curStance === "ring", alphaSw, scaleSw, isPassiveOrbit || perilDimSw);
            }
          }
        }
      }
    }

    if (curStance === "giant" && !chargingVolley && !stunnedBoss && game) {
      artsEffects.giant(arena.giantSword);
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const ln of arena.lightnings) {
      // Recognise only thunder links; ordinary recall keeps its own chord.
      if (ln.color === "#d69eff" || ln.color === "#c792ff" || ln.color === "#9effec") {
        ctx.save();
        ctx.globalAlpha = 1;
        artsEffects.lightning(ln.x1, ln.y1, ln.x2, ln.y2, ln.color, ln.t, 0.92);
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = Math.max(0, 1 - ln.t);
      ctx.strokeStyle = ln.color;
      ctx.shadowColor = ln.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ln.x1, ln.y1);
      const mx = (ln.x1 + ln.x2) / 2 + Math.sin(ln.x1 + nowSec * 231) * 13;
      const my = (ln.y1 + ln.y2) / 2 + Math.cos(ln.y1 + nowSec * 187) * 13;
      ctx.lineTo(mx, my);
      ctx.lineTo(ln.x2, ln.y2);
      ctx.stroke();
    }
    ctx.restore();

    for (const pr of arena.projectiles) {
      if(pr.friendly && pr.kind!=="chakram"){bladeShow.projectile(pr);continue;}
      // Dynamic Spell Floor Specular Point-Light Pool!
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = pr.color || "#70ffe6";
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y + 22, pr.r * 0.72, pr.r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === "chakram") {
        ctx.scale(1, 0.72);
        ctx.rotate(pr.spin || 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.shadowColor = "#ffe28a";
        ctx.strokeStyle = "#ffe28a";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.78, 0, Math.PI * 2); ctx.stroke();
        for (let b = 0; b < 4; b++) {
          ctx.save();
          ctx.rotate((b * Math.PI) / 2);
          ctx.fillStyle = b % 2 === 0 ? "#fff6cc" : "#70ffe6";
          ctx.beginPath();
          ctx.moveTo(pr.r * 0.25, -4);
          ctx.lineTo(pr.r * 0.96, 0);
          ctx.lineTo(pr.r * 0.25, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (pr.kind === "crescent" || pr.kind === "twin_x") {
        ctx.rotate(pr.ang);
        ctx.shadowColor = pr.color;
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.kind === "twin_x" ? 6.5 : 5.5;
        ctx.beginPath(); ctx.arc(-12, 0, pr.r * 0.74, -0.88, 0.88); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(-9, 0, pr.r * 0.74, -0.7, 0.7); ctx.stroke();
      } else {
        ctx.shadowColor = pr.color;
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const sp of arena.sparks) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y - sp.z);
      ctx.lineTo(sp.x - sp.vx * 1.4, sp.y - sp.z - sp.vy * 1.4 + sp.vz * 0.8);
      ctx.stroke();
    }
    ctx.restore();

    for(const sl of arena.slashes) {
      const fade=1-sl.t;
      if(sl.rain){
        pigment.silk(sl.x-32,sl.y-306*fade,sl.x,sl.y,42,"ivory",fade,true);
        pigment.glow(sl.x,sl.y,57,"ivory",fade,.46);
      }else{
        const k=pigment.tint(sl.color);
        pigment.curve(u=>[sl.x+Math.cos(sl.ang-1+u*2)*sl.r,sl.y+Math.sin(sl.ang-1+u*2)*sl.r*.63],
          Math.min(.94,sl.t*.8),1,sl.heavy?56:29,k,fade,12,true);
      }
    }
    for(const ba of arena.bladeArcs) {
      if(ba.form==="spear_thrust"){
        pigment.silk(ba.x,ba.y,ba.x+Math.cos(ba.ang)*ba.r*1.5,ba.y+Math.sin(ba.ang)*ba.r,43,pigment.tint(ba.color),1-ba.t,true);
      }else{
        const curve=u=>[ba.x+Math.cos(ba.ang+(u-.5)*2.8*ba.dir)*ba.r,
          ba.y+Math.sin(ba.ang+(u-.5)*2.8*ba.dir)*ba.r*.65];
        pigment.curve(curve,ba.t*.87,1,ba.heavy?66:43,pigment.tint(ba.color),.86*(1-ba.t),15,true);
      }
    }

    for (const sb of arena.skyBolts) {
      artsEffects.bolt(sb.x, sb.y, sb.t, sb.color);
    }
    // V19 Blade Clash Crossed Sword-Qi Sparks (`vfx_blade_clash_sparks`)
    if (arena.bladeClash) {
      const bc = arena.bladeClash;
      const pulse = 1.0 + Math.sin(nowSec * 32) * 0.12;
      drawPointLight(bc.midX, bc.midY - 12, 185, "rgba(255, 214, 112, 0.48)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      drawSprite("vfx_blade_clash_sparks", bc.midX, bc.midY - 14, 215 * pulse, false, false, 0.96, 1, 1, Math.sin(nowSec * 20) * 0.18);
      ctx.restore();
    }
    for (const cv of arena.clashVfxList) {
      const cf = Math.max(0, 1 - cv.t);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      drawSprite("vfx_blade_clash_sparks", cv.x, cv.y, cv.r * (1.4 + cv.t * 0.9), false, false, 0.92 * cf, 1, 1, cv.t * 2.2);
      ctx.restore();
    }
    // V17 Screen-Space Refractive Shockwave Distortion Rings (`刀光空间涟漪扭曲`)
    for (const dr of arena.distortionRings) {
      const fade = Math.max(0, 1 - dr.t);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(dr.x, dr.y);
      ctx.scale(1, 0.62);
      ctx.strokeStyle = dr.color;
      ctx.globalAlpha = fade * 0.78;
      ctx.lineWidth = 8.5 * fade + 1.5;
      ctx.beginPath(); ctx.arc(0, 0, dr.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = fade * 0.65;
      ctx.lineWidth = 2.4 * fade + 0.6;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(4, dr.r - 7), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Foreground combat VFX (attenuated by dWeight during enemy windups)
    bladeShow.front(rm, degLvl, dWeight);

    // PASS 2 of Danger Telegraphs (ABOVE Actors & Player VFX): ink-backed edges, claw vectors, wave-fronts & footing anchor
    for (const signal of signals) {
      worldArt.groundSignalEdge(signal);
    }
    if (game && arena.player) {
      worldArt.playerAnchor(arena.player, opp.hasThreat, dWeight);
    }

    if (game && !photoMode.active && arena.showHitboxes) {
      const p = arena.player;
      ctx.save();
      ctx.strokeStyle = p.invuln > 0 ? "#70ffe6" : "#38ef7d";
      ctx.lineWidth = p.invuln > 0 ? 3.0 : 1.8;
      ctx.setLineDash(p.invuln > 0 ? [] : [5, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y - 6, 24, 0, Math.PI * 2); ctx.stroke();
      if (p.invuln > 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y - 6, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "bold 11px sans-serif";
        ctx.fillStyle = "#70ffe6";
        ctx.textAlign = "center";
        ctx.fillText(`I-FRAME 无敌帧 ${(p.invuln * 1000).toFixed(0)}ms`, p.x, p.y - 52);
      }
      ctx.setLineDash([4, 3]);
      arena.enemies.forEach(e => {
        ctx.strokeStyle = e.perilous ? "#ff4d4f" : "#52ffa8";
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(e.x, e.y - 6, e.r, 0, Math.PI * 2); ctx.stroke();
      });
      arena.props.forEach(pr => {
        if (pr.destructible) {
          ctx.strokeStyle = "#ffd166";
          ctx.beginPath(); ctx.arc(pr.x, pr.y - 10, pr.r, 0, Math.PI * 2); ctx.stroke();
        }
      });
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(255, 190, 65, 0.9)";
      ctx.lineWidth = 1.8;
      arena.projectiles.forEach(pr => {
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.75, 0, Math.PI * 2); ctx.stroke();
      });
      arena.bladeArcs.forEach(ba => {
        ctx.beginPath(); ctx.arc(ba.x, ba.y, ba.r * 0.88, ba.ang - 1.05, ba.ang + 1.05); ctx.stroke();
      });
      ctx.restore();
    }

    const worldTransform = ctx.getTransform();
    ctx.restore();

    // SCREEN-SPACE OVERLAYS (after ctx.restore so pan/zoom/shake never shift or clip full-screen layers!)
    const weatherDim = 1 - Math.min(0.62, dWeight * 0.62);
    if (arena.tribulation) {
      ctx.fillStyle = "rgba(16, 6, 30, 0.34)";
      ctx.fillRect(0, 0, w, h);
    }
    const celPhaseScreen = typeof getCelestialPhaseSpec === "function" ? getCelestialPhaseSpec() : null;
    if (celPhaseScreen && (celPhaseScreen.id === "star_night" || celPhaseScreen.id === "blood_dusk")) {
      ctx.save();
      ctx.fillStyle = celPhaseScreen.ambientTint;
      ctx.fillRect(0, 0, w, h);
      if (!rm && degLvl < 2) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = weatherDim;
        for (const ff of celestialState.fireflies) {
          const fx = w * ff.rx + Math.sin(nowSec * 1.4 + ff.seed) * 28;
          const fy = h * ff.ry + Math.cos(nowSec * 1.8 + ff.seed) * 18;
          const fa = 0.32 + 0.48 * Math.abs(Math.sin(nowSec * 2.6 + ff.seed));
          ctx.fillStyle = celPhaseScreen.id === "star_night" ? `rgba(144, 255, 232, ${fa.toFixed(2)})` : `rgba(255, 148, 82, ${fa.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    const stg = swordRoom.rainy ? STAGES[0] : arena.sanctumMode ? STAGES[1] : arena.towerMode ? STAGES[3] : STAGES[arena.stageIdx];
    const domWeather = arena.bossDomain ? arena.bossDomain.weather : null;
    if ((stg.particleKind === "rain_mist" || domWeather === "blood_rain") && !rm) {
      const rainScale = (typeof arena.rainIntensity === "number" ? Math.max(0.25, Math.min(1.0, arena.rainIntensity)) : 1.0) * weatherDim;
      const rainAlpha = (domWeather === "blood_rain" ? 0.28 : 0.24) * rainScale;
      ctx.strokeStyle = domWeather === "blood_rain"
        ? `rgba(255, 110, 110, ${rainAlpha.toFixed(3)})`
        : `rgba(185, 230, 240, ${rainAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.1;
      const rainStep = degLvl >= 1 ? 2 : 1;
      ctx.beginPath();
      for (let ri = 0; ri < rainDrops.length; ri += rainStep) {
        const r = rainDrops[ri];
        const y = ((r.y + nowSec * r.speed) % 1) * (h + 30) - 30;
        const x = (r.x * w - y * .21 + w) % w;
        ctx.moveTo(x, y);
        ctx.lineTo(x - r.l * .21, y + r.l);
      }
      ctx.stroke();
    } else if (((!arena.sanctumMode && arena.stageIdx === 2) || domWeather === "blizzard") && !rm) {
      ctx.fillStyle = `rgba(220, 250, 255, ${(0.52 * weatherDim).toFixed(2)})`;
      const snowCount = degLvl >= 1 ? 14 : 28;
      for (let sn = 0; sn < snowCount; sn++) {
        const sxN = ((sn * 0.137 + nowSec * (0.03 + (sn % 3) * 0.01)) % 1.0) * w;
        const syN = ((sn * 0.219 + nowSec * (0.055 + (sn % 4) * 0.012)) % 1.0) * h;
        ctx.beginPath();
        ctx.arc(sxN + Math.sin(nowSec * 2 + sn) * 12, syN, 1.6 + (sn % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (arena.bossDomain && arena.bossDomain.skyTint) {
      ctx.fillStyle = arena.bossDomain.skyTint;
      ctx.fillRect(0, 0, w, h);
    }
    if (arena.witchTime > 0) {
      const wtA = Math.min(0.22, arena.witchTime * 0.22);
      const wtG = ctx.createRadialGradient(w * .5, h * .5, Math.min(w, h) * .22, w * .5, h * .5, Math.max(w, h) * .74);
      wtG.addColorStop(0, `rgba(28, 108, 132, ${(wtA * 0.45).toFixed(3)})`);
      wtG.addColorStop(1, `rgba(18, 52, 86, ${(wtA * 1.15).toFixed(3)})`);
      ctx.fillStyle = wtG;
      ctx.fillRect(0, 0, w, h);
    }
    if (depthCache) {
      worldArt.nearPass(depthCache, nowSec, rm, degLvl, visualLayersRuntime.fgOffsetX, visualLayersRuntime.fgOffsetY, dWeight);
    }
    // V6.0 Sanctum Foreground Pillar & Blossom Occlusion Layer (real front/back depth when walking courtyard)
    if (arena.sanctumMode && IMG_CACHE.world_sanctum_fg_eaves && IMG_CACHE.world_sanctum_fg_eaves.complete) {
      ctx.save();
      ctx.globalAlpha = isSanctumDefenseState() ? 0.42 : 0.88;
      const ox = rm ? 0 : (visualLayersRuntime.fgOffsetX || 0) * 0.65;
      const oy = rm ? 0 : (visualLayersRuntime.fgOffsetY || 0) * 0.65;
      ctx.drawImage(IMG_CACHE.world_sanctum_fg_eaves, ox - 12, oy - 8, w + 24, h + 16);
      ctx.restore();
    }
    if (game) {
      const stV = getCombatStats(game);
      if (game.hp > 0 && game.hp / stV.maxHp < 0.35) {
        const pulse = rm ? 0.18 : (0.16 + 0.10 * Math.sin(nowSec * 5.5));
        const lowG = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        lowG.addColorStop(0, "rgba(0,0,0,0)");
        lowG.addColorStop(1, `rgba(185, 24, 28, ${pulse.toFixed(3)})`);
        ctx.fillStyle = lowG;
        ctx.fillRect(0, 0, w, h);
      }
    }
    if (!rm && arena.flash > 0.01) {
      ctx.save();
      ctx.fillStyle = arena.flashColor;
      ctx.globalAlpha = Math.min(arena.flash, signals.length ? .10 : .28);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if ((!rm && arena.impactFrames > 0) || (photoMode.active && photoMode.previewImpact)) {
      const pos = worldTransform.transformPoint({ x: arena.impactX ?? w / 2, y: arena.impactY ?? h / 2 });
      const px = pos.x, py = pos.y;
      const f = signals.length ? .38 : .86;
      const acc = pigment.tint(arena.impactAccent || "blood");
      pigment.plate("splash_ink", px, py, 520, 310, -.40, .58 * f);
      pigment.plate("vfx_slash_heavy", px, py, 640, 210, -.26, f * .92, "source-over");
      pigment.plate("vfx_blade_clash_sparks", px, py, 280, 280, .18, f * .88, "lighter");
      if (acc !== "blood") pigment.glow(px, py, 160, acc, f * .45);
    }

    // Off-screen threat arrows in screen space
    worldArt.offscreenWarnings(signals, worldTransform, w, h);

    // Timer seals, enemy meters & collision-free annotations stay crisp on top!
    ctx.save();
    ctx.setTransform(worldTransform);
    worldArt.annotate(frameNameplates, signals, w, h, rm, worldTransform);
    frameNameplates.length = 0;
    ctx.restore();

    // V18 Photo Studio Calligraphic Scroll Seal (`太虚绘卷印章题跋`, included in exported PNG!)
    if (photoMode.active && photoMode.showStamp && game) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 18, 24, 0.72)";
      ctx.strokeStyle = "rgba(240, 206, 132, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(w - 196, 24, 168, 64);
      ctx.strokeRect(w - 196, 24, 168, 64);
      ctx.fillStyle = "#b8292f";
      ctx.fillRect(w - 186, 34, 38, 44);
      ctx.fillStyle = "#fff6e5";
      ctx.font = 'bold 14px "Noto Serif CJK SC", serif';
      ctx.textAlign = "center";
      ctx.fillText("尘缘", w - 167, 53);
      ctx.fillText("绘卷", w - 167, 71);
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffe89e";
      ctx.font = 'bold 14px "Noto Serif CJK SC", serif';
      ctx.fillText(`${game.name} · ${REALMS[game.realm].name}`, w - 140, 50);
      ctx.fillStyle = "#9ee8dc";
      ctx.font = "11px sans-serif";
      ctx.fillText(getKarmaState(game).label, w - 140, 70);
      ctx.restore();
    }
  }

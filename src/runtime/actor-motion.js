  // Stage blocking, unified multi-stage hero pose sampler, anatomical anchor tracking & reflection sync.
  // Beast profiles (enemy_wolf, enemy_serpent) face -X natively; local-space motion signs compensate cleanly.
  const actorMotion = (() => {
    const { sin, cos, hypot, atan2, PI } = Math;
    const { clamp: clamp01, shard, sabre, spearSprite, chakramSprite, glow, plate, line, silk, place } = pigment;
    const clampRange = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
    const wardTimes = new WeakMap(), poses = new WeakMap();

    let lastHeroSample = null;
    let chargeFaceLeft = null;
    let lastSupportSide = null;
    let lastSupportWorldX = 0;

    function wardPose(npc, time) {
      if (npc.kind !== "npc_ward") return 0;
      if (!npc.rescued) { wardTimes.set(npc, time); return 1; }
      return isReducedMotionActive() ? 0 : clamp01(1 - (time - (wardTimes.get(npc) ?? time - 1)) / .8);
    }

    function drawPiece(info, key, angle, dx = 0, dy = 0, shine = 0) {
      const rect = info.pieces[key];
      if (!rect) return;
      const [sx, sy, w, h, x, y, ax, ay] = rect;
      place(ax + dx, ay + dy, angle);
      ctx.drawImage(IMG_CACHE.moon_layers, sx, sy, w, h, x - ax, y - ay, w, h);
      if (shine > .01) {
        ctx.globalAlpha *= Math.min(.58, shine);
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(IMG_CACHE.moon_layers, sx, sy, w, h, x - ax, y - ay, w, h);
      }
      ctx.restore();
    }

    const isLeftProfile = (key) => key === "enemy_wolf" || key === "enemy_serpent";
    const flip = (key, left) => isLeftProfile(key) ? !left : left;

    // Resolve normalized anchor (0..1) on a sprite into exact arena world coordinates
    function projectAnchor(pt, width, height, rootX, rootY, baseX, baseFloor, left, sx, sy, tilt) {
      if (!pt) return { x: baseX, y: baseFloor };
      const lx = pt[0] * width - rootX;
      const ly = pt[1] * height - rootY;
      const cosT = cos(tilt), sinT = sin(tilt);
      const rx = lx * cosT - ly * sinT;
      const ry = lx * sinT + ly * cosT;
      const sign = left ? -1 : 1;
      return {
        x: baseX + rx * sign * sx,
        y: baseFloor + ry * sy
      };
    }

    // Build a complete sampled hero pose with exact world-space anatomical anchors (`leftSole`, `rightSole`,
    // `pelvis`, `shoulder`, `elbow`, `wrist`, `fingertip`, `grip`). Called ONCE per frame and consumed by
    // hero rendering, water reflection, contact shadows, fingertip wind streams, and action continuity!
    function buildAnchoredSample(poseKey, x, floor, left, size, time, opts = {}) {
      const im = IMG_CACHE[poseKey];
      const anchor = (typeof HERO_POSE_ANCHORS !== "undefined" && HERO_POSE_ANCHORS[poseKey]) || null;
      if (!im || !im.naturalWidth || !anchor) return null;
      const sx = clampRange(opts.sx ?? 1, 0.90, 1.10);
      const sy = clampRange(opts.sy ?? 1, 0.90, 1.10);
      const tilt = opts.tilt || 0;
      const height = size * (anchor.relH || 1);
      const width = height * (im.naturalWidth / Math.max(1, im.naturalHeight));
      const rootPt = anchor.root || anchor.foot || [0.5, 0.98];
      const rootX = rootPt[0] * width;
      const rootY = rootPt[1] * height;

      // Subtle support-foot pinning: if staying on the same support foot while stationary, gently damp horizontal
      // sole shift within +/-8px so the planted boot feels rooted without ever drifting off logical `p.x`!
      let pinOffsetX = opts.leanX || 0;
      const supSide = anchor.support || "center";
      const supPt = supSide === "rear" ? anchor.leftSole : supSide === "front" ? anchor.rightSole : rootPt;
      const rawSupWorld = projectAnchor(supPt, width, height, rootX, rootY, x + pinOffsetX, floor, left, sx, sy, tilt);
      if (opts.allowPin && supSide !== "center" && lastSupportSide === supSide && !opts.isMoving) {
        const delta = clampRange(lastSupportWorldX - rawSupWorld.x, -8, 8);
        pinOffsetX += delta * 0.45;
      }
      const baseX = x + pinOffsetX;
      const proj = pt => projectAnchor(pt, width, height, rootX, rootY, baseX, floor, left, sx, sy, tilt);
      const leftSoleWorld = proj(anchor.leftSole || [0.34, 0.98]);
      const rightSoleWorld = proj(anchor.rightSole || [0.66, 0.98]);
      const pelvisWorld = proj(anchor.pelvis || [0.50, 0.55]);
      const shoulderWorld = proj(anchor.shoulder || [0.52, 0.32]);
      const elbowWorld = proj(anchor.elbow || [0.65, 0.38]);
      const wristWorld = proj(anchor.wrist || anchor.grip || [0.75, 0.32]);
      const fingertipWorld = proj(anchor.fingertip || anchor.grip || [0.80, 0.30]);
      const gripWorld = proj(anchor.grip || [0.75, 0.32]);

      if (supSide !== "center") {
        lastSupportSide = supSide;
        lastSupportWorldX = supSide === "rear" ? leftSoleWorld.x : rightSoleWorld.x;
      } else {
        lastSupportSide = null;
      }

      return {
        mode: "anchored",
        poseKey,
        anchor,
        width,
        height,
        rootX,
        rootY,
        baseX,
        floor,
        flipLeft: Boolean(left),
        size,
        time,
        sx,
        sy,
        tilt,
        hit: Boolean(opts.hit),
        weapon: opts.weapon || null,
        bladeAngle: opts.bladeAngle || 0,
        loom: opts.loom || 0,
        showWeapon: Boolean(opts.showWeapon && opts.weapon && anchor.weaponHand),
        spinBlade: Boolean(opts.spinBlade),
        spiritSpark: Boolean(opts.spiritSpark),
        sparkCol: opts.sparkCol || "azure",
        aimFilament: Boolean(opts.aimFilament),
        aimAngle: Number.isFinite(opts.aimAngle) ? opts.aimAngle : (left ? PI : 0),
        dodgeTrail: Boolean(opts.dodgeTrail),
        supportFoot: supSide,
        leftSoleWorld,
        rightSoleWorld,
        pelvisWorld,
        shoulderWorld,
        elbowWorld,
        wristWorld,
        fingertipWorld,
        gripWorld
      };
    }

    function figure(key, x, floor, left, H, time, pose = {}) {
      const info = brushRigs[key];
      const nativeSign = isLeftProfile(key) ? -1 : 1;
      left = flip(key, left);
      if (!info || !IMG_CACHE.moon_layers?.naturalWidth) {
        drawSprite(key, x, floor - .48 * H, H, left, false);
        return;
      }
      let {
        stride = 0, bend = 0, body = 0, wind = 0, arm = 0, look = 0, cast = 0,
        hit = 0, slide = 0, roll = 0, leap = 0, weapon = null, bladeAngle = 0,
        cloak = 0, loom = 0, sx = 1, sy = 1
      } = pose;
      const h = info.h, w = info.w;
      const s = H / h;
      ctx.save();
      ctx.translate(x, floor);
      ctx.scale((left ? -s : s) * clampRange(sx, 0.86, 1.16), s * clampRange(sy, 0.86, 1.16));
      ctx.rotate(roll * nativeSign);
      ctx.translate(-info.base, -h);
      const stem = info.base, waist = h * .441;
      const softness = key === "enemy_wolf" ? .72 : 1;
      stride *= softness;

      drawPiece(info, "rear", stride * .38 - .09 * leap, -.014 * h * stride, -Math.max(0, -stride) * .064 * h, hit);
      drawPiece(info, "front", -stride * .37 + .19 * leap, .021 * h * stride, -Math.max(0, stride) * .058 * h - leap * h * .05, hit);

      const offset = slide * h * nativeSign, drop = bend * h;
      ctx.save();
      ctx.translate(stem + offset, waist + drop);
      ctx.rotate(body * nativeSign);
      ctx.translate(-stem, -waist);
      drawPiece(info, "tail", (wind * .22 + .13 * cloak) * nativeSign);
      drawPiece(info, "sleeve", (.15 * stride + cast * .22 + .11 * wind) * nativeSign);
      drawPiece(info, "train", (wind * .21 + .07 * cloak - .12 * stride) * nativeSign);
      drawPiece(info, "body", 0, 0, 0, hit);
      drawPiece(info, "panel", (-stride * .091 - .084 * wind - .05 * leap) * nativeSign, 0, 0, hit);
      drawPiece(info, "hair", (.13 * wind + .11 * cast - .14 * body) * nativeSign);
      drawPiece(info, "head", (look - body * .47) * nativeSign, 0, 0, hit);
      drawPiece(info, "arm", arm * nativeSign, 0, 0, hit);

      if (weapon) {
        const pivot = info.pieces.arm;
        const gx = info.grip[0] * w * .001, gy = info.grip[1] * h * .001;
        const px = pivot ? pivot[6] : gx, py = pivot ? pivot[7] : gy;
        const u = px + cos(arm) * (gx - px) - sin(arm) * (gy - py);
        const v = py + sin(arm) * (gx - px) + cos(arm) * (gy - py);
        place(u, v, bladeAngle - body);
        ctx.scale(1 / s, 1 / s);
        const scale = H / 141;
        ctx.scale(scale, scale);
        if (weapon === "chakram") {
          chakramSprite(26, 0, time * 5.8, 28, "iris", 0.96);
        } else if (weapon === "spear") {
          spearSprite(34, 0, 0, 142, "ivory", 0.98);
        } else {
          const broad = weapon === "greatsword";
          sabre(28, 0, 0, broad ? 116 : 96, broad ? "ivory" : "azure", 0.98);
        }
        if (loom > 0.05) glow(56, 0, 34, weapon === "greatsword" ? "ivory" : "azure", loom * 0.72, .45);
        ctx.restore();
      }
      ctx.restore();
      ctx.restore();
    }

    // Pure unified pose sampler: runs ONCE per frame before reflections, shadows, hero render, and VFX!
    function sampleHero(p, key, floor, time, hit, onMount) {
      const still = isReducedMotionActive();
      const state = p.animState || "idle";
      const air = (p.z || 0) > 10 && !onMount;
      const dodging = p.dashTimer > 0;
      const isMoving = Boolean(p.isMoving);
      const cast = (typeof playerAction !== "undefined" && playerAction.current && !playerAction.current.interrupted)
        ? playerAction.current
        : null;
      // Right-click hold takes over smoothly once any prior move enters recovery (`recoverAt`)!
      const holdingCharge = Boolean(duelControl.holdingRight && !onMount && !air && !dodging && state !== "knockdown" && !p.meditating);
      const castAllowsCharge = !cast || cast.elapsed >= cast.recoverAt;
      const activeCast = Boolean(cast && !onMount && state !== "knockdown" && !p.meditating && !(holdingCharge && castAllowsCharge));

      const step = activeCast ? (cast.step || 0) : (air && p.airComboStep ? p.airComboStep : state.startsWith("light") ? Number(state[5]) : 0);
      const isHeavy = activeCast ? (cast.moveId && !cast.moveId.startsWith("light")) : (state === "heavy");
      const attack = Boolean(activeCast || step || isHeavy);
      const rawDur = activeCast ? Math.max(0.08, cast.duration) : Math.max(.07, p.animDur || .24);
      const rawElapsed = activeCast ? cast.elapsed : (p.animT || 0);
      const phase = clamp01(rawElapsed / rawDur);

      let rec = poses.get(p);
      if (activeCast) {
        rec = { state: cast.moveId, t: phase, epoch: arena.stageEpoch, left: cast.facing < 0, angle: cast.aim };
        poses.set(p, rec);
      } else if (!rec || rec.state !== state || rec.t > phase || rec.epoch !== arena.stageEpoch) {
        rec = { state, t: phase, epoch: arena.stageEpoch, left: p.facing < 0, angle: p.facing < 0 ? PI : 0 };
        poses.set(p, rec);
      }
      rec.t = phase;

      const motion = still ? .35 : 1;
      const side = (attack || dodging) ? rec.left : p.facing < 0;
      const localAim = attack ? atan2(sin(rec.angle) * .68, Math.abs(cos(rec.angle))) : 0;
      const heavy = arena.weaponPosture === "xuanzhong";
      const mod = game.customComboSeq?.enabled && step && !air ? game.customComboSeq.slots?.[step - 1] : null;
      const form = (activeCast && cast.form) || (mod === "greatsword_cleave" ? "greatsword" : (typeof COMBO_SEQ_MODULES !== "undefined" && COMBO_SEQ_MODULES[mod]?.form) || game.weaponForm || "sword");
      const weaponKind = heavy && form === "sword" ? "greatsword" : form;

      const staggerMag = clamp01((p.hitFlash || 0) / .20);
      const recoilSign = (Number.isFinite(p.recoilDir) && p.recoilDir !== 0)
        ? (p.recoilDir * (side ? -1 : 1))
        : -1;
      const stagger = staggerMag * recoilSign;
      const size = onMount ? 127 : arena.sanctumMode && !swordRoom.active ? 136 : 155;

      let sample = null;

      if (key === "actor_player_battle" && !onMount && state !== "knockdown" && !p.meditating) {
        // 1a. Airborne / Plunge / Dash (Gold Parry keeps parry_guard!)
        const isParryGuard = activeCast && cast.moveId === "parry_gold";
        if (air || (dodging && !isParryGuard)) {
          chargeFaceLeft = null;
          const poseKey = dodging ? "actor_player_dash" : "actor_player_flight";
          const tilt = still ? 0 : (dodging ? -0.08 : p.plunging ? 0.36 : clampRange(-(p.vz || 0) / 1450, -0.18, 0.20));
          const bAng = p.plunging ? (PI * 0.5) : (localAim + (activeCast && cast.profile ? cast.profile.bladeOffset : 0));
          sample = buildAnchoredSample(poseKey, p.x, floor, side, size, time, {
            tilt, sx: dodging ? 1.04 : 1, sy: dodging ? 0.96 : 1, hit,
            weapon: weaponKind, bladeAngle: bAng, loom: attack ? 0.82 : 0,
            showWeapon: Boolean(attack || p.plunging), spinBlade: form === "chakram",
            dodgeTrail: Boolean(dodging && !still), isMoving
          });
        }
        // 1b. Blade clash guard stance
        else if (arena.bladeClash) {
          chargeFaceLeft = null;
          sample = buildAnchoredSample("actor_player_parry_guard", p.x, floor, side, size, time, {
            tilt: still ? 0 : sin(time * 30) * 0.02, hit,
            weapon: weaponKind, bladeAngle: -1.05, loom: 0.90, showWeapon: true, allowPin: true, isMoving: false
          });
        }
        // 1c. Right-click progressive hold: 0..0.08s smooth entry -> 0.08..0.25s 01收腕 -> 0.25s+ 02沉身蓄势 (ELBOW STAYS BENT!)
        else if (holdingCharge && castAllowsCharge) {
          const held = duelControl.heldSeconds || 0;
          const dxPtr = pointer.x - p.x;
          const dyPtr = pointer.y - p.y;
          const chAng = hypot(dxPtr, dyPtr) < 4 ? (p.facing < 0 ? PI : 0) : atan2(dyPtr, dxPtr);
          // Facing hysteresis deadzone (+/-26px around player X) prevents left/right jitter when aiming overhead!
          if (chargeFaceLeft === null) chargeFaceLeft = p.facing < 0;
          if (dxPtr > 26) chargeFaceLeft = false;
          else if (dxPtr < -26) chargeFaceLeft = true;
          const chSide = chargeFaceLeft;
          const chLocal = atan2(sin(chAng) * 0.65, Math.abs(cos(chAng)));
          const spiritReadyNow = rainSpirits.ready();
          const isSpiritFull = Boolean(held >= rainSpirits.threshold && spiritReadyNow);
          const isVolleyTier = Boolean(held >= duelControl.chargeSec);

          // Short right-tap (< 0.08s) NEVER flashes twin_cross or spirit_cast — gathers cleanly into 01 收腕!
          const chPose = held < 0.06
            ? (lastHeroSample && lastHeroSample.poseKey && lastHeroSample.poseKey !== "actor_player_battle" ? lastHeroSample.poseKey : "actor_player_gather_wrist")
            : isVolleyTier
              ? "actor_player_charge_coil"
              : "actor_player_gather_wrist";

          // Subtle breathing poise only during steady hold (zero fake stretching!)
          const breathTilt = still ? 0 : sin(time * 3.4) * 0.008;
          sample = buildAnchoredSample(chPose, p.x, floor, chSide, size, time, {
            tilt: breathTilt,
            sx: 1, sy: 1,
            hit,
            weapon: weaponKind,
            bladeAngle: chLocal - 0.22,
            loom: isSpiritFull ? 0.92 : isVolleyTier ? 0.58 : 0.22,
            showWeapon: !isVolleyTier,
            spiritSpark: isSpiritFull,
            sparkCol: rainSpirits.form() === "carp" ? "blood" : "azure",
            aimFilament: Boolean(isSpiritFull && rainSpirits.form() === "crane"),
            aimAngle: chAng,
            allowPin: true,
            isMoving
          });
        }
        // 1d. Active committed multi-stage combat move (REAL stages[] + fromPose + recoverAt consumption!)
        else if (activeCast && typeof playerAction.resolveStage === "function") {
          chargeFaceLeft = null;
          const stg = playerAction.resolveStage(cast, isMoving);
          const prof = cast.profile || {};
          const poseKey = (stg && stg.pose) || prof.pose || "actor_player_battle";
          const isWindup = Boolean(cast.isDelayedProto && !cast.impactFired && cast.elapsed < cast.impactAt);

          // Restrained physical micro-settle ONLY (weight & articulation come from the REAL painted keyframes,
          // NEVER from wild whole-sprite tilt/squash hacks!)
          const holdSec = prof.contactHold || 0.050;
          const postElapsed = Math.max(0, cast.elapsed - cast.impactAt);
          const snapWeight = isWindup ? 0 : (postElapsed < holdSec ? 1.0 : clamp01(1 - (postElapsed - holdSec) / 0.09));
          const leanRot = ((stg ? stg.lean : (prof.lean || 0.04)) * (0.4 + 0.6 * snapWeight) + stagger * 0.12) * motion;

          let bladeAng = localAim + (stg ? stg.bladeOffset : (prof.bladeOffset || 0));
          if (prof.linearThrust && !(stg && stg.inRecovery)) {
            bladeAng = localAim;
          } else if (prof.spinBlade && !(stg && stg.inRecovery)) {
            bladeAng = localAim + (1 - phase) * 0.42;
          }

          const sparkCol = (cast.moveId && cast.moveId.includes("carp")) ? "blood" : "azure";
          const loomVal = isWindup ? 0.45 : (stg && stg.inRecovery) ? 0.18 : clamp01(1 - phase * 0.75);
          sample = buildAnchoredSample(poseKey, p.x, floor, side, size, time, {
            tilt: leanRot,
            sx: 1, sy: 1,
            hit,
            weapon: weaponKind,
            bladeAngle: bladeAng,
            loom: loomVal,
            showWeapon: stg ? stg.showWeapon : (prof.showWeapon !== false),
            spinBlade: Boolean(prof.spinBlade && !(stg && stg.inRecovery)),
            spiritSpark: Boolean(stg && stg.spark),
            sparkCol,
            allowPin: !(stg && stg.movingStep),
            isMoving
          });
        }
      }

      if (!holdingCharge) chargeFaceLeft = null;

      // 2. Idle / Run / Meditate / Knockdown / Companion Playable Articulated Rig
      if (!sample) {
        const running = (state === "run" || isMoving) && !air && !onMount && !p.meditating && state !== "knockdown";
        const phaseWalk = sin(p.bob || 0) * motion;
        const isDelayedWindup = Boolean(activeCast && cast.isDelayedProto && !cast.impactFired);
        const reach = attack ? (isDelayedWindup ? -0.22 : sin(PI * Math.pow(clamp01(0.18 + phase * 0.82), .72))) : 0;
        const dip = dodging ? .06 : air ? .012 : running ? .018 * Math.abs(phaseWalk) : -.007 * sin(time * 2.6) * motion;
        const turn = step === 2 ? -1 : 1;
        let arm = running ? -.18 * phaseWalk : .032 * sin(time * 2.6);
        let bladeAngle = .72 + arm;
        if (attack) {
          const contactSnap = isDelayedWindup ? -0.45 : (1 - phase * 0.65);
          arm += reach * ((isHeavy ? -.72 : -.56) + localAim * .54) + turn * .26 * contactSnap;
          bladeAngle = localAim + turn * (isHeavy ? 0.82 : 0.62) * (1 - phase);
          if (form === "spear" && step < 4) bladeAngle = localAim;
          if (step === 3) bladeAngle += phase * PI * 2;
        }
        if (holdingCharge) { arm = -0.68; bladeAngle = -.48; }
        if (p.plunging) { arm = .54; bladeAngle = 1.42; }
        if (arena.bladeClash) { arm = -1.02; bladeAngle = -1.10; }

        const stance = attack ? Math.max(0, reach) * (step === 4 ? .40 : .26) : 0;
        const lean = attack ? ((isHeavy ? .20 : step === 2 ? .08 : .16) * reach) : running ? .12 : 0;
        const flow = still ? 0 : sin(time * 4.6) * .09 + (running ? .46 : dodging ? .70 : 0) + Math.max(0, reach) * .48;
        const sgn = side ? -1 : 1;
        lastSupportSide = null;

        sample = {
          mode: "figure",
          poseKey: p.meditating ? "char_player_seated" : key,
          key,
          baseX: p.x,
          floor,
          flipLeft: Boolean(side),
          size,
          time,
          sx: 1, sy: 1, tilt: 0,
          meditating: Boolean(p.meditating),
          supportFoot: "center",
          leftSoleWorld: { x: p.x - sgn * 16, y: floor },
          rightSoleWorld: { x: p.x + sgn * 16, y: floor },
          pelvisWorld: { x: p.x, y: floor - size * 0.46 },
          shoulderWorld: { x: p.x + sgn * 6, y: floor - size * 0.68 },
          elbowWorld: { x: p.x + sgn * 16, y: floor - size * 0.56 },
          wristWorld: { x: p.x + sgn * 26, y: floor - size * 0.58 },
          fingertipWorld: { x: p.x + sgn * 32, y: floor - size * 0.60 },
          gripWorld: { x: p.x + sgn * 26, y: floor - size * 0.58 },
          figPose: {
            stride: running ? phaseWalk * .82 : stance,
            bend: dip + stance * .08,
            body: (lean + stagger * .20 + (dodging ? .32 : 0)) * motion,
            wind: flow,
            arm: arm * motion,
            look: localAim * .16 + stagger * .14,
            cast: Math.max(0, reach),
            slide: (stagger * .022) * motion,
            leap: air ? .94 : 0,
            roll: state === "knockdown" ? -1.27 : 0,
            weapon: weaponKind,
            bladeAngle,
            cloak: Math.max(0, reach),
            loom: Math.max(0, reach),
            hit: hit ? .34 : 0,
            sx: 1, sy: 1
          }
        };
      }

      lastHeroSample = sample;
      if (typeof playerAction !== "undefined" && typeof playerAction.noteRenderedSample === "function") {
        playerAction.noteRenderedSample(sample);
      }
      return sample;
    }

    // Draw the already-sampled hero pose (called by renderer.js actor pass)
    function drawHeroSample(sample) {
      if (!sample) return;
      if (sample.mode === "anchored") {
        const im = IMG_CACHE[sample.poseKey];
        if (!im || !im.naturalWidth) return;
        if (sample.dodgeTrail) {
          const flipX = sample.flipLeft ? -1 : 1;
          silk(sample.baseX - flipX * 140, sample.floor - sample.size * 0.42, sample.baseX + flipX * 16, sample.floor - sample.size * 0.38, 38, "azure", .66, true);
        }
        ctx.save();
        ctx.translate(sample.baseX, sample.floor);
        ctx.scale((sample.flipLeft ? -1 : 1) * sample.sx, sample.sy);
        ctx.rotate(sample.tilt);
        ctx.translate(-sample.rootX, -sample.rootY);

        ctx.drawImage(im, 0, 0, sample.width, sample.height);
        if (sample.hit) {
          ctx.save();
          ctx.globalAlpha *= 0.40;
          ctx.globalCompositeOperation = "lighter";
          ctx.drawImage(im, 0, 0, sample.width, sample.height);
          ctx.restore();
        }

        if (sample.showWeapon && sample.anchor && sample.anchor.grip) {
          const gx = sample.anchor.grip[0] * sample.width;
          const gy = sample.anchor.grip[1] * sample.height;
          const wScale = sample.size / 144;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(sample.bladeAngle);
          ctx.scale(wScale, wScale);
          if (sample.weapon === "chakram") {
            chakramSprite(24, 0, sample.spinBlade ? sample.time * 13 : sample.time * 6.2, 28, "iris", 0.96);
          } else if (sample.weapon === "spear") {
            spearSprite(34, 0, 0, 144, "ivory", 0.98);
          } else {
            const broad = sample.weapon === "greatsword";
            sabre(28, 0, 0, broad ? 118 : 98, broad ? "ivory" : "azure", 0.98);
          }
          if (sample.loom > 0.05) glow(56, 0, 30, sample.weapon === "greatsword" ? "ivory" : "azure", sample.loom * 0.62, .45);
          ctx.restore();
        }
        ctx.restore();

        // Fingertip spirit-gather star & subtle aim wind-thread (world-space anchored to live `fingertipWorld`!)
        if (sample.spiritSpark && sample.fingertipWorld) {
          const ft = sample.fingertipWorld;
          const still = isReducedMotionActive();
          glow(ft.x, ft.y, 18 + sample.loom * 12, sample.sparkCol, 0.70 * Math.max(0.42, sample.loom));
          shard(ft.x, ft.y, sample.aimAngle, 12 + sample.loom * 5, "ivory", 0.90);
          if (sample.aimFilament) {
            const ux = cos(sample.aimAngle), uy = sin(sample.aimAngle);
            const len = still ? 78 : (72 + sin(sample.time * 5.2) * 14);
            ctx.save();
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(ft.x + ux * 6, ft.y + uy * 6);
            ctx.lineTo(ft.x + ux * len, ft.y + uy * len);
            ctx.strokeStyle = "rgba(6,20,29,0.48)";
            ctx.lineWidth = 3.0;
            ctx.stroke();
            ctx.strokeStyle = "#99e5db";
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();
          }
        }
        return;
      }

      // Articulated multi-limb rig fallback (idle / walk / companion playable)
      if (!sample.meditating) {
        figure(sample.key, sample.baseX, sample.floor, sample.flipLeft, sample.size, sample.time, sample.figPose);
      }
    }

    // Planar water reflection using the EXACT SAME sampled hero pose (eliminates standing-reflection desync!)
    function drawHeroReflection(sample, alpha, skew, liftZ = 0) {
      if (!sample || alpha <= 0.01) return;
      const key = sample.poseKey || "actor_player_battle";
      const im = IMG_CACHE[key];
      if (!im || !im.complete || !im.naturalWidth) return;
      ctx.save();
      ctx.globalAlpha = alpha * Math.max(0.25, 1 - liftZ / 130);
      if (sample.mode === "anchored") {
        ctx.translate(sample.baseX, sample.floor + 2 + liftZ * 0.22);
        ctx.transform((sample.flipLeft ? -1 : 1) * sample.sx, 0, skew, -0.44 * sample.sy, 0, 0);
        ctx.rotate(sample.tilt);
        ctx.translate(-sample.rootX, -sample.rootY);
        ctx.drawImage(im, 0, 0, sample.width, sample.height);
      } else {
        const rh = sample.meditating ? 83 : sample.size * 0.91;
        const dw = rh * im.naturalWidth / Math.max(1, im.naturalHeight);
        ctx.translate(sample.baseX, sample.floor + 2 + liftZ * 0.22);
        ctx.transform((flip(key, sample.flipLeft) ? -1 : 1), 0, skew, -0.44, 0, 0);
        ctx.drawImage(im, -dw * 0.5, -rh, dw, rh);
      }
      ctx.restore();
    }

    // Legacy wrapper retained for callers invoking actorMotion.hero(...) directly
    function hero(p, key, floor, time, hit, tint, onMount) {
      const sample = sampleHero(p, key, floor, time, hit, onMount);
      drawHeroSample(sample);
      return sample;
    }

    function companion(key, x, floor, left, size, time, cast = 0, lean = 0, pace = 0, down = false, hit = false, ward = 0) {
      const still = isReducedMotionActive();
      const sway = still ? 0 : sin(time * 2.31 + x * .006);
      figure(key, x, floor, left, size, time, {
        stride: pace * .46,
        bend: ward * .035 + sway * .004,
        body: ward * .24 + cast * .14 + lean,
        arm: -cast * .9 + .023 * sway,
        cast,
        look: ward * .27,
        wind: sway * .16 + Math.abs(pace) * .35,
        hit: hit ? .32 : 0,
        roll: down ? -1.14 : 0
      });
    }

    function enemy(e, floor, size, left, time) {
      const key = e.art, still = isReducedMotionActive(), power = still ? .32 : 1;
      const load = e.state === "windup" ? clamp01(1 - e.timer / (e.curWindupTotal || e.windupDur || 1)) : 0;
      const charge = load > 0 ? Math.sin(load * 1.74) : 0;
      const leap = e.state === "lunge" ? 1 : 0;
      const recoil = clamp01((e.hitFlash || 0) / .14);
      const stunned = e.state === "stun" ? 1 : 0;
      const gait = !still && !e.isDummy && e.state === "chase" ? sin(time * (key === "enemy_wolf" ? 14 : 8.6) + e.y * .02) : 0;
      const esx = still ? 1 : clampRange(e.sx || 1, 0.80, 1.24);
      const esy = still ? 1 : clampRange(e.sy || 1, 0.80, 1.24);
      const data = brushRigs[key];
      if (data) {
        const wolf = key === "enemy_wolf";
        const height = wolf ? size * .82 : size * .86;
        const move = e.hp > 0 ? gait : 0;
        figure(key, e.x, floor, left, height, time, {
          stride: power * (move * .64 + leap * .52),
          bend: power * (charge * .065 + stunned * .055 - .026 * Math.abs(gait)),
          body: power * (-charge * .14 + leap * .16 + stunned * .18 - .16 * recoil),
          wind: power * (sin(time * 4.3) * .32 + leap * .72),
          slide: power * (leap * .078 - charge * .062 - recoil * .048),
          arm: power * (charge * -.85 + leap * .64 + move * .26),
          look: power * (-charge * .22 + stunned * .46 + .08 * move),
          leap: leap * .48,
          hit: recoil * .54,
          sx: esx, sy: esy
        });
      } else {
        const texKey = ("world_" + key) in IMG_CACHE ? ("world_" + key) : key;
        const im = IMG_CACHE[texKey];
        if (!im?.naturalWidth) return;
        const scale = size / Math.max(im.naturalWidth, im.naturalHeight);
        const ww = im.naturalWidth * scale * esx, hh = im.naturalHeight * scale * esy;
        const jitterX = !still && recoil > 0.1 ? (left ? 1 : -1) * recoil * 5.5 : 0;
        place(e.x + jitterX, floor - hh * .475 + (charge * 7 + stunned * 12 - 3 * Math.abs(gait)) * power,
          (left ? -1 : 1) * (-.16 * charge + .19 * leap + .22 * stunned - .18 * recoil) * power);
        plate(texKey, 0, 0, ww, hh, 0, 1, "source-over", left);
        if (recoil > 0.04) {
          plate(texKey, 0, 0, ww, hh, 0, Math.min(0.62, recoil * 0.65), "lighter", left);
        }
        ctx.restore();
      }
      if (load > 0) {
        glow(e.x + (left ? -1 : 1) * 16, floor - size * .52, 18 + load * 18, e.perilous ? "blood" : "ivory", load * .72);
      }
    }

    function titan(e, y, time) {
      const still = isReducedMotionActive();
      const liftY = still ? 0 : sin(time * 1.63) * 6;
      const r = e.titanCollapsed ? 302 : 431;
      const recoil = clamp01((e.hitFlash || 0) / .14);
      const jx = !still && recoil > 0.05 ? sin(time * 90) * recoil * 6 : 0;
      plate("vfx_relic_dharma_wheel", e.x, y - 42, r * 1.06, r * 1.06, still ? 0 : time * .18, .66, "lighter");
      plate("boss_zhulong_titan", e.x + jx, y + liftY, r * 1.28, r, 0, 1);
      if (recoil > 0.04) {
        plate("boss_zhulong_titan", e.x + jx, y + liftY, r * 1.28, r, 0, recoil * 0.48, "lighter");
      }
      if (!e.titanParts) return;
      for (const key of ["left_claw", "brow_eye", "right_halberd"]) {
        if (e.titanParts[key]?.broken) continue;
        const q = getTitanPartWorldPos(e, key);
        glow(q.x, q.y, key === "brow_eye" ? 72 : 46, "blood", .74);
      }
    }

    return {
      sampleHero, drawHeroSample, drawHeroReflection, hero, companion, enemy, titan, wardPose, flip,
      get lastHeroSample() { return lastHeroSample; }
    };
  })();

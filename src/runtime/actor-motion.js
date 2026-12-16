  // Stage blocking, calibrated keyframe pose alignment, directional recoil & weapon articulation.
  // Beast profiles (enemy_wolf, enemy_serpent) face -X natively; local-space motion signs compensate cleanly.
  const actorMotion = (() => {
    const { sin, cos, hypot, atan2, PI } = Math;
    const { clamp: clamp01, shard, sabre, spearSprite, chakramSprite, glow, plate, line, silk, place } = pigment;
    const clampRange = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
    const wardTimes = new WeakMap(), poses = new WeakMap();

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

    // Render a calibrated full-body keyframe pose anchored strictly by its `plantFoot` onto (x, floor),
    // with dynamic live weapon attached at the exact wrist `grip` coordinate (mirrored cleanly when facing left).
    function drawAnchoredHeroPose(poseKey, x, floor, left, size, time, opts = {}) {
      const im = IMG_CACHE[poseKey];
      const anchor = (typeof HERO_POSE_ANCHORS !== "undefined" && HERO_POSE_ANCHORS[poseKey]) || null;
      if (!im || !im.naturalWidth || !anchor) return false;
      const {
        tilt = 0, sx = 1, sy = 1, hit = false, weapon = null,
        bladeAngle = 0, loom = 0, showWeapon = true, spinBlade = false,
        spiritSpark = false, sparkCol = "azure", leanX = 0
      } = opts;
      const height = size * (anchor.relH || 1);
      const width = height * (im.naturalWidth / Math.max(1, im.naturalHeight));
      const fx = anchor.foot[0] * width;
      const fy = anchor.foot[1] * height;
      const gx = anchor.grip[0] * width;
      const gy = anchor.grip[1] * height;

      ctx.save();
      ctx.translate(x + leanX, floor);
      ctx.scale((left ? -1 : 1) * clampRange(sx, 0.84, 1.18), clampRange(sy, 0.84, 1.18));
      ctx.rotate(tilt);
      ctx.translate(-fx, -fy);

      // Draw crisp RGBA body plate anchored to exact ground plantFoot (0 vertical jump, 0 foot slide)
      ctx.drawImage(im, 0, 0, width, height);
      if (hit) {
        ctx.save();
        ctx.globalAlpha *= 0.42;
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(im, 0, 0, width, height);
        ctx.restore();
      }

      // Attach live weapon directly to calibrated wrist grip (or jade finger spark during spirit seals!)
      if (showWeapon && weapon && anchor.weaponHand) {
        const wScale = size / 144;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(bladeAngle);
        ctx.scale(wScale, wScale);
        if (weapon === "chakram") {
          chakramSprite(24, 0, spinBlade ? time * 13 : time * 6.2, 28, "iris", 0.96);
        } else if (weapon === "spear") {
          spearSprite(34, 0, 0, 144, "ivory", 0.98);
        } else {
          const broad = weapon === "greatsword";
          sabre(28, 0, 0, broad ? 118 : 98, broad ? "ivory" : "azure", 0.98);
        }
        if (loom > 0.05) glow(56, 0, 32, weapon === "greatsword" ? "ivory" : "azure", loom * 0.68, .45);
        ctx.restore();
      } else if (spiritSpark) {
        glow(gx, gy, 24 + loom * 16, sparkCol, 0.72 * Math.max(0.35, loom));
        shard(gx + 10, gy - 2, bladeAngle, 14 + loom * 6, sparkCol, 0.86);
      }

      ctx.restore();
      return true;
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
      // Fixed: clampRange preserves symmetrical squash & rebound (> 1.0 was previously truncated by 0..1 clamp!)
      ctx.scale((left ? -s : s) * clampRange(sx, 0.82, 1.22), s * clampRange(sy, 0.82, 1.22));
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

    function hero(p, key, floor, time, hit, tint, onMount) {
      const still = isReducedMotionActive();
      const state = p.animState || "idle";
      const air = (p.z || 0) > 10 && !onMount;
      const dodging = p.dashTimer > 0;
      const cast = (typeof playerAction !== "undefined") ? playerAction.current : null;
      const hasCast = Boolean(cast && !onMount && state !== "knockdown" && !p.meditating);
      const step = hasCast ? (cast.step || 0) : (air && p.airComboStep ? p.airComboStep : state.startsWith("light") ? Number(state[5]) : 0);
      const isHeavy = hasCast ? (cast.moveId && !cast.moveId.startsWith("light")) : (state === "heavy");
      const attack = Boolean(hasCast || step || isHeavy);

      // Phase normalized to active cast duration (separating logical slashCd from visual recovery!)
      const rawDur = hasCast ? Math.max(0.08, cast.duration) : Math.max(.07, p.animDur || .24);
      const rawElapsed = hasCast ? cast.elapsed : (p.animT || 0);
      const phase = clamp01(rawElapsed / rawDur);

      // Action owns its own committed orientation (`cast.aim`) — NEVER read stale `bladeShow.aim`!
      let rec = poses.get(p);
      if (hasCast) {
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
      const form = (hasCast && cast.form) || (mod === "greatsword_cleave" ? "greatsword" : (typeof COMBO_SEQ_MODULES !== "undefined" && COMBO_SEQ_MODULES[mod]?.form) || game.weaponForm || "sword");
      const weaponKind = heavy && form === "sword" ? "greatsword" : form;

      // Directional hit recoil relative to facing
      const staggerMag = clamp01((p.hitFlash || 0) / .20);
      const recoilSign = (Number.isFinite(p.recoilDir) && p.recoilDir !== 0)
        ? (p.recoilDir * (side ? -1 : 1))
        : -1;
      const stagger = staggerMag * recoilSign;
      const size = onMount ? 127 : arena.sanctumMode && !swordRoom.active ? 136 : 155;

      // 1. Gu Changqing Calibrated Full-Body Combat Keyframe Poses (anchored strictly on plantFoot -> zero slide/jump!)
      if (key === "actor_player_battle" && !onMount && state !== "knockdown") {
        // 1a. Airborne / Plunge / Dash -> calibrated plantFoot + aligned weapon grip (Gold Parry stays in parry_guard!)
        const isParryGuard = hasCast && cast.moveId === "parry_gold";
        if (air || (dodging && !isParryGuard)) {
          const poseKey = dodging ? "actor_player_dash" : "actor_player_flight";
          if (dodging && !still) {
            const flipX = side ? -1 : 1;
            silk(p.x - flipX * 150, floor - size * 0.42, p.x + flipX * 18, floor - size * 0.38, 42, "azure", .70, true);
          }
          const tilt = still ? 0 : (dodging ? -0.10 : p.plunging ? 0.42 : clampRange(-(p.vz || 0) / 1350, -0.20, 0.24));
          const bAng = p.plunging ? (PI * 0.5) : (localAim + (hasCast && cast.profile ? cast.profile.bladeOffset : 0));
          if (drawAnchoredHeroPose(poseKey, p.x, floor, side, size, time, {
            tilt, sx: dodging ? 1.07 : 1, sy: dodging ? 0.94 : 1, hit: Boolean(hit),
            weapon: weaponKind, bladeAngle: bAng, loom: attack ? 0.85 : 0,
            showWeapon: Boolean(attack || p.plunging), spinBlade: form === "chakram"
          })) return;
        }

        // 1b. Right-click charge anticipation (coiled twin-cross stance facing live pointer!)
        if (duelControl.charging && !hasCast) {
          const chAng = atan2(pointer.y - p.y, pointer.x - p.x);
          const chSide = cos(chAng) < 0;
          const chLocal = atan2(sin(chAng) * 0.65, Math.abs(cos(chAng)));
          const isSpirit = duelControl.spiritAimed;
          const chPose = isSpirit ? "actor_player_spirit_cast" : "actor_player_twin_cross";
          if (drawAnchoredHeroPose(chPose, p.x, floor, chSide, size, time, {
            tilt: still ? 0 : -0.05 * duelControl.charge,
            sx: 1 - 0.03 * duelControl.charge,
            sy: 1 + 0.03 * duelControl.charge,
            hit: Boolean(hit),
            weapon: weaponKind,
            bladeAngle: chLocal - 0.25,
            loom: 0.45 + 0.45 * duelControl.charge,
            showWeapon: !isSpirit,
            spiritSpark: isSpirit,
            sparkCol: rainSpirits.form() === "carp" ? "blood" : "azure"
          })) return;
        }

        // 1c. Blade clash guard stance
        if (arena.bladeClash) {
          if (drawAnchoredHeroPose("actor_player_parry_guard", p.x, floor, side, size, time, {
            tilt: still ? 0 : sin(time * 36) * 0.03,
            hit: Boolean(hit), weapon: weaponKind, bladeAngle: -1.05, loom: 0.92, showWeapon: true
          })) return;
        }

        // 1d. Active committed combat move (s1-s4, follow-ups, spirits, 6-aspects, parry, burst, execute, landing!)
        if (hasCast && typeof playerAction.getActivePoseKey === "function") {
          const poseKey = playerAction.getActivePoseKey();
          const prof = cast.profile || {};
          const isWindup = Boolean(cast.isDelayedProto && !cast.impactFired && cast.elapsed < cast.impactAt);
          // Immediate-hit: first visible frame snaps straight to full contact silhouette (0 backward pullback!),
          // holds crisp weight during 0..contactHold (~55ms), then eases smoothly into settled recovery!
          let leanRot = 0, stretchX = 1, stretchY = 1, bladeAng = localAim + (prof.bladeOffset || 0);
          const holdSec = prof.contactHold || 0.055;
          if (isWindup) {
            // Prototype delayed-hit 穿云 ONLY: 0-32ms coiled foot-planted draw -> 33-49ms shoulder/hip forward drive
            const wp = clamp01(cast.elapsed / Math.max(0.016, cast.impactAt));
            leanRot = wp < 0.64 ? (-0.06 * (1 - wp)) : (0.08 * ((wp - 0.64) / 0.36));
            stretchX = 1 - 0.04 * (1 - wp);
            stretchY = 1 + 0.03 * (1 - wp);
            bladeAng = localAim - 0.24 * (1 - wp);
          } else {
            const postElapsed = Math.max(0, cast.elapsed - cast.impactAt);
            const postDur = Math.max(0.08, cast.duration - cast.impactAt);
            const settleU = clamp01((postElapsed - holdSec) / Math.max(0.06, postDur - holdSec));
            const snapWeight = postElapsed < holdSec ? 1.0 : (1 - settleU * settleU);
            leanRot = ((prof.lean || 0.06) * snapWeight + stagger * 0.16) * motion;
            stretchX = still ? 1 : (1 + (prof.linearThrust ? 0.045 : 0.03) * snapWeight - staggerMag * 0.04);
            stretchY = still ? 1 : (1 - (prof.linearThrust ? 0.035 : 0.025) * snapWeight + staggerMag * 0.04);
            if (prof.linearThrust) {
              // Piercing Cloud / Spear Thrust: torso, wrist, and blade tip lock straight along committed aim line!
              bladeAng = localAim;
            } else if (prof.spinBlade) {
              bladeAng = localAim + (1 - settleU) * 0.45;
            } else {
              // Subtle follow-through elbow bend during 55ms..recoverAt (never jumps back to idle!)
              bladeAng = localAim + (prof.bladeOffset || 0) * (0.55 + 0.45 * snapWeight);
            }
          }
          const isSpiritMove = cast.moveId && cast.moveId.startsWith("spirit_");
          const sparkCol = (cast.moveId && cast.moveId.includes("carp")) ? "blood" : "azure";
          const loomVal = isWindup ? 0.55 : clamp01(1 - phase * 0.85);
          if (drawAnchoredHeroPose(poseKey, p.x, floor, side, size, time, {
            tilt: leanRot,
            sx: stretchX,
            sy: stretchY,
            hit: Boolean(hit),
            weapon: weaponKind,
            bladeAngle: bladeAng,
            loom: loomVal,
            showWeapon: prof.showWeapon !== false,
            spinBlade: Boolean(prof.spinBlade),
            spiritSpark: Boolean(isSpiritMove || cast.moveId === "burst_marks" || cast.moveId === "volley_release"),
            sparkCol
          })) return;
        }
      }

      // 2. Idle / Run / Companion Playable Articulated Rig (with fixed clampRange & zero immediate-hit pullback!)
      const running = state === "run" && !air && !onMount;
      const phaseWalk = sin(p.bob || 0) * motion;
      // Only pull back if explicitly in delayed windup; immediate hits reach contact on frame 1!
      const isDelayedWindup = Boolean(hasCast && cast.isDelayedProto && !cast.impactFired);
      const reach = attack ? (isDelayedWindup ? -0.25 : sin(PI * Math.pow(clamp01(0.18 + phase * 0.82), .72))) : 0;
      const sx = still ? 1 : (1 + (dodging ? 0.07 : Math.max(0, reach) * (isHeavy ? 0.05 : 0.025)) - staggerMag * 0.05);
      const sy = still ? 1 : (1 - (dodging ? 0.06 : Math.max(0, reach) * (isHeavy ? 0.035 : 0.02)) + staggerMag * 0.04);

      const dip = dodging ? .075 : air ? .012 : running ? .018 * Math.abs(phaseWalk) : -.007 * sin(time * 2.6) * motion;
      const turn = step === 2 ? -1 : 1;
      let arm = running ? -.18 * phaseWalk : .032 * sin(time * 2.6);
      let bladeAngle = .72 + arm;
      if (attack) {
        const contactSnap = isDelayedWindup ? -0.45 : (1 - phase * 0.65);
        arm += reach * ((isHeavy ? -.74 : -.58) + localAim * .58) + turn * .28 * contactSnap;
        bladeAngle = localAim + turn * (isHeavy ? 0.85 : 0.65) * (1 - phase);
        if (form === "spear" && step < 4) bladeAngle = localAim;
        if (step === 3) bladeAngle += phase * PI * 2;
      }
      if (duelControl.charging) { arm = -1.08; bladeAngle = -.68; }
      if (p.plunging) { arm = .54; bladeAngle = 1.42; }
      if (arena.bladeClash) { arm = -1.02; bladeAngle = -1.10; }

      const stance = attack ? Math.max(0, reach) * (step === 4 ? .44 : .28) : 0;
      const lean = attack ? ((isHeavy ? .24 : step === 2 ? .10 : .20) * reach) : running ? .13 : 0;
      const flow = still ? 0 : sin(time * 4.6) * .09 + (running ? .46 : dodging ? .74 : 0) + Math.max(0, reach) * .54;

      figure(key, p.x, floor, side, size, time, {
        stride: running ? phaseWalk * .82 : stance,
        bend: dip + stance * .09,
        body: (lean + stagger * .22 + (dodging ? .36 : 0)) * motion,
        wind: flow,
        arm: arm * motion,
        look: localAim * .17 + stagger * .15,
        cast: Math.max(0, reach),
        // Zero duplicate positional slide beyond actual simulation advance!
        slide: (stagger * .026) * motion,
        leap: air ? .96 : 0,
        roll: state === "knockdown" ? -1.27 : 0,
        weapon: weaponKind,
        bladeAngle,
        cloak: Math.max(0, reach),
        loom: Math.max(0, reach),
        hit: hit ? .36 : 0,
        sx, sy
      });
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
      // Fixed: clampRange preserves both squash (<1) AND elastic stretch (>1) for enemies!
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

    return { hero, companion, enemy, titan, wardPose, flip };
  })();

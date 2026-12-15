  // Stage blocking, squash-stretch, directional recoil & weapon articulation.
  // Beast profiles (enemy_wolf, enemy_serpent) face -X natively; local-space motion signs compensate cleanly.
  const actorMotion = (() => {
    const { sin, cos, hypot, atan2, PI } = Math;
    const { clamp, shard, sabre, spearSprite, chakramSprite, glow, plate, line, silk, place } = pigment;
    const wardTimes = new WeakMap(), poses = new WeakMap();

    function wardPose(npc, time) {
      if (npc.kind !== "npc_ward") return 0;
      if (!npc.rescued) { wardTimes.set(npc, time); return 1; }
      return isReducedMotionActive() ? 0 : clamp(1 - (time - (wardTimes.get(npc) ?? time - 1)) / .8);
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
      ctx.scale((left ? -s : s) * clamp(sx, 0.78, 1.28), s * clamp(sy, 0.78, 1.28));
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
      const phase = clamp((p.animT || 0) / Math.max(.07, p.animDur || .24));
      const air = (p.z || 0) > 10 && !onMount;
      const step = air && p.airComboStep ? p.airComboStep : state.startsWith("light") ? Number(state[5]) : 0;
      const isHeavy = state === "heavy";
      const attack = Boolean(step || isHeavy);
      let rec = poses.get(p);
      if (!rec || rec.state !== state || rec.t > phase || rec.epoch !== arena.stageEpoch) {
        rec = { state, t: phase, epoch: arena.stageEpoch, left: p.facing < 0, angle: bladeShow.aim ?? (p.facing < 0 ? PI : 0) };
        poses.set(p, rec);
      }
      rec.t = phase;
      const motion = still ? .38 : 1;

      // Crisp anticipation pullback on first 14% of heavy/step-4 swings, followed by snappy lunge & hold
      const anticip = attack && (isHeavy || step === 4) && phase < .16 ? -sin((phase / .16) * PI) * .22 : 0;
      const reach = attack ? sin(PI * Math.pow(phase, .62)) : 0;
      const side = attack ? rec.left : p.facing < 0;
      const aim = attack ? atan2(sin(rec.angle) * .71, Math.abs(cos(rec.angle))) : 0;
      const running = state === "run" && !air && !onMount;
      const phaseWalk = sin(p.bob || 0) * motion;
      const dodging = p.dashTimer > 0;
      const heavy = arena.weaponPosture === "xuanzhong";
      const mod = game.customComboSeq?.enabled && step && !air ? game.customComboSeq.slots?.[step - 1] : null;
      const form = mod === "greatsword_cleave" ? "greatsword" : (typeof COMBO_SEQ_MODULES !== "undefined" && COMBO_SEQ_MODULES[mod]?.form) || game.weaponForm || "sword";

      // Directional hit recoil relative to facing
      const staggerMag = clamp((p.hitFlash || 0) / .22);
      const recoilSign = (Number.isFinite(p.recoilDir) && p.recoilDir !== 0)
        ? (p.recoilDir * (side ? -1 : 1))
        : -1;
      const stagger = staggerMag * recoilSign;

      // Subtle squash/stretch on attack strike, dodge & hit impact
      const sx = still ? 1 : (1 + (dodging ? 0.08 : reach * (isHeavy ? 0.06 : 0.03)) - staggerMag * 0.06);
      const sy = still ? 1 : (1 - (dodging ? 0.07 : reach * (isHeavy ? 0.04 : 0.02)) + staggerMag * 0.05);

      const dip = dodging ? .082 : air ? .013 : running ? .018 * Math.abs(phaseWalk) : -.008 * sin(time * 2.6) * motion;
      const turn = step === 2 ? -1 : 1;
      const cast = clamp(phase * 2.95);
      let arm = running ? -.18 * phaseWalk : .034 * sin(time * 2.6);
      let bladeAngle = .74 + arm;
      if (attack) {
        const swing = (cast - .5) * 2;
        arm += (reach + anticip * 1.6) * ((isHeavy ? -.78 : -.62) + aim * .62) + turn * .38 * swing * (1 - phase);
        bladeAngle = aim + turn * (swing * (isHeavy ? 1.62 : 1.32)) * (1 - phase);
        if (form === "spear" && step < 4) bladeAngle = aim - .18 * (1 - reach);
        if (step === 3) bladeAngle += phase * PI * 2;
      }
      if (duelControl.charging) { arm = -1.16; bladeAngle = -.74; }
      if (p.plunging) { arm = .58; bladeAngle = 1.45; }
      if (arena.bladeClash) { arm = -1.04; bladeAngle = -1.12; }

      const stance = attack ? reach * (step === 4 ? .52 : .32) : 0;
      const lean = attack ? ((isHeavy ? .30 : step === 2 ? .12 : .24) * reach + anticip * .55) : running ? .14 : 0;
      const flow = still ? 0 : sin(time * 4.6) * .09 + (running ? .46 : dodging ? .77 : 0) + reach * .58;
      const size = onMount ? 127 : arena.sanctumMode && !swordRoom.active ? 136 : 155;

      if (key === "actor_player_battle" && (air || dodging) && !onMount) {
        const poseImg = dodging ? "actor_player_dash" : "actor_player_flight";
        const im = IMG_CACHE[poseImg];
        if (im?.naturalWidth) {
          const height = size * (dodging ? .72 : .92), width = height * im.naturalWidth / im.naturalHeight;
          const flipX = side ? -1 : 1, shift = dodging ? -.14 : -.05;
          const mx = p.x + width * shift * flipX, my = floor - height * .52;
          const tilt = still ? 0 : flipX * (dodging ? -.14 : p.plunging ? .55 : Math.max(-.23, Math.min(.27, -(p.vz || 0) / 1250)));
          if (dodging) {
            silk(mx - flipX * 165, my - 10, mx + flipX * 28, my, 46, "azure", .76, true);
          }
          plate(poseImg, mx, my, width, height, tilt, 1, "source-over", side);
          if (hit) plate(poseImg, mx, my, width, height, tilt, .38, "lighter", side);
          if (attack || p.plunging) {
            const ang = p.plunging ? PI * .5 : side ? PI - bladeAngle : bladeAngle;
            if (form === "spear") spearSprite(p.x + flipX * 54, my + 16, ang, 118, heavy ? "ivory" : "azure");
            else if (form === "chakram") chakramSprite(p.x + flipX * 50, my + 14, time * 8, 30, "iris");
            else sabre(p.x + flipX * 54, my + 16, ang, 98, heavy ? "ivory" : "azure");
          }
          return;
        }
      }

      figure(key, p.x, floor, side, size, time, {
        stride: running ? phaseWalk * .82 : stance,
        bend: dip + stance * .11,
        body: (lean + stagger * .24 + (dodging ? .42 : 0)) * motion,
        wind: flow,
        arm: arm * motion,
        look: aim * .17 + stagger * .16,
        cast: reach,
        slide: (reach * .048 + anticip * .04 + stagger * .032) * motion,
        leap: air ? .96 : 0,
        roll: state === "knockdown" ? -1.27 : 0,
        weapon: heavy && form === "sword" ? "greatsword" : form,
        bladeAngle,
        cloak: reach,
        loom: reach,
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
      const load = e.state === "windup" ? clamp(1 - e.timer / (e.curWindupTotal || e.windupDur || 1)) : 0;
      const charge = load > 0 ? Math.sin(load * 1.74) : 0;
      const leap = e.state === "lunge" ? 1 : 0;
      const recoil = clamp((e.hitFlash || 0) / .14);
      const stunned = e.state === "stun" ? 1 : 0;
      const gait = !still && !e.isDummy && e.state === "chase" ? sin(time * (key === "enemy_wolf" ? 14 : 8.6) + e.y * .02) : 0;
      // Wire real squash & stretch from combat-step.js into actor render!
      const esx = still ? 1 : clamp(e.sx || 1, 0.80, 1.24);
      const esy = still ? 1 : clamp(e.sy || 1, 0.80, 1.24);
      const data = brushRigs[key];
      if (data) {
        const wolf = key === "enemy_wolf";
        const height = wolf ? size * .82 : size * .86;
        const move = e.hp > 0 ? gait : 0;
        figure(key, e.x, floor, left, height, time, {
          stride: power * (move * .64 + leap * .52),
          bend: power * (charge * .065 + stunned * .055 - .026 * Math.abs(gait)),
          // Now cleanly compensated by nativeSign in figure(): windup pulls back, lunge leans forward, hit snaps back!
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
        // Add crisp additive hit flash for ALL non-rigged enemies (sentinel, shadow, inner_demon, dummy, trials)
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
      const recoil = clamp((e.hitFlash || 0) / .14);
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

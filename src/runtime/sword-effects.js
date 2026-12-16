  // Painterly sword-stroke & combat feedback choreographer.
  // Effects consume explicit move/shape/source payloads and respect hitStop & danger priority.
  const bladeShow = (() => {
    const { tau, sin, cos, hypot, atan2, clamp, lift, hue, tint, place, plate, spiritPlate, glow, line, silk, curve, shard, sabre, spearSprite, chakramSprite, spray, glyph, seal } = pigment;
    const timings = {
      swing: .30, hit: .22, burst: .58, volley: .52, aspect: .78, parry: .52, slow: .72,
      dash: .28, blink: .34, land: .56, leap: .38, vault: .46, finish: .76, break: .54,
      shield_break: .44, hurt: .28, walk: .36, switch_slash: .46, clash_spark: .26
    };
    const pool = [], lit = new Map();
    let epoch = -1, clock = 0, recent = new WeakMap(), current = null, praise = null, soundAt = -1;
    let lastCueSig = "";

    const pulse = (id) => {
      const node = document.getElementById("orb-" + (id === "swordBlink" ? "blink" : id));
      if (node) { node.dataset.struck = "1"; lit.set(node, clock + .13); }
    };

    function reset() {
      epoch = arena.stageEpoch;
      pool.length = 0;
      current = praise = null;
      lastCueSig = "";
      for (const node of lit.keys()) delete node.dataset.struck;
      lit.clear();
      recent = new WeakMap();
      const strip = document.getElementById("blade-cue");
      if (strip) strip.hidden = true;
    }

    function supersedePrevious(newCastId, moveId) {
      // Rapidly taper older player blade arcs when the next move commits so old glare never obscures the new strike!
      for (const e of pool) {
        if (!e || e.source !== "player" || e.castId === newCastId) continue;
        if (e.kind === "swing" || e.kind === "aspect" || e.kind === "switch_slash") {
          const age = Math.max(0, clock - e.start);
          e.len = Math.min(e.len, Math.max(age + 0.085, 0.09));
          e.superseded = true;
        }
      }
    }

    function emit(kind, payload = {}) {
      if (epoch !== arena.stageEpoch) reset();
      const p = arena.player || { x: 0, y: 0, comboWindow: 0 };
      const activeCastId = (typeof playerAction !== "undefined" && playerAction.currentCastId) || 0;
      const e = { x: p.x, y: p.y, angle: 0, step: 0, source: "player", castId: activeCastId, ...payload, kind, start: clock, t: 0, len: timings[kind] || .36 };
      e.k = payload.k || (payload.air ? "iris" : payload.heavy ? "ivory" : arena.stageElement === "thunder" ? "iris" : "azure");
      if (kind === "swing" || kind === "aspect" || kind === "switch_slash") {
        // Explicit follow-up flag — never guess from comboWindow!
        e.follow = Boolean(payload.isFollowup || kind === "aspect" || kind === "switch_slash");
        if (kind === "swing") {
          // Keep visual trail tight to real action tempo (rather than lingering 460ms over the next strike!)
          const baseDur = Math.max(0.16, Number(e.duration) || 0.24);
          e.len = e.follow ? Math.min(0.32, baseDur * 1.12) : e.step === 3 ? Math.min(0.36, baseDur * 1.08) : Math.max(0.18, Math.min(0.30, baseDur * 1.05));
        }
        e.window = Math.max(.15, (p.comboWindow || 0) - BLADE_RESPONSE.respite);
        if (e.source === "player") current = e;
      }
      if (["parry", "break", "shield_break", "slow", "finish", "volley", "aspect", "land", "vault", "switch_slash"].includes(kind) || e.follow) {
        if (!praise || clock - praise.start > .28 || ["parry", "slow", "finish", "break"].includes(kind)) praise = e;
      }
      if (pool.length >= 42) {
        const dropIdx = pool.findIndex(x => x.kind === "hit");
        pool.splice(dropIdx >= 0 ? dropIdx : 0, 1);
      }
      pool.push(e);
      return e;
    }

    function step(dt) {
      if (arena.stageEpoch !== epoch) reset();
      if (arena.paused || cutscene.active) return;
      // Hold slash & impact ribbons during hitStop so impact freeze frames feel razor crisp!
      if ((arena.hitStop || 0) > 0.005) return;
      clock += dt;
      for (const [node, until] of lit) if (until <= clock) { delete node.dataset.struck; lit.delete(node); }
      for (let i = pool.length - 1; i >= 0; i--) {
        const e = pool[i];
        e.t = (clock - e.start) / e.len;
        if (e.t >= 1) pool.splice(i, 1);
      }
    }

    function hit(target, a, dmg, crit, heavy, execute, source = "player") {
      const old = recent.get(target);
      if (!execute && !heavy && old && clock - old.start < .065) {
        old.count = Math.min(4, old.count + 1);
        return;
      }
      const dir = Number.isFinite(a) ? a : 0;
      const contact = emit(execute ? "finish" : "hit", {
        x: target.x - cos(dir) * (target.r || 26) * .28,
        y: target.y - 14 - (target.airborneZ || 0),
        angle: dir,
        count: 1,
        crit,
        heavy,
        damage: dmg,
        source,
        k: execute ? "blood" : crit ? "ivory" : heavy ? "iris" : "azure"
      });
      recent.set(target, contact);
      const isGuarded = Boolean(target.wardHp || target.frontShieldHp || target.isDummy);
      // Route contact audio through action-timeline coalescer (Track 2/3 separation: shielded vs flesh, 1 accent per castId!)
      if (typeof playerAction !== "undefined" && typeof playerAction.recordContact === "function") {
        playerAction.recordContact(playerAction.currentCastId, {
          targetId: target.uid || target.id || "",
          contactPoint: { x: contact.x, y: contact.y },
          damage: dmg,
          absorbed: isGuarded,
          shieldBroken: false,
          heavy: Boolean(heavy || execute),
          crit: Boolean(crit)
        });
      } else if (!heavy && !crit && clock - soundAt > .072) {
        soundAt = clock;
        Sound.swordContact(target.x, isGuarded, current ? current.step : 0);
      }
    }

    function drawTargetFootArcs(targets, color) {
      if (!targets || !targets.length) return;
      for (const e of targets) {
        if (!e || e.hp <= 0) continue;
        const r = (e.r || 24) + 10;
        ctx.save();
        ctx.translate(e.x, e.y + 18);
        ctx.scale(1, .55);
        ctx.beginPath();
        ctx.arc(0, 0, r, -Math.PI * .76, Math.PI * .76);
        ctx.strokeStyle = "#06141d"; ctx.lineWidth = 4.5; ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 2.0; ctx.stroke();
        ctx.restore();
      }
    }

    function ground(still, dangerWeight = 0) {
      if (!game || photoMode.active || cutscene.active || arena.cloudFlight?.active) return;
      rainSpirits.floor(dangerWeight);
      const p = arena.player;
      const dim = 1 - Math.min(0.55, dangerWeight * 0.55);

      // Unified right-click charge volley preview (replaces immediately when spirit threshold reached!)
      if (duelControl.charging) {
        if (duelControl.spiritAimed) return;
        const rightInfo = typeof combatIntent !== "undefined" ? combatIntent.describeRightAction() : null;
        const angle = atan2(pointer.y - p.y, pointer.x - p.x);
        const r = duelControl.volleyRange, m = duelControl.spread;
        const readyVolley = duelControl.charge >= 1;
        const empowered = Boolean(rightInfo && rightInfo.cost && rightInfo.cost.empowered);
        const strokeCol = readyVolley ? (empowered ? "#ffdf8d" : "#99e5db") : "#74c9be";

        place(p.x, p.y, angle, dim);
        const g = ctx.createLinearGradient(0, 0, r, 0);
        g.addColorStop(0, readyVolley ? (empowered ? "rgba(255,223,141,0.13)" : "rgba(153,229,219,0.11)") : "rgba(153,229,219,0.06)");
        g.addColorStop(1, "rgba(153,229,219,0.02)");
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -m, m); ctx.closePath();
        ctx.fillStyle = g; ctx.fill();
        // Ink-backed dashed preview boundary
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = "rgba(6,20,29,0.75)"; ctx.lineWidth = 4.4; ctx.stroke();
        ctx.strokeStyle = strokeCol; ctx.lineWidth = readyVolley ? 2.1 : 1.5; ctx.stroke();
        ctx.setLineDash([]);
        // Crisp directional fan ribs + hovering painted spirit swords
        const swordCount = empowered ? 5 : 3;
        for (let j = 0; j < swordCount; j++) {
          const frac = swordCount === 1 ? 0 : (2 * j / (swordCount - 1) - 1);
          const a = frac * m * 0.82;
          const dist = 84 + duelControl.charge * 34;
          sabre(cos(a) * dist, sin(a) * dist, a, 58 + duelControl.charge * 18, empowered ? "ivory" : "azure", readyVolley ? 0.92 : 0.6);
        }
        ctx.restore();

        // Highlight every enemy predicted to be hit by this volley
        if (rightInfo && rightInfo.targetsPreview) {
          drawTargetFootArcs(rightInfo.targetsPreview, strokeCol);
        }
        return;
      }

      // Focused enemy soft/hard-lock foot reticle
      const foe = duelControl.subject;
      if (!foe || foe.hp <= 0 || (arena.sanctumMode && !arena.dojoEngageTimer && !swordRoom.active)) return;
      const r = (foe.r || 23) + 12, n = Math.min(6, foe.swordMarks || 0);
      const isExec = bladeExecutionReady(foe, p);
      const tag = isExec ? "blood" : n === 6 ? "ivory" : "azure";
      place(foe.x, foe.y + 22, 0, dim);
      ctx.scale(1, .52);
      for (let j = 0; j < 3; j++) {
        const a = j * tau / 3 + (still ? 0 : clock * .45);
        ctx.beginPath(); ctx.arc(0, 0, r, a - .56, a + .56);
        ctx.lineWidth = 5; ctx.strokeStyle = "#041522b8"; ctx.stroke();
        ctx.strokeStyle = hue[tag]; ctx.lineWidth = duelControl.locked || isExec ? 2.8 : 1.6; ctx.stroke();
      }
      // Hard-lock diamond clasp so scroll-lock is clearly distinct from hover soft-lock
      if (duelControl.locked) {
        for (let j = 0; j < 4; j++) {
          const a = j * Math.PI * 0.5 + (still ? 0 : -clock * 0.35);
          shard((r + 6) * cos(a), (r + 6) * sin(a), a, 10, tag, 0.92);
        }
      }
      ctx.restore();
    }

    function streak(path, t, w, k, low, still) {
      if (t < 0 || t >= 1) return;
      const a = still ? 0 : clamp((t - .30) / .70) ** 1.6;
      const b = still ? 1 : lift(.18 + 1.85 * t);
      const opacity = still ? .68 : clamp(1.38 - 1.38 * t);
      const parts = low ? 9 : 18;
      if (!low) curve(path, a, b, w * 1.65, "ink", .86 * opacity, parts);
      curve(path, a, b, w, k, opacity, parts);
      if (!low) curve(path, a, b, w * .22, "ivory", .82 * opacity, parts, true);
    }

    function slash(e, t, simple, still) {
      const { x, y, angle: a, step: s, k } = e;
      const r = e.reach || 135, ux = cos(a), uy = sin(a);
      const to = (d, l = 0, z = 0) => [x + ux * d - uy * l, y + .71 * (uy * d + ux * l) - z - 14];
      const arc = (u, start, end, radius = r, z = 0) => to(radius * cos(start + u * (end - start)), radius * sin(start + u * (end - start)), z);
      const trace = (fn, w, col, delay = 0) => streak(fn, (t - delay) / (1 - delay), w, col, simple, still);
      const ex = e.endX ?? x + ux * r * .6, ey = (e.endY ?? y + uy * r * .55) - 6;
      const fade = still ? .72 : clamp(1.35 - 1.35 * t);
      const grow = still ? 1 : lift(t * 2.6);

      // Execution 诛邪 / Sky Cleave 裂穹
      if (e.move === "诛邪" || e.move === "裂穹") {
        const isExec = e.move === "诛邪";
        if (isExec && !simple) plate("splash_ink", ex, ey, 290 * grow, 240 * grow, a, fade * 0.72);
        plate("vfx_slash_heavy", (x + ex) * .5, (y + ey) * .5 - 12, r * 2.1 * grow, 155, a, fade, "source-over");
        if (e.contact !== false) {
          plate("vfx_blade_clash_sparks", ex, ey - 10, 195 * grow, 195 * grow, a * .4, fade * 0.9, "lighter");
        }
        trace(u => to(-24 + u * r * 1.45, 0, 8), 86, isExec ? "blood" : "ivory");
        if (isExec && t < .78) glyph(ex + 30, ey - 48, "斩", 46, "cinnabar", fade);
        return;
      }

      // Aerial 3-step combo
      if (e.air) {
        const dir = s % 2 ? -1 : 1;
        const flipY = dir < 0;
        place(x + ux * r * .36, y - 16, a, fade);
        if (flipY) ctx.scale(1, -1);
        plate("vfx_slash_crescent", 0, 0, r * 1.85 * grow, 138, 0, 0.92, "source-over");
        ctx.restore();
        trace(u => arc(u, -1.65 * dir, 1.55 * dir, r * .92, (u - .5) * 86), 54, "iris");
        return;
      }

      // Backswing 回锋: restrained, tight single sweep
      if (e.move === "回锋") {
        place(x + ux * r * .34, y - 12, a, fade * 0.85);
        ctx.scale(1, -0.78);
        plate("vfx_slash_crescent", 0, 0, r * 1.45 * grow, 92, 0, 0.85, "source-over");
        ctx.restore();
        return;
      }

      // Mortal/Qi 4 Derived Follow-ups: 挑月 / 穿云 / 归潮 / 落星
      // Impact sparks ONLY render on real simulation contact (e.contact === true); whiffs show clean wind & blade line only!
      if (e.follow) {
        if (s === 0 || e.move === "挑月") {
          // Rising upward crescent; golden feather sparks ONLY on real contact
          place(x + ux * r * .46, y - 28 * grow, a - (ux >= 0 ? .45 : -.45), fade);
          plate("vfx_slash_crescent", 0, 0, r * 1.75 * grow, 132, 0, 0.95, "source-over");
          plate("vfx_slash_heavy", 8, -14, r * 1.35 * grow, 86, 0, 0.52, "lighter");
          ctx.restore();
          if (e.contact && !simple && !still) spray(ex, ey - 24, t, -1.57, 102, 10, "ivory");
        } else if (s === 1 || e.move === "穿云") {
          // Dragon-lance horizontal thrust corridor matching exact reach 212; tapers rapidly into fine line after 55ms
          const widthScale = t < 0.24 ? 1.0 : Math.max(0.28, 1.0 - (t - 0.24) * 0.95);
          plate("vfx_thrust_lance", x + ux * r * .52, y + uy * r * .36 - 14, r * 1.24 * grow, 114 * widthScale, a, fade, "source-over");
          spearSprite(x + ux * r * (.28 + .54 * grow), y + uy * r * .71 * (.28 + .54 * grow) - 14, a, 120, "ivory", fade * 0.86);
          if (e.contact && !simple && !still) plate("vfx_blade_clash_sparks", ex, ey - 10, 126 * grow, 126 * grow, a, fade * 0.78, "lighter");
        } else if (s === 2 || e.move === "归潮") {
          // Sword-lotus inward vortex ring (r = 182)
          seal(x, y + 6, r * (0.98 - 0.14 * t), -t * 2.1, "azure", fade * 0.92, 0.71, "vfx_ink_dragon_slash");
          if (!simple) {
            for (let j = 0; j < 2; j++) {
              trace(u => arc(u, j * Math.PI, j * Math.PI + 3.4, r * (1 - u * .74), -12 + 24 * u), 44, j ? "ivory" : "azure");
            }
          }
        } else {
          // 落星: plunging gilded blade + crater shockwave at exact (endX, endY)
          const fall = still ? 1 : lift(t * 2.8);
          sabre(ex, ey - 185 * (1 - fall) - 24, Math.PI * .5, 165, "ivory", clamp(1.3 - t * 1.4));
          if (t > .12 || still) {
            const q = still ? .45 : clamp((t - .12) / .88);
            seal(ex, ey + 14, (e.width || 115) * 1.15 * lift(q * 3.2), q * .35, "ivory", (1 - q) * 0.95, 0.71, "vfx_sky_meteor_plunge");
            if (!simple) plate("splash_ink", ex, ey + 16, 210, 138, a * .1, (1 - q) * 0.45);
          }
        }
        return;
      }

      // Spear thrust normal swing
      if (e.shape === "thrust" || e.weapon === "spear") {
        plate("vfx_thrust_lance", x + ux * r * .48, y + uy * r * .34 - 14, r * 1.18 * grow, 94, a, fade * 0.94, "source-over");
        spearSprite(x + ux * r * (.35 + .45 * grow), y + uy * r * .71 * (.35 + .45 * grow) - 14, a, 110, k, fade * 0.85);
        return;
      }

      // Chakram normal swing
      if (e.weapon === "chakram") {
        chakramSprite(ex, ey - 8, clock * 8 + a, (e.width || 68) * (0.7 + 0.35 * grow), "iris", fade * 0.95, 0.71);
        seal(ex, ey + 6, (e.width || 72) * 1.05, t * 2.6, "iris", fade * 0.55, 0.71, "vfx_ink_dragon_slash");
        return;
      }

      // Ground 4-Step Sword Combo (each step has a distinct silhouette & ink/jade/gold rhythm)
      if (s === 0) {
        // 斜月: single crisp rising diagonal jade-ink crescent
        place(x + ux * r * .42, y + uy * r * .28 - 14, a, fade);
        ctx.scale(1, 0.78);
        plate("vfx_slash_crescent", 0, 0, r * 1.72 * grow, 118, 0, 0.94, "source-over");
        ctx.restore();
        if (!simple) trace(u => arc(u, -1.0, 1.0, r * .94, 24 * u - 14), 34, k);
      } else if (s === 1) {
        // 双龙: twin staggered counter-crossing strokes matching exact 0.82 rad arc!
        place(x + ux * r * .44, y + uy * r * .30 - 14, a, fade);
        ctx.scale(1, -0.74);
        plate("vfx_slash_crescent", 0, 0, r * 1.62 * grow, 108, 0, 0.92, "source-over");
        ctx.restore();
        if (t > .10 || still) {
          const t2 = still ? .45 : clamp((t - .10) / .90);
          const g2 = still ? 1 : lift(t2 * 2.8);
          place(x + ux * r * .48, y + uy * r * .32 - 18, a, clamp(1.3 - 1.3 * t2));
          ctx.scale(1, 0.72);
          plate("vfx_slash_heavy", 6, 0, r * 1.56 * g2, 92, 0, 0.82, "source-over");
          ctx.restore();
        }
      } else if (s === 2) {
        // 剑轮: closed 360° sword-ring + spinning painted lotus wheel
        seal(x, y + 6, r * (0.78 + 0.24 * grow), t * 3.1, "azure", fade * 0.85, 0.71, "vfx_ink_dragon_slash");
        chakramSprite(x, y - 6, a + t * 5.2, r * 0.56 * grow, "ivory", fade * 0.65, 0.71);
        if (!simple) trace(u => arc(u, -2.0, 3.6, r * .96, 16 * sin(Math.PI * u)), 42, k);
      } else {
        // 青莲落星: dramatic golden-jade vertical cleave -> grounded blooming sword-lotus
        const fall = still ? 1 : lift(t * 2.6);
        place(ex - ux * 16 * (1 - fall), ey - 46 * (1 - fall), a * .2 + (ux >= 0 ? .52 : -.52), fade);
        plate("vfx_slash_heavy", 0, 0, r * 1.48 * grow, 142, 0, 0.94, "source-over");
        ctx.restore();
        seal(ex, ey + 14, (e.width || 96) * 1.12 * lift(t * 3.4), t * .55, "ivory", fade * 0.92, 0.71, "vfx_ink_dragon_slash");
        if (e.contact && !simple) plate("splash_ink", ex, ey + 18, 220, 132, a * .08, 0.48 * fade);
      }
    }

    // Six Aspects: anchored to REAL hit centers & radii (zero hardcoded offsets, zero polygon swords!)
    function aspect(e, t, simple, still) {
      const a = e.angle, ux = cos(a), uy = sin(a);
      const heavy = String(e.variant || "").endsWith("xuanzhong");
      const x = e.x, y = e.y;
      const hx = e.hitX ?? (x + ux * 105), hy = e.hitY ?? (y + uy * 66);
      const rad = e.radius || 165;
      const fade = still ? .72 : clamp((1 - t) * 1.65);

      if (String(e.variant || "").startsWith("chakram")) {
        if (heavy) {
          // 乾坤重锯: anchored to real (112, 70), r=160
          seal(hx, hy + 10, rad * lift(t * 3.2), t * 2.4, "blood", fade * 0.85, 0.71, "vfx_sky_meteor_plunge");
          chakramSprite(hx, hy - 6, t * 7.8, rad * 0.76, "blood", fade, 0.71);
          plate("vfx_blade_clash_sparks", hx, hy - 8, rad * 1.35, rad * 1.35, t * 2.2, fade * 0.8, "lighter");
        } else {
          // 日月旋涡: twin counter-spinning wheels at real positions (hx-28, hy) & (hx+28, hy)
          for (const side of [-28, 28]) {
            seal(hx + side, hy + 10, 118 * lift(t * 3), (side < 0 ? 1 : -1) * t * 3.2, side < 0 ? "azure" : "iris", fade * 0.78, 0.71, "vfx_ink_dragon_slash");
            chakramSprite(hx + side, hy - 6, (side < 0 ? 1 : -1) * t * 7.5, 72, "iris", fade * 0.92, 0.71);
          }
        }
        return;
      }

      const spear = String(e.variant || "").startsWith("spear");
      if (heavy) {
        if (spear) {
          // 破军挑山: earth-shattering rising golden dragon-spear launch (r=180)
          const rise = still ? .65 : lift(t * 2.2);
          seal(hx, hy + 12, rad * lift(t * 3.5), t * .4, "blood", fade * 0.92, 0.65, "vfx_sky_meteor_plunge");
          spearSprite(hx, hy + 30 - rise * 145, -Math.PI * .5, 220, "ivory", clamp(1.35 - t * 1.5));
          if (!simple) plate("splash_ink", hx, hy + 14, rad * 1.5, rad * 0.95, 0, fade * 0.55);
        } else {
          // 巨阙开天: colossal falling spirit greatsword into exact r=175 crater
          const drop = still ? 1 : lift(t * 3.0);
          seal(hx, hy + 12, rad * lift(t * 3.4), t * .3, "ivory", fade * 0.94, 0.68, "vfx_sky_meteor_plunge");
          sabre(hx, hy - 220 * (1 - drop) - 34, Math.PI * .5, 255, "ivory", clamp(1.45 - t * 1.5));
          if (!simple) plate("splash_ink", hx, hy + 16, rad * 1.55, rad * 0.98, 0, fade * 0.56);
        }
        if (!still && !simple) spray(hx, hy, t, -1.52, rad * 0.85, 16, spear ? "blood" : "ivory");
      } else {
        if (spear) {
          // 百鸟朝凤: fan of painted dragon-spear thrust lances across real r=165 zone
          for (let i = -3; i <= 3; i++) {
            const u = still ? .55 : clamp((t - Math.abs(i) * .04) * 2.0);
            if (u <= 0 || u >= 1) continue;
            const ang = a + i * .12;
            const d = (110 + 130 * lift(u * 1.5));
            plate("vfx_thrust_lance", x + cos(ang) * d * .68, y + sin(ang) * d * .48 - 12, 195 * lift(u * 2), 62, ang, (1 - u) * 0.86, "source-over");
          }
          spiritPlate("spirit_crane", hx, hy - 48, 246, 168, 0, fade * 0.86, ux < 0, 0.30, simple);
        } else {
          // 游龙七刺: 7 painted jade spirit swords streaking forward with dragon aura
          for (let i = -3; i <= 3; i++) {
            const u = still ? .55 : clamp((t - Math.abs(i) * .038) * 1.85);
            if (u <= 0 || u >= 1) continue;
            const ang = a + i * .075;
            const d = 310 * lift(u * 1.45);
            const sx = x + cos(ang) * d, sy = y + sin(ang) * d;
            silk(x - sin(ang) * 10 * i, y + cos(ang) * 10 * i, sx, sy, 22, i % 2 ? "ivory" : "azure", (1 - u) * 0.72, true);
            sabre(sx, sy, ang, 82, i % 2 ? "ivory" : "azure", 1 - u * u);
          }
          spiritPlate("spirit_dragon", x + ux * 125, y + uy * 78 - 38, 258, 176, 0, fade * 0.86, ux < 0, 0.30, simple);
        }
      }
    }

    function effect(e, t, low, still) {
      const { x, y, k, angle: a } = e;
      const fade = clamp((1 - e.t) * 1.75);

      if (e.kind === "swing") return slash(e, t, low, still);
      if (e.kind === "aspect") return aspect(e, t, low, still);

      if (e.kind === "switch_slash") {
        seal(x, y - 8, 128 * lift(t * 3.2), t * 2.5, "ivory", fade * 0.92, 0.78, "vfx_switch_yin_yang");
        plate("vfx_slash_crescent", x + cos(a) * 52, y + sin(a) * 34 - 14, 240, 128, a, fade * 0.9, "source-over");
        plate("vfx_slash_heavy", x + cos(a) * 58, y + sin(a) * 38 - 16, 220, 114, a + .18, fade * 0.72, "lighter");
        return;
      }

      if (e.kind === "volley") {
        const n = Math.max(3, Math.min(9, e.count || 5));
        for (let i = 0; i < n; i++) {
          const d = a + (2 * i / (n - 1) - 1) * e.arc;
          const r = lift(t * 1.78) * e.reach;
          const endX = x + cos(d) * r, endY = y + sin(d) * r;
          const b = clamp(1.56 * t - .48);
          silk(x + cos(d) * r * b, y + sin(d) * r * b, endX, endY, 32, e.powered ? "ivory" : "azure", fade * 0.78, true);
          sabre(endX, endY, d, 84, e.powered ? "ivory" : "azure", fade);
        }
        return;
      }

      if (e.kind === "burst") {
        const n = Math.max(1, Math.min(6, e.marks || 1));
        const col = n >= 5 ? "blood" : "azure";
        const distance = 112 - 84 * lift(t * 3.8);
        for (let i = 0; i < n; i++) {
          const b = i * tau / n + .24;
          sabre(x + cos(b) * distance, y + sin(b) * distance, b + Math.PI, 86, col, clamp((.56 - t) * 3.2));
        }
        const q = clamp((t - .20) * 2.8);
        if (q > 0) {
          plate("splash_ink", x, y, (110 + n * 16) * q, (95 + n * 14) * q, a, fade * 0.62);
          plate("vfx_blade_clash_sparks", x, y - 6, (125 + n * 18) * q, (125 + n * 18) * q, a, fade * 0.94, "lighter");
          if (!still) spray(x, y, q, a, n * 19, low ? 4 : 12, "ivory");
        }
        return;
      }

      if (["hit", "finish", "break", "shield_break", "hurt"].includes(e.kind)) {
        const big = e.kind === "break" || e.kind === "finish";
        const shield = e.kind === "shield_break";
        const hurt = e.kind === "hurt";
        const r = big ? 132 : shield ? 96 : hurt ? 62 : (e.crit ? 72 : 38) + (e.count || 1) * 5;
        const color = big ? "ivory" : shield ? "azure" : hurt ? "blood" : k;
        if (big || hurt) plate("splash_ink", x, y, r * 2.1, r * 1.9, a, .70 * fade);
        if (big || shield || e.crit) {
          plate("vfx_blade_clash_sparks", x, y, r * 1.85 * lift(t * 3.8 + .25), r * 1.85 * lift(t * 3.8 + .25), a, fade * 0.95, "lighter");
        } else {
          // Clean local white-jade pinpoint flash + directional needle sparks (no muddy bloom pileup!)
          glow(x, y, r * .88, color, fade * 0.85);
          const d = r * 1.25 * (still ? .72 : lift(t * 4.5 + .18));
          silk(x - d * cos(a), y - d * sin(a), x + d * cos(a), y + d * sin(a), 18, color, fade * 0.92, true);
        }
        if (!still) spray(x, y, t, a, r, low ? 3 : big ? 16 : 7, color);
        if (big && t < .76) glyph(x + 36, y - 44, e.kind === "finish" ? "斩" : "破", 48, color, fade);
        if (shield && t < .72) glyph(x + 28, y - 36, "碎", 36, "ivory", fade);
        return;
      }

      if (e.kind === "parry" || e.kind === "clash_spark") {
        const sc = e.kind === "clash_spark" ? 0.72 : 1.0;
        const sz = (145 + lift(t * 2.8) * 140) * sc;
        plate("splash_ink", x, y, sz * 0.92, sz * 0.85, a, fade * 0.56);
        plate("vfx_blade_clash_sparks", x, y, sz, sz, a * .35, fade, "lighter");
        if (!still && !low) spray(x, y, t, a, 125 * sc, 12, "ivory");
        if (e.kind === "parry" && t < .68) glyph(x + 34, y - 46, "反", 42, "ivory", fade);
        return;
      }

      if (e.kind === "slow") {
        // Red perfect dodge: luminous time-dilation ring at old position + cool indigo-jade streak to new position
        const r = 46 + lift(t * 2.2) * 115;
        seal(x, y + 6, r, t * .6, "iris", fade * 0.86, 0.65, "vfx_celestial_time_dial");
        if (Number.isFinite(e.endX) && Number.isFinite(e.endY)) {
          silk(x, y - 22, e.endX, e.endY - 22, 42, "azure", fade * 0.76, true);
        }
        if (!low) {
          for (let j = 0; j < 10; j++) {
            const v = tau * j / 10 + t * .4;
            shard(x + r * cos(v), y + r * sin(v) * .64, v, 15 * fade, j % 2 ? "iris" : "azure", fade);
          }
        }
        return;
      }

      if (e.kind === "dash" || e.kind === "blink") {
        const bx = e.endX ?? arena.player.x, by = e.endY ?? arena.player.y;
        const v = lift(t * 1.55), off = e.kind === "blink" ? 26 : 14;
        for (let n = -1; n <= 1; n++) {
          const r = n * off;
          const c = n === 0 ? "azure" : e.kind === "dash" ? "ivory" : "iris";
          silk(x - sin(a) * r, y + cos(a) * r - 12, x + (bx - x) * v, y + (by - y) * v - 12, 26 + 8 * Math.abs(n), c, fade * .76, true);
        }
        if (e.kind === "blink") sabre(x + (bx - x) * v, y + (by - y) * v - 14, a, 92, "azure", fade);
        return;
      }

      if (e.kind === "walk") {
        // Subtle ink-jade click foot ripple in safe zone
        ctx.save();
        ctx.translate(x, y); ctx.scale(1, 0.56);
        ctx.beginPath(); ctx.arc(0, 0, 8 + t * 18, 0, tau);
        ctx.strokeStyle = "#99e5db"; ctx.globalAlpha = fade * 0.72; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.restore();
        return;
      }

      if (e.kind === "vault") {
        seal(x, y + 14, 72 + lift(t * 2.5) * 68, t * .8, "azure", fade * 0.92, 0.58, "vfx_ink_dragon_slash");
        if (!still) spray(x, y, t, -1.57, 92, 10, "azure");
        return;
      }

      // leap / land
      const land = e.kind === "land";
      seal(x, y + 16, lift(t * 2.6) * (land ? 168 : 76), t * .25, land ? "ivory" : "azure", fade * 0.95, 0.62, land ? "vfx_sky_meteor_plunge" : "vfx_ink_dragon_slash");
      if (land && !low) plate("splash_ink", x, y + 18, 220, 130, 0, fade * 0.45);
      if (!still) spray(x, y, t, -1.56, land ? 132 : 48, 10, land ? "blood" : "azure");
    }

    function front(still, quality, dangerWeight = 0) {
      if (!game || cutscene.active) return;
      const dw = typeof dangerWeight === "number" ? dangerWeight : (dangerWeight ? 1 : 0);
      const simple = Boolean(quality > 0 || dw > 0.5 || still || pool.length > 14);
      pigment.companion(still, simple, dw);
      const dangerDim = 1 - dw * 0.48;
      for (const e of pool) {
        if (e.t > 1 || (quality > 1 && e.kind === "hit" && !e.crit)) continue;
        ctx.save();
        const isCounterFeedback = e.kind === "parry" || e.kind === "slow" || e.kind === "vault" || e.kind === "break" || e.kind === "finish";
        ctx.globalAlpha = (e.contact === false ? .54 : 1) * (isCounterFeedback ? 1 : dangerDim) * (still ? .72 : 1);
        effect(e, still ? .42 : e.t, simple, still);
        ctx.restore();
      }

      if (photoMode.active || arena.cloudFlight?.active || arena.bladeClash) return;
      // Boot-level gold charge bar & 4-step pips removed per V6.6 clarity spec:
      // 2-tier charge readout (0.25s volley notch & 0.58s spirit fill) and combo pips now live inside
      // existing right-click controls (#orb-recall and #blade-cue), keeping the hero's footing 100% clean!
    }

    // Unified Action Cue sync driven 100% by combatIntent (zero logic duplication!)
    function sync() {
      const box = document.getElementById("blade-cue");
      if (!box || !game) return;
      const busy = arena.paused || arena.bladeClash || arena.tribulation || arena.titanDualClash ||
        arena.titanClimbCine || arena.cloudFlight?.active || arena.clearSettle?.active ||
        photoMode.active || cutscene.active || drawerOpen || isWelcomeScreenVisible();

      if (busy) {
        if (!box.hidden) box.hidden = true;
        return;
      }

      const leftInfo = combatIntent.describeLeftAction();
      const rightInfo = combatIntent.describeRightAction();
      const dashKey = combatIntent.primaryBindingOnly("dash");
      const dashCd = arena.player?.dashCd || 0;
      const spiritInfo = combatIntent.describeSpiritCrest();

      // Update the crisp bottom-left action cue strip (`当前招式` matching v4-guide-priority.webp)
      const leftSlot = document.getElementById("cue-left-move");
      const rightSlot = document.getElementById("cue-right-move");
      const rightKeyEl = document.getElementById("cue-right-key");
      const dashSlot = document.getElementById("cue-dash-move");
      const dashKeyEl = document.getElementById("cue-dash-key");
      const leftKeyEl = document.getElementById("cue-left-key");
      const noticeEl = document.getElementById("blade-next");
      const titleEl = document.getElementById("blade-move");

      const showStrip = Boolean(!arena.sanctumMode || arena.dojoEngageTimer > 0 || swordRoom.active ||
        duelControl.charging || spiritInfo.phase === "reply" || duelControl.notice);
      box.hidden = !showStrip;
      if (!showStrip) return;

      const rightDisplay = rightInfo.actionId === "burst" && rightInfo.targetsPreview.length
        ? `${rightInfo.moveName}×${rightInfo.targetsPreview.reduce((s, e) => s + (e.swordMarks || 0), 0)}`
        : rightInfo.moveName;
      const dashDisplay = dashCd > 0.1 ? `调息 ${dashCd.toFixed(1)}s` : "一闪";

      // Primary transient callout line & 2-tier charge readout inside existing #blade-cue & #orb-recall
      const p = arena.player;
      const held = duelControl.heldSeconds || 0;
      const spiritCan = rainSpirits.ready();
      const maxChargeT = spiritCan ? rainSpirits.threshold : duelControl.chargeSec;
      const chargeRatio = held > 0.05 ? clamp(held / Math.max(0.05, maxChargeT)) : 0;
      const showChargeNotch = Boolean(held > 0.05 && spiritCan);
      const notchRatio = duelControl.chargeSec / Math.max(0.1, rainSpirits.threshold);
      const comboAlive = Boolean(p && (p.comboWindow || 0) > 0);
      const comboStepIdx = comboAlive ? (p.comboStep || 0) : -1;

      const recBtn = document.getElementById("orb-recall");
      if (recBtn) {
        const tier = held >= rainSpirits.threshold && spiritCan ? "2" : held >= duelControl.chargeSec ? "1" : held > 0.05 ? "0" : "";
        recBtn.dataset.chargeTier = tier;
        recBtn.dataset.chargeNotch = showChargeNotch ? "1" : "0";
        recBtn.style.setProperty("--charge-fill", chargeRatio.toFixed(3));
        recBtn.style.setProperty("--charge-notch", notchRatio.toFixed(3));
      }

      let headline = "", sub = "", tone = rightInfo.tone || "jade", progress = 1;
      if (duelControl.notice) {
        headline = "提示"; sub = duelControl.notice; tone = "red"; progress = 1;
      } else if (duelControl.charging) {
        headline = rightInfo.moveName;
        sub = (held >= rainSpirits.threshold && spiritCan) ? "松开唤灵" : rightInfo.subLabel;
        tone = rightInfo.tone;
        progress = chargeRatio;
      } else if (rightInfo.actionId === "grab_intercept" || rightInfo.actionId === "execute") {
        headline = rightInfo.moveName;
        sub = `${rightInfo.binding} · ${rightInfo.subLabel}`;
        tone = rightInfo.tone;
        progress = rightInfo.duration > 0 ? clamp(rightInfo.timeLeft / rightInfo.duration) : 1;
      } else if (rightInfo.actionId === "follow") {
        headline = rightInfo.moveName;
        sub = `${rightInfo.binding} 切手`;
        tone = "gold";
        progress = rightInfo.duration > 0 ? clamp(rightInfo.timeLeft / rightInfo.duration) : 1;
      } else if (spiritInfo.phase === "reply") {
        headline = spiritInfo.replyLabel;
        sub = `按 ${spiritInfo.binding} 追招`;
        tone = "gold";
        progress = spiritInfo.windowRatio;
      } else if (praise && clock - praise.start < .65) {
        headline = ({ parry: "识破", slow: "凝时", break: "破势", shield_break: "碎盾", finish: "诛邪", volley: "齐射", land: "坠劈", vault: "跃破", switch_slash: "易剑斩" })[praise.kind] || praise.move || "";
        sub = rightInfo.actionId === "burst" && rightInfo.allowed ? `${rightInfo.binding} ${rightDisplay}` : "";
        tone = ["parry", "break", "switch_slash"].includes(praise.kind) ? "gold" : "jade";
        progress = 1 - (clock - praise.start) / .65;
      }

      const sig = [
        leftInfo.binding, leftInfo.moveName,
        rightInfo.binding, rightDisplay, rightInfo.phase,
        dashKey, dashDisplay,
        headline, sub, tone, progress.toFixed(2),
        showChargeNotch ? 1 : 0, comboStepIdx
      ].join("|");
      if (sig === lastCueSig) return;
      lastCueSig = sig;

      if (leftKeyEl) leftKeyEl.textContent = leftInfo.binding;
      if (leftSlot) leftSlot.textContent = leftInfo.moveName;
      if (rightKeyEl) rightKeyEl.textContent = rightInfo.binding;
      if (rightSlot) {
        rightSlot.textContent = rightDisplay;
        rightSlot.parentElement?.classList.toggle("cue-lit", rightInfo.phase === "window" || rightInfo.phase === "charging");
        rightSlot.parentElement?.classList.toggle("cue-dim", !rightInfo.allowed && rightInfo.phase === "blocked");
      }
      if (dashKeyEl) dashKeyEl.textContent = dashKey;
      if (dashSlot) {
        dashSlot.textContent = dashDisplay;
        dashSlot.parentElement?.classList.toggle("cue-dim", dashCd > 0.1);
      }
      const pipRow = document.getElementById("cue-combo-pips");
      if (pipRow) {
        pipRow.hidden = !comboAlive;
        const armed = duelControl.secondaryMode() === "follow";
        pipRow.classList.toggle("is-armed", armed);
        const spans = pipRow.children;
        for (let j = 0; j < spans.length; j++) {
          spans[j].classList.toggle("on", j <= comboStepIdx);
        }
      }
      if (titleEl) { titleEl.textContent = headline; titleEl.hidden = !headline; }
      if (noticeEl) { noticeEl.textContent = sub; noticeEl.hidden = !sub; }
      box.dataset.tone = tone;
      box.classList.toggle("has-callout", Boolean(headline || sub));
      box.classList.toggle("has-charge-notch", showChargeNotch);
      box.style.setProperty("--link", progress.toFixed(3));
      box.style.setProperty("--notch", (notchRatio * 100).toFixed(1) + "%");
    }

    function projectile(pr) {
      const a = Number.isFinite(pr.ang) ? pr.ang : Math.atan2(pr.vy, pr.vx);
      const k = pr.kind === "twin_x" ? "ivory" : tint(pr.color);
      if (pr.kind === "crescent" || pr.kind === "twin_x") {
        place(pr.x, pr.y, a);
        const r = Math.max(28, pr.r);
        plate(k === "ivory" || k === "blood" ? "vfx_slash_heavy" : "vfx_slash_crescent", -6, 0, r * 2.2, r * 1.15, Math.PI * .5, .92, "source-over");
        silk(-r * 1.1, 0, r * .4, 0, 18, k, .62, true);
        ctx.restore();
      } else if (pr.kind === "chakram") {
        chakramSprite(pr.x, pr.y, clock * 11, Math.max(22, pr.r * 0.9), k, 0.95, 0.72);
      } else {
        sabre(pr.x, pr.y, a, Math.max(58, (pr.r || 18) * 3.1), k, 0.96);
      }
    }

    return {
      emit, step, reset, ground, front, hit, pulse, sync, projectile, supersedePrevious,
      get aim() { return current && clock - current.start < .145 ? current.angle : null; }
    };
  })();

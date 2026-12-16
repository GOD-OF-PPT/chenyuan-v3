  // Local, painterly guofeng Canvas compositor. All spatial arguments are in arena coordinates.
  // Composites bespoke painted V5 VFX plates, weapon sprites, and calligraphic silk brushwork.
  const pigment = (() => {
    const tau = Math.PI * 2, { sin, cos, atan2, hypot } = Math;
    const clamp = x => Math.min(1, Math.max(0, x)), lift = x => 1 - (1 - clamp(x)) ** 3;
    const hue = { azure: "#79fff1", iris: "#dcabff", ivory: "#ffdf8d", blood: "#ff8659", ink: "#061827", cinnabar: "#a4392b" };
    const ready = im => Boolean(im && im.complete && im.naturalWidth > 0);

    function tint(col) {
      if (hue[col]) return col;
      if (!col || typeof col !== "string") return "azure";
      if (/ff[1-9a-b]|red|asura|fire/.test(col)) return "blood";
      if (/gold|ff[d-f]|ffe|sun/.test(col)) return "ivory";
      if (/thunder|purple|violet|#[bdce][679ab]../.test(col)) return "iris";
      return "azure";
    }

    function place(x, y, a = 0, opacity = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.globalAlpha *= clamp(opacity);
    }

    function plate(name, x, y, w, h, a = 0, alpha = 1, blend = "source-over", reverse = false) {
      const im = IMG_CACHE[name];
      if (!ready(im) || alpha <= 0 || !(w > 0) || !(h > 0)) return;
      place(x, y, a, alpha);
      if (reverse) ctx.scale(-1, 1);
      ctx.globalCompositeOperation = blend;
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // Layered true-RGBA spirit composite: opaque anatomical body (source-over) + selective transparent mist glow (lighter).
    // Works identically on dark Qinglan rainfloors and bright sunlit snow/cloud arenas with zero rectangular frame.
    function spiritPlate(name, x, y, w, h, a = 0, alpha = 1, reverse = false, glowAmt = 0.34, low = false) {
      if (alpha <= 0.01 || !(w > 0) || !(h > 0)) return;
      if (!low && glowAmt > 0.01 && ready(IMG_CACHE[name + "_glow"])) {
        plate(name + "_glow", x, y, w * 1.03, h * 1.03, a, alpha * glowAmt, "lighter", reverse);
      }
      plate(name, x, y, w, h, a, alpha, "source-over", reverse);
    }

    function glow(x, y, r, k = "azure", a = 1, skew = 1, rot = 0) {
      plate("bloom_" + tint(k), x, y, 2 * r, 2 * r * skew, rot, a, "lighter");
    }

    function line(x, y, X, Y, w, k = "azure", a = 1) {
      if (!(w > 0 && a > 0)) return;
      ctx.save();
      ctx.globalAlpha *= clamp(a);
      ctx.strokeStyle = hue[k] || k;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y); ctx.stroke();
      ctx.restore();
    }

    function silk(x, y, X, Y, thickness, k = "azure", a = 1, haze = false) {
      const dist = hypot(X - x, Y - y);
      if (dist < 1 || thickness <= 0) return;
      plate("silk_" + tint(k), (x + X) * .5, (y + Y) * .5, dist, thickness, atan2(Y - y, X - x), a, haze ? "lighter" : "source-over");
    }

    function curve(path, start, end, size, k, a = 1, n = 20, light = false) {
      const key = k === "ink" ? "silk_ink" : "silk_" + tint(k);
      const ink = IMG_CACHE[key];
      if (!ready(ink) || !(a > .005 && end - start > .004 && size > 0)) return;
      let [x, y] = path(start);
      const steps = Math.max(6, Math.ceil(n * (end - start)));
      const stride = ink.naturalWidth / steps, h = ink.naturalHeight;
      ctx.save();
      ctx.globalCompositeOperation = light ? "lighter" : "source-over";
      ctx.globalAlpha *= clamp(a);
      for (let i = 0; i < steps; i++) {
        const [u, v] = path(start + (end - start) * (i + 1) / steps);
        const dx = u - x, dy = v - y, d = hypot(dx, dy);
        if (d > .1) {
          const ux = dx / d, uy = dy / d;
          ctx.save();
          ctx.transform(ux, uy, -uy, ux, x, y);
          ctx.drawImage(ink, stride * i, 0, stride, h, -.66, -size / 2, d + 1.32, size);
          ctx.restore();
        }
        x = u; y = v;
      }
      ctx.restore();
    }

    // Tapered calligraphy needle spark (replaces flat diamonds with razor ink-backed flecks)
    function shard(x, y, a, r, k, opacity = 1) {
      if (!(r > .2)) return;
      place(x, y, a, opacity);
      ctx.fillStyle = "#061827";
      ctx.beginPath();
      ctx.moveTo(-r * .82, 0); ctx.lineTo(-r * .05, -r * .19); ctx.lineTo(r * 1.08, 0); ctx.lineTo(-r * .05, r * .17);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = hue[k] || k;
      ctx.beginPath();
      ctx.moveTo(-r * .72, 0); ctx.lineTo(0, -r * .13); ctx.lineTo(r, 0); ctx.lineTo(0, r * .11);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fffbe8";
      ctx.beginPath();
      ctx.moveTo(-r * .45, 0); ctx.lineTo(r * .12, -r * .07); ctx.lineTo(r * .95, 0); ctx.lineTo(r * .12, r * .06);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function spray(x, y, t, a, r, n, k) {
      if (t < 0 || t >= 1) return;
      for (let i = 1; i <= n; i++) {
        const ang = a + sin(i * 5.11) * 1.19 + (i % 5 === 0 ? Math.PI : 0);
        const rad = r * (.24 + .76 * ((19 * i) % 29) / 29) * lift(t);
        const px = x + cos(ang) * rad, py = y + sin(ang) * rad * .76 + 48 * t * t;
        shard(px, py, ang + t * .38, (1 - t) * (3.2 + (i % 7) * 1.45), i % 4 ? k : "ivory", (1 - t * t));
      }
    }

    // Bespoke painted xianxia spirit sword (uses vfx_sword_blade_spirit.webp instead of crude polygon!)
    function sabre(x, y, a, length, k = "azure", alpha = 1) {
      if (length < 2 || alpha <= 0.01) return;
      const im = IMG_CACHE.vfx_sword_blade_spirit;
      if (ready(im)) {
        const w = length * 1.15;
        const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
        place(x, y, a, alpha);
        // Subtle tint halo along blade spine so ivory/blood/iris variants remain distinguishable
        if (k && k !== "azure") {
          const glowCol = tint(k);
          plate("bloom_" + glowCol, w * .12, 0, w * .92, h * 1.3, 0, 0.36, "lighter");
        }
        ctx.drawImage(im, -w * .45, -h * .5, w, h);
        ctx.restore();
        return;
      }
      // Safe fallback
      place(x, y, a, alpha);
      ctx.scale(length / 120, length / 120);
      ctx.fillStyle = hue[k] || hue.azure;
      ctx.beginPath(); ctx.moveTo(-33, -3.5); ctx.lineTo(49, -2.5); ctx.lineTo(71, 0); ctx.lineTo(49, 2.5); ctx.lineTo(-33, 3.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Bespoke painted dragon-spine spear sprite
    function spearSprite(x, y, a, length, k = "ivory", alpha = 1) {
      if (length < 4 || alpha <= 0.01) return;
      const im = IMG_CACHE.vfx_spear_blade_spirit;
      if (ready(im)) {
        const w = length * 1.2;
        const h = w * (im.naturalHeight / Math.max(1, im.naturalWidth));
        place(x, y, a, alpha);
        plate("bloom_" + tint(k), w * .28, 0, w * .52, h * 1.1, 0, 0.32, "lighter");
        ctx.drawImage(im, -w * .52, -h * .5, w, h);
        ctx.restore();
        return;
      }
      sabre(x, y, a, length, k, alpha);
    }

    // Bespoke painted spinning chakram wheel sprite
    function chakramSprite(x, y, a, radius, k = "iris", alpha = 1, squash = 1) {
      if (radius < 4 || alpha <= 0.01) return;
      const im = IMG_CACHE.vfx_chakram_wheel_spirit;
      if (ready(im)) {
        place(x, y, 0, alpha);
        if (squash !== 1) ctx.scale(1, squash);
        ctx.rotate(a);
        const sz = radius * 2.08;
        ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
        return;
      }
      seal(x, y, radius, a, k, alpha, squash);
    }

    function glyph(x, y, c, size, k, alpha = 1) {
      place(x, y, 0, alpha);
      ctx.font = "bold " + Math.round(size) + "px KaiTi, STKaiti, serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.strokeStyle = "#071323d0"; ctx.lineWidth = 3.6; ctx.strokeText(c, 0, 0);
      ctx.fillStyle = hue[k] || k; ctx.fillText(c, 0, 0);
      ctx.restore();
    }

    // Thematic painted ground formation seal (distinct sprites for lotus, dharma, bagua, carp, meteor!)
    function seal(x, y, r, angle, k, opacity, squash = .56, tex = "vfx_relic_dharma_wheel") {
      place(x, y, 0, opacity);
      ctx.scale(1, squash);
      const name = ready(IMG_CACHE[tex]) ? tex : "gilt_astrolabe";
      plate(name, 0, 0, r * 2.06, r * 2.06, angle, .90, "source-over");
      plate(name, 0, 0, r * 2.02, r * 2.02, angle, .32, "lighter");
      glow(0, 0, r * .72, k, .38);
      ctx.restore();
    }

    // 青鸾引风: continuous two-layer launch (Layer 1 fingertip wind-stream + Layer 2 monotonic crane body).
    // Solves the 0.19s 68px->11px backward jump while keeping real sweep collision locked to rainSpirits.travel() at 0.19s!
    function bird(s, still, low) {
      const age = s.age;
      const f = clamp(age / .11) * clamp((1.12 - age) / .28);
      if (f <= 0) return;
      const b = s.angle, ux = cos(b), uy = sin(b), side = ux < 0 ? -1 : 1;

      // Monotonic continuous forward distance across the 0.19s transition (0 -> 6px -> 14.8px -> ... -> 520px, ZERO backward snap!)
      // Real simulation damage in rain-spirits.js stays locked strictly at travel(s, age) starting at 0.19s.
      const p0 = clamp(age / .19);
      const rawDist = age < .19 ? 0 : rainSpirits.travel(s, age);
      const dist = age < .19
        ? 6 * p0 * p0
        : rawDist + 6 * (1 - clamp(rawDist / 36));
      const v = clamp(dist / Math.max(1, s.distance));
      const x = s.x + ux * dist;
      const y = s.y + uy * dist;
      const arcLift = still ? 28 : (age < .19 ? (26 + 8 * p0) : (34 + Math.sin(v * Math.PI) * 32));
      const belly = y - arcLift;

      // Layer 1 (0 - 0.26s): Fingertip wind-jet anchored to live hero fingertip -> bridging forward into emerging crane crest
      if (age < .26) {
        const liveTip = (typeof actorMotion !== "undefined" && actorMotion.lastHeroSample && actorMotion.lastHeroSample.fingertipWorld)
          ? actorMotion.lastHeroSample.fingertipWorld
          : s.originFinger;
        const fx0 = liveTip ? liveTip.x : (s.x + ux * 28);
        const fy0 = liveTip ? liveTip.y : (s.y - 36 + uy * 14);
        const jetAlpha = clamp(age / .05) * clamp((.26 - age) / .11);
        const tipX = x + ux * (22 + 28 * p0);
        const tipY = belly + uy * (12 + 14 * p0);
        silk(fx0, fy0, tipX, tipY, 16 + 10 * p0, "azure", jetAlpha * 0.72, true);
        glow(fx0, fy0, 16 + 10 * p0, "ivory", jetAlpha * 0.56);
        if (!low && !still) {
          shard(fx0 + ux * 16, fy0 + uy * 10, b, 12 * (1 - age * 2.5), "ivory", jetAlpha * 0.82);
        }
      }

      // Layer 2: Continuous unfurling crane body & leading wind-blade sweep
      const unfurl = age < .19 ? lift(p0) : 1;
      const gustAlpha = f * (age < .19 ? (0.35 + 0.59 * unfurl) : clamp(1.28 - v * 0.62));
      const gustW = age < .19 ? (140 + 155 * unfurl) : 295;
      const gustH = age < .19 ? (84 + 90 * unfurl) : 174;
      plate("vfx_crane_wing_gust", x - ux * (14 + 28 * unfurl), belly + 6, gustW, gustH, b, gustAlpha * 0.92, "source-over", false);
      if (!low && !still && age >= .12) {
        const wakeBoost = clamp((age - .12) / .10);
        plate("vfx_crane_wing_gust", x - ux * 28, belly + 6, 255 * (0.65 + 0.35 * wakeBoost), 146 * (0.65 + 0.35 * wakeBoost), b, gustAlpha * 0.32 * wakeBoost, "lighter", false);
        for (let n = 0; n < 5; n++) {
          const sign = n % 2 === 0 ? 1 : -1;
          const lag = 26 + n * 24;
          const fx = x - ux * lag - uy * sign * (20 + n * 7);
          const fy = belly - uy * lag * .58 + ux * sign * (15 + n * 5);
          shard(fx, fy, b + sign * 0.18, 10 + (n % 3) * 3, n % 3 ? "azure" : "ivory", f * wakeBoost * 0.68 * (1 - n / 7));
        }
      }

      // True-RGBA crane silhouette (continuous size & angle across 0.19s boundary, zero pop!)
      const craneW = age < .19 ? (142 + 124 * unfurl) : (266 + (still ? 0 : 72 * Math.sin(v * Math.PI)));
      const craneH = age < .19 ? (98 + 84 * unfurl) : (182 + (still ? 0 : 48 * Math.sin(v * Math.PI)));
      const craneTilt = still ? 0 : (sin(2 * b) * (.08 + .07 * unfurl) - (.04 + .03 * unfurl) * side);
      const craneAlpha = age < .19 ? (0.42 + 0.56 * unfurl) * f : f * 0.98;
      spiritPlate("spirit_crane", x, belly, craneW, craneH, craneTilt, craneAlpha, side < 0, 0.32, low);

      // 0.40 - 0.89s: Distinct 0.21s-delayed rear golden wing echo using exact travel(s, age - 0.21)
      const rearDist = rainSpirits.travel(s, age - .21);
      const q = clamp(rearDist / Math.max(1, s.distance));
      if (age >= .40 && age < .92 && q > 0) {
        const qFade = clamp((age - .40) * 8) * clamp((.92 - age) * 4.8);
        const rx = s.x + ux * rearDist;
        const ry = s.y + uy * rearDist;
        plate("vfx_slash_heavy", rx - ux * 28, ry - 18, 240, 140, b, qFade * 0.80, "source-over", false);
        if (!still) {
          for (const sgn of [-1, 1]) {
            silk(rx - ux * 62 + uy * s.r * .74 * sgn, ry - uy * 62 - ux * s.r * .74 * sgn, rx, ry - 10, 22, "ivory", qFade * 0.70, true);
          }
        }
      }
    }

    // 赤鲤回潮: water splash -> painted swirling koi pool + 4 inward pull rings -> final tide + true heal stream
    // In reduced motion (`still`), follows REAL `s.age` (never freezes at 0.69!)
    function fish(s, still, low) {
      const x = s.tx, y = s.ty, t = s.age, r = s.r;
      const fade = clamp(t / .16) * clamp((s.duration - t) / .38);
      if (fade <= 0) return;
      const phase = clamp(t / 1.17);

      // Painted swirling carp water-vortex pool (0.71 aspect matches real hitbox!)
      seal(x, y + 6, r * (0.94 + 0.06 * lift(t * 4)), still ? 0 : t * 0.62, "blood", 0.78 * fade, 0.71, "vfx_carp_ripple");

      // 4 distinct inward pull ripple pulses synchronized with exact simulation ticks
      if (s.pulseTimes && s.pulseTimes.length) {
        for (const pt of s.pulseTimes) {
          const dtP = t - pt;
          if (dtP < 0 || dtP > 0.34) continue;
          const u = dtP / 0.34;
          const pr = r * (1.02 - u * 0.64);
          ctx.save();
          ctx.translate(x, y + 6);
          ctx.scale(1, 0.71);
          ctx.beginPath(); ctx.arc(0, 0, Math.max(8, pr), 0, tau);
          ctx.strokeStyle = "#79fff1";
          ctx.globalAlpha = (1 - u) * 0.78 * fade;
          ctx.lineWidth = 2.6 * (1 - u * 0.5);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Twin luminous koi circling inside the pool
      if (t < 1.24) {
        const koiAlpha = fade * clamp((1.24 - t) * 4.5);
        for (let i = 0; i < 2; i++) {
          const side = i * Math.PI;
          const a = side + (still ? phase * 2.2 : phase * 6.8);
          const dist = r * (0.86 - 0.52 * phase ** 2);
          const px = x + cos(a) * dist;
          const py = y + sin(a) * dist * 0.66 - (still ? 16 : 26 * sin(phase * Math.PI));
          const aNext = a + 0.14;
          const nx = x + cos(aNext) * dist, ny = y + sin(aNext) * dist * 0.66;
          const ang = atan2(ny - py, nx - px);
          spiritPlate("spirit_carp", px, py, 162, 110, ang, koiAlpha * 0.96, false, 0.30, low);
        }
      }

      // 1.17s Final Tide outward wave burst + heal stream ONLY if real HP was healed!
      if (t >= 1.17) {
        const q = clamp((t - 1.17) / .48);
        const burstR = r * (0.45 + 0.78 * lift(q * 2.2));
        seal(x, y + 6, burstR, q * 0.45, "ivory", (1 - q) * 0.85, 0.71, "vfx_sky_meteor_plunge");
        if (s.finalHealed && arena.player) {
          const p = arena.player;
          const u = lift(q * 1.45);
          const path = f => [x + (p.x - x) * f, y + (p.y - y) * f - (still ? 28 : 76 * sin(f * Math.PI))];
          curve(path, clamp(u - .48), u, 30, "azure", (1 - q * 0.85), low ? 10 : 20, true);
          const tip = path(u);
          glow(tip[0], tip[1], 44, "azure", (1 - q) * 0.85);
        }
      }
    }

    function companion(still, low, dangerWeight = 0) {
      const s = rainSpirits.current;
      if (!s) return;
      const dw = typeof dangerWeight === "number" ? dangerWeight : (dangerWeight ? 1 : 0);
      ctx.save();
      // Smooth overlap attenuation (down to ~44% during imminent boss telegraphs, recovering over 120ms)
      ctx.globalAlpha *= (0.96 - dw * 0.52);
      if (s.k === "crane") bird(s, still, low);
      else fish(s, still, low);

      const q = s.reply;
      if (q && q.t < .65) {
        const v = clamp(q.t / .44);
        const a = clamp((.65 - q.t) * 4.5);
        const koi = s.k === "carp";
        if (koi) {
          // 锦鳞护身: translucent jade-gold koi shield wrapping player while pool stays on floor
          const p = arena.player;
          seal(p.x, p.y - 22, 62 + 12 * lift(v * 2), still ? 0 : v * 1.4, "ivory", a * 0.82, 0.92, "vfx_switch_yin_yang");
          for (const side of [0, Math.PI]) {
            const angle = side + (still ? 0 : v * 4.2);
            spiritPlate("spirit_carp", p.x + 58 * cos(angle), p.y - 34 + 44 * sin(angle), 104, 70, angle + 1.5, a * 0.94, false, 0.28, low);
          }
        } else {
          // 回风: sleek narrower inward reverse-facing crane silhouette along locked return vector
          // Never obstructs player footpoint or peril markers; zero fake endpoint clash sparks!
          const dx = q.tx - q.x, dy = q.ty - q.y;
          const retAng = atan2(dy, dx);
          const x = q.x + v * dx, y = q.y + v * dy - (still ? 28 : 38 + 40 * sin(Math.PI * v));
          plate("vfx_crane_wing_gust", x - cos(retAng) * 26, y + 4, 188, 92, retAng, a * 0.84, "source-over", false);
          spiritPlate("spirit_crane", x, y, 182, 124, sin(2 * retAng) * 0.12, a * 0.96, dx < 0, 0.30, low);
        }
      }
      ctx.restore();
    }

    return {
      tau, sin, cos, atan2, hypot, clamp, lift, hue, tint,
      place, plate, spiritPlate, glow, line, silk, curve, shard, sabre, spearSprite, chakramSprite,
      spray, glyph, seal, companion
    };
  })();

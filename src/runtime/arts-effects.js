  // Spirit & High-Tier Arts painterly renderer.
  // Large forms stay behind actors and respect dangerWeight overlap dimming.
  const artsEffects = (() => {
    const { tau, sin, cos, atan2, hypot, clamp, lift, tint, place, plate, spiritPlate, glow, line, silk, curve, shard, sabre, spearSprite, chakramSprite, spray, glyph, seal } = pigment;
    let still = false, low = false, clock = 0, dangerWeight = 0, w = 0, h = 0, state = {};

    function drawDomainRim(r, aspectY, color, alpha = 0.8) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * aspectY, 0, 0, tau);
      ctx.strokeStyle = "rgba(6,20,29,0.72)";
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.globalAlpha *= alpha;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    function bolt(x, y, t, col) {
      const k = tint(col || "iris"), f = clamp(1 - t);
      if (f <= 0) return;
      silk(x, y - h, x, y + 18, 96 * f, k, f * .58, true);
      lightning(x - 22, y - h, x, y, k, t, 1);
      if (!low) lightning(x + 170, y - h * .6, x, y, k, t, .42);
      plate("vfx_blade_clash_sparks", x, y, 165 * f, 165 * f, t * 2, f * .9, "lighter");
    }

    function lightning(x1, y1, x2, y2, col, t, alpha = 1) {
      const key = tint(col), dx = x2 - x1, dy = y2 - y1, d = hypot(dx, dy);
      if (d < 1) return;
      const f = clamp(1 - t) * alpha, seed = still ? 0 : Math.floor(clock * 23);
      const n = Math.min(20, Math.max(4, Math.floor(d / 24)));
      let x = x1, y = y1;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        const bend = sin(i * 12.173 + seed * 5.719 + x1 * .2) * Math.min(28, d * .18) * sin(Math.PI * u);
        const nx = x1 + u * dx - bend * dy / d, ny = y1 + u * dy + bend * dx / d;
        line(x, y, nx, ny, low ? 3.5 : 7, key, f * .22);
        line(x, y, nx, ny, 3.0, key, f * .86);
        line(x, y, nx, ny, 1.4, "#fffcf5", f);
        if (!low && i % 4 === 0) line(x, y, nx + dy / d * 32, ny - dx / d * 32, 1.1, key, f * .72);
        x = nx; y = ny;
      }
    }

    function thunderOrb(v) {
      const beat = still ? .5 : clamp(1 - v.tickCd / .55);
      const y = v.y - 24 + (still ? 0 : 4 * sin(clock * 4));
      plate("splash_ink", v.x, y, 82, 80, clock * .6, .78);
      seal(v.x, y, 36 + 14 * beat, clock * 1.4, "iris", 0.85, 1, "vfx_celestial_time_dial");
      for (let i = 0; i < 3; i++) {
        const a = clock * 1.3 + tau * i / 3;
        shard(v.x + cos(a) * 32, y + sin(a) * 32, a + 1.2, 12, "iris");
      }
    }

    // 4 Relic Domains: each uses a distinct painted formation & crisp 0.62-aspect hitbox rim
    function domain(d) {
      const x = d.x, y = d.y, r = d.r;
      const u = still ? 1 : lift((d.maxLife - d.life) / .45);
      const f = clamp(d.life * 2) * u;
      const key = d.relicId || "frost_sword";
      const k = ({ frost_sword: "azure", soul_lamp: "blood", cloud_mirror: "iris", jade_seal: "ivory" })[key] || "azure";
      const rimCol = ({ frost_sword: "#79fff1", soul_lamp: "#ff8659", cloud_mirror: "#dcabff", jade_seal: "#ffdf8d" })[key] || "#79fff1";
      const beat = still ? .45 : clamp(1 - d.tickCd / .52);
      const a = clock * .22;
      if (!u || r <= 0) return;
      place(x, y, 0, f);

      if (key === "cloud_mirror") {
        // Moonlit mirror-water formation (replaces old clipped still_home!)
        seal(0, 0, r * u, a * .45, "iris", 0.86, 0.62, "vfx_celestial_time_dial");
        drawDomainRim(r * u, 0.62, rimCol, 0.85);
        for (let j = 0; j < 2; j++) {
          const phase = a * 2.4 + Math.PI * j;
          curve(q => [cos(phase + q * 2.6) * r * .94 * u, sin(phase + q * 2.6) * r * .58 * u], 0, 1, 46, j ? "azure" : "iris", .84, low ? 10 : 18, true);
        }
        // Subtle floating mirror fragments on rim
        for (let i = 0; i < (low ? 4 : 6); i++) {
          const v = a * 0.8 + tau * i / (low ? 4 : 6);
          plate("relic_cloud_mirror", cos(v) * r * .86, sin(v) * r * .52 - 18, 34, 34, v * .2, 0.72);
        }
      } else if (key === "jade_seal") {
        plate("splash_ink", 0, 0, r * 2.1 * u, r * 1.32 * u, 0, .42);
        seal(0, 0, r * u, a * .22, "ivory", 0.86, 0.62, "vfx_relic_dharma_wheel");
        drawDomainRim(r * u, 0.62, rimCol, 0.82);
        for (let i = 0; i < 4; i++) {
          const ang = tau * i / 4 + .785, xx = cos(ang) * r * .82, yy = sin(ang) * r * .48;
          const elevation = still ? 0 : 135 * (1 - u);
          silk(xx, yy, xx, yy - 125, 28, "ivory", .52 + beat * .28, true);
          plate("world_prop_ward_pylon", xx, yy - 36 - elevation, 72, 92, 0, .96);
          glyph(xx, yy - 82 - elevation, "镇", 17, "ivory");
        }
      } else if (key === "soul_lamp") {
        seal(0, 0, r * u, -a * .35, "blood", 0.84, 0.62, "vfx_carp_ripple");
        drawDomainRim(r * u, 0.62, rimCol, 0.84);
        const cnt = low ? 4 : 8;
        for (let i = 0; i < cnt; i++) {
          const v = a + tau * i / cnt, xx = cos(v) * r * .82, yy = sin(v) * r * .50;
          plate("relic_soul_lamp", xx, yy - 24, 48, 56, 0, .92);
          glow(xx, yy - 34, 32 + beat * 12, "blood", .78);
        }
      } else {
        // 青霜剑域: painted sword-dharma wheel + standing painted frost swords around exact 0.62 rim
        seal(0, 0, r * u, -a * .42, "azure", 0.88, 0.62, "vfx_relic_dharma_wheel");
        drawDomainRim(r * u, 0.62, rimCol, 0.84);
        const cnt = low ? 6 : 8;
        for (let i = 0; i < cnt; i++) {
          const v = i * tau / cnt, xx = r * .90 * cos(v), yy = r * .90 * sin(v) * .60;
          const fall = still ? 1 : lift((d.maxLife - d.life) - i * .03);
          const bladeY = yy - 42 - (1 - fall) * 140;
          sabre(xx, bladeY, Math.PI / 2 + cos(v) * .12, 86, "azure", 0.94);
          glow(xx, yy, 28 + beat * 12, "azure", .55, .45);
        }
      }

      // Beat pulse on enemies currently inside the real 0.62 domain ellipse
      if (beat > 0.72) {
        const pulseA = (beat - 0.72) / 0.28;
        for (const e of arena.enemies) {
          if (e.hp > 0 && hypot(e.x - x, (e.y - y) / .62) <= r + (e.r || 18)) {
            glow(e.x - x, e.y - y, 52, k, pulseA * .52, .56);
          }
        }
      }
      ctx.restore();
    }

    // Qimen 8-Gates: authentic painted vfx_qimen_bagua_dial + distinct 4-gate aura motifs
    function qimen(q) {
      const t = still ? 1 : lift((q.maxLife - q.life) / .42);
      const gid = q.gate.id;
      const c = ({ sheng: "azure", jing_fire: "blood", jing_thunder: "iris", si: "ivory" })[gid] || tint(q.gate.color);
      const r = q.r * t;
      const fade = clamp(q.life * 2) * t;
      if (r < 2) return;
      place(q.x, q.y, 0, fade);
      seal(0, 0, r, still ? 0 : clock * .14, c, 0.90, 0.62, "vfx_qimen_bagua_dial");
      drawDomainRim(r, 0.62, pigment.hue[c] || "#ffdf8d", 0.76);
      // Gate-specific visual motif
      if (gid === "sheng") {
        seal(0, 0, r * .62, -clock * .3, "azure", 0.56, 0.62, "vfx_ink_dragon_slash");
      } else if (gid === "jing_fire") {
        seal(0, 0, r * .72, clock * .45, "blood", 0.62, 0.62, "vfx_carp_ripple");
      } else if (gid === "jing_thunder" && !low) {
        for (let i = 0; i < 4; i++) {
          const ang = clock * 1.4 + tau * i / 4;
          lightning(cos(ang) * r * .82, sin(ang) * r * .50, cos(ang + .5) * r * .35, sin(ang + .5) * r * .22, "iris", 0.35, 0.72);
        }
      } else if (gid === "si") {
        for (let i = 0; i < 4; i++) {
          const ang = tau * i / 4 + .785;
          sabre(cos(ang) * r * .72, sin(ang) * r * .44 - 24, Math.PI * .5 + cos(ang) * .25, 76, "blood", 0.86);
        }
      }
      const name = (q.gate.name || q.gate.label || "阵").slice(0, 1);
      glyph(0, -18, name, 44, c, .88);
      ctx.restore();
    }

    function giant(gs) {
      const x = gs.x, y = gs.y - gs.z;
      const u = clamp(gs.slamAlpha || 0);
      const flash = gs.state === "slam" ? 1 : .45;
      seal(x, y - 92, 62, still ? 0 : clock * .44, "ivory", .68, 1, "vfx_relic_dharma_wheel");
      glow(x, y - 42, 95, "ivory", flash * 0.7, .62, Math.PI / 2);
      sabre(x, y - 52, Math.PI / 2, 198, "ivory", 1);
      if (u > 0.02) {
        seal(x, gs.y + 12, 128, 0, "ivory", u * .92, 0.62, "vfx_sky_meteor_plunge");
        if (!still) spray(x, gs.y, 1 - u, -1.57, 120, low ? 5 : 16, "ivory");
      }
    }

    function flight(sw, col, isRing, alpha, scale) {
      const k = tint(col);
      const path = sw.trail, start = path?.[0], end = path?.[path.length - 1];
      if (!start || !end) return;
      const a = atan2(sw.y - start.y, sw.x - start.x);
      if (sw.state !== "orbit") {
        silk(start.x, start.y, end.x, end.y, 26 * scale, k, alpha * .78, true);
        sabre(sw.x, sw.y, a, 62 * scale, k, alpha * 0.94);
      } else if (isRing) {
        sabre(sw.x, sw.y, a, 54 * scale, "ivory", .94 * alpha);
      }
    }

    function manuscript(sd) {
      const step = still ? 1 : lift((sd.maxLife - sd.life) / .45) * clamp(sd.life / .34);
      const count = sd.mantras.length;
      const x = w * .5, y = h * .44;
      plate("still_valley", w / 2, h / 2, w * step, h, 0, (dangerWeight > 0.35 ? .24 : .48) * step);
      place(x, y, 0, step);
      for (let j = -1; j <= 1; j += 2) {
        const dx = w * .478 * j * step;
        line(dx, -h * .49, dx, h * .56, 8, "#2e1d11", .82);
        line(dx - 3, -h * .49, dx - 3, h * .56, 2, "ivory");
      }
      const text = "临兵斗者皆阵列在前";
      for (let n = 0; n < 9; n++) {
        const cx = (n - 4) * w * .071, cy = -h * .183 + Math.cos(n * .79) * h * .036;
        const active = count > n;
        if (active) plate("splash_ink", cx, cy, 86, 80, n, .78);
        glyph(cx, cy, text[n], active ? 40 : 28, active ? "ivory" : "#f5f3da", active ? 1 : .48);
        if (count === n + 1) plate("vfx_blade_clash_sparks", cx, cy, 78, 78, 0, .62, "lighter");
      }
      ctx.restore();
    }

    function ark(s) {
      const f = clamp(s.t / .32) * clamp((s.dur - s.t) / .3);
      const x = still ? w * .45 : s.shipX, y = still ? h * .2 : s.shipY;
      const endX = s.targetX, endY = s.targetY;
      const sz = Math.min(420, w * .34), firing = s.cannonFired || s.t > 1.7;
      for (const e of s.chains || []) {
        if (e.hp <= 0) continue;
        const dx = e.x - x, dy = e.y - y;
        const count = Math.min(32, Math.round(hypot(dx, dy) / 14));
        for (let i = 0; i < count; i++) {
          const u = i / count;
          place(x + dx * u, y + dy * u + sin(u * Math.PI) * 34, atan2(dy + cos(u * Math.PI) * 86, dx), .74 * f);
          ctx.strokeStyle = "#ffde96"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 7.5, i % 2 ? 3 : 1.5, 0, 0, tau); ctx.stroke();
          ctx.restore();
        }
      }
      const color = firing ? "ivory" : "azure";
      if (firing) {
        const angle = atan2(endY - y, endX - x);
        plate("vfx_thrust_lance", (x + endX) * .5, (y + endY) * .5, hypot(endX - x, endY - y) * 1.1, 180, angle, f * .94, "lighter");
        seal(endX, endY, 195, clock * .28, color, f, 0.64, "vfx_sky_meteor_plunge");
      } else if (s.t > .47) {
        const t = (s.t * 3) % 1;
        for (let i = -3; i <= 3; i++) {
          const u = still ? .66 : (t + (i + 3) / 7) % 1;
          sabre(x + (endX - x) * u + i * 24, y + (endY - y) * u, atan2(endY - y, endX - x), 84, "azure", f);
        }
      }
      plate("warship_lingxiao_ark", x, y, sz, sz * .61, 0, f);
      glow(x, y + 30, firing ? 120 : 48, color, .82 * f);
    }

    function ultimate() {
      const left = arena.ultCineTimer || 0;
      if (left <= 0 || arena.titanClimbCine) { state.ult = null; return; }
      if (!state.ult || left > state.ult.left + .01) {
        const banner = document.getElementById("style-ult-cutin");
        const dual = banner?.classList.contains("dual-bond");
        state.ult = { duration: dual ? 1.65 : 1.55, type: dual ? banner.dataset.partner : detectPrimaryBuildArchetype(game), left };
      }
      state.ult.left = left;
      const v = still ? .55 : clamp(1 - left / state.ult.duration);
      const col = state.ult.type === "thunder" ? "iris" : state.ult.type === "companion" ? "azure" : "ivory";
      const fx = arena.player.x, fy = arena.player.y;
      const fade = clamp(4 * v) * clamp(5 * (1 - v));
      const radius = Math.min(w * .36, h * .54);
      plate("splash_ink", fx, fy, radius * 2.3, radius * 1.25, .31, fade * .55);

      if (state.ult.type === "shen") {
        seal(fx, fy, radius * lift(v * 3), v * .62, "azure", fade * 0.94, .64, "vfx_ink_dragon_slash");
        spiritPlate("spirit_carp", fx, fy - 86, radius * 1.06, radius * .72, v * .55, fade * 0.94, false, 0.32, low);
        return;
      }
      if (state.ult.type === "pei" || state.ult.type === "yan") {
        const mirror = state.ult.type === "yan";
        const n = mirror ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const theta = tau * i / n + .55 + (mirror ? v * .62 : 0);
          const u = lift((v - .025 * i) * 2.7), reach = radius * (1.16 - u);
          const x = fx + cos(theta) * reach, y = fy + sin(theta) * reach * .67;
          const k = mirror ? "iris" : i % 2 ? "blood" : "ivory";
          if (mirror) plate("actor_yan", x, y - 60, 102, 150, 0, fade * .66, "source-over", x > fx);
          else plate("vfx_thrust_lance", (fx + x) * .5, (fy + y) * .5, reach * 1.2, 86, theta + Math.PI, fade * .86, "source-over");
          if (mirror) sabre(x, y, theta + Math.PI, 122, k, fade);
          else spearSprite(x, y, theta + Math.PI, 210, k, fade);
        }
        plate("vfx_blade_clash_sparks", fx, fy, radius * 1.1, radius * 1.1, v * 1.2, fade * 0.85, "lighter");
        return;
      }
      if (state.ult.type === "thunder" || state.ult.type === "lu") {
        for (let i = 0; i < 7; i++) {
          const t = (v * 3.42 + i * .22) % 1;
          const target = arena.enemies[i % Math.max(1, arena.enemies.length)];
          const px = target ? target.x : fx + sin(i * 3.52) * radius;
          const py = target ? target.y : fy + cos(i * 8.95) * radius * .5;
          const temple = state.ult.type === "lu";
          bolt(px, py, t, temple ? "ivory" : "iris");
          if (temple) sabre(px, py - 270 * (1 - lift(t)), Math.PI * .5, 118, "ivory", fade);
        }
      } else {
        seal(fx, fy, radius * 0.95 * lift(v * 2.4), v * .45, col, fade * 0.85, 0.62, "vfx_relic_dharma_wheel");
        const n = low ? 10 : 18;
        for (let i = 0; i < n; i++) {
          const u = still ? .1 : lift((v - .28 - i * .01) * 2.26);
          const th = (i / n) * tau + v * .52;
          const x = fx + (radius * .74 * (1 - u)) * cos(th), y = fy + radius * .44 * sin(th) * (1 - u) - 80 * (1 - u);
          sabre(x, y, th + Math.PI, 118 * (1 - u) + 28, col, fade);
        }
      }
      if (v > .26 && state.ult.type !== "lu") {
        const ratio = clamp((v - .26) * 1.51);
        const xx = still ? fx : -w * .22 + w * 1.49 * ratio, yy = fy - 118 * sin(Math.PI * ratio);
        spiritPlate(state.ult.type === "companion" ? "spirit_crane" : "spirit_dragon", xx, yy, 540, 370, -.11, fade * .92, false, 0.34, low);
      }
    }

    function mount(p, m, z) {
      const flying = m.mountId === "qingluan";
      const key = flying ? "spirit_crane" : m.mountId === "baize" ? "mount_white" : "mount_ink_qilin";
      const dir = p.facing || 1;
      const y = p.y - z - 12 + (still ? 0 : sin(clock * 7) * 3.2);
      plate("vfx_crane_wing_gust", p.x - dir * 82, y - 10, 195, 96, dir < 0 ? Math.PI : 0, .56, "lighter");
      if (flying) spiritPlate(key, p.x, y, 224, 154, 0, 1, dir < 0, 0.28, low);
      else plate(key, p.x, y, 200, 130, 0, 1, "source-over", dir < 0);
    }

    // Zero per-frame ctx.filter("hue-rotate"): uses dedicated painted clone sprites + clean spirit bloom!
    function clones(p, sq, z) {
      const f = clamp(sq.life / .42) * clamp((sq.maxLife - sq.life) * 4);
      sq.clones.forEach((cl, i) => {
        const color = i ? "iris" : "azure";
        const x = p.x + (cl.x - p.x) * f, y = p.y + (cl.y - p.y) * f - z;
        glow(x, y, 64, color, .34);
        silk(x, y, p.x, p.y - z, 18, color, .42, true);
        const cloneKey = i ? "clone_shangqing_violet" : "clone_yuqing_cyan";
        if (IMG_CACHE[cloneKey]?.complete && IMG_CACHE[cloneKey].naturalWidth > 0) {
          plate(cloneKey, x, y - 34, 114, 146, (cl.lungeT > 0 ? .18 * (cl.facing || 1) : 0), f * 0.86, "source-over", cl.facing < 0);
        } else {
          place(x, y, 0, f * .74);
          actorMotion.companion("actor_player_battle", 0, 29, cl.facing < 0, 137, clock, cl.lungeT > 0 ? .4 : 0);
          ctx.restore();
        }
      });
    }

    function astral(p, af, z) {
      const v = still ? 1 : lift((af.maxLife - af.life) / .51), f = clamp(af.life * 1.72);
      const dir = p.facing || 1, x = p.x - dir * 46, y = p.y - z, size = Math.min(510, h * .60) * v;
      const dark = af.mode === "demonic", color = dark ? "blood" : "ivory";
      seal(x, y - size * .54, size * .46, still ? 0 : clock * .22, color, f * 0.82, 1, "vfx_relic_dharma_wheel");
      const key = dark ? "avatar_asura_demon" : "avatar_taiqing_immortal";
      plate(key, x, y - size * .43, size * .78, size, 0, f * .88, "source-over", dir < 0);
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * .46;
        sabre(x + cos(a) * size * .50, y - size * .38 + sin(a) * size * .44, a, size * .34, color, f * .84);
      }
      if (af.title) glyph(x - dir * size * .32, y - size * .52, dark ? "煞" : "道", 48, color, f);
    }

    function field(width, height, now, reduced, degrade, dWeight = 0) {
      w = width; h = height;
      dangerWeight = typeof dWeight === "number" ? dWeight : (dWeight ? 1 : 0);
      still = reduced;
      low = degrade > 0 || still || dangerWeight > 0.45 || arena.enemies.length > 9;
      if (state.stage !== arena.stageEpoch) state = { stage: arena.stageEpoch };
      clock = still ? 0 : now;
      if (!game) return;
      ctx.save();
      ctx.globalAlpha = 0.96 - dangerWeight * 0.50;
      if (arena.shanheDomain?.active) manuscript(arena.shanheDomain);
      if (arena.domain) domain(arena.domain);
      if (arena.qimenArray?.active) qimen(arena.qimenArray);
      if (SWORD_STANCES[arena.stanceIdx].id === "ring") {
        const p = arena.player;
        for (let j = 0; j < 3; j++) {
          const a = tau * j / 3 + clock * 2.36;
          curve(u => [p.x + cos(a + 1.55 * u) * 82, p.y + sin(a + 1.55 * u) * 51], 0, 1, 20, "azure", .76, 11, true);
        }
      }
      ultimate();
      if (arena.warshipStrike?.active) ark(arena.warshipStrike);
      ctx.restore();
    }

    return { field, flight, giant, bolt, lightning, thunderOrb, mount, astral, clones };
  })();

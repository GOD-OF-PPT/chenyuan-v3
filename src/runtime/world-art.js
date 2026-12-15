// World painting, 2-pass combat telegraphs and collision-free annotations.
// Consumes combatIntent as the single source of truth; no gameplay RNG in rendering.
const worldArt = (() => {
  const tau = 2 * Math.PI;
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const frac = (x) => x - Math.floor(x);
  const sample = (n) => frac(Math.sin(n * 12.9898 + 19.87) * 43758.5453);
  const serif = '"STKaiti","KaiTi","Songti SC","SimSun",serif';
  const sans = '"Microsoft YaHei","PingFang SC",sans-serif';
  let lastTime = 0, fog = null, cache = null;

  function artTime(now, rm) {
    if (rm) return 0;
    if (!photoMode.active && !arena.paused) lastTime = now;
    return lastTime;
  }

  function offscreen(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function petal(g, x, y, size, angle, color, scaleY = 1) {
    g.save();
    g.translate(x, y);
    g.scale(size, size * scaleY);
    g.rotate(angle);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-0.92, 0);
    g.bezierCurveTo(-0.43, -0.38, 0.24, -0.54, 1, 0);
    g.quadraticCurveTo(0.02, 0.66, -0.92, 0);
    g.fill();
    g.fillStyle = "rgba(255,222,159,.34)";
    g.beginPath();
    g.moveTo(-0.85, 0);
    g.quadraticCurveTo(0.23, -0.3, 0.89, -0.04);
    g.lineTo(0.22, -0.12);
    g.fill();
    g.restore();
  }

  function paintFoliage(mode, width, height, index) {
    const img = offscreen(width + 22, height + 12);
    const b = img.getContext("2d");
    if (index) {
      b.translate(img.width, 0);
      b.scale(-1, 1);
    }
    b.translate(20, 0);
    const red = mode === "vol1";
    const gold = mode === "vol2";
    const dark = red ? "#101919" : "#071f24";
    const leaf = red
      ? ["#681e17", "#994029", "#782619", "#c56126", "#42211c"]
      : gold
        ? ["#87632d", "#986e2c", "#663b1d", "#704623", "#be8737"]
        : ["#14423c", "#0d3937", "#0a2625", "#236158", "#193936"];
    const seed = index * 131 + 4;
    b.lineCap = "round";
    const shoots = [
      [-0.1, 0.98, 0.37, 0.55],
      [0.11, 0.91, 0.78, 0.7],
      [-0.15, 0.67, 0.23, 0.3],
      [-0.04, 0.82, 0.51, 0.44]
    ];
    for (let j = 0; j < shoots.length; j++) {
      const [x0, y0, x1, y1] = shoots[j];
      const dx = x1 - x0, dy = y1 - y0;
      const jitter = (sample(j + seed) - 0.5) * 0.22;
      for (let k = 0; k < 5; k++) {
        const t = k / 5, t2 = t + 0.2;
        b.strokeStyle = dark;
        b.lineWidth = width * (0.046 - 0.038 * t);
        b.beginPath();
        b.moveTo((x0 + dx * t) * width, (y0 + dy * t + jitter * t) * height);
        b.lineTo((x0 + dx * t2) * width, (y0 + dy * t2 + jitter * t2) * height);
        b.stroke();
        const a0 = -1.61 + sample(seed + j * 13 + k) * 2.4;
        const xt = (x0 + dx * t2) * width, yt = (y0 + (dy + jitter) * t2) * height;
        for (let m = 0; m < 10; m++) {
          const q = seed + j * 40 + k * 11 + m;
          const ang = a0 + sample(q + 3) * 3 - 1.5;
          const s = width * (0.041 + 0.088 * sample(q + 11));
          const xc = xt + Math.cos(ang) * s * 1.47, yc = yt + Math.sin(ang) * s * 1.5;
          b.lineWidth = 0.8;
          b.beginPath(); b.moveTo(xt, yt); b.lineTo(xc, yc); b.stroke();
          petal(b, xc, yc, s, ang, leaf[Math.floor(sample(q + 17) * leaf.length)]);
        }
      }
    }
    return img;
  }

  function mistBrush() {
    if (fog) return fog;
    fog = offscreen(384, 96);
    const layer = fog.getContext("2d");
    const puff = getGlowStamp("rgba(210,240,244,.27)");
    for (let k = 0; k < 90; k++) {
      const x = 52 + sample(k) * 273;
      const y = 47 + Math.sin(x * 0.024) * 11 + sample(k + 201) * 12;
      const r = 14 + sample(k + 828) * 35;
      layer.drawImage(puff, x - r, y - r * 0.5, r * 2, r);
    }
    return fog;
  }

  function layers(mode, w, h) {
    if (cache && mode === cache.mode && w === cache.w && h === cache.h) return cache;
    const leafy = mode === "vol2";
    const width = w * 0.103, height = h * 0.35;
    cache = {
      mode, w, h,
      fog: mistBrush(),
      fg: leafy ? [paintFoliage(mode, width, height, 0), paintFoliage(mode, width, height, 1)] : []
    };
    return cache;
  }

  const lights = {
    vol1: [[.107, .529], [.252, .301], [.546, .05], [.886, .373], [.929, .581], [.613, .984]],
    sanctum: [[.066, .256], [.86, .19], [.94, .68]],
    vol2: [[.184, .216], [.85, .615], [.662, .784]],
    vol3: [[.195, .443], [.824, .682], [.714, .304]],
    vol4: [[.269, .279], [.733, .172]],
    vol5: [[.16, .69], [.848, .61], [.52, .135]]
  };

  function depthPass(mode, w, h, t, px, py, quality) {
    const c = layers(mode, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const pale = mode === "vol3" || mode === "sanctum";
    const lamp = getGlowStamp(pale ? "rgba(85,243,224,.36)" : "rgba(255,118,30,.50)");
    const iw = 1.08 * Math.max(w, (h * 16) / 9), ih = (iw * 9) / 16;
    (lights[mode] || []).forEach(([x, y], i) => {
      const u = (x - 0.5) * iw + w / 2, v = (y - 0.5) * ih + h / 2;
      const r = ih * (0.048 + 0.008 * Math.sin(t * 2.4 + i * 1.3));
      ctx.globalAlpha = 0.42 + 0.16 * Math.sin(t * 3 + i) + 0.08 * Math.sin(t * 7 + i * 2.5);
      ctx.drawImage(lamp, u - r, v - r, 2 * r, 2 * r);
    });
    if (mode === "vol5" && game && ["spirit", "ascended"].includes(game.realm) && !arena.celestialSpire) {
      const r = h * 0.47;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(getGlowStamp("rgba(255,150,64,.24)"), w / 2 - r, h * 0.09 - r, r * 2, r * 2);
      // Do not add px/py again: ctx already holds the camera world transform
      drawSprite("vfx_celestial_time_dial", w / 2, h * 0.076, h * 0.38, false, false, 0.52, 1, 1, t * 0.115);
      ctx.globalCompositeOperation = "source-over";
      drawSprite("world_gate", w / 2, h * 0.073, h * 0.204, false, false, 0.78);
    }
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 3; i++) {
      const size = w * (0.42 + 0.1 * i);
      const x = w * (i === 0 ? 0.045 : i === 1 ? 0.89 : 0.37) + Math.sin(t * 0.13 + i) * w * 0.085;
      const y = h * (i === 0 ? 0.3 : i === 1 ? 0.41 : 0.95);
      ctx.globalAlpha = mode === "vol1" || mode === "vol3" || mode === "sanctum" ? 0.15 : 0.10;
      ctx.drawImage(c.fog, x - size / 2, y - size * 0.115, size, size * 0.23);
    }
    ctx.globalAlpha = 1;
    const sx = w * (0.3 + Math.sin(t * 0.17) * 0.24);
    ctx.drawImage(getGlowStamp("rgba(2,11,22,.13)"), sx - w * 0.29, h * 0.18, w * 0.58, h * 0.61);
    if (mode === "vol1" && quality === 0) {
      ctx.strokeStyle = "#b6ecff";
      ctx.lineWidth = 1.0;
      for (let i = 0; i < 28; i++) {
        const x = sample(i * 7 + 1) - 0.5;
        const y = (sample(i * 2 + 1) - 0.5) * (1 - Math.abs(x) * 1.6);
        const phase = frac(t * 0.86 + i * 0.618);
        ctx.globalAlpha = 0.34 * (1 - phase) ** 2;
        ctx.beginPath();
        ctx.ellipse(w * (0.5 + x * 0.68), h * (0.54 + y * 0.53), 3 + phase * 22, 1.2 + phase * 7.5, 0, 0, tau);
        ctx.stroke();
      }
    }
    ctx.restore();
    return c;
  }

  // Rendered in SCREEN SPACE after ctx.restore() so pan/zoom/shake never clip foreground edges
  function nearPass(c, t, rm, quality, px, py, dangerWeight = 0) {
    if (!c) return;
    const { w, h, mode, fg } = c;
    const dim = 1 - Math.min(0.6, dangerWeight * 0.6);
    ctx.save();
    if (fg.length) {
      const sway = rm ? 0 : Math.sin(t * 0.91) * 3.0;
      ctx.globalAlpha = 0.78 * dim;
      const ox = clamp(px * -0.18, -14, 14);
      const oy = clamp(py * -0.15, -10, 10);
      ctx.drawImage(fg[0], -20 + ox, h - fg[0].height + 10 + oy + sway);
      ctx.drawImage(fg[1], w - fg[1].width + 20 + ox, h - fg[1].height + 10 + oy - sway);
    }
    if (!rm) {
      const count = Math.round((quality === 0 ? 24 : 10) * (dangerWeight > 0.4 ? 0.5 : 1));
      for (let i = 0; i < count; i++) {
        const phase = sample(i + 107) * tau;
        const up = !fg.length && mode !== "vol3";
        const y = frac(sample(i + 29) + t * (0.037 + sample(i) * 0.06) * (up ? -1 : 1));
        const x = frac(sample(i + 6) + y * (i % 2 ? 0.19 : -0.2) + Math.sin(phase + t * 0.86) * 0.045);
        const r = 2 + sample(i + 39) * 5.2;
        const nearCenter = Math.abs(x - 0.5) < 0.32 && Math.abs(y - 0.5) < 0.29;
        ctx.globalAlpha = Math.sin(y * Math.PI) * (nearCenter ? 0.14 : 0.72) * dim;
        if (fg.length) {
          petal(ctx, x * w, y * h, r, phase + t * 1.1,
            mode === "sanctum" ? "#ffc0ac" : mode === "vol1" ? "#ff7936" : "#ffda7d",
            0.32 + 0.54 * Math.abs(Math.sin(t * 1.9 + phase)));
        } else if (up) {
          const tint = mode === "vol4" ? "rgba(102,255,190,.46)" : "rgba(251,201,103,.50)";
          ctx.drawImage(getGlowStamp(tint), x * w - r, y * h - r, 2 * r, 2 * r);
          ctx.fillStyle = "#fff1cf";
          ctx.fillRect(x * w - 0.65, y * h - r * 0.29, 1.4, r * 0.56);
        }
      }
    }
    ctx.restore();
  }

  // Single source of truth for danger query
  function danger(e) {
    return combatIntent.evaluateEnemyThreat(e);
  }

  function traceConeOffsets(s, e) {
    if (s.kind === "blood_claw") return e.partSevered ? [0] : [-0.36, 0, 0.36];
    if (s.kind === "frost_barrage" || e.enraged) return [-0.44, -0.22, 0, 0.22, 0.44];
    return [-0.24, 0, 0.24];
  }

  // PASS 1 (Under Actors): soft area fill + progress gradient so ground reads cleanly beneath feet
  function groundSignalFill(sig) {
    const { e, shape: s, data: { color }, ready, progress: p, source } = sig;
    if (source === "sweep") {
      // Live expanding low-sweep ring: NEVER fill the safe interior — only dashed max outline
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r, s.r * s.ellY, 0, 0, tau);
      ctx.setLineDash([10, 7]);
      ctx.strokeStyle = "rgba(6,20,29,0.55)"; ctx.lineWidth = 3.6; ctx.stroke();
      ctx.strokeStyle = color; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    const ox = s.x ?? e.x, oy = s.y ?? (e.y + (s.originYOff || 0));
    const fillAlpha = s.kind === "sweep" ? 0.04 : (ready ? 0.17 : 0.11 + p * 0.06);
    ctx.save();
    ctx.translate(ox, oy);
    if (s.shape === "rect" || s.shape === "cross") {
      const count = s.shape === "rect" ? 1 : (s.arms || 4);
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate(s.ang + (i * Math.PI) / 2);
        ctx.beginPath();
        ctx.rect(0, -s.halfW, s.len, s.halfW * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = fillAlpha;
        ctx.fill();
        const g = ctx.createLinearGradient(0, 0, s.len, 0);
        g.addColorStop(0, color + "00");
        g.addColorStop(1, color + (ready ? "64" : "40"));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(0, -s.halfW, s.len * p, s.halfW * 2);
        ctx.restore();
      }
    } else if (s.shape === "cone") {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s.len, s.ang - s.spread, s.ang + s.spread);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = fillAlpha * 0.9;
      ctx.fill();
      if (s.frostPoolR > 0) {
        ctx.beginPath();
        ctx.ellipse(s.aimX - e.x, s.aimY - e.y - (s.originYOff || 0), s.frostPoolR, s.frostPoolR * 0.56, 0, 0, tau);
        ctx.fillStyle = "rgba(74,186,255,.16)";
        ctx.globalAlpha = 1;
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r, s.r * s.ellY, 0, 0, tau);
      ctx.fillStyle = color;
      ctx.globalAlpha = fillAlpha;
      ctx.fill();
      if (s.kind === "sky_bolt") {
        const g = ctx.createLinearGradient(0, -210, 0, 0);
        g.addColorStop(0, color + "00");
        g.addColorStop(1, color + (ready ? "aa" : "66"));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(-2.5, -210, 5, 210);
      }
    }
    ctx.restore();
  }

  // PASS 2 (ABOVE Actors & Player VFX): ink-backed crisp danger edges, claw vectors, wave-fronts & progress arcs.
  // Guarantees danger readability even when koi pool, crane wing or sword slashes overlap!
  function groundSignalEdge(sig) {
    const { e, shape: s, data: { color }, ready, progress: p, source, primary } = sig;
    const edgeAlpha = ready ? 1.0 : (primary ? 0.88 : 0.72);
    const brightW = ready ? 2.75 : 2.0;

    function strokeInkAndBright(dashed = false) {
      ctx.lineJoin = "round";
      if (dashed) ctx.setLineDash([12, 7]);
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = "#06141d";
      ctx.lineWidth = brightW + 2.4;
      ctx.stroke();
      ctx.globalAlpha = edgeAlpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = brightW;
      ctx.stroke();
      if (dashed) ctx.setLineDash([]);
    }

    function strokeProgress() {
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = "#06141d";
      ctx.lineWidth = ready ? 4.4 : 3.2;
      ctx.stroke();
      ctx.globalAlpha = edgeAlpha;
      ctx.strokeStyle = ready ? "#fffbe4" : color;
      ctx.lineWidth = ready ? 2.2 : 1.5;
      ctx.stroke();
    }

    if (source === "sweep") {
      // Razor-sharp solid advancing wave-front + thin jumpable band hint (NOT filled interior!)
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.liveR, s.liveR * s.ellY, 0, 0, tau);
      ctx.strokeStyle = "rgba(6,20,29,0.86)";
      ctx.lineWidth = ready ? 7.5 : 5.6;
      ctx.stroke();
      ctx.strokeStyle = ready ? "#fffbe4" : color;
      ctx.lineWidth = ready ? 3.2 : 2.4;
      ctx.stroke();
      // Outer subtle jump-window rim when player can vault right now
      if (ready) {
        ctx.beginPath();
        ctx.ellipse(0, 0, s.liveR + 22, (s.liveR + 22) * s.ellY, 0, 0, tau);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      return;
    }

    const ox = s.x ?? e.x, oy = s.y ?? (e.y + (s.originYOff || 0));
    ctx.save();
    ctx.translate(ox, oy);
    if (s.shape === "rect" || s.shape === "cross") {
      const count = s.shape === "rect" ? 1 : (s.arms || 4);
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate(s.ang + (i * Math.PI) / 2);
        ctx.beginPath();
        ctx.rect(0, -s.halfW, s.len, s.halfW * 2);
        strokeInkAndBright(false);
        // Forward direction chevron at progress front
        const x = 10 + (s.len - 12) * p;
        ctx.beginPath();
        ctx.moveTo(x - 12, -s.halfW + 3);
        ctx.lineTo(x, 0);
        ctx.lineTo(x - 12, s.halfW - 3);
        strokeProgress();
        ctx.restore();
      }
    } else if (s.shape === "cone") {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s.len, s.ang - s.spread, s.ang + s.spread);
      ctx.closePath();
      strokeInkAndBright(false);
      // Distinct claw/barrage trajectories with arrowheads (matching v4-guide-priority.webp)
      const offsets = traceConeOffsets(s, e);
      for (const offset of offsets) {
        const a = s.ang + offset;
        const ex = Math.cos(a) * s.len, ey = Math.sin(a) * s.len;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.lineTo(ex, ey);
        ctx.globalAlpha = ready ? 0.85 : 0.62;
        ctx.strokeStyle = color;
        ctx.lineWidth = ready ? 1.8 : 1.3;
        ctx.stroke();
        // Crisp directional arrowhead at 62% reach
        const mx = Math.cos(a) * s.len * 0.62, my = Math.sin(a) * s.len * 0.62;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-7, -4.5); ctx.lineTo(2, 0); ctx.lineTo(-7, 4.5);
        ctx.stroke();
        ctx.restore();
      }
      // Crisp progress arc sweeping across the cone
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(12, s.len * p), s.ang - s.spread, s.ang + s.spread);
      strokeProgress();
      if (s.frostPoolR > 0) {
        ctx.beginPath();
        ctx.ellipse(s.aimX - e.x, s.aimY - e.y - (s.originYOff || 0), s.frostPoolR, s.frostPoolR * 0.56, 0, 0, tau);
        ctx.strokeStyle = "#06141d"; ctx.lineWidth = 3.8; ctx.stroke();
        ctx.strokeStyle = "#a1efff"; ctx.lineWidth = 1.8; ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r, s.r * s.ellY, 0, 0, tau);
      strokeInkAndBright(s.kind === "sweep");
      const r = s.r * (0.14 + 0.86 * p);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * s.ellY, 0, 0, tau);
      strokeProgress();
      // Grab telegraph: short directional arrow from enemy toward displacement landing zone
      if (s.kind === "grab" && Math.hypot(ox - e.x, oy - e.y) > 10) {
        const ang = Math.atan2(oy - e.y, ox - e.x);
        ctx.save();
        ctx.translate(e.x - ox, e.y - oy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(44, 0);
        ctx.moveTo(35, -7); ctx.lineTo(44, 0); ctx.lineTo(35, 7);
        strokeProgress();
        ctx.restore();
      }
      if (s.kind === "sky_bolt") {
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * s.r, Math.sin(a) * s.r * s.ellY);
          ctx.lineTo(Math.cos(a) * (s.r + 10), Math.sin(a) * (s.r * s.ellY + 10));
          strokeProgress();
        }
      }
    }
    ctx.restore();
  }

  // Backward-compatible wrapper
  function groundSignal(sig) {
    groundSignalFill(sig);
    groundSignalEdge(sig);
  }

  // Crisp player ground footing anchor (`站位点` in v4-guide-priority.webp) so hitbox center stays unmistakable
  function playerAnchor(p, hasThreat, dangerWeight = 0) {
    if (!p || photoMode.active || arena.cloudFlight?.active) return;
    if (!hasThreat && dangerWeight < 0.08 && !(p.z > 10)) return;
    ctx.save();
    ctx.translate(p.x, p.y + 24);
    ctx.scale(1, 0.54);
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, tau);
    ctx.strokeStyle = "rgba(6,20,29,0.85)";
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.strokeStyle = p.invuln > 0.05 ? "#79fff1" : "#fff5d6";
    ctx.globalAlpha = hasThreat ? 0.92 : 0.72;
    ctx.lineWidth = 2.0;
    ctx.stroke();
    // Subtle center dot for exact hurtbox anchor
    ctx.fillStyle = "#fff5d6";
    ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, tau); ctx.fill();
    ctx.restore();
  }

  // Compact off-screen threat edge arrows (drawn in screen space)
  function offscreenWarnings(signals, worldTransform, w, h) {
    if (!signals || !signals.length || photoMode.active) return;
    ctx.save();
    const pad = 34;
    for (const s of signals) {
      const ex = s.shape.x ?? s.e.x, ey = s.shape.y ?? s.e.y;
      const pt = worldTransform ? worldTransform.transformPoint({ x: ex, y: ey }) : { x: ex, y: ey };
      if (pt.x >= 20 && pt.x <= w - 20 && pt.y >= 20 && pt.y <= h - 20) continue;
      const ang = Math.atan2(pt.y - h * 0.5, pt.x - w * 0.5);
      const ix = clamp(pt.x, pad, w - pad);
      const iy = clamp(pt.y, pad + 42, h - pad - 56);
      ctx.save();
      ctx.translate(ix, iy);
      // Directional chevron arrow
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(14, -7); ctx.lineTo(24, 0); ctx.lineTo(14, 7);
      ctx.strokeStyle = "#06141d"; ctx.lineWidth = 4.2; ctx.stroke();
      ctx.strokeStyle = s.data.color; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();
      // Compact rune pill
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, tau);
      ctx.fillStyle = s.ready ? s.data.color : "rgba(6,20,29,0.92)";
      ctx.fill();
      ctx.strokeStyle = s.data.color; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.font = "bold 13px " + serif;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = s.ready ? "#07161f" : s.data.color;
      ctx.fillText(s.data.rune, 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }

  // Distinct 3-phase telegraph badge (matching v4-guide-priority.webp: geometric sigil + keycap + action)
  function seal(sig, x, y, width, compact = false) {
    const { data: d, ready, phase, progress: p, key, blockedReason } = sig;
    const color = d.color;
    ctx.save();
    if (compact) {
      ctx.translate(x, y);
      const r = d.sides === 3 ? 16 : 14;
      ctx.beginPath();
      if (d.sides) {
        for (let k = 0; k < d.sides; k++) {
          const angle = (k * tau) / d.sides - Math.PI / 2;
          ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r + (d.sides === 3 ? 3 : 0));
        }
        ctx.closePath();
      } else ctx.arc(0, 0, 13, 0, tau);
      ctx.strokeStyle = "#06141d"; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = ready ? color : "rgba(7,24,33,0.92)"; ctx.fill();
      ctx.strokeStyle = ready ? "#fff9df" : color; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = ready ? "#07161f" : color;
      ctx.textBaseline = "middle"; ctx.textAlign = "center";
      ctx.font = "bold 13px " + serif;
      ctx.fillText(d.rune, 0, d.sides === 3 ? 2.5 : 0.5);
      ctx.restore();
      return;
    }

    ctx.translate(x - width / 2, y);
    const h = 15, r = d.sides === 3 ? 21 : 18;
    const isBlocked = phase === "blocked";

    // Main dark ink ribbon backing
    ctx.fillStyle = isBlocked ? "rgba(7,18,24,.82)" : "rgba(7,21,29,.94)";
    ctx.strokeStyle = isBlocked ? "rgba(226,195,147,.42)" : color;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(r, -h);
    ctx.lineTo(width - 4, -h);
    ctx.lineTo(width, 0);
    ctx.lineTo(width - 4, h);
    ctx.lineTo(r, h);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = ready ? 1.8 : 1.1;
    ctx.globalAlpha = ready ? 1 : 0.72;
    ctx.stroke();

    // Bottom progress wire
    ctx.globalAlpha = 1;
    ctx.fillStyle = ready ? "#fffbd4" : (isBlocked ? "rgba(226,195,147,.45)" : color);
    ctx.fillRect(24, h - 2.5, Math.max(0, width - 30) * p, 2.5);

    // Geometric rune badge on the left
    ctx.translate(16, 0);
    ctx.beginPath();
    if (d.sides) {
      for (let k = 0; k < d.sides; k++) {
        const angle = (k * tau) / d.sides - Math.PI / 2;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r + (d.sides === 3 ? 3.5 : 0));
      }
      ctx.closePath();
    } else {
      ctx.arc(0, 0, 16, 0, tau);
    }
    ctx.strokeStyle = "#04141a"; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.fillStyle = ready ? color : "#071c26"; ctx.fill();
    ctx.strokeStyle = ready || a11ySettings.colorblindGlyphs ? "#fff6ce" : color;
    ctx.lineWidth = ready ? 2.0 : 1.5; ctx.stroke();
    ctx.fillStyle = ready ? "#07161f" : color;
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    ctx.font = "bold 15px " + serif;
    ctx.fillText(d.rune, 0, d.sides === 3 ? 3 : 1);

    if (!d.sides) {
      ctx.beginPath();
      ctx.moveTo(-15, 13);
      ctx.quadraticCurveTo(-7, 8.5, 0, 13);
      ctx.quadraticCurveTo(7, 17.5, 15, 13);
      ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.stroke();
    }

    // Crisp keycap + action label (or honest cooldown/range text when blocked)
    ctx.font = "bold 14px " + sans;
    ctx.textAlign = "left";
    if (isBlocked && blockedReason) {
      ctx.fillStyle = "rgba(255,245,214,0.75)";
      ctx.fillText(blockedReason, 24, 1);
    } else if (ready) {
      const kw = ctx.measureText(key).width + 10;
      ctx.fillStyle = "rgba(255,245,214,0.14)";
      ctx.strokeStyle = "rgba(255,245,214,0.55)";
      ctx.lineWidth = 1;
      ctx.fillRect(23, -9, kw, 18);
      ctx.strokeRect(23, -9, kw, 18);
      ctx.fillStyle = "#fff9df";
      ctx.fillText(key, 28, 1);
      ctx.fillStyle = color;
      ctx.fillText(d.title, 28 + kw + 4, 1);
    } else {
      ctx.fillStyle = "rgba(255,245,214,0.78)";
      ctx.fillText(d.title, 25, 1);
    }
    ctx.restore();
  }

  function enemyMeter(e, x, y, width) {
    const hp = clamp(e.hp / Math.max(1, e.maxHp));
    const guard = clamp(e.posture / Math.max(1, e.maxPosture));
    const extra = e.wardHp > 0 && e.maxWardHp > 0
      ? ["#80ecff", e.wardHp / e.maxWardHp]
      : e.frontShieldHp > 0 && e.maxFrontShieldHp > 0
        ? ["#ffc464", e.frontShieldHp / e.maxFrontShieldHp]
        : e.isBoss && !e.partSevered && e.maxPartHp > 0
          ? ["#ff97cc", e.partHp / e.maxPartHp]
          : null;
    const h = extra ? 12 : 9;
    ctx.save();
    ctx.translate(Math.round(x - width / 2), Math.round(y - h / 2));
    ctx.fillStyle = "rgba(4,14,19,.92)";
    ctx.fillRect(-2, -1, width + 4, h + 1);
    ctx.fillStyle = e.isTreasure ? "#f8d277" : e.enraged ? "#ed363e" : "#de5451";
    ctx.fillRect(0, 0, width * hp, 4);
    ctx.fillStyle = "rgba(255,217,184,.68)";
    ctx.fillRect(0, 0, width * hp, 1);
    ctx.fillStyle = "#f4d18d";
    ctx.fillRect(0, 5, width * guard, 2);
    if (extra) {
      ctx.fillStyle = extra[0];
      ctx.fillRect(0, 8, width * clamp(extra[1]), 2);
    }
    if (e.isBoss) {
      ctx.strokeStyle = "#e0be7c";
      ctx.lineWidth = 1;
      ctx.strokeRect(-2.5, -1.5, width + 5, h + 2);
    }
    // Sword marks: distinct jade tally marks (6 turns gold) — clearly different from player's combo pips
    const marks = clamp(e.swordMarks || 0, 0, 6);
    if (marks) {
      ctx.fillStyle = marks === 6 ? "#ffcb53" : "#79fff1";
      ctx.strokeStyle = "#061623";
      ctx.lineWidth = 1.1;
      for (let i = 0; i < marks; i++) {
        ctx.beginPath();
        const x0 = i * 8 + 2;
        ctx.moveTo(x0, h + 3);
        ctx.lineTo(x0 + 4.5, h - 0.5);
        ctx.lineTo(x0 + 3.5, h + 4.5);
        ctx.lineTo(x0 - 1, h + 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const hubNames = {
    八卦太虚丹炉: "控火",
    天工星火剑炉: "天工剑炉",
    青云天命悬赏榜: "悬赏榜",
    云岚百宝坊市: "百宝坊",
    试剑鸿蒙石: "试剑石",
    出征: "出征"
  };
  const roles = { shield_vanguard: "盾卫", hex_chanter: "妖师", flank_assassin: "影袭" };

  function plate(text, sub, x, y, w, h, color, plain) {
    const tint = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y);
    tint.addColorStop(0, "rgba(3,16,24,0)");
    tint.addColorStop(0.18, "rgba(5,20,25,.82)");
    tint.addColorStop(0.5, "rgba(4,17,23,.91)");
    tint.addColorStop(0.82, "rgba(5,20,25,.82)");
    tint.addColorStop(1, "rgba(3,16,24,0)");
    ctx.fillStyle = tint;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    if (!plain) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(x - w * 0.34, y + h / 2 - 1, w * 0.68, 1);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 15px " + serif;
    ctx.fillStyle = plain ? color : "#fff5da";
    ctx.fillText(text, x, y + (sub ? -9 : 1), w - 16);
    if (sub) {
      ctx.font = "13px " + sans;
      ctx.fillStyle = color;
      ctx.fillText(sub, x, y + 10, w - 16);
    }
  }

  function annotate(annotations, signals, w, h, rm, worldTransform = null) {
    if (cutscene.active || (photoMode.active && photoMode.uiHidden)) return;
    const level = a11ySettings.combatNoticeLevel;
    const full = level === "full", tiny = level === "minimal";
    const occupied = [], p = arena.player, list = arena.enemies;
    const hasImminent = signals.some(s => s.imminent || s.ready);

    // Compute visible world bounds when zoomed so badges never get pushed off-screen
    let minX = 8, maxX = w - 8, minY = 58, maxY = h - 92;
    if (worldTransform && typeof worldTransform.inverse === "function") {
      try {
        const inv = worldTransform.inverse();
        const tl = inv.transformPoint({ x: 16, y: 66 });
        const br = inv.transformPoint({ x: w - 16, y: h - 96 });
        if (Number.isFinite(tl.x) && Number.isFinite(br.x) && br.x - tl.x > 160) {
          minX = tl.x; maxX = br.x; minY = tl.y; maxY = br.y;
        }
      } catch (_) {}
    }

    function reserve(x, y, width, height, tries = 4, force = false) {
      let top = Math.round(y);
      x = clamp(Math.round(x), minX + width / 2, maxX - width / 2);
      for (let i = 0; i <= tries; i++) {
        const b = occupied.find(
          (r) => Math.abs(x - r.x) < (r.width + width) / 2 + 3 && Math.abs(top - r.y) < (r.height + height) / 2 + 3
        );
        if (!b) break;
        if (i === tries && !force) return null;
        top = b.y - (b.height + height) / 2 - 4;
      }
      if (top < minY + height / 2 && !force) return null;
      const point = { x, y: Math.round(clamp(top, minY + height / 2, maxY - height / 2)), width, height };
      occupied.push(point);
      return point;
    }

    ctx.save();
    const aimHere = (e) => Math.hypot(pointer.x - e.x, pointer.y - e.y) < (e.r || 32) + 10;
    if (game && p) occupied.push({ x: p.x, y: p.y - 16 - (p.z || 0), width: 48, height: 91 });
    const meterY = (e) => e.y - (e.airborneZ || 0) - (e.isBoss ? 140 : e.isDummy ? 80 : e.art === "enemy_wolf" ? 89 : 107);
    for (const e of list) {
      if (e.isTitan) continue;
      occupied.push({ x: e.x, y: e.y - 14 - (e.airborneZ || 0), width: e.isBoss ? 74 : 53, height: e.isBoss ? 100 : 66 });
    }

    // 1. Primary danger gets full keycap+action seal; secondary threats get compact rune sigil
    for (const s of signals) {
      if (s.primary) {
        ctx.font = "bold 14px " + sans;
        const textSample = s.phase === "blocked" && s.blockedReason ? s.blockedReason
          : s.ready ? (s.key + "  " + s.data.title) : s.data.title;
        const sw = Math.max(96, ctx.measureText(textSample).width + 58);
        const anchorY = s.source === "sweep" ? (p.y - 110) : (meterY(s.e) - 34);
        const anchorX = s.source === "sweep" ? p.x : s.e.x;
        const point = reserve(anchorX, anchorY, sw, 36, 9, true);
        if (s.source !== "sweep" && meterY(s.e) - point.y > 46) {
          ctx.globalAlpha = 0.78;
          ctx.strokeStyle = s.data.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(point.x, point.y + 15);
          ctx.lineTo(s.e.x, meterY(s.e) - 8);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        seal(s, point.x, point.y, sw, false);
      } else {
        const pt = reserve(s.e.x, meterY(s.e) - 24, 34, 34, 4, true);
        if (pt) seal(s, pt.x, pt.y, 34, true);
      }
    }

    // 2. Enemy health/posture/marks (single source of truth for execute/detonate prompt)
    const rightInfo = typeof combatIntent !== "undefined" ? combatIntent.describeRightAction() : null;
    const canDetonate = Boolean(rightInfo && rightInfo.actionId === "burst" && rightInfo.allowed);
    for (const e of list) {
      if (e.isTitan || (e.isDummy && e.hp >= e.maxHp && !e.swordMarks && e.state !== "windup" && !aimHere(e))) continue;
      const mw = e.isBoss ? 94 : 50;
      const pt = reserve(e.x, meterY(e), mw + 4, e.swordMarks ? 24 : 14, 6);
      if (!pt) continue;
      enemyMeter(e, pt.x, pt.y, mw);
      if (e.state === "windup" || hasImminent) continue;
      const isExec = bladeExecutionReady(e, p);
      const isTarget = e.isBoss || e.isTreasure || aimHere(e) || e === arena.softLockTarget || e.wardHp > 0 || e.mirrorTimer > 0 || e.state === "stun";
      const label = e.isTreasure ? "聚宝 " + Math.ceil(e.timer) + "s"
        : isExec ? "右键 诛邪"
        : e.state === "stun" ? "破势"
        : e.mirrorTimer > 0 ? "一闪破镜"
        : e.wardHp > 0 ? "重击破盾"
        : e.swordMarks >= 3 && (aimHere(e) || e === arena.softLockTarget)
          ? (canDetonate ? "右键爆印" : "剑印 ×" + e.swordMarks)
        : (isTarget && roles[e.tacticalRole]) ? roles[e.tacticalRole] : "";
      if (label) {
        const box = reserve(pt.x, pt.y - 20, label.length * 14 + 20, 21, 1);
        if (box) plate(label, "", box.x, box.y, box.width, box.height, isExec ? "#ff6471" : e.state === "stun" ? "#8ffff0" : "#ffde92", true);
      }
    }

    // 3. Scene prop nameplates (suppressed during imminent threats)
    if (!hasImminent) {
      for (const it of annotations) {
        const text = String(it.text || "").replace(/^[^\u4e00-\u9fff\w]+/u, "");
        const focus = Boolean(it.showSub && it.subText);
        let main = text, sub = focus ? it.subText : "";
        const rescue = text.includes("围困");
        if (rescue) { main = "沈清禾 · 求援"; sub = ""; }
        else if (arena.sanctumMode && !focus && !full) {
          const title = text.split(" · ")[0];
          main = hubNames[title] || title;
        }
        if (!full && !arena.sanctumMode && list.length && !focus && !rescue && !it.showSub && !/阵眼|道韵/.test(main)) continue;
        const bw = Math.min(w * 0.75, Math.max(main.length * 15, sub.length * 13) + 36);
        const bh = sub ? 43 : 23;
        const below = arena.sanctumMode && it.y - bh < 111 && Math.abs(it.x - w * 0.5) < 290;
        const box = reserve(it.x, below ? it.y + 106 + bh / 2 : it.y - bh / 2, bw, bh, focus ? 6 : 2);
        if (!box) continue;
        plate(main, sub, box.x, box.y, bw, bh, rescue ? "#99f6e0" : it.accentCol, !focus && !rescue);
      }
    }

    // 4. Floating numbers & feedback banners — actively cleared during imminent threats per v4-guide-priority.webp
    let bannerCount = 0, damageCount = 0;
    const floats = arena.floats;
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      if (f.alpha <= 0.05) continue;
      const banner = f.isBannerFloat || f.text.length > 8;
      if (banner) {
        if (!full && ((tiny && !f.isPerilous) || bannerCount || (hasImminent && !f.isPerilous))) continue;
        if (!full && signals.length && /暗金夺命投|下段危|木人横扫|金芒喂招/.test(f.text)) continue;
        bannerCount++;
      } else {
        // Hide ordinary damage numbers during imminent danger so player focuses on danger + footing
        if (hasImminent && !full && !f.isCrit) continue;
        if (!full && (damageCount >= (tiny ? 2 : hasImminent ? 2 : 6) || f.age > 0.68)) continue;
        damageCount++;
      }
      const text = f.text.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").replace(/[！!]{2,}/g, "！");
      const age = f.age;
      const pop = !rm && f.isCrit && age < 0.12 ? 1.18 - age * 1.4 : 1;
      const size = clamp(f.size, 13, banner ? 18 : 21) * pop;
      ctx.font = "bold " + Math.round(size) + "px " + (banner ? serif : sans);
      const width = Math.min(w * 0.64, Math.ceil(ctx.measureText(text).width) + 8);
      const pt = reserve(f.x, f.y - (banner ? 19 : 10), width, size + 2, full ? 9 : 4);
      if (!pt) continue;
      ctx.globalAlpha = clamp(f.alpha) * (hasImminent && !f.isPerilous ? 0.65 : 1);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(5,14,20,.88)";
      ctx.strokeText(text, pt.x, pt.y, width);
      ctx.fillStyle = f.color;
      ctx.fillText(text, pt.x, pt.y, width);
    }
    ctx.restore();
  }

  function blade(sl, rm) {
    const u = clamp(sl.t), weight = 1 - u;
    const radius = sl.r * (0.48 + 0.62 * u);
    const width = (sl.heavy ? 22 : 12) * (0.42 + 0.58 * weight);
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(1, 0.64);
    ctx.rotate(sl.ang);
    ctx.beginPath();
    ctx.arc(0, 0, radius, -1.18, 1.18);
    for (let k = 12; k >= 0; k--) {
      const t = k / 12, a = t * 2.36 - 1.18;
      const r = radius - width * Math.sin(t * Math.PI) * (0.45 + 0.8 * t);
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(radius - width, 0, radius, 0);
    g.addColorStop(0, sl.color || "#7cf3d0");
    g.addColorStop(1, "#fffbd7");
    ctx.fillStyle = g;
    ctx.globalAlpha = weight * 0.82;
    ctx.fill();
    ctx.restore();
  }

  function composite(out, bg, stage) {
    const w = stage.width, h = stage.height;
    const ow = out.canvas.width, oh = out.canvas.height;
    const scale = Math.max(ow / w, oh / h);
    out.save();
    out.translate((ow - w * scale) * 0.5, (oh - h * scale) * 0.5);
    out.scale(scale, scale);
    out.fillStyle = "#061015";
    out.fillRect(0, 0, w, h);
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const view = stage.getBoundingClientRect(), rect = bg.getBoundingClientRect();
      const rx = w / (view.width || w), ry = h / (view.height || h);
      const bw = rect.width * rx, bh = rect.height * ry;
      const cx = (rect.x - view.x) * rx + bw / 2, cy = (rect.y - view.y) * ry + bh / 2;
      const ratio = Math.max(bw / bg.naturalWidth, bh / bg.naturalHeight);
      const dw = bg.naturalWidth * ratio, dh = bg.naturalHeight * ratio;
      out.filter = bg.style.filter || getComputedStyle(bg).filter || "none";
      out.drawImage(bg, cx - dw / 2, cy - dh / 2, dw, dh);
    }
    out.filter = stage.style.filter || "none";
    out.drawImage(stage, 0, 0);
    out.filter = "none";
    const radius = Math.hypot(w * 0.5, h * 0.52);
    const shade = out.createRadialGradient(w * 0.5, h * 0.52, 0, w * 0.5, h * 0.52, radius);
    shade.addColorStop(0.46, "rgba(2,8,11,0)");
    shade.addColorStop(1, "rgba(2,8,11,.48)");
    out.fillStyle = shade;
    out.fillRect(0, 0, w, h);
    out.restore();
  }

  function forgeMotes(x, y, kind, t, rm) {
    const spark = kind === "taixu_craft_forge";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3);
    const tint = kind === "taixu_craft_alchemy" ? "rgba(188,125,244,.61)" : "rgba(255,124,45,.62)";
    ctx.drawImage(getGlowStamp(tint), x - 40, y - 38, 80, 58);
    if (!rm) {
      ctx.fillStyle = spark ? "#ffd479" : "#e4fff8";
      for (let k = 0; k < 8; k++) {
        const phase = frac(t * (spark ? 1.1 : 0.49) + k * 0.683);
        const u = x + Math.sin(k * 54 + phase * 3) * 17, v = y - 16 - phase * 41;
        ctx.globalAlpha = 0.87 * (1 - phase);
        if (spark) ctx.fillRect(u, v, 1.3, 3);
        else ctx.drawImage(getGlowStamp("rgba(223,255,249,.36)"), u - 8, v - 8, 16, 16);
      }
    }
    ctx.restore();
  }

  return {
    artTime, depthPass, nearPass, danger,
    groundSignal, groundSignalFill, groundSignalEdge,
    playerAnchor, offscreenWarnings, annotate, blade, composite, forgeMotes
  };
})();

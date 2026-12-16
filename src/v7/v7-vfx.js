// ==================== V7.0 GPU VFX, FEIBAI RIBBONS & LIVING SPIRIT BEASTS ====================
// Renders all combat blade smears, Verlet celadon scarf, flapping Qingluan Azure Crane,
// swimming & breaching Chilai Crimson Koi, 18-segment undulating Ink-Gold Spirit Dragon,
// high-altitude back-arc flying swords, and reactive weather/rain streaks on WebGL2!

const V7Vfx = (() => {
  const { sin, cos, atan2, hypot, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  const smears = [];
  const rainSeeds = Array.from({ length: 84 }, (_, i) => ({
    x: ((i * 0.6180339) % 1),
    y: ((i * 0.381966) % 1),
    len: 18 + (i * 11) % 24,
    spd: 0.85 + ((i * 17) % 10) * 0.06
  }));

  function hexToRgb(hex) {
    if (!hex || typeof hex !== "string") return [0.45, 0.95, 0.86];
    let h = hex.replace("#", "").trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return [0.45, 0.95, 0.86];
    const n = parseInt(h, 16);
    if (!Number.isFinite(n)) return [0.45, 0.95, 0.86];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function cellWidth(gl, key, cols, rows, h) {
    const t = gl.getTexture(key);
    if (!t || !t.h) return h;
    return h * ((t.w / Math.max(1, cols)) / (t.h / Math.max(1, rows)));
  }

  function pushSmear(opts) {
    smears.push({
      x: opts.x || 0,
      y: opts.y || 0,
      ang: opts.ang || 0,
      radius: opts.radius || 125,
      span: opts.span || 2.15,
      dir: opts.dir || 1,
      halfW: (opts.width || 36) * 0.5,
      shape: opts.shape || "arc", // "arc" | "thrust" | "spin" | "impact"
      rgb: hexToRgb(opts.color || "#52e5cc"),
      age: 0,
      dur: Math.max(0.12, opts.dur || (opts.heavy ? 0.30 : 0.22)),
      heavy: Boolean(opts.heavy)
    });
    if (smears.length > 24) smears.shift();
  }

  function step(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    for (let i = smears.length - 1; i >= 0; i--) {
      smears[i].age += safeDt;
      if (smears[i].age >= smears[i].dur) smears.splice(i, 1);
    }
  }

  // 1. Render Verlet Celadon Scarf Ribbon right on hero's collar socket
  function drawHeroScarf(gl, heroSample) {
    if (!gl || !heroSample || !heroSample.scarfPts || heroSample.scarfPts.length < 3) return;
    const pts = heroSample.scarfPts;
    const ribbon = pts.map((pt, idx) => {
      const u = idx / (pts.length - 1);
      const halfW = (1.0 - u * 0.72) * 5.8 + sin(u * PI) * 2.2;
      return { x: pt.x, y: pt.y, halfW, r: 0.36, g: 0.86, b: 0.80, a: (1.0 - u * 0.32) * 0.86 };
    });
    gl.drawRibbon(ribbon, 1, "normal");
  }

  // 2. Render GPU Feibai Calligraphy Blade Smears
  function drawBladeSmears(gl, dWeight = 0) {
    if (!gl || !gl.ready) return;
    const dim = 1.0 - clamp(dWeight * 0.42, 0, 0.45);

    for (const s of smears) {
      const t = clamp(s.age / s.dur, 0, 1);
      const alpha = Math.pow(1 - t, 1.3) * dim;
      if (alpha < 0.02) continue;
      const [cr, cg, cb] = s.rgb;

      if (s.shape === "thrust") {
        const len = s.radius * (0.45 + 0.72 * Math.min(1, t * 2.2));
        const tail = s.radius * Math.max(0, (t - 0.18) * 1.15);
        const cx = cos(s.ang), sy = sin(s.ang);
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          const d = tail + (len - tail) * u;
          const taper = sin(u * PI) * (0.65 + 0.55 * u);
          pts.push({
            x: s.x + cx * d,
            y: s.y + sy * d * 0.72,
            halfW: s.halfW * 0.9 * taper * (1 - t * 0.35),
            r: cr, g: cg, b: cb, a: alpha
          });
        }
        gl.drawRibbon(pts, 0, "add");
      } else {
        const span = s.shape === "spin" ? PI * 1.88 : s.span;
        const headU = Math.min(1.0, t * 2.4);
        const tailU = Math.max(0.0, t * 1.05 - 0.15);
        const steps = 14;
        const pts = [];
        for (let k = 0; k <= steps; k++) {
          const frac = k / steps;
          const u = tailU + (headU - tailU) * frac;
          const a = s.ang + (u - 0.5) * span * s.dir;
          const rad = s.radius * (0.94 + 0.12 * sin(frac * PI));
          const taper = Math.pow(sin(frac * PI), 0.72) * (0.55 + 0.65 * frac);
          pts.push({
            x: s.x + cos(a) * rad,
            y: s.y + sin(a) * rad * 0.64,
            halfW: s.halfW * 1.15 * taper * (1 - t * 0.32),
            r: cr, g: cg, b: cb, a: alpha
          });
        }
        gl.drawRibbon(pts, 0, "add");
      }
      if (t < 0.45) {
        gl.pushLight(s.x + cos(s.ang) * s.radius * 0.6, s.y + sin(s.ang) * s.radius * 0.4, s.heavy ? 190 : 135,
          cr, cg, cb, (1 - t * 2.1) * (s.heavy ? 0.95 : 0.62), 1.3);
      }
    }

    // Legacy `arena.bladeArcs` & `arena.slashes` automatically rendered as GPU Feibai ribbons!
    if (typeof arena !== "undefined" && arena.bladeArcs) {
      for (const ba of arena.bladeArcs) {
        const t = clamp(ba.t || 0, 0, 1);
        const alpha = (1 - t) * 0.90 * dim;
        if (alpha < 0.03) continue;
        const [cr, cg, cb] = hexToRgb(ba.color || "#4ad2b8");
        const pts = [];
        if (ba.form === "spear_thrust") {
          for (let k = 0; k <= 7; k++) {
            const u = k / 7;
            const d = ba.r * 1.45 * u;
            pts.push({ x: ba.x + cos(ba.ang) * d, y: ba.y + sin(ba.ang) * d * 0.72, halfW: 16 * sin(u * PI) * (1 - t * 0.4), r: cr, g: cg, b: cb, a: alpha });
          }
        } else {
          for (let k = 0; k <= 12; k++) {
            const u = k / 12;
            const a = ba.ang + (u - 0.5) * 2.65 * (ba.dir || 1);
            pts.push({ x: ba.x + cos(a) * ba.r, y: ba.y + sin(a) * ba.r * 0.64, halfW: (ba.heavy ? 26 : 17) * sin(u * PI) * (1 - t * 0.35), r: cr, g: cg, b: cb, a: alpha });
          }
        }
        gl.drawRibbon(pts, 0, "add");
      }
    }
    if (typeof arena !== "undefined" && arena.slashes) {
      for (const sl of arena.slashes) {
        const t = clamp(sl.t || 0, 0, 1);
        const alpha = (1 - t) * 0.85 * dim;
        if (alpha < 0.03) continue;
        const [cr, cg, cb] = hexToRgb(sl.color || "#ffe28a");
        const pts = [];
        if (sl.rain) {
          for (let k = 0; k <= 6; k++) {
            const u = k / 6;
            pts.push({ x: sl.x - 28 * (1 - u), y: sl.y - 290 * (1 - u) * (1 - t * 0.4), halfW: 15 * sin(u * PI), r: cr, g: cg, b: cb, a: alpha });
          }
        } else {
          for (let k = 0; k <= 11; k++) {
            const u = k / 11;
            const a = sl.ang - 1.15 + u * 2.3;
            pts.push({ x: sl.x + cos(a) * sl.r, y: sl.y + sin(a) * sl.r * 0.62, halfW: (sl.heavy ? 23 : 14) * sin(u * PI) * (1 - t * 0.4), r: cr, g: cg, b: cb, a: alpha });
          }
        }
        gl.drawRibbon(pts, 0, "add");
      }
    }
  }

  // 3. Living Animated Rain Spirits (Flapping Qingluan Crane + Swimming/Breaching Chilai Koi)
  function drawLivingSpirits(gl, nowSec, isReflection = false) {
    if (!gl || !gl.ready || typeof rainSpirits === "undefined" || !rainSpirits.current) return;
    const s = rainSpirits.current;
    if (!s) return;

    if (s.k === "crane") {
      const returning = Boolean(s.reply);
      let cx, cy, ang, visAlpha = 1;
      if (returning) {
        const q = s.reply;
        const u = clamp(q.t / 0.44, 0, 1);
        const ease = 1 - Math.pow(1 - u, 1.8);
        cx = q.x + (q.tx - q.x) * ease;
        cy = q.y + (q.ty - q.y) * ease - 48 - sin(u * PI) * 28;
        ang = atan2(q.ty - q.y, q.tx - q.x);
        visAlpha = clamp(1 - Math.max(0, (q.t - 0.36) / 0.24), 0, 1);
      } else {
        const u = clamp((s.age - 0.14) / 0.56, 0, 1);
        const d = s.distance * u;
        cx = s.x + cos(s.angle) * d;
        cy = s.y + sin(s.angle) * d - 54 - sin(u * PI) * 22;
        ang = s.angle;
        visAlpha = clamp(s.age / 0.14, 0, 1) * clamp((s.duration - s.age) / 0.24, 0, 1);
      }
      if (visAlpha < 0.02) return;

      if (!isReflection) {
        // Flowing wind corridor starting at cast origin
        gl.drawDiegeticFloor({
          mode: 3,
          x: s.x,
          y: s.y,
          rx: s.distance,
          ry: s.r * 0.95,
          angle: s.angle,
          progress: clamp(s.age / 0.75, 0, 1),
          readyFlag: returning ? 1.0 : 0.4,
          assist: 0,
          r: 0.42, g: 0.96, b: 0.94, a: 0.56 * visAlpha
        });
        for (const side of [-1, 1]) {
          const pts = [];
          const px = -sin(ang) * side, py = cos(ang) * side;
          for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const lag = u * 165;
            const wave = sin(nowSec * 16 - u * 4.5 + side) * (10 + u * 14);
            pts.push({
              x: cx - cos(ang) * lag + px * (26 + u * 22 + wave * 0.4),
              y: cy - sin(ang) * lag + py * (18 + u * 16 + wave * 0.4),
              halfW: (1 - u) * 7.5 + 1.0,
              r: 0.44, g: 0.98, b: 0.96, a: (1 - u * 0.7) * 0.78 * visAlpha
            });
          }
          gl.drawRibbon(pts, 1, "add");
        }
        gl.pushLight(cx, cy + 40, 220, 0.36, 0.96, 0.94, 0.88 * visAlpha, 1.4);
      }

      const craneFrame = V7Anim.sampleSpirit("crane", s.age + (returning ? 0.35 : 0));
      if (craneFrame) {
        const flipX = cos(ang) < 0;
        const bankRot = atan2(sin(ang) * 0.55, Math.abs(cos(ang))) * (flipX ? -1 : 1);
        const ch = 178;
        const cw = cellWidth(gl, craneFrame.sheet, craneFrame.cols, craneFrame.rows, ch);
        gl.drawSprite(craneFrame.sheet, {
          cols: craneFrame.cols, rows: craneFrame.rows, frame: craneFrame.frame,
          x: cx, y: isReflection ? (cy + 140) : cy,
          w: cw, h: ch, px: craneFrame.ax, py: craneFrame.ay,
          flipX, flipY: isReflection, rot: isReflection ? -bankRot : bankRot,
          a: visAlpha,
          rimR: 0.55, rimG: 1.0, rimB: 0.98, rimA: 0.88
        });
      }
    } else {
      const fade = clamp(s.age / 0.16, 0, 1) * clamp((s.duration - s.age) / 0.28, 0, 1);
      if (fade < 0.02) return;
      const isFinalLeap = s.age > s.duration - 0.52;
      const leapU = isFinalLeap ? clamp((s.age - (s.duration - 0.52)) / 0.46, 0, 1) : 0;

      if (!isReflection) {
        gl.drawDiegeticFloor({
          mode: 2,
          x: s.tx,
          y: s.ty,
          rx: s.r,
          ry: s.r * 0.62,
          angle: 0,
          progress: clamp(s.age / s.duration, 0, 1),
          readyFlag: isFinalLeap ? 1.0 : 0.35,
          assist: 0,
          r: 1.0, g: 0.52, b: 0.26, a: 0.72 * fade,
          isSweep: 0.0
        });
        gl.pushLight(s.tx, s.ty, 230, 1.0, 0.52, 0.24, 0.80 * fade, 1.3);
      }

      const koiCount = isFinalLeap ? 1 : 2;
      for (let ki = 0; ki < koiCount; ki++) {
        const orbitA = s.age * 4.4 + ki * PI;
        const rad = isFinalLeap ? s.r * 0.22 * (1 - leapU) : s.r * 0.52;
        const kx = s.tx + cos(orbitA) * rad;
        const ky = s.ty + sin(orbitA) * rad * 0.56 - (isFinalLeap ? sin(leapU * PI) * 115 : 8);
        const tangentAng = isFinalLeap ? (leapU < 0.5 ? -0.65 : 0.65) : (orbitA + PI * 0.5);
        const flipX = !isFinalLeap && cos(tangentAng) < 0;

        if (!isReflection) {
          const wake = [];
          for (let w = 0; w <= 7; w++) {
            const wa = orbitA - w * 0.26;
            wake.push({
              x: s.tx + cos(wa) * rad,
              y: s.ty + sin(wa) * rad * 0.56 - (isFinalLeap ? sin(Math.max(0, leapU - w * 0.05) * PI) * 95 : 4),
              halfW: (1 - w / 7) * 8.5 + 1.2,
              r: 1.0, g: 0.58, b: 0.28, a: (1 - w / 7) * 0.76 * fade
            });
          }
          gl.drawRibbon(wake, 1, "add");
        }

        const carpFrame = V7Anim.sampleSpirit("carp", isFinalLeap ? leapU : (s.age + ki * 0.45), isFinalLeap ? "leap" : "swim");
        if (carpFrame) {
          const kh = isFinalLeap ? 154 : 110;
          const kw = cellWidth(gl, carpFrame.sheet, carpFrame.cols, carpFrame.rows, kh);
          const rot = isFinalLeap ? 0 : atan2(sin(tangentAng) * 0.45, Math.abs(cos(tangentAng))) * (flipX ? -1 : 1);
          gl.drawSprite(carpFrame.sheet, {
            cols: carpFrame.cols, rows: carpFrame.rows, frame: carpFrame.frame,
            x: kx, y: isReflection ? (s.ty + 28) : ky,
            w: kw, h: kh, px: carpFrame.ax, py: carpFrame.ay,
            flipX, flipY: isReflection, rot: isReflection ? -rot : rot,
            a: fade,
            rimR: 1.0, rimG: 0.78, rimB: 0.36, rimA: 0.90
          });
        }
      }
    }
  }

  // 4. 18-Segment Undulating Ink-Gold Spirit Dragon (`游龙` via ribbonMesh mode=2)
  function drawSpiritDragons(gl, nowSec) {
    if (!gl || !gl.ready || typeof arena === "undefined") return;
    const list = arena.lotusVortexes || [];
    for (const vx of list) {
      const fade = clamp(vx.life / Math.min(0.45, vx.maxLife || 1), 0, 1);
      if (fade < 0.03) continue;
      const pts = [];
      const segs = 18;
      for (let i = 0; i < segs; i++) {
        const u = i / (segs - 1);
        const a = (vx.rot || nowSec * 4) - u * 4.4;
        const r = (vx.r || 110) * (0.38 + 0.65 * Math.sin(u * PI * 0.88)) + sin(nowSec * 9 - u * 8) * 14;
        const lift = 18 + sin(nowSec * 6 - u * 5) * 16 + (1 - u) * 26;
        pts.push({
          x: vx.x + cos(a) * r,
          y: vx.y + sin(a) * r * 0.58 - lift,
          halfW: (1 - u * 0.72) * 17 + (i === 0 ? 5 : 0),
          r: 0.38, g: 0.94, b: 0.84, a: 0.94 * fade
        });
      }
      gl.drawRibbon(pts, 2, "normal");
      gl.pushLight(pts[0].x, pts[0].y, 175, 1.0, 0.82, 0.42, 0.75 * fade, 1.3);
    }
  }

  // 5. High-Altitude Back-Arc Flying Swords + GPU Wake Ribbons (Zero Ankle Clutter!)
  function drawFlyingSwordsLayer(gl, layer, swordTint, nowSec, perilDim = false) {
    if (!gl || !gl.ready || typeof arena === "undefined" || !arena.swords || !arena.swords.length) return;
    const curStance = typeof SWORD_STANCES !== "undefined" ? SWORD_STANCES[arena.stanceIdx]?.id : "orbit";
    const tintColors = {
      gold:    [1.00, 0.86, 0.44],
      frost:   [0.52, 0.92, 1.00],
      thunder: [0.80, 0.58, 1.00],
      jade:    [0.42, 0.95, 0.86]
    };
    const [cr, cg, cb] = tintColors[swordTint] || tintColors.jade;
    const p = arena.player;

    for (let i = 0; i < arena.swords.length; i++) {
      const sw = arena.swords[i];
      const isBack = (sw.state === "orbit" && (sw.zDepth ?? 1) < 0);
      if ((layer === "back") !== isBack) continue;

      const isActive = sw.state !== "orbit" || curStance === "ring";
      const alpha = isActive ? 0.96 : (perilDim ? 0.30 : 0.60);

      let sx = sw.x, sy = sw.y, ang = sw.angle;
      if (sw.state === "orbit" && curStance !== "ring" && p) {
        const count = arena.swords.length;
        const arcSpan = Math.min(2.1, 0.55 + count * 0.24);
        const frac = count <= 1 ? 0.5 : i / (count - 1);
        const slotA = -PI * 0.5 + (frac - 0.5) * arcSpan;
        const breathe = sin(nowSec * 3.1 + i * 1.1) * 5.0;
        const f = p.facing || 1;
        sx = p.x - f * 24 + cos(slotA) * 58;
        sy = p.y - 54 + sin(slotA) * 34 + breathe - (p.z || 0);
        ang = (f >= 0 ? -0.35 : PI + 0.35) + (frac - 0.5) * 0.45;
      }

      if (isActive && sw.trail && sw.trail.length >= 2) {
        const ribbon = sw.trail.map((pt, ti) => {
          const u = ti / (sw.trail.length - 1);
          return { x: pt.x, y: pt.y, halfW: u * 5.2 + 0.6, r: cr, g: cg, b: cb, a: u * alpha * 0.78 };
        });
        gl.drawRibbon(ribbon, 1, "add");
      }

      const len = isActive ? 42 : 32;
      const dx = cos(ang) * len * 0.5, dy = sin(ang) * len * 0.5;
      gl.drawRibbon([
        { x: sx - dx, y: sy - dy, halfW: 0.9, r: cr, g: cg, b: cb, a: alpha * 0.6 },
        { x: sx, y: sy, halfW: isActive ? 4.4 : 3.2, r: 0.98, g: 1.0, b: 0.96, a: alpha },
        { x: sx + dx, y: sy + dy, halfW: 0.5, r: cr, g: cg, b: cb, a: alpha }
      ], 0, "add");

      if (isActive) {
        gl.pushLight(sx, sy, 72, cr, cg, cb, 0.36, 1.0);
      }
    }
  }

  // 6. GPU Rain Streaks & Sparks
  function drawWeatherAndSparks(gl, w, h, nowSec, isRainy, isBloodRain, dWeight = 0) {
    if (!gl || !gl.ready) return;
    if (typeof arena !== "undefined" && arena.sparks && arena.sparks.length) {
      for (const sp of arena.sparks) {
        const a = clamp(sp.life / Math.max(0.05, sp.maxLife || 0.3), 0, 1);
        const [sr, sg, sb] = hexToRgb(sp.color || "#ffe89e");
        const x1 = sp.x, y1 = sp.y - (sp.z || 0);
        const x2 = x1 - (sp.vx || 0) * 2.2, y2 = y1 - (sp.vy || 0) * 2.2 + (sp.vz || 0) * 1.1;
        gl.drawRibbon([
          { x: x2, y: y2, halfW: 0.4, r: sr, g: sg, b: sb, a: 0 },
          { x: x1, y: y1, halfW: 1.8 * a, r: sr, g: sg, b: sb, a }
        ], 1, "add");
      }
    }

    if (isRainy && !(typeof isReducedMotionActive === "function" && isReducedMotionActive())) {
      const dim = 1 - clamp(dWeight * 0.55, 0, 0.55);
      const cr = isBloodRain ? 1.0 : 0.78;
      const cg = isBloodRain ? 0.45 : 0.92;
      const cb = isBloodRain ? 0.45 : 0.98;
      const a = (isBloodRain ? 0.34 : 0.28) * dim;
      for (const r of rainSeeds) {
        const ry = ((r.y + nowSec * r.spd * 1.35) % 1) * (h + 60) - 30;
        const rx = ((r.x * w - ry * 0.22) % w + w) % w;
        gl.drawRibbon([
          { x: rx, y: ry, halfW: 0.35, r: cr, g: cg, b: cb, a: a * 0.2 },
          { x: rx - r.len * 0.22, y: ry + r.len, halfW: 0.95, r: cr, g: cg, b: cb, a }
        ], 1, "add");
      }
    }
  }

  return {
    pushSmear,
    step,
    drawHeroScarf,
    drawBladeSmears,
    drawLivingSpirits,
    drawSpiritDragons,
    drawFlyingSwordsLayer,
    drawWeatherAndSparks,
    hexToRgb
  };
})();

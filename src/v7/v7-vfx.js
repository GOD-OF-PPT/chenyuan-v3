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
      } else if (s.shape === "cleave") {
        // Vertical overhead falling-star cleave (`落星重劈`): narrow crisp top-to-ground arc!
        const cx = cos(s.ang), sy = sin(s.ang);
        const headU = Math.min(1.0, t * 2.7);
        const tailU = Math.max(0.0, t * 1.1 - 0.14);
        const steps = 12;
        const pts = [];
        for (let k = 0; k <= steps; k++) {
          const frac = k / steps;
          const u = tailU + (headU - tailU) * frac;
          const pitch = -1.35 + u * 2.25; // high overhead down to ground slam!
          const horiz = cos(pitch) * s.radius * 0.95;
          const vert = sin(pitch) * s.radius * 0.85;
          const taper = Math.pow(sin(frac * PI), 0.65) * (0.6 + 0.65 * frac);
          pts.push({
            x: s.x + cx * horiz,
            y: s.y - 16 + sy * horiz * 0.42 + vert,
            halfW: s.halfW * 0.95 * taper * (1 - t * 0.28),
            r: cr, g: cg, b: cb, a: alpha
          });
        }
        gl.drawRibbon(pts, 0, "add");
      } else {
        const span = s.shape === "spin" ? PI * 1.65 : s.span;
        const headU = Math.min(1.0, t * 2.5);
        const tailU = Math.max(0.0, t * 1.15 - 0.14);
        const steps = 14;
        const pts = [];
        for (let k = 0; k <= steps; k++) {
          const frac = k / steps;
          const u = tailU + (headU - tailU) * frac;
          const a = s.ang + (u - 0.5) * span * s.dir;
          // Inward-to-outward crescent spiral + 2.5D diagonal slash-plane cant so blade smear flows organically!
          const rad = s.radius * (0.66 + 0.34 * frac);
          const taper = Math.pow(sin(frac * PI), 1.25) * (0.50 + 0.65 * frac);
          const tiltY = sin(a) * rad * 0.48 - cos(a - s.ang) * (s.dir * 8 * (frac - 0.5));
          pts.push({
            x: s.x + cos(a) * rad,
            y: s.y + tiltY,
            halfW: s.halfW * 1.05 * taper * (1 - t * 0.35),
            r: cr, g: cg, b: cb, a: alpha * 0.85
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
      crimson: [0.98, 0.36, 0.44],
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

  // 7. Reusable Isometric Ellipse / Arc Ribbon Helper for Shields, Shockwaves, Locks & Wards
  function drawArcRibbon(gl, cx, cy, rx, ry, startAng, endAng, halfW, r, g, b, a, segs = 16, blend = "add") {
    if (!gl || !gl.ready || a <= 0.01) return;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const ang = startAng + (endAng - startAng) * u;
      pts.push({
        x: cx + cos(ang) * rx,
        y: cy + sin(ang) * ry,
        halfW, r, g, b, a
      });
    }
    gl.drawRibbon(pts, 1, blend);
  }

  // 8. V7.3 Ground Reactions, Tribulation Strikes, Qimen/Shanhe Domains, ShockRings, Rifts & Aim Reticles
  function drawGroundReactionsAndHazards(gl, nowSec, dWeight = 0, rm = false) {
    if (!gl || !gl.ready || typeof arena === "undefined" || !arena) return;
    const dim = 1 - clamp(dWeight * 0.36, 0, 0.40);

    // 8a. Water Pools with live Electro-Charged arcs & Frost Crystal sheen
    for (const wp of (arena.waterPools || [])) {
      const isElec = (wp.electroTimer || 0) > 0;
      const isFroz = (wp.frozenTimer || 0) > 0;
      const fade = wp.tempLife !== undefined ? clamp(wp.tempLife / 0.8, 0, 1) : 1;
      const col = isElec ? [0.76, 0.50, 1.0] : isFroz ? [0.70, 0.96, 1.0] : [0.24, 0.76, 0.90];
      gl.drawDiegeticFloor({
        mode: 2, x: wp.x, y: wp.y, rx: wp.r, ry: wp.r * 0.56,
        progress: isElec ? 0.85 : isFroz ? 0.70 : 0.45,
        readyFlag: isElec ? 1.0 : 0.0,
        r: col[0], g: col[1], b: col[2], a: (isElec ? 0.64 : isFroz ? 0.62 : 0.44) * fade
      });
      if (isElec && !rm) {
        for (let k = 0; k < 3; k++) {
          const a0 = nowSec * 5.2 + k * 2.09;
          const a1 = a0 + 1.45;
          const x0 = wp.x + cos(a0) * wp.r * 0.62, y0 = wp.y + sin(a0) * wp.r * 0.34;
          const x1 = wp.x + cos(a1) * wp.r * 0.62, y1 = wp.y + sin(a1) * wp.r * 0.34;
          const mx = (x0 + x1) * 0.5 + sin(nowSec * 38 + k * 7) * 12;
          const my = (y0 + y1) * 0.5 + cos(nowSec * 33 + k * 5) * 8;
          gl.drawRibbon([
            { x: x0, y: y0, halfW: 0.8, r: 0.62, g: 0.98, b: 1.0, a: 0.75 * fade },
            { x: mx, y: my, halfW: 2.8, r: 0.92, g: 0.78, b: 1.0, a: 0.95 * fade },
            { x: x1, y: y1, halfW: 0.8, r: 0.62, g: 0.98, b: 1.0, a: 0.75 * fade }
          ], 1, "add");
        }
        gl.pushLight(wp.x, wp.y, wp.r * 1.45, 0.74, 0.54, 1.0, 0.65 * fade, 1.2);
      } else if (isFroz) {
        drawArcRibbon(gl, wp.x, wp.y, wp.r * 0.88, wp.r * 0.49, 0, PI * 2, 2.2, 0.82, 0.98, 1.0, 0.72 * fade, 18, "add");
      }
    }

    // 8b. Fire Zones with layered ember glow
    for (const fz of (arena.fireZones || [])) {
      const fFade = fz.life !== undefined ? clamp(fz.life / 0.6, 0, 1) : 1;
      gl.drawDiegeticFloor({
        mode: 2, x: fz.x, y: fz.y, rx: fz.r, ry: fz.r * 0.56,
        progress: 0.78, readyFlag: 0.5, r: 1.0, g: 0.46, b: 0.16, a: 0.62 * fFade
      });
      gl.drawDiegeticFloor({
        mode: 2, x: fz.x, y: fz.y, rx: fz.r * 0.55, ry: fz.r * 0.30,
        progress: 0.92, readyFlag: 1.0, r: 1.0, g: 0.78, b: 0.34, a: 0.44 * fFade
      });
      gl.pushLight(fz.x, fz.y, fz.r * 1.45, 1.0, 0.48, 0.18, 0.68 * fFade, 1.2);
    }

    // 8c. Frost Pools & Healing / Spirit-Vein Zones
    for (const fp of (arena.frostPools || [])) {
      const fFade = fp.life !== undefined ? clamp(fp.life / 0.6, 0, 1) : 1;
      gl.drawDiegeticFloor({
        mode: 2, x: fp.x, y: fp.y, rx: fp.r, ry: fp.r * 0.56,
        progress: 0.58, r: 0.52, g: 0.92, b: 1.0, a: 0.58 * fFade
      });
    }
    for (const z of (arena.zones || [])) {
      const isVein = Boolean(z.isVein);
      gl.drawDiegeticFloor({
        mode: 2, x: z.x, y: z.y + 16, rx: z.r, ry: z.r * 0.56,
        progress: isVein ? 0.68 : 0.52, readyFlag: isVein ? 0.8 : 0.2,
        r: isVein ? 0.48 : 0.45, g: 0.98, b: isVein ? 0.90 : 0.86, a: isVein ? 0.66 : 0.56
      });
      if (isVein) {
        gl.pushLight(z.x, z.y + 8, z.r * 1.5, 0.46, 0.98, 0.88, 0.48, 1.1);
      }
    }

    // 8d. Relic Sword Domain (`arena.domain`), Qimen Eight-Gate Array (`arena.qimenArray`), Shanhe Domain (`arena.shanheDomain`)
    if (arena.domain) {
      const dm = arena.domain;
      const dFade = clamp((dm.life || 1) / 0.6, 0, 1);
      gl.drawDiegeticFloor({
        mode: 2, x: dm.x, y: dm.y + 14, rx: dm.r, ry: dm.r * 0.58,
        progress: 0.72, readyFlag: 0.6, r: 0.46, g: 0.94, b: 0.88, a: 0.52 * dFade * dim
      });
      if (gl.getTexture("world_vfx_relic_dharma_wheel")) {
        gl.drawSprite("world_vfx_relic_dharma_wheel", {
          x: dm.x, y: dm.y + 14, w: dm.r * 1.85, h: dm.r * 1.06,
          px: 0.5, py: 0.5, rot: dm.rot || nowSec * 0.8,
          a: 0.42 * dFade * dim, lit: 0.25, blend: "add"
        });
      }
    }
    if (arena.qimenArray && arena.qimenArray.active) {
      const qa = arena.qimenArray;
      const [qr, qg, qb] = hexToRgb((qa.gate && qa.gate.color) || "#ffe28a");
      gl.drawDiegeticFloor({
        mode: 2, x: qa.x, y: qa.y + 12, rx: qa.r, ry: qa.r * 0.58,
        progress: 0.80, readyFlag: 0.8, r: qr, g: qg, b: qb, a: 0.55 * dim
      });
      if (gl.getTexture("world_vfx_qimen_bagua_dial")) {
        gl.drawSprite("world_vfx_qimen_bagua_dial", {
          x: qa.x, y: qa.y + 12, w: qa.r * 1.95, h: qa.r * 1.12,
          px: 0.5, py: 0.5, rot: nowSec * 0.55,
          r: qr, g: qg, b: qb, a: 0.52 * dim, lit: 0.2, blend: "add"
        });
      }
      gl.pushLight(qa.x, qa.y, qa.r * 1.35, qr, qg, qb, 0.55, 1.2);
    }
    if (arena.shanheDomain && arena.shanheDomain.active) {
      const sh = arena.shanheDomain;
      const sx = sh.x || (arena.player ? arena.player.x : 720);
      const sy = sh.y || (arena.player ? arena.player.y : 450);
      const sr = sh.r || 280;
      gl.drawDiegeticFloor({
        mode: 2, x: sx, y: sy + 12, rx: sr, ry: sr * 0.56,
        progress: 0.65, readyFlag: 0.5, r: 0.96, g: 0.86, b: 0.54, a: 0.46 * dim
      });
      drawArcRibbon(gl, sx, sy + 12, sr * 0.96, sr * 0.54, 0, PI * 2, 3.2, 1.0, 0.88, 0.54, 0.72 * dim, 28, "add");
      for (const stp of (sh.stamps || [])) {
        gl.drawDiegeticFloor({
          mode: 2, x: stp.x, y: stp.y + 8, rx: 34, ry: 19,
          progress: 0.9, readyFlag: 1.0, r: 1.0, g: 0.86, b: 0.42, a: 0.65
        });
      }
    }

    // 8e. Live Tribulation Purple Lightning Circles (`arena.tribulation.strikes`) — NEVER invisible!
    if (arena.tribulation && Array.isArray(arena.tribulation.strikes)) {
      const counterAt = (arena.tribulation.aid && arena.tribulation.aid.counterAt) || 0.42;
      for (const s of arena.tribulation.strikes) {
        const prog = clamp(s.t || 0, 0, 1);
        const canParry = !s.parried && !s.hit && prog >= counterAt && prog < 1.0;
        const col = s.parried ? [0.42, 0.96, 0.84]
          : canParry ? [0.48, 1.0, 0.90]
          : [0.82, 0.54, 1.0];
        const fade = s.t >= 1.0 ? clamp(1 - (s.t - 1.0) / 0.25, 0, 1) : 1.0;
        gl.drawDiegeticFloor({
          mode: 2, x: s.x, y: s.y + 14, rx: s.r, ry: s.r * 0.58,
          progress: prog, readyFlag: canParry ? 1.0 : 0.0, isSweep: 0.0,
          r: col[0], g: col[1], b: col[2], a: (canParry ? 0.92 : 0.72) * fade
        });
        if (s.t < 1.0 && !s.parried) {
          const shrinkR = Math.max(8, s.r * (1 - prog));
          drawArcRibbon(gl, s.x, s.y + 14, shrinkR, shrinkR * 0.58, 0, PI * 2, canParry ? 3.4 : 2.2,
            canParry ? 0.96 : 1.0, canParry ? 1.0 : 0.94, canParry ? 0.94 : 0.76, 0.92, 22, "add");
        }
        gl.pushLight(s.x, s.y, s.r * 1.5, col[0], col[1], col[2], (canParry ? 0.88 : 0.55) * fade, 1.3);
      }
    }

    // 8f. Spatial Rifts (`太初裂空剑痕`) & Isometric Shockwave Rings (`arena.shockRings`)
    for (const rf of (arena.spatialRifts || [])) {
      const alpha = clamp((rf.life || 0) / 0.6, 0, 1);
      if (alpha < 0.02) continue;
      const hl = (rf.len || 120) * 0.5;
      const x1 = rf.x - cos(rf.ang) * hl, y1 = rf.y - sin(rf.ang) * hl;
      const x2 = rf.x + cos(rf.ang) * hl, y2 = rf.y + sin(rf.ang) * hl;
      const mx = (x1 + x2) * 0.5 + sin(nowSec * 22 + rf.x) * 6;
      const my = (y1 + y2) * 0.5 - cos(nowSec * 22 + rf.y) * 4;
      gl.drawRibbon([
        { x: x1, y: y1, halfW: 1.5, r: 0.72, g: 0.44, b: 1.0, a: 0.82 * alpha },
        { x: mx, y: my, halfW: 6.2, r: 0.80, g: 0.54, b: 1.0, a: 0.90 * alpha },
        { x: x2, y: y2, halfW: 1.5, r: 0.72, g: 0.44, b: 1.0, a: 0.82 * alpha }
      ], 1, "add");
      gl.drawRibbon([
        { x: x1, y: y1, halfW: 0.8, r: 0.52, g: 1.0, b: 0.94, a: 0.94 * alpha },
        { x: mx, y: my, halfW: 2.2, r: 0.96, g: 1.0, b: 1.0, a: 0.98 * alpha },
        { x: x2, y: y2, halfW: 0.8, r: 0.52, g: 1.0, b: 0.94, a: 0.94 * alpha }
      ], 1, "add");
    }
    for (const sr of (arena.shockRings || [])) {
      const fade = clamp(1 - (sr.r || 0) / Math.max(1, sr.maxR || 260), 0, 1);
      if (fade < 0.03) continue;
      const [cr, cg, cb] = hexToRgb(sr.color || "#ffb142");
      drawArcRibbon(gl, sr.x, sr.y, sr.r, sr.r * 0.56, 0, PI * 2, 4.5 * fade + 1.8, cr, cg, cb, fade * 0.92, 24, "add");
      drawArcRibbon(gl, sr.x, sr.y, Math.max(6, sr.r - 4), Math.max(4, (sr.r - 4) * 0.56), 0, PI * 2, 1.8 * fade + 0.6, 1.0, 0.98, 0.90, fade * 0.78, 24, "add");
      gl.pushLight(sr.x, sr.y, sr.r * 1.15, cr, cg, cb, fade * 0.55, 1.1);
    }

    // 8g. Ravine Sword-Glide Golden-Jade Cable
    if (arena.ravineGlide) {
      const rg = arena.ravineGlide;
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const inv = 1 - u;
        pts.push({
          x: inv * inv * rg.x0 + 2 * inv * u * rg.cx + u * u * rg.x1,
          y: inv * inv * rg.y0 + 2 * inv * u * rg.cy + u * u * rg.y1,
          halfW: 2.4 + sin(u * PI) * 2.2,
          r: 0.46, g: 1.0, b: 0.92, a: 0.86
        });
      }
      gl.drawRibbon(pts, 1, "add");
    }

    // 8h. Right-Click Charged Volley Fan Aim Preview & Understated Soft/Hard-Lock Foot Crescents
    if (typeof duelControl !== "undefined" && arena.player && !arena.cloudFlight?.active) {
      const p = arena.player;
      if (duelControl.charging && !duelControl.spiritAimed) {
        const ang = atan2((typeof pointer !== "undefined" ? pointer.y : p.y) - p.y, (typeof pointer !== "undefined" ? pointer.x : p.x + 100) - p.x);
        const readyV = duelControl.charge >= 1;
        const col = readyV ? [1.0, 0.88, 0.52] : [0.54, 0.92, 0.86];
        gl.drawDiegeticFloor({
          mode: 3, x: p.x, y: p.y + 12,
          rx: duelControl.volleyRange || 450, ry: 120 * (0.45 + 0.55 * duelControl.charge),
          angle: ang, progress: duelControl.charge, readyFlag: readyV ? 1.0 : 0.0,
          r: col[0], g: col[1], b: col[2], a: (readyV ? 0.56 : 0.36) * dim
        });
      }
      const foe = duelControl.subject;
      if (foe && foe.hp > 0 && (!arena.sanctumMode || arena.dojoEngageTimer > 0)) {
        const isExec = typeof bladeExecutionReady === "function" && bladeExecutionReady(foe, p);
        // Only draw understated target floor crescents on explicit player hard-lock or execution-ready (never passive soft-target clutter!)
        if (duelControl.locked || isExec) {
          const r = (foe.r || 24) + 12;
          const lc = isExec ? [1.0, 0.34, 0.34] : [0.48, 0.96, 0.88];
          const la = (isExec ? 0.82 : 0.58) * dim;
          for (let j = 0; j < 3; j++) {
            const a0 = j * (PI * 2 / 3) + (rm ? 0 : nowSec * 0.45) - 0.45;
            drawArcRibbon(gl, foe.x, foe.y + 20, r, r * 0.52, a0, a0 + 0.9, isExec ? 2.2 : 1.6, lc[0], lc[1], lc[2], la, 6, "add");
          }
        }
      }
    }
  }

  // 9. V7.3 Cloud-Sea High-Speed Flight Layer (Surf-Sword, Parallax Cloud Streaks, Sky Laser Nets & Barrel-Roll Shield)
  function drawCloudFlightPass(gl, w, h, nowSec) {
    if (!gl || !gl.ready || typeof arena === "undefined" || !arena.cloudFlight || !arena.cloudFlight.active) return;
    const cf = arena.cloudFlight;
    for (const cs of (cf.cloudStreaks || [])) {
      const col = cs.layer === 2 ? [0.88, 1.0, 0.98] : cs.layer === 1 ? [0.50, 1.0, 0.92] : [1.0, 0.88, 0.54];
      const a = cs.layer === 2 ? 0.52 : cs.layer === 1 ? 0.34 : 0.20;
      const hw = cs.layer === 2 ? 2.0 : 1.2;
      gl.drawRibbon([
        { x: cs.x, y: cs.y, halfW: hw * 0.3, r: col[0], g: col[1], b: col[2], a: 0 },
        { x: cs.x + cs.len * 0.5, y: cs.y, halfW: hw, r: col[0], g: col[1], b: col[2], a },
        { x: cs.x + cs.len, y: cs.y, halfW: hw * 0.3, r: col[0], g: col[1], b: col[2], a: 0 }
      ], 1, "add");
    }
    for (const ln of (cf.laserNets || [])) {
      const yTop = ln.y - (ln.hSpan || 220) * 0.5;
      const yBot = ln.y + (ln.hSpan || 220) * 0.5;
      gl.drawRibbon([
        { x: ln.x, y: yTop, halfW: 6.5, r: 1.0, g: 0.28, b: 0.42, a: 0.84 },
        { x: ln.x, y: yBot, halfW: 6.5, r: 1.0, g: 0.28, b: 0.42, a: 0.84 }
      ], 1, "add");
      gl.drawRibbon([
        { x: ln.x, y: yTop, halfW: 2.0, r: 1.0, g: 0.98, b: 0.94, a: 0.95 },
        { x: ln.x, y: yBot, halfW: 2.0, r: 1.0, g: 0.98, b: 0.94, a: 0.95 }
      ], 1, "add");
      gl.pushLight(ln.x, ln.y, 160, 1.0, 0.32, 0.44, 0.70, 1.2);
    }
    const p = arena.player;
    if (p) {
      const sy = p.y - (p.z || 42) + 28;
      // Colossal luminous azure surf-sword beneath Gu Changqing
      gl.drawRibbon([
        { x: p.x - 86, y: sy, halfW: 2.5, r: 0.38, g: 0.96, b: 0.88, a: 0.55 },
        { x: p.x + 6, y: sy, halfW: 11.5, r: 0.90, g: 1.0, b: 0.96, a: 0.96 },
        { x: p.x + 106, y: sy, halfW: 1.2, r: 0.48, g: 1.0, b: 0.94, a: 0.95 }
      ], 0, "add");
      gl.pushLight(p.x + 12, sy, 195, 0.44, 0.98, 0.90, 0.72, 1.3);
      if ((p.skyDeflectTimer || 0) > 0 || (p.barrelRollTimer || 0) > 0) {
        drawArcRibbon(gl, p.x + 12, p.y - (p.z || 42) - 6, 72, 72, -1.25, 1.25, 3.8, 0.52, 1.0, 0.94, 0.94, 14, "add");
        drawArcRibbon(gl, p.x, sy + 4, 66, 36, 0, PI * 2, 2.4, 0.48, 0.96, 0.90, 0.78, 18, "add");
      }
    }
  }

  // 10. V7.3/V9.0.1 Foreground Combat VFX (Giant Sword, Hover Chakrams, Sky Bolts, Thunder Orbs, Boss Breath Plumes, Blink Streaks, Blade Clash, Warship Strike)
  function drawForegroundCombatFx(gl, nowSec, dWeight = 0, enemySamples = null) {
    if (!gl || !gl.ready || typeof arena === "undefined" || !arena) return;
    const dim = 1 - clamp(dWeight * 0.32, 0, 0.36);

    // Organic Boss Breath / Spirit Torrent (`arena.bossBeams` — replaces old flat 2D square-capped cyan bar!)
    if (arena.bossBeams && arena.bossBeams.length) {
      for (const bm of arena.bossBeams) {
        const owner = bm.owner || (arena.enemies || []).find(e => e && e.hp > 0 && e.isBoss);
        const es = (owner && enemySamples && enemySamples.get) ? enemySamples.get(owner) : null;
        const ox = es?.eyeWorld ? es.eyeWorld.x : ((owner ? owner.x + (owner.facing || 1) * 18 : bm.x));
        const oy = es?.eyeWorld ? (es.eyeWorld.y + 10) : ((owner ? owner.y - 42 : bm.y - 24));
        const ang = bm.t < 0 ? bm.startAng : bm.curAng;
        const [br, bg, bb] = hexToRgb(bm.color || "#ff6b6b");
        const ux = cos(ang), uy = sin(ang);
        const px = -uy, py = ux;

        if (bm.t < 0) {
          // Windup breath-gathering glow at boss jaw + short soft wisp (NO 390px ruler line!)
          const wProg = clamp(1 + bm.t / 0.55, 0, 1);
          const wLen = 42 + wProg * 48;
          gl.drawRibbon([
            { x: ox, y: oy, halfW: 3.5 + wProg * 4.5, r: br, g: bg, b: bb, a: 0.42 * wProg },
            { x: ox + ux * wLen * 0.55, y: oy + uy * wLen * 0.55, halfW: 5.0 * wProg, r: br, g: bg, b: bb, a: 0.28 * wProg },
            { x: ox + ux * wLen, y: oy + uy * wLen, halfW: 0.6, r: br, g: bg, b: bb, a: 0.0 }
          ], 1, "add");
          gl.pushLight(ox, oy, 95 + wProg * 65, br, bg, bb, 0.65 * wProg, 1.3);
        } else {
          // Active undulating organic beast-breath plume tapering cleanly at mouth & tip!
          const lifeU = clamp(bm.t / Math.max(0.1, bm.dur || 0.95), 0, 1);
          const fade = clamp(lifeU * 6.0, 0, 1) * clamp((1 - lifeU) * 4.5, 0, 1);
          if (fade > 0.02) {
            const len = (bm.len || 380) * (0.28 + 0.72 * Math.min(1, lifeU * 5.0));
            const outerPts = [];
            const corePts = [];
            const segs = 14;
            for (let k = 0; k <= segs; k++) {
              const u = k / segs;
              const d = u * len;
              const sway = sin(nowSec * 21.0 - u * 8.5) * (7.5 * u);
              const bx = ox + ux * d + px * sway;
              const by = oy + uy * d + py * sway;
              const env = sin(Math.pow(u, 0.62) * PI);
              const pulse = 1.0 + 0.16 * sin(nowSec * 28.0 - u * 11.0);
              outerPts.push({
                x: bx, y: by,
                halfW: Math.max(1.0, 2.5 + env * 15.5 * pulse),
                r: br, g: bg, b: bb,
                a: env * 0.62 * fade
              });
              corePts.push({
                x: bx, y: by,
                halfW: Math.max(0.5, 1.0 + env * 5.2),
                r: Math.min(1, br * 0.45 + 0.55), g: Math.min(1, bg * 0.45 + 0.55), b: Math.min(1, bb * 0.45 + 0.55),
                a: env * 0.66 * fade
              });
            }
            gl.drawRibbon(outerPts, 1, "add");
            gl.drawRibbon(corePts, 1, "add");
            gl.pushLight(ox, oy, 150, br, bg, bb, 0.75 * fade, 1.3);
            gl.pushLight(ox + ux * len * 0.65, oy + uy * len * 0.65, 195, br, bg, bb, 0.55 * fade, 1.2);
          }
        }
      }
    }

    // Giant Sword stance colossal blade (`巨阙镇岳`)
    const curStance = typeof SWORD_STANCES !== "undefined" ? SWORD_STANCES[arena.stanceIdx]?.id : "orbit";
    const chargingV = typeof duelControl !== "undefined" && duelControl.charging;
    const stunnedBoss = (arena.enemies || []).find(e => e.isBoss && e.state === "stun");
    if (curStance === "giant" && !chargingV && !stunnedBoss && arena.giantSword) {
      const gs = arena.giantSword;
      const tipY = gs.y - (gs.z || 0);
      gl.drawRibbon([
        { x: gs.x, y: tipY - 126, halfW: 5.5, r: 1.0, g: 0.84, b: 0.38, a: 0.72 },
        { x: gs.x, y: tipY - 46, halfW: 15.0, r: 1.0, g: 0.96, b: 0.82, a: 0.96 },
        { x: gs.x, y: tipY + 12, halfW: 2.0, r: 1.0, g: 0.88, b: 0.46, a: 0.98 }
      ], 0, "add");
      if ((gs.slamAlpha || 0) > 0.04) {
        drawArcRibbon(gl, gs.x, gs.y + 12, 118 * (1.2 - gs.slamAlpha * 0.3), 66 * (1.2 - gs.slamAlpha * 0.3), 0, PI * 2, 4.5 * gs.slamAlpha, 1.0, 0.88, 0.46, gs.slamAlpha * 0.88, 22, "add");
      }
      gl.pushLight(gs.x, tipY - 30, 165, 1.0, 0.86, 0.44, 0.65, 1.2);
    }

    // Hovering Spinning Saw Chakrams (`悬停剑轮`)
    for (const hc of (arena.hoverChakrams || [])) {
      const [cr, cg, cb] = hc.heavySaw ? [1.0, 0.38, 0.36] : hexToRgb(hc.color || "#d69eff");
      drawArcRibbon(gl, hc.x, hc.y + 4, hc.r * 0.94, hc.r * 0.58, 0, PI * 2, 3.6, cr, cg, cb, 0.80 * dim, 20, "add");
      const artK = gl.getTexture("vfx_chakram_wheel_spirit") ? "vfx_chakram_wheel_spirit" : (gl.getTexture("world_vfx_ink_dragon_slash") ? "world_vfx_ink_dragon_slash" : null);
      if (artK) {
        gl.drawSprite(artK, {
          x: hc.x, y: hc.y, w: hc.r * 1.75, h: hc.r * 1.08, px: 0.5, py: 0.5,
          rot: hc.rot || nowSec * 12, r: cr, g: cg, b: cb, a: 0.90 * dim, lit: 0.15, blend: "add"
        });
      }
      gl.pushLight(hc.x, hc.y, hc.r * 1.5, cr, cg, cb, 0.55 * dim, 1.1);
    }

    // Thunder Orbs (`紫霄雷球`)
    for (const to of (arena.thunderOrbs || [])) {
      const fade = clamp((to.life || 1) / 0.5, 0, 1);
      drawArcRibbon(gl, to.x, to.y, 26, 26, 0, PI * 2, 3.2, 0.82, 0.58, 1.0, 0.86 * fade, 14, "add");
      drawArcRibbon(gl, to.x, to.y, 12, 12, 0, PI * 2, 5.5, 0.96, 0.92, 1.0, 0.95 * fade, 10, "add");
      gl.pushLight(to.x, to.y, 130, 0.80, 0.56, 1.0, 0.68 * fade, 1.2);
    }

    // Sky Bolts (`九霄落雷柱`)
    for (const sb of (arena.skyBolts || [])) {
      const fade = clamp(1 - (sb.t || 0), 0, 1);
      if (fade < 0.03) continue;
      const [cr, cg, cb] = hexToRgb(sb.color || "#d69eff");
      const pts = [];
      for (let k = 0; k <= 7; k++) {
        const u = k / 7;
        const jit = (k === 0 || k === 7) ? 0 : sin(nowSec * 90 + k * 5.7 + sb.x) * 16;
        pts.push({
          x: sb.x + jit,
          y: sb.y - (1 - u) * 380,
          halfW: (4.5 + u * 6.5) * fade,
          r: cr, g: cg, b: cb, a: fade * 0.95
        });
      }
      gl.drawRibbon(pts, 1, "add");
      const corePts = pts.map(pt => ({ x: pt.x, y: pt.y, halfW: pt.halfW * 0.38, r: 1, g: 1, b: 0.98, a: fade }));
      gl.drawRibbon(corePts, 1, "add");
      drawArcRibbon(gl, sb.x, sb.y + 8, 52 * (1.2 - fade * 0.5), 29 * (1.2 - fade * 0.5), 0, PI * 2, 3.0 * fade, cr, cg, cb, fade * 0.85, 16, "add");
      gl.pushLight(sb.x, sb.y - 24, 210, cr, cg, cb, fade * 0.95, 1.4);
    }

    // Blink Streaks (`缩地瞬身剑痕`)
    for (const bs of (arena.blinkStreaks || [])) {
      const fade = clamp(1 - (bs.t || 0), 0, 1);
      if (fade < 0.03) continue;
      const [cr, cg, cb] = hexToRgb(bs.color || "#baf8f1");
      gl.drawRibbon([
        { x: bs.x1, y: bs.y1, halfW: 2.0 * fade, r: cr, g: cg, b: cb, a: fade * 0.4 },
        { x: (bs.x1 + bs.x2) * 0.5, y: (bs.y1 + bs.y2) * 0.5, halfW: 6.5 * fade, r: 0.96, g: 1.0, b: 1.0, a: fade },
        { x: bs.x2, y: bs.y2, halfW: 2.0 * fade, r: cr, g: cg, b: cb, a: fade * 0.85 }
      ], 1, "add");
    }

    // Meteor Plunge Bursts (`陨星坠劈冲击纹`)
    for (const mb of (arena.meteorBursts || [])) {
      const fade = clamp(1 - (mb.t || 0), 0, 1);
      if (fade < 0.03) continue;
      const rad = (mb.r || 168) * (1.1 + (mb.t || 0) * 0.55);
      if (gl.getTexture("world_vfx_sky_meteor_plunge")) {
        gl.drawSprite("world_vfx_sky_meteor_plunge", {
          x: mb.x, y: mb.y, w: rad * 1.9, h: rad * 1.15, px: 0.5, py: 0.5,
          rot: (mb.t || 0) * 1.4, a: 0.92 * fade, lit: 0.15, blend: "add"
        });
      } else {
        drawArcRibbon(gl, mb.x, mb.y, rad * 0.85, rad * 0.50, 0, PI * 2, 6 * fade, 1.0, 0.86, 0.44, fade * 0.9, 22, "add");
      }
      gl.pushLight(mb.x, mb.y, rad * 1.4, 1.0, 0.82, 0.42, fade * 0.9, 1.3);
    }

    // Blade Clash Tug-of-War Beams & Crossed Sword-Qi Sparks (`剑罡相交·拼刀角力`)
    if (arena.bladeClash) {
      const bc = arena.bladeClash;
      const p = arena.player;
      const foe = bc.foe;
      const ratio = clamp((bc.power || 50) / 100, 0.12, 0.88);
      const px0 = p ? p.x : bc.midX - 72, py0 = (p ? p.y : bc.midY) - 24;
      const fx0 = foe ? foe.x : bc.midX + 72, fy0 = (foe ? foe.y : bc.midY) - 24;
      const cx = px0 + (fx0 - px0) * ratio;
      const cy = py0 + (fy0 - py0) * ratio;
      const pulse = 1.0 + sin(nowSec * 34) * 0.14;
      // Player azure-gold sword beam vs Enemy crimson-gold beam pushing dynamically!
      gl.drawRibbon([
        { x: px0, y: py0, halfW: 3.5, r: 0.42, g: 0.98, b: 0.90, a: 0.75 },
        { x: cx, y: cy, halfW: 11.5 * pulse, r: 1.0, g: 0.94, b: 0.68, a: 0.98 }
      ], 0, "add");
      gl.drawRibbon([
        { x: fx0, y: fy0, halfW: 3.5, r: 1.0, g: 0.36, b: 0.28, a: 0.75 },
        { x: cx, y: cy, halfW: 11.5 * pulse, r: 1.0, g: 0.74, b: 0.38, a: 0.98 }
      ], 0, "add");
      if (gl.getTexture("world_vfx_blade_clash_sparks")) {
        gl.drawSprite("world_vfx_blade_clash_sparks", {
          x: cx, y: cy, w: 220 * pulse, h: 220 * pulse, px: 0.5, py: 0.5,
          rot: sin(nowSec * 22) * 0.24, a: 0.96, lit: 0.1, blend: "add"
        });
      }
      gl.pushLight(cx, cy, 240, 1.0, 0.86, 0.44, 0.98, 1.5);
    }

    // Warship Orbital Bombardment (`凌霄仙舟`)
    if (arena.warshipStrike && arena.warshipStrike.active) {
      const ws = arena.warshipStrike;
      const tx = ws.tx || (arena.player ? arena.player.x + 160 : 720);
      const ty = ws.ty || (arena.player ? arena.player.y : 450);
      const pulse = 0.75 + 0.25 * sin(nowSec * 28);
      gl.drawRibbon([
        { x: tx - 90, y: ty - 480, halfW: 18 * pulse, r: 1.0, g: 0.84, b: 0.42, a: 0.88 },
        { x: tx, y: ty, halfW: 28 * pulse, r: 1.0, g: 0.96, b: 0.84, a: 0.98 }
      ], 0, "add");
      drawArcRibbon(gl, tx, ty + 10, 125 * pulse, 70 * pulse, 0, PI * 2, 5.5, 1.0, 0.84, 0.42, 0.88, 22, "add");
      gl.pushLight(tx, ty, 280, 1.0, 0.86, 0.46, 0.95, 1.4);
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
    drawArcRibbon,
    drawGroundReactionsAndHazards,
    drawCloudFlightPass,
    drawForegroundCombatFx,
    hexToRgb
  };
})();

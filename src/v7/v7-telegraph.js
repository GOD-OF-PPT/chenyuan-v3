// ==================== V7.0 DIEGETIC TELEGRAPH ENGINE (ZERO CAD BOXES) ====================
// Permanently replaces old yellow rectangles, thick black borders, dashed rails, giant chevrons,
// giant "反/危/跃/擒" polygons, and repeated keycap boxes with organic, ground-integrated
// WebGL2 shaders + dynamic GPU point lights + crisp diegetic eye/blade glint stars!

const V7Telegraph = (() => {
  const { sin, cos, atan2, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  const PALETTES = {
    gold: { rgb: [1.00, 0.80, 0.34], light: [1.00, 0.78, 0.30], glint: [1.00, 0.94, 0.62], hex: "#ffd865" },
    red:  { rgb: [0.98, 0.28, 0.26], light: [1.00, 0.24, 0.22], glint: [1.00, 0.45, 0.42], hex: "#ff5c5c" },
    low:  { rgb: [0.28, 0.94, 0.84], light: [0.30, 0.95, 0.85], glint: [0.68, 1.00, 0.96], hex: "#4cf2dc" },
    grab: { rgb: [1.00, 0.56, 0.20], light: [1.00, 0.52, 0.18], glint: [1.00, 0.78, 0.40], hex: "#ff9a3c" }
  };

  function isAssistEnabled() {
    if (typeof a11ySettings === "undefined" || !a11ySettings) return false;
    return Boolean(a11ySettings.assistTelegraph || a11ySettings.highContrast);
  }

  // Pass 1 (GPU Ground Layer — beneath actors): renders natural wind/dust furrows,
  // stone fissures, and expanding shock-crests integrated into the wet arena floor.
  function drawFloorPass(gl, signals) {
    if (!gl || !gl.ready || !signals || !signals.length) return;
    const assist = isAssistEnabled() ? 1.0 : 0.0;

    for (const sig of signals) {
      const e = sig.e;
      const sh = sig.shape;
      if (!sh) continue;
      const pal = PALETTES[sig.kind] || PALETTES.gold;
      const prog = clamp(sig.progress || 0, 0, 1);
      const readyFlag = sig.ready ? 1.0 : 0.0;
      const alpha = (sig.primary ? 0.94 : 0.68);

      if (sh.shape === "rect" || sh.kind === "charge") {
        // mode=0 starts at origin (ox, oy) and spans (0..rx) x (-ry..+ry) along angle!
        const ang = Number.isFinite(sh.ang) ? sh.ang : (e && e.facing < 0 ? PI : 0);
        const len = Math.max(80, sh.len || 220);
        const halfW = Math.max(18, sh.halfW || 28);
        const ox = sh.x ?? (e ? e.x : 0);
        const oy = (sh.y ?? (e ? e.y : 0)) + (sh.originYOff || 12);
        gl.drawDiegeticFloor({
          mode: 0,
          x: ox,
          y: oy,
          rx: len + 18,
          ry: halfW * 1.18,
          angle: ang,
          progress: prog,
          readyFlag,
          assist,
          r: pal.rgb[0], g: pal.rgb[1], b: pal.rgb[2], a: alpha
        });
        gl.pushLight(
          ox + cos(ang) * (len * 0.22 * prog),
          oy + sin(ang) * (len * 0.22 * prog),
          150 + prog * 115,
          pal.light[0], pal.light[1], pal.light[2],
          0.40 + prog * 0.72, 1.3
        );
      } else if (sh.shape === "cone" || sh.kind === "cone" || sh.kind === "shot") {
        const ang = Number.isFinite(sh.ang) ? sh.ang : atan2((arena.player?.y || 0) - (e?.y || 0), (arena.player?.x || 0) - (e?.x || 0));
        const rad = Math.max(100, sh.r || sh.len || 240);
        const ox = sh.x ?? (e ? e.x : 0);
        const oy = (sh.y ?? (e ? e.y : 0)) + (sh.originYOff || 10);
        gl.drawDiegeticFloor({
          mode: 1,
          x: ox,
          y: oy,
          rx: rad,
          ry: rad * 0.72,
          angle: ang,
          progress: prog,
          readyFlag,
          assist,
          r: pal.rgb[0], g: pal.rgb[1], b: pal.rgb[2], a: alpha,
          spread: sh.spread || 0.56
        });
        gl.pushLight(ox, oy, 140 + prog * 100, pal.light[0], pal.light[1], pal.light[2], 0.38 + prog * 0.65, 1.2);
      } else {
        // mode=2: radial slam / grab / low fissure sweep / expanding shockwave ring
        const ox = sh.x ?? (e ? e.x : 0);
        const oy = (sh.y ?? (e ? e.y : 0)) + (sh.originYOff || 12);
        const rad = Math.max(58, sh.r || 125);
        const ellY = sh.ellY || 0.56;
        const isSweep = (sig.source === "sweep" || sig.kind === "low") ? 1.0 : 0.0;
        const liveRatio = sh.liveR ? clamp(sh.liveR / Math.max(1, rad), 0.04, 1.0) : prog;
        gl.drawDiegeticFloor({
          mode: 2,
          x: ox,
          y: oy,
          rx: rad,
          ry: rad * ellY,
          angle: 0,
          progress: prog,
          readyFlag,
          assist,
          r: pal.rgb[0], g: pal.rgb[1], b: pal.rgb[2], a: alpha,
          liveRatio,
          aspectY: ellY,
          isSweep
        });
        gl.pushLight(ox, oy, rad * (0.95 + prog * 0.55), pal.light[0], pal.light[1], pal.light[2], 0.42 + prog * 0.76, 1.3);
      }
    }
  }

  // Pass 2 (GPU Foreground Layer — right over enemies' eyes/weapons):
  // Draws a razor-sharp calligraphic 4-point star glint on the beast's actual eye or weapon
  // right as the parry / dodge window opens — pure diegetic Sekiro/Nine-Sols combat reading!
  function drawGlintPass(gl, signals, enemySamples, nowSec) {
    if (!gl || !gl.ready || !signals || !signals.length) return;
    for (const sig of signals) {
      if (sig.source !== "enemy" || !sig.e) continue;
      const prog = clamp(sig.progress || 0, 0, 1);
      if (prog < 0.48 && !sig.ready) continue;
      const sample = enemySamples.get(sig.e);
      const gx = sample?.eyeWorld ? sample.eyeWorld.x : (sig.e.x + (sig.e.facing || 1) * 24);
      const gy = sample?.eyeWorld ? sample.eyeWorld.y : (sig.e.y - 34);
      const pal = PALETTES[sig.kind] || PALETTES.gold;
      const peak = sig.ready ? 1.0 : clamp((prog - 0.48) / 0.52, 0, 1);
      const pulse = 0.86 + 0.24 * sin(nowSec * 32.0);
      const majorLen = (sig.ready ? 56 : 32) * peak * pulse;
      const minorLen = majorLen * 0.48;
      const [gr, gg, gb] = pal.glint;

      gl.drawRibbon([
        { x: gx - majorLen, y: gy, halfW: 0.6, r: gr, g: gg, b: gb, a: 0.0 },
        { x: gx, y: gy, halfW: sig.ready ? 6.5 : 3.8, r: gr, g: gg, b: gb, a: 0.95 * peak },
        { x: gx + majorLen, y: gy, halfW: 0.6, r: gr, g: gg, b: gb, a: 0.0 }
      ], 0, "add");

      gl.drawRibbon([
        { x: gx, y: gy - minorLen, halfW: 0.6, r: gr, g: gg, b: gb, a: 0.0 },
        { x: gx, y: gy, halfW: sig.ready ? 5.2 : 3.0, r: gr, g: gg, b: gb, a: 0.88 * peak },
        { x: gx, y: gy + minorLen, halfW: 0.6, r: gr, g: gg, b: gb, a: 0.0 }
      ], 0, "add");

      gl.pushLight(gx, gy, 105 + peak * 65, pal.light[0], pal.light[1], pal.light[2], 0.82 * peak, 1.5);
    }
  }

  // Player Spirit Aim Floor Preview (replaces CAD boxes for Crane wind-lane & Carp vortex!)
  function drawPlayerAimPass(gl) {
    if (!gl || !gl.ready || typeof duelControl === "undefined" || !duelControl.holdingRight) return;
    if (typeof rainSpirits === "undefined" || !rainSpirits.ready || !rainSpirits.ready()) return;
    if (!duelControl.spiritAimed) return;
    const dest = rainSpirits.destination ? rainSpirits.destination(false) : null;
    if (!dest) return;
    const assist = isAssistEnabled() ? 1.0 : 0.0;

    if (dest.k === "crane") {
      // mode=3: flowing celadon wind corridor starting at dest.x, dest.y!
      gl.drawDiegeticFloor({
        mode: 3,
        x: dest.x,
        y: dest.y,
        rx: dest.distance,
        ry: dest.r,
        angle: dest.angle,
        progress: 0.68,
        readyFlag: 0.4,
        assist,
        r: 0.44, g: 0.96, b: 0.92, a: 0.82
      });
      gl.pushLight(dest.tx, dest.ty, 145, 0.40, 0.95, 0.92, 0.42, 1.1);
    } else {
      // mode=2: swirling crimson-gold koi water ripple
      gl.drawDiegeticFloor({
        mode: 2,
        x: dest.tx,
        y: dest.ty,
        rx: dest.r,
        ry: dest.r * 0.62,
        angle: 0,
        progress: 0.58,
        readyFlag: 0.35,
        assist,
        r: 1.0, g: 0.58, b: 0.30, a: 0.86,
        isSweep: 0.0
      });
      gl.pushLight(dest.tx, dest.ty, 165, 1.0, 0.56, 0.28, 0.46, 1.1);
    }
  }

  // Minimal 2D Canvas Overlay — ONLY renders off-screen crescent needles + Assist/First-Time whisper!
  function drawAssistOverlay2D(ctx2d, signals, worldTransform, w, h) {
    if (!ctx2d || !signals || !signals.length) return;
    const assist = isAssistEnabled();
    const firstHint = Boolean(typeof game !== "undefined" && game && !game._v7CounterSeen && !arena.sanctumMode);

    // Subtle offscreen edge crescent (8px, never giant yellow arrows)
    for (const sig of signals) {
      if (!sig.e) continue;
      const pt = worldTransform ? worldTransform.transformPoint({ x: sig.e.x, y: sig.e.y - 20 }) : { x: sig.e.x, y: sig.e.y - 20 };
      if (pt.x < 18 || pt.x > w - 18 || pt.y < 18 || pt.y > h - 18) {
        const pal = PALETTES[sig.kind] || PALETTES.gold;
        const ex = clamp(pt.x, 22, w - 22);
        const ey = clamp(pt.y, 22, h - 22);
        const ang = atan2(pt.y - h * 0.5, pt.x - w * 0.5);
        ctx2d.save();
        ctx2d.translate(ex, ey);
        ctx2d.rotate(ang);
        ctx2d.fillStyle = pal.hex;
        ctx2d.globalAlpha = 0.85;
        ctx2d.beginPath();
        ctx2d.moveTo(10, 0);
        ctx2d.lineTo(-6, -6);
        ctx2d.lineTo(-2, 0);
        ctx2d.lineTo(-6, 6);
        ctx2d.closePath();
        ctx2d.fill();
        ctx2d.restore();
      }
    }

    if (!assist && !firstHint) return;
    const primary = signals.find(s => s.primary) || signals[0];
    if (!primary || !primary.e) return;
    const pal = PALETTES[primary.kind] || PALETTES.gold;

    ctx2d.save();
    const label = primary.kind === "gold" ? `${primary.key || "空格"} · 识破`
      : primary.kind === "red" ? `${primary.key || "空格"} · 疾闪`
      : primary.kind === "low" ? `${primary.key || "Z"} · 跃破`
      : `${primary.key || "右键"} · 截击`;
    const pt = worldTransform
      ? worldTransform.transformPoint({ x: primary.e.x, y: primary.e.y - (primary.e.r || 28) - 72 })
      : { x: primary.e.x, y: primary.e.y - 95 };
    const tx = clamp(pt.x, 90, w - 90);
    const ty = clamp(pt.y, 76, h - 120);
    ctx2d.font = '600 12px "Noto Serif SC", "Songti SC", serif';
    const tw = ctx2d.measureText(label).width;
    ctx2d.fillStyle = "rgba(8, 16, 22, 0.72)";
    ctx2d.strokeStyle = pal.hex;
    ctx2d.lineWidth = 1.1;
    ctx2d.beginPath();
    if (ctx2d.roundRect) ctx2d.roundRect(tx - tw * 0.5 - 10, ty - 11, tw + 20, 22, 4);
    else ctx2d.rect(tx - tw * 0.5 - 10, ty - 11, tw + 20, 22);
    ctx2d.fill();
    ctx2d.stroke();
    ctx2d.fillStyle = primary.ready ? "#fffaf0" : pal.hex;
    ctx2d.textAlign = "center";
    ctx2d.textBaseline = "middle";
    ctx2d.fillText(label, tx, ty + 0.5);
    ctx2d.restore();
  }

  return {
    isAssistEnabled,
    drawFloorPass,
    drawGlintPass,
    drawPlayerAimPass,
    drawAssistOverlay2D
  };
})();

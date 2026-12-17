// ==================== V7.0 ACTION COMBAT FEEL, HIT-SYNC & SPRING CAMERA ====================
// Unifies crisp physical anticipation/windup -> active hit-frame -> follow-through -> cancel
// windows while preserving 0ms instant input responsiveness, directional enemy recoil,
// radial GPU shockwaves on heavy/parry impacts, and context-aware dynamic battle camera framing.

const V7CombatFeel = (() => {
  const { sin, cos, atan2, hypot, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  // Pending windup-synced hit deliveries (allows input to respond at 0ms while hitbox fires
  // right when Gu Changqing's blade crosses the active strike keyframe — zero disconnect!)
  const pendingStrikes = [];

  // Smooth spring-damped combat camera framing state
  const cam = {
    x: 0,
    y: 0,
    zoom: 1.0,
    vx: 0,
    vy: 0,
    vZoom: 0
  };

  function clearPending() {
    pendingStrikes.length = 0;
  }

  // Schedule a short physical windup (`delaySec`, e.g. 0.032s light / 0.068s heavy) that fires
  // its exact damage & smear callback on the blade apex frame, OR cancels cleanly on dodge/hurt!
  function scheduleSyncedStrike(delaySec, onImpact, meta = {}) {
    if (delaySec <= 0.005 || (typeof arena !== "undefined" && arena.instantHitCompat)) {
      if (typeof onImpact === "function") onImpact();
      return;
    }
    pendingStrikes.push({
      delay: delaySec,
      elapsed: 0,
      onImpact,
      cancelled: false,
      epoch: typeof arena !== "undefined" ? arena.stageEpoch : 0,
      ...meta
    });
  }

  function cancelPending(reason = "dodge") {
    for (const s of pendingStrikes) {
      if (!s.uncancellable) s.cancelled = true;
    }
  }

  function step(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    const curEpoch = typeof arena !== "undefined" ? arena.stageEpoch : 0;
    for (let i = pendingStrikes.length - 1; i >= 0; i--) {
      const s = pendingStrikes[i];
      if (s.cancelled || s.epoch !== curEpoch) {
        pendingStrikes.splice(i, 1);
        continue;
      }
      s.elapsed += safeDt;
      if (s.elapsed >= s.delay) {
        pendingStrikes.splice(i, 1);
        try {
          if (typeof s.onImpact === "function") s.onImpact();
        } catch (err) {
          console.error("[V7CombatFeel] strike impact error:", err);
        }
      }
    }
  }

  // Trigger unified physical & visual impact punch (hit-stop, directional recoil, GPU shockwave, smear)
  function triggerImpactFeedback(opts = {}) {
    if (typeof arena === "undefined" || !arena) return;
    const weight = opts.weight || 1; // 1 = light, 2 = medium/heavy, 3 = break/parry/exec
    const x = opts.x ?? (arena.player ? arena.player.x : 720);
    const y = opts.y ?? (arena.player ? arena.player.y : 450);

    // Subtle crisp hit-stop freeze
    const hs = weight >= 3 ? 0.062 : weight >= 2 ? 0.038 : 0.022;
    arena.hitStop = Math.max(arena.hitStop || 0, hs);

    // Trigger WebGL2 radial space-warp shockwave on heavy hits, parries, and breaks!
    if (weight >= 2 && typeof V7GL !== "undefined" && V7GL.ready && !(typeof isReducedMotionActive === "function" && isReducedMotionActive())) {
      V7GL.triggerShockwave(x, y, weight >= 3 ? 1.15 : 0.62, weight >= 3 ? 0.56 : 0.36);
    }

    // Mark first counter completed so onboarding whisper naturally retires for experienced players
    if (opts.counterSuccess && typeof game !== "undefined" && game) {
      game._v7CounterSeen = true;
    }
  }

  // V8.0 True 2.5D Scrollable Spring Camera (2400x1400 Sanctum / 1960-2360x1180-1300 Battle Rooms)
  // Computes exact world-to-viewport camera offset (`tx`, `ty`, `scale`) matching both V7GL.setCamera
  // and 2D ctx.transform (`sx = (wx - w/2) * scale + w/2 + tx`) while clamping viewport edges inside [0..worldW].
  function computeClampedCamTarget(w, h, lookX, lookY, scale) {
    const bounds = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds)
      ? V8StageSpace.getWorldBounds()
      : { w, h, isViewportLocked: true };
    if (bounds.isViewportLocked) {
      return { tx: 0, ty: 0, scale: 1.0 };
    }
    const s = scale || 1.0;
    const rawTx = (w * 0.5 - lookX) * s;
    const rawTy = (h * 0.5 - lookY) * s;

    const maxTx = (w * 0.5) * (s - 1);
    const minTx = w * 0.5 - (bounds.w - w * 0.5) * s;
    const maxTy = (h * 0.5) * (s - 1);
    const minTy = h * 0.5 - (bounds.h - h * 0.5) * s;

    const tx = minTx <= maxTx ? clamp(rawTx, minTx, maxTx) : (minTx + maxTx) * 0.5;
    const ty = minTy <= maxTy ? clamp(rawTy, minTy, maxTy) : (minTy + maxTy) * 0.5;
    return { tx, ty, scale: s };
  }

  function snapCameraToPlayer(w, h) {
    if (typeof arena === "undefined" || !arena || !arena.player) return;
    const vw = w || (typeof document !== "undefined" && document.getElementById("fx-canvas")?.width) || 1440;
    const vh = h || (typeof document !== "undefined" && document.getElementById("fx-canvas")?.height) || 900;
    const t = computeClampedCamTarget(vw, vh, arena.player.x, arena.player.y, 1.0);
    cam.x = t.tx;
    cam.y = t.ty;
    cam.zoom = t.scale;
  }

  function solveCamera(w, h, dt) {
    if (typeof arena === "undefined" || !arena || !arena.player) {
      return { x: 0, y: 0, scale: 1 };
    }
    const p = arena.player;
    const rm = typeof isReducedMotionActive === "function" && isReducedMotionActive();
    const bounds = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds)
      ? V8StageSpace.getWorldBounds()
      : { w, h, isViewportLocked: true };
    if (bounds.isViewportLocked) {
      cam.x = 0; cam.y = 0; cam.zoom = 1.0;
      return { x: 0, y: 0, scale: 1.0 };
    }

    let targetZoom = 1.0;
    let lookX = p.x;
    let lookY = p.y;

    if (!rm) {
      if (arena.sanctumMode && !(typeof swordRoom !== "undefined" && swordRoom.active)) {
        targetZoom = 1.0;
        // Smooth courtyard tracking with subtle pointer lead for comfortable exploration
        const ptrLeadX = (typeof pointer !== "undefined" && Number.isFinite(pointer.x)) ? clamp((pointer.x - p.x) * 0.08, -75, 75) : 0;
        const ptrLeadY = (typeof pointer !== "undefined" && Number.isFinite(pointer.y)) ? clamp((pointer.y - p.y) * 0.06, -45, 45) : 0;
        lookX = p.x + ptrLeadX;
        lookY = p.y + ptrLeadY;
      } else if (arena.enemies && arena.enemies.length > 0) {
        const boss = arena.enemies.find(e => e.hp > 0 && (e.isBoss || e.isTitan));
        if (boss) {
          targetZoom = boss.isTitan ? 0.92 : 0.96;
          lookX = p.x * 0.64 + boss.x * 0.36;
          lookY = p.y * 0.66 + boss.y * 0.34;
        } else {
          let sx = 0, sy = 0, cnt = 0;
          for (const e of arena.enemies) {
            if (e.hp <= 0 || e.isTreasure) continue;
            const d = hypot(e.x - p.x, e.y - p.y);
            if (d < 540) { sx += e.x; sy += e.y; cnt++; }
          }
          if (cnt > 0) {
            lookX = p.x * 0.74 + (sx / cnt) * 0.26;
            lookY = p.y * 0.76 + (sy / cnt) * 0.24;
            targetZoom = cnt >= 4 ? 0.97 : 1.02;
          }
        }
      }
      // Execution / diegetic station focus zoom override
      if ((arena.camFocusT || 0) > 0 && Number.isFinite(arena.camFocusX)) {
        lookX = arena.camFocusX;
        lookY = arena.camFocusY;
        targetZoom = Math.max(targetZoom, arena.camZoom || 1.14);
      }
    }

    const tgt = computeClampedCamTarget(w, h, lookX, lookY, rm ? 1.0 : targetZoom);
    const k = Math.min(1, (dt || 0.016) * (rm ? 12.0 : 6.4));
    cam.x += (tgt.tx - cam.x) * k;
    cam.y += (tgt.ty - cam.y) * k;
    cam.zoom += (tgt.scale - cam.zoom) * Math.min(1, (dt || 0.016) * 4.8);

    return {
      x: cam.x,
      y: cam.y,
      scale: cam.zoom
    };
  }

  return {
    scheduleSyncedStrike,
    cancelPending,
    clearPending,
    step,
    triggerImpactFeedback,
    snapCameraToPlayer,
    solveCamera
  };
})();

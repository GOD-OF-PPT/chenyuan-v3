// ==================== V7.0 TACTICAL PACK AI DIRECTOR ====================
// Solves enemy pile-ups, simultaneous unreadable attack spam, and mindless linear sliding.
// Assigns each non-boss enemy a dynamic encircling flank slot around the player, applies smooth
// anti-clump separation forces, and coordinates an Attack Token Budget so pack battles feel
// rhythmic, legible, and deadly (like Hades / Sekiro / Ghost of Tsushima wolf packs).

const V7AIDirector = (() => {
  const { sin, cos, atan2, hypot, PI } = Math;

  let globalAttackStagger = 0;
  let lastEpoch = -1;

  function maxConcurrentAttackers() {
    if (typeof arena === "undefined" || !arena) return 1;
    if (arena.sanctumMode) return 1;
    // Prologue Qinglan Temple 3-wolf pack & early rooms: strictly 1 attacker at a time for razor-clean reading!
    if ((arena.stageIdx || 0) <= 0 || arena.rescueActive) return 1;
    if (arena.enemies.some(e => e.hp > 0 && e.isBoss)) return 2;
    return arena.enemies.length >= 5 ? 2 : 1;
  }

  // Called once per frame inside `stepArena` before the enemy AI loop
  function step(dt, w, h) {
    if (typeof arena === "undefined" || !arena || !arena.player || !arena.enemies || !arena.enemies.length) return;
    if (lastEpoch !== arena.stageEpoch) {
      lastEpoch = arena.stageEpoch;
      globalAttackStagger = 0.25;
    }
    globalAttackStagger = Math.max(0, globalAttackStagger - dt);

    const p = arena.player;
    const live = arena.enemies.filter(e => e && e.hp > 0 && !e.isTreasure && !e.isDummy && !e.isTitan);
    if (!live.length) return;

    // 1. Count currently active attackers (windup / lunge / flankTelegraph)
    let activeAttackers = 0;
    for (const e of live) {
      if (e.state === "windup" || e.state === "lunge" || (e.flankTelegraph || 0) > 0) {
        activeAttackers++;
        e._v7HasToken = true;
      } else {
        e._v7HasToken = false;
      }
    }

    // 2. V7.3 3-Role Tactical Positioning + evenly-spaced radial encircling slots
    const flankers = live.filter(e => !e.isBoss);
    flankers.sort((a, b) => atan2(a.y - p.y, a.x - p.x) - atan2(b.y - p.y, b.x - p.x));
    const n = flankers.length;
    const baseAngle = n ? atan2(flankers[0].y - p.y, flankers[0].x - p.x) : 0;
    const chanters = flankers.filter(e => e.tacticalRole === "hex_chanter" || e.attackType === "shot");
    const chanterMeanAngle = chanters.length
      ? atan2(
          chanters.reduce((acc, c) => acc + (c.y - p.y), 0) / chanters.length,
          chanters.reduce((acc, c) => acc + (c.x - p.x), 0) / chanters.length
        )
      : 0;

    for (let i = 0; i < n; i++) {
      const e = flankers[i];
      if (e._v7FlankSeed === undefined) e._v7FlankSeed = (i % 2 === 0 ? 1 : -1);
      const orbitDrift = e.state === "chase" ? sin((performance.now() * 0.0012) + i * 2.1) * 0.34 * e._v7FlankSeed : 0;
      const isRanged = e.tacticalRole === "hex_chanter" || e.attackType === "shot";

      if (e.tacticalRole === "shield_vanguard" && chanters.length > 0) {
        // Shield vanguard intercepts the sightline between player and nearest caster at 44% distance (min 135px)
        let nearestC = chanters[0], bestD = Infinity;
        for (const c of chanters) {
          const d = hypot(c.x - e.x, c.y - e.y);
          if (d < bestD) { bestD = d; nearestC = c; }
        }
        const vx = nearestC.x - p.x, vy = nearestC.y - p.y;
        const vd = hypot(vx, vy) || 1;
        const guardDist = Math.max(135, Math.min(205, vd * 0.44));
        e._v7SlotX = p.x + (vx / vd) * guardDist;
        e._v7SlotY = p.y + (vy / vd) * guardDist;
      } else if (isRanged) {
        // Multiple ranged casters spread >= 0.72 rad apart at 285-315px radius so projectiles form readable crossfires
        const cIdx = chanters.indexOf(e);
        const offsetIdx = cIdx - (chanters.length - 1) * 0.5;
        const targetAngle = chanterMeanAngle + offsetIdx * 0.74 + orbitDrift * 0.35;
        const idealR = 295 + (cIdx % 2) * 18;
        e._v7SlotX = p.x + cos(targetAngle) * idealR;
        e._v7SlotY = p.y + sin(targetAngle) * idealR * 0.68;
      } else if (e.tacticalRole === "flank_assassin") {
        // Flank assassins bias toward the player's rear arc to punish tunnel vision
        const rearAngle = ((p.facing || 1) >= 0 ? PI : 0) + e._v7FlankSeed * 0.48 + orbitDrift * 0.45;
        e._v7SlotX = p.x + cos(rearAngle) * 175;
        e._v7SlotY = p.y + sin(rearAngle) * 175 * 0.68;
      } else {
        const targetAngle = baseAngle + (i * PI * 2) / Math.max(1, n) + orbitDrift;
        const idealR = e.id === "wolf" ? 195 : 165;
        e._v7SlotX = p.x + cos(targetAngle) * idealR;
        e._v7SlotY = p.y + sin(targetAngle) * idealR * 0.68;
      }

      if (typeof clampToPlaza === "function") {
        const cl = clampToPlaza(e._v7SlotX, e._v7SlotY, w || 1440, h || 900);
        e._v7SlotX = cl.x;
        e._v7SlotY = cl.y;
      }
    }

    // 3. Soft anti-clump separation between non-boss enemies so silhouettes never merge into 1 blob
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      if (a.state === "lunge" || a.isBoss) continue;
      let pushX = 0, pushY = 0;
      for (let j = 0; j < live.length; j++) {
        if (i === j) continue;
        const b = live[j];
        const dx = a.x - b.x, dy = (a.y - b.y) / 0.65;
        const d = hypot(dx, dy);
        const minSep = (a.r || 28) + (b.r || 28) + 42;
        if (d > 0.1 && d < minSep) {
          const force = (minSep - d) / minSep;
          pushX += (dx / d) * force * 115;
          pushY += (dy / d) * force * 75;
        }
      }
      if (pushX !== 0 || pushY !== 0) {
        a.x += pushX * dt;
        a.y += pushY * dt;
      }
    }

    // 4. Grant Attack Tokens cleanly to the best-positioned ready candidate
    const cap = maxConcurrentAttackers();
    if (activeAttackers < cap && globalAttackStagger <= 0) {
      let best = null, bestScore = -Infinity;
      for (const e of live) {
        if (e.state !== "chase" || e._v7HasToken) continue;
        const dist = hypot(p.x - e.x, p.y - e.y);
        const maxRange = (e.attackType === "shot" || e.vanguard) ? 430 : 295;
        if (dist > maxRange) continue;
        // Prefer bosses, then enemies whose attack timer is most overdue, then clean striking range
        const score = (e.isBoss ? 500 : 0) + (-(e.timer || 0) * 80) - Math.abs(dist - 190) * 0.45;
        if (score > bestScore) {
          bestScore = score;
          best = e;
        }
      }
      if (best) {
        best._v7TokenGranted = true;
      }
    }
  }

  // Returns true if enemy `e` is allowed to enter `windup` right now
  function canEnterWindup(e) {
    if (!e) return true;
    if (e.isBoss || e.isDummy || e.isTitan || e.vanguard) return true;
    if (typeof arena === "undefined" || !arena.enemies) return true;
    const cap = maxConcurrentAttackers();
    let busy = 0;
    for (const o of arena.enemies) {
      if (o !== e && o.hp > 0 && !o.isDummy && (o.state === "windup" || o.state === "lunge")) {
        busy++;
      }
    }
    if (busy >= cap || globalAttackStagger > 0) return false;
    return true;
  }

  function onWindupStarted(e) {
    if (!e) return;
    e._v7HasToken = true;
    e._v7TokenGranted = false;
    // Brief breath before a second pack mate can simultaneously telegraph
    globalAttackStagger = Math.max(globalAttackStagger, (arena && arena.stageIdx === 0) ? 0.62 : 0.36);
  }

  // Computes flanking movement vector during `chase` so non-attackers circle cleanly instead of stacking
  function getChaseTarget(e, p) {
    if (!e || !p || e.isBoss || e.isDummy) {
      return { x: p.x, y: p.y, stalking: false };
    }
    const dist = hypot(p.x - e.x, p.y - e.y);
    if (e.tacticalRole === "hex_chanter" || e.attackType === "shot") {
      if (dist < 210 && Number.isFinite(e._v7SlotX) && Number.isFinite(e._v7SlotY)) {
        return { x: e._v7SlotX, y: e._v7SlotY, stalking: true };
      }
      return { x: p.x, y: p.y, stalking: false };
    }
    if (e._v7TokenGranted) {
      return { x: p.x, y: p.y, stalking: false };
    }
    // If another packmate is currently winding up / lunging, hold our flank/guard slot cleanly!
    const holdingFlank = !canEnterWindup(e) || (e.timer > 0.32 && dist < 245) || (e.tacticalRole === "shield_vanguard" && dist > 155);
    if (holdingFlank && Number.isFinite(e._v7SlotX) && Number.isFinite(e._v7SlotY)) {
      return { x: e._v7SlotX, y: e._v7SlotY, stalking: true };
    }
    return { x: p.x, y: p.y, stalking: false };
  }

  return {
    step,
    canEnterWindup,
    onWindupStarted,
    getChaseTarget
  };
})();

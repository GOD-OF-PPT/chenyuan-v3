  // ==================== 7. COMBAT SKILLS, SYNERGIES & TAIXU DOMAIN ====================
  function pushBladeArc(x, y, ang, r, color, dir = 1, heavy = false, form = "arc") {
    arena.bladeArcs.push({ x, y, ang, r, color, dir, heavy, form, t: 0 });
    if (arena.bladeArcs.length > 14) arena.bladeArcs.shift();
  }

  // Keep the attack footprint, the soft lock and its presentation on the same origin.
  // Angles are screen-space radians. Width and direction are projected into the plaza
  // plane for melee. Sword waves and the charged volley travel in screen space.
  function bladeAim(x, y, lock = true) {
    const dx = pointer.x - x, dy = pointer.y - y;
    const angle = Math.hypot(dx, dy) < 4 ? (arena.player.facing < 0 ? Math.PI : 0) : Math.atan2(dy, dx);
    const target = lock ? acquireSoftLockTarget(x, y, angle) : null;
    if (!target || target.hp <= 0) return { angle, target: null };
    return { angle: Math.atan2(target.y - y, target.x - x), target };
  }

  function bladeAdvance(p, angle, amount) {
    if (amount <= 0) return;
    // V8.0 Motion-Driven Root-Motion Impulse (replaces 0ms coordinate teleport!):
    // 18% immediate foot-plant grip + 82% smooth decaying velocity surge over ~0.11s.
    const immediate = amount * 0.18;
    const impulse = amount * 0.82;
    const wb = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2200, h: 1300 };
    const dest = clampToPlaza(p.x + Math.cos(angle) * immediate, p.y + Math.sin(angle) * immediate, wb.w, wb.h);
    p.x = dest.x;
    p.y = dest.y;
    p.rootVx = (p.rootVx || 0) * 0.35 + Math.cos(angle) * impulse * 9.5;
    p.rootVy = (p.rootVy || 0) * 0.35 + Math.sin(angle) * impulse * 9.5;
  }

  function bladeFootprint(x, y, angle, reach, arc, shape = "arc", width = 0, center = shape === "impact" ? reach - width : reach) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const scale = Math.hypot(cos, sin / 0.71);
    const ux = cos / scale, uy = sin / (0.71 * scale);
    const endX = x + center * ux, endY = y + center * uy * 0.71;
    const touches = obj => {
      if (obj.hp <= 0) return false;
      const dx = obj.x - x, dy = (obj.y - y) / 0.71;
      const r = obj.r || 24;
      const forward = dx * ux + dy * uy;
      const side = Math.abs(dx * uy - dy * ux);
      if (shape === "thrust") return forward >= -r && forward <= reach + r && side <= width + r;
      if (shape === "impact") return Math.hypot(dx - center * ux, dy - center * uy) <= width + r;
      const distance = Math.hypot(dx, dy);
      if (distance > reach + r) return false;
      if (arc === Math.PI || distance <= r) return true;
      return Math.atan2(side, forward) <= arc + Math.asin(r / distance);
    };
    const foes = arena.enemies.filter(touches);
    const props = arena.props.filter(pr => pr.destructible && touches(pr));
    return { x, y, angle, reach, arc, shape, width, endX, endY, foes, props, contact: foes.length + props.length > 0 };
  }

  function emitBladeSwing(zone, step, weapon, heavy, air, duration, move, isFollowup = false, source = "player") {
    const { x, y, angle, reach, arc, shape, width, endX, endY, contact } = zone;
    const z = air ? arena.player.z || 0 : 0;
    const arcAngle = Math.atan2(Math.sin(angle) / 0.71, Math.cos(angle));
    const useV7Gl = typeof V7Renderer !== "undefined" && V7Renderer.ready;
    if (!useV7Gl) {
      bladeShow.emit("swing", {x, y: y - z, angle:arcAngle, step, weapon, heavy, air, reach, duration,
        move, endX, endY: endY - z, contact, arc, shape, width, isFollowup: Boolean(isFollowup), source});
    }
    // V9.0.1 Blade-Hugging Sword-Qi Smear: aligns strictly to active weapon swing plane (never a detached vertical bracket!)
    if (typeof V7Vfx !== "undefined") {
      const pFace = (arena.player && arena.player.facing) || (Math.cos(angle) >= 0 ? 1 : -1);
      const smearColor = heavy ? "#ffb84d"
        : (weapon === "chakram") ? "#d69eff"
        : (weapon === "spear") ? "#ffe89e"
        : (arena.stageElement === "frost") ? "#80ecff"
        : (arena.stageElement === "thunder") ? "#c792ff"
        : "#52ead2";
      const isAirThrust = Boolean(air && step === 0);
      const isBeat4Cleave = (!isAirThrust && (step === 3 || (heavy && shape === "impact")));
      const smearShape = (shape === "thrust" || isAirThrust) ? "thrust"
        : isBeat4Cleave ? "cleave"
        : (step === 2 ? "spin" : "arc");
      V7Vfx.pushSmear({
        x: isAirThrust ? (x + Math.cos(angle) * 22) : (x + pFace * 10),
        y: isAirThrust ? (y - 34 - z) : (y - 28 - z),
        ang: angle,
        radius: isAirThrust ? 74 : Math.min(82, Math.max(54, reach * 0.54)),
        span: smearShape === "spin" ? Math.PI * 1.55 : smearShape === "cleave" ? 1.32 : 1.72,
        dir: step === 1 ? -1 : 1,
        width: isAirThrust ? 16 : isBeat4Cleave ? 34 : step === 2 ? 24 : 20,
        shape: smearShape,
        color: smearColor,
        dur: isAirThrust ? 0.14 : Math.max(0.12, Math.min(0.19, (duration || 0.18) * 0.82)),
        heavy: Boolean(heavy || step === 3)
      });
    }
  }

  function bladeContactFeedback(zone, weight) {
    if (!zone.contact) return;
    const p = arena.player;
    const large = weight >= 3;
    const strength = large ? 3.6 : weight >= 2 ? 1.8 : 0.85;
    arena.hitStop = Math.max(arena.hitStop || 0, large ? 0.056 : weight >= 2 ? 0.036 : 0.025);
    if (!isReducedMotionActive()) {
      arena.camKickX = Math.cos(zone.angle) * strength;
      arena.camKickY = Math.sin(zone.angle) * strength * 0.75;
    }
    p.lean = p.facing * (large ? 0.17 : 0.08);
    GamepadSystem.rumble(large ? 0.54 : 0.21, large ? 0.40 : 0.12, large ? 86 : 42);
    if (typeof V7CombatFeel !== "undefined") {
      V7CombatFeel.triggerImpactFeedback({ weight: large ? 3 : (weight >= 2 ? 2 : 1), x: zone.endX, y: zone.endY });
    }
  }

  function addBladeMarks(e, amount) {
    e.swordMarks = Math.min(BLADE_RESPONSE.maxMarks, (e.swordMarks || 0) + amount);
  }

  // V8.0 Synergy-Triggered Flying Swords:
  // Keep orbiting swords calmly poised behind Gu Changqing during beats 1-3 so the primary blade
  // dominates visual feedback; unleash coordinated flying-sword bursts on Beat 4 finishers & Morph/Detonate/Volley!
  function sendCompanionBlades(p, target, step, forceBurst = false) {
    if (SWORD_STANCES[arena.stanceIdx].id !== "hunt" || !arena.swords.length) return;
    if (!forceBurst && step !== 3) return;
    if (target && !arena.enemies.includes(target) && target.kind !== "rough_jade") target = null;
    if (!target || target.hp <= 0) {
      let best = null, bestDist = 420;
      for (const e of arena.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestDist) { bestDist = d; best = e; }
      }
      target = best;
    }
    if (!target) {
      target = arena.props.find(pr => pr.kind === "rough_jade" && pr.hp > 0 &&
        Math.hypot(pr.x - pointer.x, pr.y - pointer.y) < pr.r + 36 && Math.hypot(pr.x - p.x, pr.y - p.y) < 300);
    }
    if (!target || target.hp <= 0) return;
    const count = arena.swords.length;
    let left = Math.min(game.school === "sword" ? 5 : 4, count);
    for (let i = 0; i < count && left > 0; i++) {
      const sw = arena.swords[i];
      if (sw.state !== "orbit") continue;
      Object.assign(sw, {
        state: "strike", target, isActiveSynergy: true, timer: 0.42, maxStrikeT: 0.42,
        curveSign: (i % 2 ? -1 : 1) * (0.65 + (i % 3) * 0.22), zDepth: 1
      });
      left--;
    }
  }

  function bladeWave(x, y, angle, kind, speed, radius, life, damage, posture, color, opts = {}) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    arena.projectiles.push({
      friendly: true, kind, x: x + cos * 26, y: y + sin * 26,
      vx: cos * speed, vy: sin * speed, ang: angle, r: radius, life,
      dmg: Math.round(damage), postureDmg: posture, color, addMark: 1,
      knock: 4, pierced: new Set(), ...opts
    });
  }

  function rewardGroundContact(p, st, step, weapon) {
    const mp = (game.loadout.mind === "talisman_calm" ? 6 : 3) + (step === 3 ? 3 : 0) +
      (game.loadout.relic === "cloud_mirror" ? 3 : 0);
    game.mp = Math.min(st.maxMp, (game.mp || 0) + Math.max(1, Math.round(mp * (st.schoolSpec?.mpRegenMult || 1))));
    if ((game.loadout.builder === "sword_guard" || game.loadout.builder === "talisman_build") && !(p.guardShieldCd > 0)) {
      p.guardShieldCd = 1.1;
      const shieldAmp = st.daoBonuses?.shieldMult || 1;
      p.shieldHp = Math.min(Math.round(st.maxHp * 0.24 * shieldAmp),
        (p.shieldHp || 0) + Math.max(3, Math.round(st.maxHp * 0.03 * shieldAmp)));
    }
    arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + (step === 3 ? 8 : 3.5));
    registerStyleAction(weapon === "sword" ? "light" : weapon, step === 3 ? 52 : 34);
    if (getActivePlayableSpec().id === "shen" && step % 2 === 1) {
      game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.035));
    }
    if (step === 3 && (game.loadout.finisher === "sword_echo" || game.loadout.finisher === "talisman_return")) {
      game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.06));
      game.mp = Math.min(st.maxMp, game.mp + 8);
    }
  }

  function fireManualSlash(fromClone = false, originX = null, originY = null, forcedStep = null) {
    if (!game) return;
    const p = arena.player;
    if (!fromClone && arena.cloudFlight?.active) {
      fireCloudSeaSwordBarrage();
      return;
    }
    if (!fromClone && (p.slashCd > 0 || p.plunging)) return;
    const st = getCombatStats(game);
    const zenMult = fromClone ? 1 : consumeZenEmpowerment();
    if (!fromClone && arena.astralForm?.active) {
      p.slashCd = Math.max(0.13, 0.22 / st.atkHaste);
      const { angle } = bladeAim(p.x, p.y);
      p.facing = Math.cos(angle) >= 0 ? 1 : -1;
      const af = arena.astralForm;
      const clashBoss = arena.enemies.find(e => e.hp > 0 && (e.isTitan || e.isBoss) && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 240);
      if (clashBoss && !af.clashTriggered && !arena.titanDualClash) {
        triggerTitanVsTitanClash(clashBoss);
        return;
      }
      const zone = bladeFootprint(p.x, p.y, angle, 305, Math.PI, "impact", 230, 100);
      if (typeof playerAction !== "undefined") {
        playerAction.commit({ moveId: "aspect_juque", moveName: "裂穹", form: "sword", posture: "xuanzhong", step: 3, aim: angle, duration: Math.max(0.24, p.slashCd) });
      }
      emitBladeSwing(zone, 3, "sword", true, false, p.slashCd, "裂穹", false, "player");
      Sound.slash(true, 3, "sword", p.x);
      if (zone.contact) {
        Sound.coreSeverBoom();
        addDecal(zone.endX, zone.endY + 14, angle, 96, "spider_crack");
      }
      for (const e of zone.foes) {
        if (e.hp <= 0) continue;
        addBladeMarks(e, 2);
        if (af.mode === "demonic") game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.05));
        damageEnemy(e, Math.round(st.atk * (af.mode === "demonic" ? 3.15 : 2.85)), true, 52, angle, 14, true);
      }
      for (const pr of zone.props) damageBattleProp(pr, st.atk * 2.85);
      bladeContactFeedback(zone, 3);
      return;
    }
    if (!fromClone) {
      const titan = arena.enemies.find(e => e.isTitan && e.titanCollapsed && !e.climbExecuted && !e.climbInProgress && e.hp > 0);
      if (titan && Math.hypot(titan.x - p.x, titan.y - p.y) < 340) {
        triggerTitanClimbFinisher(titan);
        return;
      }
      if ((p.z || 0) > 10) {
        fireAerialCut(p, st, zenMult);
        return;
      }
    }

    const step = fromClone ? (forcedStep ?? 0) : p.comboWindow > 0 ? (p.comboStep + 1) % 4 : 0;
    const beat = BLADE_STEPS[step];
    const seq = fromClone ? null : ensureCustomComboSeq(game);
    const modId = seq?.enabled ? seq.slots[step] : null;
    const weapon = fromClone ? "sword" : modId ? COMBO_SEQ_MODULES[modId].form : game.weaponForm || "sword";
    const heavy = !fromClone && arena.weaponPosture === "xuanzhong";
    const { angle, target } = bladeAim(originX ?? p.x, originY ?? p.y, !fromClone);
    const cos = Math.cos(angle), sin = Math.sin(angle);

    if (!fromClone) {
      if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
      const haste = Math.max(0.5, st.atkHaste) * (weapon === "chakram" ? 1.3 : 1);
      p.comboStep = step;
      p.slashCd = Math.max(0.12, beat.gap / haste);
      p.comboWindow = BLADE_RESPONSE.respite + Math.max(p.slashCd + 0.14, beat.link / Math.sqrt(haste));
      p.facing = cos >= 0 ? 1 : -1;
      setPlayerAnimState("light" + (step + 1), p.slashCd);
      if (typeof playerAction !== "undefined") {
        const moveIds = ["light1_xieyue", "light2_shuanglong", "light3_jianlun", "light4_luoxing"];
        playerAction.commit({
          moveId: moveIds[step] || "light1_xieyue",
          moveName: modId ? COMBO_SEQ_MODULES[modId].short : beat.name,
          form: weapon,
          posture: arena.weaponPosture || "qinglian",
          step,
          aim: angle,
          duration: p.slashCd
        });
      }
      if (heavy) p.hyperArmorTimer = Math.max(p.hyperArmorTimer || 0, 0.36);
      if (playtestTelemetry.firstAttackMs === null) {
        playtestTelemetry.firstAttackMs = Math.max(0, Date.now() - playtestTelemetry.sessionStartedAt);
        playtestTelemetry.firstAttackSec = Number((playtestTelemetry.firstAttackMs / 1000).toFixed(2));
      }
      if ((game.tutorialStep || 0) === 0 && !game.tutorialDismissed) {
        arena.tutSlashes = (arena.tutSlashes || 0) + 1;
        if (arena.tutSlashes >= 3) advanceOnboardingStep(0);
      }

      // A retreat input cancels the automatic approach. Never step through an enemy
      // or drag the player forward when swinging into empty space.
      if (target && !(p.dashTimer > 0)) {
        const twoP = Boolean(arena.coop2P && arena.coop2P.active);
        const mx = Number(!!(keysDown.KeyD || (!twoP && keysDown.ArrowRight))) - Number(!!(keysDown.KeyA || (!twoP && keysDown.ArrowLeft)));
        const my = Number(!!(keysDown.KeyS || (!twoP && keysDown.ArrowDown))) - Number(!!(keysDown.KeyW || (!twoP && keysDown.ArrowUp)));
        if (mx * cos + my * sin >= -0.35) {
          const gap = Math.hypot(target.x - p.x, target.y - p.y) - (target.r || 26) - (weapon === "spear" ? 74 : 30);
          bladeAdvance(p, angle, Math.min(gap, beat.stride * (heavy ? 0.74 : 1)));
        }
      }
    }

    const sx = originX ?? p.x, sy = originY ?? p.y;
    const makeZone = (ox, oy) => (weapon === "spear"
      ? step === 3 ? bladeFootprint(ox, oy, angle, 185, 110 * Math.PI / 180)
        : bladeFootprint(ox, oy, angle, 225, 0, "thrust", 34)
      : weapon === "chakram"
        ? bladeFootprint(ox, oy, angle, step >= 2 ? 219 : 156, Math.PI, "impact", step >= 2 ? 84 : 64)
        : step === 3 ? bladeFootprint(ox, oy, angle, beat.reach, beat.arc, "impact", 98, beat.reach * 0.57)
          : bladeFootprint(ox, oy, angle, beat.reach + (heavy ? 16 : 0), beat.arc));

    const previewZone = makeZone(sx, sy);
    if (!fromClone) {
      arena.currentDmgBucket = "combo_morph";
      Sound.slash(step >= 2 || heavy, step, weapon, sx);
      const move = modId ? COMBO_SEQ_MODULES[modId].short : beat.name;
      emitBladeSwing(previewZone, step, weapon, heavy, false, p.slashCd, move, false, "player");
    }

    const deliverSlashImpact = () => {
      if (!game || (!fromClone && game.hp <= 0)) return;
      const ox = originX !== null ? originX : p.x;
      const oy = originY !== null ? originY : p.y;
      const zone = makeZone(ox, oy);
      if (!fromClone) {
        if (heavy || step === 3) {
          const foe = zone.foes.find(e => e.grabWindup || (e.isBoss && e.state === "lunge"));
          if (foe && !arena.bladeClash) {
            startBladeClash(foe, !!foe.grabWindup);
            return;
          }
          spawnSpatialSwordRift(zone.endX, zone.endY, angle);
        }
        if (zone.contact) {
          rewardGroundContact(p, st, step, weapon);
          bladeContactFeedback(zone, step);
          if (step === 3) { Sound.clang(1.18, 0.11); Sound.drum(0.14); }
        }
        sendCompanionBlades(p, target, step);
        stampNextShanheMantra(ox + cos * 42, oy + sin * 24);
        if (step === 2 && hasPrimordialAwakening(game, "primordial_wave")) {
          bladeWave(ox, oy, angle, "crescent", 18, 96, 0.72, st.atk * 1.65, 30, "#ff9eff",
            { heavyPosture: true, knock: 9, addMark: 2 });
        }
        if (modId) {
          executeComboSequencerModule(modId, ox, oy, angle, st, false, null);
          enqueueSanqingEchoAction("seq_module", { step, modId, ang: angle });
          updateHud();
          return;
        }
        enqueueSanqingEchoAction("slash", { step, wForm: weapon, ang: angle });
      }

      const ksSlash = getKarmaState(game);
      const wanJian = isWanJianBuild(game), thunderB = isThunderBuild(game);
      let demonicAmp = 1;
      if (!fromClone && ksSlash.mode === "demonic" && zone.contact && game.hp > st.maxHp * 0.28) {
        game.hp = Math.max(Math.round(st.maxHp * 0.25), game.hp - Math.max(1, Math.round(game.hp * 0.015)));
        demonicAmp = 1.22;
      }
      const trail = game.cosmetics?.trailSkin;
      const color = fromClone ? "#f8e3ac" : heavy ? "#ffb84d"
        : (ksSlash.mode === "demonic" || trail === "crimson_flame") ? "#ff4d5e"
        : trail === "zixiao_thunder" ? "#d69eff"
        : trail === "taixu_prismatic" || wanJian ? "#ffe28a"
        : (arena.stageElement === "frost" || game.loadout.builder === "talisman_frost") ? "#80ecff"
        : thunderB ? "#d69eff" : "#4ad2b8";
      const surge = ((game.loadout.builder === "sword_surge" || game.loadout.builder === "talisman_ember") ? 1.24 : 1) * zenMult * demonicAmp;
      const shatter = ((game.loadout.finisher === "sword_shatter" || game.loadout.finisher === "talisman_rupture") ? 1.45 : 1) * zenMult;
      const playable = getActivePlayableSpec();
      const heroPower = playable.atkMult * (p.ravineBuffTimer > 0 ? 1.25 : 1) * (game.sectDefenseCleared ? 1.06 : 1);
      if (weapon === "spear") {
        const sweep = step === 3;
        for (const pr of zone.props) damageBattleProp(pr, st.atk * (sweep ? 2.1 : 1.85) * heroPower);
        for (const e of zone.foes) {
          if (e.hp <= 0) continue;
          if (!sweep && e.frontShieldHp > 0) {
            e.frontShieldHp = 0;
            Sound.shieldBreakSub();
            bladeShow.emit("shield_break", { x: e.x, y: e.y - 18 });
          }
          addBladeMarks(e, sweep ? 2 : 1);
          damageEnemy(e, Math.round(st.atk * (sweep ? 1.95 * shatter : 1.42 * surge) * heroPower),
            true, sweep ? 38 : 28, sweep ? Math.atan2(e.y - oy, e.x - ox) : angle, sweep ? 15 : 10, step >= 2 || heavy);
        }
      } else if (weapon === "chakram") {
        if (!arena.hoverChakrams) arena.hoverChakrams = [];
        const long = step >= 2;
        arena.hoverChakrams.push({
          x: zone.endX, y: zone.endY, r: zone.width, rot: angle,
          life: long ? 2.4 : 1.35, tickCd: 0.02,
          dmg: Math.round(st.atk * (long ? 0.68 : 0.52) * heroPower),
          color: long ? "#d69eff" : "#80ffea"
        });
        if (arena.hoverChakrams.length > 5) arena.hoverChakrams.shift();
      } else if (step <= 1) {
        const twin = step === 1;
        const radius = (hasLaw(game,"age_might") ? 60 : 44) + (heavy ? 16 : 0);
        const power = Math.round(st.atk * (fromClone ? twin ? 0.55 : 0.65 : twin ? 0.90 : 1.15) * surge * heroPower);
        const posture = Math.round((heavy ? twin ? 22 : 20 : 9) * zenMult);
        const knock = heavy ? 10 : twin ? 3 : 4;
        const pierced = new Set();
        for (const obj of zone.props) {
          pierced.add(obj.id);
          damageBattleProp(obj, power * 0.9);
        }
        for (const e of zone.foes) {
          if (e.hp <= 0) continue;
          pierced.add(e.uid);
          addBladeMarks(e, 1);
          damageEnemy(e, power, false, posture, angle, knock, heavy);
        }
        bladeWave(ox, oy, angle - (twin ? 0.14 : 0), twin ? "twin_x" : "crescent", twin ? 14 : 13.5,
          radius, 0.44, power, posture, color, {knock, pierced, heavyPosture:heavy});
        if (twin) {
          bladeWave(ox, oy, angle + 0.14, "twin_x", 14, radius, 0.46, power, posture, "#ffe28a",
            {knock:heavy ? 12 : 4, heavyPosture:heavy});
        }
      } else if (step === 2) {
        for (const pr of zone.props) damageBattleProp(pr, st.atk * 0.9 * heroPower, "wind");
        for (const e of zone.foes) {
          if (e.hp <= 0) continue;
          addBladeMarks(e, 1);
          const toward = Math.atan2(oy + sin * 64 - e.y, ox + cos * 64 - e.x);
          damageEnemy(e, Math.round(st.atk * (fromClone ? 0.42 : 0.72) * shatter * heroPower), false,
            Math.round(12 * shatter), toward, e.isBoss || e.isTitan || e.isDummy ? 0 : 8, heavy);
        }
        for (const off of (!fromClone && wanJian ? [-0.26,0,0.26] : [0])) {
          bladeWave(ox, oy, angle + off, "chakram", 11.8, heavy ? 82 : 66, 1.08,
            st.atk * (fromClone ? 0.45 : 0.76) * shatter * heroPower, Math.round(12 * shatter), "#ffe28a",
            {spin:angle, tickCd:0.14, knock:2.2});
        }
        if (!fromClone && wanJian) {
          for (const off of [-0.32,0.32]) bladeWave(ox, oy, angle + off, "twin_x", 16.5, 58, 0.5, st.atk * 0.95 * heroPower, 12, "#ffe89e");
        }
      } else {
        const cloneScale = fromClone ? 0.55 : 1;
        for (const pr of zone.props) damageBattleProp(pr, st.atk * 1.75 * heroPower * cloneScale);
        for (const e of zone.foes) {
          if (e.hp <= 0) continue;
          addBladeMarks(e, fromClone ? 1 : 2);
          damageEnemy(e, Math.round(st.atk * 1.65 * shatter * heroPower * cloneScale), true, fromClone ? 14 : 25, angle, 6, true);
        }
        if (!fromClone) {
          addDecal(zone.endX, zone.endY + 14, angle, 58, "spider_crack");
          arena.lotusVortexes.push({x:zone.endX, y:zone.endY, r:zone.width, life:0.55, maxLife:0.55,
            rot:angle, tickCd:0.16, dmg:Math.round(st.atk * 1.25 * shatter * heroPower)});
          if (typeof V9Systems !== "undefined") V9Systems.onHeroCombatEvent("heavy_finisher", zone.foes[0] || target || null);
        }
      }

      if (!fromClone && thunderB && (step === 1 || step === 3)) {
        const amp = st.schoolSpec?.skillDmgMult || 1;
        triggerChainLightning(ox + cos * 45, oy + sin * 30, st.atk * 0.68 * amp, 3);
      }
      if (!fromClone && hasRunBoon("sword_echo")) {
        const echoTier = typeof getRunBoonTier === "function" ? getRunBoonTier("sword_echo") : 1;
        arena.slashEchoCounter = (arena.slashEchoCounter || 0) + 1;
        if (arena.slashEchoCounter >= 3) {
          arena.slashEchoCounter = 0;
          const offs = echoTier >= 2 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22];
          for (const off of offs) {
            bladeWave(ox, oy, angle + off, "wave", 15.5, 22, 0.68, st.atk * (echoTier >= 2 ? 1.08 : 0.92), 8, "#80ffea", {pierce:true, addMark: echoTier >= 2 ? 1 : 0});
          }
        }
      }
      if (!fromClone && (hasLaw(game, "void_haste") || (step >= 2 && hasDestinyFruit(game, "void_phantom")))) {
        fireManualSlash(true, p.x - p.facing * 56, p.y + 18, step);
      }
    };

    const useHitSync = !fromClone && !arena.instantHitCompat && !(typeof swordRoom !== "undefined" && swordRoom.active) && typeof V7CombatFeel !== "undefined";
    if (useHitSync) {
      const hitDelay = (step === 3 || heavy) ? 0.056 : 0.030;
      V7CombatFeel.scheduleSyncedStrike(hitDelay, deliverSlashImpact, { kind: "slash", step });
    } else {
      deliverSlashImpact();
    }
  }

  function fireAerialCut(p, st, zenMult) {
    const step = p.airComboStep || 0;
    if (step >= 3) {
      triggerMeteorPlunge();
      return;
    }
    const {angle, target} = bladeAim(p.x, p.y);
    if (target) {
      const gap = Math.hypot(target.x - p.x, target.y - p.y) - (target.r || 30) - 42;
      bladeAdvance(p, angle, Math.min(gap, step === 1 ? 42 : 18));
    }
    const weapon = game.weaponForm || "sword";
    p.airComboStep = step + 1;
    p.slashCd = Math.max(0.105, 0.17 / st.atkHaste);
    p.vz = Math.max(p.vz || 0, 3.6);
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    setPlayerAnimState("slash", 0.24);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({
        moveId: ["aerial1", "aerial2", "aerial3"][step] || "aerial1",
        moveName: ["踏云", "追月", "摘星"][step] || "踏云",
        form: weapon,
        step,
        aim: angle,
        duration: Math.max(0.20, p.slashCd)
      });
    }
    const zone = bladeFootprint(p.x, p.y, angle, 134 + 12 * step, step === 0 ? 1.42 : Math.PI);
    emitBladeSwing(zone, step, weapon, false, true, p.slashCd, ["踏云","追月","摘星"][step], false, "player");
    Sound.slash(true, step + 1, weapon, p.x);
    if (zone.contact) {
      rewardGroundContact(p, st, step, weapon);
      registerStyleAction("aerial", 85);
    }
    enqueueSanqingEchoAction("slash", { step, wForm: weapon, ang: angle });
    stampNextShanheMantra(p.x, p.y - p.z);
    pushTelemetryInput("空连 " + (step + 1), false);
    const peiAmp = hasKeepsake(game, "pei") ? 1.35 : 1;
    for (const pr of zone.props) damageBattleProp(pr, st.atk * 1.2);
    for (const e of zone.foes) {
      if (e.hp <= 0) continue;
      if (!e.isBoss && !e.isTitan && !e.isDummy) {
        e.airborneZ = Math.max(e.airborneZ || 0, Math.min(54, p.z * 0.78));
        e.airborneVz = Math.max(e.airborneVz || 0, 3.8);
      }
      addBladeMarks(e, 1);
      damageEnemy(e, Math.round(st.atk * (1.38 + step * 0.24) * zenMult * peiAmp), step === 2, 22, angle, 3.5, true);
    }
    bladeContactFeedback(zone, step + 1);
    updateHud();
  }

  function releaseChargedSwordVolley() {
    if (!game || arena.paused || arena.bladeClash) return;
    const p = arena.player;
    if (p.plunging || arena.cloudFlight?.active) return;
    const st = getCombatStats(game);
    const zenMult = consumeZenEmpowerment();
    // The release uses the displayed aim, not a late soft-lock retarget.
    const angle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
    const reach = duelControl.volleyRange, arc = duelControl.spread;
    const touches = e => {
      if (e.hp <= 0) return false;
      const dx = e.x - p.x, dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > reach + (e.r || 0)) return false;
      const off = Math.atan2(dy, dx) - angle;
      const diff = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      const pad = d > 1 ? Math.asin(Math.min(0.95, (e.r || 16) / Math.max(1, d))) : arc;
      return diff <= arc + pad * 0.65;
    };
    const foes = arena.enemies.filter(touches);
    const props = arena.props.filter(pr => pr.destructible && touches(pr));
    const contact = foes.length + props.length > 0;
    const powered = game.mp >= 10;
    if (powered) game.mp -= 10;
    const n = arena.swords.length;
    const power = st.atk * (1.25 + n * 0.15) * (powered ? 1.35 : 1) *
      (hasDestinyFruit(game, "sword_twin") ? 1.28 : 1) * zenMult;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    p.comboWindow = 0;
    p.slashCd = Math.max(p.slashCd, 0.21 / st.atkHaste);
    setPlayerAnimState("heavy", 0.32);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({
        moveId: "volley_release",
        moveName: powered ? "强化齐射" : "御剑齐射",
        form: game.weaponForm || "sword",
        aim: angle,
        duration: 0.30
      });
    }
    arena.currentDmgBucket = "flying_swords";
    if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
    bladeShow.emit("volley", {x:p.x, y:p.y, angle, reach, arc, spread:arc, count:n, powered, contact});
    Sound.slash(true, 2, game.weaponForm || "sword", p.x);
    Sound.spatialSwordHum(p.x);
    if (powered) Sound.bianzhong(783.99, 0.065);
    if (contact) {
      Sound.clang(1.08, 0.13);
      registerStyleAction("齐射", 72);
      bladeContactFeedback({contact, angle}, 2);
      advanceOnboardingStep(1);
    }
    if (typeof swordRoom !== "undefined" && swordRoom.report) {
      swordRoom.report(foes.length
        ? `${powered ? "强化齐射" : "御剑齐射"}命中 ×${foes.length} 目标 · 各叠 2 剑印`
        : `${powered ? "强化齐射" : "御剑齐射"}挥空 · 调整指针扇面再松开`);
    }
    arena.swords.forEach((sw, i) => {
      const a = angle + (n > 1 ? (2 * i / (n - 1) - 1) * arc : 0);
      Object.assign(sw, {state:"volley", x:p.x, y:p.y - 12, vx:Math.cos(a)*23, vy:Math.sin(a)*23,
        timer:reach / (23 * 60), target:null, isActiveSynergy:false});
    });
    for (const e of foes) {
      if (e.hp <= 0) continue;
      addBladeMarks(e, 2);
      damageEnemy(e, Math.round(power), true, 32, angle, 9, true);
    }
    for (const pr of props) damageBattleProp(pr, power);
    updateHud();
  }

  function getBladeFollowupName() {
    if (!game) return "切手";
    if (bladeExecutionReady(duelControl.subject || arena.softLockTarget, arena.player)) return "诛邪";
    return isActionUnlockedByRealm(game, "weapon_form")
      ? getCurrentSixAspectSpec().short
      : BLADE_STEPS[arena.player.comboStep || 0].follow;
  }

  // Before unlocking weapon forms a right tap changes the end of the current
  // left-hand phrase. Keep the four options useful even without Chi or jumping.
  function executeDerivedHeavyMorph(step, st, zenMult, samadhiBonus, aim) {
    const p = arena.player;
    const {angle, target} = aim;
    const beat = BLADE_STEPS[step];
    const followMoveIds = ["follow_tiaoyue", "follow_chuanyun", "follow_guichao", "follow_luoxing"];
    const duration = [0.30, 0.25, 0.34, 0.39][step];

    // V6.5 Free Spar Opt-In Prototype: 50ms (3rd fixed step) delayed-hit Piercing Cloud (`穿云`).
    // Formal campaign NEVER enables this path (keeps immediate-hit baseline).
    if (step === 1 && typeof playerAction !== "undefined" && playerAction.isDelayedChuanyunActive()) {
      p.facing = Math.cos(angle) >= 0 ? 1 : -1;
      p.slashCd = Math.max(p.slashCd, duration * 0.74 / st.atkHaste);
      setPlayerAnimState("heavy", duration);
      const cast = playerAction.commit({
        moveId: "follow_chuanyun",
        moveName: beat.follow,
        form: "sword",
        step,
        aim: angle,
        duration,
        impactAt: 3 / 60,
        isDelayedProto: true
      });
      Sound.slash(false, 0, "sword", p.x);
      playerAction.scheduleDelayedImpact(cast, 3 / 60, () => {
        if (!game || game.hp <= 0 || arena.paused) return;
        const liveTarget = (target && target.hp > 0 && arena.enemies.includes(target)) ? target : null;
        const distance = liveTarget ? Math.hypot(liveTarget.x - p.x, liveTarget.y - p.y) - (liveTarget.r || 30) - 16 : 64;
        const sx = p.x, sy = p.y;
        bladeAdvance(p, angle, Math.min(74, Math.max(0, distance)));
        arena.blinkStreaks.push({ x1: sx, y1: sy - 12, x2: p.x, y2: p.y - 12, t: 0, color: "#baf8f1" });
        const zone = bladeFootprint(p.x, p.y, angle, beat.heavyReach, 0, "thrust", 52);
        emitBladeSwing(zone, 1, "sword", true, false, Math.max(0.18, duration - 3 / 60), beat.follow, true, "player");
        Sound.slash(true, 1, "sword", p.x);
        arena.currentDmgBucket = "combo_morph";
        if (isSanctumDojoActive()) recordDojoDrillEvent("morph", beat.follow);
        if (zone.contact) {
          registerStyleAction("morph", 95);
          pushTelemetryInput(beat.follow, false);
          arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 12);
          Sound.clang(1.12, 0.12);
          bladeContactFeedback(zone, 2);
        }
        if (samadhiBonus > 1) {
          arena.fireZones.push({ x: zone.endX, y: zone.endY, r: 96, life: 4.5, tickCd: 0.1 });
        }
        const power = st.atk * zenMult * samadhiBonus;
        for (const pr of zone.props) damageBattleProp(pr, power * 2.1, null);
        for (const e of zone.foes) {
          if (e.hp <= 0) continue;
          addBladeMarks(e, 2);
          const postureVal = (e.frontShieldHp || 0) > 0 ? 78 : 54;
          damageEnemy(e, Math.round(power * 2.45), true, postureVal, angle, 13, true);
        }
        if (typeof swordRoom !== "undefined" && swordRoom.report) {
          swordRoom.report(zone.foes.length
            ? `穿云原型(50ms·第3步)命中 ×${zone.foes.length} · 先压步蓄势再直刺`
            : "穿云原型(50ms·第3步)挥空 · 判定帧时目标已脱出突刺线（零火花零顿帧）");
        }
        updateHud();
      });
      return;
    }

    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    p.slashCd = Math.max(p.slashCd, duration * 0.74 / st.atkHaste);
    setPlayerAnimState("heavy", duration);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({
        moveId: followMoveIds[step] || "follow_chuanyun",
        moveName: beat.follow,
        form: "sword",
        step,
        aim: angle,
        duration,
        impactAt: 0,
        isDelayedProto: false
      });
    }
    Sound.slash(true, step, "sword", p.x);

    const deliverMorphImpact = () => {
      if (!game || game.hp <= 0) return;
      if (step === 1) {
        const liveTgt = (target && target.hp > 0 && arena.enemies.includes(target)) ? target : null;
        const distance = liveTgt ? Math.hypot(liveTgt.x - p.x, liveTgt.y - p.y) - (liveTgt.r || 30) - 16 : 64;
        const x = p.x, y = p.y;
        bladeAdvance(p, angle, Math.min(74, Math.max(0, distance)));
        arena.blinkStreaks.push({x1:x, y1:y - 12, x2:p.x, y2:p.y - 12, t:0, color:"#baf8f1"});
      }
      const zone = step === 0 ? bladeFootprint(p.x, p.y, angle, beat.heavyReach, 1.18)
        : step === 1 ? bladeFootprint(p.x, p.y, angle, beat.heavyReach, 0, "thrust", 52)
        : step === 2 ? bladeFootprint(p.x, p.y, angle, beat.heavyReach, Math.PI)
        : bladeFootprint(p.x, p.y, angle, beat.heavyReach, Math.PI, "impact", 128, beat.heavyReach * 0.76);
      emitBladeSwing(zone, step, "sword", true, false, duration, beat.follow, true, "player");
      arena.currentDmgBucket = "combo_morph";
      if (isSanctumDojoActive()) recordDojoDrillEvent("morph", beat.follow);
      if (zone.contact) {
        registerStyleAction("morph", 95);
        pushTelemetryInput(beat.follow, false);
        arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 12);
        Sound.clang(1.12, 0.12);
        bladeContactFeedback(zone, step === 3 ? 3 : 2);
      }
      if (samadhiBonus > 1) {
        arena.fireZones.push({x:zone.endX, y:zone.endY, r:96, life:4.5, tickCd:0.1});
      }
      const power = st.atk * zenMult * samadhiBonus;
      for (const pr of zone.props) damageBattleProp(pr, power * 2.1, step === 2 ? "wind" : null);
      let launchedAny = false;
      for (const e of zone.foes) {
        if (e.hp <= 0) continue;
        const marks = Math.min(6, e.swordMarks || 0);
        let forceAngle = angle, knock = 6;
        if (step === 0 && !e.isBoss && !e.isTitan && !e.isDummy) {
          e.flinchTimer = 0.28;
          e.airborneZ = Math.max(e.airborneZ || 0, 24);
          e.airborneVz = 3.8;
          launchedAny = true;
        } else if (step === 1) {
          knock = 13;
        } else if (step === 2) {
          forceAngle = Math.atan2(p.y - e.y, p.x - e.x);
          knock = e.isBoss || e.isTitan || e.isDummy ? 0 : Math.min(21, Math.hypot(p.x-e.x, p.y-e.y) * 0.17);
        } else if (step === 3) {
          knock = 11;
          const wasStunned = e.state === "stun";
          if (marks === 0) addBladeMarks(e, 2);
          damageEnemy(e, Math.round(power * 2.55), true, 62, forceAngle, knock, true);
          if (marks > 0) {
            if (e.hp > 0) {
              if (!wasStunned && e.state === "stun") {
                const prevExec = e.executedThisStun;
                e.executedThisStun = true;
                explodeSwordMarks(e, marks, st, zenMult * samadhiBonus, angle, 0.55);
                e.executedThisStun = prevExec;
              } else {
                explodeSwordMarks(e, marks, st, zenMult * samadhiBonus, angle, 0.55);
              }
            } else {
              e.swordMarks = 0;
              bladeShow.emit("burst", { x: e.x, y: e.y, marks });
              game.mp = Math.min(st.maxMp, (game.mp || 0) + marks * 5);
            }
          }
          continue;
        }
        addBladeMarks(e, step === 2 ? 1 : 2);
        const postureVal = step === 1 && (e.frontShieldHp || 0) > 0 ? 78 : [38, 54, 36, 62][step];
        damageEnemy(e, Math.round(power * [2.1,2.45,1.72,2.55][step]), true,
          postureVal, forceAngle, knock, true);
      }
      if (step === 0 && launchedAny && isActionUnlockedByRealm(game, "jump")) {
        p.z = Math.max(p.z || 0, 26);
        p.vz = 8;
        p.airComboStep = 0;
        Sound.skyLeapWhoosh();
      } else if (step === 2) {
        arena.lotusVortexes.push({x:p.x, y:p.y, r:126, life:0.74, maxLife:0.74,
          rot:angle, tickCd:0.21, dmg:Math.round(power * 0.62)});
      } else if (step === 3 && zone.contact) {
        addDecal(zone.endX, zone.endY + 12, angle, 68, "spider_crack");
        Sound.drum(0.18);
      }
      updateHud();
    };

    const useMorphSync = !arena.instantHitCompat && !(typeof swordRoom !== "undefined" && swordRoom.active) && typeof V7CombatFeel !== "undefined";
    if (useMorphSync) {
      const delays = [0.045, 0.050, 0.052, 0.068];
      V7CombatFeel.scheduleSyncedStrike(delays[step] || 0.050, deliverMorphImpact, { kind: "morph", step });
    } else {
      deliverMorphImpact();
    }
  }

  function explodeSwordMarks(e, marks, st, zenMult, angle, scale = 1) {
    arena.stageTechDone = true;
    if (!isPracticeModeActive() && !isSanctumDojoActive() && marks >= 2 && game.goalStats) {
      game.goalStats.techBreaks = (game.goalStats.techBreaks || 0) + 1;
    }
    if (isSanctumDojoActive()) recordDojoDrillEvent("detonate", marks);
    const keep = game.loadout.relic === "frost_sword" ? 1 : 0;
    e.swordMarks = keep;
    bladeShow.emit("burst", {x:e.x, y:e.y, marks});
    const nowMs = performance.now();
    if (!arena._lastMarkBurstSfxMs || nowMs - arena._lastMarkBurstSfxMs > 45) {
      arena._lastMarkBurstSfxMs = nowMs;
      Sound.clang(1.06 + Math.min(6, marks) * 0.04, 0.12);
      Sound.bianzhong(587.33 + Math.min(6, marks) * 22, 0.055);
    }
    if (marks >= 4) addDecal(e.x, e.y + 14, angle, 32 + marks * 4, "spider_crack");
    const markNovaLv = getCurioStacks(game, "curio_mark_nova");
    if (isWanJianBuild(game) || markNovaLv > 0) {
      const bolts = markNovaLv > 0 ? Math.min(marks, 3) : 1;
      for (let b = 0; b < bolts; b++) {
        arena.skyBolts.push({x:e.x + (b - (bolts - 1) * 0.5) * 22, y:e.y, t:0, color:markNovaLv > 0 ? "#d69eff" : "#ffe28a"});
      }
    }
    const markNovaAmp = markNovaLv > 0 ? (1 + 0.40 * Math.min(3, markNovaLv)) : 1;
    const syn = (hasSynergy(game, "thunder_emp") ? 1.38 : 1) *
      (hasDestinyFruit(game, "zhuxian_edge") ? 1.55 : 1) *
      markNovaAmp *
      (st.schoolSpec?.skillDmgMult || 1);
    if (marks >= 5 && hasDestinyFruit(game, "zhuxian_edge")) {
      arena.player.recallCd = Math.min(arena.player.recallCd, 0.55);
    }
    // V7.3 Six-Mark Full Sword-Lotus Lock (`六印满莲锁魂`) + Myriad Return Synergy (`万剑归宗`)!
    const full = marks === BLADE_RESPONSE.maxMarks;
    const bloodFuryAmp = arena.bloodSwordFury ? 1.32 : 1.0;
    if (full) {
      if (!e.isBoss && !e.isTitan && !e.isDummy) {
        e.kx = e.ky = 0;
        e.flinchTimer = Math.max(e.flinchTimer || 0, 0.85);
      }
      // Wake up to 3 orbiting swords to free-strike highest-HP targets immediately
      const topTgt = arena.enemies.filter(o => o && o.hp > 0 && o !== e).sort((a, b) => b.hp - a.hp)[0] || e;
      let wakeLeft = 3;
      for (let si = 0; si < (arena.swords || []).length && wakeLeft > 0; si++) {
        const sw = arena.swords[si];
        if (sw.state === "orbit") {
          Object.assign(sw, { state: "strike", target: topTgt, isActiveSynergy: true, timer: 0.42, maxStrikeT: 0.42, curveSign: si % 2 ? -1 : 1, zDepth: 1 });
          wakeLeft--;
        }
      }
    }
    const executed = !!e.executedThisStun;
    const basePosture = full ? 115 : (22 + marks * 9);
    damageEnemy(e, Math.round(st.atk * (1 + marks * 0.72) * syn * zenMult * scale * bloodFuryAmp), true, basePosture, angle, full ? 0 : 6, true);
    if (typeof hasRunBoonSynergy === "function" && hasRunBoonSynergy("myriad_return") && marks > 0) {
      const dropCnt = Math.min(6, marks);
      for (let d = 0; d < dropCnt; d++) {
        const ox = e.x + (d - (dropCnt - 1) * 0.5) * 20;
        arena.slashes.push({ x: ox, y: e.y, r: 78, ang: Math.PI / 2, t: 0, color: "#ffe28a", rain: true });
      }
      if (e.hp > 0) damageEnemy(e, Math.round(st.atk * 0.36 * dropCnt), true, dropCnt * 5, angle, 2, true);
      addFloat("万剑归宗", e.x, e.y - (e.r || 28) - 48, "#ffe28a", 16, true);
    }
    // The generic execution can seed six visual marks; this attack has already
    // cashed them out. The relic's reserve is the only mark that should remain.
    if (!executed && e.executedThisStun) e.swordMarks = keep;
    game.mp = Math.min(st.maxMp, (game.mp || 0) + marks * 5);
  }

  function bladeExecutionReady(target, p) {
    return !!target && !target.isDummy && target.hp > 0 && target.state === "stun" &&
      !target.executedThisStun && (target.swordMarks || 0) >= BLADE_RESPONSE.executeMarks &&
      Math.hypot(target.x - p.x, target.y - p.y) <= BLADE_RESPONSE.executeReach;
  }

  function recallAndDetonateSwords() {
    if (!game) return;
    if (arena.cloudFlight?.active) { triggerSkyBarrelRollAndShield(true); return; }
    const p = arena.player;
    if (arena.astralForm?.active && p.comboWindow <= 0.15) { castAstralStarRiverBombardment(); return; }
    if (arena.mountState?.active && p.comboWindow <= 0.2) { triggerVaultDismountStrike(); return; }
    if (p.plunging) return;
    if ((p.z || 0) > 10) { triggerMeteorPlunge(); return; }

    const aim = bladeAim(p.x, p.y);
    const {target, angle} = aim;
    const rawAimAngle = Math.hypot(pointer.x - p.x, pointer.y - p.y) < 4
      ? (p.facing < 0 ? Math.PI : 0)
      : Math.atan2(pointer.y - p.y, pointer.x - p.x);

    // 1. Grapple Intercept: never blocked by recallCd and never consumes zenMult.
    const grabFoe = typeof combatIntent !== "undefined"
      ? (combatIntent.findGrabCandidate(p, rawAimAngle) || combatIntent.findGrabCandidate(p, angle))
      : arena.enemies.find(e => e.hp > 0 && e.grabWindup && e.state === "windup" &&
          Math.hypot(e.x - p.x, e.y - p.y) <= (e.r || 26) + 155 &&
          ((e.x - p.x)*Math.cos(rawAimAngle) + (e.y - p.y)*Math.sin(rawAimAngle)) >= -(e.r || 26));
    if (grabFoe && !arena.bladeClash) {
      if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
      advanceOnboardingStep(1);
      p.comboWindow = 0;
      p.facing = Math.cos(Math.atan2(grabFoe.y - p.y, grabFoe.x - p.x)) >= 0 ? 1 : -1;
      if (typeof swordRoom !== "undefined" && swordRoom.report) swordRoom.report("擒投截击成功 · 进入剑罡角力");
      startBladeClash(grabFoe, true);
      return;
    }

    const st = getCombatStats(game);
    // 2. Execution 诛邪: never blocked by recallCd.
    const execTarget = bladeExecutionReady(target, p) ? target
      : (bladeExecutionReady(duelControl.subject, p) ? duelControl.subject : null);
    if (execTarget) {
      // Use the target selected by the player's aim. Do not spend the marks on
      // an unrelated, equally close enemy or blink through a different target.
      if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
      advanceOnboardingStep(1);
      const zenMult = consumeZenEmpowerment();
      const execAngle = Math.atan2(execTarget.y - p.y, execTarget.x - p.x);
      p.comboWindow = 0;
      p.facing = Math.cos(execAngle) >= 0 ? 1 : -1;
      const dist = Math.hypot(execTarget.x - p.x, execTarget.y - p.y);
      bladeAdvance(p, execAngle, Math.min(118, dist - execTarget.r - 27));
      const zone = bladeFootprint(p.x, p.y, execAngle, 154, 0, "thrust", 32);
      setPlayerAnimState("heavy", 0.36);
      if (typeof playerAction !== "undefined") {
        playerAction.commit({ moveId: "execute_zhuxie", moveName: "诛邪", form: game.weaponForm || "sword", aim: execAngle, duration: 0.36 });
      }
      p.slashCd = Math.max(p.slashCd, 0.22);
      p.recallCd = Math.max(p.recallCd, 0.62);
      arena.morphCd = BLADE_RESPONSE.morphRecovery;
      arena.currentDmgBucket = "deflect_ult";
      const weapon = game.weaponForm || "sword";
      emitBladeSwing(zone, 3, weapon, true, false, 0.36, "诛邪", false, "player");
      Sound.triggerDucking(340, 0.24, 1100);
      Sound.slash(true, 3, weapon, p.x);
      Sound.drum(0.22);
      bladeShow.emit("finish", { x: execTarget.x, y: execTarget.y - 16, angle: execAngle });
      triggerImpactFrame(3, "#e62e2d", execTarget.x, execTarget.y - 18);
      triggerKillCamStamp("一剑诛邪");
      registerStyleAction("execution", 180);
      arena.camFocusX = execTarget.x;
      arena.camFocusY = execTarget.y - 16;
      arena.camFocusT = Math.max(arena.camFocusT || 0, 0.58);
      arena.camZoom = Math.max(arena.camZoom || 1, 1.14);
      arena.shake = Math.max(arena.shake || 0, 14);
      // Mark executed BEFORE calling explodeSwordMarks so damageEnemy does not double-trigger a second execution.
      execTarget.executedThisStun = true;
      const tigerExecAmp = hasStarCore(game, "white_tiger") ? 1.35 : 1.0;
      const daoExecAmp = (st.daoBonuses && st.daoBonuses.execMult) ? st.daoBonuses.execMult : 1.0;
      const execScale = 1.65 * tigerExecAmp * daoExecAmp;
      if (getCurioStacks(game, "curio_exec_reset") > 0) {
        p.dashCd = 0; p.blinkCd = 0; arena.soulCd = 0;
        game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.18));
      }
      explodeSwordMarks(execTarget, execTarget.swordMarks, st, zenMult, execAngle, execScale);
      bladeContactFeedback(zone, 3);
      pushTelemetryInput("一剑诛邪", false);
      if (typeof swordRoom !== "undefined" && swordRoom.report) swordRoom.report("一剑诛邪处决成功");
      updateHud();
      return;
    }

    const witchEdge = (p.witchEdgeTimer || 0) > 0;
    const canMorph = p.comboWindow > BLADE_RESPONSE.respite && (!(arena.morphCd > 0) || witchEdge);
    if (p.recallCd > 0 && !canMorph && !witchEdge) return;
    const step = p.comboStep || 0;
    if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
    advanceOnboardingStep(1);
    const zenMult = consumeZenEmpowerment() * (witchEdge ? 1.25 : 1.0);
    if (witchEdge) p.witchEdgeTimer = 0;
    p.comboWindow = 0;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;

    if (canMorph) {
      arena.morphCd = witchEdge ? 0 : BLADE_RESPONSE.morphRecovery;
      const samadhi = p.samadhiFireReady ? 1.55 : 1;
      p.samadhiFireReady = false;
      if (isActionUnlockedByRealm(game, "weapon_form")) {
        executeSixAspectAwakeningSkill(st, zenMult, samadhi);
      } else {
        executeDerivedHeavyMorph(step, st, zenMult, samadhi, aim);
      }
      updateHud();
      return;
    }

    const marked = arena.enemies.filter(e => e.hp > 0 && e.swordMarks > 0);
    const zone = bladeFootprint(p.x, p.y, angle, 152, 1.25);
    p.recallCd = witchEdge ? 0 : (marked.length ? (arena.domain ? BLADE_RESPONSE.domainRecovery : BLADE_RESPONSE.recallRecovery) : 0.32);
    setPlayerAnimState("heavy", 0.28);
    arena.currentDmgBucket = "flying_swords";
    for (const sw of arena.swords) {
      if (sw.state !== "orbit") arena.lightnings.push({x1:sw.x, y1:sw.y, x2:p.x, y2:p.y, t:0, color:"#66ffe3"});
      sw.state = "orbit";
      sw.timer = 0.14;
      sw.isActiveSynergy = false;
      sw.target = null;
    }
    for (const pr of zone.props) damageBattleProp(pr, st.atk * 1.45);
    if (hasSynergy(game, "thunder_emp") || isThunderBuild(game)) triggerElectroPoolReaction(p.x, p.y, st.atk);
    if (!marked.length) {
      // No seals: a short guard-breaking cut, with no screen flash on a miss.
      const weapon = game.weaponForm || "sword";
      if (typeof playerAction !== "undefined") {
        playerAction.commit({ moveId: "backswing", moveName: "回锋", form: weapon, aim: angle, duration: 0.26 });
      }
      Sound.slash(true, 1, weapon, p.x);
      emitBladeSwing(zone, 1, weapon, true, false, 0.28, "回锋", false, "player");
      for (const e of zone.foes) {
        if (e.hp <= 0) continue;
        addBladeMarks(e, 1);
        damageEnemy(e, Math.round(st.atk * 0.75 * zenMult), false, 10, angle, 3, true);
      }
      bladeContactFeedback(zone, 1);
      updateHud();
      return;
    }
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "burst_marks", moveName: "爆印", form: game.weaponForm || "sword", aim: angle, duration: 0.28 });
    }
    let total = 0;
    for (const e of marked) {
      if (e.hp <= 0) continue;
      const marks = Math.min(BLADE_RESPONSE.maxMarks, e.swordMarks || 0);
      if (!marks) continue;
      total += marks;
      explodeSwordMarks(e, marks, st, zenMult, Math.atan2(p.y - e.y, p.x - e.x));
    }
    if (total > 0) {
      if (!isPracticeModeActive() && !isSanctumDojoActive()) unlockAchievement("ach_combo");
      if (typeof V9Systems !== "undefined") V9Systems.onHeroCombatEvent("detonate", marked[0] || target || null);
      Sound.clang(0.95, 0.15);
      Sound.drum(0.18);
      registerStyleAction("爆印", Math.min(100, 40 + total * 8));
      arena.hitStop = Math.max(arena.hitStop || 0, total >= 6 ? 0.078 : 0.043);
      arena.shake = Math.max(arena.shake || 0, Math.min(7, 1 + total));
      if (hasRunBoon("recall_nova")) {
        const novaTier = typeof getRunBoonTier === "function" ? getRunBoonTier("recall_nova") : 1;
        const clearR = novaTier >= 2 ? 300 : 240;
        let clearedBullets = 0;
        for (let i = arena.projectiles.length - 1; i >= 0; i--) {
          const pr = arena.projectiles[i];
          if (!pr.friendly && Math.hypot(pr.x - p.x, pr.y - p.y) < clearR) {
            spawnSparks(pr.x, pr.y, 6, 0, 3.14, "#70ffe6");
            if (novaTier >= 2 && clearedBullets < 5) {
              clearedBullets++;
              const retAng = Math.atan2(-(pr.vy || 0), -(pr.vx || 1));
              bladeWave(pr.x, pr.y, retAng, "wave", 16.5, 22, 0.72, st.atk * 0.95, 10, "#70ffe6", { pierce: true, addMark: 1 });
            }
            arena.projectiles.splice(i, 1);
          }
        }
        spawnDistortionRing(p.x, p.y, clearR * 0.9, "#70ffe6");
        for (const e of arena.enemies.slice()) {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < clearR * 0.95) {
            damageEnemy(e, Math.round(st.atk * (novaTier >= 2 ? 1.48 : 1.15)), false, novaTier >= 2 ? 26 : 18, Math.atan2(e.y - p.y, e.x - p.x), 8, true);
          }
        }
      }
    }
    updateHud();
  }

  function counterWindowSec(e, g) {
    return e.rescueWolf || (g && g.realm === "mortal" && e.id === "wolf")
      ? BLADE_RESPONSE.noviceCounter : BLADE_RESPONSE.counter;
  }

  // Use the same attack shape as the floor warning. A roll toward an empty
  // quadrant must not award a parry merely because the caster is nearby.
  function threatensBladePoint(e, x, y) {
    if (e.state === "lunge") {
      const dx = x - e.x, dy = y - e.y;
      return !e.lungeHitDone && Math.hypot(dx, dy) <= e.r + 64 &&
        (dx * Math.cos(e.lungeAng || 0) + dy * Math.sin(e.lungeAng || 0)) >= -16;
    }
    if (e.state === "swing") {
      const sSw = e.swingSpec || getEnemyAttackSpec(e);
      return !e.swingHitDone && Math.hypot(x - e.x, (y - (e.y + (sSw.originYOff || 14))) / (sSw.ellY || 0.56)) <= (sSw.r || e.r + 74) + 22;
    }
    if (e.flankTelegraph > 0) return Math.hypot(x - e.flankTargetX, y - e.flankTargetY) <= e.r + 66;
    const s = getEnemyAttackSpec(e);
    const dx = x - e.x, dy = y - e.y;
    const distance = Math.hypot(dx, dy);
    if (e.mirrorTimer > 0 || (!e.aimX && !e.aimY)) return distance < e.r + 135;
    if (s.shape === "target_ellipse") return Math.hypot(x - s.x, (y - s.y) / s.ellY) <= s.r + 18;
    if (s.shape === "ellipse") return Math.hypot(dx, (dy - s.originYOff) / s.ellY) <= s.r + 18;
    if (s.shape === "cone") {
      const off = Math.atan2(dy, dx) - s.ang;
      const delta = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      const inPool = s.frostPoolR && Math.hypot(x - s.aimX, (y - s.aimY)/0.56) <= s.frostPoolR + 12;
      return inPool || (distance <= s.len + 20 && delta <= s.spread + 0.12);
    }
    const ox = s.x ?? e.x;
    const oy = (s.y ?? e.y) + (s.originYOff || 0);
    const rdx = x - ox, rdy = y - oy;
    const count = s.shape === "cross" ? (s.arms || 4) : 1;
    for (let i = 0; i < count; i++) {
      const ang = s.ang + i * Math.PI / 2;
      const forward = rdx * Math.cos(ang) + rdy * Math.sin(ang);
      const side = Math.abs(rdx * Math.sin(ang) - rdy * Math.cos(ang));
      if (forward >= -16 && forward <= s.len + 16 && side <= s.halfW + 16) return true;
    }
    return false;
  }

  function triggerDashParry() {
    if (!game) return;
    if (arena.cloudFlight?.active) {
      triggerSkyBarrelRollAndShield(false);
      return;
    }
    const p = arena.player;
    if (p.dashCd > 0) return;
    if (p.meditating) toggleMeditation(false);
    p.dashCd = 0.95;
    if (arena.enemies.length > 0) advanceOnboardingStep(1);
    p.invuln = Math.max(p.invuln || 0, 0.46);
    pointer.moveTarget = null;
    const startX = p.x, startY = p.y;
    const st = getCombatStats(game);
    const twoP = Boolean(arena.coop2P && arena.coop2P.active);
    let mx = Number(!!(keysDown.KeyD || (!twoP && keysDown.ArrowRight))) - Number(!!(keysDown.KeyA || (!twoP && keysDown.ArrowLeft)));
    let my = Number(!!(keysDown.KeyS || (!twoP && keysDown.ArrowDown))) - Number(!!(keysDown.KeyW || (!twoP && keysDown.ArrowUp)));
    if (!mx && !my && typeof GamepadSystem !== "undefined" && GamepadSystem.inputMode === "pad") {
      if (Math.abs(GamepadSystem.moveX) > 0.15) mx = GamepadSystem.moveX;
      if (Math.abs(GamepadSystem.moveY) > 0.15) my = GamepadSystem.moveY;
    }
    const direction = mx || my ? Math.atan2(my, mx) : bladeAim(startX, startY, false).angle;
    const dx = Math.cos(direction), dy = Math.sin(direction);
    let parried = false, perfectDodge = false, foe = null;
    let nearest = Infinity;

    // Resolve one primary decision per input. A red danger takes precedence over
    // unrelated small projectiles, and a gold parry does not hit an entire pack.
    for (const e of arena.enemies) {
      if (e.hp <= 0 || e.lowSweepWindup || e.grabWindup) continue;
      const windowSec = counterWindowSec(e, game);
      const nearImpact = (e.state === "windup" && e.timer <= windowSec) ||
        e.state === "lunge" || (e.state === "swing" && !e.swingHitDone) || e.mirrorTimer > 0 || (e.flankTelegraph > 0 && e.flankTelegraph <= windowSec);
      if (!nearImpact) continue;
      const inDanger = threatensBladePoint(e, startX, startY) ||
        (!e.perilous && threatensBladePoint(e, startX + dx * 44, startY + dy * 44));
      if (!inDanger) continue;
      const score = Math.hypot(e.x - startX, e.y - startY) - (e.perilous ? 480 : 0);
      if (score < nearest) { nearest = score; foe = e; }
    }

    if (foe) {
      if (foe.gatekeeper) foe.counterOpening = BLADE_RESPONSE.counterOpening;
      if (foe.perilous) perfectDodge = true;
      else {
        parried = true;
        foe.mirrorTimer = 0;
        if (foe.flankTelegraph > 0) {
          foe.flankTelegraph = 0;
          foe.flankCd = 4.2;
          foe.state = "stun";
          foe.executedThisStun = false;
          foe.timer = 2.5;
        } else if (foe.isDummy) {
          foe.state = "chase";
          foe.timer = 1.3;
        } else {
          foe.state = "recover";
          foe.vx = foe.vy = 0;
          foe.timer = foe.recoverTotal = 0.64;
        }
        addBladeMarks(foe, 3);
        const amp = hasPact(game, "blood_moon") ? 1.35 : 1;
        const strikeAngle = Math.atan2(foe.y - startY, foe.x - startX);
        damageEnemy(foe, Math.round(st.atk * 3.6 * amp), true, 64, strikeAngle, 8, true);
      }
    }

    if (!parried && !perfectDodge) {
      const ring = arena.shockRings.some(sr => !sr.hitPlayer &&
        Math.abs(Math.hypot(startX - sr.x, (startY - sr.y) / 0.56) - sr.r) < 42);
      const beam = arena.bossBeams.some(bm => {
        const bx = startX - bm.x, by = startY - bm.y;
        if (bm.t < -0.16 || bm.t > bm.dur || Math.hypot(bx, by) > bm.len) return false;
        const delta = Math.atan2(by, bx) - bm.curAng;
        return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= 0.22;
      });
      perfectDodge = ring || beam;
    }
    const redSigMoves = new Set(["血月三连爪", "十字剑波", "幽潭寒煞弹"]);
    const matchingProjIdx = [];
    let hasRedSigProj = false;
    for (let i = arena.projectiles.length - 1; i >= 0; i--) {
      const pr = arena.projectiles[i];
      if (pr.friendly) continue;
      const rx = startX - pr.x, ry = startY - pr.y;
      const radius = (pr.r || 12) + 20;
      const dist = Math.hypot(rx, ry);
      const speed = Math.hypot(pr.vx, pr.vy);
      const incoming = rx * pr.vx + ry * pr.vy > 0 &&
        Math.abs(rx * pr.vy - ry * pr.vx) <= speed * (radius + 12);
      if (dist > radius && (!incoming || dist > radius + 76)) continue;
      if (redSigMoves.has(pr.moveName)) {
        hasRedSigProj = true;
      } else {
        matchingProjIdx.push(i);
      }
    }
    // Red signature projectiles remain dodge-only, but never clobber an already-resolved gold parry.
    if (hasRedSigProj && !parried) {
      perfectDodge = true;
    }
    if (!perfectDodge && matchingProjIdx.length > 0) {
      parried = true;
      for (const idx of matchingProjIdx) {
        const pr = arena.projectiles[idx];
        if (!pr) continue;
        spawnSparks(pr.x, pr.y, 7, direction, 2.2, "#84ffea");
        arena.projectiles.splice(idx, 1);
      }
    }
    if (arena.tribulation) {
      const aid = arena.tribulation.aid || getTribulationAid(game);
      for (const strike of arena.tribulation.strikes) {
        if (strike.t > aid.counterAt && !strike.parried && !strike.hit && Math.hypot(strike.x - p.x, strike.y - p.y) < strike.r + 50) {
          strike.parried = true;
          parried = true;
          arena.tribulation.parryCount = (arena.tribulation.parryCount || 0) + 1;
          if (aid.ember && !arena.tribulation.emberUsed && game.hp <= st.maxHp * 0.5) {
            arena.tribulation.emberUsed = true;
            game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.18));
            addFloat("山门薪火 · 回春", p.x, p.y - 40, "#80ffe0", 16, true);
          }
        }
      }
    }

    // A successful intercept brakes at contact and releases the next attack.
    // Ordinary movement and red evasions keep their full travel distance.
    const angle = parried && foe ? Math.atan2(foe.y - startY, foe.x - startX) : direction;
    const travel = parried && foe ? Math.min(86, Math.max(0, Math.hypot(foe.x - startX, foe.y - startY) - foe.r - 34)) : 192;
    const ticks = parried && foe ? 5 : 12;
    p.dashTimer = (ticks - 0.01) / 60;
    p.vx = Math.cos(angle) * travel / ticks;
    p.vy = Math.sin(angle) * travel / ticks;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    if (typeof V7CombatFeel !== "undefined") V7CombatFeel.cancelPending("dash");
    if (parried) p.parryPoseTimer = 0.28;
    setPlayerAnimState("dodge", ticks / 60 + 0.06);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({
        moveId: parried ? "parry_gold" : perfectDodge ? "dodge_red" : "dash_step",
        moveName: parried ? "识破金反" : perfectDodge ? "太虚凝时" : "一闪",
        form: game.weaponForm || "sword",
        aim: angle,
        duration: parried ? 0.24 : ticks / 60 + (perfectDodge ? 0.08 : 0.04)
      });
    }
    if (parried || perfectDodge) {
      p.comboWindow = 0;
      p.slashCd = 0;
      p.recallCd = Math.min(p.recallCd, 0.12);
    }
    const canvas = document.getElementById("fx-canvas");
    const stop = clampToPlaza(startX + p.vx * ticks, startY + p.vy * ticks, canvas.width || 1440, canvas.height || 900);
    if (parried) {
      const px = foe ? (startX + foe.x) * 0.5 : stop.x;
      const py = foe ? (startY + foe.y) * 0.5 - 18 : stop.y - 14;
      bladeShow.emit("parry", { x: px, y: py, angle, endX: stop.x, endY: stop.y });
      if (typeof V9Systems !== "undefined") V9Systems.onHeroCombatEvent("parry", foe || null);
    } else if (perfectDodge) {
      bladeShow.emit("slow", { x: startX, y: startY, angle, endX: stop.x, endY: stop.y });
    } else {
      bladeShow.emit("dash", { x: startX, y: startY, angle, endX: stop.x, endY: stop.y });
    }
    if (hasRunBoon("dash_clone")) {
      const dcTier = typeof getRunBoonTier === "function" ? getRunBoonTier("dash_clone") : 1;
      arena.jadeDecoys.push({x:startX, y:startY, facing:p.facing, life:0.85, maxLife:0.85, dmg:Math.round(st.atk * (dcTier >= 2 ? 2.48 : 1.65)), addMarks: dcTier >= 2 ? 2 : 1});
    }
    const dashSpearLv = getCurioStacks(game,"curio_dash_spear");
    if (dashSpearLv > 0) {
      let victim = null, closest = 250;
      for (const e of arena.enemies) {
        const distance = Math.hypot(e.x - startX, e.y - startY);
        if (e.hp > 0 && distance < closest) { closest = distance; victim = e; }
      }
      const a = victim ? Math.atan2(victim.y - startY, victim.x - startX) : angle;
      arena.blinkStreaks.push({x1:startX, y1:startY - 10, x2:startX + Math.cos(a) * 215, y2:startY + Math.sin(a) * 140 - 10, t:0, color:"#ffd166"});
      if (victim) damageEnemy(victim, Math.round(st.atk * (1.15 + 0.45 * dashSpearLv)), true, 24, a, 7, false);
    }
    if (!parried && !perfectDodge) {
      if (Sound.dashWhoosh) Sound.dashWhoosh(p.x);
      else Sound.airLandWhoosh("stone", p.x);
    }
    if (parried) {
      arena.parryCount = (arena.parryCount || 0) + 1;
      arena.roomTechTriggered = true;
      if (arena.encounterTelemetry) arena.encounterTelemetry.parryCount += 1;
      arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 30 + (hasKeepsake(game, "lu") ? 22 : 0));
      // V7.3 Gold Parry Core Loop: every 2 parries restores +1 Immortal Gourd sip!
      arena.parryBrewAcc = (arena.parryBrewAcc || 0) + 1;
      if (arena.parryBrewAcc >= 2 && game.gourd) {
        arena.parryBrewAcc = 0;
        const maxG = (typeof computeMaxGourdCharges === "function" ? computeMaxGourdCharges(game) : (game.gourd.maxCharges || 5)) + (arena.bonusGourdCap || 0);
        if ((game.gourd.charges || 0) < maxG) {
          game.gourd.charges += 1;
          addFloat("剑反回酿", p.x, p.y - 76, "#9effec", 15, true);
        }
      }
      onParryOrVaultSuccess();
      triggerImpactFrame(2, "#f9e9bf", p.x + Math.cos(angle) * 32, p.y + Math.sin(angle) * 18);
      Sound.triggerDucking(410, 0.30, 820);
      GamepadSystem.rumble(0.88, 0.70, 150);
      registerStyleAction("deflect", 155);
      pushTelemetryInput("✦识破剑反!", false);
      if (typeof swordRoom !== "undefined" && swordRoom.report) swordRoom.report("金反识破成功 · 削势并叠 3 剑印");
      arena.stageTechDone = true;
      if (!isPracticeModeActive() && !isSanctumDojoActive() && game && game.goalStats) game.goalStats.techBreaks = (game.goalStats.techBreaks || 0) + 1;
      if (!isPracticeModeActive() && !isSanctumDojoActive()) {
        unlockAchievement("ach_break");
        unlockAchievement("ach_combo");
      }
      if (isSanctumDojoActive()) recordDojoDrillEvent("parry");
      bumpCombo(5);
      arena.hitStop = Math.max(arena.hitStop || 0, 0.088);
      arena.shake = Math.max(arena.shake || 0, 7);
      arena.flash = 0.16;
      arena.flashColor = "#fff3be";
      if (typeof V7CombatFeel !== "undefined") {
        V7CombatFeel.triggerImpactFeedback({ weight: 3, x: p.x + Math.cos(angle) * 28, y: p.y + Math.sin(angle) * 14, counterSuccess: true });
      }
      Sound.deflectClang();
      const parryMeteorLv = getCurioStacks(game, "curio_parry_meteor");
      if (parryMeteorLv > 0) {
        const mTarget = (foe && foe.hp > 0) ? foe : arena.enemies.find(e => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 360);
        if (mTarget) {
          arena.meteorBursts.push({ x: mTarget.x, y: mTarget.y + 6, r: 150, t: 0 });
          addDecal(mTarget.x, mTarget.y + 14, 0, 62, "spider_crack");
          bladeShow.emit("land", { x: mTarget.x, y: mTarget.y });
          Sound.meteorPlungeBoom();
          damageEnemy(mTarget, Math.round(st.atk * (2.4 + 0.6 * Math.max(0, parryMeteorLv - 1))), true, 36, Math.atan2(mTarget.y - p.y, mTarget.x - p.x), 8, true);
          addFloat("☄ 陨星剑反镜 · 天降裂地劈！", mTarget.x, mTarget.y - (mTarget.r || 26) - 42, "#ffe28a", 18, true);
        }
      }
      if (!isPracticeModeActive() && !isSanctumDojoActive()) game.stones += 12;
      game.mp = Math.min(st.maxMp, (game.mp || 0) + 16);
      if (isThunderBuild(game)) {
        arena.thunderOrbs.push({ x: startX, y: startY, life: 5.0, tickCd: 0.1 });
      }
      updateHud();
    } else if (perfectDodge) {
      playtestTelemetry.perfectDodgeCount += 1;
      arena.witchCount = (arena.witchCount || 0) + 1;
      arena.roomTechTriggered = true;
      p.witchEdgeTimer = 2.6;
      if (arena.encounterTelemetry) arena.encounterTelemetry.dodgeCount += 1;
      arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 26);
      registerStyleAction("perfect_dodge", 28);
      bumpCombo(1);
      onParryOrVaultSuccess();
      arena.hitStop = Math.max(arena.hitStop || 0, 0.045);
      Sound.triggerDucking(360, 0.25, 1500);
      GamepadSystem.rumble(0.75, 0.82, 190);
      pushTelemetryInput("☯太虚凝时!", false);
      if (typeof swordRoom !== "undefined" && swordRoom.report) swordRoom.report("红闪凝时成功 · 全局减速 1.55s");
      arena.stageTechDone = true;
      if (!isPracticeModeActive() && !isSanctumDojoActive() && game && game.goalStats) game.goalStats.techBreaks = (game.goalStats.techBreaks || 0) + 1;
      if (isSanctumDojoActive()) recordDojoDrillEvent("dodge");
      arena.witchTime = Math.max(arena.witchTime || 0, 1.55 + (hasKeepsake(game, "yan") ? 0.45 : 0));
      arena.camZoom = Math.max(arena.camZoom || 1, 1.06);
      Sound.bianzhong(659.25, 0.10);
      arena.jadeDecoys.push({ x: startX, y: startY, facing: p.facing, life: 0.72, maxLife: 0.72, dmg: Math.round(st.atk * 2.2) });
      game.mp = Math.min(st.maxMp, (game.mp || 0) + 18);
      if (isThunderBuild(game)) {
        arena.thunderOrbs.push({ x: startX, y: startY, life: 5.0, tickCd: 0.1 });
      }
      updateHud();
    }
    if ((parried || perfectDodge) && hasRunBoon("parry_reset")) {
      const prTier = typeof getRunBoonTier === "function" ? getRunBoonTier("parry_reset") : 1;
      p.recallCd = 0;
      p.dashCd = Math.min(p.dashCd, 0.22);
      p.ultCd = Math.max(0, (p.ultCd || 0) - 4.0);
      arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + (prTier >= 2 ? 40 : 25));
      if (prTier >= 2) {
        const tgtP = arena.enemies.find(e => e && e.hp > 0);
        if (tgtP) {
          const pa = Math.atan2(tgtP.y - p.y, tgtP.x - p.x);
          for (const off of [-0.18, 0, 0.18]) {
            bladeWave(p.x, p.y, pa + off, "wave", 17.5, 22, 0.65, st.atk * 0.92, 10, "#ffe28a", { pierce: true, addMark: 1 });
          }
        }
      }
      if (typeof hasRunBoonSynergy === "function" && hasRunBoonSynergy("phantom_parry")) {
        const nearest = arena.enemies.filter(e => e && e.hp > 0).sort((a, b) => Math.hypot(a.x - startX, a.y - startY) - Math.hypot(b.x - startX, b.y - startY))[0];
        if (nearest) {
          const sa = Math.atan2(nearest.y - startY, nearest.x - startX);
          bladeWave(startX, startY, sa, "twin_x", 18.5, 52, 0.60, st.atk * 1.25, 20, "#70ffe6", { pierce: true, addMark: 2, forceCrit: true });
          addFloat("太虚幻杀", startX, startY - 46, "#70ffe6", 15, true);
        }
      }
    }
    if (hasDestinyFruit(game, "thunder_soul")) {
      for (let k = 0; k < 3; k++) {
        const tx = p.x + (Math.random() - 0.5) * 150;
        const ty = p.y + (Math.random() - 0.5) * 95;
        arena.skyBolts.push({ x: tx, y: ty, t: 0, color: "#d69eff" });
        arena.slashes.push({ x: tx, y: ty, r: 78, ang: 0, t: 0, color: "#d69eff", rain: true });
      }
      arena.enemies.slice().forEach(e => {
        if (Math.hypot(e.x - p.x, e.y - p.y) < 210) {
          e.swordMarks = Math.min(6, (e.swordMarks || 0) + 1);
          damageEnemy(e, Math.round(st.atk * 1.35), true, 20, 0, 4, true);
        }
      });
    }
  }

  function castSwordRainUlt() {
    if (!game || arena.player.ultCd > 0) return;
    if (!guardActionRealm("ult")) return;
    const relicMetaCheck = (game.loadout.relic && RELICS[game.loadout.relic]) ? RELICS[game.loadout.relic] : null;
    const mpCost = relicMetaCheck ? (relicMetaCheck.mp + 10) : 24;
    if (!consumePlayerMp(mpCost, relicMetaCheck ? relicMetaCheck.activeName : "太虚剑域")) return;
    const zenMult = consumeZenEmpowerment();
    const stars = getEquippedRelicStars(game);
    arena.player.ultCd = hasLaw(game, "relic_awake") ? 7.5 : 11.0;
    const st = getCombatStats(game);
    const canvas = document.getElementById("fx-canvas");
    const w = canvas.width || 1440, h = canvas.height || 900;
    const focus = duelControl.subject || arena.enemies.find(e => e.hp>0);
    const rawTx = focus ? focus.x : arena.player.x + arena.player.facing * 90;
    const rawTy = focus ? focus.y : arena.player.y;
    const dPos = clampToPlaza((arena.player.x + rawTx) * 0.5, (arena.player.y + rawTy) * 0.5, w, h);

    const relicId = game.loadout.relic;
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "relic_cast", moveName: "剑域展开", form: game.weaponForm || "sword", aim: arena.player.facing < 0 ? Math.PI : 0, duration: 0.34 });
    }
    arena.domain = {
      x: dPos.x, y: dPos.y, r: 240 + Math.max(0, stars - 1) * 18,
      life: 6.0 + Math.max(0, stars - 1) * 0.5, maxLife: 6.0 + Math.max(0, stars - 1) * 0.5,
      rot: 0, tickCd: 0.35, relicId
    };

    if (relicId === "jade_seal") {
      arena.player.shieldHp = Math.min(Math.round(st.maxHp * 0.50), (arena.player.shieldHp || 0) + Math.round(st.maxHp * (0.24 + stars * 0.03)));
      arena.player.invuln = Math.max(arena.player.invuln, 1.0);
      addFloat(`玄玉印 ★${stars} · 金钟镇岳盾！`, arena.player.x, arena.player.y - 76, "#ffe28a", 20, true);
    } else if (relicId === "cloud_mirror") {
      game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.25));
      game.mp = Math.min(st.maxMp, game.mp + Math.round(st.maxMp * 0.25));
      arena.projectiles.forEach(pr => {
        if (!pr.friendly) {
          pr.friendly = true;
          pr.vx *= -1.6;
          pr.vy *= -1.6;
          pr.ang = Math.atan2(pr.vy, pr.vx);
          pr.life = Math.max(pr.life || 0, 1.4);
          pr.addMark = 1;
          pr.dmg = Math.round(st.atk * 1.5);
          pr.pierced = new Set();
          pr.color = "#80ecff";
        }
      });
      addFloat(`流云镜 ★${stars} · 返照回春！`, arena.player.x, arena.player.y - 76, "#80ecff", 20, true);
    } else if (relicId === "soul_lamp") {
      arena.enemies.forEach(e => { e.burnTimer = 4.5 + stars; e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2); });
      addFloat(`照魂灯 ★${stars} · 九幽燃魂焰！`, arena.player.x, arena.player.y - 76, "#d69eff", 20, true);
    } else if (relicId === "frost_sword") {
      arena.enemies.forEach(e => { e.chillTimer = 4.0 + stars; e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2); });
      addFloat(`青霜剑 ★${stars} · 霜天封脉！`, arena.player.x, arena.player.y - 76, "#80ecff", 20, true);
    }

    Sound.fanfare();
    Sound.drum(0.26);
    arena.shake = Math.max(arena.shake || 0, 12);
    arena.flash = 0.30;
    arena.flashColor = "#ffe9a6";
    const relicMeta = relicId && RELICS[relicId] ? RELICS[relicId] : null;
    showRelicDharmaToast(relicMeta ? `☯ 法宝真形 · ${relicMeta.name} ★${stars} 降世` : "☯ 太虚法相 · 万剑归宗剑域");
    Sound.bianzhong(523.25, 0.11);
    arena.camZoom = Math.max(arena.camZoom || 1, 1.075);
    addFloat("☯ 太虚剑域 · 法宝真形降世！", arena.player.x, arena.player.y - 56, "#ffe9a6", 22, true);
    // Build Mutation 3: 【红尘同心剑阵流】 Active Companions simultaneously unleash Joint Sword-Array Novas!
    if (arena.activeAllies.length > 0) {
      const prevAllyB = arena.currentDmgBucket;
      arena.currentDmgBucket = "ally_pet";
      arena.activeAllies.forEach(al => {
        pushBladeArc(al.x, al.y, 0, 135, al.color, 1, true);
        addRipple(al.x, al.y + 20, 125, al.color);
        arena.enemies.slice().forEach(e => {
          if (Math.hypot(e.x - al.x, e.y - al.y) < 220) {
            e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2);
            damageEnemy(e, Math.round(st.atk * 1.25), false, 20, 0, 6, true);
          }
        });
      });
      arena.currentDmgBucket = prevAllyB;
      addFloat("★ 故人合璧 · 同心万花剑阵！", arena.player.x, arena.player.y - 82, "#70ffe6", 20, true);
    }

    const castEpoch = arena.stageEpoch;
    if (!Array.isArray(arena.scheduledStrikes)) arena.scheduledStrikes = [];
    for (let i = 0; i < 10; i++) {
      arena.scheduledStrikes.push({
        delay: i * 0.068,
        epoch: castEpoch,
        fn: () => {
          if (!game || arena.stageEpoch !== castEpoch) return;
          const cv = document.getElementById("fx-canvas");
          const pos = clampToPlaza(
            dPos.x + (Math.random() - 0.5) * 260,
            dPos.y + (Math.random() - 0.5) * 170,
            (cv && cv.width) || 1440,
            (cv && cv.height) || 900
          );
          addDecal(pos.x, pos.y + 12, Math.random() * 3, 34, "slash");
          spawnSparks(pos.x, pos.y, 7, -Math.PI / 2, 2.5, i % 2 === 0 ? "#70ffe6" : "#ffe28a");
          arena.slashes.push({ x: pos.x, y: pos.y, r: 70, ang: Math.PI / 2, t: 0, color: i % 2 === 0 ? "#6be0ff" : "#f8e3ac", rain: true });
          Sound.slash(i % 4 === 0, i % 4, "sword", pos.x);
          const prevUltB = arena.currentDmgBucket;
          arena.currentDmgBucket = "deflect_ult";
          arena.enemies.slice().forEach(e => {
            if (e.hp > 0 && Math.hypot(e.x - pos.x, e.y - pos.y) < e.r + 76) {
              e.swordMarks = Math.min(6, (e.swordMarks || 0) + 1);
              const domSkillAmp = st.schoolSpec ? st.schoolSpec.skillDmgMult : 1.0;
              damageEnemy(e, Math.round(st.atk * 0.72 * zenMult * domSkillAmp), i % 4 === 0, 10, 0, 2, true);
            }
          });
          arena.currentDmgBucket = prevUltB;
        }
      });
    }
    updateHud();
  }

  function summonAllyCoop() {
    if (typeof V9Systems !== "undefined" && typeof V9Systems.triggerEscortAssist === "function") {
      return V9Systems.triggerEscortAssist();
    }
    if (!game || arena.player.allyCd > 0) return;
    if (!guardActionRealm("ally")) return;
    if (!consumePlayerMp(20, "故人助阵")) return;
    arena.player.allyCd = hasLaw(game, "karma_resonance") ? 10.5 : 14.5;
    if (!isPracticeModeActive() && !isSanctumDojoActive()) unlockAchievement("ach_coop");
    const p = arena.player;
    const st = getCombatStats(game);
    const allyCount = Math.max(1, countBondedAllies(game));
    Sound.fanfare();
    Sound.drum(0.20);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "relic_cast", moveName: "故人助阵", form: game.weaponForm || "sword", aim: p.facing < 0 ? Math.PI : 0, duration: 0.30 });
    }
    arena.camZoom = Math.max(arena.camZoom || 1, 1.045);

    const hasPei = game.aids.pei || Object.keys(game.choices).some(k => k.startsWith("pei"));
    const hasLu = game.aids.lu || Object.keys(game.choices).some(k => k.startsWith("lu"));
    const hasYan = game.aids.yan || Object.keys(game.choices).some(k => k.startsWith("yan"));

    if (!Array.isArray(arena.activeAllies)) arena.activeAllies = [];
    const roster = [{ id: "shen", name: "沈清禾", art: "actor_shen", color: "#70ffe6", style: "heal_frost" }];
    if (hasPei) roster.push({ id: "pei", name: "裴照", art: "actor_pei", color: "#80ecff", style: "sword_burst" });
    if (hasLu)  roster.push({ id: "lu",  name: "陆玄松", art: "actor_lu", color: "#ffe28a", style: "thunder_ward" });
    if (hasYan) roster.push({ id: "yan", name: "砚尘", art: "actor_yan", color: "#d69eff", style: "seal_domain" });

    const rosterLen = roster.length;
    roster.forEach((al, idx) => {
      const existing = arena.activeAllies.find(a => a.id === al.id);
      if (existing) {
        existing.life = Math.max(existing.life || 0, 8.5);
        existing.maxLife = Math.max(existing.maxLife || 0, 8.5);
        addRipple(existing.x, existing.y + 22, 68, existing.color || al.color);
        return;
      }
      const ang = -1.05 + (rosterLen > 1 ? (idx / (rosterLen - 1)) * 2.1 : 0);
      const ax = p.x + Math.cos(ang) * 78;
      const ay = p.y + Math.sin(ang) * 46;
      addRipple(ax, ay + 22, 68, al.color);
      arena.activeAllies.push({
        id: al.id, name: al.name, art: al.art, color: al.color, style: al.style,
        x: ax, y: ay, facing: p.facing, life: 8.5, maxLife: 8.5, atkCd: 0.45 + idx * 0.22
      });
    });

    arena.zones.push({
      kind: "lotus_heal", x: p.x, y: p.y, r: 145, life: 5.0
    });
    if (hasLu) {
      p.shieldHp = Math.min(Math.round(st.maxHp * 0.45), (p.shieldHp || 0) + Math.round(st.maxHp * 0.24));
      game.mp = Math.min(st.maxMp, (game.mp || 0) + Math.round(st.maxMp * 0.35));
    }
    addFloat(`故人真身降临 ×${rosterLen} · 协同御敌！`, p.x, p.y - 62, "#ffe89e", 21, true);
    arena.slashes.push({ x: p.x + p.facing * 85, y: p.y, r: 195, ang: p.facing > 0 ? 0 : Math.PI, t: 0, color: "#f8e3ac", heavy: true });

    const prevBucket = arena.currentDmgBucket;
    arena.currentDmgBucket = "ally_pet";
    const mult = 1.65 + allyCount * 0.30;
    arena.enemies.slice().forEach(e => {
      if (Math.hypot(e.x - p.x, e.y - p.y) < 320) {
        e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2 + (hasYan ? 1 : 0));
        damageEnemy(e, Math.round(st.atk * mult), false, 30 + (hasPei ? 18 : 0), Math.atan2(e.y - p.y, e.x - p.x), 8, true);
      }
    });
    arena.currentDmgBucket = prevBucket;
    updateHud();
  }

  function castPetUltimate() {
    if (!game) return;
    if (!guardActionRealm("pet")) return;
    if (!game.pet || !game.pet.id || !SPIRIT_PETS[game.pet.id]) {
      if (typeof V9Systems !== "undefined") V9Systems.openDestinyScroll("destiny");
      else toggleDrawer("cultivate");
      showToast("请在【内视命盘 → 本命灵宠】中缔结随行灵兽！");
      return;
    }
    if ((arena.petUltCd || 0) > 0) return;
    if (!consumePlayerMp(22, "灵宠觉醒技")) return;
    const sp = SPIRIT_PETS[game.pet.id];
    const p = arena.player;
    const st = getCombatStats(game);
    const pa = (typeof V9Systems !== "undefined" && typeof V9Systems.ensurePetActor === "function") ? V9Systems.ensurePetActor() : null;
    if (pa) {
      pa.animState = "attack";
      pa.actionTimer = 0.85;
      pa.dharmaBoost = 1.4;
    }
    const ox = pa ? pa.x : p.x;
    const oy = pa ? pa.y : p.y;
    const swiftOn = hasPetSkill(game, "swift_bond");
    const furyOn = hasPetSkill(game, "fury_fang");
    const wrathOn = hasPetSkill(game, "celestial_wrath");
    const siphonOn = hasPetSkill(game, "soul_siphon");
    const twinOn = hasPetSkill(game, "twin_resonance");
    const lvScale = (1 + ((game.pet.level || 1) - 1) * 0.20) * (furyOn ? 1.35 : 1.0) * (wrathOn ? 1.55 : 1.0);
    const posMult = furyOn ? 1.5 : 1.0;
    const forceCrit = wrathOn;
    const daoCdMult = (st && st.daoAge && st.daoAge.cdMult) ? st.daoAge.cdMult : 1.0;
    arena.petUltCd = Math.max(5.5, ((hasLaw(game, "beast_soul") ? 11.0 : 15.5) - (swiftOn ? 2.5 : 0)) * daoCdMult);
    arena.camZoom = Math.max(arena.camZoom || 1, 1.055);
    arena.shake = Math.max(arena.shake || 0, 10);
    Sound.fanfare();
    Sound.drum(0.22);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "relic_cast", moveName: "灵宠觉醒", form: game.weaponForm || "sword", aim: p.facing < 0 ? Math.PI : 0, duration: 0.30 });
    }
    const prevPetBucket = arena.currentDmgBucket;
    arena.currentDmgBucket = "ally_pet";

    if (sp.id === "fox") {
      addFloat("青丘火狐 · 九尾焚天火莲", ox, oy - 56, "#ff9f68", 21, true);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        arena.projectiles.push({
          friendly: true, kind: "crescent", x: ox, y: oy - 8,
          vx: Math.cos(a) * 12.5, vy: Math.sin(a) * 8.5, ang: a, r: 54,
          dmg: Math.round(st.atk * 1.25 * lvScale), postureDmg: Math.round(16 * posMult), knock: 6, addMark: 2, life: 0.68,
          forceCrit, pierced: new Set(), color: "#ff8a5b", dmgBucket: "ally_pet"
        });
      }
    } else if (sp.id === "turtle") {
      addFloat("玄水灵龟 · 玄武不动金钟", ox, oy - 56, "#70ffe6", 21, true);
      game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.28));
      p.shieldHp = Math.min(Math.round(st.maxHp * 0.55), (p.shieldHp || 0) + Math.round(st.maxHp * 0.26 * lvScale));
      p.invuln = Math.max(p.invuln, 1.3);
      addRipple(ox, oy + 16, 195, "#70ffe6");
      arena.enemies.slice().forEach(e => {
        e.chillTimer = 4.0;
        damageEnemy(e, Math.round(st.atk * 1.35 * lvScale), forceCrit, Math.round(24 * posMult), Math.atan2(e.y - oy, e.x - ox), 10, true);
      });
    } else if (sp.id === "sword_spirit") {
      addFloat("太虚剑灵 · 百剑归元斩", ox, oy - 56, "#ffe28a", 21, true);
      game.mp = Math.min(st.maxMp, (game.mp || 0) + Math.round(st.maxMp * 0.45));
      p.recallCd = 0;
      addRipple(ox, oy + 12, 160, "#ffe28a");
      arena.enemies.slice().forEach(e => {
        e.swordMarks = 6;
        arena.skyBolts.push({ x: e.x, y: e.y, t: 0, color: "#ffe28a" });
        damageEnemy(e, Math.round(st.atk * 1.75 * lvScale), forceCrit, Math.round(32 * posMult), 0, 6, true);
      });
    } else {
      addFloat("九霄雷鹏 · 万雷劫狱破", ox, oy - 56, "#d69eff", 21, true);
      addRipple(ox, oy + 12, 170, "#d69eff");
      arena.enemies.slice().forEach(e => {
        arena.skyBolts.push({ x: e.x, y: e.y, t: 0, color: "#d69eff" });
        e.swordMarks = Math.min(6, (e.swordMarks || 0) + 3);
        damageEnemy(e, Math.round(st.atk * 1.85 * lvScale), forceCrit, Math.round(36 * posMult), 0, 7, true);
      });
    }

    if (twinOn) {
      const liveFoes = arena.enemies.filter(e => e && e.hp > 0);
      for (let k = 0; k < 2 && liveFoes.length > 0; k++) {
        const tgt = liveFoes[k % liveFoes.length];
        if (tgt && tgt.hp > 0) {
          arena.skyBolts.push({ x: tgt.x + (k === 0 ? -18 : 18), y: tgt.y, t: 0, color: "#80ecff" });
          tgt.swordMarks = Math.min(6, (tgt.swordMarks || 0) + 1);
          damageEnemy(tgt, Math.round(st.atk * 0.65 * lvScale), forceCrit, Math.round(14 * posMult), 0, 4, true);
        }
      }
      addFloat("双灵连击 · 双雷追击", ox, oy - 78, "#80ecff", 16, true);
    }
    arena.currentDmgBucket = prevPetBucket;
    if (siphonOn) {
      game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.25));
      game.mp = Math.min(st.maxMp, (game.mp || 0) + 30);
      p.invuln = Math.max(p.invuln, 1.2);
      addFloat("返璞归元 · 血+25% 灵+30", p.x, p.y - 84, "#70ffe6", 16, true);
    }
    if (wrathOn) {
      p.petBuffTimer = 6.0;
      addFloat("兽魂沸腾 · 攻+16% 速+15%", p.x, p.y - 92, "#ffd166", 17, true);
    }
    updateHud();
  }

  function useQuickHealingPill() {
    if (!game) return;
    if (!game.gourd) refillImmortalGourd();
    const hasGourdSip = (game.gourd.charges || 0) > 0;
    const hasReservePill = (game.inventory.healing_pill || 0) > 0;
    if (!hasGourdSip && !hasReservePill) {
      showToast("本命仙葫灵酿已尽 · 识破剑反可回酿，或按 H 回洞府满酿！", { tier: 1, key: "c12_gourd_empty", throttleMs: 4000 });
      return;
    }
    const p = arena.player;
    const st = getCombatStats(game);
    if (hasGourdSip) {
      game.gourd.charges -= 1;
      if (arena.encounterTelemetry) arena.encounterTelemetry.gourdUsed += 1;
    } else {
      game.inventory.healing_pill -= 1;
      if (arena.encounterTelemetry) arena.encounterTelemetry.healsUsed += 1;
    }
    if (!isPracticeModeActive() && !isSanctumDojoActive() && hasDestinyFruit(game, "glutton_pill")) {
      grantPermanentStatBonus(game, { atk: 6, hp: 18, source: "alchemy" });
    }
    const daoHealAmp = st.daoBonuses ? st.daoBonuses.healMult : 1.0;
    const daoShieldAmp = st.daoBonuses ? st.daoBonuses.shieldMult : 1.0;
    const shenAmp = (hasKeepsake(game, "shen") ? 1.25 : 1.0) * (getCurrentCelestialPhase().id === "dawn" ? COMBAT_RULE_PARAMS.celestialPhases.dawn.healAmp : 1.0) * daoHealAmp;
    const heal = Math.round(st.maxHp * (hasPact(game, "bitter_pill") ? 0.36 : 0.46) * shenAmp);
    game.hp = Math.min(st.maxHp, game.hp + heal);
    if (ensurePrimordialCrafts(game).goldenAcolyte) {
      arena.pillAcolyte = { active: true, x: p.x - p.facing * 52, y: p.y - 18, facing: p.facing, life: 14.0, atkCd: 0.25, fireCount: 0 };
      spawnDistortionRing(p.x, p.y, 145, "#ffd166");
      addFloat("👶 丹雷神引 ·【金甲丹童】显圣护法 (14s)！", p.x, p.y - 74, "#ffe28a", 19, true);
    }
    if (hasKeepsake(game, "shen")) {
      p.shieldHp = Math.max(p.shieldHp || 0, Math.round(st.maxHp * 0.18 * daoShieldAmp));
    }
    if (hasRunBoon("gourd_overload")) {
      const goP = COMBAT_RULE_PARAMS.runBoons.gourd_overload;
      const goTier = typeof getRunBoonTier === "function" ? getRunBoonTier("gourd_overload") : 1;
      const dur = goP.durationSec + (goTier >= 2 ? 4 : 0);
      p.boonOverloadTimer = dur;
      p.gourdHasteTimer = Math.max(p.gourdHasteTimer || 0, dur);
      p.hyperArmorTimer = Math.max(p.hyperArmorTimer || 0, goP.hyperArmorSec);
      if (goTier >= 2) game.mp = Math.min(st.maxMp, (game.mp || 0) + 40);
      addFloat(`✦ 仙酿剑狂 · 攻+${Math.round(goP.passiveAtkPct * 100)}% 速+${Math.round(goP.haste * 100)}% 霸体！`, p.x, p.y - 82, "#ffd166", 17, true);
    }
    if (typeof hasRunBoonSynergy === "function" && hasRunBoonSynergy("drunken_gold")) {
      const bonusSt = 18 + (arena.stageIdx || 0) * 8;
      if (!isPracticeModeActive() && !isSanctumDojoActive()) game.stones += bonusSt;
      p.ultCd = Math.max(0, (p.ultCd || 0) - 3.5);
      addFloat("醉剑点金", p.x, p.y - 96, "#ffe28a", 15, true);
    }

    Sound.gourdSipChime();
    GamepadSystem.rumble(0.35, 0.25, 85);
    const soaks = Array.isArray(game.gourd.soaks) ? game.gourd.soaks : [];
    const soakTags = [];
    if (soaks.includes("iron_lotus")) {
      p.hyperArmorTimer = Math.max(p.hyperArmorTimer || 0, 4.0);
      soakTags.push("金刚霸体");
    }
    if (soaks.includes("samadhi_fire")) {
      p.samadhiFireReady = true;
      soakTags.push("三昧真火附刃");
    }
    if (soaks.includes("wind_feather")) {
      p.gourdHasteTimer = 4.5;
      p.blinkCd = 0;
      soakTags.push("青鸾疾风");
    }
    if (soaks.includes("thunder_ginseng")) {
      soakTags.push("紫霄三雷");
      for (let k = 0; k < 3; k++) {
        const tgt = arena.enemies[k % Math.max(1, arena.enemies.length)];
        const tx = tgt ? tgt.x : (p.x + (k - 1) * 95);
        const ty = tgt ? tgt.y : (p.y + (k % 2 === 0 ? -45 : 45));
        arena.skyBolts.push({ x: tx, y: ty, t: 0, color: "#d69eff" });
        triggerElectroPoolReaction(tx, ty, st.atk * 1.15);
        if (tgt && tgt.hp > 0) damageEnemy(tgt, Math.round(st.atk * 1.35), true, 18, 0, 4, false);
      }
    }
    if (soaks.includes("crimson_vine")) {
      arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 35);
      p.gourdCritTimer = 5.0;
      soakTags.push("剑意+35%");
    }

    // V7.1 Active Gourd Soak Synergies (`仙酿共鸣秘方`)
    const gourdSyns = typeof getActiveGourdSynergies === "function" ? getActiveGourdSynergies(soaks) : [];
    for (const syn of gourdSyns) {
      if (syn.id === "thunder_fire_brew") {
        soakTags.push("雷火焚天");
        arena.fireZones.push({ x: p.x, y: p.y, r: 105, life: 3.2, tickCd: 0.16 });
        triggerElectroPoolReaction(p.x, p.y, st.atk * 1.45);
        spawnDistortionRing(p.x, p.y, 210, "#ff9e5e");
        arena.enemies.slice().forEach(e => {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 210) {
            e.burnTimer = Math.max(e.burnTimer || 0, 3.0);
            damageEnemy(e, Math.round(st.atk * 1.85), true, 26, Math.atan2(e.y - p.y, e.x - p.x), 8, false);
          }
        });
      } else if (syn.id === "mountain_ward_brew") {
        soakTags.push("不动如山");
        p.shieldHp = Math.min(Math.round(st.maxHp * 0.60), (p.shieldHp || 0) + Math.round(st.maxHp * 0.16));
        if (game.gourd) game.gourd.parryChargeProg = Math.max(game.gourd.parryChargeProg || 0, 1);
      } else if (syn.id === "crimson_gale_brew") {
        soakTags.push("惊鸿血沸");
        p.gourdHasteTimer = Math.max(p.gourdHasteTimer || 0, 6.5);
        p.gourdCritTimer = Math.max(p.gourdCritTimer || 0, 7.0);
        p.dashCd = 0;
      } else if (syn.id === "lotus_thunder_brew") {
        soakTags.push("莲华雷甲");
        p.shieldHp = Math.min(Math.round(st.maxHp * 0.60), (p.shieldHp || 0) + Math.round(st.maxHp * 0.14));
        if (p.slowTimer) p.slowTimer = 0;
      } else if (syn.id === "plum_fire_brew") {
        soakTags.push("寒梅真火");
        arena.swordIntent = Math.min(100, (arena.swordIntent || 0) + 20);
        p.samadhiExtraMarks = 2;
      } else if (syn.id === "gale_plum_brew") {
        soakTags.push("青鸾龙吟");
        p.gourdHasteTimer = Math.max(p.gourdHasteTimer || 0, 6.0);
        for (let gk = 0; gk < 3; gk++) {
          const ga = (p.facing >= 0 ? 0 : Math.PI) + (gk - 1) * 0.34;
          arena.projectiles.push({
            friendly: true, kind: "crescent", x: p.x, y: p.y - 10,
            vx: Math.cos(ga) * 14.5, vy: Math.sin(ga) * 10.5, ang: ga, r: 44,
            dmg: Math.round(st.atk * 1.15), heavyPosture: true, postureDmg: 16, knock: 5, addMark: 1, life: 0.52,
            pierced: new Set(), color: "#80ecff"
          });
        }
      }
    }

    const ks = getKarmaState(game);
    if (ks.mode === "righteous") {
      p.shieldHp = Math.min(Math.round(st.maxHp * 0.50), (p.shieldHp || 0) + Math.round(st.maxHp * 0.22));
      spawnDistortionRing(p.x, p.y, 165, "#70ffe6");
      arena.enemies.slice().forEach(e => {
        if (Math.hypot(e.x - p.x, e.y - p.y) < 195) {
          damageEnemy(e, Math.round(st.atk * 1.65), false, 24, Math.atan2(e.y - p.y, e.x - p.x), 8, false);
        }
      });
    }

    const lotusSyn = hasSynergy(game, "immortal_lotus");
    if (lotusSyn) {
      p.invuln = Math.max(p.invuln, 2.5);
      addFloat("★ 青莲不灭体 · 仙酿净世！", p.x, p.y - 78, "#ffe28a", 21, true);
    }
    addRipple(p.x, p.y + 28, lotusSyn ? 160 : 95, "#4ad2b8");
    addFloat(`🍶 九转仙葫 +${heal}${soakTags.length ? " · " + soakTags.slice(0, 2).join("/") : ""}`, p.x, p.y - (p.z || 0) - 52, "#70ffe6", 18, true);
    arena.slashes.push({ x: p.x, y: p.y, r: lotusSyn ? 240 : 125, ang: 0, t: 0, color: "#4ad2b8", heavy: lotusSyn });
    if (hasLaw(game, "pill_fire") || lotusSyn) {
      const rad = lotusSyn ? 300 : 195;
      arena.enemies.slice().forEach(e => {
        if (Math.hypot(e.x - p.x, e.y - p.y) < rad) {
          damageEnemy(e, Math.round(st.atk * (lotusSyn ? 3.4 : 2.45)), true, 32, Math.atan2(e.y - p.y, e.x - p.x), 10, true);
        }
      });
    }
    if (!isPracticeModeActive()) saveGame();
    updateHud();
  }

  function consumeInventoryItem(itemId) {
    if (!game || (game.inventory[itemId] || 0) < 1) return;
    const it = ITEMS[itemId];
    if (!it) return;
    const st = getCombatStats(game);

    if (itemId === "healing_pill") {
      useQuickHealingPill();
      if (drawerOpen) renderDrawerContent();
      return;
    }
    if (itemId === "spirit_pill") {
      game.inventory.spirit_pill -= 1;
      game.mp = st.maxMp;
      arena.player.recallCd = 0;
      arena.player.dashCd = 0;
      arena.player.ultCd = 0;
      arena.player.allyCd = 0;
      Sound.qiOrb(6);
      showToast("服下回灵丹 · 剑元全满且全技能冷却刷新！");
      saveGame(); updateHud();
      if (drawerOpen) renderDrawerContent();
      return;
    }
    if (itemId === "longevity_pill") {
      if (!guardNotInTribulation("渡劫中服延寿丹")) return;
      if (!guardNotPracticeMode("正式服丹成长")) return;
      const prevLf = getLifespanInfo(game);
      game.inventory.longevity_pill -= 1;
      game.lifespanBonusMonths = (game.lifespanBonusMonths || 0) + 360;
      const hpRes = grantPermanentStatBonus(game, { hp: 15, source: "alchemy" });
      const stNew = getCombatStats(game);
      if (hpRes.grantedHp > 0) game.hp = Math.min(stNew.maxHp, game.hp + hpRes.grantedHp);
      const lf = getLifespanInfo(game);
      if (!lf.isExhausted) {
        lifespanExhaustedPromptDismissed = false;
        pendingLifespanExhaustedPrompt = false;
      }
      if (Array.isArray(game.journal)) game.journal.unshift(`服下【延寿青莲丹】，寿元延至 ${lf.maxYears} 载！`);
      Sound.fanfare();
      addRipple(arena.player.x, arena.player.y + 18, 120, "#70ffe6");
      addFloat("🌿 延寿青莲丹 · 寿元 +30 载！", arena.player.x, arena.player.y - 54, "#70ffe6", 18, true);
      const reliefNote = (lf.status !== prevLf.status || lf.xpEfficiencyMult > prevLf.xpEfficiencyMult)
        ? `（寿元警报已解，修炼效率恢复至 ${Math.round(lf.xpEfficiencyMult * 100)}%！）`
        : "";
      showToast(hpRes.grantedHp > 0
        ? `🌿 服下【延寿青莲丹】· 寿元永久 +30 载（${lf.curYears}/${lf.maxYears} 载）且气血上限 +${hpRes.grantedHp}${hpRes.hpCapped ? `（丹道气血已达上限 ${hpRes.pg.alchemyHp}/${hpRes.caps.alchemyHp}）` : ""}！${reliefNote}`
        : `🌿 服下【延寿青莲丹】· 寿元永久 +30 载（${lf.curYears}/${lf.maxYears} 载，本境丹道永久气血已达上限 ${hpRes.pg.alchemyHp}/${hpRes.caps.alchemyHp}）！${reliefNote}`);
      saveGame(); updateHud();
      if (drawerOpen) renderDrawerContent();
      if (activeLifespanModalOpen) {
        activeLifespanModalOpen = false;
        if (drawerOpen) {
          const panel = document.getElementById("jade-panel");
          if (panel && (!lastModalTriggerEl || !lastModalTriggerEl.isConnected || !isElementFocusable(lastModalTriggerEl))) {
            const refreshedTrigger =
              panel.querySelector('#panel-scroll-body [data-use-item="longevity_pill"]') ||
              panel.querySelector('#panel-scroll-body [data-action="open-lifespan-exhausted"]') ||
              panel.querySelector('[data-close-drawer]');
            if (refreshedTrigger && isElementFocusable(refreshedTrigger)) {
              lastModalTriggerEl = refreshedTrigger;
            }
          }
        } else if (lastModalTriggerEl && lastModalTriggerEl.id === "hud-lifespan-badge" && (lastModalTriggerEl.style.display === "none" || !isElementFocusable(lastModalTriggerEl))) {
          const fallbackBtn = document.getElementById("btn-open-profile") || document.getElementById("btn-open-settings");
          if (fallbackBtn && isElementFocusable(fallbackBtn)) {
            lastModalTriggerEl = fallbackBtn;
          }
        }
        closeModal();
      } else if (drawerOpen && !cutscene.active) {
        const panel = document.getElementById("jade-panel");
        const bd = document.getElementById("modal-backdrop");
        if (panel && !(bd && bd.classList.contains("open"))) {
          const refreshedPillBtn = panel.querySelector('#panel-scroll-body [data-use-item="longevity_pill"]');
          if (refreshedPillBtn && isElementFocusable(refreshedPillBtn)) {
            try { refreshedPillBtn.focus({ preventScroll: true }); } catch (e) {}
          } else if (!panel.contains(document.activeElement)) {
            focusDialogSafely(panel);
          }
        }
      }
      return;
    }
    if (itemId === "blood_fury_pill") {
      if (!guardNotInTribulation("渡劫中服嗜血煞丹")) return;
      if (!guardNotPracticeMode("正式服丹成长")) return;
      const caps = getPermGrowthCaps(game);
      if ((game.atkFlatBonus || 0) >= caps.atkFlatBonus) {
        showToast(`本境永久剑攻已达上限（${game.atkFlatBonus}/${caps.atkFlatBonus}），破境后再服【嗜血煞丹】以免白损寿元！`);
        return;
      }
      game.inventory.blood_fury_pill -= 1;
      const atkRes = grantPermanentStatBonus(game, { atk: 10, source: "general" });
      game.karmaScore = Math.max(-100, Math.min(100, (game.karmaScore || 0) - 15));
      advanceLifespanMonths(24, "blood_fury_pill");
      const lf = getLifespanInfo(game);
      if (Array.isArray(game.journal)) game.journal.unshift(`吞服黑市【嗜血煞丹】，剑攻永久+${atkRes.grantedAtk}，折损2载寿元。`);
      Sound.clang(0.95, 0.14);
      addRipple(arena.player.x, arena.player.y + 18, 120, "#ff5263");
      addFloat(`🔥 嗜血煞丹 · 剑攻+${atkRes.grantedAtk} / 魔心-15！`, arena.player.x, arena.player.y - 54, "#ff7888", 18, true);
      showToast(`🔥 吞服【嗜血煞丹】· 剑攻永久 +${atkRes.grantedAtk}${atkRes.atkCapped ? `（已达本境上限 ${game.atkFlatBonus}/${caps.atkFlatBonus}）` : ""}、魔心 -15、骨龄 +2 载（当前 ${lf.curYears}/${lf.maxYears} 载）！`);
      saveGame(); updateHud();
      if (drawerOpen) renderDrawerContent();
      return;
    }
    if (it.kind === "breakthrough") {
      if (!guardNotInTribulation("渡劫中服破境丹")) return;
      if (!guardNotPracticeMode("正式服丹成长")) return;
      game.inventory[itemId] -= 1;
      const r = REALMS[game.realm];
      game.tribShield = (game.tribShield || 0) + 2;
      if (r.xpCap > 0 && game.xp < r.xpCap) {
        gainRealmXp(Math.ceil(r.xpCap * 0.60));
        showToast(`服下【${it.name}】· 修为暴涨60%并凝2层护脉丹障！`);
      } else {
        const hpRes = grantPermanentStatBonus(game, { hp: 18, source: "alchemy" });
        showToast(hpRes.grantedHp > 0
          ? `服下【${it.name}】· 渡劫护脉丹障+2，气血上限+${hpRes.grantedHp}${hpRes.hpCapped ? `（丹道气血已达上限 ${hpRes.pg.alchemyHp}/${hpRes.caps.alchemyHp}）` : ""}！`
          : `服下【${it.name}】· 渡劫护脉丹障+2（本境丹道永久气血已达上限 ${hpRes.pg.alchemyHp}/${hpRes.caps.alchemyHp}）！`);
      }
      Sound.fanfare();
      saveGame(); updateHud();
      if (drawerOpen) renderDrawerContent();
    }
  }

  // ==================== 8. LIVE TRIBULATION, ASCENSION CHOICE & UPGRADE CARDS ====================
  let activeFruitRerolls = 1;
  let activeFruitMeta = { isHeaven: false, lastIds: [] };
  let activeDraftRerolls = 1;
  let activeDraftMeta = { titleText: "", lastIds: [] };

  const REALM_UNLOCK_NOTICES = {
    mortal: "凡胎启剑：核心六招已备——左键挥剑、右键爆印、空格一闪、Q 仙葫、B 吐纳渡劫、H 听雨洞府",
    qi: "炼气初开：解封【三才剑阵 (Y)】【御风腾跃 (Z)】【法宝剑域 (E)】【故人助阵 (R)】【本命灵宠 (G)】，并开启八卦丹剑与太虚锁妖古塔",
    foundation: "筑基铸道：解封【双剑意姿态 (`)】【镇妖魂印 (C)】【缩地瞬身 (F)】【流派奥义 (X)】【道侣瞬切 (V)】【太虚剑匣 (1/2/3)】与护山大阵守卫战",
    golden: "金丹启星：解封太虚秘匣初阶【山海灵骑 (J)】【奇门八门阵 (U)】【自创剑谱 (7)】，并开启【九霄云海空战】与【太虚周天星图 (N)】",
    nascent: "元婴破虚：解封元婴法身【一气化三清 (4)】【法天象地 (O)】，并开启【九州灵脉远征 (8)】【太虚登仙台 (L)】与【万剑冢七阵连战】",
    spirit: "化神凌霄：解封化神绝巅【山河社稷图 (5)】【凌霄仙舟 (6)】，并开启【天道劫印契约】与【造化种子工坊】，可直指九霄天门飞升！",
    ascended: "白日飞升：已证道真仙！历世道果已铭刻【九世轮回殿】，可携轮回命格与剑意幻化开启高难【劫火周目】与锁妖塔极限冲层！"
  };

  function getTribulationAid(g) {
    const ch = g.choices || {};
    const sb = typeof getSanctumBonuses === "function" ? getSanctumBonuses(g) : { tribArrayMitigation: 0 };
    const guardId = (g && typeof g.tribulationGuardianNpcId === "string") ? g.tribulationGuardianNpcId : "";
    const shen = ch.shen_pact ? 25 : g.aids.shen ? 12 : 0;
    const pei = (ch.pei_pact ? 20 : g.aids.pei ? 10 : 0) + (guardId === "pei" ? 12 : 0);
    const arrayMitPct = Math.round((sb.tribArrayMitigation || 0) * 100);
    const totalMit = Math.min(0.62, (shen + pei + arrayMitPct) / 100);
    return {
      shen, pei, arrayMitPct, guardianId: guardId,
      mitigation: totalMit,
      slowTelegraph: guardId === "yan",
      counterAt: (ch.yan_mirror || guardId === "yan") ? 0.28 : 0.42,
      ember: !!ch.lu_farewell
    };
  }

  function openTribulationPrepModal() {
    if (!game || arena.tribulation) return;
    if (!guardNotPracticeMode("渡劫破境")) return;
    if (!guardNotInActiveTrialForTribulation()) return;
    const r = REALMS[game.realm];
    if (game.realm === "ascended") { openEndingModal(); return; }
    const bossGate = getBreakthroughBossGate(game);
    if (bossGate && bossGate.locked) {
      if (arena.player.meditating) toggleMeditation(false);
      const xpNote = (r.xpCap > 0 && game.xp < r.xpCap)
        ? `当前修为 ${Math.floor(num(game.xp, 0))}/${r.xpCap}（击败首领并攒满修为后方可启劫）`
        : `当前修为已圆满，击败首领后立即可引动天劫`;
      openModal(`
        <div class="drawer-mural-banner" style="height:92px;">
          <img src="${ART.banner_tribulation}" alt="九霄渡劫仪轨 · 首领门控" />
          <div class="drawer-mural-overlay">
            <div>
              <span class="cinnabar-seal">天劫受阻 · 首领门控</span>
              <h2 style="font-family:var(--font-serif);font-size:21px;color:#ffd89b;margin-top:4px;">${escapeHtml(r.name)} → 【${escapeHtml(bossGate.nextRealmName)}】尚未启封</h2>
            </div>
            <button type="button" class="btn-ghost" data-modal-close="1">暂缓 ✕</button>
          </div>
        </div>
        <div class="trib-path-card" style="gap:10px;border-color:rgba(255,196,112,0.58);">
          <div style="font-family:var(--font-serif);font-size:17px;font-weight:700;color:#ffd89b;">
            🔒 需先击败【${escapeHtml(bossGate.bossName)}】方可引动天劫
          </div>
          <p style="font-size:12px;color:var(--text-sub);line-height:1.55;">
            天道誓约：须先踏破【${escapeHtml(bossGate.stageName)}】，亲手斩落镇守首领【${escapeHtml(bossGate.bossTitle)}】，方可叩启【${escapeHtml(bossGate.nextRealmName)}】紫霄雷劫。
          </p>
          <div class="pity-bar-card">
            <span>目标秘境：<b>${escapeHtml(bossGate.stageName)}</b></span>
            <span style="color:#ffe28a;">${escapeHtml(xpNote)}</span>
          </div>
          <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn-ghost" data-modal-close="1">暂缓整备</button>
            <button type="button" class="btn-gold" id="btn-trib-goto-boss" data-trib-goto-boss="${bossGate.stageIdx}">⚔ 前往挑战【${escapeHtml(bossGate.bossName)}】</button>
          </div>
        </div>
      `, true);
      return;
    }
    if (r.xpCap > 0 && game.xp < r.xpCap) {
      showToast("按 B 周天吐纳或斩妖攒满修为槽即可开启渡劫仪轨！");
      return;
    }
    const nextRealmId = r.next || "ascended";
    const nextR = REALMS[nextRealmId];
    const st = getCombatStats(game);
    const pillId = r.pill;
    const pillSpec = pillId ? ITEMS[pillId] : null;
    const pillCount = pillId ? Math.max(0, Math.floor(num(game.inventory[pillId], 0))) : 0;
    const pillRecipe = pillId ? Object.values(RECIPES).find(rc => rc.output === pillId) : null;
    const aid = getTribulationAid(game);
    const guardNames = {
      shen: "沈清禾护坛(每波回春18%)",
      pei: "裴照护坛(-12%雷伤)",
      lu: "陆玄松护坛(+1层金钟丹障)",
      yan: "砚尘护坛(雷圈放缓15%·提前弹反)"
    };
    const aidsTxt = [
      aid.arrayMitPct > 0 ? `护山大阵抗雷(-${aid.arrayMitPct}%雷伤)` : null,
      aid.guardianId && guardNames[aid.guardianId] ? guardNames[aid.guardianId] : null,
      aid.shen ? `沈清禾·${aid.shen === 25 ? "灵枢药阵" : "护脉"}(-${aid.shen}%雷伤)` : null,
      aid.pei ? `裴照·护剑(-${aid.pei}%雷伤)` : null,
      game.aids.lu ? "陆玄松·满态入场" : null,
      aid.ember ? "山门薪火·半血以下弹雷恢复18%气血一次" : null,
      game.choices.yan_mirror ? "古镜澄明·雷圈蓄至28%即可弹反" : null
    ].filter(Boolean).join(" · ") || "暂无故人护阵";
    const bondedGuards = ["shen", "pei", "lu", "yan"].filter(nid => getCompanionBondTier(game, nid) >= 1);
    const guardPickerHtml = bondedGuards.length > 0 ? `
      <div class="trial-aid" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <b>入坛护法</b>
        ${bondedGuards.map(nid => `<button type="button" class="wb-tab-btn ${game.tribulationGuardianNpcId === nid ? "active" : ""}" style="padding:3px 9px;font-size:11px;" data-wb-trib-guardian="${nid}" data-trib-reopen="1">${NPC_META[nid].name}</button>`).join("")}
      </div>
    ` : "";

    if (arena.player.meditating) toggleMeditation(false);

    const waves = nextRealmId === "ascended" ? 4 : 3;
    const winCost = nextRealmId === "ascended" ? 0 : 12;
    const abort = previewLifespanImpact(game, 18);
    const thunderLoss = Math.round(SINGLE_HIT_CAP_RATIO * 100 * (1 - aid.mitigation));
    const pathBody = pillSpec ? `
      <div class="trib-prep-grid">
        <div class="trial-route">
          <div>
            <img alt="" src="${ART[pillSpec.art]}">
            <h3>携丹稳渡</h3>
            <small>${waves} 重天雷　·　${pillSpec.name} × ${num(pillCount)}</small>
          </div>
          <p>用一枚${pillSpec.name}换三层丹障，成功延寿十载。弹反一次或剩有丹障可得天道一品。</p>
          ${pillCount > 0
            ? `<button type="button" class="btn-jade" data-trib-start="pill">携${pillSpec.name}渡劫</button>`
            : pillRecipe ? `<button type="button" class="btn-jade" data-trib-craft-pill="${pillRecipe.id}">前往炼制${pillSpec.name}</button>`
            : `<button type="button" class="btn-ghost" disabled>缺少${pillSpec.name}</button>`}
        </div>
        <div class="trial-route hazardous">
          <div>
            <img alt="" src="${ART.item_soul}">
            <h3>逆天强渡</h3>
            <small>${waves + 2} 重天雷　·　丹障无效</small>
          </div>
          <p>落雷更密，每击约损 ${thunderLoss}% 气血。弹反两次可得天道一品，过劫另获灵石。</p>
          <button type="button" class="btn-gold" data-trib-start="defiant">无丹逆天强渡</button>
        </div>
      </div>
    ` : `
      <div class="trial-first">
        <div>
          <h3>初劫洗髓</h3>
          <p>三重天雷，无需丹药。走出雷圈或按空格迎雷，弹反一次即成天道一品。力竭后可用回春丹续命。</p>
        </div>
        <button type="button" class="btn-gold" data-trib-start="normal">引动初劫</button>
      </div>
    `;

    openModal(`
      <section class="journey ritual">
        <header>
          <img class="journey-land" src="${ART.banner_tribulation}" alt="">
          <div>
            <small>九霄渡劫仪轨　·　${r.name}圆满</small>
            <h2>${nextRealmId === "ascended" ? "白日飞升" : "冲击" + nextR.name}</h2>
            <span class="recap-record">气血 ${Math.round(game.hp)}/${st.maxHp}　·　护脉丹障 ${Math.max(0, Math.floor(num(game.tribShield, 0)))} 层</span>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂缓渡劫</button>
        </header>
        <div id="trib-prep-lifespan-preview">
          <b>寿元</b>　成功耗寿 ${winCost} 月　·　散功耗寿 18 月，保留 75% 修为
          ${abort.warningText ? `<strong>　${escapeHtml(abort.warningText)}</strong>` : ""}
        </div>
        ${pathBody}
        <div id="trib-rule-comparison">
          <b>道基</b>　天道一品以下，平安渡过得地道上品，服丹续命得人品。三品皆可晋升。
        </div>
        <div class="trial-aid"><b>护阵</b>　${aidsTxt}（总抗雷减免 ${Math.round((aid.mitigation || 0) * 100)}%）</div>
        ${guardPickerHtml}
        ${game.realm === "nascent" ? '<div id="trib-vol5-bridge-note">化神后重返九霄星盘，以山河图与仙舟迎战天门道影本体。</div>' : ""}
      </section>
    `, true);
  }

  function startLiveTribulation(opts = {}) {
    if (!game || arena.tribulation) return;
    if (!guardNotPracticeMode("渡劫破境")) return;
    if (!guardNotInActiveTrialForTribulation()) return;
    const r = REALMS[game.realm];
    if (game.realm === "ascended") { openEndingModal(); return; }
    const bossGate = getBreakthroughBossGate(game);
    if (bossGate && bossGate.locked) {
      showToast(`🔒 需先击败【${bossGate.bossName}】方可引动天劫！`);
      openTribulationPrepModal();
      return;
    }
    if (r.xpCap > 0 && game.xp < r.xpCap) { showToast("斩妖探索或按 B 周天吐纳攒满修为槽即可开启渡劫仪轨！"); return; }
    if (!opts || !opts.confirmed) {
      openTribulationPrepModal();
      return;
    }

    const mode = opts.mode || "normal";
    const nextRealmId = r.next || "ascended";
    let usedPill = false;
    let hardcore = false;

    if (mode === "pill" && r.pill) {
      if ((game.inventory[r.pill] || 0) < 1) {
        showToast(`缺少【${ITEMS[r.pill].name}】，请先炼制或选择无丹逆天强渡！`);
        openTribulationPrepModal();
        return;
      }
      game.inventory[r.pill] -= 1;
      game.tribShield = (game.tribShield || 0) + 3;
      usedPill = true;
    } else if (mode === "defiant") {
      hardcore = true;
    }

    const wasSanctum = !!arena.sanctumMode;
    resetPhotoModeOverlay({ skipCalmReeval: true });
    closeModal();
    closeDrawer();
    arena.stageEpoch += 1;
    arena.waveTransitioning = false;
    arena.sanctumMode = false;
    arena.bladeClash = null;
    if (wasSanctum) resetSanctumDojoCombatGauges();
    else purgeTransientCombatEntities({ clearPlayerBuffs: true });
    hideDojoControlBar();
    arena.enemies = arena.enemies.filter(e => !e.isDummy);
    arena.props = arena.props.filter(pr => !pr.isDojoProp && !pr.isDummy && !(wasSanctum || (pr.id && (pr.id.startsWith("hub_") || pr.id.startsWith("sanctum_") || pr.id === "cauldron_main"))));
    if (arena.nearbyProp && !arena.props.includes(arena.nearbyProp)) {
      arena.nearbyProp = null;
    }
    renderPropInteractHud();
    arena.defeatRevivesUsed = 0;
    resetEncounterTelemetry();
    flushAndEndMeditation();

    const activeAid = getTribulationAid(game);
    if (game.aids.lu || activeAid.guardianId === "lu") {
      const st = getCombatStats(game);
      game.hp = st.maxHp; game.mp = st.maxMp;
    }
    if (activeAid.guardianId === "lu" && !hardcore) {
      game.tribShield = (game.tribShield || 0) + 1;
      addFloat("陆玄松护坛 · 金钟护脉 +1 层！", arena.player.x, arena.player.y - 92, "#ffe28a", 15, true);
    }

    Sound.fanfare();
    Sound.drum(0.28);
    const baseWaves = nextRealmId === "ascended" ? 4 : 3;
    const totalWaves = hardcore ? baseWaves + 2 : baseWaves;
    arena.camZoom = 1.06;
    arena.tribulation = {
      nextRealm: nextRealmId,
      fromSanctum: wasSanctum,
      aid: activeAid,
      totalBolts: totalWaves,
      boltsLeft: totalWaves,
      cooldown: 0.25,
      parryCount: 0,
      usedPill,
      hardcore,
      strikes: []
    };
    const cutTitle = hardcore
      ? `逆天强渡 · 强化紫霄劫【${REALMS[nextRealmId].name}】`
      : `九霄紫霄雷劫 · 冲击【${REALMS[nextRealmId].name}】`;
    const cutSub = hardcore
      ? "无丹硬撼强化天劫！精准【空格一闪】弹反 ≥2 次方成天道一品！"
      : usedPill
        ? "带丹护脉，弹反一次或保留丹障，可得天道一品。"
        : "走位躲避紫电雷圈，或按【空格一闪】迎雷弹反凝天道一品！";
    showBossCutIn("banner_tribulation", cutTitle, cutSub);
    addFloat(hardcore ? "⚡ 无丹强渡 · 强化雷劫降临！" : "九霄紫霄雷劫降临 · 逆天破境！", arena.player.x, arena.player.y - 64, hardcore ? "#ff9e98" : "#ffe89e", 22, true);
    saveGame();
    updateHud();
  }

  function completeLiveTribulation() {
    if (!game || !arena.tribulation) return;
    const tb = arena.tribulation;
    const verdict = judgeSurvivedTrial(tb, arena.defeatRevivesUsed, game.tribShield);
    const {parries, requiredParries: reqParries, quality, qualityLabel, reason, multGain} = verdict;
    const isHeaven = quality === "heaven";
    arena.tribulation = null;

    game.realm = tb.nextRealm;
    // V6.5 Departure Overhaul: Never spawn legacy floor portals (`portal_next` / `ascend_gate`) on breakthrough!
    // In Sanctum the real Mountain Gate (`sanctum_gate`) launches expeditions; in cleared battlefields `#battle-clear-strip` updates live.
    if (game.realm === "spirit") {
      // Preserve earned V2 star rewards, but a Nascent kill cannot certify the finale.
      game.needsGateDuel = true;
    }
    if (arena.props && arena.props.length) {
      arena.props = arena.props.filter(pr => pr.id !== "portal_next" && pr.kind !== "ascend_gate" && pr.kind !== "portal");
    }
    if (typeof sceneDirector !== "undefined" && typeof sceneDirector.refreshClearStrip === "function") {
      sceneDirector.refreshClearStrip();
    }
    const newR = REALMS[game.realm];
    arena.lastTribulationSummary = {
      realm: game.realm,
      realmName: newR ? newR.name : game.realm,
      quality, qualityLabel,
      parryCount: parries,
      requiredParries: reqParries,
      usedPill: Boolean(tb.usedPill),
      hardcore: Boolean(tb.hardcore),
      reason
    };
    playtestTelemetry.tribulationAttempts += 1;
    playtestTelemetry.tribulationResult = Object.assign({}, arena.lastTribulationSummary);
    const overflowRatio = (tb.usedPill ? 0.55 : tb.hardcore ? 0.45 : 0.40) + (getSanctumLevel(game, "spirit_eye") >= 4 ? 0.15 : 0) + (game.perk === "calamity_phoenix" ? 0.15 : 0);
    const carry = newR.xpCap > 0 ? Math.min(Math.floor(newR.xpCap * overflowRatio), (game.overflowXp || 0) + (tb.usedPill ? Math.round(newR.xpCap * 0.10) : 0)) : 0;
    game.xp = carry;
    game.overflowXp = 0;
    game.foundationQuality[game.realm] = quality;
    game.statMultBonus = Number(((game.statMultBonus || 1) + multGain).toFixed(2));
    advanceOnboardingStep(3);
    if (tb.usedPill) {
      game.lifespanBonusMonths = (game.lifespanBonusMonths || 0) + 120;
      if (Array.isArray(game.journal)) game.journal.unshift(`【丹护渡劫】携破境丹稳晋${REALMS[game.realm].name}，延寿 +10 载并铸就${qualityLabel}根基！`);
    } else if (tb.hardcore) {
      game.defiantBreakthroughs = (game.defiantBreakthroughs || 0) + 1;
      const bonusStones = 100 + rankOf(game.realm) * 45;
      game.stones += bonusStones;
      if (Array.isArray(game.journal)) game.journal.unshift(`【逆天傲骨】无丹强渡${REALMS[game.realm].name}雷劫功成（弹反${tb.parryCount || 0}次），获赐 ${bonusStones} 灵石！`);
      showToast(`逆天强渡 · ${qualityLabel} · 获 ${bonusStones} 灵石`);
    }
    refreshMarketStock();
    if (typeof V9Systems !== "undefined") {
      V9Systems.recordChronicle(
        `realm_${game.realm}`,
        `渡劫破境 · 证道【${newR ? newR.name : game.realm}期】`,
        `引九霄紫霄雷劫淬炼道躯（${qualityLabel}），寿元与大道神通齐跃新境。`,
        { kind: "realm" }
      );
    }

    const st = getCombatStats(game);
    game.hp = st.maxHp; game.mp = st.maxMp;
    if (hasDestinyFruit(game, "lotus_body")) {
      arena.player.shieldHp = Math.round(st.maxHp * 0.35);
    }
    checkpoint = JSON.parse(JSON.stringify(game));

    syncFlyingSwords();
    arena.flash = 0.56; arena.flashColor = "#fff4c2"; arena.shake = Math.max(arena.shake || 0, 15); arena.camZoom = Math.max(arena.camZoom || 1, 1.07);
    for (let k = 0; k < 4; k++) {
      arena.skyBolts.push({ x: arena.player.x + (k - 1.5) * 55, y: arena.player.y, t: 0, color: "#ffe89e" });
    }
    Sound.fanfare();
    Sound.drum(0.28);

    if (game.realm === "ascended") {
      game.status = "ascended";
      if (!sandboxMode && !isPracticeModeActive()) {
        metaState.ascensions = (metaState.ascensions || 0) + 1;
        unlockAchievement("ach_ascend");
        saveMeta();
      }
      saveGame(); updateHud();
      openEndingModal();
      return;
    }
    if (game.realm === "qi") unlockAchievement("ach_qi");
    if (isHeaven) unlockAchievement("ach_heaven_core");

    if (game.realm !== "ascended") {
      advanceLifespanMonths(12, "tribulation_success", { silentToast: true });
      if (!getLifespanInfo(game).isExhausted) {
        lifespanExhaustedPromptDismissed = false;
        pendingLifespanExhaustedPrompt = false;
      }
    }

    const unlockMsg = REALM_UNLOCK_NOTICES[game.realm];
    const lfNew = getLifespanInfo(game);
    if (Array.isArray(game.journal)) game.journal.unshift(`破境晋升【${REALMS[game.realm].name}】，历劫一载，寿元增至 ${lfNew.maxYears} 载！`);
    if (unlockMsg) showToast(`★ ${unlockMsg}（寿元延至 ${lfNew.maxYears} 载！）`);
    else showToast(`★ 破境【${REALMS[game.realm].name}】功成 · 寿元延至 ${lfNew.maxYears} 载！`);

    addFloat(`${tb.hardcore ? "⚡ 逆天傲骨 · " : isHeaven ? "★ 天道一品 · " : ""}破境【${REALMS[game.realm].name}】· 寿元 ${lfNew.maxYears} 载！`, arena.player.x, arena.player.y - 64, "#fff4c2", 22, true);
    arena.enemies.slice().forEach(e => damageEnemy(e, Math.round(st.atk * 2.6), true, 48, 0, 9, true));
    queueNewUnlockCardsForState(game);
    // F07/F10 A5: Atomically persist destiny_fruit + chained iconic_draft into game.pendingRewards BEFORE saving, then let calm scheduler present them!
    const hasUnownedFruit = Object.values(DESTINY_FRUITS).some(f => !hasDestinyFruit(game, f.id));
    if (hasUnownedFruit) {
      enqueuePendingReward({ kind: "destiny_fruit", payload: { isHeaven }, persist: false });
    }
    enqueuePendingReward({
      kind: "iconic_draft",
      payload: { titleText: `${REALMS[game.realm].name}功成 · 参悟大道神通`, source: "tribulation" },
      persist: false
    });
    saveGame(); updateHud(true);
    activeFruitRerolls = 1;
    requestCalmReevaluation();
  }

  function openDestinyFruitModal(isHeaven, isReroll = false, recEventId = null) {
    if (!game) return;
    if (recEventId) activePendingRewardId = recEventId;
    if (!isReroll) { activeFruitRerolls = 1; activeFruitMeta = { isHeaven, lastIds: [] }; }
    const allUnowned = Object.values(DESTINY_FRUITS).filter(f => !hasDestinyFruit(game, f.id));
    if (!allUnowned.length) {
      if (activePendingRewardId) {
        const fruitEvId = activePendingRewardId;
        const res = commitPendingReward(fruitEvId, () => true);
        if (!res.ok) return;
        if (getPendingRewardsByKind("iconic_draft").length > 0) {
          requestCalmReevaluation({ immediate: isCombatCalm() });
          return;
        }
      }
      openIconicUpgradeDraft(`${REALMS[game.realm].name}功成 · 参悟大道神通`);
      return;
    }
    const freshPool = isReroll ? allUnowned.filter(f => !activeFruitMeta.lastIds.includes(f.id)) : allUnowned;
    const pool = freshPool.length >= 3 ? freshPool : allUnowned;
    const avail = shuffleFisherYates(pool).slice(0, 3);
    activeFruitMeta = { isHeaven, lastIds: avail.map(f => f.id) };
    const unlockBanner = REALM_UNLOCK_NOTICES[game.realm]
      ? `<div class="pity-bar-card" style="border-color:rgba(112,255,230,0.45);color:#9effec;"><span>★ ${REALM_UNLOCK_NOTICES[game.realm]}</span></div>`
      : "";
    const goldenCloudHint = (game.realm === "golden" && !game.cloudSeaCleared)
      ? `<div class="pity-bar-card" style="border-color:rgba(128,236,255,0.55);color:#c8f7ff;"><span>☁ 金丹高潮过渡关已启：择完道果后可由【舆图 / 仙阁·问道阶梯】起飞征战【九霄云海空战】，首破立得【破云证道印】(+12攻 · 为元婴期远征/登仙台提供+15%收益)！</span></div>`
      : "";

    const tribVerdictHtml = (() => {
      const sum = arena.lastTribulationSummary?.realm === game.realm ? arena.lastTribulationSummary : null;
      const qLabel = sum ? sum.qualityLabel : isHeaven ? "天道一品"
        : game.foundationQuality[game.realm] === "human" ? "人品" : "地道上品";
      const reasonTxt = sum ? sum.reason : "道基已存入修行记录。请选择一枚先天道果。";
      return `<div id="trib-verdict-summary" class="trib-verdict-box">
        <strong>✦ 破境评定：【${escapeHtml(qLabel)}】</strong> · <span>${escapeHtml(reasonTxt)}</span>
      </div>`;
    })();

    openModal(`
      <div class="drawer-mural-banner" style="height:104px;">
        <img src="${ART.banner_tribulation}" alt="逆天改命" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">${isHeaven ? "天道一品破境" : "渡劫功成"}</span>
            <h2 style="font-family:var(--font-serif);font-size:22px;color:var(--gold-bright);margin-top:4px;">晋升【${REALMS[game.realm].name}】· 择一逆天改命道果</h2>
          </div>
          <span class="tag-chip mythic">本世永久先天神通</span>
        </div>
      </div>
      ${tribVerdictHtml}
      ${unlockBanner}
      ${goldenCloudHint}
      <div class="law-draft-grid">
        ${avail.map(f => `
          <button class="law-card-btn" data-destiny-fruit="${f.id}">
            <img src="${ART[f.art]}" alt="${f.name}" />
            <div style="font-family:var(--font-serif);font-size:19px;font-weight:700;color:#fff3c4;">${f.name}</div>
            <span class="tag-chip mythic" style="font-size:11.5px;padding:3px 10px;">★ ${f.badge}</span>
            <span style="font-size:11.5px;color:var(--text-sub);line-height:1.45;">${f.desc}</span>
          </button>
        `).join("")}
      </div>
      <div class="draft-reroll-bar">
        <span>天机推演：可自选定格本世流派核心道果</span>
        ${activeFruitRerolls > 0 && allUnowned.length > 3 ? `<button type="button" class="btn-jade" data-action="reroll-destiny-fruit">天机重演（免费剩余 ${activeFruitRerolls} 次）</button>` : `<span style="color:var(--gold);">本次天机已定</span>`}
      </div>
    `, false, { kind: "destiny_fruit" });
  }

  function openWorldMapModal(focusNodeId = null) {
    if (!game) return;
    if (!guardNotInTribulation("九州舆图传送")) return;
    closeDrawer();
    const navSnap = buildNavigationSnapshot(game);
    const nodes = navSnap.mapNodes;
    if (focusNodeId && nodes.some(n => n.id === focusNodeId)) {
      selectedWorldMapNodeId = focusNodeId;
    } else if (!selectedWorldMapNodeId || !nodes.some(n => n.id === selectedWorldMapNodeId)) {
      const mainTarget = nodes.find(n => n.isMainTarget);
      const curNode = nodes.find(n => n.isCurrent);
      selectedWorldMapNodeId = (mainTarget && mainTarget.id) || (curNode && curNode.id) || "hub";
    }
    const sel = nodes.find(n => n.id === selectedWorldMapNodeId) || nodes[0];
    const cloudOk = isEcosystemSystemUnlocked(game, "cloud_sea_trial");
    const spireOk = isEcosystemSystemUnlocked(game, "celestial_spire");
    const defOk = isEcosystemSystemUnlocked(game, "sect_defense");
    const rushOk = isEcosystemSystemUnlocked(game, "sword_tomb_rush");
    const ecoLockTag = (sysId, fallback) => {
      const sp = getEcosystemSystemSpec(sysId);
      return (sp && REALMS[sp.min]) ? `${REALMS[sp.min].name}启` : fallback;
    };

    const nodeById = new Map(nodes.map(n => [n.id, n]));
    const drawnPairs = new Set();
    const svgLines = [];
    nodes.forEach(a => {
      (a.links || []).forEach(tid => {
        const b = nodeById.get(tid);
        if (!b) return;
        const pairKey = a.id < b.id ? `${a.id}__${b.id}` : `${b.id}__${a.id}`;
        if (drawnPairs.has(pairKey)) return;
        drawnPairs.add(pairKey);
        const isSideLink = a.tier === "side" || b.tier === "side";
        svgLines.push(`<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="${isSideLink ? "rgba(185,152,250,0.68)" : "rgba(216,179,106,0.72)"}" stroke-width="${isSideLink ? "1.6" : "2.2"}" ${isSideLink ? 'stroke-dasharray="5 4"' : ""} />`);
      });
    });

    const selSem = sel.tier === "main" ? "main" : sel.tier === "side" ? "side" : "system";
    const selTierLbl = sel.tier === "main"
      ? (sel.chapterIdx ? `第${sel.chapterIdx}卷 · 主线` : "主线")
      : sel.tier === "side"
        ? "支线 · 试炼"
        : "安全洞府";
    const enterBtnLabel = !sel.unlocked
      ? `🔒 ${sel.lockReason || "未解锁"}`
      : sel.kind === "hub"
        ? "御剑返回洞府 ▸"
        : sel.kind === "chapter5_marker"
          ? "前往第五卷推进 ▸"
          : "御剑前往 ▸";

    openModal(`
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${renderSemanticTag("main", "九州山海卷")}
          <span style="font-family:var(--font-serif);font-size:var(--fs-xl);font-weight:700;color:var(--gold-bright);">千里江山 · 预览选域舆图</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn-tertiary btn-ghost" style="padding:3px 9px;font-size:var(--fs-xs);" data-open-goals="mainline">■ 主线·卷</button>
          <button type="button" class="btn-tertiary btn-ghost" style="padding:3px 9px;font-size:var(--fs-xs);" data-open-goals="trials">● 支线·试炼</button>
          <button type="button" class="btn-tertiary btn-ghost" style="padding:3px 9px;font-size:var(--fs-xs);" data-open-goals="companions">♥ 故人线</button>
          <button type="button" class="btn-tertiary btn-ghost" style="padding:3px 9px;font-size:var(--fs-xs);" data-open-goals="bounties">⬡ 悬赏</button>
          <button type="button" class="btn-tertiary btn-ghost" data-modal-close="1">收起舆图 ×</button>
        </div>
      </div>
      <div class="modal-body">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn-tertiary btn-ghost is-side ${cloudOk ? "" : "eco-locked-btn is-locked"}" style="border-color:#80ecff;color:#b8f7ff;padding:4px 9px;font-size:var(--fs-xs);" data-action="start-cloud-sea" data-eco-lock-tag="${ecoLockTag("cloud_sea_trial", "金丹启")}">${cloudOk ? "☁ 九霄云海空战" : "🔒 九霄空战"}</button>
          <button type="button" class="btn-tertiary btn-ghost is-side ${spireOk ? "" : "eco-locked-btn is-locked"}" style="border-color:#ff9eff;color:#f5d0ff;padding:4px 9px;font-size:var(--fs-xs);" data-action="open-celestial-spire" data-eco-lock-tag="${ecoLockTag("celestial_spire", "元婴启")}">${spireOk ? "🏯 太虚登仙台(肉鸽)" : "🔒 登仙台"}</button>
          <button type="button" class="btn-tertiary btn-ghost is-side ${defOk ? "" : "eco-locked-btn is-locked"}" style="border-color:#70ffe6;color:#9effec;padding:4px 9px;font-size:var(--fs-xs);" data-action="start-sect-defense" data-eco-lock-tag="${ecoLockTag("sect_defense", "筑基启")}">${defOk ? "🛡 护山守卫战" : "🔒 护山战"}</button>
          <button type="button" class="btn-primary btn-gold is-side ${rushOk ? "" : "eco-locked-btn is-locked"}" style="padding:4px 10px;font-size:var(--fs-xs);" data-start-rush="7" data-eco-lock-tag="${ecoLockTag("sword_tomb_rush", "元婴启")}">${rushOk ? "🐉 太古烛龙(练习)" : "🔒 太古烛龙"}</button>
        </div>
        <div class="kyushu-map-stage">
          <img src="${ART.map_kyushu_scroll}" alt="九州山海舆图" />
          <svg class="kyushu-map-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            ${svgLines.join("")}
          </svg>
          ${nodes.map(nd => {
            const towerBestMap = Math.max(Math.floor(num(game.towerBest, 0)), Math.floor(num(metaState.bestTower, 0)));
            const starStr = nd.kind === "stage"
              ? `${stageStarsToGrade(nd.stars)} · ${"★".repeat(nd.stars)}${"☆".repeat(Math.max(0, 3 - nd.stars))}`
              : nd.kind === "tower"
                ? `最高 #${Math.max(1, towerBestMap)} 层${towerBestMap >= 1 ? ` (${computeModeGrade("demon_tower", { floor: towerBestMap })}级)` : ""}`
                : nd.kind === "chapter5_marker"
                  ? "第五卷叙事节点"
                  : nd.kind === "boss_rush"
                    ? (metaState.bestRushGrade ? `七阵连战 · ${escapeHtml(metaState.bestRushGrade)} 级` : "七阵踏天连战")
                    : "安全休整";
            const isSel = nd.id === sel.id;
            return `
              <button type="button"
                class="kyushu-node-btn map-tier-${nd.tier} ${nd.isCurrent ? "current-loc" : ""} ${nd.kind === "hub" ? "hub-loc" : ""} ${isSel ? "is-selected" : ""} ${nd.isMainTarget ? "is-main-target" : ""} ${nd.unlocked ? "" : "is-locked"}"
                style="left:${nd.x}%;top:${nd.y}%;"
                data-map-node="${nd.id}"
                data-node-tier="${nd.tier}"
                data-node-shape="${nd.shape}"
                aria-pressed="${isSel ? "true" : "false"}"
                data-tip="${escTip(nd.name + " · " + nd.sub, `特产：${nd.drop}（点击先预览详情，不立即传送）`)}">
                <span class="kyushu-node-title">${nd.name}</span>
                <span class="kyushu-node-sub">${nd.unlocked ? nd.sub : `🔒 ${REALMS[nd.min].name}开启`}</span>
                <span class="kyushu-node-stars">${starStr}</span>
              </button>
            `;
          }).join("")}
        </div>
        <div id="world-map-preview-strip" data-preview-node="${escapeHtml(sel.id)}">
          <div style="display:flex;flex-direction:column;gap:4px;flex:1;min-width:220px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${renderSemanticTag(selSem, selTierLbl)}
              <strong style="font-family:var(--font-serif);font-size:var(--fs-lg);color:var(--gold-bright);">${escapeHtml(sel.name)}</strong>
              <span class="tag-chip ${sel.unlocked ? "done" : "is-locked"}">${sel.unlocked ? "已解锁" : escapeHtml(sel.lockReason)}</span>
              ${sel.kind === "stage" ? `<span class="tag-chip ${sel.stars >= 3 ? "mythic" : sel.stars > 0 ? "done" : ""}">${stageStarsToGrade(sel.stars)} 级 (${"★".repeat(sel.stars)}${"☆".repeat(Math.max(0, 3 - sel.stars))})</span>` : ""}
            </div>
            <div style="font-size:var(--fs-sm);color:var(--text-main);">产出与机缘：${escapeHtml(sel.drop)}</div>
            <div style="font-size:var(--fs-xs);color:var(--text-sub);">解锁/路径：${escapeHtml(sel.reqText || sel.sub)}${sel.isMainTarget && navSnap.nextMainline && navSnap.nextMainline.stepText ? ` ｜ 当前主线：${escapeHtml(navSnap.nextMainline.stepText)}` : ""}</div>
            ${(() => {
              if (sel.kind !== "stage") return "";
              const rsPrev = computeMainlineRealmScaling(sel.stageIdx, game.realm, true);
              if (!rsPrev.active) return "";
              return `<div id="world-map-scaling-badge" style="font-size:var(--fs-xs);color:#ffd98a;line-height:1.4;">⚖ 敌群随【${escapeHtml(REALMS[game.realm].name)}期】动态同步 · 灵石 ×${rsPrev.stoneMult}</div>`;
            })()}
            ${(() => {
              const guide = sel.chapterIdx ? VOLUME_CAMPAIGN_GUIDE.find(v => v.volIndex === sel.chapterIdx) : null;
              if (!guide) return "";
              const vol5Extra = sel.id === "ch5_resonance"
                ? (() => {
                    const snap5 = buildVol5ResonanceSnapshot(game);
                    return ` ｜ 实时进度：法则 ${snap5.lawCount}/${snap5.lawNeed} · 法宝★${snap5.relicStars}/${snap5.relicNeed} · 诸天共鸣 ${snap5.resonance.activeCount}/6`;
                  })()
                : "";
              return `<div id="world-map-vol-brief" style="font-size:var(--fs-xs);color:#9effec;line-height:1.4;">⚔ 考题（${escapeHtml(guide.enemyExam.bossName)}）：${escapeHtml(guide.enemyExam.counter)} ｜ 收益：${escapeHtml(guide.growthPayoff)}${escapeHtml(vol5Extra)}</div>`;
            })()}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
            ${sel.kind === "stage" ? (() => {
              const sw = getStageSweepStatus(game, sel.stageIdx);
              const swLabel = sw.canSweep
                ? `⚡ 扫荡秘境 (免耗寿 · 余 ${sw.remaining}/${sw.maxPerDay})`
                : sw.reason === "on_cooldown"
                  ? `⏳ 扫荡冷却 (${sw.cooldownSec}s)`
                  : sw.reason === "quota_exhausted"
                    ? `今日已扫荡满 (0/${sw.maxPerDay})`
                    : sw.reason === "practice_mode"
                      ? "🔒 练习模式禁扫荡"
                      : sw.reason === "stage_locked"
                        ? "🔒 未解锁"
                        : "🔒 需三星(S级)扫荡";
              const hardDisabled = !sw.eligible;
              return `<button type="button" id="btn-map-sweep-stage" class="${sw.canSweep ? "btn-secondary btn-jade" : "btn-tertiary btn-ghost is-locked"}" data-open-stage-sweep="${sel.stageIdx}" data-sweep-origin="world_map" ${hardDisabled ? "disabled" : ""} aria-disabled="${sw.canSweep ? "false" : "true"}" title="${escapeHtml(sw.reasonText)}">${escapeHtml(swLabel)}</button>`;
            })() : ""}
            <button type="button" id="btn-map-enter-node" class="${sel.unlocked ? "btn-primary btn-gold" : "btn-tertiary btn-ghost is-locked"}" data-map-enter="${escapeHtml(sel.id)}" ${sel.unlocked ? "" : "disabled"}>${escapeHtml(enterBtnLabel)}</button>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <span style="font-size:var(--fs-xs);color:var(--text-sub);">点击地图节点先预览条件与产出（不自动传送），再点击【御剑前往】出征；<b style="color:var(--gold-bright);">M</b> 舆图 · <b style="color:var(--gold-bright);">T</b> 问道录 · <b style="color:var(--gold-bright);">H</b> 洞府。</span>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn-tertiary btn-ghost" style="padding:2px 8px;font-size:var(--fs-xs);border-color:rgba(112,255,230,0.45);color:#9effec;" data-action="open-ascension-roadmap">📊 问道阶梯</button>
          <span style="color:var(--jade);font-size:var(--fs-xs);">当前境界：${REALMS[game.realm].name}</span>
        </div>
      </div>
    `, true, { tier: "info" });
  }

  function openEncounterModal(forcedSecretIdx = null) {
    if (!game) return;
    if (!guardNotInTribulation("上古奇遇")) return;
    if (forcedSecretIdx === null && getNextAvailableKarmaDilemma(game) && ((game.karmaEventsDone || 0) < 2 || Math.random() < 0.65)) {
      openKarmaDilemmaModal();
      return;
    }
    const evSpec = forcedSecretIdx !== null
      ? SECRET_ENCOUNTERS[forcedSecretIdx % SECRET_ENCOUNTERS.length]
      : SECRET_ENCOUNTERS[Math.floor(Math.random() * SECRET_ENCOUNTERS.length)];
    const ks = getKarmaState(game);
    const karmaExtra = (KARMA_ENCOUNTER_EXTRAS[evSpec.id] && ks.mode !== "neutral") ? KARMA_ENCOUNTER_EXTRAS[evSpec.id][ks.mode] : null;
    openModal(`
      <div class="drawer-mural-banner" style="height:96px;">
        <img src="${ART[evSpec.banner]}" alt="${evSpec.title}" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">${evSpec.seal}</span>
            <h2 style="font-family:var(--font-serif);font-size:21px;color:var(--gold-bright);margin-top:4px;">${evSpec.title}</h2>
          </div>
          <span class="tag-chip done">道心抉择 · ${ks.label}</span>
        </div>
      </div>
      <p style="font-size:13px;color:var(--text-main);line-height:1.65;padding:4px 6px;">${evSpec.desc}</p>
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${evSpec.options.map(o => `
          <button type="button" class="encounter-opt-btn" data-enc-id="${evSpec.id}" data-enc-opt="${o.id}">
            <div>
              <div style="font-family:var(--font-serif);font-size:15px;font-weight:700;color:#fff2c2;">${o.label}</div>
              <div style="font-size:11.5px;color:var(--jade);margin-top:3px;">${o.detail}</div>
            </div>
            <span class="tag-chip mythic">抉择 ▸</span>
          </button>
        `).join("")}
        ${karmaExtra ? `
          <button type="button" class="encounter-opt-btn" style="border-color:${ks.mode === "demonic" ? "rgba(255,92,108,0.72)" : "rgba(112,255,230,0.72)"};background:${ks.mode === "demonic" ? "linear-gradient(155deg,rgba(54,12,24,0.95),rgba(22,7,14,0.97))" : "linear-gradient(155deg,rgba(10,44,48,0.95),rgba(6,20,26,0.97))"};" data-enc-id="${evSpec.id}" data-enc-opt="${karmaExtra.id}" data-enc-karma="${ks.mode}">
            <div>
              <div style="font-family:var(--font-serif);font-size:15px;font-weight:700;color:${ks.mode === "demonic" ? "#ffd2d8" : "#c4fff4"};">${karmaExtra.label}</div>
              <div style="font-size:11.5px;color:${ks.mode === "demonic" ? "#ff9eaa" : "#80ffea"};margin-top:3px;">${karmaExtra.detail}</div>
            </div>
            <span class="tag-chip ${ks.mode === "demonic" ? "mythic" : "done"}">${ks.mode === "demonic" ? "魔心专属 ▸" : "正道专属 ▸"}</span>
          </button>
        ` : ""}
      </div>
    `, false, { kind: "encounter" });
  }

  function isAllDaoLawsCollected(g) {
    if (!g || !Array.isArray(g.laws)) return false;
    return Object.keys(DAO_LAWS).every(id => g.laws.includes(id));
  }

  function openIconicUpgradeDraft(titleText, isReroll = false, opts = {}) {
    if (!game) return;
    if (opts && opts.eventId) activePendingRewardId = opts.eventId;
    const draftSource = (opts && opts.source) || (isReroll && activeDraftMeta && activeDraftMeta.source) || "default";
    if (!isReroll) {
      const extraRerolls = Math.max(0, Math.floor(num(opts && opts.extraRerolls, 0)));
      activeDraftRerolls = 1 + getSanctumBonuses(game).bonusLawRerolls + extraRerolls;
      activeDraftMeta = { titleText, lastIds: [], source: draftSource };
    }
    const petCandidates = [];
    if (!game.pet.id) {
      shuffleFisherYates(Object.values(SPIRIT_PETS)).slice(0, 2).forEach(sp => {
        petCandidates.push({
          pickType: "pet", id: sp.id, art: sp.art, name: sp.name,
          badge: sp.skill,
          sub: sp.desc,
          completesSyn: false
        });
      });
    }
    const unownedLaws = Object.values(DAO_LAWS).filter(l => !game.laws.includes(l.id));
    const freshLaws = isReroll ? unownedLaws.filter(l => !activeDraftMeta.lastIds.includes(l.id)) : unownedLaws;
    const preferCats = (opts && Array.isArray(opts.preferCats) && opts.preferCats.length)
      ? opts.preferCats
      : (isReroll && activeDraftMeta && Array.isArray(activeDraftMeta.preferCats) ? activeDraftMeta.preferCats : []);
    const baseShuffled = shuffleFisherYates(freshLaws.length >= 2 ? freshLaws : unownedLaws);
    // If rough jade appraisal identified a preferred elemental vein, softly elevate matching laws to the front!
    const orderedLaws = preferCats.length > 0
      ? [...baseShuffled.filter(l => preferCats.includes(l.cat)), ...baseShuffled.filter(l => !preferCats.includes(l.cat))]
      : baseShuffled;
    const lawPool = orderedLaws.map(l => {
      const completesSyn = SYNERGIES.find(syn => !syn.active(game) && syn.active(Object.assign({}, game, { laws: game.laws.concat(l.id) })));
      const liveNote = getLawLiveContributionText(game, l.id);
      return {
        pickType: "law", id: l.id, art: LAW_ICONS[l.id] || "icon_blade", name: l.name,
        badge: completesSyn ? `★ 必成羁绊【${completesSyn.name}】` : (LAW_SHORT_BADGE[l.id] || l.cat),
        sub: liveNote ? `${l.desc}（${liveNote}）` : l.desc,
        completesSyn: !!completesSyn
      };
    });

    // Deterministic Synergy Pity: if any unowned law completes a synergy, guarantee it in slot 1!
    const synLaws = lawPool.filter(c => c.completesSyn);
    const otherLaws = lawPool.filter(c => !c.completesSyn);
    const picks = [];
    if (synLaws.length > 0) picks.push(synLaws[0]);
    if (petCandidates.length > 0 && picks.length < 3) picks.push(petCandidates[0]);
    for (const c of [...synLaws.slice(1), ...otherLaws, ...petCandidates.slice(1)]) {
      if (picks.length >= 3) break;
      if (!picks.some(p => p.id === c.id)) picks.push(c);
    }
    activeDraftMeta = { titleText, lastIds: picks.map(c => c.id), source: draftSource, preferCats };

    if (picks.length === 0) {
      const fallbackStones = (activeDraftMeta && activeDraftMeta.source === "jade_wager") ? 30 : 120;
      if (activePendingRewardId) {
        const res = commitPendingReward(activePendingRewardId, () => {
          game.stones += fallbackStones;
          return true;
        });
        if (res.ok) {
          showToast(`诸法皆通 · 获赐 ${fallbackStones} 灵石！`);
          updateHud();
        }
        return;
      }
      game.stones += fallbackStones;
      showToast(`诸法皆通 · 获赐 ${fallbackStones} 灵石！`);
      saveGame();
      updateHud();
      return;
    }

    const totalAvail = unownedLaws.length + petCandidates.length;
    openModal(`
      <div class="drawer-mural-banner" style="height:82px;">
        <img src="${ART.banner_sanctum}" alt="大道顿悟" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">大道顿悟</span>
            <h2 style="font-family:var(--font-serif);font-size:21px;color:var(--gold-bright);margin-top:4px;">${escapeHtml(titleText)}</h2>
          </div>
          <span class="tag-chip mythic">${synLaws.length > 0 ? "已定格双法则羁绊保底" : "集齐双法则激活共鸣羁绊"}</span>
        </div>
      </div>
      <div class="law-draft-grid">
        ${picks.map(c => `
          <button class="law-card-btn" data-draft-type="${c.pickType}" data-draft-id="${c.id}">
            <img src="${ART[c.art]}" alt="${c.name}" />
            <div style="font-family:var(--font-serif);font-size:18px;font-weight:700;color:var(--gold-bright);">${c.name}</div>
            <span class="tag-chip ${c.badge.startsWith("★") ? "mythic" : "done"}" style="font-size:11.5px;padding:3px 10px;">${c.badge}</span>
            <span style="font-size:11px;color:var(--text-sub);">${c.sub}</span>
          </button>
        `).join("")}
      </div>
      <div class="draft-reroll-bar">
        <span>${synLaws.length > 0 ? "★ 天机共鸣：已优先呈现可成羁绊之大道法则" : "择一法则塑成剑阵流派，后续升级将保底推送羁绊配对"}</span>
        ${activeDraftRerolls > 0 && totalAvail > 3 ? `<button type="button" class="btn-jade" data-action="reroll-law-draft">天机重演（免费剩余 ${activeDraftRerolls} 次）</button>` : `<span style="color:var(--gold);">本次天机已定</span>`}
      </div>
    `, false, { kind: "iconic_draft" });
  }

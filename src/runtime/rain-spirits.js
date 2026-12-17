  // Rain jade spirits (青鸾引风 & 赤鲤回潮).
  // Damage is swept along real simulation segments; targeting previews, return lines
  // and visual renders all consume this exact geometry and clock.
  const rainSpirits = (() => {
    const threshold = .58, cooldown = 8.4, full = Math.PI * 2;
    const clamp01 = n => Math.max(0, Math.min(1, n));
    const kinds = {
      crane: { label: "青鸾引风", short: "青鸾", replyName: "回风", icon: "spirit_crane", tone: "#74fff8", range: 520, reach: 100 },
      carp: { label: "赤鲤回潮", short: "赤鲤", replyName: "护身", icon: "spirit_carp", tone: "#ff9c53", range: 370, reach: 165 }
    };
    let spell = null, recovery = 0, stage = -1, oldState = "";

    const active = () => Boolean(game && (game.raincrest || game.openingChoice || sandboxMode) &&
      !arena.towerArrival && !arena.cloudFlight?.active && !arena.tribulation &&
      !arena.titanDualClash && !arena.titanClimbCine && !arena.defeatPending && !arena.ravineGlide);
    const form = () => game?.raincrest === "carp" ? "carp" : "crane";
    function ready() { return active() && recovery <= 0 && !spell; }
    function reset() {
      spell = null; recovery = 0; stage = arena.stageEpoch; oldState = "";
    }

    const travel = (s, t) => s.distance * clamp01((t - .19) / .49);

    function livePosition() {
      if (!spell) return null;
      if (spell.k === "crane") {
        const d = travel(spell, spell.age);
        return { x: spell.x + d * Math.cos(spell.angle), y: spell.y + d * Math.sin(spell.angle) };
      }
      return { x: spell.tx, y: spell.ty };
    }

    function destination(auto = false) {
      const p = arena.player, k = form(), def = kinds[k];
      const enemies = arena.enemies.filter(e => e.hp > 0);
      const nearest = auto ? enemies.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] : null;
      const target = auto ? (swordRoom.rainy ? arena.enemies[0] : duelControl.subject?.hp > 0 ? duelControl.subject : nearest) : null;
      const rawX = target ? target.x : pointer.x;
      const rawY = target ? target.y : pointer.y;
      const dx = rawX - p.x, dy = rawY - p.y;
      const rawDist = Math.hypot(dx, dy);
      const angle = rawDist < 3 ? (p.facing < 0 ? Math.PI : 0) : Math.atan2(dy, dx);
      const distance = k === "crane" ? def.range : Math.min(def.range, rawDist);
      return {
        k, angle, distance, rawDist, clamped: k === "carp" && rawDist > def.range + 4,
        rawX, rawY,
        x: p.x, y: p.y,
        tx: p.x + distance * Math.cos(angle),
        ty: p.y + distance * Math.sin(angle),
        r: def.reach
      };
    }

    // A successful first contact arms one optional reply. The player decides
    // where to receive the returning crane by strafing before the second input.
    function windowLeft() {
      if (!spell || spell.reply || !spell.hits.size || stage !== arena.stageEpoch) return 0;
      const start = spell.k === "crane" ? .34 : .42;
      return spell.age < start ? 0 : clamp01(1 - (spell.age - start) / .72);
    }

    function answer() {
      const s = spell, p = arena.player;
      const pos = livePosition();
      const dx = pos ? pos.x : s.tx, dy = pos ? pos.y : s.ty;
      s.reply = { x: dx, y: dy, tx: p.x, ty: p.y, t: 0, scored: new Set() };
      s.duration = Math.max(s.duration, s.age + .66);
      if (s.k === "carp") {
        const cap = getCombatStats(game).maxHp;
        const grant = Math.ceil(cap * .17);
        const before = p.shieldHp || 0;
        const after = Math.max(before, grant);
        const delta = after - before;
        p.shieldHp = after;
        s.reply.shieldDelta = delta;
        if (delta > 0) {
          addFloat("锦鳞护身 +" + delta, p.x, p.y - 87, "#ffcd83", 17, true);
          swordRoom.report("赤鲤追招成功 · 锦鳞护盾 +" + delta);
        } else {
          addFloat("护盾已盈", p.x, p.y - 87, "#99e5db", 15);
          swordRoom.report("赤鲤追招 · 保留现有更高护盾 (" + before + ")");
        }
        updateHud();
      } else {
        addFloat("回风", p.x, p.y - 92, "#92fff1", 18, true);
        swordRoom.report("青鸾回风已定回收点 · 沿回程穿击");
      }
      if (game) game._rainReplyDone = true;
      // Nimble recall / shield hand-seal pose (never replays full cast windup; player can keep strafing!)
      if (typeof playerAction !== "undefined") {
        const retAim = Math.atan2(dy - p.y, dx - p.x);
        playerAction.commit({
          moveId: s.k === "carp" ? "spirit_carp_recast" : "spirit_crane_recast",
          moveName: s.k === "carp" ? "护身" : "回风",
          aim: retAim,
          duration: 0.22,
          form: (game && game.weaponForm) || "sword"
        });
      }
      Sound.bianzhong(s.k === "crane" ? 1318.51 : 659.26, .084);
      Sound.jadeVoice(s.k, dx, p.x, true);
      return true;
    }

    function returning(s, dt) {
      const q = s.reply;
      if (!q) return;
      const last = clamp01(q.t / .44);
      q.t += dt;
      if (last >= 1 || s.k !== "crane") return;
      const dx = q.tx - q.x, dy = q.ty - q.y, dist = Math.max(1, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      for (const e of [...arena.enemies]) {
        if (spell !== s) return;
        if (e.hp <= 0 || q.scored.has(e)) continue;
        const u = Math.min(clamp01(q.t / .44), Math.max(last, ((e.x - q.x) * dx + (e.y - q.y) * dy) / (dist * dist)));
        if (Math.hypot(e.x - q.x - dx * u, e.y - q.y - dy * u) > 65 + (e.r || 16)) continue;
        q.scored.add(e);
        beamHit(s, e, 1.27, 19, 5, ang, "return");
      }
    }

    function cast(auto = false) {
      if (!game || game.hp <= 0 || arena.paused || drawerOpen || cutscene.active || photoMode.active ||
          arena.bladeClash || isWelcomeScreenVisible() || !active() || arena.clearSettle?.active) return false;
      if (windowLeft() > 0) return answer();
      if (!ready()) {
        const msg = spell ? (spell.hits.size ? "稍候追招" : "灵契施展中") : "灵契还需 " + recovery.toFixed(1) + " 秒";
        duelControl.speak(msg);
        return false;
      }
      if (arena.player.meditating) toggleMeditation(false);
      if (duelControl.syncPointerWorld) duelControl.syncPointerWorld();
      const d = destination(auto);
      const p = arena.player;
      const stat = getCombatStats(game);
      const liveFinger = (typeof actorMotion !== "undefined" && actorMotion.lastHeroSample && actorMotion.lastHeroSample.fingertipWorld)
        ? { x: actorMotion.lastHeroSample.fingertipWorld.x, y: actorMotion.lastHeroSample.fingertipWorld.y }
        : { x: p.x + Math.cos(d.angle) * 34, y: p.y - 36 + Math.sin(d.angle) * 18 };
      spell = {
        ...d,
        originFinger: liveFinger,
        age: 0,
        hits: new Set(),
        echo: new Set(),
        pulled: new Set(),
        pulseTimes: [],
        finalHealed: false,
        finalHealAmt: 0,
        finalContact: false,
        power: stat.atk,
        once: false,
        next: .28,
        orbs: 0,
        duration: d.k === "crane" ? 1.12 : 1.65
      };
      stage = arena.stageEpoch;
      recovery = cooldown;
      p.facing = Math.cos(d.angle) >= 0 ? 1 : -1;
      p.invuln = Math.max(p.invuln || 0, .18);
      p.slashCd = Math.max(p.slashCd, .24);
      if (isSanctumDojoActive()) arena.dojoEngageTimer = 6;
      setPlayerAnimState("heavy", .34);
      if (typeof playerAction !== "undefined") {
        playerAction.commit({
          moveId: d.k === "carp" ? "spirit_carp" : "spirit_crane",
          moveName: d.k === "carp" ? "赤鲤回潮" : "青鸾引风",
          aim: d.angle,
          duration: 0.34,
          form: (game && game.weaponForm) || "sword"
        });
      }
      pointer.moveTarget = null;
      arena.inputBuffer.length = 0;
      if (game) game._rainCastDone = true;
      Sound.triggerDucking(340, .52, 1400);
      Sound.jadeVoice(d.k, p.x, d.tx);
      Sound.bianzhong(d.k === "crane" ? 987.77 : 493.88, .061);
      swordRoom.report(d.k === "crane" ? "青鸾引风已出 · 命中后可侧移再按追招" : "赤鲤回潮已落 · 四次牵引后终浪回潮");
      return true;
    }

    function cycle() {
      if (!game || arena.paused || !active()) return;
      if (!arena.sanctumMode && !sandboxMode) { duelControl.speak("返回洞府后可换契"); return; }
      game.raincrest = form() === "crane" ? "carp" : "crane";
      if (!sandboxMode) saveGame();
      if (swordRoom.active) { reset(); swordRoom.syncBar(); }
      oldState = "";
      Sound.pluck(493.88, .18, .07, "sine");
      showToast("已换契 · " + kinds[form()].label + "（调息 " + cooldown.toFixed(1) + " 秒）");
    }

    function sync() {
      const box = document.getElementById("crest-dock");
      if (!box) return;
      const visible = active() && !isWelcomeScreenVisible() && !cutscene.active && !photoMode.active && !drawerOpen && !arena.bladeClash;
      box.hidden = !visible;
      if (!visible) return;
      const info = typeof combatIntent !== "undefined" ? combatIntent.describeSpiritCrest() : null;
      const id = info ? info.form : form();
      const spec = kinds[id];
      const cd = Math.max(0, recovery);
      const reply = info ? info.windowRatio : windowLeft();
      const keyTxt = info ? info.binding : "0";
      const aimed = Boolean(info ? info.aimed : duelControl.spiritAimed);
      const state = [id, reply.toFixed(2), cd.toFixed(1), arena.sanctumMode, sandboxMode, aimed, keyTxt].join("/");
      if (state === oldState) return;
      oldState = state;
      box.classList.toggle("answer-now", reply > 0);
      box.classList.toggle("crest-ready", reply <= 0 && cd <= 0 && !spell);
      box.style.setProperty("--frost", reply > 0 ? "#ffd865" : spec.tone);
      box.style.setProperty("--answer", String((reply * 360).toFixed(1)) + "deg");
      box.style.setProperty("--phase", Math.round(reply ? 0 : cd * 360 / cooldown) + "deg");
      const icon = document.getElementById("crest-icon");
      if (icon && icon.dataset.kind !== id) { icon.dataset.kind = id; icon.src = ART[spec.icon]; }
      const titleEl = document.getElementById("crest-title");
      const statusEl = document.getElementById("crest-status");
      const badgeEl = document.getElementById("crest-key-badge");
      if (titleEl) titleEl.textContent = reply > 0 ? spec.replyName : spec.label;
      if (statusEl) {
        statusEl.textContent = reply > 0 ? `${keyTxt} 追招`
          : cd > 0 ? cd.toFixed(1) + " s"
          : aimed ? "松开唤灵"
          : `${keyTxt} 唤灵`;
      }
      if (badgeEl) badgeEl.textContent = keyTxt;
      const cyc = document.getElementById("crest-cycle");
      if (cyc) cyc.hidden = !arena.sanctumMode && !sandboxMode;
      box.classList.toggle("crest-lit", aimed);
    }

    function beamHit(s, enemy, scale, post, impulse, direction, phaseTag = "front") {
      if (enemy.hp <= 0) return;
      if (enemy.destructible) {
        damageBattleProp(enemy, s.power * scale, s.k === "crane" ? "wind" : "ice");
        return;
      }
      enemy.swordMarks = Math.min(BLADE_RESPONSE.maxMarks, (enemy.swordMarks || 0) + 1);
      const previous = arena.currentDmgBucket;
      arena.currentDmgBucket = "flying_swords";
      try {
        const isHeavy = phaseTag === "return" || phaseTag === "rear" || phaseTag === "tide";
        damageEnemy(enemy, Math.max(1, Math.round(s.power * scale)), false, post, direction, impulse, isHeavy);
        if (typeof bladeShow !== "undefined") {
          bladeShow.emit("hit", {
            x: enemy.x,
            y: enemy.y - 16 - (enemy.airborneZ || 0),
            angle: direction,
            heavy: isHeavy,
            crit: phaseTag === "return" || phaseTag === "rear",
            k: phaseTag === "rear" || phaseTag === "return" ? "ivory" : (s.k === "carp" ? "blood" : "azure"),
            source: "spirit"
          });
        }
      } finally {
        arena.currentDmgBucket = previous;
      }
    }

    function tick(dt) {
      if (stage !== arena.stageEpoch) reset();
      if (!game || arena.paused || cutscene.active || arena.bladeClash || (arena.hitStop || 0) > .005) return;
      recovery = Math.max(0, recovery - dt);
      if (!spell) return;
      if (!active() || game.hp <= 0 || arena.clearSettle?.active) { spell = null; return; }
      const s = spell;
      const previous = s.age; s.age += dt;
      if (s.age >= s.duration) { spell = null; return; }
      returning(s, dt);
      if (spell !== s) return;
      if (s.k === "crane") {
        if (s.age < .19 || previous > .91) return;
        const lo = travel(s, previous), hi = travel(s, s.age);
        const ux = Math.cos(s.angle), uy = Math.sin(s.angle);
        if (!s.once) {
          s.once = true;
          Sound.skyLeapWhoosh();
          Sound.slash(true, 1, "sword", s.x);
          // V7.3 Crane Terrain Reaction: sweeping over fire or frost infuses the wind corridor!
          const hitsFire = (arena.fireZones || []).some(fz => {
            const dx = fz.x - s.x, dy = fz.y - s.y;
            const along = dx * ux + dy * uy, wing = Math.abs(dx * uy - dy * ux);
            return along >= -fz.r && along <= s.distance + fz.r && wing <= s.r + fz.r;
          });
          const hitsFrost = !hitsFire && (arena.frostPools || []).some(fp => {
            const dx = fp.x - s.x, dy = fp.y - s.y;
            const along = dx * ux + dy * uy, wing = Math.abs(dx * uy - dy * ux);
            return along >= -fp.r && along <= s.distance + fp.r && wing <= s.r + fp.r;
          });
          if (hitsFire) {
            s.elemInfuse = "fire";
            const ex = s.x + ux * s.distance * 0.82, ey = s.y + uy * s.distance * 0.82;
            arena.fireZones.push({ x: ex, y: ey, r: 96, life: 3.5, tickCd: 0.1 });
            addFloat("风卷残炎", ex, ey - 38, "#ff9f43", 16, true);
          } else if (hitsFrost) {
            s.elemInfuse = "frost";
            addFloat("霜风凝脉", s.x + ux * s.distance * 0.5, s.y + uy * s.distance * 0.5 - 38, "#80ecff", 16, true);
          }
        }
        for (const e of [...arena.enemies, ...arena.props.filter(q => q.destructible)]) {
          if (spell !== s) return;
          if (e.hp <= 0) continue;
          const dx = e.x - s.x, dy = e.y - s.y, wing = Math.abs(dx * uy - dy * ux), along = dx * ux + dy * uy;
          if (wing > s.r + (e.r || 0)) continue;
          const span = e.r || 18;
          if (previous < .68 && !s.hits.has(e) && along >= lo - span && along <= hi + span) {
            s.hits.add(e);
            if (s.elemInfuse === "fire" && !e.destructible) e.burnTimer = Math.max(e.burnTimer || 0, 3.5);
            if (s.elemInfuse === "frost" && !e.destructible) e.chillTimer = Math.max(e.chillTimer || 0, 3.5);
            beamHit(s, e, 1.62, 23, 4, s.angle, "front");
            if (s.hits.size === 1) swordRoom.report("青鸾首翼命中 · 可侧移后按追招唤回风");
          }
          const u = travel(s, previous - .21), v = travel(s, s.age - .21);
          if (spell === s && s.age >= .4 && s.hits.has(e) && !s.echo.has(e) && along >= u - span && along <= v + span) {
            s.echo.add(e);
            beamHit(s, e, .91, 15, 13, s.angle, "rear");
          }
        }
        if (hi >= s.distance && lo < s.distance) Sound.pluck(1318.51, .31, .038, "sine");
      } else {
        if (s.age >= s.next && s.orbs < 4) {
          s.next += .226; s.orbs++;
          s.pulseTimes.push(s.age);
          Sound.pluck([392, 493.88, 587.33, 783.99][s.orbs - 1], .28, .052);
          for (const e of [...arena.enemies]) {
            if (spell !== s) return;
            const dx = s.tx - e.x, dy = s.ty - e.y, d = Math.hypot(dx, dy / .71);
            if (e.hp <= 0 || d > s.r + (e.r || 18)) continue;
            s.hits.add(e);
            const immovable = e.isBoss || (e.isDummy && !e.sparTrack);
            const pull = immovable ? 0 : Math.min(17, d * .12);
            if (pull > 0.5) s.pulled.add(e);
            beamHit(s, e, .33, 6, pull, Math.atan2(dy, dx), "pull");
          }
        }
        if (s.age >= 1.17 && !s.once) {
          s.once = true;
          Sound.shieldBreakSub(); Sound.gourdSipChime();
          // V7.3 Carp Final Leap leaves a 4.8s conductive Spirit Water Pool (combos directly with Thunder!)
          if (Array.isArray(arena.waterPools) && arena.waterPools.length < 6) {
            arena.waterPools.push({ x: s.tx, y: s.ty, r: 78, electroTimer: 0, frozenTimer: 0, tickCd: 0, tempLife: 4.8 });
            if (game && (game.school === "talisman" || (typeof hasRunBoon === "function" && hasRunBoon("lightning_chain"))) && typeof triggerElectroPoolReaction === "function") {
              triggerElectroPoolReaction(s.tx, s.ty, s.power);
            }
          }
          let contact = false;
          for (const e of [...arena.enemies, ...arena.props.filter(q => q.destructible)]) {
            if (spell !== s) return;
            if (e.hp <= 0 || Math.hypot(e.x - s.tx, (e.y - s.ty) / .71) > s.r + (e.r || 18)) continue;
            beamHit(s, e, 1.08, 22, 2, Math.atan2(e.y - s.ty, e.x - s.tx), "tide");
            if (!e.destructible) contact = true;
          }
          s.finalContact = contact;
          if (contact && game && stage === arena.stageEpoch) {
            const cap = getCombatStats(game).maxHp;
            const before = game.hp;
            game.hp = Math.min(cap, before + Math.round(cap * .09));
            const healed = game.hp - before;
            s.finalHealAmt = healed;
            s.finalHealed = healed > 0;
            if (healed > 0) {
              addFloat("回潮 +" + healed, arena.player.x, arena.player.y - 63, "#aaffe3", 16);
              swordRoom.report("赤鲤终浪命中 · 气血回潮 +" + healed);
            } else {
              swordRoom.report("赤鲤终浪命中 · 气血已满");
            }
            updateHud();
          } else {
            swordRoom.report("赤鲤终浪未触及敌人 · 无回血");
          }
        }
      }
    }

    // Crisp near-side target short arc (matches v65-aim.webp: lights up ONLY enemies inside real hitbox!)
    function drawTargetArcs(targets, color, originX, originY) {
      if (!targets || !targets.length) return;
      const hc = typeof document !== "undefined" && document.documentElement.classList.contains("high-contrast");
      ctx.save();
      for (const e of targets) {
        if (!e || e.hp <= 0) continue;
        const r = (e.r || 24) + 10;
        const ox = Number.isFinite(originX) ? originX : (arena.player ? arena.player.x : e.x - 1);
        const oy = Number.isFinite(originY) ? originY : (arena.player ? arena.player.y : e.y);
        const faceAng = Math.atan2((oy - e.y) / 0.56, ox - e.x);
        const span = hc ? 1.15 : 0.92;
        ctx.save();
        ctx.translate(e.x, e.y + 16);
        ctx.scale(1, .56);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, r, faceAng - span, faceAng + span);
        ctx.strokeStyle = "rgba(6,20,29,0.82)";
        ctx.lineWidth = hc ? 5.4 : 4.4;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = hc ? 2.8 : 2.1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function target(s, preview, dimFactor = 1) {
      const jade = "#99e5db";
      const ivory = "#fff2c6";
      const still = isReducedMotionActive();
      const hc = typeof document !== "undefined" && document.documentElement.classList.contains("high-contrast");
      const brightFloor = Boolean(arena.stageElement === "frost" || arena.stageIdx === 4 || arena.cloudFlight?.active || hc);
      const nowSec = performance.now() * 0.001;
      ctx.save();
      if (s.k === "carp") {
        // Carp water-vortex pool: preserves exact max 370, radius 165, aspect 0.71 (never applies crane corridor!)
        if (preview && s.clamped) {
          ctx.save();
          ctx.strokeStyle = "rgba(6,20,29,0.52)";
          ctx.lineWidth = 3.0;
          ctx.beginPath(); ctx.moveTo(s.tx, s.ty); ctx.lineTo(s.rawX, s.rawY); ctx.stroke();
          ctx.strokeStyle = "rgba(153,229,219,0.42)";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.strokeStyle = "#06141d"; ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(s.rawX, s.rawY, 6, 0, full); ctx.stroke();
          ctx.strokeStyle = jade; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(s.rawX, s.rawY, 6, 0, full); ctx.stroke();
          ctx.restore();
        }
        ctx.translate(s.tx, s.ty);
        ctx.scale(1, .71);
        // Subtle water surface tint inside exact 165 radius
        ctx.beginPath();
        ctx.arc(0, 0, s.r, 0, full);
        ctx.fillStyle = `rgba(153,229,219,${((preview ? 0.055 : 0.045) * dimFactor).toFixed(3)})`;
        ctx.fill();
        // Continuous thin outer edge with local dark ink backing for snow/cloud legibility
        ctx.strokeStyle = `rgba(6,20,29,${((brightFloor ? 0.72 : 0.48) * dimFactor).toFixed(2)})`;
        ctx.lineWidth = hc ? 4.4 : 3.2;
        ctx.stroke();
        ctx.strokeStyle = jade;
        ctx.globalAlpha = (preview ? (hc ? 0.92 : 0.64) : 0.48) * dimFactor;
        ctx.lineWidth = hc ? 2.2 : 1.5;
        ctx.stroke();
        // 3 flowing concentric swirl arcs strictly inside the pool showing inward pull
        const spin = still ? 0 : nowSec * 1.15;
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          const a0 = spin + i * (full / 3);
          const rr = s.r * (0.86 - i * 0.07);
          ctx.beginPath();
          ctx.arc(0, 0, rr, a0, a0 + 1.05);
          ctx.strokeStyle = `rgba(6,20,29,${((brightFloor ? 0.56 : 0.34) * dimFactor).toFixed(2)})`;
          ctx.lineWidth = 3.2;
          ctx.stroke();
          ctx.strokeStyle = i === 0 ? ivory : jade;
          ctx.globalAlpha = (preview ? 0.72 : 0.55) * dimFactor;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        // Subtle center drop ripple (no mechanical crosshair)
        if (preview) {
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, full);
          ctx.strokeStyle = `rgba(6,20,29,${(0.55 * dimFactor).toFixed(2)})`; ctx.lineWidth = 3.0; ctx.stroke();
          ctx.strokeStyle = ivory; ctx.globalAlpha = 0.85 * dimFactor; ctx.lineWidth = 1.4; ctx.stroke();
        }
      } else {
        // Crane 520 x 200 parallel corridor (v65-aim.webp):
        // Exact non-tapering real bounds P + t*u +/- 100*n (t in 0..520), zero CAD dashes / corner hooks / 4 chevrons!
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        if (preview) {
          const d = s.distance, r = s.r;
          ctx.lineCap = "round";
          // 1. Subtle continuous outer edge thread along exact y = +/- 100 (ink-backed on bright arenas & HC)
          const edgeBackAlpha = (brightFloor ? 0.62 : 0.32) * dimFactor;
          const edgeLineAlpha = (hc ? 0.82 : brightFloor ? 0.58 : 0.38) * dimFactor;
          for (const sgn of [-1, 1]) {
            const ey = sgn * r;
            ctx.beginPath();
            ctx.moveTo(22, ey);
            ctx.lineTo(d - 14, ey);
            ctx.strokeStyle = `rgba(6,20,29,${edgeBackAlpha.toFixed(2)})`;
            ctx.lineWidth = hc ? 4.2 : 2.8;
            ctx.stroke();
            ctx.strokeStyle = jade;
            ctx.globalAlpha = edgeLineAlpha;
            ctx.lineWidth = hc ? 2.0 : 1.15;
            ctx.stroke();
          }

          // 2. Two-to-three staggered unequal flowing wind/water filaments strictly INSIDE the +/-100 boundary
          const flowShift = still ? 0 : (nowSec * 92) % 160;
          const ribbons = [
            { sgn: -1, yIn: 10, x0: 36, len: 138, bow: 5, col: jade, a: 0.56 },
            { sgn: -1, yIn: 24, x0: 218, len: 162, bow: -6, col: ivory, a: 0.42 },
            { sgn: -1, yIn: 12, x0: 392, len: 86, bow: 4, col: jade, a: 0.52 },
            { sgn:  1, yIn: 14, x0: 62, len: 152, bow: -5, col: jade, a: 0.54 },
            { sgn:  1, yIn: 26, x0: 248, len: 128, bow: 6, col: ivory, a: 0.40 },
            { sgn:  1, yIn: 11, x0: 398, len: 82, bow: -4, col: jade, a: 0.50 }
          ];
          for (let i = 0; i < ribbons.length; i++) {
            const rb = ribbons[i];
            const shift = still ? 0 : ((flowShift + i * 37) % 120) - 40;
            const xStart = Math.max(24, Math.min(d - 52, rb.x0 + shift * 0.42));
            const xEnd = Math.min(d - 18, xStart + rb.len);
            if (xEnd - xStart < 24) continue;
            const yBase = rb.sgn * (r - rb.yIn);
            const xm = (xStart + xEnd) * 0.5;
            const ym = yBase + rb.bow;
            ctx.beginPath();
            ctx.moveTo(xStart, yBase);
            ctx.quadraticCurveTo(xm, ym, xEnd, yBase - rb.sgn * 2);
            if (brightFloor) {
              ctx.strokeStyle = `rgba(6,20,29,${(0.42 * dimFactor).toFixed(2)})`;
              ctx.lineWidth = 3.0;
              ctx.globalAlpha = 1;
              ctx.stroke();
            }
            ctx.strokeStyle = rb.col;
            ctx.globalAlpha = rb.a * dimFactor * (hc ? 1.25 : 1);
            ctx.lineWidth = hc ? 1.8 : 1.35;
            ctx.stroke();
          }

          // 3. Single forward-converging feather-tip crest at exact reach = 520 (replaces right-angle brackets & 4 arrows!)
          ctx.globalAlpha = 1;
          for (const sgn of [-1, 1]) {
            // Outer swept feather curve converging to exact limit (d, 0)
            ctx.beginPath();
            ctx.moveTo(d - 54, sgn * 48);
            ctx.quadraticCurveTo(d - 16, sgn * 28, d - 2, 0);
            ctx.strokeStyle = `rgba(6,20,29,${((brightFloor ? 0.78 : 0.58) * dimFactor).toFixed(2)})`;
            ctx.lineWidth = hc ? 4.8 : 3.6;
            ctx.stroke();
            ctx.strokeStyle = jade;
            ctx.globalAlpha = (hc ? 0.96 : 0.84) * dimFactor;
            ctx.lineWidth = hc ? 2.2 : 1.65;
            ctx.stroke();
            // Inner delicate golden feather rib
            ctx.beginPath();
            ctx.moveTo(d - 34, sgn * 24);
            ctx.quadraticCurveTo(d - 14, sgn * 13, d - 2, 0);
            ctx.strokeStyle = ivory;
            ctx.globalAlpha = (hc ? 0.92 : 0.72) * dimFactor;
            ctx.lineWidth = 1.25;
            ctx.stroke();
          }
          // Crisp jade-gold tip diamond right at x = 520
          ctx.save();
          ctx.translate(d, 0);
          ctx.fillStyle = "rgba(6,20,29,0.85)";
          ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(0, -5.5); ctx.lineTo(-7, 0); ctx.lineTo(0, 5.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = ivory;
          ctx.globalAlpha = 0.95 * dimFactor;
          ctx.beginPath(); ctx.moveTo(4.6, 0); ctx.lineTo(0, -3.4); ctx.lineTo(-4.6, 0); ctx.lineTo(0, 3.4); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else {
          // Post-cast: NO full-length corridor rectangle or flat horizontal progress bars!
          // Express real sweep span exclusively via transient ground-skimming feather-shear wakes at live front & rear wing positions.
          const d = s.distance, r = s.r;
          ctx.lineCap = "round";
          if (s.age >= .19 && s.age <= .72) {
            const frontX = travel(s, s.age);
            const wf = clamp01((s.age - .19) * 14) * clamp01((.72 - s.age) * 9) * dimFactor;
            const wakeLen = Math.min(96, frontX + 12);
            for (const sgn of [-1, 1]) {
              const wy = sgn * (r - 4);
              ctx.beginPath();
              ctx.moveTo(Math.max(0, frontX - wakeLen), wy);
              ctx.quadraticCurveTo(Math.max(0, frontX - wakeLen * 0.35), wy - sgn * 8, frontX + 6, wy - sgn * 16);
              ctx.strokeStyle = "rgba(6,20,29,0.65)"; ctx.lineWidth = 4.2; ctx.globalAlpha = wf * 0.72; ctx.stroke();
              ctx.strokeStyle = "#79fff1"; ctx.lineWidth = 1.9; ctx.globalAlpha = wf * 0.88; ctx.stroke();
            }
          }
          if (s.age >= .40 && s.age <= .91) {
            const rearX = travel(s, s.age - .21);
            const rf = clamp01((s.age - .40) * 14) * clamp01((.91 - s.age) * 9) * dimFactor;
            const wakeLen = Math.min(78, rearX + 10);
            for (const sgn of [-1, 1]) {
              const wy = sgn * (r * 0.86);
              ctx.beginPath();
              ctx.moveTo(Math.max(0, rearX - wakeLen), wy);
              ctx.lineTo(rearX + 4, wy - sgn * 10);
              ctx.strokeStyle = "rgba(6,20,29,0.58)"; ctx.lineWidth = 3.6; ctx.globalAlpha = rf * 0.65; ctx.stroke();
              ctx.strokeStyle = "#ffdf8d"; ctx.lineWidth = 1.7; ctx.globalAlpha = rf * 0.84; ctx.stroke();
            }
          }
        }
      }
      ctx.restore();
    }

    function drawReturnPreview(s, p, dimFactor) {
      const pos = livePosition();
      if (!pos) return;
      const dx = p.x - pos.x, dy = p.y - pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) return;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.lineCap = "round";
      // Sleek calligraphy golden wind thread from live crane position to player's live position
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = `rgba(6,20,29,${(0.58 * dimFactor).toFixed(2)})`;
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = "#ffdf8d";
      ctx.globalAlpha = 0.78 * dimFactor;
      ctx.lineWidth = 1.65;
      ctx.stroke();
      // Refined swept golden return crest at midpoint
      const mx = pos.x + dx * 0.56, my = pos.y + dy * 0.56;
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-14, -9); ctx.quadraticCurveTo(-4, -4, 5, 0); ctx.quadraticCurveTo(-4, 4, -14, 9);
      ctx.strokeStyle = "rgba(6,20,29,0.72)"; ctx.lineWidth = 4.0; ctx.stroke();
      ctx.strokeStyle = "#fff5d6"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();

      // Highlight enemies along the live return corridor (tolerance 65 + e.r)
      const hitList = [];
      for (const e of arena.enemies) {
        if (e.hp <= 0) continue;
        const u = clamp01(((e.x - pos.x) * dx + (e.y - pos.y) * dy) / (dist * dist));
        if (Math.hypot(e.x - pos.x - dx * u, e.y - pos.y - dy * u) <= 65 + (e.r || 16)) hitList.push(e);
      }
      drawTargetArcs(hitList, "#ffdf8d", pos.x, pos.y);
    }

    function floor(dangerWeight = 0) {
      if (photoMode.active) return;
      const dim = 1 - Math.min(0.65, dangerWeight * 0.65);
      const reply = windowLeft();
      // Foot reply ring removed per V6.6 clarity spec: reply duration stays exclusively on #crest-dock!
      // Live crane return trajectory preview while follow-up window is open
      if (reply > 0 && spell && spell.k === "crane" && stage === arena.stageEpoch) {
        drawReturnPreview(spell, arena.player, dim);
      }
      if (duelControl.spiritAimed && ready()) {
        const dest = destination(false);
        target(dest, true, dim);
        if (typeof combatIntent !== "undefined") {
          drawTargetArcs(combatIntent.spiritPreviewTargets(dest), "#99e5db", dest.x, dest.y);
        }
        return;
      }
      if (spell && stage === arena.stageEpoch && (spell.k === "carp" ? spell.age < 1.17 : (spell.age >= .19 && spell.age < .91))) {
        target(spell, false, dim);
      }
    }

    return {
      tick, cast, ready, reset, cycle, form, threshold, sync, floor, windowLeft,
      destination, livePosition, travel,
      isActive: active,
      cooldownLeft: () => Math.max(0, recovery),
      cooldownTotal: cooldown,
      get current() { return spell; }
    };
  })();

  // Single pure-query source of truth for player intent, right-click resolution,
  // counter opportunities, spirit-crest timing and targeting previews.
  // Never mutates gameplay state, consumes resources, triggers RNG or plays audio.
  const combatIntent = (() => {
    const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
    let dangerWeight = 0;
    let lastDangerEpoch = -1;

    const WARNING_META = {
      gold: { color: "#ffd865", rune: "反", action: "dash", title: "识破", sides: 4, priority: 2 },
      red: { color: "#ff6471", rune: "危", action: "dash", title: "闪避", sides: 3, priority: 4 },
      low: { color: "#58f3dc", rune: "跃", action: "jump", title: "跃起", sides: 0, priority: 3 },
      grab: { color: "#ffa14c", rune: "擒", action: "recall", title: "截击", sides: 6, priority: 4 }
    };

    function bindingLabel(actionId) {
      const b = keybinds && keybinds[actionId];
      if (!b) return actionId === "spiritCrest" ? "0" : "";
      if (GamepadSystem && GamepadSystem.inputMode === "pad") {
        if (b.padBtn != null && b.padGlyph) return b.padGlyph;
      }
      if (b.mouseLabel) return b.mouseLabel;
      return b.kb ? formatKeyCodeShort(b.kb) : "";
    }

    function primaryBindingOnly(actionId) {
      const b = keybinds && keybinds[actionId];
      if (!b) return actionId === "spiritCrest" ? "0" : "";
      if (GamepadSystem && GamepadSystem.inputMode === "pad" && b.padBtn != null && b.padGlyph) return b.padGlyph;
      if (actionId === "slash") return "左键";
      if (actionId === "recall") return "右键";
      if (actionId === "swordBlink") return b.kb ? formatKeyCodeShort(b.kb) : "中键";
      return b.kb ? formatKeyCodeShort(b.kb) : (b.mouseLabel || "");
    }

    function getDashDirection() {
      const p = arena.player;
      let mx = 0, my = 0;
      const twoP = Boolean(arena.coop2P && arena.coop2P.active);
      if (keysDown["KeyA"] || (!twoP && keysDown["ArrowLeft"])) mx -= 1;
      if (keysDown["KeyD"] || (!twoP && keysDown["ArrowRight"])) mx += 1;
      if (keysDown["KeyW"] || (!twoP && keysDown["ArrowUp"])) my -= 1;
      if (keysDown["KeyS"] || (!twoP && keysDown["ArrowDown"])) my += 1;
      if (GamepadSystem && GamepadSystem.inputMode === "pad") {
        if (Math.abs(GamepadSystem.moveX) > 0.15) mx = GamepadSystem.moveX;
        if (Math.abs(GamepadSystem.moveY) > 0.15) my = GamepadSystem.moveY;
      }
      if (mx === 0 && my === 0) {
        const dx = pointer.x - p.x, dy = pointer.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) { mx = dx / d; my = dy / d; }
        else { mx = p.facing || 1; my = 0; }
      } else {
        const d = Math.hypot(mx, my) || 1;
        mx /= d; my /= d;
      }
      return { dx: mx, dy: my };
    }

    function findGrabCandidate(p, aimAngle) {
      if (!p || !arena.enemies) return null;
      const cos = Math.cos(aimAngle), sin = Math.sin(aimAngle);
      let best = null, bestScore = Infinity;
      for (const e of arena.enemies) {
        if (e.hp <= 0 || !e.grabWindup || e.state !== "windup") continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        const reach = (e.r || 26) + 155;
        if (dist > reach) continue;
        const dot = dx * cos + dy * sin;
        const facingOk = dot >= -(e.r || 26);
        if (facingOk && dist < bestScore) {
          bestScore = dist;
          best = e;
        }
      }
      return best;
    }

    function evaluateEnemyThreat(e) {
      const p = arena.player;
      const shape = getEnemyAttackSpec(e);
      const isMirror = (e.mirrorTimer || 0) > 0 && e.state !== "windup";
      const isFlank = (e.flankTelegraph || 0) > 0 && e.state !== "windup";
      const isLunge = (e.state === "lunge" && !e.lungeHitDone) || (e.state === "swing" && !e.swingHitDone);
      const kind = e.grabWindup ? "grab"
        : e.lowSweepWindup ? "low"
        : e.perilous ? "red"
        : "gold";
      const data = WARNING_META[kind];
      const total = Math.max(0.08, e.curWindupTotal || e.windupDur || 0.8);
      const progress = isMirror ? 1
        : isLunge ? 1
        : isFlank ? clamp(1 - (e.flankTelegraph / 0.55))
        : clamp(1 - (e.timer || 0) / total);
      const timeLeft = isLunge ? 0.05 : isFlank ? e.flankTelegraph : isMirror ? e.mirrorTimer : Math.max(0, e.timer || 0);
      const winSec = counterWindowSec(e, game);
      const key = primaryBindingOnly(data.action);

      let inWindow = false;
      let inReach = false;
      let cdReady = true;
      let blockedReason = "";
      let actionTitle = data.title;

      if (kind === "grab") {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        const reach = (e.r || 26) + 155;
        const aim = Math.atan2(pointer.y - p.y, pointer.x - p.x);
        const dot = (e.x - p.x) * Math.cos(aim) + (e.y - p.y) * Math.sin(aim);
        inWindow = true;
        inReach = dist <= reach && dot >= -(e.r || 26);
        cdReady = !((p.z || 0) > 14 || p.plunging || arena.bladeClash || arena.cloudFlight?.active);
        if (dist > reach) {
          actionTitle = "避开落区";
          blockedReason = "距离过远";
        } else if (dot < -(e.r || 26)) {
          actionTitle = "转身截击";
          blockedReason = "未面向目标";
        }
      } else if (kind === "low") {
        const isoDist = Math.hypot(e.x - p.x, (e.y - p.y) / 0.56);
        inWindow = timeLeft <= Math.max(0.45, winSec);
        inReach = isoDist < (e.r || 26) + 175;
        cdReady = (p.z || 0) <= 18 && (p.jumpCd || 0) <= 0 && !arena.mountState?.active;
        if (!cdReady && (p.jumpCd || 0) > 0) blockedReason = "跃起调息 " + p.jumpCd.toFixed(1) + "s";
      } else if (kind === "red") {
        inWindow = timeLeft <= winSec;
        inReach = threatensBladePoint(e, p.x, p.y);
        cdReady = (p.dashCd || 0) <= 0;
        if (!cdReady) blockedReason = "闪避调息 " + p.dashCd.toFixed(1) + "s";
        else if (!inReach) blockedReason = "安全区外";
      } else {
        // Gold parry
        const dashDir = getDashDirection();
        inWindow = isMirror || isLunge || isFlank || timeLeft <= winSec;
        inReach = threatensBladePoint(e, p.x, p.y) ||
          threatensBladePoint(e, p.x + dashDir.dx * 44, p.y + dashDir.dy * 44);
        cdReady = (p.dashCd || 0) <= 0;
        if (!cdReady) blockedReason = "一闪调息 " + p.dashCd.toFixed(1) + "s";
        else if (!inReach) blockedReason = "未入迎击范围";
      }

      const ready = Boolean(inWindow && inReach && cdReady);
      const phase = ready ? "ready" : (inWindow && inReach && !cdReady) ? "blocked" : "windup";
      const imminent = timeLeft <= Math.max(0.55, winSec + 0.18) || isLunge || isFlank || kind === "grab";

      return {
        source: "enemy",
        e,
        kind,
        shape,
        data: { ...data, title: actionTitle },
        phase,
        ready,
        inWindow,
        inReach,
        cdReady,
        blockedReason,
        imminent,
        progress,
        timeLeft,
        key,
        primary: false
      };
    }

    function evaluateSweepThreat(gs) {
      const p = arena.player;
      const d = Math.hypot(p.x - gs.x, (p.y - gs.y) / 0.56);
      const delta = Math.abs(d - gs.r);
      const maxR = Math.max(1, gs.maxR || 250);
      const progress = clamp(gs.r / maxR);
      const inReach = delta < 74;
      const cdReady = (p.z || 0) <= 18 && (p.jumpCd || 0) <= 0 && !arena.mountState?.active;
      const ready = !gs.vaulted && !gs.hitPlayer && inReach && cdReady;
      const data = WARNING_META.low;
      const key = primaryBindingOnly("jump");
      return {
        source: "sweep",
        sweep: gs,
        e: gs.owner || { x: gs.x, y: gs.y, r: 28, hp: 1 },
        kind: "low",
        shape: { kind: "sweep", shape: "ellipse", x: gs.x, y: gs.y, originYOff: 0, r: maxR, liveR: gs.r, ellY: 0.56 },
        data: { ...data, title: ready ? "踏波跃破" : "跃起" },
        phase: ready ? "ready" : (!cdReady && inReach) ? "blocked" : "windup",
        ready,
        inWindow: inReach,
        inReach,
        cdReady,
        blockedReason: !cdReady && (p.jumpCd || 0) > 0 ? "跃起调息 " + p.jumpCd.toFixed(1) + "s" : "",
        imminent: delta < 115,
        progress,
        timeLeft: Math.max(0, (maxR - gs.r) / Math.max(60, gs.speed || 320)),
        key,
        primary: false
      };
    }

    function describeCounterOpportunities() {
      const list = [];
      if (!game || !arena.player || arena.cloudFlight?.active) {
        return { signals: list, primary: null, hasImminent: false, hasThreat: false };
      }
      for (const e of arena.enemies) {
        if (e.hp <= 0 || e.isTitan) continue;
        if (e.state === "windup" || (e.state === "lunge" && !e.lungeHitDone) || (e.state === "swing" && !e.swingHitDone) || (e.flankTelegraph || 0) > 0 || (e.mirrorTimer || 0) > 0) {
          list.push(evaluateEnemyThreat(e));
        }
      }
      for (const gs of (arena.groundSweeps || [])) {
        if (gs.hitPlayer || gs.vaulted) continue;
        const p = arena.player;
        const d = Math.hypot(p.x - gs.x, (p.y - gs.y) / 0.56);
        if (d + 30 >= gs.r) list.push(evaluateSweepThreat(gs));
      }
      if (!list.length) {
        return { signals: list, primary: null, hasImminent: false, hasThreat: false };
      }
      // Pick ONE primary action by real tactical priority: ready first, then kind priority, then shortest timeLeft
      let primary = list[0];
      let bestRank = -Infinity;
      for (const s of list) {
        const rank = (s.ready ? 1000 : 0) + (s.inReach ? 220 : 0) + (s.imminent ? 120 : 0) +
          (s.data.priority * 35) - s.timeLeft * 60;
        if (rank > bestRank) {
          bestRank = rank;
          primary = s;
        }
      }
      primary.primary = true;
      return {
        signals: list,
        primary,
        hasImminent: list.some(s => s.imminent || s.ready),
        hasThreat: true
      };
    }

    function stepDangerBlend(dt, hasImminent) {
      if (lastDangerEpoch !== arena.stageEpoch) {
        dangerWeight = 0;
        lastDangerEpoch = arena.stageEpoch;
      }
      const target = hasImminent ? 1 : 0;
      // Fast rise (~65ms), smooth 120ms recovery per design guide
      const rate = target > dangerWeight ? 15.5 : 8.4;
      dangerWeight += (target - dangerWeight) * Math.min(1, dt * rate);
      if (Math.abs(dangerWeight - target) < 0.01) dangerWeight = target;
      return dangerWeight;
    }

    function volleyPreviewTargets(p, angle) {
      const range = duelControl.volleyRange;
      const spread = duelControl.spread;
      const hits = [];
      for (const e of arena.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d > range + (e.r || 0)) continue;
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle)));
        const pad = d > 1 ? Math.asin(Math.min(0.95, (e.r || 16) / d)) : spread;
        if (diff <= spread + pad * 0.65) hits.push(e);
      }
      return hits;
    }

    function spiritPreviewTargets(dest) {
      const hits = [];
      if (!dest) return hits;
      const ux = Math.cos(dest.angle), uy = Math.sin(dest.angle);
      for (const e of arena.enemies) {
        if (e.hp <= 0) continue;
        if (dest.k === "crane") {
          const dx = e.x - dest.x, dy = e.y - dest.y;
          const along = dx * ux + dy * uy;
          const wing = Math.abs(dx * uy - dy * ux);
          const span = e.r || 18;
          if (along >= -span && along <= dest.distance + span && wing <= dest.r + (e.r || 0)) hits.push(e);
        } else {
          const d = Math.hypot(e.x - dest.tx, (e.y - dest.ty) / 0.71);
          if (d <= dest.r + (e.r || 18)) hits.push(e);
        }
      }
      return hits;
    }

    function describeSpiritCrest() {
      const form = rainSpirits.form();
      const isCarp = form === "carp";
      const label = isCarp ? "赤鲤回潮" : "青鸾引风";
      const replyLabel = isCarp ? "锦鳞护身" : "回风追击";
      const replyShort = isCarp ? "护身" : "回风";
      const binding = primaryBindingOnly("spiritCrest");
      const activeAllowed = rainSpirits.isActive ? rainSpirits.isActive() : true;
      const winRatio = rainSpirits.windowLeft();
      const cdLeft = rainSpirits.cooldownLeft ? rainSpirits.cooldownLeft() : 0;
      const cdTotal = rainSpirits.cooldownTotal || 8.4;
      const spell = rainSpirits.current;
      const ready = rainSpirits.ready();
      const aimed = duelControl.spiritAimed && ready;
      let phase = "locked";
      if (activeAllowed) {
        if (winRatio > 0) phase = "reply";
        else if (aimed) phase = "aimed";
        else if (ready) phase = "ready";
        else if (spell) phase = "active";
        else phase = "cooldown";
      }
      const returnLine = (winRatio > 0 && spell && spell.k === "crane" && rainSpirits.livePosition)
        ? { ...rainSpirits.livePosition(), tx: arena.player.x, ty: arena.player.y }
        : null;
      const dest = aimed && rainSpirits.destination ? rainSpirits.destination(false) : null;
      return {
        form,
        label,
        replyLabel,
        replyShort,
        binding,
        phase,
        ready,
        aimed,
        windowRatio: winRatio,
        windowSec: winRatio * 0.72,
        cdLeft,
        cdTotal,
        spell,
        returnLine,
        dest,
        targetsPreview: dest ? spiritPreviewTargets(dest) : [],
        stageEpoch: arena.stageEpoch
      };
    }

    function describeRightAction() {
      const p = arena.player;
      const binding = primaryBindingOnly("recall");
      const epoch = arena.stageEpoch;
      if (!game || !p) {
        return { actionId: "idle", moveName: "爆印", subLabel: "", phase: "idle", allowed: false, blockedReason: "", target: null, targetsPreview: [], shape: null, timeLeft: 0, duration: 0, cost: null, binding, tone: "muted", stageEpoch: epoch };
      }

      // Modal / paused / cutscene isolation
      const blockedByUi = arena.paused || cutscene.active || photoMode.active || drawerOpen ||
        isWelcomeScreenVisible() || arena.defeatPending || arena.clearSettle?.active ||
        arena.titanClimbCine || arena.ravineGlide || game.hp <= 0;
      if (blockedByUi) {
        return { actionId: "ui", moveName: "", subLabel: "", phase: "blocked", allowed: false, blockedReason: "", target: null, targetsPreview: [], shape: null, timeLeft: 0, duration: 0, cost: null, binding, tone: "muted", stageEpoch: epoch };
      }

      // Special modes (match recallAndDetonateSwords exact priority)
      if (arena.bladeClash) {
        return { actionId: "clash", moveName: "剑罡角力", subLabel: "连按左键 / 空格", phase: "window", allowed: true, blockedReason: "", target: arena.bladeClash.foe || null, targetsPreview: [], shape: null, timeLeft: arena.bladeClash.timer || 0, duration: arena.bladeClash.maxTimer || 1.2, cost: null, binding: "左键", tone: "gold", stageEpoch: epoch };
      }
      if (arena.cloudFlight?.active) {
        const cd = arena.cloudFlight.shieldCd || 0;
        return { actionId: "reflect", moveName: "太虚剑盾", subLabel: cd > 0 ? "调息 " + cd.toFixed(1) + "s" : "反弹雷球", phase: cd > 0 ? "blocked" : "ready", allowed: cd <= 0, blockedReason: cd > 0 ? "调息 " + cd.toFixed(1) + " 秒" : "", target: null, targetsPreview: [], shape: null, timeLeft: cd, duration: 0.9, cost: null, binding, tone: "jade", stageEpoch: epoch };
      }
      if ((p.z || 0) > 10 && !p.plunging) {
        return { actionId: "plunge", moveName: "陨星坠劈", subLabel: p.vaultPrimed ? "踏剑增伤 1.32×" : "空中右键砸地", phase: "window", allowed: true, blockedReason: "", target: duelControl.subject || null, targetsPreview: [], shape: { kind: "plunge", x: p.x, y: p.y, r: 168 }, timeLeft: clamp((p.z || 0) / 90), duration: 1, cost: null, binding, tone: "gold", stageEpoch: epoch };
      }
      if (arena.astralForm?.active && (p.comboWindow || 0) <= 0.15) {
        const bcd = arena.astralBombCd || 0;
        return { actionId: "astral", moveName: "星河轰落", subLabel: bcd > 0 ? "调息 " + bcd.toFixed(1) + "s" : "法相天威", phase: bcd > 0 ? "blocked" : "ready", allowed: bcd <= 0, blockedReason: bcd > 0 ? "调息 " + bcd.toFixed(1) + " 秒" : "", target: null, targetsPreview: [], shape: null, timeLeft: bcd, duration: 2.6, cost: null, binding, tone: "gold", stageEpoch: epoch };
      }
      if (arena.mountState?.active && (p.comboWindow || 0) <= 0.2) {
        return { actionId: "vault", moveName: "跃马坠斩", subLabel: "腾空破阵", phase: "ready", allowed: true, blockedReason: "", target: duelControl.subject || null, targetsPreview: [], shape: null, timeLeft: 0, duration: 0, cost: null, binding, tone: "gold", stageEpoch: epoch };
      }

      const aimAngle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
      const foe = duelControl.subject;
      const markedEnemies = arena.enemies.filter(e => e.hp > 0 && (e.swordMarks || 0) > 0);
      const totalMarks = markedEnemies.reduce((s, e) => s + (e.swordMarks || 0), 0);

      // Charge state (if currently holding right-click)
      if (duelControl.holdingRight) {
        const held = duelControl.heldSeconds;
        const spiritReady = rainSpirits.ready();
        const spiritName = rainSpirits.form() === "carp" ? "赤鲤回潮" : "青鸾引风";
        if (held >= rainSpirits.threshold && spiritReady) {
          const dest = rainSpirits.destination ? rainSpirits.destination(false) : null;
          return {
            actionId: "charge_spirit",
            moveName: spiritName,
            subLabel: "松开 · " + spiritName,
            phase: "charging",
            allowed: true,
            blockedReason: "",
            target: null,
            targetsPreview: spiritPreviewTargets(dest),
            shape: dest ? { kind: dest.k === "carp" ? "carp_pool" : "crane_corridor", ...dest } : null,
            timeLeft: held,
            duration: rainSpirits.threshold,
            cost: { mp: 0, empowered: true },
            binding,
            tone: "gold",
            stageEpoch: epoch
          };
        }
        if (held >= duelControl.chargeSec) {
          const empowered = (game.mp || 0) >= 10;
          return {
            actionId: "charge_volley",
            moveName: empowered ? "强化齐射" : "普通齐射",
            subLabel: empowered ? "松开 · 齐射（剑元 −10）" : "松开 · 普通齐射（剑元不足）",
            phase: "charging",
            allowed: true,
            blockedReason: "",
            target: null,
            targetsPreview: volleyPreviewTargets(p, aimAngle),
            shape: { kind: "volley", x: p.x, y: p.y, angle: aimAngle, range: duelControl.volleyRange, spread: duelControl.spread },
            timeLeft: held,
            duration: spiritReady ? rainSpirits.threshold : duelControl.chargeSec,
            cost: { mp: empowered ? 10 : 0, empowered },
            binding,
            tone: empowered ? "gold" : "jade",
            stageEpoch: epoch
          };
        }
        // Still before 0.25s threshold: tell player what an immediate release would do
        const tapId = totalMarks > 0 ? "burst" : "backswing";
        const tapCd = p.recallCd || 0;
        return {
          actionId: "charge_tap",
          moveName: tapId === "burst" ? "爆印" : "回锋",
          subLabel: tapCd > 0 ? "蓄力中 · 爆印调息 " + tapCd.toFixed(1) + "s" : (tapId === "burst" ? "松开 · 爆印 ×" + totalMarks : "松开 · 回锋"),
          phase: "charging",
          allowed: tapCd <= 0,
          blockedReason: tapCd > 0 ? "还需 " + tapCd.toFixed(1) + " 秒" : "",
          target: foe || null,
          targetsPreview: tapId === "burst" ? markedEnemies : [],
          shape: null,
          timeLeft: held,
          duration: duelControl.chargeSec,
          cost: null,
          binding,
          tone: "jade",
          stageEpoch: epoch
        };
      }

      // 1. Grapple Intercept (NOT blocked by recallCd!)
      const grabFoe = findGrabCandidate(p, aimAngle);
      if (grabFoe) {
        return {
          actionId: "grab_intercept",
          moveName: "截击拼刀",
          subLabel: "迎击夺命擒投",
          phase: "window",
          allowed: true,
          blockedReason: "",
          target: grabFoe,
          targetsPreview: [grabFoe],
          shape: null,
          timeLeft: grabFoe.timer || 0,
          duration: grabFoe.curWindupTotal || 0.9,
          cost: null,
          binding,
          tone: "gold",
          stageEpoch: epoch
        };
      }

      // 2. Execution 诛邪 (NOT blocked by recallCd!)
      if (bladeExecutionReady(foe, p)) {
        return {
          actionId: "execute",
          moveName: "诛邪",
          subLabel: "处决破势 · " + (foe.swordMarks || 0) + " 印",
          phase: "window",
          allowed: true,
          blockedReason: "",
          target: foe,
          targetsPreview: [foe],
          shape: { kind: "execute", target: foe },
          timeLeft: foe.timer || 0.8,
          duration: 1.05,
          cost: null,
          binding,
          tone: "red",
          stageEpoch: epoch
        };
      }

      // 3. Combo follow-up / Six Aspect
      const canMorphWindow = (p.comboWindow || 0) > BLADE_RESPONSE.respite;
      const morphCd = arena.morphCd || 0;
      if (canMorphWindow && morphCd <= 0) {
        const followName = getBladeFollowupName();
        const winLeft = Math.max(0, (p.comboWindow || 0) - BLADE_RESPONSE.respite);
        const stepDef = BLADE_STEPS[p.comboStep || 0] || BLADE_STEPS[0];
        return {
          actionId: "follow",
          moveName: followName,
          subLabel: "切手变招",
          phase: "window",
          allowed: true,
          blockedReason: "",
          target: foe || null,
          targetsPreview: foe ? [foe] : [],
          shape: null,
          timeLeft: winLeft,
          duration: Math.max(0.25, stepDef.link || 0.45),
          cost: null,
          binding,
          tone: "gold",
          stageEpoch: epoch
        };
      }

      // 4. Idle tap: Burst marks or Backswing 回锋
      const recCd = p.recallCd || 0;
      if (totalMarks > 0) {
        return {
          actionId: "burst",
          moveName: "爆印",
          subLabel: recCd > 0 ? "还需 " + recCd.toFixed(1) + " 秒" : "共 " + totalMarks + " 印",
          phase: recCd > 0 ? "blocked" : "ready",
          allowed: recCd <= 0,
          blockedReason: recCd > 0 ? "还需 " + recCd.toFixed(1) + " 秒" : "",
          target: foe || markedEnemies[0] || null,
          targetsPreview: markedEnemies,
          shape: null,
          timeLeft: recCd,
          duration: arena.domain ? BLADE_RESPONSE.domainRecovery : BLADE_RESPONSE.recallRecovery,
          cost: null,
          binding,
          tone: recCd > 0 ? "muted" : (totalMarks >= 3 ? "gold" : "jade"),
          stageEpoch: epoch
        };
      }

      return {
        actionId: "backswing",
        moveName: "回锋",
        subLabel: recCd > 0 ? "还需 " + recCd.toFixed(1) + " 秒" : "轻点补印 · 长按齐射",
        phase: recCd > 0 ? "blocked" : "idle",
        allowed: recCd <= 0,
        blockedReason: recCd > 0 ? "还需 " + recCd.toFixed(1) + " 秒" : "",
        target: foe || null,
        targetsPreview: [],
        shape: null,
        timeLeft: recCd,
        duration: 0.32,
        cost: null,
        binding,
        tone: "jade",
        stageEpoch: epoch
      };
    }

    function describeLeftAction() {
      const p = arena.player;
      const binding = primaryBindingOnly("slash");
      if (!game || !p) return { moveName: "斜月", step: 0, airborne: false, comboLeft: 0, binding };
      if ((p.z || 0) > 10 && !p.plunging) {
        const airNames = ["踏云斩", "追月旋", "摘星轮", "陨星坠"];
        const idx = Math.min(3, p.airComboStep || 0);
        return { moveName: airNames[idx], step: idx, airborne: true, comboLeft: clamp((p.z || 0) / 90), binding };
      }
      const nextStep = (p.comboWindow || 0) > 0 ? ((p.comboStep || 0) + 1) % 4 : 0;
      let moveName = (BLADE_STEPS[nextStep] || BLADE_STEPS[0]).name;
      if (game.customComboSeq?.enabled && typeof COMBO_MODULES !== "undefined") {
        const modId = game.customComboSeq.slots?.[nextStep];
        if (modId && COMBO_MODULES[modId]) moveName = COMBO_MODULES[modId].short || COMBO_MODULES[modId].name;
      }
      return {
        moveName,
        step: nextStep,
        lastStep: p.comboStep || 0,
        airborne: false,
        comboLeft: Math.max(0, p.comboWindow || 0),
        binding
      };
    }

    return {
      WARNING_META,
      bindingLabel,
      primaryBindingOnly,
      getDashDirection,
      findGrabCandidate,
      evaluateEnemyThreat,
      evaluateSweepThreat,
      describeCounterOpportunities,
      stepDangerBlend,
      describeSpiritCrest,
      describeRightAction,
      describeLeftAction,
      volleyPreviewTargets,
      spiritPreviewTargets,
      get dangerWeight() { return dangerWeight; }
    };
  })();

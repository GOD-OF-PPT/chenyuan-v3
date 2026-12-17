  // ==================== V9.0 ESCORT TACTICAL ASSIST, LIVING PET ECOLOGY, DESTINY SCROLL & LIFE CHRONICLE ====================
  // Pillar 1: Single Designated Escort Companion (`V` key 3-Mode Tactical Assist: Invite / Rescue Counter / Dual Finisher)
  // Pillar 2: Living Multi-Frame Pet Actor (`arena.petActor` smooth follow, master-combo synergy, loot-fetch & Sanctum habitat)
  // Pillar 3: Guofeng Inner-Vision Destiny Scroll (`内视道躯命盘`), 2-Slot Arcana Deck (`Z / X`) & Dao-Age Wisdom + Lifespan Burn
  // Pillar 4: Real-Time Solar-Term Life Chronicle (`尘缘生平编年长卷`), Companion Letters (`故人尺素`) & Past-Life Sword Stele

  const V9Systems = (() => {
    const SOLAR_TERMS = [
      "立春", "惊蛰", "清明", "立夏", "芒种", "小暑",
      "立秋", "白露", "寒露", "立冬", "大雪", "小寒"
    ];

    const ESCORT_SPECS = {
      shen: {
        id: "shen", name: "沈清禾", title: "青囊素医", art: "actor_shen", portrait: "portrait_shen", color: "#70ffe6", style: "heal_frost",
        inviteDesc: "凝冰莲剑气减速强敌，并同步滋养气血",
        rescueDesc: "净莲护身解控 + 回复 18% 气血，冰浪震退近身妖兽",
        finisherName: "青囊净世莲华阵",
        finisherDesc: "满园青莲绽放，大额回春并冰封周身强敌"
      },
      pei: {
        id: "pei", name: "裴照", title: "青云枪魁", art: "actor_pei", portrait: "portrait_pei", color: "#80ecff", style: "sword_burst",
        inviteDesc: "红缨长枪侧翼夹击，高效破盾削韧",
        rescueDesc: "横枪架反打断敌招 + 暴击穿刺 + 叠加 3 枚剑印",
        finisherName: "破军碎岳双龙枪",
        finisherDesc: "与顾长青交错奔袭，瞬间崩解敌方架势与护盾"
      },
      lu: {
        id: "lu", name: "陆玄松", title: "太乙雷师", art: "actor_lu", portrait: "portrait_lu", color: "#ffe28a", style: "thunder_ward",
        inviteDesc: "拂尘敕雷联动水域感电，周期附赠金钟护盾",
        rescueDesc: "太乙金钟震退群妖 + 展开 28% 护体真气盾与 25% 回元",
        finisherName: "太乙九霄神雷狱",
        finisherDesc: "八方天雷连环轰落，全场感电麻痹并重创首领"
      },
      yan: {
        id: "yan", name: "砚尘", title: "墨镜寒客", art: "actor_yan", portrait: "portrait_yan", color: "#d69eff", style: "seal_domain",
        inviteDesc: "长锋墨笔挥毫封脉，叠满剑印并削弱敌防",
        rescueDesc: "悬镜照影触发 1.4 秒太虚凝时，令敌招凝滞露破绽",
        finisherName: "山河水墨封神录",
        finisherDesc: "古镜映世定格群妖，六枚剑印瞬满引爆太虚裂空"
      }
    };

    const V9_ARCANA_DECK = [
      { id: "soul",     name: "镇妖魂印", short: "魂印", min: "foundation", art: "spirit_seal_emblem", desc: "化妖王精魄霸体破招，可无缝取消剑招后摇" },
      { id: "finisher", name: "真传奥义", short: "奥义", min: "foundation", art: "icon_blade",         desc: "剑意满 100% 释放流派真传绝学（万剑/紫雷/三才）" },
      { id: "mount",    name: "山海灵骑", short: "灵骑", min: "golden",     art: "mount_ink_qilin",    desc: "唤墨麒麟/青鸾/白泽踏阵冲锋，撞飞群妖碎盾" },
      { id: "qimen",    name: "奇门八门", short: "奇门", min: "golden",     art: "icon_formation",     desc: "展开生/景/惊/死四相风水阵盘，大幅增幅战力" },
      { id: "astral",   name: "法天象地", short: "法天", min: "nascent",    art: "avatar_taiqing_immortal", desc: "十丈元神真身降世，全程霸体裂穹重剑" },
      { id: "sanqing",  name: "一气三清", short: "三清", min: "nascent",    art: "icon_mirror",        desc: "凝玉清/上清双法身完全同步复刻一切招式" },
      { id: "shanhe",   name: "山河社稷", short: "山河", min: "spirit",     art: "scene_opening",      desc: "画中水墨领域令群妖缓行易伤，挥剑烙九字真言" },
      { id: "warship",  name: "凌霄仙舟", short: "仙舟", min: "spirit",     art: "warship_lingxiao_ark", desc: "召宗门母舰掠空倾泻十二门徒剑雨与主炮" }
    ];

    let overlayEl = null;
    let activeTab = "destiny"; // "destiny" | "chronicle"
    let scrollPauseToken = null;
    let escBound = false;

    function getSolarTermForMonths(totalMonths) {
      const m = Math.max(0, Math.floor(Number(totalMonths) || 0));
      return SOLAR_TERMS[m % SOLAR_TERMS.length] || "立春";
    }

    function getCurrentAgeAndTerm(g) {
      const lf = typeof getLifespanInfo === "function" ? getLifespanInfo(g) : { curYears: 18, curMonths: 216, maxYears: 62 };
      return {
        ageYears: lf.curYears,
        solarTerm: getSolarTermForMonths(lf.curMonths),
        realmName: (g && REALMS[g.realm] && REALMS[g.realm].name) || "凡人"
      };
    }

    function getCurrentLocationName(g) {
      if (typeof arena !== "undefined" && arena) {
        if (arena.sanctumMode) return "听雨洞府";
        if (typeof STAGES !== "undefined" && STAGES[arena.stageIdx]) return STAGES[arena.stageIdx].name;
      }
      return "青岚山";
    }

    // ==================== PILLAR 1: DESIGNATED ESCORT & 3-MODE TACTICAL ASSIST (`V`) ====================
    function getUnlockedEscortIds(g) {
      if (!g) return ["shen"];
      const out = ["shen"];
      const check = (cid) => Boolean(
        (g.aids && g.aids[cid]) ||
        (g.bondTiers && num(g.bondTiers[cid], 0) >= 1) ||
        (g.choices && Object.keys(g.choices).some(k => k.startsWith(cid)))
      );
      if (check("pei")) out.push("pei");
      if (check("lu")) out.push("lu");
      if (check("yan")) out.push("yan");
      return out;
    }

    function getEscortCompanionId(g) {
      if (!g) return "shen";
      const unlocked = getUnlockedEscortIds(g);
      if (g.escortCompanionId && unlocked.includes(g.escortCompanionId)) return g.escortCompanionId;
      // Pick first unlocked companion who is not currently garrisoned on a Kyushu node
      const assigns = (g.expeditions && g.expeditions.assignments) || {};
      const busy = new Set(Object.values(assigns).filter(Boolean));
      const free = unlocked.find(id => !busy.has(id));
      g.escortCompanionId = free || unlocked[0] || "shen";
      return g.escortCompanionId;
    }

    function setEscortCompanion(npcId, opts = {}) {
      if (!game || !ESCORT_SPECS[npcId]) return false;
      const unlocked = getUnlockedEscortIds(game);
      if (!unlocked.includes(npcId)) {
        showToast(`尚未与【${ESCORT_SPECS[npcId].name}】结缘，推进对应卷章即可邀为护道挚友`);
        return false;
      }
      game.escortCompanionId = npcId;
      // Enforce clean division of labor: escort cannot simultaneously garrison a Kyushu Sandtable node
      if (game.expeditions && game.expeditions.assignments) {
        for (const nk of Object.keys(game.expeditions.assignments)) {
          if (game.expeditions.assignments[nk] === npcId) {
            delete game.expeditions.assignments[nk];
            if (!opts.silent) showToast(`已召回【${ESCORT_SPECS[npcId].name}】离脉随行护道（原灵脉可改派他人驻防）`);
          }
        }
      }
      if (!opts.silent) {
        Sound.qiOrb(3);
        showToast(`已钦定【${ESCORT_SPECS[npcId].name}】为随行护道挚友（战中按 V 邀战 / 救场 / 合璧）`);
      }
      saveGame();
      syncV9HudOrbs();
      updateHud();
      return true;
    }

    function onCompanionAssignedToExpedition(npcId) {
      if (!game || !npcId) return;
      if (game.escortCompanionId === npcId) {
        const unlocked = getUnlockedEscortIds(game);
        const assigns = (game.expeditions && game.expeditions.assignments) || {};
        const busy = new Set(Object.values(assigns).filter(Boolean));
        const alt = unlocked.find(id => id !== npcId && !busy.has(id));
        game.escortCompanionId = alt || unlocked[0] || "shen";
      }
    }

    function getAssistTacticalMode() {
      if (!game || !arena || !arena.player) return "invite";
      const p = arena.player;
      const liveFoes = (arena.enemies || []).filter(e => e && e.hp > 0 && !e.isTreasure);
      // Mode 1: Dual Finisher when a boss/elite is posture-stunned nearby OR bondSynergy is 100%
      const stunnedFoe = liveFoes.find(e => e.state === "stun" && Math.hypot(e.x - p.x, e.y - p.y) < 390);
      if ((stunnedFoe || (arena.bondSynergy || 0) >= 100) && (arena.dualFinisherCd || 0) <= 0 && liveFoes.length > 0) {
        return "finisher";
      }
      // Mode 2: Emergency Rescue Counter when player is staggered OR enemy heavy/perilous threat is imminent
      const playerHurt = (p.hitFlash || 0) > 0.05 || Math.hypot(p.kx || 0, p.ky || 0) > 1.8;
      const imminentFoe = liveFoes.find(e =>
        (e.state === "swing" || e.state === "lunge" || (e.state === "windup" && (e.timer || 9) <= 0.44)) &&
        Math.hypot(e.x - p.x, e.y - p.y) < 285
      );
      if (p.allyCd <= 0 && (playerHurt || imminentFoe)) {
        return "rescue";
      }
      return "invite";
    }

    function triggerEscortAssist() {
      if (!game || !arena || !arena.player) return false;
      if (!guardActionRealm("ally")) return false;
      const p = arena.player;
      const st = getCombatStats(game);
      const escortId = getEscortCompanionId(game);
      const spec = ESCORT_SPECS[escortId] || ESCORT_SPECS.shen;
      const bondTier = Math.max(1, typeof getCompanionBondTier === "function" ? getCompanionBondTier(game, escortId) : 1);
      const daoAge = (st && st.daoAge) || (typeof getDaoAgeWisdom === "function" ? getDaoAgeWisdom(game) : { cdMult: 1.0 });
      const cdScale = (hasLaw(game, "karma_resonance") ? 0.78 : 1.0) * (daoAge.cdMult || 1.0);
      const mode = getAssistTacticalMode();

      if (mode !== "finisher" && p.allyCd > 0) return false;
      if (mode === "finisher" && (arena.dualFinisherCd || 0) > 0) return false;

      if (!Array.isArray(arena.activeAllies)) arena.activeAllies = [];
      if (!isPracticeModeActive() && !isSanctumDojoActive()) unlockAchievement("ach_coop");

      const prevBucket = arena.currentDmgBucket;
      arena.currentDmgBucket = "ally_pet";
      const liveFoes = (arena.enemies || []).filter(e => e && e.hp > 0 && !e.isTreasure);

      if (mode === "finisher") {
        // MODE A: Dual Bond Finisher (`破势·同心合璧`)
        arena.dualFinisherCd = Math.max(8.0, 14.0 * cdScale);
        arena.bondSynergy = 0;
        p.invuln = Math.max(p.invuln || 0, 1.05);
        const focus = liveFoes.find(e => e.state === "stun") || liveFoes[0];
        const fx = focus ? focus.x : p.x + p.facing * 110;
        const fy = focus ? focus.y : p.y;
        const ax = fx - p.facing * 68;
        const ay = fy + 8;

        arena.activeAllies = arena.activeAllies.filter(a => a.id !== escortId);
        arena.activeAllies.push({
          id: escortId, name: spec.name, art: spec.art, color: spec.color, style: spec.style,
          x: ax, y: ay, vx: 0, vy: 0, facing: fx >= ax ? 1 : -1, life: 5.5, maxLife: 5.5, atkCd: 0.25, bondTier
        });
        Sound.fanfare();
        Sound.drum(0.26);
        arena.shake = Math.max(arena.shake || 0, 13);
        arena.camZoom = Math.max(arena.camZoom || 1, 1.07);
        spawnDistortionRing(fx, fy, 210, spec.color);
        addRipple(fx, fy + 16, 170, spec.color);
        if (typeof V7Vfx !== "undefined" && V7Vfx.pushBladeSmear) {
          V7Vfx.pushBladeSmear(p.x, p.y - 10, Math.atan2(fy - p.y, fx - p.x), 165, spec.color, "heavy");
          V7Vfx.pushBladeSmear(ax, ay - 10, Math.atan2(fy - ay, fx - ax), 165, "#ffe28a", "heavy");
        }
        const dmgMult = 2.25 + bondTier * 0.45;
        for (const e of liveFoes) {
          if (Math.hypot(e.x - fx, e.y - fy) < 340) {
            e.swordMarks = Math.min(6, (e.swordMarks || 0) + (escortId === "yan" ? 6 : 3));
            if (escortId === "shen") e.chillTimer = Math.max(e.chillTimer || 0, 4.0);
            if (escortId === "yan") e.chillTimer = Math.max(e.chillTimer || 0, 3.5);
            if (escortId === "lu") arena.skyBolts.push({ x: e.x, y: e.y, t: 0, color: "#ffe28a" });
            damageEnemy(e, Math.round(st.atk * dmgMult), true, escortId === "pei" ? 85 : 52, Math.atan2(e.y - fy, e.x - fx), 12, true);
          }
        }
        if (escortId === "shen") {
          game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * (0.20 + bondTier * 0.06)));
          arena.zones.push({ kind: "lotus_heal", x: p.x, y: p.y, r: 155, life: 5.5 });
        } else if (escortId === "lu") {
          p.shieldHp = Math.min(Math.round(st.maxHp * 0.60), (p.shieldHp || 0) + Math.round(st.maxHp * 0.30));
          game.mp = Math.min(st.maxMp, (game.mp || 0) + Math.round(st.maxMp * 0.40));
        } else if (escortId === "yan") {
          arena.witchTime = Math.max(arena.witchTime || 0, 1.8);
        }
        addFloat(`同心合璧 · ${spec.finisherName}`, fx, fy - 66, "#ffe89e", 21, true);
        if (bondTier >= 3) {
          recordChronicle(`bond_finisher_${escortId}`, `与${spec.name}共施【${spec.finisherName}】`, `三阶生死盟契贯通，双剑合璧破阵于${getCurrentLocationName(game)}。`, { kind: "bond" });
        }
      } else if (mode === "rescue") {
        // MODE B: Emergency Rescue Counter (`危局·护道挡刀救场`)
        if (!consumePlayerMp(12, "护道救场")) { arena.currentDmgBucket = prevBucket; return false; }
        p.allyCd = Math.max(7.5, 11.0 * cdScale);
        p.hitFlash = 0;
        p.kx = 0; p.ky = 0;
        p.invuln = Math.max(p.invuln || 0, 0.88);
        const threat = liveFoes.find(e =>
          (e.state === "swing" || e.state === "lunge" || e.state === "windup") &&
          Math.hypot(e.x - p.x, e.y - p.y) < 285
        ) || liveFoes[0];
        const rx = threat ? (p.x + threat.x) * 0.5 : (p.x + p.facing * 52);
        const ry = threat ? (p.y + threat.y) * 0.5 : p.y;
        arena.activeAllies = arena.activeAllies.filter(a => a.id !== escortId);
        arena.activeAllies.push({
          id: escortId, name: spec.name, art: spec.art, color: spec.color, style: spec.style,
          x: rx, y: ry, vx: 0, vy: 0, facing: threat ? (threat.x >= rx ? 1 : -1) : p.facing,
          life: 6.2, maxLife: 6.2, atkCd: 0.35, bondTier
        });
        Sound.clang(1.38, 0.16);
        Sound.drum(0.22);
        arena.hitStop = Math.max(arena.hitStop || 0, 0.08);
        arena.shake = Math.max(arena.shake || 0, 10);
        spawnDistortionRing(rx, ry, 165, spec.color);
        addRipple(rx, ry + 16, 130, spec.color);
        for (const e of liveFoes) {
          if (Math.hypot(e.x - rx, e.y - ry) < 225) {
            if (!e.isTitan && (e.state === "windup" || e.state === "swing" || e.state === "lunge")) {
              e.state = "recover";
              e.timer = 0.72;
              e.perilous = false;
            }
            e.swordMarks = Math.min(6, (e.swordMarks || 0) + (escortId === "pei" ? 3 : 1));
            damageEnemy(e, Math.round(st.atk * (1.25 + bondTier * 0.20)), escortId === "pei", 46, Math.atan2(e.y - ry, e.x - rx), 11, true);
          }
        }
        if (escortId === "shen") {
          game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.18));
        } else if (escortId === "lu") {
          p.shieldHp = Math.min(Math.round(st.maxHp * 0.55), (p.shieldHp || 0) + Math.round(st.maxHp * 0.28));
          game.mp = Math.min(st.maxMp, (game.mp || 0) + Math.round(st.maxMp * 0.25));
        } else if (escortId === "yan") {
          arena.witchTime = Math.max(arena.witchTime || 0, 1.45);
        }
        arena.bondSynergy = Math.min(100, (arena.bondSynergy || 0) + 28);
        addFloat(`${spec.name} · 护道挡刀`, rx, ry - 58, spec.color, 19, true);
      } else {
        // MODE C: Tactically Summon ONLY the 1 Designated Escort (`常态·邀战入阵`)
        if (!consumePlayerMp(16, "挚友邀战")) { arena.currentDmgBucket = prevBucket; return false; }
        p.allyCd = Math.max(8.5, 12.5 * cdScale);
        const ax = p.x + p.facing * 64;
        const ay = p.y - 18;
        arena.activeAllies = arena.activeAllies.filter(a => a.id !== escortId);
        arena.activeAllies.push({
          id: escortId, name: spec.name, art: spec.art, color: spec.color, style: spec.style,
          x: ax, y: ay, vx: 0, vy: 0, facing: p.facing, life: 7.5, maxLife: 7.5, atkCd: 0.35, bondTier
        });
        Sound.fanfare();
        addRipple(ax, ay + 18, 92, spec.color);
        if (escortId === "shen") arena.zones.push({ kind: "lotus_heal", x: p.x, y: p.y, r: 135, life: 4.5 });
        if (escortId === "lu") {
          p.shieldHp = Math.min(Math.round(st.maxHp * 0.50), (p.shieldHp || 0) + Math.round(st.maxHp * 0.18));
        }
        for (const e of liveFoes) {
          if (Math.hypot(e.x - ax, e.y - ay) < 250) {
            e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2);
            damageEnemy(e, Math.round(st.atk * (1.30 + bondTier * 0.22)), false, 28, Math.atan2(e.y - ay, e.x - ax), 7, true);
          }
        }
        arena.bondSynergy = Math.min(100, (arena.bondSynergy || 0) + 18);
        addFloat(`${spec.name} · 踏剑入阵`, ax, ay - 56, spec.color, 18, true);
      }

      arena.currentDmgBucket = prevBucket;
      syncV9HudOrbs();
      updateHud();
      return true;
    }

    // Triggered when Gu Changqing lands Beat 4 or Detonate while escort is active!
    function onHeroLinkStrike(target) {
      if (!game || !arena || !Array.isArray(arena.activeAllies) || !arena.activeAllies.length) return;
      const al = arena.activeAllies[0];
      if (!al || !target || target.hp <= 0) return;
      const st = getCombatStats(game);
      const ang = Math.atan2(target.y - al.y, target.x - al.x);
      al.facing = Math.cos(ang) >= 0 ? 1 : -1;
      al.atkCd = 0.85;
      arena.bondSynergy = Math.min(100, (arena.bondSynergy || 0) + 18);
      arena.projectiles.push({
        friendly: true, kind: "crescent",
        x: al.x + Math.cos(ang) * 26, y: al.y - 8,
        vx: Math.cos(ang) * 15.5, vy: Math.sin(ang) * 15.5,
        ang, r: 52, dmg: Math.round(st.atk * 0.92), postureDmg: 16, knock: 4.5, addMark: 1, life: 0.45,
        pierced: new Set(), color: al.color || "#70ffe6", dmgBucket: "ally_pet"
      });
    }

    // ==================== PILLAR 2: LIVING MULTI-FRAME PET ENTITY (`arena.petActor`) ====================
    function ensurePetActor() {
      if (!arena || !arena.player) return null;
      if (!arena.petActor) {
        arena.petActor = {
          x: arena.player.x - 64,
          y: arena.player.y + 12,
          vx: 0,
          vy: 0,
          facing: arena.player.facing || 1,
          animState: "idle",
          actionTimer: 0,
          reactCd: 0,
          dharmaBoost: 0,
          habitatTimer: 0,
          habitatX: null,
          habitatY: null
        };
      }
      return arena.petActor;
    }

    function performPetReactiveStrike(sp, pa, tgt, evtKind) {
      if (!game || !arena || !arena.player || !sp || !pa) return;
      const p = arena.player;
      const st = getCombatStats(game);
      const furyOn = hasPetSkill(game, "fury_fang");
      const petLv = Math.max(1, Math.min(5, Math.floor(num(game.pet.level, 1))));
      const petScale = (1 + (petLv - 1) * 0.22) * (furyOn ? 1.35 : 1.0);
      const posMult = furyOn ? 1.5 : 1.0;

      pa.animState = "attack";
      pa.actionTimer = 0.55;
      pa.reactCd = (hasLaw(game, "beast_soul") ? 1.9 : 2.6) * (hasPetSkill(game, "swift_bond") ? 0.75 : 1.0);

      const prevBucket = arena.currentDmgBucket;
      arena.currentDmgBucket = "ally_pet";

      if (sp.id === "fox" && tgt) {
        // Fox lunges slightly toward target and breathes 3-fan fox-fire from its own mouth!
        const ang = Math.atan2(tgt.y - pa.y, tgt.x - pa.x);
        if (Math.abs(tgt.x - pa.x) > 10) pa.facing = tgt.x >= pa.x ? 1 : -1;
        pa.vx += Math.cos(ang) * 4.5;
        pa.vy += Math.sin(ang) * 3.0;
        const spread = [-0.22, 0, 0.22];
        for (const off of spread) {
          const a = ang + off;
          arena.projectiles.push({
            friendly: true, kind: "fireball", x: pa.x + Math.cos(a) * 16, y: pa.y - 10,
            vx: Math.cos(a) * 11.4, vy: Math.sin(a) * 11.4, ang: a, r: 19,
            dmg: Math.round(st.atk * 0.42 * petScale), postureDmg: Math.round(6 * posMult), knock: 2.8,
            addMark: off === 0 ? 1 : 0, life: 0.78, pierced: new Set(), color: "#ff8a65", dmgBucket: "ally_pet"
          });
        }
        tgt.burnTimer = Math.max(tgt.burnTimer || 0, 3.2);
      } else if (sp.id === "turtle") {
        // Turtle slides to hero's flank and pulses a celadon water shield + chill wave from its shell!
        game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.04 * petScale));
        p.shieldHp = Math.min(Math.round(st.maxHp * 0.65), (p.shieldHp || 0) + Math.round(st.maxHp * 0.055 * petScale));
        addRipple(pa.x, pa.y + 12, 86, "#4ad2b8");
        if (tgt && Math.hypot(tgt.x - pa.x, tgt.y - pa.y) < 220) {
          tgt.chillTimer = Math.max(tgt.chillTimer || 0, 2.5);
          damageEnemy(tgt, Math.round(st.atk * 0.36 * petScale), false, Math.round(8 * posMult), Math.atan2(tgt.y - pa.y, tgt.x - pa.x), 4.0, false);
        }
      } else if (sp.id === "sword_spirit" && tgt) {
        // Sword Spirit darts forward unleashing twin golden sword-beams from its own position + restores MP!
        const ang = Math.atan2(tgt.y - pa.y, tgt.x - pa.x);
        if (Math.abs(tgt.x - pa.x) > 10) pa.facing = tgt.x >= pa.x ? 1 : -1;
        game.mp = Math.min(st.maxMp, (game.mp || 0) + 7);
        arena.projectiles.push({
          friendly: true, kind: "twin_x", x: pa.x + Math.cos(ang) * 18, y: pa.y - 14,
          vx: Math.cos(ang) * 15.8, vy: Math.sin(ang) * 15.8, ang, r: 50,
          dmg: Math.round(st.atk * 0.62 * petScale), postureDmg: Math.round(9 * posMult), knock: 3.5,
          addMark: 1, life: 0.52, pierced: new Set(), color: "#ffe28a", dmgBucket: "ally_pet"
        });
      } else if (tgt) {
        // Jiuxiao Thunder Roc dives overhead and drops violet lightning from its own position!
        if (Math.abs(tgt.x - pa.x) > 10) pa.facing = tgt.x >= pa.x ? 1 : -1;
        pa.vx += Math.cos(Math.atan2(tgt.y - pa.y, tgt.x - pa.x)) * 5.2;
        arena.lightnings.push({ x1: pa.x, y1: pa.y - 18, x2: tgt.x, y2: tgt.y, t: 0, color: "#c792ff" });
        const shieldBreak = ((tgt.frontShieldHp || 0) > 0 || (tgt.wardHp || 0) > 0 || tgt.state === "windup") ? 1.85 : 1.0;
        damageEnemy(tgt, Math.round(st.atk * 0.60 * petScale), false, Math.round(13 * posMult * shieldBreak), 0, 3.0, false);
      }

      if (hasPetSkill(game, "spirit_ward")) {
        p.shieldHp = Math.min(Math.round(st.maxHp * 0.65), (p.shieldHp || 0) + Math.round(st.maxHp * 0.03));
        game.mp = Math.min(st.maxMp, (game.mp || 0) + 4);
      }
      if (hasPetSkill(game, "soul_siphon")) {
        game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.04));
        game.mp = Math.min(st.maxMp, (game.mp || 0) + 8);
      }
      if (hasPetSkill(game, "twin_resonance") && tgt && tgt.hp > 0) {
        tgt.swordMarks = Math.min(6, (tgt.swordMarks || 0) + 1);
        arena.lightnings.push({ x1: pa.x, y1: pa.y - 14, x2: tgt.x, y2: tgt.y, t: 0, color: "#80ecff" });
        damageEnemy(tgt, Math.max(4, Math.round(st.atk * 0.38 * petScale)), false, Math.round(6 * posMult), 0, 2.0, false);
      }
      arena.currentDmgBucket = prevBucket;
    }

    function onHeroCombatEvent(evtKind, target = null) {
      if (!game || !arena || !arena.player) return;
      if (evtKind === "heavy_finisher" || evtKind === "detonate") {
        onHeroLinkStrike(target);
      }
      if (!game.pet || !game.pet.id || !SPIRIT_PETS[game.pet.id]) return;
      const pa = ensurePetActor();
      if (!pa || pa.reactCd > 0) return;
      const sp = SPIRIT_PETS[game.pet.id];
      const liveFoes = (arena.enemies || []).filter(e => e && e.hp > 0 && !e.isTreasure);
      const tgt = (target && target.hp > 0) ? target : liveFoes[0];
      if (sp.id === "fox" && (evtKind === "heavy_finisher" || evtKind === "detonate") && tgt) {
        performPetReactiveStrike(sp, pa, tgt, evtKind);
      } else if (sp.id === "turtle" && (evtKind === "player_hurt" || evtKind === "parry")) {
        performPetReactiveStrike(sp, pa, tgt, evtKind);
      } else if (sp.id === "sword_spirit" && (evtKind === "detonate" || evtKind === "heavy_finisher" || evtKind === "low_mp") && tgt) {
        performPetReactiveStrike(sp, pa, tgt, evtKind);
      } else if (sp.id === "roc" && (evtKind === "heavy_finisher" || evtKind === "parry") && tgt) {
        performPetReactiveStrike(sp, pa, tgt, evtKind);
      }
    }

    function stepPetActor(dt, w, h, dojoIdle = false) {
      if (!game || !game.pet || !game.pet.id || !SPIRIT_PETS[game.pet.id] || !arena || !arena.player) return;
      const sp = SPIRIT_PETS[game.pet.id];
      const p = arena.player;
      const pa = ensurePetActor();
      if (pa.actionTimer > 0) pa.actionTimer = Math.max(0, pa.actionTimer - dt);
      if (pa.reactCd > 0) pa.reactCd = Math.max(0, pa.reactCd - dt);
      if (pa.dharmaBoost > 0) pa.dharmaBoost = Math.max(0, pa.dharmaBoost - dt);

      // Snap cleanly if warped across stages
      if (Math.hypot(p.x - pa.x, p.y - pa.y) > 540) {
        pa.x = p.x - (p.facing || 1) * 58;
        pa.y = p.y + 12;
        pa.vx = 0; pa.vy = 0;
      }

      const inSanctumRest = Boolean(arena.sanctumMode && arena.sanctumScene === "rest");
      const liveFoes = (arena.enemies || []).filter(e => e && e.hp > 0 && !e.isTreasure);
      let goalX = p.x - (p.facing || 1) * 66;
      let goalY = p.y + 16;
      let wantJoy = false;

      if (inSanctumRest) {
        // Living Sanctum Courtyard Habitat: drink at Spirit Pond or nap by Tea Veranda when master lingers nearby!
        const pondX = w * 0.492, pondY = h * 0.515;
        const teaX = w * 0.295, teaY = h * 0.795;
        const dPond = Math.hypot(p.x - pondX, p.y - pondY);
        const dTea = Math.hypot(p.x - teaX, p.y - teaY);
        if (dPond < 275) {
          goalX = pondX + 94;
          goalY = pondY + 42;
          if (Math.hypot(pa.x - goalX, pa.y - goalY) < 24) wantJoy = true;
        } else if (dTea < 260) {
          goalX = teaX + 66;
          goalY = teaY + 34;
          if (Math.hypot(pa.x - goalX, pa.y - goalY) < 24) wantJoy = true;
        }
      } else if (!dojoIdle && liveFoes.length === 0 && Array.isArray(arena.drops) && arena.drops.length > 0) {
        // Post-Combat Loot Fetching: pet trots joyfully to retrieve dropped stones/herbs/pills!
        let bestDrop = null, bestD = 420;
        for (const d of arena.drops) {
          if (!d) continue;
          const dist = Math.hypot(d.x - pa.x, d.y - pa.y);
          if (dist < bestD) { bestD = dist; bestDrop = d; }
        }
        if (bestDrop) {
          goalX = bestDrop.x;
          goalY = bestDrop.y;
          if (bestD < 30) {
            const dIdx = arena.drops.indexOf(bestDrop);
            if (dIdx >= 0) {
              arena.drops.splice(dIdx, 1);
              if (bestDrop.kind === "stone") {
                const gain = Math.max(1, Math.floor(num(bestDrop.val, 8)));
                if (!isPracticeModeActive()) game.stones = (game.stones || 0) + gain;
                addFloat(`灵宠衔回 +${gain}石`, pa.x, pa.y - 34, "#ffe28a", 13);
              } else if (bestDrop.kind === "herb") {
                if (!isPracticeModeActive()) game.inventory.herb = (game.inventory.herb || 0) + 1;
                addFloat("灵宠衔回 凝气草", pa.x, pa.y - 34, "#70ffe6", 13);
              } else if (bestDrop.kind === "pill") {
                if (!isPracticeModeActive()) game.inventory.healing_pill = (game.inventory.healing_pill || 0) + 1;
                addFloat("灵宠衔回 回春丹", pa.x, pa.y - 34, "#9effec", 13);
              } else if (bestDrop.kind === "gear" && bestDrop.gear && typeof collectGearDrop === "function") {
                collectGearDrop(bestDrop.gear);
              }
              Sound.qiOrb(2);
              pa.animState = "joy";
              pa.actionTimer = 0.45;
              updateHud();
            }
          }
        }
      } else if (!dojoIdle && liveFoes.length > 0) {
        // Active Combat Positioning & Opportunistic Pet Synergy (Roc dives windup/shielded foes, Turtle intercepts threats)
        const nearestFoe = liveFoes.reduce((a, b) => Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a, liveFoes[0]);
        if (sp.id === "roc") {
          goalX = nearestFoe.x - (p.facing || 1) * 78;
          goalY = nearestFoe.y - 46;
          if (pa.reactCd <= 0 && (nearestFoe.state === "windup" || (nearestFoe.frontShieldHp || 0) > 0 || (nearestFoe.wardHp || 0) > 0)) {
            performPetReactiveStrike(sp, pa, nearestFoe, "opportunistic");
          }
        } else if (sp.id === "turtle") {
          goalX = p.x + Math.sign(nearestFoe.x - p.x || 1) * 46;
          goalY = p.y + 18;
          if (pa.reactCd <= 0 && nearestFoe.state === "windup" && Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) < 210) {
            performPetReactiveStrike(sp, pa, nearestFoe, "intercept");
          }
        } else if (pa.reactCd <= 0 && Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) < 300) {
          // Gentle fallback cadence if player hasn't triggered heavy finisher recently (4.2s max wait)
          pa._idleCombatAcc = (pa._idleCombatAcc || 0) + dt;
          if (pa._idleCombatAcc >= 3.6) {
            pa._idleCombatAcc = 0;
            performPetReactiveStrike(sp, pa, nearestFoe, "assist");
          }
        }
      }

      const dx = goalX - pa.x, dy = goalY - pa.y;
      const dist = Math.hypot(dx, dy);
      const isFetching = !inSanctumRest && liveFoes.length === 0 && (arena.drops || []).length > 0;
      const maxSpd = isFetching ? 6.8 : (sp.id === "roc" || sp.id === "sword_spirit") ? 5.6 : 4.8;
      if (dist > 14) {
        const pull = Math.min(maxSpd, dist * 0.14);
        pa.vx += ((dx / dist) * pull - pa.vx) * Math.min(1, dt * 10);
        pa.vy += ((dy / dist) * pull - pa.vy) * Math.min(1, dt * 10);
      } else {
        pa.vx *= Math.pow(0.08, dt);
        pa.vy *= Math.pow(0.08, dt);
      }
      pa.x += pa.vx * (dt * 60);
      pa.y += pa.vy * (dt * 60);
      const cl = clampToPlaza(pa.x, pa.y, w, h);
      pa.x = cl.x; pa.y = cl.y;

      // 14px facing hysteresis — NEVER teleports or flickers when Gu Changqing turns around!
      if (Math.abs(pa.vx) > 0.35 && Math.abs(dx) > 14) {
        pa.facing = pa.vx >= 0 ? 1 : -1;
      } else if (liveFoes.length > 0 && Math.abs(liveFoes[0].x - pa.x) > 22) {
        pa.facing = liveFoes[0].x >= pa.x ? 1 : -1;
      }

      if (pa.actionTimer <= 0) {
        const spdNow = Math.hypot(pa.vx, pa.vy);
        pa.animState = wantJoy ? "joy" : (spdNow > 0.55 ? "move" : "idle");
      }
    }

    // ==================== PILLAR 3: 2-SLOT ARCANA DECK (`Z / X`) & LIFESPAN BURN ====================
    function isArcanaUnlocked(g, arcId) {
      if (!g) return false;
      if (sandboxMode || g.unlockAllArcana) return true;
      const spec = V9_ARCANA_DECK.find(a => a.id === arcId);
      if (!spec) return false;
      return rankOf(g.realm) >= rankOf(spec.min);
    }

    function ensureEquippedArcana(g) {
      if (!g) return ["soul", "finisher"];
      const validIds = new Set(V9_ARCANA_DECK.map(a => a.id));
      if (!Array.isArray(g.equippedArcana) || g.equippedArcana.length < 2) {
        g.equippedArcana = ["soul", "finisher"];
      }
      g.equippedArcana = [
        validIds.has(g.equippedArcana[0]) ? g.equippedArcana[0] : "soul",
        validIds.has(g.equippedArcana[1]) ? g.equippedArcana[1] : "finisher"
      ];
      if (g.equippedArcana[0] === g.equippedArcana[1]) {
        g.equippedArcana[1] = g.equippedArcana[0] === "soul" ? "finisher" : "soul";
      }
      return g.equippedArcana;
    }

    function equipArcanaToSlot(slotIdx, arcId) {
      if (!game) return false;
      if (!isArcanaUnlocked(game, arcId)) {
        const spec = V9_ARCANA_DECK.find(a => a.id === arcId);
        showToast(`【${spec ? spec.name : arcId}】将于【${spec && REALMS[spec.min] ? REALMS[spec.min].name : "更高"}期】解封`);
        return false;
      }
      const slots = ensureEquippedArcana(game);
      const other = slotIdx === 0 ? 1 : 0;
      if (slots[other] === arcId) slots[other] = slots[slotIdx];
      slots[slotIdx] = arcId;
      Sound.qiOrb(3);
      saveGame();
      syncV9HudOrbs();
      return true;
    }

    function getArcanaCooldownRatio(arcId) {
      if (!arena) return 0;
      if (arcId === "soul") return Math.min(1, (arena.soulCd || 0) / 9.0);
      if (arcId === "finisher") return (arena.swordIntent || 0) >= 100 ? 0 : Math.max(0.05, 1 - (arena.swordIntent || 0) / 100);
      if (arcId === "mount") return Math.min(1, (arena.mountCd || 0) / 16.0);
      if (arcId === "qimen") return Math.min(1, (arena.qimenCd || 0) / 14.0);
      if (arcId === "astral") return ((arena.astralEnergy || 0) >= 100 || getStyleRankSpec(arena.styleScore || 0).rank === "S") ? 0 : Math.max(0.05, 1 - (arena.astralEnergy || 0) / 100);
      if (arcId === "sanqing") return Math.min(1, (arena.sanqingCd || 0) / 18.0);
      if (arcId === "shanhe") return Math.min(1, (arena.shanheCd || 0) / 22.0);
      if (arcId === "warship") return Math.min(1, (arena.warshipCd || 0) / 26.0);
      return 0;
    }

    function castEquippedArcana(slotIdx) {
      if (!game) return false;
      const slots = ensureEquippedArcana(game);
      const arcId = slots[slotIdx === 1 ? 1 : 0];
      if (!isArcanaUnlocked(game, arcId)) {
        const spec = V9_ARCANA_DECK.find(a => a.id === arcId);
        showToast(`【${spec ? spec.name : "神通"}】需晋升至【${spec && REALMS[spec.min] ? REALMS[spec.min].name : "筑基"}期】解封`);
        return false;
      }
      if (arcId === "soul") { if (typeof castSoulSpiritSkill === "function") castSoulSpiritSkill(); }
      else if (arcId === "finisher") { if (typeof castStyleUltimateCinematic === "function") castStyleUltimateCinematic(); }
      else if (arcId === "mount") { if (typeof triggerMythicMountAction === "function") triggerMythicMountAction(); }
      else if (arcId === "qimen") { if (typeof deployOrCycleQimenArray === "function") deployOrCycleQimenArray(); }
      else if (arcId === "astral") { if (typeof triggerAstralGiantForm === "function") triggerAstralGiantForm(); }
      else if (arcId === "sanqing") { if (typeof triggerSanqingTriClones === "function") triggerSanqingTriClones(); }
      else if (arcId === "shanhe") { if (typeof castShanheShejiDomain === "function") castShanheShejiDomain(); }
      else if (arcId === "warship") { if (typeof triggerWarshipOrbitalStrike === "function") triggerWarshipOrbitalStrike(); }
      syncV9HudOrbs();
      return true;
    }

    function triggerLifespanBurn(mode = "auto") {
      if (!game) return false;
      if (!guardNotInTribulation("燃寿逆命")) return false;
      if (!guardNotPracticeMode("燃寿逆命")) return false;
      const lf = getLifespanInfo(game);
      const st = getCombatStats(game);
      const inCombat = Boolean(arena && !arena.sanctumMode && (arena.enemies || []).some(e => e && e.hp > 0 && !e.isTreasure));
      const useCombat = mode === "combat" || (mode === "auto" && inCombat);

      if (useCombat) {
        if (arena.burnedLifespanThisRun) {
          showToast("本趟历练已燃过一次心血，待休整后再图逆命");
          return false;
        }
        if (lf.remainYears < 5) {
          showToast("余寿不足五载，强行燃寿恐致道基尽碎！");
          return false;
        }
        arena.burnedLifespanThisRun = true;
        advanceLifespanMonths(36, "绝境燃寿逆命剑");
        game.hp = Math.min(st.maxHp, Math.max(game.hp, Math.round(st.maxHp * 0.68)));
        game.mp = st.maxMp;
        arena.swordIntent = 100;
        arena.player.invuln = Math.max(arena.player.invuln || 0, 1.9);
        Sound.fanfare();
        Sound.drum(0.28);
        arena.shake = 14;
        spawnDistortionRing(arena.player.x, arena.player.y, 240, "#ff9e78");
        for (const e of (arena.enemies || []).slice()) {
          if (e && e.hp > 0 && Math.hypot(e.x - arena.player.x, e.y - arena.player.y) < 320) {
            damageEnemy(e, Math.round(st.atk * 2.1), true, 65, Math.atan2(e.y - arena.player.y, e.x - arena.player.x), 14, true);
          }
        }
        addFloat("燃寿三载 · 逆命一剑", arena.player.x, arena.player.y - 68, "#ffd278", 22, true);
        recordChronicle(`burn_combat_${arena.stageIdx}_${lf.curYears}`, "绝境燃寿拔剑逆命", `于${getCurrentLocationName(game)}死境燃去三载寿元，强提无上剑意逆转战局。`, { kind: "lifespan" });
        saveGame();
        updateHud();
        return true;
      }

      // Calm Cultivation Burn (`燃寿顿悟`, once per realm!)
      if (!game.burnedLifespanRealms || typeof game.burnedLifespanRealms !== "object") game.burnedLifespanRealms = {};
      if (game.burnedLifespanRealms[game.realm]) {
        showToast(`本境（${REALMS[game.realm].name}期）已施展过【燃寿顿悟】，破境后方可再悟`);
        return false;
      }
      const rSpec = REALMS[game.realm];
      if (!rSpec || rSpec.xpCap <= 0 || game.xp >= rSpec.xpCap) {
        showToast("当前修为已圆满，可直接引动天劫破境，无需燃寿");
        return false;
      }
      if (lf.remainYears < 8) {
        showToast("余寿不足八载，宜先服【延寿青莲丹】再行燃寿顿悟");
        return false;
      }
      game.burnedLifespanRealms[game.realm] = true;
      advanceLifespanMonths(60, "燃寿顿悟破关");
      const xpSurge = Math.max(25, Math.round(rSpec.xpCap * 0.35));
      game.xp = Math.min(rSpec.xpCap, (game.xp || 0) + xpSurge);
      const atkGrant = typeof grantPermanentStatBonus === "function" ? grantPermanentStatBonus(game, { atk: 6, source: "general" }) : { grantedAtk: 0 };
      Sound.fanfare();
      recordChronicle(`burn_cult_${game.realm}`, `燃五载寿元 · 顿悟${rSpec.name}大道`, `枯坐听雨庭燃去五载阳寿，修为暴涨 +${xpSurge}${atkGrant.grantedAtk > 0 ? `，剑道永久精进 +${atkGrant.grantedAtk}` : ""}。`, { kind: "lifespan" });
      showToast(`燃寿五载顿悟成功！修为 +${xpSurge}${atkGrant.grantedAtk > 0 ? ` · 永久剑攻 +${atkGrant.grantedAtk}` : ""}`);
      saveGame();
      updateHud();
      if (isDestinyOpen()) renderDestinyScroll();
      return true;
    }

    // ==================== PILLAR 4: LIVE CHRONICLE, COMPANION LETTERS & PAST-LIFE STELE ====================
    function recordChronicle(id, title, detail, opts = {}) {
      if (!game || sandboxMode || isPracticeModeActive()) return false;
      if (!Array.isArray(game.lifeChronicle)) game.lifeChronicle = [];
      if (id && game.lifeChronicle.some(e => e && e.id === id)) return false;
      const meta = getCurrentAgeAndTerm(game);
      const ks = typeof getKarmaState === "function" ? getKarmaState(game) : { mode: "neutral" };
      game.lifeChronicle.push({
        id: id || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ageYears: opts.ageYears || meta.ageYears,
        solarTerm: opts.solarTerm || meta.solarTerm,
        realmName: opts.realmName || meta.realmName,
        location: opts.location || getCurrentLocationName(game),
        kind: opts.kind || "journey",
        title: String(title || "问道纪事").slice(0, 40),
        detail: String(detail || "").slice(0, 140),
        karmaMode: opts.karmaMode || ks.mode
      });
      if (game.lifeChronicle.length > 64) game.lifeChronicle = game.lifeChronicle.slice(-64);
      refreshCompanionLetters(game);
      return true;
    }

    function refreshCompanionLetters(g) {
      if (!g) return;
      if (!Array.isArray(g.companionLetters)) g.companionLetters = [];
      const hasLetter = (lid) => g.companionLetters.some(x => x && x.id === lid);
      const pushLetter = (lid, npcId, title, body, gift = null) => {
        if (hasLetter(lid)) return;
        const meta = getCurrentAgeAndTerm(g);
        g.companionLetters.unshift({
          id: lid, npcId, title, body,
          ageStamp: `${meta.ageYears}岁 · ${meta.solarTerm}`,
          gift: gift || null,
          read: false,
          claimed: !gift
        });
        if (g.companionLetters.length > 24) g.companionLetters.length = 24;
      };

      const ks = typeof getKarmaState === "function" ? getKarmaState(g) : { mode: "neutral", score: 0 };
      const lf = typeof getLifespanInfo === "function" ? getLifespanInfo(g) : { rawRatio: 0.3, curYears: 18 };
      const rIdx = rankOf(g.realm);

      // 1. Shen Qinghe rescue bond letter
      if (g.openingChoice || rIdx >= 1) {
        pushLetter("let_shen_rain", "shen", "青岚雨歇 · 平安书",
          "长青道友启：破庙雨夜承蒙拔剑相护，清禾已将青岚草药分拣妥当。听雨庭灵池静谧，切莫只顾斩妖而疏于调息。附凝气草两株，望珍重。",
          { itemId: "herb", qty: 2, label: "凝气草 ×2" });
      }
      // 2. Realm breakthrough letter
      if (rIdx >= 2) {
        pushLetter("let_pei_found", "pei", "闻君筑基 · 约剑东坪",
          "好小子，这么快便踏入筑基！青云山门外那群妖卫近日蠢蠢欲动，我已将两枚上好妖核托山风捎去，得空来听雨东坪与我拆上三合！",
          { itemId: "core", qty: 2, label: "妖核 ×2" });
      }
      if (rIdx >= 3) {
        pushLetter("let_lu_gold", "lu", "金丹初成 · 九州星象",
          "道友金丹已成，天枢星象亦为之动摇。老夫观星见九州灵脉将生异变，特赠地脉灵玉两枚，切记以沙盘分遣故人守望相助。",
          { itemId: "jade", qty: 2, label: "地脉灵玉 ×2" });
      }
      // 3. Karma reaction letters
      if (ks.mode === "demonic") {
        pushLetter("let_shen_demon", "shen", "忧君入魔 · 清心一笺",
          "长青，近闻你在秘境中杀伐渐重、剑气染煞。清禾不劝你弃剑，只盼你留一分清明在胸中——这枚回春仙丹请务必贴身收好。",
          { itemId: "healing_pill", qty: 1, label: "回春仙丹 ×1" });
      } else if (ks.mode === "righteous") {
        pushLetter("let_yan_right", "yan", "清虚剑意 · 镜中评",
          "顾道友剑光澄澈，竟能于红尘乱世守住本真清虚。砚尘虽惯于冷眼观世，亦不得不赞一声佩服。赠月华莲一朵，聊表敬意。",
          { itemId: "lotus", qty: 1, label: "月华莲 ×1" });
      }
      // 4. Twilight Dao-Age letter
      if (lf.rawRatio >= 0.75) {
        pushLetter("let_shen_twilight", "shen", "岁晚松寒 · 延寿嘱托",
          "转眼数十年春秋已逝，道友鬓角渐霜，剑意却愈发深不可测。切记紫微丹鼎可炼延寿青莲丹，莫教红尘故人空对残月。",
          { itemId: "longevity_pill", qty: 1, label: "延寿青莲丹 ×1" });
      }
    }

    function ensureChronicleAndLetters(g) {
      if (!g) return;
      if (!Array.isArray(g.lifeChronicle)) g.lifeChronicle = [];
      if (g.lifeChronicle.length === 0) {
        const perkSpec = (typeof PERKS !== "undefined" && PERKS.find(x => x.id === g.perk)) || { name: "问道初衷" };
        g.lifeChronicle.push({
          id: "origin_start", ageYears: 18, solarTerm: "雨水", realmName: "凡人", location: "青岚破庙",
          kind: "origin", title: `携【${perkSpec.name}】踏入尘缘`,
          detail: "十八岁雨夜携青霜古剑入山，问剑江湖之始。", karmaMode: "neutral"
        });
        if (g.openingChoice) {
          g.lifeChronicle.push({
            id: "prologue_rescue", ageYears: 18, solarTerm: "惊蛰", realmName: "凡人", location: "青岚破庙",
            kind: "bond", title: "破庙雨夜 · 拔剑护沈清禾",
            detail: g.openingChoice === "help" ? "义不受报，以清霜剑荡平雾隐妖狼，与沈清禾初结尘缘。" : "雨夜定约，斩狼取酬，踏上冷峻修仙路。",
            karmaMode: g.openingChoice === "help" ? "righteous" : "neutral"
          });
        }
        const bossNames = ["青岚妖狼王", "青云守山石卫", "照影寒潭玄蛇", "锁妖古境剑傀", "九霄扶摇雷鹏"];
        bossNames.forEach((bName, idx) => {
          if (g.defeatedStageBosses && g.defeatedStageBosses[idx]) {
            g.lifeChronicle.push({
              id: `boss_clear_${idx}`, ageYears: 18 + idx * 4, solarTerm: SOLAR_TERMS[(idx * 2 + 3) % 12],
              realmName: REALMS[REALM_ORDER[Math.min(idx + 1, REALM_ORDER.length - 1)]]?.name || "炼气",
              location: (STAGES[idx] && STAGES[idx].name) || `第${idx + 1}卷`,
              kind: "boss", title: `剑斩【${bName}】`,
              detail: `于${(STAGES[idx] && STAGES[idx].name) || "秘境"}破除强敌威压，名动一方。`, karmaMode: "neutral"
            });
          }
        });
        if (rankOf(g.realm) >= 1) {
          g.lifeChronicle.push({
            id: `realm_${g.realm}`, ageYears: getCurrentAgeAndTerm(g).ageYears, solarTerm: getCurrentAgeAndTerm(g).solarTerm,
            realmName: REALMS[g.realm]?.name || "炼气", location: "听雨洞府",
            kind: "realm", title: `渡劫破境 · 证道【${REALMS[g.realm]?.name || "炼气"}期】`,
            detail: "引紫霄雷劫淬炼道躯，寿元与神通齐跃新境。", karmaMode: getKarmaState(g).mode
          });
        }
      }
      refreshCompanionLetters(g);
    }

    function buildLiveDaoCouplet(g) {
      const ks = getKarmaState(g);
      const daoB = getDaoBonuses(g);
      const daoAge = getDaoAgeWisdom(g);
      const bonds = countBondedAllies(g);
      const line1 = ks.mode === "righteous"
        ? "青莲澄心守清虚，半生正气照山河"
        : ks.mode === "demonic"
          ? "燃血孤锋踏魔渊，宁教天下负吾剑"
          : daoB.dominant === "edge"
            ? "剑骨锋芒破云雾，一念凌霄问九天"
            : "听雨烹茶养本真，红尘百劫自逍遥";
      const line2 = daoAge.id === "twilight"
        ? `霜鬓犹存凌云志，暮年一剑震九州（结缘 ${bonds} 人）`
        : bonds >= 3
          ? `红尘挚友共风雨，三才剑阵定乾坤（结缘 ${bonds} 人）`
          : `独行万里试霜刃，且看明朝开天门（${REALMS[g.realm]?.name || "凡人"}境）`;
      const epithet = ks.mode === "righteous" ? "太清护道剑尊"
        : ks.mode === "demonic" ? "赤渊孤煞剑魔"
        : daoAge.id === "twilight" ? "听雨暮年剑仙"
        : daoB.dominant === "benevolence" ? "青岚仁心剑客"
        : daoB.dominant === "serenity" ? "太虚明心散仙" : "青霜凌霄剑修";
      return { epithet, poem: `${line1}，\n${line2}。` };
    }

    function openPastLifeSteleModal(pr) {
      if (!game || !pr) return false;
      ensureMetaState();
      const relic = (metaState && metaState.pastLifeRelic) || (metaState?.hallOfLives && metaState.hallOfLives[0] ? {
        lifeNum: metaState.hallOfLives[0].lifeNum || 1,
        daoName: metaState.hallOfLives[0].name || "前世顾长青",
        epithet: metaState.hallOfLives[0].epithet || "太虚孤剑",
        swordName: metaState.hallOfLives[0].pastSwordName || "太虚青霜遗剑",
        swordAffix: metaState.hallOfLives[0].pastSwordAffix || "blade_echo",
        quote: metaState.hallOfLives[0].poem || "前世剑意未绝，今朝再启尘缘。"
      } : {
        lifeNum: 1, daoName: "前世剑主", epithet: "兵解孤锋",
        swordName: "宿世青霜剑", swordAffix: "blade_echo",
        quote: "虽兵解转世，此剑犹存一丝不灭剑魄。"
      });

      openModal(`
        <div class="drawer-mural-banner" style="height:98px;">
          <img src="${ART.heaven_gate}" alt="前世遗剑碑" />
          <div class="drawer-mural-overlay">
            <div>
              <span class="cinnabar-seal">宿世轮回奇遇 · 第 ${escapeHtml(relic.lifeNum)} 世遗迹</span>
              <h2 style="font-family:var(--font-serif);font-size:21px;color:var(--gold-bright);margin-top:3px;">前世遗剑碑 · 【${escapeHtml(relic.daoName)} · ${escapeHtml(relic.epithet)}】</h2>
            </div>
            <button type="button" class="btn-ghost" data-modal-close="1">暂离 ✕</button>
          </div>
        </div>
        <div class="jade-card" style="gap:7px;">
          <div class="v9-verdict-poem">『${escapeHtml(relic.quote)}』</div>
          <div style="font-size:12px;color:#cfe4df;line-height:1.6;">
            青苔斑驳的古碑旁，斜插着你上一世留下的本命佩剑【<b style="color:#ffe28a;">${escapeHtml(relic.swordName)}</b>】。剑身微鸣，似乎认出了今世归来的神魂。
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <button type="button" class="encounter-opt-btn" style="flex-direction:column;align-items:flex-start;gap:5px;border-color:rgba(112,255,230,0.62);" data-v9-stele-choice="reclaim">
            <span class="tag-chip done">⚔ 拔剑继志 · 承前世锋芒</span>
            <strong style="font-family:var(--font-serif);font-size:15px;color:#fff6dc;">重铸【宿世 · ${escapeHtml(relic.swordName)}】</strong>
            <span style="font-size:11.5px;color:#9effec;">获仙品佩剑 (+3 淬炼 · 携前世词条)，铭刻今世生平长卷</span>
          </button>
          <button type="button" class="encounter-opt-btn" style="flex-direction:column;align-items:flex-start;gap:5px;border-color:rgba(255,214,120,0.62);" data-v9-stele-choice="shatter">
            <span class="tag-chip mythic">✦ 碎剑证今我 · 不拘前尘</span>
            <strong style="font-family:var(--font-serif);font-size:15px;color:#fff6dc;">化前世剑意为今世道基</strong>
            <span style="font-size:11.5px;color:#ffe28a;">修为 +40% · 永久剑道攻击 +12 · 本真/锋芒道果各 +12</span>
          </button>
        </div>
      `, true, { kind: "past_life_stele" });

      const modal = document.getElementById("modal-content");
      if (modal) {
        modal.querySelectorAll("[data-v9-stele-choice]").forEach(btn => {
          btn.addEventListener("click", () => {
            const choice = btn.getAttribute("data-v9-stele-choice");
            pr.used = true;
            pr.badge = "宿世因果已了";
            game.pastLifeSteleResolved = true;
            if (choice === "reclaim") {
              const rRank = Math.max(1, rankOf(game.realm));
              const inheritedBlade = {
                uid: `past_blade_${Date.now()}`,
                slot: "weapon",
                name: `宿世·${relic.swordName}`.slice(0, 18),
                rarity: 4,
                art: "icon_blade",
                atk: Math.round(18 + rRank * 14),
                hp: Math.round(24 + rRank * 16),
                dr: 4 + rRank * 2,
                crit: 0.08,
                spd: 0.06,
                bonusSword: 1,
                lvl: 3,
                affix: relic.swordAffix || "blade_echo",
                sell: 120,
                locked: true
              };
              if (!Array.isArray(game.gearBag)) game.gearBag = [];
              game.gearBag.unshift(inheritedBlade);
              recordChronicle("past_life_stele", `拔前世遗剑【${relic.swordName}】`, `于${getCurrentLocationName(game)}重逢第${relic.lifeNum}世遗剑碑，亲手拔剑继志，承接宿世剑魂。`, { kind: "reincarnation" });
              showToast(`已重获仙品佩剑【${inheritedBlade.name} +3】（已加锁存入行囊）！`);
            } else {
              const rSpec = REALMS[game.realm];
              if (rSpec && rSpec.xpCap > 0) game.xp = Math.min(rSpec.xpCap, (game.xp || 0) + Math.round(rSpec.xpCap * 0.40));
              if (typeof grantPermanentStatBonus === "function") grantPermanentStatBonus(game, { atk: 12, source: "general" });
              if (!game.dao) game.dao = { benevolence: 6, edge: 10, serenity: 6 };
              game.dao.edge += 12;
              game.dao.serenity += 12;
              recordChronicle("past_life_stele", "碎前世遗剑 · 证今世吾道", `于${getCurrentLocationName(game)}亲手震碎前世遗剑，化宿世执念为今朝无上剑基。`, { kind: "reincarnation" });
              showToast("碎剑证今我！修为大涨 +40% · 永久剑攻 +12 · 锋芒/本真大增！");
            }
            Sound.fanfare();
            saveGame();
            updateHud();
            closeModal();
          });
        });
      }
      return true;
    }

    // ==================== UNIFIED FULL-SCROLL UI:《内视道躯命盘》&《尘缘生平长卷》 ====================
    function ensureOverlay() {
      if (overlayEl && overlayEl.isConnected) return overlayEl;
      overlayEl = document.createElement("section");
      overlayEl.id = "v9-destiny-overlay";
      overlayEl.setAttribute("role", "dialog");
      overlayEl.setAttribute("aria-modal", "true");
      overlayEl.setAttribute("aria-label", "内视命盘与尘缘生平长卷");
      document.body.appendChild(overlayEl);
      if (!escBound) {
        escBound = true;
        window.addEventListener("keydown", (ev) => {
          if (ev.code === "Escape" && isDestinyOpen()) {
            ev.preventDefault();
            ev.stopPropagation();
            closeDestinyScroll();
          }
        }, true);
      }
      return overlayEl;
    }

    function isDestinyOpen() {
      return Boolean(overlayEl && overlayEl.classList.contains("open"));
    }

    function closeDestinyScroll() {
      if (overlayEl) overlayEl.classList.remove("open");
      if (scrollPauseToken) {
        releasePauseToken(scrollPauseToken);
        scrollPauseToken = null;
      }
      syncV9HudOrbs();
    }

    function openDestinyScroll(tab = "destiny") {
      if (!game || isWelcomeScreenVisible()) return false;
      if (typeof V8SanctumTables !== "undefined") { V8SanctumTables.close(); V8SanctumTables.closeCompanionStrip(); }
      closeModal();
      ensureChronicleAndLetters(game);
      activeTab = tab === "chronicle" ? "chronicle" : "destiny";
      const el = ensureOverlay();
      if (!scrollPauseToken) scrollPauseToken = acquirePauseToken("v9_destiny", activeTab);
      el.classList.add("open");
      renderDestinyScroll();
      return true;
    }

    function renderDestinyScroll() {
      if (!game || !overlayEl) return;
      ensureChronicleAndLetters(game);
      const st = getCombatStats(game);
      const lf = getLifespanInfo(game);
      const daoAge = st.daoAge || getDaoAgeWisdom(game);
      const ks = getKarmaState(game);
      const escortId = getEscortCompanionId(game);
      const escortSpec = ESCORT_SPECS[escortId] || ESCORT_SPECS.shen;
      const unlockedEscorts = getUnlockedEscortIds(game);
      const slots = ensureEquippedArcana(game);
      const petSpec = (game.pet && game.pet.id && SPIRIT_PETS[game.pet.id]) ? SPIRIT_PETS[game.pet.id] : null;
      const petLv = Math.max(1, Math.min(5, Math.floor(num(game.pet && game.pet.level, 1))));
      const unreadCnt = (game.companionLetters || []).filter(l => l && !l.read).length;
      const curRank = rankOf(game.realm);
      const schoolSkills = Object.values(SKILLS).filter(s => s.school === game.school && (sandboxMode || game.learned.includes(s.id) || rankOf(s.min) <= curRank + 1));

      let contentHtml = "";
      if (activeTab === "destiny") {
        const ledger = computeCombatStatLedger(game);
        const sb = ledger.totals.statBreakdown;
        const relicSpec = (game.loadout.relic && RELICS[game.loadout.relic]) ? RELICS[game.loadout.relic] : null;
        const canBurnCult = !game.burnedLifespanRealms?.[game.realm] && (REALMS[game.realm]?.xpCap > 0) && game.xp < REALMS[game.realm].xpCap && lf.remainYears >= 8;

        contentHtml = `
          <div class="v9-destiny-grid">
            <div class="v9-meridian-stage">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-family:var(--font-serif);font-size:15px;color:#ffe9b0;">内视道躯 · 五方本命剑心命盘</strong>
                <span style="font-size:11px;color:#93d6cb;">洞府炼丹锻剑归属院落实景台 · 此处专司神通、护道与流派构筑</span>
              </div>

              <div class="v9-dao-body-map">
                <!-- Top-Left: School & Sword Stance -->
                <div class="v9-socket-card active-slot" style="grid-column:1;grid-row:1;">
                  <div class="v9-socket-title"><span>天灵 · 剑诀与三才阵</span><span class="tag-chip done">${escapeHtml(st.schoolSpec?.name || "青霜御剑")}</span></div>
                  <div class="v9-chip-row">
                    <button type="button" class="v9-mini-btn ${game.school === "sword" ? "selected" : ""}" data-v9-school="sword">青霜御剑</button>
                    <button type="button" class="v9-mini-btn ${game.school === "talisman" ? "selected" : ""}" data-v9-school="talisman">紫霄雷符</button>
                  </div>
                  <div class="v9-chip-row">
                    ${SWORD_STANCES.map((stItem, idx) => `<button type="button" class="v9-mini-btn ${arena.stanceIdx === idx ? "selected" : ""}" data-v9-stance="${idx}">${stItem.name}</button>`).join("")}
                  </div>
                </div>

                <!-- Center SVG Dao-Body Meridian Silhouette -->
                <div class="v9-body-core-figure">
                  <svg viewBox="0 0 180 280" width="166" height="258" aria-hidden="true">
                    <defs>
                      <radialGradient id="v9DantianGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="${ks.mode === "demonic" ? "#ff6b78" : "#70ffe6"}" stop-opacity="0.92"/>
                        <stop offset="100%" stop-color="#091621" stop-opacity="0"/>
                      </radialGradient>
                    </defs>
                    <circle cx="90" cy="142" r="76" fill="none" stroke="rgba(226,195,147,0.22)" stroke-dasharray="4 5"/>
                    <circle cx="90" cy="142" r="52" fill="none" stroke="rgba(112,255,230,0.24)"/>
                    <!-- Meditative Cultivator Ink Silhouette -->
                    <circle cx="90" cy="54" r="17" fill="rgba(18,46,56,0.9)" stroke="#e2c393" stroke-width="1.6"/>
                    <path d="M56 124 C56 84, 72 74, 90 74 C108 74, 124 84, 124 124 L144 210 C134 224, 46 224, 36 210 Z" fill="rgba(14,36,48,0.88)" stroke="#e2c393" stroke-width="1.5"/>
                    <!-- Ren-Du Central Meridian Line -->
                    <line x1="90" y1="54" x2="90" y2="196" stroke="#70ffe6" stroke-width="2" stroke-opacity="0.72"/>
                    <circle cx="90" cy="54" r="4" fill="#ffe28a"/>
                    <circle cx="90" cy="108" r="5" fill="#70ffe6"/>
                    <circle cx="90" cy="164" r="22" fill="url(#v9DantianGlow)"/>
                    <circle cx="90" cy="164" r="6" fill="#fff4cf" stroke="#70ffe6" stroke-width="1.5"/>
                  </svg>
                  <div style="text-align:center;margin-top:-12px;">
                    <div style="font-family:var(--font-serif);font-size:15px;color:#ffe89e;">${escapeHtml(game.name)} · ${escapeHtml(REALMS[game.realm]?.name || "凡人")}期</div>
                    <div style="font-size:11px;color:${ks.color};">${escapeHtml(ks.label)} · 【${escapeHtml(ks.artName)}】</div>
                  </div>
                </div>

                <!-- Top-Right: Blade & Relic Heart -->
                <div class="v9-socket-card" style="grid-column:3;grid-row:1;">
                  <div class="v9-socket-title"><span>剑心 · 神兵与本命法宝</span><button type="button" class="v9-mini-btn" data-v9-open-bag="1">整理行囊 ▸</button></div>
                  <div class="v9-socket-sub">
                    佩剑：<b style="color:#ffe89e;">${escapeHtml(game.equippedGear?.weapon?.name || "未佩剑")}</b><br/>
                    法宝：<b style="color:#80ffea;">${relicSpec ? `${escapeHtml(relicSpec.name)} ★${getEquippedRelicStars(game)}` : "待赴百工院铸造"}</b>
                  </div>
                  <div class="v9-chip-row">
                    ${rankOf(game.realm) >= 3 ? `<button type="button" class="v9-mini-btn" data-v9-open-stars="1">周天星图 (${(game.litStars || []).length}/28)</button>` : ""}
                    <button type="button" class="v9-mini-btn" data-v9-open-roadmap="1">问道阶梯</button>
                  </div>
                </div>

                <!-- Mid-Left: Designated Escort Companion (Pillar 1!) -->
                <div class="v9-socket-card active-slot" style="grid-column:1;grid-row:2;">
                  <div class="v9-socket-title"><span>左辅 · 随行护道挚友 (V键)</span><span class="tag-chip done">${escapeHtml(escortSpec.name)}</span></div>
                  <div class="v9-socket-sub">${escapeHtml(escortSpec.rescueDesc)}</div>
                  <div class="v9-chip-row">
                    ${["shen", "pei", "lu", "yan"].map(cid => {
                      const sp = ESCORT_SPECS[cid];
                      const ok = unlockedEscorts.includes(cid);
                      return `<button type="button" class="v9-mini-btn ${escortId === cid ? "selected" : ""}" data-v9-escort="${cid}" ${ok ? "" : "disabled"}>${ok ? sp.name : `${sp.name}(未结缘)`}</button>`;
                    }).join("")}
                  </div>
                </div>

                <!-- Mid-Right: Living Spirit Pet (Pillar 2!) -->
                <div class="v9-socket-card active-slot" style="grid-column:3;grid-row:2;">
                  <div class="v9-socket-title"><span>右弼 · 本命活体灵宠 (G键)</span><span class="tag-chip done">${petSpec ? `${petSpec.name} Lv.${petLv}` : "待契约"}</span></div>
                  <div class="v9-socket-sub">${petSpec ? `${escapeHtml(petSpec.desc)}（清场自动衔宝 · 洞府自在栖居）` : "炼气期或于洞府栖木契约本命灵宠"}</div>
                  <div class="v9-chip-row">
                    ${Object.values(SPIRIT_PETS).map(sp => `<button type="button" class="v9-mini-btn ${game.pet?.id === sp.id ? "selected" : ""}" data-v9-pet="${sp.id}" ${rankOf(game.realm) >= 1 || sandboxMode ? "" : "disabled"}>${sp.name.slice(-2)}</button>`).join("")}
                  </div>
                </div>

                <!-- Bottom-Left: Learned School Skills -->
                <div class="v9-socket-card" style="grid-column:1;grid-row:3;">
                  <div class="v9-socket-title"><span>心法槽 · 流派真传</span></div>
                  <div class="v9-chip-row">
                    ${schoolSkills.map(s => {
                      const eq = game.loadout[s.slot] === s.id;
                      const owned = game.learned.includes(s.id);
                      const ok = rankOf(game.realm) >= rankOf(s.min);
                      return `<button type="button" class="v9-mini-btn ${eq ? "selected" : ""}" data-v9-skill="${s.id}" ${(!owned && !ok) ? "disabled" : ""} title="${escapeHtml(s.desc)}">${s.name}${eq ? " ✓" : owned ? "" : ` (${s.price}石)`}</button>`;
                    }).join("")}
                  </div>
                </div>

                <!-- Bottom-Right: Dao Laws -->
                <div class="v9-socket-card" style="grid-column:3;grid-row:3;">
                  <div class="v9-socket-title"><span>周天法则印 (${(game.laws || []).length}/${Object.keys(DAO_LAWS).length})</span></div>
                  <div class="v9-chip-row">
                    ${(game.laws || []).length === 0 ? `<span class="v9-socket-sub">秘境切玉与道果奇遇领悟大道法则</span>` : (game.laws || []).slice(0, 6).map(lid => {
                      const lw = DAO_LAWS[lid];
                      return lw ? `<span class="tag-chip done" title="${escapeHtml(lw.desc)}">${escapeHtml(lw.name)}</span>` : "";
                    }).join("")}
                  </div>
                </div>
              </div>

              <!-- 2-Slot Arcana Deck Picker (Z and X) -->
              <div style="border-top:1px solid rgba(226,195,147,0.22);padding-top:10px;display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                  <strong style="font-family:var(--font-serif);font-size:13.5px;color:#ffe89e;">丹田 · 太虚大道神通双槽（任选 2 张玉牌装入 Z / X 战技槽）</strong>
                  <span style="font-size:11px;color:#80ffea;">当前装配：<b>Z 槽【${escapeHtml(V9_ARCANA_DECK.find(a => a.id === slots[0])?.name || "")}】</b> · <b>X 槽【${escapeHtml(V9_ARCANA_DECK.find(a => a.id === slots[1])?.name || "")}】</b></span>
                </div>
                <div class="v9-arcana-deck-grid">
                  ${V9_ARCANA_DECK.map(a => {
                    const unl = isArcanaUnlocked(game, a.id);
                    const inZ = slots[0] === a.id;
                    const inX = slots[1] === a.id;
                    return `
                      <div class="v9-arcana-card ${inZ ? "slot-z" : inX ? "slot-x" : ""} ${unl ? "" : "locked"}">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                          <strong style="font-size:12px;color:${inZ ? "#70ffe6" : inX ? "#ffe28a" : "#f2e5c6"};">${escapeHtml(a.name)}</strong>
                          <span class="tag-chip ${inZ || inX ? "done" : ""}" style="font-size:9.5px;">${inZ ? "Z槽" : inX ? "X槽" : unl ? "可用" : `${REALMS[a.min]?.name}启`}</span>
                        </div>
                        <div style="font-size:10px;color:#a4c8c1;line-height:1.35;">${escapeHtml(a.desc)}</div>
                        <div class="v9-chip-row" style="margin-top:2px;">
                          <button type="button" class="v9-mini-btn ${inZ ? "selected" : ""}" data-v9-arcana-slot="0" data-v9-arcana-id="${a.id}" ${unl ? "" : "disabled"}>装 Z 槽</button>
                          <button type="button" class="v9-mini-btn ${inX ? "selected" : ""}" data-v9-arcana-slot="1" data-v9-arcana-id="${a.id}" ${unl ? "" : "disabled"}>装 X 槽</button>
                        </div>
                      </div>`;
                  }).join("")}
                </div>
              </div>
            </div>

            <!-- Right Column: Core Stats + Dao-Age Wisdom + Lifespan Burn + Collapsed Ledger -->
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="jade-card" style="gap:8px;padding:12px;">
                <strong style="font-family:var(--font-serif);font-size:14px;color:#ffe89e;">本命六维战力</strong>
                <div class="stat-kv-grid">
                  <div class="stat-kv-row"><span>剑道攻击</span><b>${st.atk}</b></div>
                  <div class="stat-kv-row"><span>气血上限</span><b>${st.maxHp}</b></div>
                  <div class="stat-kv-row"><span>护体减伤</span><b>${st.dmgReduce}</b></div>
                  <div class="stat-kv-row"><span>暴击概率</span><b>${Math.round(st.crit * 100)}%</b></div>
                  <div class="stat-kv-row"><span>暴击倍率</span><b>${Math.round(st.critMult * 100)}%</b></div>
                  <div class="stat-kv-row"><span>环身飞剑</span><b>×${getSwordCount(game)} 柄</b></div>
                </div>
              </div>

              <div class="v9-dao-age-card stage-${daoAge.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="font-family:var(--font-serif);font-size:14.5px;color:#ffe89e;">岁时道韵 · 【${escapeHtml(daoAge.title)}】</strong>
                  <span class="tag-chip ${lf.status === "normal" ? "done" : "mythic"}">骨龄 ${lf.curYears} / ${lf.maxYears} 载</span>
                </div>
                <div style="font-size:11.5px;color:#d6e9e4;line-height:1.5;">${escapeHtml(daoAge.desc)}</div>
                <div style="font-size:10.5px;color:#a8cdc6;">吐纳效率 ${Math.round(lf.xpEfficiencyMult * 100)}% · 破境或服延寿青莲丹可延寿；亦可主动燃寿换取顿悟与绝境逆命！</div>
                <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:3px;">
                  <button type="button" class="btn-gold" style="padding:6px 12px;font-size:11.5px;" data-v9-burn-cult="1" ${canBurnCult ? "" : "disabled"}>燃寿五载 · 顿悟破关 (+35%修为/+6攻)</button>
                  ${(game.inventory.longevity_pill || 0) > 0 ? `<button type="button" class="btn-jade" style="padding:6px 11px;font-size:11.5px;" data-v9-use-longpill="1">服延寿青莲丹 (${game.inventory.longevity_pill})</button>` : ""}
                </div>
              </div>

              <details class="stat-breakdown-details" style="padding:8px 10px;">
                <summary style="cursor:pointer;"><span>灵枢详参 · 收益账本（基础 ${sb.baseAtk} · 常驻 ${Math.round(sb.cappedPassivePct * 100)}% · 主动 ${sb.activeMult}×）</span></summary>
                <div class="stat-ledger-list" style="margin-top:6px;max-height:170px;overflow-y:auto;">
                  ${ledger.entries.filter(e => e.active).map(e => `<div class="stat-ledger-row"><span>${escapeHtml(e.label)}</span><b style="color:#ffe28a;">${e.bucket === "flat_atk" || e.bucket === "dr" ? `+${Math.round(e.rawContribution)}` : e.bucket === "active_mult" ? `${Number(e.rawContribution).toFixed(2)}×` : `${Math.round(e.effectiveDelta * 100)}%`}</b></div>`).join("")}
                </div>
              </details>

              <details class="stat-breakdown-details" style="padding:8px 10px;">
                <summary style="cursor:pointer;"><span>万剑衣橱 · 飞剑剑意幻化</span></summary>
                <div class="v9-chip-row" style="margin-top:7px;">
                  ${WARDROBE_OPTIONS.swordAura.map(au => {
                    const ok = typeof isSwordAuraUnlocked === "function" ? isSwordAuraUnlocked(au) : true;
                    const eq = (game.cosmetics && game.cosmetics.swordAura) === au.id;
                    return `<button type="button" class="v9-mini-btn ${eq ? "selected" : ""}" data-v9-aura="${au.id}" ${ok ? "" : "disabled"}>${ok ? au.name : `🔒 ${au.name}`}</button>`;
                  }).join("")}
                </div>
              </details>
            </div>
          </div>
        `;
      } else {
        // TAB 2: 《尘缘生平编年长卷》 + Live 5D Dao Verdict + Companion Letters!
        const couplet = buildLiveDaoCouplet(game);
        const entries = (game.lifeChronicle || []).slice().reverse();
        const letters = game.companionLetters || [];
        const pastRelic = (typeof metaState !== "undefined" && metaState && metaState.pastLifeRelic) || null;

        contentHtml = `
          <div class="v9-chronicle-grid">
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-family:var(--font-serif);font-size:15px;color:#ffe9b0;">今世尘缘编年长卷（共 ${entries.length} 记）</strong>
                <span style="font-size:11px;color:#93d6cb;">按骨龄与二十四节气实时篆刻本世道途</span>
              </div>
              <div class="v9-timeline-box">
                ${entries.map(ev => `
                  <div class="v9-chron-entry karma-${escapeHtml(ev.karmaMode || "neutral")}">
                    <div class="v9-chron-meta">
                      <span class="tag-chip done">${escapeHtml(ev.ageYears)}岁 · ${escapeHtml(ev.solarTerm)}</span>
                      <span>${escapeHtml(ev.realmName)}境</span>
                      <span>· ${escapeHtml(ev.location)}</span>
                    </div>
                    <div class="v9-chron-title">${escapeHtml(ev.title)}</div>
                    <div class="v9-chron-detail">${escapeHtml(ev.detail)}</div>
                  </div>
                `).join("")}
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:12px;">
              <!-- Anytime Live 5D Dao Verdict & Dynamic Couplet (NEVER mis-triggers ending modal!) -->
              <div class="jade-card" style="gap:8px;padding:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div>
                    <span class="tag-chip mythic">今世道号 · ${escapeHtml(couplet.epithet)}</span>
                    <div style="font-size:11px;color:${ks.color};margin-top:3px;">道心谱系：${escapeHtml(ks.label)} · 【${escapeHtml(ks.artName)}】</div>
                  </div>
                  <button type="button" class="v9-mini-btn" data-v9-open-hall="1">九世轮回殿 ▸</button>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                  ${typeof buildDaoRadarSvg === "function" ? buildDaoRadarSvg(game) : ""}
                  <div class="v9-verdict-poem" style="flex:1;">${escapeHtml(couplet.poem)}</div>
                </div>
                ${pastRelic ? `
                  <div style="font-size:11px;color:#9effec;padding:6px 8px;border-radius:6px;background:rgba(8,26,34,0.75);border:1px solid rgba(112,255,230,0.28);">
                    宿世残响：第 ${escapeHtml(pastRelic.lifeNum)} 世【${escapeHtml(pastRelic.daoName)}】遗剑【${escapeHtml(pastRelic.swordName)}】${game.pastLifeSteleResolved ? "（今世已了结宿缘）" : "正静候于秘境【前世遗剑碑】"}
                  </div>
                ` : ""}
              </div>

              <!-- Companion Letters (故人尺素) -->
              <div class="jade-card" style="gap:8px;padding:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-family:var(--font-serif);font-size:14px;color:#ffe89e;">故人尺素 · 红尘书信匣 (${letters.length})</strong>
                  <span style="font-size:10.5px;color:#9ec8c0;">随破境、因果与岁时自发寄至</span>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;max-height:285px;overflow-y:auto;">
                  ${letters.length === 0 ? `<div style="font-size:11.5px;color:#95bab3;padding:10px 0;">尚无来信。随着斩妖破境与红尘结缘，故人将寄来亲笔短笺。</div>` : letters.map(lt => {
                    const npc = NPC_META[lt.npcId] || NPC_META.shen;
                    return `
                      <div class="v9-letter-card ${lt.read ? "" : "unread"}">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                          <div style="display:flex;align-items:center;gap:7px;">
                            <img src="${ART[npc.art]}" alt="${escapeHtml(npc.name)}" style="width:28px;height:28px;border-radius:50%;" />
                            <div>
                              <strong style="font-size:12.5px;color:#ffe89e;">${escapeHtml(lt.title)}</strong>
                              <div style="font-size:10px;color:#9ec8c0;">${escapeHtml(npc.name)} 手书 · ${escapeHtml(lt.ageStamp)}</div>
                            </div>
                          </div>
                          ${lt.gift && !lt.claimed
                            ? `<button type="button" class="btn-gold" style="padding:3px 9px;font-size:10.5px;" data-v9-claim-letter="${escapeHtml(lt.id)}">收笺取礼 (${escapeHtml(lt.gift.label)})</button>`
                            : `<span class="tag-chip done">${lt.gift ? "已收礼" : "已阅"}</span>`}
                        </div>
                        <div style="font-size:11.5px;color:#dce9e5;line-height:1.55;">${escapeHtml(lt.body)}</div>
                      </div>`;
                  }).join("")}
                </div>
              </div>
            </div>
          </div>
        `;
      }

      overlayEl.innerHTML = `
        <div class="v9-scroll-frame">
          <div class="v9-scroll-topbar">
            <div class="v9-scroll-brand">
              <span class="v9-scroll-seal">尘缘问道</span>
              <div class="v9-scroll-tabs">
                <button type="button" class="v9-tab-pill ${activeTab === "destiny" ? "active" : ""}" data-v9-tab="destiny">内视道躯命盘</button>
                <button type="button" class="v9-tab-pill ${activeTab === "chronicle" ? "active" : ""}" data-v9-tab="chronicle">尘缘生平长卷${unreadCnt > 0 ? `<span class="v9-unread-dot">${unreadCnt}</span>` : ""}</button>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="v9-mini-btn" data-v9-open-bag="1">储物行囊</button>
              <button type="button" class="btn-ghost" data-v9-close="1" style="padding:5px 12px;font-size:12px;">收卷 ✕</button>
            </div>
          </div>
          <div class="v9-scroll-body">${contentHtml}</div>
        </div>
      `;

      // Bind Destiny Scroll interactions cleanly
      overlayEl.querySelector("[data-v9-close]").addEventListener("click", closeDestinyScroll);
      overlayEl.querySelectorAll("[data-v9-tab]").forEach(btn => {
        btn.addEventListener("click", () => {
          activeTab = btn.getAttribute("data-v9-tab");
          if (activeTab === "chronicle" && Array.isArray(game.companionLetters)) {
            game.companionLetters.forEach(lt => { if (lt && !lt.gift) lt.read = true; });
          }
          renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-open-bag]").forEach(btn => {
        btn.addEventListener("click", () => {
          closeDestinyScroll();
          if (typeof openUnifiedLootTriageModal === "function") openUnifiedLootTriageModal("bag");
        });
      });
      overlayEl.querySelectorAll("[data-v9-open-stars]").forEach(btn => {
        btn.addEventListener("click", () => { closeDestinyScroll(); if (typeof openStarChartModal === "function") openStarChartModal(); });
      });
      overlayEl.querySelectorAll("[data-v9-open-roadmap]").forEach(btn => {
        btn.addEventListener("click", () => { closeDestinyScroll(); if (typeof openAscensionRoadmapModal === "function") openAscensionRoadmapModal(); });
      });
      overlayEl.querySelectorAll("[data-v9-open-hall]").forEach(btn => {
        btn.addEventListener("click", () => { closeDestinyScroll(); if (typeof openHallOfLivesModal === "function") openHallOfLivesModal(); });
      });
      overlayEl.querySelectorAll("[data-v9-school]").forEach(btn => {
        btn.addEventListener("click", () => {
          const sch = btn.getAttribute("data-v9-school");
          game.school = sch;
          ["mind", "builder", "finisher"].forEach(slot => {
            const curSk = SKILLS[game.loadout[slot]];
            if (!curSk || curSk.school !== sch) {
              const fallback = Object.values(SKILLS).find(s => s.school === sch && s.slot === slot && game.learned.includes(s.id));
              if (fallback) game.loadout[slot] = fallback.id;
            }
          });
          Sound.qiOrb(3);
          saveGame(); updateHud(); renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-stance]").forEach(btn => {
        btn.addEventListener("click", () => {
          arena.stanceIdx = Number(btn.getAttribute("data-v9-stance")) || 0;
          Sound.switchStanceChime(true);
          updateHud(); renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-escort]").forEach(btn => {
        btn.addEventListener("click", () => {
          setEscortCompanion(btn.getAttribute("data-v9-escort"));
          renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-pet]").forEach(btn => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-v9-pet");
          if (!hasOwn(SPIRIT_PETS, pid)) return;
          if (!game.pet) game.pet = { id: pid, level: 1, skills: { tier3: null, tier5: null } };
          game.pet.id = pid;
          Sound.qiOrb(3);
          saveGame(); updateHud(); renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-skill]").forEach(btn => {
        btn.addEventListener("click", () => {
          const sid = btn.getAttribute("data-v9-skill");
          const s = SKILLS[sid];
          if (!s) return;
          if (!game.learned.includes(sid)) {
            if ((game.stones || 0) < s.price) { showToast(`灵石不足（研习【${s.name}】需 ${s.price} 石）`); return; }
            game.stones -= s.price;
            game.learned.push(sid);
          }
          game.loadout[s.slot] = sid;
          Sound.qiOrb(4);
          saveGame(); updateHud(); renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-arcana-slot]").forEach(btn => {
        btn.addEventListener("click", () => {
          const sIdx = Number(btn.getAttribute("data-v9-arcana-slot")) || 0;
          const aId = btn.getAttribute("data-v9-arcana-id");
          if (equipArcanaToSlot(sIdx, aId)) renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-burn-cult]").forEach(btn => {
        btn.addEventListener("click", () => triggerLifespanBurn("cultivate"));
      });
      overlayEl.querySelectorAll("[data-v9-use-longpill]").forEach(btn => {
        btn.addEventListener("click", () => {
          if ((game.inventory.longevity_pill || 0) > 0) {
            if (typeof consumeInventoryItem === "function") {
              consumeInventoryItem("longevity_pill");
            } else {
              game.inventory.longevity_pill -= 1;
              game.lifespanBonusMonths = (game.lifespanBonusMonths || 0) + 360;
              Sound.fanfare();
              showToast("服下【延寿青莲丹】，寿元大增 +30 载！");
              saveGame(); updateHud();
            }
            renderDestinyScroll();
          }
        });
      });
      overlayEl.querySelectorAll("[data-v9-aura]").forEach(btn => {
        btn.addEventListener("click", () => {
          const aid = btn.getAttribute("data-v9-aura");
          if (!game.cosmetics) game.cosmetics = {};
          game.cosmetics.swordAura = aid;
          Sound.qiOrb(3);
          saveGame(); renderDestinyScroll();
        });
      });
      overlayEl.querySelectorAll("[data-v9-claim-letter]").forEach(btn => {
        btn.addEventListener("click", () => {
          const lid = btn.getAttribute("data-v9-claim-letter");
          const lt = (game.companionLetters || []).find(x => x && x.id === lid);
          if (!lt || lt.claimed) return;
          lt.read = true;
          lt.claimed = true;
          if (lt.gift && lt.gift.itemId) {
            game.inventory[lt.gift.itemId] = (game.inventory[lt.gift.itemId] || 0) + (lt.gift.qty || 1);
            showToast(`已收故人尺素，获赠【${lt.gift.label}】！`);
          }
          Sound.fanfare();
          saveGame(); updateHud(); renderDestinyScroll();
        });
      });
    }

    // ==================== LIVE HUD SYNC FOR V-KEY ESCORT, Z/X ARCANA & BURN CUE ====================
    function syncV9HudOrbs() {
      if (!game) return;
      // 1. Escort Companion Orb (`#orb-ally`)
      const allyBtn = document.getElementById("orb-ally");
      const allyImg = document.getElementById("orb-img-ally");
      const allyLbl = document.getElementById("lbl-ally-count");
      if (allyBtn) {
        const eid = getEscortCompanionId(game);
        const es = ESCORT_SPECS[eid] || ESCORT_SPECS.shen;
        const mode = getAssistTacticalMode();
        if (allyImg && ART[es.portrait]) allyImg.src = ART[es.portrait];
        allyBtn.classList.toggle("v9-mode-rescue", mode === "rescue");
        allyBtn.classList.toggle("v9-mode-finisher", mode === "finisher");
        if (allyLbl) {
          allyLbl.textContent = mode === "finisher" ? "合璧!" : mode === "rescue" ? "救场!" : es.name.slice(0, 2);
        }
        allyBtn.setAttribute("data-tip", escTip(
          `护道挚友 · ${es.name} (V)`,
          `常态：${es.inviteDesc}｜危局/受击瞬按：${es.rescueDesc}｜破势/满同心：${es.finisherName}`
        ));
      }

      // 2. Equipped 2-Slot Arcana Orbs (`#orb-arcana-z` & `#orb-arcana-x`)
      const slots = ensureEquippedArcana(game);
      [0, 1].forEach(sIdx => {
        const keyChar = sIdx === 0 ? "z" : "x";
        const btn = document.getElementById(`orb-arcana-${keyChar}`);
        if (!btn) return;
        const arcId = slots[sIdx];
        const spec = V9_ARCANA_DECK.find(a => a.id === arcId) || V9_ARCANA_DECK[0];
        const unl = isArcanaUnlocked(game, arcId);
        btn.style.display = unl ? "" : "none";
        const img = document.getElementById(`orb-img-arcana-${keyChar}`);
        const lbl = document.getElementById(`lbl-arcana-${keyChar}`);
        const mask = document.getElementById(`cd-arcana-${keyChar}`);
        if (img && ART[spec.art]) img.src = ART[spec.art];
        if (lbl) lbl.textContent = spec.short;
        const cdR = getArcanaCooldownRatio(arcId);
        if (mask) mask.style.height = `${Math.round(cdR * 100)}%`;
        btn.classList.toggle("is-ready", unl && cdR <= 0.01);
        btn.setAttribute("data-tip", escTip(`本命神通 · ${spec.name} (${keyChar.toUpperCase()})`, `${spec.desc}（可在内视命盘自由更换双槽玉牌）`));
      });

      // 3. Desperate Lifespan Burn Cue (`#v9-burn-lifespan-cue`)
      const burnCue = document.getElementById("v9-burn-lifespan-cue");
      if (burnCue) {
        const st = getCombatStats(game);
        const lf = getLifespanInfo(game);
        const inDanger = Boolean(
          arena && !arena.sanctumMode && !arena.burnedLifespanThisRun &&
          !isPracticeModeActive() && !arena.tribulation &&
          (arena.enemies || []).some(e => e && e.hp > 0 && !e.isTreasure) &&
          game.hp > 0 && game.hp <= st.maxHp * 0.38 && lf.remainYears >= 5
        );
        burnCue.classList.toggle("show", inDanger);
      }

      // 4. Unread Companion Letter dot on `生平` nav button
      const storyBadge = document.getElementById("badge-story");
      if (storyBadge && Array.isArray(game.companionLetters)) {
        const unread = game.companionLetters.filter(l => l && !l.read).length;
        if (unread > 0) {
          storyBadge.style.display = "flex";
          storyBadge.textContent = String(unread);
        }
      }
    }

    return {
      ESCORT_SPECS,
      V9_ARCANA_DECK,
      getUnlockedEscortIds,
      getEscortCompanionId,
      setEscortCompanion,
      onCompanionAssignedToExpedition,
      getAssistTacticalMode,
      triggerEscortAssist,
      onHeroCombatEvent,
      ensurePetActor,
      stepPetActor,
      isArcanaUnlocked,
      ensureEquippedArcana,
      equipArcanaToSlot,
      castEquippedArcana,
      triggerLifespanBurn,
      recordChronicle,
      refreshCompanionLetters,
      ensureChronicleAndLetters,
      openPastLifeSteleModal,
      openDestinyScroll,
      closeDestinyScroll,
      isDestinyOpen,
      syncV9HudOrbs
    };
  })();

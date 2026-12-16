  // ==================== V22 PRIMORDIAL FINALE MODULES ====================
  const STEMS_STORAGE_KEY = "chenyuan_stems_v22";
  const AUDIO_PREFS_STORAGE_KEY = "chenyuan_audio_prefs_v1";
  const DEFAULT_AUDIO_PREFS = { muted: false, bgmEnabled: true };
  function applySanitizedAudioStems(p) {
    if (!p || typeof p !== "object" || Array.isArray(p)) return;
    ["guqin", "chime", "drum", "blade", "reverb"].forEach(k => {
      if (hasOwn(p, k) && typeof p[k] === "number" && Number.isFinite(p[k])) {
        Sound.stems[k] = Math.max(0, Math.min(1.5, p[k]));
      }
    });
  }
  function syncAudioToggleUi() {
    const bgmBtn = document.getElementById("btn-toggle-bgm");
    if (bgmBtn) {
      const bgmOn = Boolean(Sound.bgmEnabled);
      bgmBtn.classList.toggle("active", bgmOn);
      bgmBtn.classList.toggle("active-toggle", bgmOn);
      bgmBtn.classList.toggle("is-muted", !bgmOn);
      bgmBtn.setAttribute("aria-pressed", String(bgmOn));
      const bgmLbl = document.getElementById("lbl-bgm-state");
      if (bgmLbl) bgmLbl.textContent = bgmOn ? "开" : "关";
    }
    const muteBtn = document.getElementById("btn-mute-audio");
    if (muteBtn) {
      const soundOn = !Sound.muted;
      muteBtn.classList.toggle("active-toggle", soundOn);
      muteBtn.classList.toggle("is-muted", !soundOn);
      muteBtn.setAttribute("aria-pressed", String(soundOn));
      muteBtn.setAttribute("data-muted", String(Boolean(Sound.muted)));
      const muteLbl = document.getElementById("lbl-mute-state");
      if (muteLbl) muteLbl.textContent = soundOn ? "开" : "静音";
    }
  }
  function loadAudioPrefs() {
    Sound.setMuted(DEFAULT_AUDIO_PREFS.muted);
    Sound.bgmEnabled = DEFAULT_AUDIO_PREFS.bgmEnabled;
    try {
      const legacyRaw = localStorage.getItem(STEMS_STORAGE_KEY);
      if (legacyRaw) {
        applySanitizedAudioStems(JSON.parse(legacyRaw));
      }
    } catch (e) {}
    try {
      const raw = localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          if (hasOwn(parsed, "stems")) applySanitizedAudioStems(parsed.stems);
          if (hasOwn(parsed, "muted") && typeof parsed.muted === "boolean") {
            Sound.setMuted(parsed.muted);
          }
          if (hasOwn(parsed, "bgmEnabled") && typeof parsed.bgmEnabled === "boolean") {
            Sound.bgmEnabled = parsed.bgmEnabled;
          }
        }
      }
    } catch (e) {}
    syncAudioToggleUi();
  }
  function saveAudioPrefs({ notifyOnError = true } = {}) {
    const stemsCopy = {
      guqin: Sound.stems.guqin,
      chime: Sound.stems.chime,
      drum: Sound.stems.drum,
      blade: Sound.stems.blade,
      reverb: Sound.stems.reverb
    };
    const payload = {
      version: 1,
      muted: Boolean(Sound.muted),
      bgmEnabled: Boolean(Sound.bgmEnabled),
      stems: stemsCopy
    };
    let prefsErr = null;
    try {
      localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      prefsErr = e;
    }
    try {
      localStorage.setItem(STEMS_STORAGE_KEY, JSON.stringify(stemsCopy));
    } catch (e) {
      if (!prefsErr) prefsErr = e;
    }
    if (prefsErr) {
      if (notifyOnError && typeof showToast === "function") {
        showToast("⚠ 音频偏好写入失败（本地存储受限），仅当前会话生效，不影响游戏存档。", {
          tier: 1,
          key: "audio_prefs_write_fail",
          throttleMs: 2500
        });
      }
      return { ok: false, error: prefsErr };
    }
    return { ok: true };
  }
  function loadAudioStems() {
    loadAudioPrefs();
  }
  function saveAudioStems() {
    return saveAudioPrefs({ notifyOnError: true });
  }
  loadAudioPrefs();

  // 1. Mythic Mounts (`山海灵骑 · 三大太古神兽`)
  const MYTHIC_MOUNTS = {
    qilin: {
      id: "qilin", short: "踏云麒麟", name: "踏云墨麒麟", art: "mount_ink_qilin", color: "#ffb84d",
      spdMult: 1.48, badge: "烈焰践踏 · 冲锋碎盾",
      desc: "墨玉金鳞瑞兽：骑乘移速+48%，铁蹄踏出丹炎火径；【破阵冲锋】瞬碎敌方护盾并震飞群妖！"
    },
    qingluan: {
      id: "qingluan", short: "九天青鸾", name: "九天青鸾凤", art: "pet_roc", color: "#70ffe6",
      spdMult: 1.62, badge: "掠地疾翔 · 风火羽刃",
      desc: "九霄神禽青鸾：骑乘掠地移速+62%，冲锋时向两侧齐射八道风火破甲羽刃并引燃丹炎！"
    },
    baize: {
      id: "baize", short: "玄冥白泽", name: "玄冥白泽兽", art: "pet_fox", color: "#80ecff",
      spdMult: 1.42, badge: "寒霜灵环 · 净障护主",
      desc: "通晓万物瑞兽：骑乘凝结25%气血护主灵盾，周身寒霜灵环持续减速冰封近身群妖！"
    }
  };

  // 2. Qimen Eight-Gates Tactical Arrays (`奇门遁甲 · 八门随身风水阵盘`)
  const QIMEN_GATES = [
    { id: "sheng",        short: "奇门·生门", name: "生门 · 青木回春阵", color: "#4ad2b8", sub: "回血回元·攻速+38%", desc: "生生不息：阵内每秒恢复 8% 气血与 12% 剑元，出招攻速暴涨 +38%！" },
    { id: "jing_fire",    short: "奇门·景门", name: "景门 · 离火焚天阵", color: "#ff7b47", sub: "阵剑真火附魔+火海", desc: "阵剑附魔：一切穿过景门阵界的飞剑/枪芒/剑轮自动附魔【三昧真火】（伤害+42%并引爆火海）！" },
    { id: "jing_thunder", short: "奇门·惊门", name: "惊门 · 震雷重力阵", color: "#d69eff", sub: "黑洞聚怪·周期落雷", desc: "雷狱引力：强力牵引聚拢阵内妖群，每 0.65 秒降下紫霄神雷削韧并触发水洼感电！" },
    { id: "si",           short: "奇门·死门", name: "死门 · 归墟剑狱阵", color: "#ff4d6d", sub: "暴击+50%·双倍破甲", desc: "杀伐绝域：阵内暴击率暴涨 +50%，对护盾、阵核与巨神部位的破甲伤害翻倍（×2.0）！" }
  ];

  function syncV22TacticalDock() {
    if (typeof syncV23EpochDock === 'function') syncV23EpochDock();
    if (!game) return;
    const ks = getKarmaState(game);
    const isDemonic = ks.mode === "demonic";
    const aBtn = document.getElementById("btn-astral-form");
    const aImg = document.getElementById("img-astral-ico");
    const aTit = document.getElementById("lbl-astral-title");
    const aPct = document.getElementById("lbl-astral-pct");
    if (aBtn && aImg && aTit && aPct) {
      const af = arena.astralForm;
      const rankS = getStyleRankSpec(arena.styleScore || 0).rank === "S";
      const pct = Math.min(100, Math.floor(arena.astralEnergy || 0));
      aImg.src = ART[isDemonic ? "avatar_asura_demon" : "avatar_taiqing_immortal"];
      aTit.textContent = isDemonic ? "修罗真身" : "金阙真身";
      if (af && af.active) {
        aBtn.classList.add("active-state");
        aBtn.classList.remove("ready-glow");
        aPct.textContent = `降世 ${af.life.toFixed(1)}s`;
      } else {
        aBtn.classList.remove("active-state");
        const canCast = pct >= 100 || rankS;
        aBtn.classList.toggle("ready-glow", canCast);
        aPct.textContent = canCast ? "★可降世!" : `元神 ${pct}%`;
      }
    }

    const mSpec = MYTHIC_MOUNTS[game.equippedMount || "qilin"] || MYTHIC_MOUNTS.qilin;
    const mBtn = document.getElementById("btn-mount-call");
    const mImg = document.getElementById("img-mount-ico");
    const mName = document.getElementById("lbl-mount-name");
    const mSt = document.getElementById("lbl-mount-state");
    if (mBtn && mImg && mName && mSt) {
      mImg.src = ART[mSpec.art];
      mName.textContent = mSpec.short;
      const onMount = !!(arena.mountState && arena.mountState.active);
      mBtn.classList.toggle("active-state", onMount);
      mSt.textContent = onMount ? "Z/右键跃劈" : "呼哨冲锋";
    }

    const gIdx = arena.qimenGateIdx || 0;
    const gSpec = QIMEN_GATES[gIdx % QIMEN_GATES.length];
    const qBtn = document.getElementById("btn-qimen-array");
    const qImg = document.getElementById("img-qimen-ico");
    const qTit = document.getElementById("lbl-qimen-gate");
    const qSub = document.getElementById("lbl-qimen-sub");
    if (qBtn && qImg && qTit && qSub) {
      qImg.src = ART.vfx_qimen_bagua_dial;
      qTit.textContent = gSpec.short;
      qTit.style.color = gSpec.color;
      const qa = arena.qimenArray;
      qBtn.classList.toggle("active-state", !!(qa && qa.active));
      qSub.textContent = (qa && qa.active) ? `${qa.gate.short.slice(3)} ${qa.life.toFixed(1)}s` : gSpec.sub.slice(0, 7);
    }
  }

  // ==================== PILLAR 1: ASTRAL GIANT AVATAR (`法天象地·十丈元神真身`) & TITAN-VS-TITAN CLASH ====================
  function triggerAstralGiantForm() {
    if (!game) return false;
    if (!guardActionRealm("astral")) return false;
    if (arena.astralForm && arena.astralForm.active) {
      // Already in Astral Form -> unleash Star-River Sword-Finger Bombardment (`星河剑指轰击`)!
      return Boolean(castAstralStarRiverBombardment());
    }
    if ((arena.astralCd || 0) > 0) {
      showToast(`法天象地调息中 (${arena.astralCd.toFixed(1)}s)`);
      return false;
    }
    const rankS = getStyleRankSpec(arena.styleScore || 0).rank === "S";
    if ((arena.astralEnergy || 0) < 100 && !rankS) {
      showToast(`元神灵力蓄积中 (${Math.floor(arena.astralEnergy || 0)}/100%) · 达成 S 评级或破势斩妖可立即激发【法天象地】！`);
      return false;
    }
    if (!consumePlayerMp(30, "法天象地")) return false;
    arena.astralEnergy = 0;
    arena.astralCd = 30.0;
    const ks = getKarmaState(game);
    const isDemonic = ks.mode === "demonic";
    const artKey = isDemonic ? "avatar_asura_demon" : "avatar_taiqing_immortal";
    const title = isDemonic ? "九幽修罗魔剑真身" : "太清金阙剑仙真身";
    const color = isDemonic ? "#ff4d5e" : "#ffe28a";

    arena.astralForm = {
      active: true,
      mode: isDemonic ? "demonic" : "righteous",
      art: artKey,
      title,
      color,
      life: 10.5,
      maxLife: 10.5,
      clashTriggered: false
    };
    const p = arena.player;
    const st = getCombatStats(game);
    p.hyperArmorTimer = 10.5;
    p.invuln = Math.max(p.invuln || 0, 1.2);
    p.shieldHp = Math.max(p.shieldHp || 0, Math.round(st.maxHp * 0.45));
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "ult_cast", moveName: title, form: game.weaponForm || "sword", aim: p.facing < 0 ? Math.PI : 0, duration: 0.42 });
    }

    Sound.soulManifestRoar();
    Sound.fanfare();
    GamepadSystem.rumble(1.0, 0.92, 300);
    triggerImpactFrame(4, color, p.x, p.y - 48);
    triggerRadialChromaticBurst(1.45, color, p.x, p.y - 40);
    spawnDistortionRing(p.x, p.y, 285, color);
    registerStyleAction("astral", 210);
    pushTelemetryInput(`🔱法天·${isDemonic ? "修罗真身" : "金阙真身"}!`, false);
    showBossCutIn(artKey, `法天象地 · 【${title}】降世`, isDemonic ? "十丈四臂修罗魔神 · 裂穹魔剑噬血狂斩，正面对撞巨神触发【双巨神跨屏角力】！" : "十丈金阙剑仙元神 · 全程霸体免控与星河剑指，正面对撞巨神触发【双巨神跨屏角力】！", { isPlayerUlt: true, cutInKey: isDemonic ? "ult_astral_demon" : "ult_astral_immortal" });

    // If a Colossal Titan or Boss is nearby on cast, check immediate shockwave or clash!
    const nearTitan = arena.enemies.find(e => e.hp > 0 && (e.isTitan || e.isBoss) && Math.hypot(e.x - p.x, e.y - p.y) < 380);
    if (nearTitan && nearTitan.isTitan) {
      triggerTitanVsTitanClash(nearTitan);
    } else {
      arena.enemies.slice().forEach(e => {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 280) {
          damageEnemy(e, Math.round(st.atk * 3.2), true, 56, Math.atan2(e.y - p.y, e.x - p.x), 12, true);
        }
      });
    }
    syncV22TacticalDock();
    updateHud();
    return true;
  }

  function castAstralStarRiverBombardment() {
    const af = arena.astralForm;
    if (!af || !af.active || !game) return false;
    if ((arena.astralBombCd || 0) > 0) {
      duelControl.speak("星河轰落调息 " + arena.astralBombCd.toFixed(1) + " 秒");
      return false;
    }
    arena.astralBombCd = 2.6;
    const p = arena.player;
    const st = getCombatStats(game);
    if (typeof playerAction !== "undefined") {
      playerAction.commit({ moveId: "relic_cast", moveName: "星河剑指", form: game.weaponForm || "sword", aim: p.facing < 0 ? Math.PI : 0, duration: 0.34 });
    }
    Sound.thunderCrack();
    Sound.bianzhong(523.25, 0.14);
    triggerRadialChromaticBurst(1.15, af.color, p.x, p.y - 40);
    pushTelemetryInput("☄星河剑指轰击!", false);
    for (let k = 0; k < 7; k++) {
      const tgt = arena.enemies[k % Math.max(1, arena.enemies.length)];
      const bx = tgt ? tgt.x + (k - 3) * 26 : p.x + p.facing * (90 + k * 42);
      const by = tgt ? tgt.y + ((k % 3) - 1) * 24 : p.y + ((k % 3) - 1) * 45;
      arena.skyBolts.push({ x: bx, y: by, t: 0, color: af.color });
      arena.slashes.push({ x: bx, y: by, r: 95, ang: 0, t: 0, color: af.color, heavy: true, rain: true });
    }
    arena.enemies.slice().forEach(e => {
      if (e.hp > 0) {
        e.swordMarks = 6;
        damageEnemy(e, Math.round(st.atk * 3.4), true, 54, 0, 8, true);
      }
    });
    addFloat(`☄ 法天象地 · 【星河剑指轰击】！！`, p.x, p.y - 95, af.color, 21, true);
  }

  function triggerTitanVsTitanClash(boss) {
    if (!game || !boss || !arena.astralForm || !arena.astralForm.active) return false;
    const af = arena.astralForm;
    af.clashTriggered = true;
    const p = arena.player;
    const st = getCombatStats(game);
    p.invuln = 1.6;
    boss.grabWindup = false;
    boss.lowSweepWindup = false;

    // Position the two Colossal Giants face-to-face across the screen center!
    const midX = (p.x + boss.x) * 0.5;
    const midY = (p.y + boss.y) * 0.5;
    arena.camFocusX = midX;
    arena.camFocusY = midY - 28;
    arena.camFocusT = 1.25;
    arena.camZoom = 1.18;

    const lbt = document.getElementById("cinema-letterbox-top"), lbb = document.getElementById("cinema-letterbox-bot");
    if (lbt) lbt.classList.add("open");
    if (lbb) lbb.classList.add("open");

    arena.titanDualClash = {
      t: 0,
      dur: 1.15,
      boss,
      midX,
      midY,
      resolved: false
    };

    const clashHud = document.getElementById("blade-clash-hud");
    const clashTit = document.getElementById("blade-clash-title");
    const clashSub = document.getElementById("blade-clash-sub");
    const clashFill = document.getElementById("blade-clash-fill");
    if (clashTit) clashTit.textContent = `🔱 法相天地 · 【${af.title} VS ${boss.name.split(" · ")[0]}】跨屏角力！！`;
    if (clashSub) clashSub.textContent = "十丈法相神威碾压 · 即将一举轰碎敌酋全部护甲与双臂神兵！";
    if (clashFill) clashFill.style.width = "88%";
    if (clashHud) clashHud.classList.add("active");

    Sound.bladeClashGrind();
    Sound.soulManifestRoar();
    GamepadSystem.rumble(1.0, 1.0, 350);
    triggerRadialChromaticBurst(1.55, af.color, midX, midY - 24);
    registerStyleAction("titan_clash", 260);
    pushTelemetryInput("🔱双巨神跨屏角力!", false);
    addFloat("🔱 法相天地 · 双巨神跨屏角力！！", midX, midY - 92, "#fff5c0", 24, true);
    return true;
  }

  function stepTitanDualClash(dt) {
    const tc = arena.titanDualClash;
    if (!tc) return false;
    tc.t += dt / tc.dur;
    arena.camZoom = 1.18 + Math.sin(tc.t * Math.PI) * 0.06;
    if (Math.random() < 0.65) {
      arena.clashVfxList.push({ x: tc.midX + (Math.random() - 0.5) * 40, y: tc.midY - 24, r: 165, t: 0 });
    }
    if (tc.t >= 1 && !tc.resolved) {
      tc.resolved = true;
      arena.titanDualClash = null;
      const clashHud = document.getElementById("blade-clash-hud");
      if (clashHud) clashHud.classList.remove("active");
      const lbt = document.getElementById("cinema-letterbox-top"), lbb = document.getElementById("cinema-letterbox-bot");
      if (lbt) lbt.classList.remove("open");
      if (lbb) lbb.classList.remove("open");

      const b = tc.boss;
      const st = getCombatStats(game);
      if (b && b.hp > 0) {
        b.wardHp = 0;
        b.frontShieldHp = 0;
        b.posture = 0;
        b.state = "stun";
        b.timer = 6.5;
        if (b.isTitan && b.titanParts) {
          b.titanParts.left_claw.hp = 0; b.titanParts.left_claw.broken = true;
          b.titanParts.right_halberd.hp = 0; b.titanParts.right_halberd.broken = true;
          b.titanCollapsed = true;
        }
        const smashDmg = Math.round(st.atk * 6.8);
        triggerImpactFrame(4, "#ffe28a", b.x, b.y - 30);
        triggerRadialChromaticBurst(1.6, "#ffe28a", b.x, b.y - 24);
        spawnDistortionRing(tc.midX, tc.midY, 340, "#ffe28a");
        Sound.coreSeverBoom();
        arena.shake = 24;
        damageEnemy(b, smashDmg, true, 120, 0, 18, true);
        triggerKillCamStamp("法天破界");
        captureBattleHighlightFrame("法天破界", `${tc.boss.name.split(" · ")[0]}·双巨神角力崩甲`, smashDmg, 5);
        addFloat(`💥 双神角力胜出 · 护甲尽碎 -${smashDmg}！！`, b.x, b.y - 86, "#fff3b0", 25, true);
      }
      updateBossBannerAndRecallOrb();
      updateHud();
    }
    return true;
  }

  // ==================== PILLAR 2: MYTHIC MOUNT COMBAT (`山海神兽灵骑 · J键冲锋 & 跃马坠星劈`) ====================
  function triggerMythicMountAction() {
    if (!game) return false;
    if (arena.cloudFlight && arena.cloudFlight.active) {
      showToast("九霄云海空战中无法召唤地面灵骑！");
      return false;
    }
    if (!guardActionRealm("mount")) return false;
    if ((arena.mountCd || 0) > 0) {
      showToast(`灵骑冲锋调息中 (${arena.mountCd.toFixed(1)}s)`);
      return false;
    }
    if (!consumePlayerMp(18, "山海灵骑")) return false;
    arena.mountCd = 8.0;
    if (!game.equippedMount) game.equippedMount = "qilin";
    const mSpec = MYTHIC_MOUNTS[game.equippedMount] || MYTHIC_MOUNTS.qilin;
    const p = arena.player;
    const st = getCombatStats(game);

    if (!arena.mountState || !arena.mountState.active) {
      arena.mountState = { active: true, mountId: mSpec.id, chargeTimer: 0, frostTick: 0 };
      if (mSpec.id === "baize") {
        p.shieldHp = Math.max(p.shieldHp || 0, Math.round(st.maxHp * 0.28));
      }
      addFloat(`🐎 呼哨召灵骑 · 【${mSpec.name}】踏云来袭！`, p.x, p.y - 68, mSpec.color, 19, true);
    } else {
      arena.mountState.mountId = mSpec.id;
    }

    // Execute Mounted Breakthrough Charge (`神兽破阵冲锋`)!
    let ang = Math.atan2(pointer.y - p.y, pointer.x - p.x);
    const lockTgt = acquireSoftLockTarget(p.x, p.y, ang);
    if (lockTgt) ang = Math.atan2(lockTgt.y - p.y, lockTgt.x - p.x);
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    p.invuln = Math.max(p.invuln || 0, 0.52);
    arena.mountState.chargeTimer = 0.36;
    arena.mountState.chargeVx = Math.cos(ang) * 19.5;
    arena.mountState.chargeVy = Math.sin(ang) * 13.5;

    Sound.drum(0.28);
    Sound.skyLeapWhoosh();
    GamepadSystem.rumble(0.68, 0.56, 140);
    registerStyleAction("mount_charge", 88);
    pushTelemetryInput(`🐎${mSpec.short}·破阵冲锋`, false);
    triggerRadialChromaticBurst(0.85, mSpec.color, p.x, p.y);

    if (mSpec.id === "qilin") {
      arena.fireZones.push({ x: p.x + Math.cos(ang) * 55, y: p.y + Math.sin(ang) * 35, r: 92, life: 4.5, tickCd: 0.1 });
    } else if (mSpec.id === "qingluan") {
      [-0.48, -0.34, -0.20, -0.07, 0.07, 0.20, 0.34, 0.48].forEach((off, idx) => {
        const a = ang + off;
        arena.projectiles.push({
          friendly: true, kind: "crescent", x: p.x, y: p.y - 12,
          vx: Math.cos(a) * 17.5, vy: Math.sin(a) * 17.5, ang: a, r: 44,
          dmg: Math.round(st.atk * 0.92), postureDmg: 12, knock: 5, addMark: 1, life: 0.55,
          pierced: new Set(), color: idx % 2 === 0 ? "#70ffe6" : "#ff9f43"
        });
      });
    }

    const cv = document.getElementById("fx-canvas");
    const w = (cv && cv.width) || 1440, h = (cv && cv.height) || 900;
    const dest = clampToPlaza(p.x + Math.cos(ang) * 155, p.y + Math.sin(ang) * 98, w, h);
    arena.blinkStreaks.push({ x1: p.x, y1: p.y, x2: dest.x, y2: dest.y, t: 0, color: mSpec.color });
    p.x = dest.x; p.y = dest.y;

    arena.props.slice().forEach(pr => {
      if (pr.destructible && pr.hp > 0 && Math.hypot(pr.x - p.x, pr.y - p.y) < pr.r + 135) damageBattleProp(pr, st.atk * 2.2);
    });
    arena.enemies.slice().forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 150) {
        if ((e.frontShieldHp || 0) > 0) {
          e.frontShieldHp = 0;
          addFloat("💥 麒麟踏碎灵盾！", e.x, e.y - 46, "#ffd166", 17, true);
        }
        if (mSpec.id === "baize") e.chillTimer = 4.5;
        damageEnemy(e, Math.round(st.atk * 2.35), true, 48, ang, 16, true);
      }
    });
    syncV22TacticalDock();
    updateHud();
    return true;
  }

  function triggerVaultDismountStrike() {
    if (!game || !arena.mountState || !arena.mountState.active) return false;
    const mSpec = MYTHIC_MOUNTS[arena.mountState.mountId || "qilin"] || MYTHIC_MOUNTS.qilin;
    arena.mountState.active = false;
    const p = arena.player;
    const st = getCombatStats(game);

    // Rider vaults skyward (`z = 76`) seamlessly entering Aerial Combo / Meteor Plunge state!
    p.z = 76;
    p.vz = 9.4;
    p.airComboStep = 0;
    p.plunging = false;
    p.invuln = Math.max(p.invuln || 0, 0.68);

    let ang = Math.atan2(pointer.y - p.y, pointer.x - p.x);
    const lockTgt = acquireSoftLockTarget(p.x, p.y, ang);
    if (lockTgt) ang = Math.atan2(lockTgt.y - p.y, lockTgt.x - p.x);
    const crashX = p.x + Math.cos(ang) * 95, crashY = p.y + Math.sin(ang) * 58;

    Sound.meteorPlungeBoom();
    Sound.skyLeapWhoosh();
    GamepadSystem.rumble(0.78, 0.68, 165);
    arena.meteorBursts.push({ x: crashX, y: crashY, r: 175, t: 0 });
    spawnDistortionRing(crashX, crashY, 210, mSpec.color);
    addDecal(crashX, crashY + 12, ang, 78, "spider_crack");
    registerStyleAction("vault_dismount", 125);
    pushTelemetryInput("☄飞身跃马·坠星劈!", false);

    arena.enemies.slice().forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - crashX, e.y - crashY) < e.r + 165) {
        if (!e.isBoss && !e.isTitan && !e.isDummy) {
          e.airborneZ = 48;
          e.airborneVz = 5.8;
        }
        e.swordMarks = Math.min(6, (e.swordMarks || 0) + 2);
        damageEnemy(e, Math.round(st.atk * 2.95), true, 56, ang, 11, true);
      }
    });
    addFloat(`☄ 飞身跃马 · 【凌空坠星劈】！(接左键空连)`, p.x, p.y - 84, "#ffe89e", 20, true);
    syncV22TacticalDock();
    updateHud();
    return true;
  }

  // ==================== PILLAR 3: QIMEN EIGHT-GATES TACTICAL FIELD ARRAY (`奇门遁甲·U键四门阵盘 & 阵剑附魔`) ====================
  function deployOrCycleQimenArray() {
    if (!game) return false;
    if (!guardActionRealm("qimen")) return false;
    const p = arena.player;
    const existing = arena.qimenArray;
    if (existing && existing.active) {
      if ((existing.shiftCd || 0) > 0) {
        showToast(`奇门转门调息中 (${existing.shiftCd.toFixed(1)}s)`);
        return false;
      }
      const nextIdx = ((arena.qimenGateIdx || 0) + 1) % QIMEN_GATES.length;
      arena.qimenGateIdx = nextIdx;
      const gate = QIMEN_GATES[nextIdx];
      existing.gate = gate;
      existing.shiftCd = 1.8;
      existing.tickCd = 0.15;
      Sound.bianzhong(587.33 + nextIdx * 45, 0.10);
      Sound.qiOrb(3);
      addRipple(existing.x, existing.y + 6, existing.r, gate.color);
      registerStyleAction("qimen", 54);
      pushTelemetryInput(`☯转门·${gate.short.slice(3)}`, false);
      addFloat(`☯ 奇门转门 · 【${gate.name}】(${gate.sub})！`, p.x, p.y - 62, gate.color, 19, true);
      syncV22TacticalDock();
      updateHud();
      return true;
    }
    if ((arena.qimenCd || 0) > 0) {
      showToast(`奇门阵盘调息中 (${arena.qimenCd.toFixed(1)}s)`);
      return false;
    }
    if (!consumePlayerMp(22, "奇门八门阵")) return false;
    arena.qimenCd = 12.0;
    const nextIdx = (arena.qimenGateIdx || 0) % QIMEN_GATES.length;
    arena.qimenGateIdx = nextIdx;
    const gate = QIMEN_GATES[nextIdx];

    arena.qimenArray = {
      active: true,
      gate,
      x: p.x,
      y: p.y + 12,
      r: 172,
      rot: 0,
      life: 10.0,
      maxLife: 10.0,
      shiftCd: 1.8,
      tickCd: 0.15,
      enchantedCount: 0,
      resonated: false
    };

    Sound.bianzhong(587.33, 0.11);
    Sound.qiOrb(3);
    addRipple(p.x, p.y + 18, 172, gate.color);
    registerStyleAction("qimen", 72);
    pushTelemetryInput(`☯布阵·${gate.short.slice(3)}`, false);
    addFloat(`☯ 奇门布阵 · 【${gate.name}】(${gate.sub})！`, p.x, p.y - 62, gate.color, 19, true);
    syncV22TacticalDock();
    updateHud();
    return true;
  }

  function triggerQimenResonanceNova() {
    const qa = arena.qimenArray;
    if (!qa || !qa.active || qa.resonated || !game) return false;
    const p = arena.player;
    if (Math.hypot(p.x - qa.x, (p.y - qa.y) / 0.62) > qa.r + 65) return false;
    const st = getCombatStats(game);
    qa.r = Math.min(260, qa.r + 64);
    qa.life = Math.min(12.0, qa.life + 3.5);
    qa.resonated = true;

    Sound.coreSeverBoom();
    triggerRadialChromaticBurst(1.15, qa.gate.color, qa.x, qa.y);
    spawnDistortionRing(qa.x, qa.y, qa.r + 35, qa.gate.color);
    if (qa.gate.id === "jing_fire") {
      arena.fireZones.push({ x: qa.x, y: qa.y, r: qa.r * 0.85, life: 5.0, tickCd: 0.1 });
    } else if (qa.gate.id === "jing_thunder") {
      arena.skyBolts.push({ x: qa.x, y: qa.y, t: 0, color: "#d69eff" });
      triggerElectroPoolReaction(qa.x, qa.y, st.atk * 1.5);
    }
    arena.enemies.slice().forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - qa.x, e.y - qa.y) < qa.r + e.r) {
        damageEnemy(e, Math.round(st.atk * 2.45), true, 48, Math.atan2(e.y - qa.y, e.x - qa.x), 10, true);
      }
    });
    addFloat(`☯ 奇门阵眼共鸣 · 【${qa.gate.short.slice(3)}扩域爆破】！！`, qa.x, qa.y - 54, qa.gate.color, 20, true);
    return true;
  }

  function stepQimenArrayAndMount(dt, st) {
    const p = arena.player;
    // Step Astral Giant Form timer & energy charge
    if (arena.astralForm && arena.astralForm.active) {
      arena.astralForm.life -= dt;
      p.hyperArmorTimer = Math.max(p.hyperArmorTimer || 0, 0.25);
      if (arena.astralForm.life <= 0) {
        arena.astralForm.active = false;
        arena.astralForm = null;
        addFloat("法天象地元神归窍！", p.x, p.y - 54, "#ffe28a", 16);
      }
    }

    // Step Mythic Mount passive effects (Baize frost aura / Qilin flame hooves)
    if (arena.mountState && arena.mountState.active) {
      const mId = arena.mountState.mountId || "qilin";
      arena.mountState.frostTick = (arena.mountState.frostTick || 0) - dt;
      if (arena.mountState.frostTick <= 0) {
        arena.mountState.frostTick = 0.55;
        if (mId === "baize") {
          arena.enemies.forEach(e => {
            if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 145) e.chillTimer = Math.max(e.chillTimer || 0, 2.2);
          });
        } else if (mId === "qilin") {
          const movedDist = Math.hypot(p.x - (arena.mountState.lastTrailX ?? p.x), p.y - (arena.mountState.lastTrailY ?? p.y));
          if (movedDist > 26 || arena.mountState.lastTrailX === undefined) {
            arena.mountState.lastTrailX = p.x;
            arena.mountState.lastTrailY = p.y;
            if (arena.fireZones.length < 10) {
              arena.fireZones.push({ x: p.x, y: p.y + 8, r: 58, life: 2.6, tickCd: 0.18 });
            }
            spawnSparks(p.x, p.y + 12, 4, 0, 6.28, "#ff9f43");
          }
        }
      }
    }

    // Step Active Qimen Eight-Gates Field Array
    const qa = arena.qimenArray;
    if (!qa || !qa.active) { syncV22TacticalDock(); return; }
    qa.shiftCd = Math.max(0, (qa.shiftCd || 0) - dt);
    qa.life -= dt;
    qa.rot += dt * 1.35;
    if (qa.life <= 0) {
      qa.active = false;
      arena.qimenArray = null;
      syncV22TacticalDock();
      return;
    }

    const playerInside = Math.hypot(p.x - qa.x, (p.y - qa.y) / 0.62) < qa.r;
    if (qa.gate.id === "sheng" && playerInside) {
      game.hp = Math.min(st.maxHp, game.hp + st.maxHp * 0.08 * dt);
      game.mp = Math.min(st.maxMp, (game.mp || 0) + st.maxMp * 0.12 * dt);
    }

    // Gate 2 (`景门·离火焚天阵`): Enchant ALL friendly projectiles passing through the Qimen Array with Samadhi True Fire!
    if (qa.gate.id === "jing_fire") {
      for (const pr of arena.projectiles) {
        if (pr.friendly && !pr.qimenFire && Math.hypot(pr.x - qa.x, (pr.y - qa.y) / 0.62) < qa.r + 24) {
          pr.qimenFire = true;
          pr.dmg = Math.round(pr.dmg * 1.42);
          pr.color = "#ff7b38";
          pr.r = Math.round(pr.r * 1.18);
          qa.enchantedCount = (qa.enchantedCount || 0) + 1;
        }
      }
    }

    // Gate 3 (`惊门·震雷重力阵`): Gravity pull + periodic Zi-Xiao lightning!
    qa.tickCd -= dt;
    if (qa.tickCd <= 0) {
      qa.tickCd = 0.62;
      if (qa.gate.id === "jing_thunder") {
        let struck = false;
        arena.enemies.slice().forEach(e => {
          if (e.hp > 0 && Math.hypot(e.x - qa.x, e.y - qa.y) < qa.r + e.r + 35) {
            e.x += (qa.x - e.x) * 0.24;
            e.y += (qa.y - e.y) * 0.24;
            arena.skyBolts.push({ x: e.x, y: e.y, t: 0, color: "#d69eff" });
            damageEnemy(e, Math.round(st.atk * 0.78), false, 18, 0, 2, false);
            struck = true;
          }
        });
        if (struck) triggerElectroPoolReaction(qa.x, qa.y, st.atk);
      }
    }
    syncV22TacticalDock();
  }

  // ==================== PILLAR 4A: CUSTOM ENCOUNTER BUILDER & SEED CODE WORKSHOP (`太虚造化工坊 · 论剑种子码`) ====================
  const WORKSHOP_BOSS_LIST = [
    { idx: 0, id: "zhulong_titan", name: "太古烛龙·魔神法相 (跨屏巨神)" },
    { idx: 1, id: "sky_roc",       name: "巡天金甲雷鹏将 (空天妖帅)" },
    { idx: 2, id: "inner_demon",   name: "太虚心魔镜像 (双姿剑反)" },
    { idx: 3, id: "sentinel",      name: "云台守灵 (护阵天雷)" },
    { idx: 4, id: "puppet",        name: "古境剑傀 (镜反剑轮)" },
    { idx: 5, id: "serpent",       name: "寒潭玄蛇 (玄冰毒沼)" },
    { idx: 6, id: "warden",        name: "守山石卫 (裂地重锤)" }
  ];

  const workshopState = {
    boss1: 0,      // Default: 太古烛龙
    boss2: 2,      // Default Dual-Boss Co-Op: 太虚心魔镜像 (7 = None)
    hazards: 2,    // 0=净台, 1=标准, 2=万象满布
    affixes: 3,    // Bitmask of RUSH_AFFIX_SPECS (0..15)
    curioIdx: 1    // Index into SPIRE_CURIOS (0 = None, 1..16 = SPIRE_CURIOS[idx-1])
  };

  function encodeWorkshopSeed(cfg = workshopState) {
    const b1 = Math.max(0, Math.min(6, Number(cfg.boss1) || 0));
    const b2 = Math.max(0, Math.min(7, cfg.boss2 === undefined ? 7 : Number(cfg.boss2)));
    const hz = Math.max(0, Math.min(2, Number(cfg.hazards) || 0));
    const af = Math.max(0, Math.min(15, Number(cfg.affixes) || 0));
    const cu = Math.max(0, Math.min(16, Number(cfg.curioIdx) || 0));
    const chk = ((b1 * 31 + b2 * 17 + hz * 13 + af * 7 + cu * 5 + 0x5A) & 0xFF).toString(16).toUpperCase().padStart(2, "0");
    return `CY22-${b1}${b2}-${hz}${af.toString(16).toUpperCase()}-${cu.toString(16).toUpperCase().padStart(2, "0")}-${chk}`;
  }

  function decodeWorkshopSeed(rawStr) {
    if (!rawStr || typeof rawStr !== "string") return null;
    const clean = rawStr.trim().toUpperCase();
    const m = clean.match(/^CY22-([0-6])([0-7])-([0-2])([0-9A-F])-([0-9A-F]{2})-([0-9A-F]{2})$/);
    if (!m) return null;
    const b1 = parseInt(m[1], 10);
    const b2 = parseInt(m[2], 10);
    const hz = parseInt(m[3], 10);
    const af = parseInt(m[4], 16);
    const cu = parseInt(m[5], 16);
    if (cu > 16) return null;
    const expectedChk = ((b1 * 31 + b2 * 17 + hz * 13 + af * 7 + cu * 5 + 0x5A) & 0xFF).toString(16).toUpperCase().padStart(2, "0");
    if (m[6] !== expectedChk) return null;
    return { boss1: b1, boss2: b2, hazards: hz, affixes: af, curioIdx: cu };
  }

  function openCustomWorkshopModal() {
    if (!game) return;
    if (!guardNotInTribulation("太虚造化工坊")) return;
    if (!guardEcosystemAccess("seed_workshop")) return;
    notifyUnlockCardTried("workshop");
    closeDrawer();
    const seedStr = encodeWorkshopSeed(workshopState);

    openModal(`
      <div class="drawer-mural-banner" style="height:88px;">
        <img src="${ART.arena_wanjian_tomb}" alt="太虚造化工坊" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">自定义双王共斗 · 种子分享</span>
            <h2 style="font-family:var(--font-serif);font-size:20px;color:var(--gold-bright);margin-top:3px;">🛠 太虚造化工坊 · 自定义论剑令与种子码</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">返回道场 ✕</button>
        </div>
      </div>

      <div class="workshop-grid">
        <div class="workshop-box">
          <strong style="font-size:11.5px;color:var(--gold-bright);">① 主镇守妖王 (Primary Boss)</strong>
          <select id="sel-ws-boss1" class="workshop-select">
            ${WORKSHOP_BOSS_LIST.map(b => `<option value="${b.idx}" ${workshopState.boss1 === b.idx ? "selected" : ""}>${b.name}</option>`).join("")}
          </select>
        </div>
        <div class="workshop-box">
          <strong style="font-size:11.5px;color:#ff9eff;">② 同台共斗副首领 (Dual-Boss Co-Op)</strong>
          <select id="sel-ws-boss2" class="workshop-select">
            <option value="7" ${workshopState.boss2 === 7 ? "selected" : ""}>无（单首领孤峰论剑）</option>
            ${WORKSHOP_BOSS_LIST.map(b => `<option value="${b.idx}" ${workshopState.boss2 === b.idx ? "selected" : ""}>同台共斗：${b.name}</option>`).join("")}
          </select>
        </div>
        <div class="workshop-box">
          <strong style="font-size:11.5px;color:#80ffea;">③ 战场五行机关密度 (Terrain Hazards)</strong>
          <select id="sel-ws-hazards" class="workshop-select">
            <option value="0" ${workshopState.hazards === 0 ? "selected" : ""}>净台论剑（无场景机关干扰）</option>
            <option value="1" ${workshopState.hazards === 1 ? "selected" : ""}>标准秘境（玄冰+灵泉+古剑碑）</option>
            <option value="2" ${workshopState.hazards === 2 ? "selected" : ""}>万象满布（双灵泉+丹炉+玄冰+八卦秘壁）</option>
          </select>
        </div>
        <div class="workshop-box">
          <strong style="font-size:11.5px;color:#ffe28a;">④ 初始赐福天道奇物 (Lv.2 助阵测试)</strong>
          <select id="sel-ws-curio" class="workshop-select">
            <option value="0" ${workshopState.curioIdx === 0 ? "selected" : ""}>不额外携带测试奇物</option>
            ${SPIRE_CURIOS.map((c, idx) => `<option value="${idx + 1}" ${workshopState.curioIdx === idx + 1 ? "selected" : ""}>${c.name} Lv.2 (${c.badge})</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="workshop-box">
        <strong style="font-size:11.5px;color:var(--gold-bright);">⑤ 问道劫律试炼词缀组合：</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${RUSH_AFFIX_SPECS.map((af, idx) => {
            const on = (workshopState.affixes & (1 << idx)) !== 0;
            return `<button type="button" class="btn-ghost ${on ? "active-pill" : ""}" style="padding:4px 10px;font-size:11px;" data-ws-affix="${idx}">${on ? "🔥 " : "○ "}${af.name}</button>`;
          }).join("")}
        </div>
      </div>

      <div class="jade-card" style="padding:8px 11px;gap:6px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:11.5px;color:#80ffea;">🔑 太虚论剑种子码（支持复制分享或粘贴任意 CY22 种子码一键还原战局）：</strong>
          <span id="ws-seed-status" style="font-size:10.5px;color:var(--jade);">校验通过 ✓</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="inp-workshop-seed" class="seed-code-input" type="text" value="${seedStr}" aria-label="太虚论剑码" />
          <button type="button" id="btn-copy-seed" class="btn-ghost" style="padding:6px 11px;font-size:11px;white-space:nowrap;" data-action="ws-copy-seed">📋 复制论剑码</button>
          <button type="button" id="btn-import-seed" class="btn-jade" style="padding:6px 11px;font-size:11px;white-space:nowrap;" data-action="ws-import-seed">📥 解析导入</button>
          <button type="button" id="btn-launch-workshop" class="btn-gold" style="padding:6px 16px;font-size:12px;white-space:nowrap;" data-action="ws-launch">⚔ 执令开阵</button>
        </div>
      </div>
    `, true);
  }

  function spawnWorkshopBossBySpecIdx(specIdx, x, y, scaleMult = 1.45) {
    const item = WORKSHOP_BOSS_LIST[specIdx];
    if (!item) return null;
    const cv = document.getElementById("fx-canvas");
    const w = (cv && cv.width) || 1440, h = (cv && cv.height) || 900;
    const st = getCombatStats(game);

    if (item.id === "zhulong_titan") {
      const titanHp = Math.max(2000, Math.round(st.atk * 38));
      const armHp = Math.max(300, Math.round(titanHp * 0.22));
      const eyeHp = Math.max(380, Math.round(titanHp * 0.28));
      const titan = {
        uid: "ws_titan_" + Math.random().toString(36).slice(2, 7),
        id: "zhulong_titan", art: "boss_zhulong_titan", name: "造化试剑 · 太古烛龙法相",
        isBoss: true, isTitan: true, isTreasure: false, enraged: false,
        titanCollapsed: false, climbExecuted: false, laserSweepTimer: 0, laserAng: Math.PI,
        titanParts: {
          left_claw:     { id: "left_claw",     name: "左覆海魔爪",   ox: -126, oy: 48,  r: 56, hp: armHp, maxHp: armHp, broken: false },
          brow_eye:      { id: "brow_eye",      name: "眉心天道竖眼", ox: -4,   oy: -96, r: 48, hp: eyeHp, maxHp: eyeHp, broken: false },
          right_halberd: { id: "right_halberd", name: "右裂天雷戟",   ox: 128,  oy: 34,  r: 56, hp: armHp, maxHp: armHp, broken: false }
        },
        mech: "colossal_titan", wardHp: 0, maxWardHp: 0, mirrorTimer: 0, blinkCd: 99, beamCd: 3.8,
        x, y, vx: 0, vy: 0, kx: 0, ky: 0, sx: 1, sy: 1, facing: -1,
        r: 108, hp: titanHp, maxHp: titanHp, posture: 170, maxPosture: 170,
        partHp: eyeHp, maxPartHp: eyeHp, weakpointExposed: true, partSevered: false,
        atk: Math.max(20, Math.round(st.maxHp * 0.13)), heavy: Math.max(32, Math.round(st.maxHp * 0.21)),
        state: "chase", timer: 1.1, windupDur: 0.95, aimX: arena.player.x, aimY: arena.player.y, attackType: "slam",
        hitFlash: 0, swordMarks: 0, chillTimer: 0, burnTimer: 0, airborneZ: 0, airborneVz: 0,
        realmScaledDelta: 0, realmStoneMult: 1
      };
      arena.lockedTitanPart = "left_claw";
      arena.enemies.push(titan);
      return titan;
    }
    if (item.id === "inner_demon") {
      const demonHp = Math.max(920, Math.round(st.atk * 22));
      const pos = clampToPlaza(x, y, w, h);
      const demon = {
        uid: "ws_demon_" + Math.random().toString(36).slice(2, 7),
        id: "trial_gate", art: "actor_inner_demon", name: `造化试剑 · 太虚心魔`,
        isBoss: true, isInnerDemon: true, isTreasure: false, enraged: false,
        demonPosture: "qinglian", postureSwapCd: 4.0, demonParryTimer: 0, swordOrbitAng: 0,
        mech: "mirror_demon", wardHp: 0, maxWardHp: 0, mirrorTimer: 0, blinkCd: 3.4, beamCd: 4.0,
        x: pos.x, y: pos.y, vx: 0, vy: 0, kx: 0, ky: 0, sx: 1, sy: 1, facing: -1,
        r: 46, hp: demonHp, maxHp: demonHp, posture: 130, maxPosture: 130,
        partHp: Math.round(demonHp * 0.28), maxPartHp: Math.round(demonHp * 0.28),
        weakpointExposed: true, partSevered: false,
        atk: Math.max(18, Math.round(st.maxHp * 0.12)), heavy: Math.max(28, Math.round(st.maxHp * 0.20)),
        state: "chase", timer: 0.95, windupDur: 0.88, aimX: arena.player.x, aimY: arena.player.y, attackType: "charge",
        hitFlash: 0, swordMarks: 0, chillTimer: 0, burnTimer: 0, airborneZ: 0, airborneVz: 0,
        realmScaledDelta: 0, realmStoneMult: 1
      };
      arena.enemies.push(demon);
      return demon;
    }
    spawnSingleEnemy(item.id, x, y, scaleMult * (0.9 + rankOf(game.realm) * 0.28), true, `造化试剑 · ${ENEMIES[item.id].name}`);
    return arena.enemies[arena.enemies.length - 1];
  }

  let activeCustomSeedTempCurio = null;

  function getActiveCustomSeedTempCurio() {
    if (!activeCustomSeedTempCurio) return null;
    return {
      cid: activeCustomSeedTempCurio.cid,
      hadKey: !!activeCustomSeedTempCurio.hadKey,
      prevLv: activeCustomSeedTempCurio.prevLv
    };
  }

  function getSanitizedGameForPersistence(g = game) {
    if (!g) return g;
    let out = g;
    const rec = activeCustomSeedTempCurio;
    if (rec && rec.targetGame === g && g.spireCurios && rec.cid) {
      const cleanCurios = Object.assign({}, g.spireCurios);
      if (rec.hadKey) {
        cleanCurios[rec.cid] = rec.prevLv;
      } else {
        delete cleanCurios[rec.cid];
      }
      out = Object.assign({}, out, { spireCurios: cleanCurios });
    }
    if (g === game && arena && arena.dojoFormalGearSnapshot) {
      out = Object.assign({}, out, {
        equippedGear: arena.dojoFormalGearSnapshot.equippedGear,
        gearBag: arena.dojoFormalGearSnapshot.gearBag
      });
    }
    return out;
  }

  function restoreCustomSeedTempCurio() {
    const rec = activeCustomSeedTempCurio;
    activeCustomSeedTempCurio = null;
    if (!rec || !game || rec.targetGame !== game || !game.spireCurios || !rec.cid) return false;
    if (rec.hadKey) {
      game.spireCurios[rec.cid] = rec.prevLv;
    } else {
      delete game.spireCurios[rec.cid];
    }
    syncFlyingSwords();
    return true;
  }

  function openCustomSeedVictoryModal(summary) {
    if (!game || !summary) return;
    const bossList = Array.isArray(summary.bosses) && summary.bosses.length ? summary.bosses.join(" + ") : "造化双王";
    const elapsedTxt = `${num(summary.elapsedSec, 0).toFixed(1)}s`;
    const csGrade = isValidUnifiedGrade(summary.grade)
      ? summary.grade
      : computeModeGrade("custom_seed", { elapsedSec: summary.elapsedSec, hitsTaken: summary.hitsTaken || 0 });
    openModal(`
      <div class="drawer-mural-banner" style="height:88px;">
        <img src="${ART.arena_wanjian_tomb}" alt="造化试剑凯旋" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">造化工坊 · ${escapeHtml(csGrade)} 级试剑圆满</span>
            <h2 style="font-family:var(--font-serif);font-size:20px;color:var(--gold-bright);margin-top:3px;">⚔ 太虚造化试剑大捷！</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
      </div>
      <div class="jade-card" style="gap:6px;padding:10px 12px;">
        <div style="display:flex;gap:7px;flex-wrap:wrap;font-size:11.5px;">
          <span class="tag-chip mythic">试剑评定：${escapeHtml(csGrade)} 级</span>
          <span class="tag-chip mythic">论剑码：${escapeHtml(summary.seed || "")}</span>
          <span class="tag-chip done">耗时：${escapeHtml(elapsedTxt)}</span>
          <span class="tag-chip">已破首领：${escapeHtml(bossList)}</span>
        </div>
        <div style="font-size:11.5px;color:#b8dcd5;line-height:1.5;">
          ${summary.tempCurioRestored ? "✓ 工坊测试奇物 Lv.2 已安全还原，绝不污染正式档奇物进度。" : "本次试剑为独立构筑演武，未改写正式主线与奇物进度。"}
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btn-ws-victory-replay" class="btn-gold" data-action="ws-replay-seed" data-ws-seed="${escapeHtml(summary.seed || "")}">🔁 再战此种子</button>
        <button type="button" id="btn-ws-victory-workshop" class="btn-jade" data-action="open-workshop">🛠 返回造化工坊</button>
        <button type="button" id="btn-ws-victory-sanctum" class="btn-ghost" data-action="enter-sanctum">🏠 返回听雨洞府</button>
      </div>
    `, true, { kind: "custom_seed_victory", tier: "info" });
  }

  function launchCustomSeedEncounter(seedOverride = null) {
    if (!game) return false;
    if (!guardNotInTribulation("太虚造化工坊")) return false;
    // Reject a malformed explicit challenge before mutating the current session.
    const parsed = seedOverride === null ? null : decodeWorkshopSeed(seedOverride);
    if (seedOverride !== null && !parsed) {
      const status = document.getElementById("ws-seed-status");
      if (status) {
        status.textContent = "论剑码无效，请核对后再开阵";
        status.style.color = "#ffab98";
        status.setAttribute("role", "alert");
      }
      showToast("论剑码格式或校验码有误，未开阵。");
      return false;
    }
    restoreCustomSeedTempCurio();
    flushAndEndMeditation();
    beginPracticeModeIsolation();
    if (parsed) safeAssignPlain(workshopState, parsed);
    const activeSeed = encodeWorkshopSeed(workshopState);
    resetStageTransitionState();
    closeModal();
    closeDrawer();

    const cv = document.getElementById("fx-canvas");
    const w = (cv && cv.width) || 1440, h = (cv && cv.height) || 900;
    const wasSanctum = !!arena.sanctumMode;
    arena.stageEpoch += 1;
    arena.sanctumMode = false;
    if (wasSanctum) resetSanctumDojoCombatGauges();
    else purgeTransientCombatEntities({ clearPlayerBuffs: true });
    arena.towerMode = false;
    arena.bossRush = null;
    arena.sectDefense = null;
    arena.cloudFlight = null;
    arena.celestialSpire = null;
    arena.dungeonMap = null;
    arena.waveTransitioning = false;
    arena.defeatRevivesUsed = 0;
    arena.defeatPending = null;
    resetEncounterTelemetry();
    arena.nearbyProp = null;
    renderPropInteractHud();
    // Apply selected affixes
    arena.rushAffixes = [];
    RUSH_AFFIX_SPECS.forEach((af, idx) => {
      if ((workshopState.affixes & (1 << idx)) !== 0) arena.rushAffixes.push(af.id);
    });
    // Grant selected starter Curio Lv.2 strictly for this build-test encounter (restored on exit & omitted from formal saves!)
    let tempCurioRestore = null;
    if (workshopState.curioIdx > 0 && SPIRE_CURIOS[workshopState.curioIdx - 1]) {
      if (!game.spireCurios) game.spireCurios = {};
      const cid = SPIRE_CURIOS[workshopState.curioIdx - 1].id;
      const hadKey = hasOwn(game.spireCurios, cid);
      const prevLv = hadKey ? game.spireCurios[cid] : 0;
      const nextLv = Math.min(PERM_GROWTH_CAPS.spireCurioMaxStack, Math.max(getCurioStacks(game, cid), 2));
      if (!hadKey || nextLv !== prevLv) {
        tempCurioRestore = { cid, hadKey, prevLv, targetGame: game };
        activeCustomSeedTempCurio = tempCurioRestore;
        game.spireCurios[cid] = nextLv;
      }
    }

    arena.enemies = [];
    arena.projectiles = [];
    arena.props = [];
    arena.drops = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.frostPools = [];
    arena.hoverChakrams = [];
    transitionStageScene("arena_wanjian_tomb", "workshop");

    const pPos = clampToPlaza(w * 0.30, h * 0.56, w, h);
    arena.player.x = pPos.x; arena.player.y = pPos.y; arena.player.z = 0;

    if (workshopState.hazards >= 1) {
      spawnStageInteractiveHazards();
      if (workshopState.hazards === 2) {
        const extraFire = clampToPlaza(w * 0.48, h * 0.42, w, h);
        arena.props.push({
          id: "ws_fire_" + Date.now(), kind: "fire_brazier", destructible: true, art: "furnace",
          name: "造化丹火炉", badge: "击碎燃起丹炎火海", x: extraFire.x, y: extraFire.y, r: 34, hp: 80, maxHp: 80, hitFlash: 0
        });
      }
    }

    arena.customSeedRun = {
      active: true,
      seed: activeSeed,
      practiceMode: true,
      startedAt: Date.now(),
      elapsedSec: 0,
      hitsTaken: 0,
      bosses: [],
      tempCurioRestore
    };

    const spawnedBossNames = [];
    const b1 = spawnWorkshopBossBySpecIdx(workshopState.boss1, w * 0.68, h * 0.46, 1.5);
    if (b1 && b1.name) spawnedBossNames.push(b1.name);
    if (workshopState.boss2 !== 7) {
      const b2 = spawnWorkshopBossBySpecIdx(workshopState.boss2, w * 0.58, h * 0.62, 1.35);
      if (b2 && b2.name) spawnedBossNames.push(b2.name);
    }
    arena.customSeedRun.bosses = spawnedBossNames;
    hideDojoControlBar();

    const st = getCombatStats(game);
    game.hp = st.maxHp; game.mp = st.maxMp;
    arena.astralEnergy = 100; // Ready for Astral Giant vs Boss testing!
    syncFlyingSwords();
    syncV22TacticalDock();
    updateBossBannerAndRecallOrb();
    updateHud();
    showToast(`⚔ 已按太虚论剑码【${activeSeed}】开启自定义试剑（已充盈100%法天象地元神）！`);
    return true;
  }

  // ==================== V23 PRIMORDIAL EPOCH MODULES ====================
  // 1. Four-Phase Celestial Time-of-Day Law (`太虚天时 · 晨曦 / 烈阳 / 血暮 / 星河`)
  const CELESTIAL_TIME_PHASES = [
    {
      id: "dawn",
      name: "晨曦紫气",
      short: "🌅 晨曦紫气",
      sub: `正道护盾·减伤+${COMBAT_RULE_PARAMS.celestialPhases.dawn.dr}`,
      color: "#ffe29a",
      ambientTint: "rgba(255, 214, 150, 0.09)",
      waterCol: "rgba(255, 228, 172, 0.42)",
      desc: `紫气东来：正道切入时凝结 ${Math.round(COMBAT_RULE_PARAMS.celestialPhases.dawn.righteousShieldPct * 100)}% 气血莲盾，每秒回复 ${Math.round(COMBAT_RULE_PARAMS.celestialPhases.dawn.hpRegenPctPerSec * 100)}% 气血与 ${Math.round(COMBAT_RULE_PARAMS.celestialPhases.dawn.mpRegenPctPerSec * 100)}% 灵力，仙葫回春效果 +${Math.round((COMBAT_RULE_PARAMS.celestialPhases.dawn.healAmp - 1) * 100)}%，常驻护体减伤 +${COMBAT_RULE_PARAMS.celestialPhases.dawn.dr}！`
    },
    {
      id: "noon",
      name: "烈阳当空",
      short: "☀ 烈阳当空",
      sub: `攻击池+${Math.round(COMBAT_RULE_PARAMS.celestialPhases.noon.passiveAtkPct * 100)}%·元神+${Math.round((COMBAT_RULE_PARAMS.celestialPhases.noon.astralEnergyMult - 1) * 100)}%`,
      color: "#ffd166",
      ambientTint: "rgba(255, 238, 178, 0.07)",
      waterCol: "rgba(255, 245, 200, 0.36)",
      desc: `乾阳炽盛：常驻攻击池 +${Math.round(COMBAT_RULE_PARAMS.celestialPhases.noon.passiveAtkPct * 100)}%，法天元神积攒效率 +${Math.round((COMBAT_RULE_PARAMS.celestialPhases.noon.astralEnergyMult - 1) * 100)}%！`
    },
    {
      id: "blood_dusk",
      name: "残阳血暮",
      short: "🌇 残阳血暮",
      sub: `魔+${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.demonicPassiveAtkPct * 100)}%/常+${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.otherPassiveAtkPct * 100)}%·重击回血`,
      color: "#ff6b6b",
      ambientTint: "rgba(218, 56, 48, 0.16)",
      waterCol: "rgba(255, 98, 78, 0.46)",
      desc: `残阳如血：常驻攻击池提升（魔心 +${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.demonicPassiveAtkPct * 100)}% / 其余 +${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.otherPassiveAtkPct * 100)}%），暴击倍率 +${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.critMult * 100)}%，重击命中回复 ${Math.round(COMBAT_RULE_PARAMS.celestialPhases.blood_dusk.heavyHealMaxHpPct * 100)}% 最大气血！`
    },
    {
      id: "star_night",
      name: "极夜星河",
      short: "🌌 极夜星河",
      sub: "星宿×2·月煞掉星魄",
      color: "#a8b8ff",
      ambientTint: "rgba(22, 36, 96, 0.24)",
      waterCol: "rgba(150, 195, 255, 0.52)",
      desc: `星河倒悬：【周天二十八星图】全部星宿被动翻倍（×${COMBAT_RULE_PARAMS.celestialPhases.star_night.starChartMult.toFixed(1)}）！激发首领【月华夜煞】弦月变招，斩杀首领额外必掉稀有【鸿蒙星魄+1】！`
    }
  ];

  const celestialState = {
    idx: 0,
    timer: 42.0,
    autoFlow: true,
    lastDawnShieldAt: 0,
    fireflies: Array.from({ length: 22 }, (_, i) => ({
      seed: i * 1.73,
      rx: ((i * 73) % 92) / 100 + 0.04,
      ry: ((i * 47) % 76) / 100 + 0.12
    }))
  };

  function getCurrentCelestialPhase() {
    return CELESTIAL_TIME_PHASES[celestialState.idx % CELESTIAL_TIME_PHASES.length] || CELESTIAL_TIME_PHASES[0];
  }

  function setCelestialTimePhase(nextIdx, silent = false) {
    celestialState.idx = ((nextIdx % CELESTIAL_TIME_PHASES.length) + CELESTIAL_TIME_PHASES.length) % CELESTIAL_TIME_PHASES.length;
    celestialState.timer = 42.0;
    const ph = getCurrentCelestialPhase();
    document.body.setAttribute("data-celestial-phase", ph.id);
    if (!silent && game) {
      Sound.bianzhong(ph.id === "star_night" ? 659.25 : ph.id === "blood_dusk" ? 440 : 523.25, 0.10);
      addFloat(`${ph.short} · ${ph.sub}`, arena.player.x, arena.player.y - 68, ph.color, 18, true);
      showToast(`☯ 天时流转至【${ph.name}】：${ph.desc}`);
      if (ph.id === "dawn" && getKarmaState(game).mode === "righteous") {
        const nowMs = Date.now();
        if (!celestialState.lastDawnShieldAt || (nowMs - celestialState.lastDawnShieldAt) >= 30000) {
          const st = getCombatStats(game);
          arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(st.maxHp * COMBAT_RULE_PARAMS.celestialPhases.dawn.righteousShieldPct));
          celestialState.lastDawnShieldAt = nowMs;
        }
      }
    }
    syncV23EpochDock();
    if (game) updateHud();
    return ph;
  }

  function cycleCelestialTimePhase(opts = {}) {
    if (!game || photoMode.active) return null;
    if (arena.paused && !(opts && opts.allowInModal)) return null;
    if (!guardActionRealm("celestial_time")) return null;
    return setCelestialTimePhase(celestialState.idx + 1, false);
  }

  // 2. Local 2-Player Same-Screen Co-Op (`太虚同游 · 1P+2P同屏双剑联机 + 同心剑网切割线 + 2.5x同步处决 + 渡气救援`)
  const COOP_PARTNER_ORDER = ["shen", "pei", "lu", "yan"];

  function getUnlockedCoop2PRoster(g = game) {
    if (!g) return ["shen"];
    if (sandboxMode || g.unlockAllArcana) return COOP_PARTNER_ORDER.slice();
    const bonded = COOP_PARTNER_ORDER.filter(id => getCompanionBondTier(g, id) >= 1 || Boolean(g.aids && g.aids[id]));
    return bonded.length > 0 ? bonded : ["shen"];
  }

  function ensureCoop2PState() {
    if (!arena.coop2P) {
      arena.coop2P = {
        active: false,
        partnerId: "shen",
        x: 640,
        y: 500,
        z: 0,
        facing: 1,
        hp: 420,
        maxHp: 420,
        shieldHp: 0,
        downed: false,
        slashCd: 0,
        skillCd: 0,
        tetherTickCd: 0,
        tetherOverchargeT: 0,
        tetherCutCount: 0,
        rescueCd: 0,
        manualIdleT: 1.0,
        bob: 0,
        afterimages: []
      };
    }
    return arena.coop2P;
  }

  function toggleLocalCoop2P(forceState = null, partnerOverride = null) {
    if (!game) return false;
    const c2 = ensureCoop2PState();
    const nextOn = forceState !== null ? !!forceState : !c2.active;
    if (nextOn && (photoMode.active || arena.paused)) return false;
    if (nextOn && !guardActionRealm("coop_2p")) return false;
    const roster = getUnlockedCoop2PRoster(game);
    const st = getCombatStats(game);
    if (partnerOverride && PLAYABLE_COMPANIONS[partnerOverride] && partnerOverride !== "player" && roster.includes(partnerOverride)) {
      c2.partnerId = partnerOverride;
    } else if (!roster.includes(c2.partnerId) || c2.partnerId === (arena.playableCharId || "player")) {
      c2.partnerId = roster.find(id => id !== (arena.playableCharId || "player")) || roster[0] || "shen";
    }
    c2.active = nextOn;
    if (nextOn) {
      const sp = PLAYABLE_COMPANIONS[c2.partnerId] || PLAYABLE_COMPANIONS.shen;
      c2.maxHp = Math.max(220, Math.round(st.maxHp * 0.92));
      c2.hp = c2.maxHp;
      c2.shieldHp = Math.round(c2.maxHp * 0.25);
      c2.downed = false;
      c2.x = arena.player.x + 88;
      c2.y = arena.player.y + 24;
      c2.facing = arena.player.facing;
      c2.tetherOverchargeT = 4.0;
      Sound.fanfare();
      spawnDistortionRing(c2.x, c2.y, 170, sp.color);
      addFloat(`👥 太虚同游开启 · 2P【${sp.name}】同屏参战！`, c2.x, c2.y - 58, sp.color, 19, true);
      showToast(`👥 已开启【本地双人同屏共斗】！2P【${sp.name}】支持 IJKL/方向键/小键盘移动，; / ' / 小键盘0 出招（松手自动智能拉剑网协战），按 [ 键切换已结缘 2P 伙伴（共 ${roster.length} 位）！`);
    } else {
      showToast("已切回单人操控模式（按 ] 键可随时重开 1P+2P 双人同屏共斗）");
    }
    syncV23EpochDock();
    updateHud();
    return c2.active;
  }

  function cycleCoop2PPartner() {
    if (!game || photoMode.active || arena.paused) return false;
    if (!guardActionRealm("coop_2p")) return false;
    const c2 = ensureCoop2PState();
    const roster = getUnlockedCoop2PRoster(game);
    const eligible = roster.filter(id => id !== (arena.playableCharId || "player"));
    const pool = eligible.length > 0 ? eligible : roster;
    const curIdx = pool.indexOf(c2.partnerId);
    const nextId = pool[(curIdx + 1) % pool.length] || pool[0] || "shen";
    c2.partnerId = nextId;
    if (!c2.active) {
      return toggleLocalCoop2P(true, nextId);
    }
    if (pool.length <= 1) {
      showToast(`👥 当前 2P 可选已结缘伙伴仅【${(PLAYABLE_COMPANIONS[nextId] || PLAYABLE_COMPANIONS.shen).name}】1 位，结识更多红尘故人即可切换！`);
      syncV23EpochDock();
      return true;
    }
    const sp = PLAYABLE_COMPANIONS[nextId];
    c2.hp = c2.maxHp;
    c2.downed = false;
    Sound.switchStanceChime(true);
    spawnDistortionRing(c2.x, c2.y, 150, sp.color);
    addFloat(`👥 2P 换将 · 【${sp.name}】接剑入阵！`, c2.x, c2.y - 54, sp.color, 18, true);
    syncV23EpochDock();
    return true;
  }

  function triggerCoop2PAttack(isHeavy = false) {
    const c2 = ensureCoop2PState();
    if (!game || !c2.active || c2.downed || c2.slashCd > 0) return false;
    const sp = PLAYABLE_COMPANIONS[c2.partnerId] || PLAYABLE_COMPANIONS.shen;
    const st = getCombatStats(game);
    c2.slashCd = isHeavy ? 0.52 : 0.30;
    const tgt = arena.enemies.find(e => e.hp > 0 && !e.isTreasure) || arena.enemies[0];
    const ang = tgt ? Math.atan2(tgt.y - c2.y, tgt.x - c2.x) : (c2.facing >= 0 ? 0 : Math.PI);
    c2.facing = Math.cos(ang) >= 0 ? 1 : -1;
    c2.afterimages.push({ x: c2.x, y: c2.y, facing: c2.facing, a: 0.85 });
    if (c2.afterimages.length > 4) c2.afterimages.shift();

    pushBladeArc(c2.x + Math.cos(ang) * 24, c2.y - 10 + Math.sin(ang) * 14, ang, isHeavy ? 155 : 118, sp.color, 1, isHeavy);
    Sound.slash(isHeavy, 2);
    if (isHeavy) c2.tetherOverchargeT = Math.max(c2.tetherOverchargeT || 0, 3.2);

    arena.enemies.slice().forEach(e => {
      if (e.hp > 0 && Math.hypot(e.x - (c2.x + Math.cos(ang) * 52), e.y - (c2.y + Math.sin(ang) * 32)) < e.r + (isHeavy ? 148 : 112)) {
        e.swordMarks = Math.min(6, (e.swordMarks || 0) + 1);
        if (c2.partnerId === "lu") arena.skyBolts.push({ x: e.x, y: e.y, t: 0, color: "#ffe28a" });
        if (c2.partnerId === "shen") game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.03));
        damageEnemy(e, Math.round(st.atk * (isHeavy ? 1.85 : 1.15) * (sp.atkMult || 1.0)), isHeavy, isHeavy ? 34 : 16, ang, 6, isHeavy);
      }
    });
    return true;
  }

  function triggerCoopQiTransferRescue(rescuer = "1p") {
    const c2 = ensureCoop2PState();
    if (!game || !c2.active) return false;
    const st = getCombatStats(game);
    const sp = PLAYABLE_COMPANIONS[c2.partnerId] || PLAYABLE_COMPANIONS.shen;
    if (rescuer === "1p" && c2.downed) {
      arena.blinkStreaks.push({ x1: arena.player.x, y1: arena.player.y, x2: c2.x, y2: c2.y, t: 0, color: "#70ffe6" });
      c2.downed = false;
      c2.hp = Math.round(c2.maxHp * 0.65);
      c2.shieldHp = Math.round(c2.maxHp * 0.35);
      Sound.fanfare();
      spawnDistortionRing(c2.x, c2.y, 185, "#70ffe6");
      addFloat(`☯ 渡气化劫 · 瞬身救起 2P【${sp.name}】！`, c2.x, c2.y - 62, "#80ffea", 20, true);
      captureBattleHighlightFrame("渡气救援", `渡气化劫·瞬救${sp.name}`, c2.hp, 3);
      syncV23EpochDock();
      return true;
    }
    if (rescuer === "2p" && !c2.downed && (c2.rescueCd || 0) <= 0) {
      c2.rescueCd = 10.0;
      arena.blinkStreaks.push({ x1: c2.x, y1: c2.y, x2: arena.player.x, y2: arena.player.y, t: 0, color: sp.color });
      c2.x = arena.player.x + 42;
      c2.y = arena.player.y + 12;
      game.hp = Math.round(st.maxHp * 0.65);
      arena.player.shieldHp = Math.max(arena.player.shieldHp || 0, Math.round(st.maxHp * 0.38));
      arena.player.invuln = 1.25;
      Sound.fanfare();
      spawnDistortionRing(arena.player.x, arena.player.y, 210, sp.color);
      arena.enemies.slice().forEach(e => {
        if (e.hp > 0 && Math.hypot(e.x - arena.player.x, e.y - arena.player.y) < e.r + 175) {
          damageEnemy(e, Math.round(st.atk * 1.95), true, 36, Math.atan2(e.y - arena.player.y, e.x - arena.player.x), 14, true);
        }
      });
      addFloat(`💞 渡气化劫 · 2P【${sp.name}】瞬身护主救场！！`, arena.player.x, arena.player.y - 68, "#ffe28a", 21, true);
      captureBattleHighlightFrame("渡气护主", `${sp.name}瞬身渡气救场`, game.hp, 4);
      syncV23EpochDock();
      return true;
    }
    return false;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1 };
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const cx = x1 + t * dx, cy = y1 + t * dy;
    return { dist: Math.hypot(px - cx, py - cy), cx, cy };
  }

  function stepLocalCoop2PAndWorldLaws(dt, st, w, h) {
    // A. Step 4-Phase Celestial Time auto-flow & passive combat laws
    if (celestialState.autoFlow && !arena.paused) {
      celestialState.timer -= dt;
      if (celestialState.timer <= 0) {
        setCelestialTimePhase(celestialState.idx + 1, true);
      }
    }
    const ph = getCurrentCelestialPhase();
    if (ph.id === "dawn" && game && !arena.paused) {
      game.hp = Math.min(st.maxHp, game.hp + st.maxHp * COMBAT_RULE_PARAMS.celestialPhases.dawn.hpRegenPctPerSec * dt);
      game.mp = Math.min(st.maxMp, (game.mp || 0) + st.maxMp * COMBAT_RULE_PARAMS.celestialPhases.dawn.mpRegenPctPerSec * dt);
    }
    if (ph.id === "star_night" && !arena.paused) {
      // Boss/Demon-King Lunar Night-Fiend (`月华夜煞`) crescent barrage mutation!
      for (const e of arena.enemies) {
        if (e.hp > 0 && e.isBoss) {
          e.lunarBarrageCd = (e.lunarBarrageCd || 2.8) - dt;
          if (e.lunarBarrageCd <= 0 && (e.state === "windup" || e.state === "lunge" || e.state === "chase")) {
            e.lunarBarrageCd = 4.2;
            const baseAng = Math.atan2(arena.player.y - e.y, arena.player.x - e.x);
            [-0.26, 0, 0.26].forEach(off => {
              const a = baseAng + off;
              arena.projectiles.push({
                friendly: false, kind: "crescent", x: e.x, y: e.y - 16,
                vx: Math.cos(a) * 8.6, vy: Math.sin(a) * 8.6, ang: a, r: 22,
                dmg: Math.max(8, Math.round(e.atk * 0.85)), life: 2.2, color: "#b8c8ff"
              });
            });
            addFloat("🌙 月华夜煞 · 弦月裂空！", e.x, e.y - e.r - 32, "#c2d0ff", 15, true);
          }
        }
      }
    }

    // B. Step Primordial Forge Spatial Rift Cracks (`太初裂空剑痕 · 留存3秒持续撕裂`)
    if (!arena.spatialRifts) arena.spatialRifts = [];
    for (let i = arena.spatialRifts.length - 1; i >= 0; i--) {
      const rf = arena.spatialRifts[i];
      rf.life -= dt;
      if (rf.life <= 0) { arena.spatialRifts.splice(i, 1); continue; }
      rf.tickCd -= dt;
      if (rf.tickCd <= 0) {
        rf.tickCd = 0.25;
        const x1 = rf.x - Math.cos(rf.ang) * (rf.len * 0.5), y1 = rf.y - Math.sin(rf.ang) * (rf.len * 0.5);
        const x2 = rf.x + Math.cos(rf.ang) * (rf.len * 0.5), y2 = rf.y + Math.sin(rf.ang) * (rf.len * 0.5);
        arena.enemies.slice().forEach(e => {
          if (e.hp > 0) {
            const seg = pointToSegmentDist(e.x, e.y, x1, y1, x2, y2);
            if (seg.dist <= e.r + 36) {
              rf.sliceHits = (rf.sliceHits || 0) + 1;
              damageEnemy(e, Math.max(6, Math.round(st.atk * 0.62)), false, 8, rf.ang, 1.5, false);
            }
          }
        });
      }
    }

    // C. Step Primordial Alchemy Golden-Armored Pill Acolyte (`金甲丹童护法`)
    if (arena.pillAcolyte && arena.pillAcolyte.active) {
      const ac = arena.pillAcolyte;
      ac.life -= dt;
      if (ac.life <= 0) {
        ac.active = false;
      } else {
        const tx = arena.player.x - arena.player.facing * 64;
        const ty = arena.player.y - 26;
        ac.x += (tx - ac.x) * Math.min(1, dt * 6.5);
        ac.y += (ty - ac.y) * Math.min(1, dt * 6.5);
        ac.facing = arena.player.facing;
        ac.atkCd -= dt;
        if (ac.atkCd <= 0) {
          ac.atkCd = 0.95;
          game.hp = Math.min(st.maxHp, game.hp + Math.round(st.maxHp * 0.03));
          const tgt = arena.enemies.find(e => e.hp > 0 && !e.isTreasure);
          if (tgt) {
            const a = Math.atan2(tgt.y - ac.y, tgt.x - ac.x);
            ac.facing = Math.cos(a) >= 0 ? 1 : -1;
            arena.fireZones.push({ x: tgt.x, y: tgt.y, r: 66, life: 2.4, tickCd: 0.15 });
            spawnSparks(tgt.x, tgt.y, 10, a, 3.14, "#ffd166");
            ac.fireCount = (ac.fireCount || 0) + 1;
            damageEnemy(tgt, Math.round(st.atk * 1.58), true, 20, a, 4, false);
            addFloat("👶 金甲丹童 · 三昧丹火轰！", ac.x, ac.y - 46, "#ffd166", 14);
          }
        }
      }
    }

    // D. Step Local 2P Same-Screen Co-Op Partner & Twin-Heart Tether Cutting Web!
    const c2 = ensureCoop2PState();
    if (!c2.active) return;
    c2.slashCd = Math.max(0, (c2.slashCd || 0) - dt);
    c2.rescueCd = Math.max(0, (c2.rescueCd || 0) - dt);
    c2.tetherOverchargeT = Math.max(0, (c2.tetherOverchargeT || 0) - dt);
    c2.bob = (c2.bob || 0) + dt * 9.5;
    for (let i = c2.afterimages.length - 1; i >= 0; i--) {
      c2.afterimages[i].a -= dt * 3.2;
      if (c2.afterimages[i].a <= 0) c2.afterimages.splice(i, 1);
    }

    if (c2.downed) {
      if (Math.hypot(arena.player.x - c2.x, arena.player.y - c2.y) < 135) {
        triggerCoopQiTransferRescue("1p");
      }
      syncV23EpochDock();
      return;
    }

    // 2P Manual Secondary Keyboard (`IJKL` / `ArrowKeys` / `Numpad 8456`)
    let mx2 = 0, my2 = 0;
    if (keysDown["KeyJ"] || keysDown["ArrowLeft"] || keysDown["Numpad4"]) mx2 -= 1;
    if (keysDown["KeyL"] || keysDown["ArrowRight"] || keysDown["Numpad6"]) mx2 += 1;
    if (keysDown["KeyI"] || keysDown["ArrowUp"] || keysDown["Numpad8"]) my2 -= 1;
    if (keysDown["KeyK"] || keysDown["ArrowDown"] || keysDown["Numpad5"]) my2 += 1;

    if (mx2 !== 0 || my2 !== 0) {
      c2.manualIdleT = 0;
      const len2 = Math.hypot(mx2, my2) || 1;
      const pos2 = clampToPlaza(c2.x + (mx2 / len2) * st.speed * 1.08, c2.y + (my2 / len2) * st.speed * 1.08, w, h);
      c2.x = pos2.x; c2.y = pos2.y;
      if (mx2 !== 0) c2.facing = mx2 > 0 ? 1 : -1;
    } else {
      c2.manualIdleT = (c2.manualIdleT || 0) + dt;
      // Smart Semi-Auto Co-Op AI Fallback: position on the opposite flank of nearest enemy so the 1P-2P Sword Tether slices straight through the enemy!
      if (c2.manualIdleT > 0.60) {
        const foe = arena.enemies.find(e => e.hp > 0 && !e.isTreasure);
        let goalX = arena.player.x + 110, goalY = arena.player.y + 28;
        if (foe) {
          const vx = foe.x - arena.player.x, vy = foe.y - arena.player.y;
          const d = Math.hypot(vx, vy) || 1;
          goalX = foe.x + (vx / d) * 105;
          goalY = foe.y + (vy / d) * 68;
          if (Math.hypot(foe.x - c2.x, foe.y - c2.y) < foe.r + 135 && c2.slashCd <= 0) {
            triggerCoop2PAttack(foe.state === "stun");
          }
        }
        const cl = clampToPlaza(goalX, goalY, w, h);
        c2.x += (cl.x - c2.x) * Math.min(1, dt * 4.4);
        c2.y += (cl.y - c2.y) * Math.min(1, dt * 4.4);
        c2.facing = (foe ? foe.x - c2.x : arena.player.x - c2.x) >= 0 ? 1 : -1;
      }
    }

    // Twin-Heart Sword-Tether Cutting Web (`同心剑网 · 灵力切割线`)
    const tetherLen = Math.hypot(c2.x - arena.player.x, c2.y - arena.player.y);
    if (tetherLen >= 28 && tetherLen <= 620) {
      c2.tetherTickCd = (c2.tetherTickCd || 0) - dt;
      if (c2.tetherTickCd <= 0) {
        c2.tetherTickCd = 0.22;
        const over = c2.tetherOverchargeT > 0;
        arena.enemies.slice().forEach(e => {
          if (e.hp > 0) {
            const seg = pointToSegmentDist(e.x, e.y, arena.player.x, arena.player.y - 12, c2.x, c2.y - 12);
            if (seg.dist <= e.r + 28) {
              c2.tetherCutCount = (c2.tetherCutCount || 0) + 1;
              e.burnTimer = Math.max(e.burnTimer || 0, 2.6);
              e.swordMarks = Math.min(6, (e.swordMarks || 0) + 1);
              arena.bondSynergy = Math.min(100, (arena.bondSynergy || 0) + 3.5);
              spawnSparks(seg.cx, seg.cy, 6, 0, 6.28, over ? "#ffe28a" : "#70ffe6");
              triggerElectroPoolReaction(seg.cx, seg.cy, st.atk * 0.75);
              registerStyleAction("coop_net", 32);
              damageEnemy(e, Math.max(8, Math.round(st.atk * (over ? 1.38 : 0.86))), over, 14, 0, 2, false);
            }
          }
        });
      }
    }
    syncV23EpochDock();
  }

  // 3. Interactive Alchemy & Sword-Forging Minigame (`八卦丹炉·文武控火炼丹 & 天工剑炉·星火落锤锻打`)
  const craftMinigame = {
    open: false,
    mode: "alchemy", // "alchemy" | "forge"
    cursor: 0.18,
    dir: 1,
    speed: 0.92,
    sweetCenter: 0.54,
    sweetHalf: 0.12,
    strikes: 0,
    maxStrikes: 3,
    perfectCount: 0,
    flareT: 0,
    lastJudge: "盯准中央【鸿蒙金芒温区 / 星火靶心】按空格或点击凝练！",
    sparks: [],
    thermalRunning: false,
    thermalDone: false,
    thermalElapsed: 0,
    temp: 24,
    tempVel: 0,
    heatHeld: false,
    heatToggle: false,
    phaseInBand: [0, 0, 0],
    tempHistory: [],
    billet: [1, 2, 2],
    forgeSelSeg: 0,
    forgePower: "heavy",
    forgeSpreadDir: -1,
    forgeDone: false,
    hammerAnim: 0,
    hammerSeg: 1
  };

  function ensurePrimordialCrafts(g) {
    if (!g) return { goldenAcolyte: false, voidSwordRift: false, pillBatches: 0, forgedBlades: 0 };
    const rawPc = (g.primordialCrafts && typeof g.primordialCrafts === "object" && !Array.isArray(g.primordialCrafts)) ? g.primordialCrafts : null;
    const pcHasUnsafeKey = !!(rawPc && (hasOwn(rawPc, "__proto__") || hasOwn(rawPc, "constructor") || hasOwn(rawPc, "prototype")));
    const cleanPc = {
      goldenAcolyte: !!(rawPc && rawPc.goldenAcolyte),
      voidSwordRift: !!(rawPc && rawPc.voidSwordRift),
      pillBatches: Math.max(0, Math.floor(num(rawPc && rawPc.pillBatches, 0))),
      forgedBlades: Math.max(0, Math.floor(num(rawPc && rawPc.forgedBlades, 0)))
    };
    if (!rawPc || Object.getPrototypeOf(rawPc) !== Object.prototype || pcHasUnsafeKey ||
        rawPc.goldenAcolyte !== cleanPc.goldenAcolyte || rawPc.voidSwordRift !== cleanPc.voidSwordRift ||
        rawPc.pillBatches !== cleanPc.pillBatches || rawPc.forgedBlades !== cleanPc.forgedBlades) {
      g.primordialCrafts = cleanPc;
    }
    return g.primordialCrafts;
  }

  function spawnSpatialSwordRift(x, y, ang) {
    if (!game) return false;
    const pc = ensurePrimordialCrafts(game);
    if (!pc.voidSwordRift) return false;
    if (!arena.spatialRifts) arena.spatialRifts = [];
    if (arena.spatialRifts.length >= 5) arena.spatialRifts.shift();
    arena.spatialRifts.push({ x, y, ang, len: 175, life: 3.0, maxLife: 3.0, tickCd: 0.08, sliceHits: 0 });
    registerStyleAction("rift_tear", 48);
    return true;
  }

  // V7.1 Taixu Continuous Thermal Alchemy (Catalyst + Pressure Surge + Steam Vent) & Tiangong Molten Blade Forging + Water Quench
  const TAIXU_THERMAL_PHASES = [
    { id: "warm",     name: "一阶 · 温鼎", min: 32, max: 52, dur: 4.0, grace: 0.9, req: 1.8, col: "#ffbe76" },
    { id: "condense", name: "二阶 · 凝液", min: 52, max: 72, dur: 4.0, grace: 0.9, req: 1.8, col: "#ff7979" },
    { id: "seal",     name: "三阶 · 收火", min: 36, max: 56, dur: 4.0, grace: 0.9, req: 1.8, col: "#70ffe6" }
  ];
  const TIANGONG_BILLET_TEMPLATES = [
    [1, 2, 2],
    [2, 2, 1],
    [1, 3, 1],
    [2, 3, 2],
    [2, 2, 2],
    [1, 3, 2],
    [3, 2, 2],
    [1, 4, 2]
  ];
  const TIANGONG_SEG_NAMES = ["剑根", "剑脊", "剑尖"];

  // V7.2 Unified Purple-Star Taixu Alchemy & Tiangong Starfire Weapon Forge
  const TAIXU_NINE_TURN_RECIPE = {
    id: "taixu_nine_turn",
    name: "太虚九转金丹",
    output: "healing_pill",
    min: "qi",
    inputs: { herb: 2, dew: 2 },
    baseStoneFee: 20,
    months: 3,
    isTaixuSpecial: true,
    desc: "炼气期秘传：亲手控温凝炼肉身丹体（永久气血最高+45），达上品直接觉醒【金甲丹童护法】并赠回春丹（主灵脉引流至丹鼎时免 20 灵石炉火费）。"
  };

  function getUnifiedAlchemyRecipe(recId) {
    if (recId === "taixu_nine_turn") return TAIXU_NINE_TURN_RECIPE;
    return (recId && RECIPES[recId]) ? RECIPES[recId] : RECIPES.healing;
  }

  function getSelectedTaixuCatalyst() {
    const list = typeof TAIXU_CATALYSTS !== "undefined" ? TAIXU_CATALYSTS : [];
    return list.find(x => x.id === craftMinigame.catalystId) || list[0] || { id: "lotus_dew", name: "青莲露引", bandBonus: 7, heatMult: 1.0, rateMult: 1.0, bonusPill: false };
  }

  function getUnifiedAnvilTargetItem() {
    if (!game) return null;
    const uid = craftMinigame.forgeTargetUid;
    if (uid) {
      for (const sl of ["weapon", "armor", "ring"]) {
        if (game.equippedGear && game.equippedGear[sl] && game.equippedGear[sl].uid === uid) {
          return { item: game.equippedGear[sl], slot: sl, inBag: false };
        }
      }
      const bagIt = (game.gearBag || []).find(x => x && x.uid === uid);
      if (bagIt) return { item: bagIt, slot: bagIt.slot, inBag: true };
    }
    if (game.equippedGear && game.equippedGear.weapon) {
      craftMinigame.forgeTargetUid = game.equippedGear.weapon.uid;
      return { item: game.equippedGear.weapon, slot: "weapon", inBag: false };
    }
    return null;
  }

  function getTiangongForgeMaxBlows() {
    const sb = game ? getSanctumBonuses(game) : { forgeExtraBlow: 0 };
    return 3 + (sb.forgeExtraBlow || 0);
  }

  function getTiangongForgeCost(g) {
    const leyForge = g && g.sanctumLeylineFocus === "sword_forge";
    return { stones: leyForge ? 35 : 45, core: 1 };
  }

  function resetTaixuCraftState(mode = "alchemy") {
    craftMinigame.open = true;
    craftMinigame.mode = mode === "forge" ? "forge" : "alchemy";
    craftMinigame.strikes = 0;
    craftMinigame.maxStrikes = getTiangongForgeMaxBlows();
    craftMinigame.perfectCount = 0;
    craftMinigame.flareT = 0;
    craftMinigame.sparks = [];
    craftMinigame.steamPlumes = [];
    // Unified Thermal Alchemy continuous state
    craftMinigame.recipeId = craftMinigame.recipeId || "healing";
    craftMinigame.catalystId = craftMinigame.catalystId || "lotus_dew";
    craftMinigame.thermalRunning = false;
    craftMinigame.thermalDone = false;
    craftMinigame.thermalElapsed = 0;
    craftMinigame.temp = 26;
    craftMinigame.tempVel = 0;
    craftMinigame.heatHeld = false;
    craftMinigame.heatToggle = false;
    craftMinigame.surgeActive = false;
    craftMinigame.surgeTimer = 0;
    craftMinigame.dipActive = false;
    craftMinigame.dipTimer = 0;
    craftMinigame.ventCd = 0;
    craftMinigame.ventFlash = 0;
    craftMinigame.bellowsCd = 0;
    craftMinigame.bellowsFlash = 0;
    craftMinigame.phaseInBand = [0, 0, 0];
    craftMinigame.tempHistory = [];
    // Unified Tiangong 3-blow (+1 leyline) molten blade forging + quench state
    const recipes = (typeof TIANGONG_BILLET_RECIPES !== "undefined" && TIANGONG_BILLET_RECIPES.length) ? TIANGONG_BILLET_RECIPES : null;
    const tplIdx = game ? (ensurePrimordialCrafts(game).forgedBlades || 0) % (recipes ? recipes.length : TIANGONG_BILLET_TEMPLATES.length) : 0;
    const rec = recipes ? recipes[tplIdx] : null;
    craftMinigame.billetName = rec ? rec.name : "青锋初坯";
    craftMinigame.billetHint = rec ? rec.hint : "重锤传力压平相邻剑段，避免过锻";
    craftMinigame.billet = (rec ? rec.billet : TIANGONG_BILLET_TEMPLATES[tplIdx]).slice();
    craftMinigame.forgeSelSeg = craftMinigame.billet.findIndex(v => v > 0);
    if (craftMinigame.forgeSelSeg < 0) craftMinigame.forgeSelSeg = 1;
    craftMinigame.forgePower = "heavy";
    craftMinigame.forgeSpreadDir = -1;
    craftMinigame.forgeActive = false;
    craftMinigame.forgePhase = "idle"; // "idle" | "shape" | "quench" | "done"
    craftMinigame.forgeDone = false;
    craftMinigame.quenchPos = 0.15;
    craftMinigame.quenchDir = 1;
    craftMinigame.quenchFlash = 0;
    craftMinigame.anvilShake = 0;
    craftMinigame.hammerAnim = 0;
    craftMinigame.hammerSeg = 1;
    craftMinigame.lastJudge = craftMinigame.mode === "alchemy"
      ? "择定丹方与丹引：可由丹童稳炼秒收，或亲手控温 12 秒（二阶 Q 泄压、三阶 E 鼓风）冲上品双丹与九色丹雷！"
      : "点选身上或行囊兵刃放上铁砧：可灵石速淬，或耗妖核×1启【三锤开锋精锻】唤醒天工开锋与太初裂空剑痕！";
  }

  function fanTaixuAlchemyBellows() {
    if (!game || !craftMinigame.open || craftMinigame.mode !== "alchemy" || !craftMinigame.thermalRunning || craftMinigame.thermalDone) return false;
    if ((craftMinigame.bellowsCd || 0) > 0) return false;
    craftMinigame.bellowsCd = 2.2;
    craftMinigame.bellowsFlash = 1.0;
    craftMinigame.temp = Math.min(96, craftMinigame.temp + 16);
    craftMinigame.tempVel = Math.max(craftMinigame.tempVel, 8);
    if (craftMinigame.dipActive) {
      craftMinigame.dipActive = false;
      craftMinigame.dipTimer = 0;
      const phaseIdx = Math.min(2, Math.floor(craftMinigame.thermalElapsed / 4.0));
      craftMinigame.phaseInBand[phaseIdx] = Math.min(3.0, (craftMinigame.phaseInBand[phaseIdx] || 0) + 0.45);
      craftMinigame.lastJudge = "✦ 猛扇风箱续火！化解灵火欲熄并额外凝聚稳温 +0.45s！";
      Sound.bianzhong(880, 0.08);
    } else {
      craftMinigame.lastJudge = "拉动风箱鼓风 +16°，炉火重燃。";
      Sound.drum(0.14);
    }
    for (let i = 0; i < 14; i++) {
      craftMinigame.sparks.push({
        x: 158 + (Math.random() - 0.5) * 44,
        y: 162 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 4.5,
        vy: -2.2 - Math.random() * 4.2,
        life: 0.72,
        col: "#ffbe76"
      });
    }
    return true;
  }

  function ventTaixuAlchemySteam() {
    if (!game || !craftMinigame.open || craftMinigame.mode !== "alchemy" || !craftMinigame.thermalRunning || craftMinigame.thermalDone) return false;
    if ((craftMinigame.ventCd || 0) > 0) return false;
    const cat = getSelectedTaixuCatalyst();
    craftMinigame.ventCd = cat.id === "frost_jade" ? 1.8 : 2.6;
    craftMinigame.ventFlash = 1.0;
    craftMinigame.temp = Math.max(12, craftMinigame.temp - 14);
    craftMinigame.tempVel = Math.min(craftMinigame.tempVel, -6);
    if (craftMinigame.surgeActive) {
      craftMinigame.surgeActive = false;
      craftMinigame.surgeTimer = 0;
      const phaseIdx = Math.min(2, Math.floor(craftMinigame.thermalElapsed / 4.0));
      craftMinigame.phaseInBand[phaseIdx] = Math.min(3.0, (craftMinigame.phaseInBand[phaseIdx] || 0) + 0.45);
      craftMinigame.lastJudge = "✦ 妙手泄压！化解药性灵冲并额外凝聚稳温 +0.45s！";
      Sound.bianzhong(783.99, 0.08);
    } else {
      craftMinigame.lastJudge = "开盖泄气降温 -14°，灵雾平息。";
      Sound.skyLeapWhoosh();
    }
    for (let i = 0; i < 14; i++) {
      craftMinigame.steamPlumes.push({
        x: 155 + (Math.random() - 0.5) * 48,
        y: 86 + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 28,
        vy: -32 - Math.random() * 44,
        r: 9 + Math.random() * 14,
        life: 0.85,
        col: "#99f5ea"
      });
    }
    return true;
  }

  function computeForgeBlowPreview(billet, segIdx, power, spreadDir) {
    const next = Array.isArray(billet) ? billet.slice() : [1, 2, 2];
    const delta = [0, 0, 0];
    if (segIdx < 0 || segIdx > 2) return { next, delta, overforged: false };
    if (power === "light") {
      delta[segIdx] = -1;
    } else {
      delta[segIdx] = -2;
      if (segIdx === 0) delta[1] = -1;
      else if (segIdx === 2) delta[1] = -1;
      else delta[spreadDir > 0 ? 2 : 0] = -1;
    }
    for (let i = 0; i < 3; i++) next[i] += delta[i];
    return { next, delta, overforged: next.some(v => v < 0) };
  }

  function buildTaixuCraftStageHtml(mode = "alchemy") {
    const pc = ensurePrimordialCrafts(game);
    const permCaps = getPermGrowthCaps(game);
    const pg = ensurePermGrowth(game);
    const lfPrev = previewLifespanImpact(game, 3);
    const lfCls = lfPrev.willExhaust || lfPrev.after.status === "critical" ? "danger" : lfPrev.crossesAny ? "warn" : "";
    const isAlch = mode === "alchemy";
    const billet = craftMinigame.billet || [1, 2, 2];
    const preview = computeForgeBlowPreview(billet, craftMinigame.forgeSelSeg, craftMinigame.forgePower, craftMinigame.forgeSpreadDir);
    const cat = getSelectedTaixuCatalyst();
    const halfBand = (cat.bandBonus || 0) * 0.5;
    const noWeaponWarn = (!isAlch && !(game.equippedGear && game.equippedGear.weapon))
      ? `<div class="lifespan-preview-strip warn">提示：当前未佩剑，极品手锻的【本命佩剑首锻 +18 攻】需先装备佩剑方可承接。</div>`
      : "";

    return `
      <div id="craft-perm-cap-row" style="display:flex;gap:6px;flex-wrap:wrap;font-size:10.5px;">
        <span class="tag-chip ${pc.goldenAcolyte ? "mythic" : ""}">${pc.goldenAcolyte ? "已觉醒：金甲丹童护法" : "上品解锁：金甲丹童护法"}</span>
        <span class="tag-chip ${pc.voidSwordRift ? "mythic" : ""}">${pc.voidSwordRift ? "已铭刻：太初裂空剑痕" : "上品解锁：太初裂空剑痕"}</span>
        <span class="tag-chip ${pg.alchemyHp >= permCaps.alchemyHp ? "done" : ""}">丹道气血 ${pg.alchemyHp}/${permCaps.alchemyHp}</span>
        <span class="tag-chip ${pg.alchemyAtk >= permCaps.alchemyAtk ? "done" : ""}">百工剑攻 ${pg.alchemyAtk}/${permCaps.alchemyAtk}</span>
      </div>
      <div id="taixu-craft-lifespan-preview" class="lifespan-preview-strip ${lfCls}">完炉后消耗 3 月寿元（${lfPrev.before.curYears}→${lfPrev.after.curYears}/${lfPrev.after.maxYears} 载 · 中途关闭不扣寿元）${lfPrev.warningText ? ` · <b>${escapeHtml(lfPrev.warningText)}</b>` : ""}</div>
      ${noWeaponWarn}
      ${isAlch && !craftMinigame.thermalRunning && typeof TAIXU_CATALYSTS !== "undefined" ? `
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;">
          ${TAIXU_CATALYSTS.map(ct => `
            <button type="button" class="wb-choice-card ${craftMinigame.catalystId === ct.id ? "active" : ""}" data-craft-catalyst="${ct.id}">
              <strong style="color:${ct.color};font-size:12px;">${ct.name}</strong>
              <span style="font-size:10.5px;color:#cde4df;line-height:1.4;">${ct.desc}</span>
            </button>
          `).join("")}
        </div>
      ` : ""}
      <div class="craft-stage-wrap" style="border-radius:10px;overflow:hidden;border:1px solid rgba(216,179,106,0.38);background:#07131a;">
        <canvas id="craft-minigame-canvas" width="600" height="246" style="width:100%;height:auto;display:block;cursor:${!isAlch && !craftMinigame.forgeDone ? "pointer" : "default"};"></canvas>
      </div>
      ${isAlch ? `
        <div class="jade-card" style="padding:10px 12px;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="flex:1;min-width:200px;">
              <strong id="lbl-craft-progress" style="font-size:12.5px;color:#ffe28a;">${craftMinigame.thermalRunning ? `控火中 · ${cat.name}` : craftMinigame.thermalDone ? "本炉已收丹" : `炉火待启 · 已择【${cat.name}】`}</strong>
              <div id="lbl-craft-judge" style="font-size:11px;color:#9de8dc;margin-top:2px;">${escapeHtml(craftMinigame.lastJudge)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              ${!craftMinigame.thermalRunning ? `
                <button type="button" id="btn-craft-strike" class="btn-gold" style="padding:7px 16px;font-size:12.5px;" data-action="craft-start-thermal">${craftMinigame.thermalDone ? "重开一炉 (空格)" : "起火开炉 (空格)"}</button>
              ` : `
                <button type="button" id="btn-craft-fire-hold" class="btn-gold" style="padding:7px 15px;font-size:12px;" data-action="craft-fire-hold">按住武火升温 (空格)</button>
                <button type="button" id="btn-craft-vent" class="btn-jade" style="padding:7px 13px;font-size:12px;" data-action="craft-vent-steam">开盖泄压 -14° (Q)</button>
                <button type="button" id="btn-craft-fire-toggle" class="btn-ghost ${craftMinigame.heatToggle ? "active-pill" : ""}" style="padding:6px 11px;font-size:11px;" data-action="craft-fire-toggle">${craftMinigame.heatToggle ? "武火常开：开" : "文武切换"}</button>
              `}
            </div>
          </div>
          <div id="lbl-thermal-numeric" style="font-size:11px;color:#c7ded8;display:flex;gap:12px;flex-wrap:wrap;">
            <span>炉温：<b>${Math.round(craftMinigame.temp)}°</b></span>
            <span>温鼎(${Math.round(32 - halfBand)}–${Math.round(52 + halfBand)}°)：<b>${craftMinigame.phaseInBand[0].toFixed(1)}/1.8s</b></span>
            <span>凝液(${Math.round(52 - halfBand)}–${Math.round(72 + halfBand)}°)：<b>${craftMinigame.phaseInBand[1].toFixed(1)}/1.8s</b></span>
            <span>收火(${Math.round(36 - halfBand)}–${Math.round(56 + halfBand)}°)：<b>${craftMinigame.phaseInBand[2].toFixed(1)}/1.8s</b></span>
          </div>
        </div>
      ` : craftMinigame.forgePhase === "quench" ? `
        <div class="jade-card" style="padding:11px 14px;gap:8px;border-color:rgba(112,255,230,0.58);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:13px;color:#70ffe6;">三锤已毕 · 剑坯定形 [${billet.join(" / ")}] → 入池淬水收锋！</strong>
              <div style="font-size:11px;color:#d6eee8;margin-top:2px;">待淬水游标掠过中央青玉水纹时落剑入池（或按空格/点击剑台），凝成无暇寒光！</div>
            </div>
            <button type="button" id="btn-craft-strike" class="btn-gold" style="padding:8px 18px;font-size:13px;" data-action="craft-quench-blade">入水淬锋 (空格)</button>
          </div>
        </div>
      ` : `
        <div class="jade-card" style="padding:10px 12px;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <strong id="lbl-craft-progress" style="font-size:12.5px;color:#ffe28a;">【${escapeHtml(craftMinigame.billetName || "青锋初坯")}】余锤：${Math.max(0, 3 - craftMinigame.strikes)} / 3 · [${billet.join(" / ")}] → 预演 [${preview.next.join(" / ")}]${preview.overforged ? "（⚠ 将过锻）" : ""}</strong>
              <div id="lbl-craft-judge" style="font-size:11px;color:#9de8dc;margin-top:2px;">${escapeHtml(craftMinigame.lastJudge)}</div>
            </div>
            ${craftMinigame.forgeDone
              ? `<button type="button" id="btn-craft-strike" class="btn-gold" style="padding:7px 16px;font-size:12.5px;" data-action="craft-reset-forge">再锻下一剑坯</button>`
              : `<button type="button" id="btn-craft-strike" class="btn-gold" style="padding:7px 16px;font-size:12.5px;" data-action="craft-strike" ${billet[craftMinigame.forgeSelSeg] <= 0 ? "disabled" : ""}>落锤定形 (空格 / 点剑身)</button>`}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="forge-seg-row" style="flex:1;min-width:210px;">
              ${TIANGONG_SEG_NAMES.map((sn, i) => `
                <button type="button" class="forge-seg-btn ${craftMinigame.forgeSelSeg === i ? "active selected" : ""} ${billet[i] === 0 ? "flat" : ""} ${preview.next[i] < 0 ? "overforged" : ""}" data-forge-seg="${i}" ${craftMinigame.forgeDone ? "disabled" : ""}>
                  <strong>${sn} (${i + 1})</strong>
                  <span style="font-size:11px;">余厚 ${billet[i]} ${preview.delta[i] !== 0 ? `→ ${preview.next[i]}` : ""}</span>
                </button>
              `).join("")}
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="wb-tab-btn ${craftMinigame.forgePower === "light" ? "active" : ""}" data-forge-power="light" ${craftMinigame.forgeDone ? "disabled" : ""}>轻锤 (-1)</button>
              <button type="button" class="wb-tab-btn ${craftMinigame.forgePower === "heavy" ? "active" : ""}" data-forge-power="heavy" ${craftMinigame.forgeDone ? "disabled" : ""}>重锤 (-2/邻-1)</button>
              ${craftMinigame.forgePower === "heavy" && craftMinigame.forgeSelSeg === 1 ? `
                <button type="button" class="wb-tab-btn ${craftMinigame.forgeSpreadDir < 0 ? "active" : ""}" data-forge-dir="-1" ${craftMinigame.forgeDone ? "disabled" : ""}>← 传向剑根</button>
                <button type="button" class="wb-tab-btn ${craftMinigame.forgeSpreadDir > 0 ? "active" : ""}" data-forge-dir="1" ${craftMinigame.forgeDone ? "disabled" : ""}>传向剑尖 →</button>
              ` : ""}
            </div>
          </div>
        </div>
      `}
    `;
  }

  function openTaixuCraftMinigameModal(mode = "alchemy") {
    if (!game) return;
    if (!guardNotPracticeMode("太虚百工")) return;
    if (!guardNotInTribulation("太虚百工")) return;
    closeDrawer();
    const targetMode = mode === "forge" ? "forge" : "alchemy";
    if (typeof openSanctumWorkbench === "function" && arena && arena.sanctumMode) {
      openSanctumWorkbench("craft_wing", targetMode === "forge" ? "forge" : "alchemy");
      return;
    }
    resetTaixuCraftState(targetMode);
    openModal(`
      <div class="drawer-mural-banner" style="height:82px;">
        <img src="${ART[targetMode === "forge" ? "ui_workbench_tiangong_anvil" : "ui_workbench_taixu_furnace"] || ART.banner_alchemy}" alt="太虚丹剑工坊" />
        <div class="drawer-mural-overlay">
          <div>
            <span class="cinnabar-seal">百工院 · 太初手艺</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:2px;">${targetMode === "forge" ? "天工剑炉 · 实体锻剑与淬锋" : "紫微太虚丹房 · 连续控温"}</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
      </div>
      <div id="taixu-craft-dynamic-body">${buildTaixuCraftStageHtml(craftMinigame.mode)}</div>
    `, true, { kind: "taixu_craft" });
    renderCraftMinigameCanvas(0.016);
  }

  function refreshTaixuCraftPanelUi() {
    if (typeof openSanctumWorkbench === "function" && v6CurrentWorkbench && v6CurrentWorkbench.zone === "craft_wing" && (v6CurrentWorkbench.tab === "alchemy" || v6CurrentWorkbench.tab === "forge")) {
      const bd = document.getElementById("modal-backdrop");
      if (bd && bd.classList.contains("open")) {
        if (craftMinigame.mode === "alchemy" && craftMinigame.thermalRunning) {
          // Do not destroy live canvas DOM mid-run; update status labels in place!
          const prog = document.getElementById("lbl-craft-progress");
          const judge = document.getElementById("lbl-craft-judge");
          const tog = document.getElementById("btn-craft-fire-toggle");
          if (prog) prog.textContent = `控火炼制中 · ${getUnifiedAlchemyRecipe(craftMinigame.recipeId).name}`;
          if (judge) judge.textContent = craftMinigame.lastJudge;
          if (tog) {
            tog.classList.toggle("active-pill", Boolean(craftMinigame.heatToggle));
            tog.textContent = craftMinigame.heatToggle ? "武火常开：开" : "文武切换";
          }
          return;
        }
        openSanctumWorkbench("craft_wing", v6CurrentWorkbench.tab);
        return;
      }
    }
    const dyn = document.getElementById("taixu-craft-dynamic-body");
    if (dyn) {
      dyn.innerHTML = buildTaixuCraftStageHtml(craftMinigame.mode);
      renderCraftMinigameCanvas(0.016);
    }
  }

  function startTiangongWeaponForge(targetUid = null) {
    if (!game) return false;
    if (!guardNotPracticeMode("天工开锋精锻")) return false;
    if (!guardNotInTribulation("天工开锋精锻")) return false;
    if (targetUid) craftMinigame.forgeTargetUid = targetUid;
    const tgt = getUnifiedAnvilTargetItem();
    if (!tgt || !tgt.item || tgt.item.slot !== "weapon") {
      showToast("请先选择一把佩剑放上铁砧方可开启【三锤开锋精锻】！");
      return false;
    }
    const fCost = getTiangongForgeCost(game);
    const cores = Math.floor(num(game.inventory && game.inventory.core, 0));
    if (cores < fCost.core) {
      showToast(`缺少妖核（需妖核 ×${fCost.core}，当前 ${cores}），可赴坊市采买或斩妖获取`);
      return false;
    }
    if ((game.stones || 0) < fCost.stones) {
      showToast(`灵石不足（三锤开锋需 ${fCost.stones} 灵石，当前 ${num(game.stones)}）`);
      return false;
    }
    const keepUid = tgt.item.uid;
    game.inventory.core -= fCost.core;
    game.stones -= fCost.stones;
    resetTaixuCraftState("forge");
    craftMinigame.forgeTargetUid = keepUid;
    craftMinigame.forgeActive = true;
    craftMinigame.forgePhase = "shape";
    craftMinigame.maxStrikes = getTiangongForgeMaxBlows();
    craftMinigame.lastJudge = `【${tgt.item.name}】已烧红上砧（共 ${craftMinigame.maxStrikes} 锤）：点击剑根/剑脊/剑尖落锤压平，再入寒泉淬锋！`;
    Sound.drum(0.18);
    saveGame();
    updateHud();
    refreshTaixuCraftPanelUi();
    return true;
  }

  function startTaixuThermalAlchemy(recipeId = null) {
    if (!game) return false;
    if (!guardNotPracticeMode("紫微控温炼丹")) return false;
    if (!guardNotInTribulation("紫微控温炼丹")) return false;
    const rec = getUnifiedAlchemyRecipe(recipeId || craftMinigame.recipeId);
    const cauldronLv = getSanctumLevel(game, "cauldron");
    if (rec.reqCauldronLv && cauldronLv < rec.reqCauldronLv) {
      showToast(`需紫微丹鼎 Lv.${rec.reqCauldronLv} 方可炼制【${rec.name}】！`);
      return false;
    }
    if (rec.min && rankOf(game.realm) < rankOf(rec.min)) {
      showToast(`需突破至【${REALMS[rec.min].name}期】方可炼制【${rec.name}】！`);
      return false;
    }
    const sb = getSanctumBonuses(game);
    let stoneCost = 0;
    if (rec.isTaixuSpecial) {
      stoneCost = sb.cauldronFreeFee ? 0 : (rec.baseStoneFee || 20);
      for (const [mk, req] of Object.entries(rec.inputs || {})) {
        if ((game.inventory[mk] || 0) < req) {
          showToast(`缺少【${(ITEMS[mk] && ITEMS[mk].name) || mk}】（需 ${req}，当前 ${Math.floor(num(game.inventory[mk], 0))}），可点右侧补料直达坊市！`);
          return false;
        }
      }
      if ((game.stones || 0) < stoneCost) {
        showToast(`炉火灵石不足（需 ${stoneCost} 石，将主灵脉引流至丹鼎可免炉火费）`);
        return false;
      }
      game.stones -= stoneCost;
      for (const [mk, req] of Object.entries(rec.inputs || {})) {
        game.inventory[mk] = Math.max(0, (game.inventory[mk] || 0) - req);
      }
    } else {
      const bd = computeRecipeCostBreakdown(game, rec);
      if (game.stones < bd.totalStoneCost) {
        showToast(`灵石不足（共需 ${bd.totalStoneCost} 灵石）`);
        return false;
      }
      if (bd.hasMissing) {
        openAlchemyBuyConfirmModal(rec.id, "quick");
        return false;
      }
      stoneCost = bd.totalStoneCost;
      game.stones -= stoneCost;
      Object.entries(rec.inputs || {}).forEach(([k, req]) => {
        game.inventory[k] = Math.max(0, (game.inventory[k] || 0) - req);
      });
    }

    const savedCat = craftMinigame.catalystId || "lotus_dew";
    resetTaixuCraftState("alchemy");
    craftMinigame.recipeId = rec.id;
    craftMinigame.catalystId = savedCat;
    craftMinigame.thermalRunning = true;
    craftMinigame.temp = 28;
    craftMinigame.tempVel = 4;
    craftMinigame.tempHistory = [{ t: 0, temp: 28 }];
    craftMinigame.lastJudge = `【${rec.name}】投料入鼎（${getSelectedTaixuCatalyst().name}）！按住武火升温，二阶 Q 泄压，三阶 E 鼓风！`;
    Sound.drum(0.16);
    saveGame();
    updateHud();
    if (typeof openSanctumWorkbench === "function" && v6CurrentWorkbench && v6CurrentWorkbench.zone === "craft_wing") {
      openSanctumWorkbench("craft_wing", "alchemy");
    } else {
      refreshTaixuCraftPanelUi();
    }
    return true;
  }

  function finalizeTaixuAlchemyRun() {
    if (!game || craftMinigame.thermalDone) return;
    craftMinigame.thermalRunning = false;
    craftMinigame.thermalDone = true;
    craftMinigame.heatHeld = false;
    craftMinigame.heatToggle = false;
    craftMinigame.surgeActive = false;
    craftMinigame.dipActive = false;
    const cat = getSelectedTaixuCatalyst();
    const rec = getUnifiedAlchemyRecipe(craftMinigame.recipeId);
    const outIt = ITEMS[rec.output] || { name: rec.name };
    const passedPhases = TAIXU_THERMAL_PHASES.reduce((acc, ph, idx) => acc + ((craftMinigame.phaseInBand[idx] || 0) >= ph.req ? 1 : 0), 0);
    craftMinigame.perfectCount = passedPhases;
    const climaxTriggered = passedPhases >= 2;
    const isMaster = passedPhases === 3;
    const pc = ensurePrimordialCrafts(game);
    pc.pillBatches += 1;
    game.immortalPills = (game.immortalPills || 0) + 1;
    unlockAchievement("ach_pill");

    const baseOut = hasLaw(game, "nine_pill") ? 2 : 1;
    let produced = 0;
    let hpGrantAmt = 8;
    let extraNote = "";
    if (rec.isTaixuSpecial) {
      produced = isMaster ? 2 : 1;
      hpGrantAmt = isMaster ? 45 : climaxTriggered ? 36 : 20;
      game.inventory.healing_pill = (game.inventory.healing_pill || 0) + produced;
    } else {
      produced = isMaster ? (baseOut * 2 + 1) : climaxTriggered ? (baseOut * 2) : baseOut;
      hpGrantAmt = isMaster ? 45 : climaxTriggered ? 24 : 8;
      game.inventory[rec.output] = (game.inventory[rec.output] || 0) + produced;
      if (climaxTriggered && getSanctumLevel(game, "cauldron") >= 4) {
        game.inventory.healing_pill = (game.inventory.healing_pill || 0) + 1;
        extraNote += " · 丹鼎Lv.4赠回春丹×1";
      }
    }
    if (isMaster && cat.bonusPill) {
      game.inventory.healing_pill = (game.inventory.healing_pill || 0) + 1;
      extraNote += " · 赤阳火引赠回春丹×1";
    }
    const hpRes = grantPermanentStatBonus(game, { hp: hpGrantAmt, source: "alchemy" });
    const capNote = hpRes.hpCapped ? `（本境丹体气血已满 ${hpRes.pg.alchemyHp}/${hpRes.caps.alchemyHp}）` : "";
    if (canRefillGourdInAlchemyDrawer()) refillImmortalGourd();
    const craftAge = advanceLifespanMonths(Math.max(1, Math.floor(num(rec.months, 3))), "taixu_alchemy");
    const ageTxt = craftAge && craftAge.aged > 0 ? ` · 耗寿 ${craftAge.aged} 月` : "";

    let awokeAcolyte = false;
    if (climaxTriggered && (rec.isTaixuSpecial || rankOf(game.realm) >= rankOf("qi")) && !pc.goldenAcolyte) {
      pc.goldenAcolyte = true;
      awokeAcolyte = true;
    }

    if (isMaster) {
      Sound.fanfare();
      Sound.thunderCrack();
      arena.skyBolts.push({ x: arena.player.x, y: arena.player.y, t: 0, color: "#ffe28a" });
      craftMinigame.lastJudge = `★ 九色丹雷极品（3/3 段）！成【${outIt.name}】×${produced} · 永久气血 +${hpRes.grantedHp}${extraNote}${awokeAcolyte ? " · 觉醒【金甲丹童护法】" : ""}${capNote}${ageTxt}`;
      showToast(craftMinigame.lastJudge);
      captureBattleHighlightFrame("九色丹雷", `紫微控温·${outIt.name}×${produced}`, hpRes.grantedHp || 45, 3);
    } else if (climaxTriggered) {
      Sound.fanfare();
      craftMinigame.lastJudge = `✦ 云纹上品（${passedPhases}/3 段）！双倍成丹【${outIt.name}】×${produced} · 永久气血 +${hpRes.grantedHp}${extraNote}${awokeAcolyte ? " · 觉醒【金甲丹童护法】" : ""}${capNote}${ageTxt}`;
      showToast(craftMinigame.lastJudge);
    } else {
      Sound.qiOrb(4);
      craftMinigame.lastJudge = `凡成保底（${passedPhases}/3 段）：成【${outIt.name}】×${produced} · 永久气血 +${hpRes.grantedHp}${capNote}${ageTxt}（药材零损，≥2段可得双丹）`;
      showToast(craftMinigame.lastJudge);
    }
    craftMinigame.flareT = 1.0;
    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28;
      craftMinigame.sparks.push({ x: 162, y: 120, vx: Math.cos(a) * (2 + Math.random() * 4.5), vy: Math.sin(a) * (2 + Math.random() * 4.5), life: 0.75, col: isMaster ? "#ffe28a" : "#70ffe6" });
    }
    saveGame();
    updateHud();
    refreshTaixuCraftPanelUi();
  }

  function finalizeTiangongForgeRun(quenchPerfect = false) {
    if (!game || craftMinigame.forgeDone) return null;
    craftMinigame.forgePhase = "done";
    craftMinigame.forgeDone = true;
    craftMinigame.forgeActive = false;
    const allZero = craftMinigame.billet.every(v => v === 0);
    const zeroCount = craftMinigame.billet.filter(v => v === 0).length;
    const severeOver = craftMinigame.billet.some(v => v < -1);
    const climaxTriggered = (zeroCount >= 2 && !severeOver) || (zeroCount >= 1 && !severeOver && quenchPerfect);
    craftMinigame.perfectCount = zeroCount;
    const pc = ensurePrimordialCrafts(game);
    pc.forgedBlades += 1;
    const atkRes = grantPermanentStatBonus(game, { atk: climaxTriggered ? 26 : 12, source: "alchemy" });
    const capNote = atkRes.atkCapped ? `（本境百工剑攻已满 ${atkRes.pg.alchemyAtk}/${atkRes.caps.alchemyAtk}）` : "";
    const craftAge = advanceLifespanMonths(3, "taixu_forge");
    const ageTxt = craftAge && craftAge.aged > 0 ? ` · 耗寿 ${craftAge.aged} 月` : "";
    if (quenchPerfect) {
      game.dao.edge = (game.dao.edge || 10) + 1;
    }
    const tgt = getUnifiedAnvilTargetItem();
    const tgtWeapon = (tgt && tgt.item && tgt.item.slot === "weapon") ? tgt.item : (game.equippedGear && game.equippedGear.weapon);
    if (climaxTriggered) {
      pc.voidSwordRift = true;
      let weaponNote = "";
      if (tgtWeapon) {
        tgtWeapon.rarity = Math.max(4, rarityNum(tgtWeapon.rarity));
        const prevLvl = Math.max(0, Math.floor(num(tgtWeapon.lvl, 0)));
        if (prevLvl < 10) {
          tgtWeapon.lvl = prevLvl + 1;
          weaponNote += `·免费强化+${tgtWeapon.lvl}`;
        }
        if (!tgtWeapon.taixuForged) {
          tgtWeapon.atk = (tgtWeapon.atk || 20) + 18;
          tgtWeapon.taixuForged = true;
          weaponNote = `【${tgtWeapon.name}】天工开锋(攻+18${weaponNote})`;
        } else {
          weaponNote = `【${tgtWeapon.name}】精锻重淬(${weaponNote || "锋芒精进"})`;
        }
        if (!tgtWeapon.name.startsWith("鸿蒙·")) {
          tgtWeapon.name = "鸿蒙·" + tgtWeapon.name.replace(/^[^·]+·/, "");
        }
      }
      syncFlyingSwords();
      Sound.fanfare();
      craftMinigame.lastJudge = `${allZero ? "★ 三段归零 · 神工天成！" : `✦ 上品淬成（${zeroCount}/3 归零${quenchPerfect ? " · 完美淬锋" : ""}）！`}${weaponNote} · 百炼永久攻 +${atkRes.grantedAtk}${quenchPerfect ? " · 锋芒+1" : ""}${capNote}，觉醒【太初裂空剑痕】${ageTxt}！`;
      showToast(craftMinigame.lastJudge);
      captureBattleHighlightFrame("神工天成", "天工开锋·太初裂空剑痕", 26, 3);
    } else {
      Sound.qiOrb(3);
      craftMinigame.lastJudge = `剑坯淬定 [${craftMinigame.billet.join("/")}]：百炼永久攻 +${atkRes.grantedAtk}${capNote}${ageTxt}（≥2 段归 0 且无重过锻可唤醒【天工开锋】）。`;
      showToast(`天工淬剑完成：百炼剑攻 +${atkRes.grantedAtk}`);
    }
    saveGame();
    updateHud();
    refreshTaixuCraftPanelUi();
    return { isPerfect: allZero, strikes: craftMinigame.strikes, climaxTriggered, crafts: pc };
  }

  function executeTiangongQuench() {
    if (!game || !craftMinigame.open || craftMinigame.mode !== "forge" || craftMinigame.forgePhase !== "quench") return null;
    const qp = craftMinigame.quenchPos || 0.5;
    const perfect = qp >= 0.36 && qp <= 0.64;
    craftMinigame.quenchFlash = 1.0;
    Sound.skyLeapWhoosh();
    Sound.clang(perfect ? 1.55 : 1.1, 0.14);
    for (let i = 0; i < 20; i++) {
      craftMinigame.steamPlumes.push({
        x: 492 + (Math.random() - 0.5) * 76,
        y: 162 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 32,
        vy: -28 - Math.random() * 48,
        r: 10 + Math.random() * 14,
        life: 0.9,
        col: perfect ? "#80ffea" : "#d4ebe8"
      });
    }
    return finalizeTiangongForgeRun(perfect);
  }

  function strikeTaixuCraftMinigame(forcePerfect = false) {
    if (!game || !craftMinigame.open) return null;
    if (!guardNotPracticeMode("太虚百工")) return null;
    if (!guardNotInTribulation("太虚百工")) return null;

    if (craftMinigame.mode === "alchemy") {
      if (forcePerfect) {
        craftMinigame.phaseInBand = [2.4, 2.4, 2.4];
        finalizeTaixuAlchemyRun();
        return { isPerfect: true, strikes: 3, climaxTriggered: true, crafts: ensurePrimordialCrafts(game) };
      }
      if (!craftMinigame.thermalRunning) {
        startTaixuThermalAlchemy();
        return { started: true };
      }
      craftMinigame.heatToggle = !craftMinigame.heatToggle;
      refreshTaixuCraftPanelUi();
      return { heatToggle: craftMinigame.heatToggle };
    }

    // Tiangong 3-Blow Molten Blade Forging + Water Quench
    if (craftMinigame.forgePhase === "quench") {
      return executeTiangongQuench();
    }
    if (craftMinigame.forgeDone) {
      resetTaixuCraftState("forge");
      refreshTaixuCraftPanelUi();
      return { reset: true };
    }
    const billet = craftMinigame.billet || [1, 2, 2];
    const segIdx = craftMinigame.forgeSelSeg;
    if (forcePerfect) {
      craftMinigame.billet = [0, 0, 0];
      craftMinigame.strikes = 3;
      return finalizeTiangongForgeRun(true);
    }
    if (billet[segIdx] <= 0) {
      showToast("该剑段余厚已归 0，请改选其余余厚 > 0 的剑段落锤");
      return null;
    }
    const prev = computeForgeBlowPreview(billet, segIdx, craftMinigame.forgePower, craftMinigame.forgeSpreadDir);
    craftMinigame.billet = prev.next;
    craftMinigame.strikes += 1;
    craftMinigame.hammerAnim = 1.0;
    craftMinigame.hammerSeg = segIdx;
    craftMinigame.anvilShake = craftMinigame.forgePower === "heavy" ? 7 : 3.5;
    craftMinigame.flareT = 1.0;
    const sx = 158 + segIdx * 142;
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI * Math.random();
      const spd = 2.4 + Math.random() * 5.8;
      craftMinigame.sparks.push({ x: sx, y: 122, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.4, life: 0.68, col: prev.overforged ? "#ff6b6b" : "#ffe28a" });
    }
    Sound.clang(craftMinigame.forgePower === "heavy" ? 0.90 : 1.38, 0.16);
    Sound.bianzhong(659.25 + segIdx * 85, 0.08);
    const nextPos = craftMinigame.billet.findIndex(v => v > 0);
    if (nextPos >= 0) craftMinigame.forgeSelSeg = nextPos;

    const maxBlows = craftMinigame.maxStrikes || getTiangongForgeMaxBlows();
    const allZero = craftMinigame.billet.every(v => v === 0);
    const shapingDone = allZero || craftMinigame.strikes >= maxBlows || craftMinigame.billet.every(v => v <= 0);
    if (shapingDone) {
      craftMinigame.forgePhase = "quench";
      craftMinigame.quenchPos = 0.12;
      craftMinigame.quenchDir = 1;
      craftMinigame.lastJudge = `锻形已成 [${craftMinigame.billet.join(" / ")}]！趁剑身炽红点击【入水淬锋】收剑！`;
    } else {
      craftMinigame.lastJudge = `第 ${craftMinigame.strikes} 锤落定，余厚 [${craftMinigame.billet.join(" / ")}]，尚余 ${maxBlows - craftMinigame.strikes} 锤。`;
    }
    refreshTaixuCraftPanelUi();
    return { isPerfect: allZero, strikes: craftMinigame.strikes, phase: craftMinigame.forgePhase };
  }

  function renderCraftMinigameCanvas(dt) {
    const cv = document.getElementById("craft-minigame-canvas");
    const bd = document.getElementById("modal-backdrop");
    if (!cv || !bd || !bd.classList.contains("open")) {
      craftMinigame.open = false;
      craftMinigame.thermalRunning = false;
      craftMinigame.heatHeld = false;
      return;
    }
    const c = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    craftMinigame.flareT = Math.max(0, (craftMinigame.flareT || 0) - stepDt * 2.2);
    if ((craftMinigame.hammerAnim || 0) > 0) craftMinigame.hammerAnim = Math.max(0, craftMinigame.hammerAnim - stepDt * 3.4);
    if ((craftMinigame.anvilShake || 0) > 0) craftMinigame.anvilShake = Math.max(0, craftMinigame.anvilShake - stepDt * 26);
    if ((craftMinigame.ventCd || 0) > 0) craftMinigame.ventCd = Math.max(0, craftMinigame.ventCd - stepDt);
    if ((craftMinigame.ventFlash || 0) > 0) craftMinigame.ventFlash = Math.max(0, craftMinigame.ventFlash - stepDt * 2.2);
    if ((craftMinigame.bellowsCd || 0) > 0) craftMinigame.bellowsCd = Math.max(0, craftMinigame.bellowsCd - stepDt);
    if ((craftMinigame.bellowsFlash || 0) > 0) craftMinigame.bellowsFlash = Math.max(0, craftMinigame.bellowsFlash - stepDt * 2.2);
    if ((craftMinigame.quenchFlash || 0) > 0) craftMinigame.quenchFlash = Math.max(0, craftMinigame.quenchFlash - stepDt * 1.8);

    // Step continuous thermal simulation + Phase 2 Pressure Surge (Q Vent) + Phase 3 Flame Dip (E Bellows)
    if (craftMinigame.mode === "alchemy" && craftMinigame.thermalRunning && !craftMinigame.thermalDone) {
      const cat = getSelectedTaixuCatalyst();
      const sb = game ? getSanctumBonuses(game) : { cauldronBandBonus: 0 };
      const halfBand = ((cat.bandBonus || 0) + (sb.cauldronBandBonus || 0)) * 0.5;
      const firing = Boolean(craftMinigame.heatHeld || craftMinigame.heatToggle);

      const prevEl = craftMinigame.thermalElapsed;
      craftMinigame.thermalElapsed += stepDt;
      if (prevEl < 5.3 && craftMinigame.thermalElapsed >= 5.3) {
        craftMinigame.surgeActive = true;
        craftMinigame.surgeTimer = 1.8;
        Sound.drum(0.12);
      }
      if (prevEl < 8.9 && craftMinigame.thermalElapsed >= 8.9) {
        craftMinigame.dipActive = true;
        craftMinigame.dipTimer = 1.8;
        Sound.pluck(261.63, 0.14, 0.05, "triangle");
      }
      if (craftMinigame.surgeActive) {
        craftMinigame.surgeTimer -= stepDt;
        if (craftMinigame.surgeTimer <= 0) craftMinigame.surgeActive = false;
      }
      if (craftMinigame.dipActive) {
        craftMinigame.dipTimer -= stepDt;
        if (craftMinigame.dipTimer <= 0) craftMinigame.dipActive = false;
      }

      const surgeRate = craftMinigame.surgeActive ? 17.0 : 0;
      const dipRate = craftMinigame.dipActive ? -16.5 : 0;
      const targetRate = (firing ? 16.5 * (cat.heatMult || 1) : -10.5) + surgeRate + dipRate;
      const alpha = 1 - Math.exp(-stepDt / 0.19);
      craftMinigame.tempVel += (targetRate - craftMinigame.tempVel) * alpha;
      craftMinigame.temp = Math.max(0, Math.min(100, craftMinigame.temp + craftMinigame.tempVel * stepDt));

      const phaseIdx = Math.min(2, Math.floor(craftMinigame.thermalElapsed / 4.0));
      const phaseLocalT = craftMinigame.thermalElapsed - phaseIdx * 4.0;
      const ph = TAIXU_THERMAL_PHASES[phaseIdx];
      const lo = ph.min - halfBand, hi = ph.max + halfBand;
      const inBand = craftMinigame.temp >= lo && craftMinigame.temp <= hi;
      if (phaseLocalT >= ph.grace && inBand) {
        craftMinigame.phaseInBand[phaseIdx] = Math.min(3.0, (craftMinigame.phaseInBand[phaseIdx] || 0) + stepDt * (cat.rateMult || 1));
      }
      if (Math.random() < (craftMinigame.surgeActive ? 0.55 : 0.22)) {
        craftMinigame.steamPlumes.push({
          x: 158 + (Math.random() - 0.5) * 34,
          y: 92,
          vx: (Math.random() - 0.5) * 16,
          vy: -18 - Math.random() * 24 - (craftMinigame.temp / 100) * 26,
          r: 6 + Math.random() * 10,
          life: 0.75,
          col: craftMinigame.surgeActive ? "#ffb870" : craftMinigame.dipActive ? "#9ec4ff" : inBand ? "#80ffea" : "#d0e4e0"
        });
      }
      const numEl = document.getElementById("lbl-thermal-numeric");
      if (numEl) {
        numEl.innerHTML = `
          <span>当前：<b>${ph.name} (${Math.round(lo)}–${Math.round(hi)}°)</b></span>
          <span style="color:${craftMinigame.surgeActive ? "#ff8b6b" : craftMinigame.dipActive ? "#8ec5ff" : inBand ? "#70ffe6" : "#ffd166"};">炉温：<b>${Math.round(craftMinigame.temp)}°</b>${craftMinigame.surgeActive ? " ⚠鼎压过盛(按Q泄压)" : craftMinigame.dipActive ? " ❄灵火欲熄(按E鼓风)" : inBand ? " ✓稳温" : ""}</span>
          <span>温鼎：<b>${((craftMinigame.phaseInBand && craftMinigame.phaseInBand[0]) || 0).toFixed(1)}/1.8s</b></span>
          <span>凝液：<b>${((craftMinigame.phaseInBand && craftMinigame.phaseInBand[1]) || 0).toFixed(1)}/1.8s</b></span>
          <span>收火：<b>${((craftMinigame.phaseInBand && craftMinigame.phaseInBand[2]) || 0).toFixed(1)}/1.8s</b></span>
        `;
      }
      const ventBtn = document.getElementById("btn-craft-vent");
      if (ventBtn) {
        ventBtn.disabled = (craftMinigame.ventCd || 0) > 0;
        ventBtn.textContent = (craftMinigame.ventCd || 0) > 0
          ? `泄压回气 (${craftMinigame.ventCd.toFixed(1)}s)`
          : craftMinigame.surgeActive ? "⚡ 立即启盖泄压 (Q)" : "启盖泄压 -14° (Q)";
      }
      const belBtn = document.getElementById("btn-craft-bellows");
      if (belBtn) {
        belBtn.disabled = (craftMinigame.bellowsCd || 0) > 0;
        belBtn.textContent = (craftMinigame.bellowsCd || 0) > 0
          ? `鼓风回气 (${craftMinigame.bellowsCd.toFixed(1)}s)`
          : craftMinigame.dipActive ? "🔥 猛扇风箱续火 (E)" : "拉动风箱 +16° (E)";
      }
      if (craftMinigame.thermalElapsed >= 12.0) {
        finalizeTaixuAlchemyRun();
        return;
      }
    }

    // Step quench slider oscillation when forging reaches water quench phase
    if (craftMinigame.mode === "forge" && craftMinigame.forgePhase === "quench") {
      craftMinigame.quenchPos += craftMinigame.quenchDir * stepDt * 1.15;
      if (craftMinigame.quenchPos >= 0.96) { craftMinigame.quenchPos = 0.96; craftMinigame.quenchDir = -1; }
      if (craftMinigame.quenchPos <= 0.04) { craftMinigame.quenchPos = 0.04; craftMinigame.quenchDir = 1; }
    }

    c.save();
    if (craftMinigame.anvilShake > 0.2) {
      c.translate((Math.random() - 0.5) * craftMinigame.anvilShake, (Math.random() - 0.5) * craftMinigame.anvilShake * 0.7);
    }
    c.clearRect(-10, -10, W + 20, H + 20);
    const bgKey = craftMinigame.mode === "alchemy" ? "ui_workbench_taixu_furnace" : "ui_workbench_tiangong_anvil";
    const bgImg = IMG_CACHE[bgKey];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      c.drawImage(bgImg, 0, 0, W, H);
      c.fillStyle = craftMinigame.mode === "alchemy" ? "rgba(5, 13, 20, 0.28)" : "rgba(5, 12, 18, 0.34)";
      c.fillRect(0, 0, W, H);
    } else {
      c.fillStyle = "#08141c";
      c.fillRect(0, 0, W, H);
    }

    if (craftMinigame.mode === "alchemy") {
      const cat = getSelectedTaixuCatalyst();
      const sb = game ? getSanctumBonuses(game) : { cauldronBandBonus: 0 };
      const halfBand = ((cat.bandBonus || 0) + (sb.cauldronBandBonus || 0)) * 0.5;
      const heatNorm = Math.max(0, Math.min(1, (craftMinigame.temp || 26) / 100));
      const phaseIdx = Math.min(2, Math.floor((craftMinigame.thermalElapsed || 0) / 4.0));
      const ph = TAIXU_THERMAL_PHASES[phaseIdx];
      const lo = ph.min - halfBand, hi = ph.max + halfBand;
      const inBand = craftMinigame.temp >= lo && craftMinigame.temp <= hi;

      // 1. Dynamic Hearth Flame inside the painted bronze furnace mouth (x~158, y~164)
      c.save();
      c.globalCompositeOperation = "screen";
      const fR = 44 + heatNorm * 52 + (craftMinigame.surgeActive ? 14 : 0);
      const fGrad = c.createRadialGradient(158, 166, 6, 158, 162, fR);
      fGrad.addColorStop(0, craftMinigame.surgeActive ? "rgba(255, 120, 90, 0.95)" : heatNorm > 0.65 ? "rgba(255, 224, 150, 0.90)" : "rgba(255, 170, 76, 0.72)");
      fGrad.addColorStop(0.55, heatNorm > 0.72 ? "rgba(255, 84, 62, 0.45)" : "rgba(232, 134, 58, 0.32)");
      fGrad.addColorStop(1, "rgba(255, 120, 40, 0)");
      c.fillStyle = fGrad;
      c.beginPath(); c.arc(158, 164, fR, 0, Math.PI * 2); c.fill();
      c.restore();

      // 2. Painterly Vertical Brass Fire-Gauge Column beside cauldron (NO Excel chart!)
      const colX = 336, colY = 26, colW = 36, colH = 192;
      c.fillStyle = "rgba(7, 17, 25, 0.86)";
      c.strokeStyle = "rgba(226, 195, 147, 0.55)";
      c.lineWidth = 1.6;
      c.beginPath(); c.roundRect(colX, colY, colW, colH, 10); c.fill(); c.stroke();

      // Target temperature emerald band on the brass column
      const bandTop = colY + (1 - hi / 100) * colH;
      const bandBot = colY + (1 - lo / 100) * colH;
      c.fillStyle = inBand ? "rgba(112, 255, 230, 0.42)" : "rgba(248, 227, 172, 0.25)";
      c.fillRect(colX + 3, bandTop, colW - 6, bandBot - bandTop);
      c.strokeStyle = inBand ? "#70ffe6" : "#ffe28a";
      c.lineWidth = 1.6;
      c.strokeRect(colX + 3, bandTop, colW - 6, bandBot - bandTop);

      // Rising molten mercury / fire fill inside column
      const fillH = Math.max(6, heatNorm * (colH - 6));
      const mGrad = c.createLinearGradient(colX, colY + colH, colX, colY);
      mGrad.addColorStop(0, "#389c90");
      mGrad.addColorStop(0.5, "#f5b858");
      mGrad.addColorStop(1, "#ff5b52");
      c.fillStyle = mGrad;
      c.beginPath(); c.roundRect(colX + 10, colY + colH - 3 - fillH, colW - 20, fillH, 6); c.fill();

      // Glowing temperature marker needle
      const curY = colY + (1 - heatNorm) * colH;
      c.fillStyle = "#fff8dc";
      c.beginPath();
      c.moveTo(colX - 8, curY); c.lineTo(colX + 2, curY - 5); c.lineTo(colX + 2, curY + 5); c.closePath();
      c.fill();
      c.fillStyle = inBand ? "#70ffe6" : "#ffe89e";
      c.font = "bold 11.5px sans-serif";
      c.textAlign = "right";
      c.fillText(`${Math.round(craftMinigame.temp)}°`, colX - 11, curY + 4);

      // 3. Right-hand 3 Jade Seal Medallions (`温鼎` / `凝液` / `收火`) + Pressure Alert
      const panelX = 394, panelW = 190;
      c.fillStyle = "rgba(7, 17, 25, 0.84)";
      c.strokeStyle = "rgba(226, 195, 147, 0.36)";
      c.lineWidth = 1.2;
      c.beginPath(); c.roundRect(panelX, 24, panelW, 196, 8); c.fill(); c.stroke();

      c.fillStyle = "#ffe89e";
      c.font = 'bold 12.5px "Songti SC", "STSong", serif';
      c.textAlign = "left";
      c.fillText("三阶丹火印", panelX + 12, 45);

      TAIXU_THERMAL_PHASES.forEach((pItem, idx) => {
        const y0 = 60 + idx * 46;
        const held = (craftMinigame.phaseInBand && craftMinigame.phaseInBand[idx]) || 0;
        const ratio = Math.min(1, held / pItem.req);
        const passed = ratio >= 1;
        const activeNow = craftMinigame.thermalRunning && phaseIdx === idx;
        c.fillStyle = activeNow ? "rgba(24, 62, 74, 0.72)" : "rgba(10, 24, 34, 0.60)";
        c.strokeStyle = passed ? "#70ffe6" : activeNow ? "#ffe28a" : "rgba(226,195,147,0.22)";
        c.lineWidth = activeNow || passed ? 1.5 : 1;
        c.beginPath(); c.roundRect(panelX + 10, y0, panelW - 20, 38, 6); c.fill(); c.stroke();

        c.fillStyle = passed ? "#70ffe6" : activeNow ? "#fff5d6" : "#9dbab4";
        c.font = 'bold 11.5px "Songti SC", "STSong", serif';
        c.fillText(`${pItem.name.slice(3)} (${Math.round(pItem.min - halfBand)}-${Math.round(pItem.max + halfBand)}°)`, panelX + 18, y0 + 16);
        c.textAlign = "right";
        c.fillText(passed ? "✓成" : `${held.toFixed(1)}s`, panelX + panelW - 18, y0 + 16);
        c.textAlign = "left";

        // Progress filament
        c.fillStyle = "rgba(255,255,255,0.12)";
        c.beginPath(); c.roundRect(panelX + 18, y0 + 24, panelW - 36, 6, 3); c.fill();
        c.fillStyle = passed ? "#70ffe6" : pItem.col;
        c.beginPath(); c.roundRect(panelX + 18, y0 + 24, Math.max(2, (panelW - 36) * ratio), 6, 3); c.fill();
      });

      if (craftMinigame.surgeActive) {
        c.fillStyle = "rgba(182, 48, 36, 0.92)";
        c.beginPath(); c.roundRect(panelX + 10, 196, panelW - 20, 20, 4); c.fill();
        c.fillStyle = "#fff5d6";
        c.font = "bold 10.5px sans-serif";
        c.textAlign = "center";
        c.fillText("⚠ 鼎压过盛！按 Q 启盖泄压", panelX + panelW * 0.5, 210);
      } else if (craftMinigame.dipActive) {
        c.fillStyle = "rgba(28, 76, 140, 0.92)";
        c.beginPath(); c.roundRect(panelX + 10, 196, panelW - 20, 20, 4); c.fill();
        c.fillStyle = "#d6f2ff";
        c.font = "bold 10.5px sans-serif";
        c.textAlign = "center";
        c.fillText("❄ 灵火欲熄！按 E 猛扇风箱", panelX + panelW * 0.5, 210);
      }
    } else {
      // ==================== V7.2 TIANGONG REAL PAINTED JIAN BLADE FORGING STAGE ====================
      const billet = craftMinigame.billet || [1, 2, 2];
      const isIdleDisplay = !craftMinigame.forgeActive && craftMinigame.forgePhase === "idle";
      const tgt = getUnifiedAnvilTargetItem();
      const tgtItem = tgt && tgt.item;
      const bladeY = 124;
      const bladeSheet = IMG_CACHE.ui_forge_blades_sheet;
      const hasBladeSheet = Boolean(bladeSheet && bladeSheet.complete && bladeSheet.naturalWidth > 0);

      if (isIdleDisplay) {
        // Showcase the currently mounted weapon/gear on the anvil with its painted Jian silhouette & tier aura!
        const rIdx = tgtItem ? rarityNum(tgtItem.rarity) : 0;
        const rCol = (RARITIES[rIdx] || RARITIES[0]).color;
        const isForged = Boolean(tgtItem && tgtItem.taixuForged);
        const stageRow = isForged || rIdx >= 4 ? 2 : rIdx >= 2 ? 1 : 0;
        c.save();
        c.globalCompositeOperation = "screen";
        const auraG = c.createRadialGradient(W * 0.5, bladeY, 16, W * 0.5, bladeY, 195);
        auraG.addColorStop(0, rCol + "55");
        auraG.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = auraG;
        c.beginPath(); c.ellipse(W * 0.5, bladeY, 220, 74, 0, 0, Math.PI * 2); c.fill();
        c.restore();

        if (hasBladeSheet && (!tgtItem || tgtItem.slot === "weapon")) {
          const shW = bladeSheet.naturalWidth, shH = bladeSheet.naturalHeight / 3;
          c.drawImage(bladeSheet, 0, stageRow * shH, shW, shH, 54, bladeY - 46, W - 108, 92);
        } else if (tgtItem && hasOwn(IMG_CACHE, tgtItem.art) && IMG_CACHE[tgtItem.art].complete) {
          c.drawImage(IMG_CACHE[tgtItem.art], W * 0.5 - 52, bladeY - 52, 104, 104);
        }

        // Top nameplate pill for mounted item
        c.fillStyle = "rgba(6, 15, 22, 0.84)";
        c.strokeStyle = rCol;
        c.lineWidth = 1.4;
        c.beginPath(); c.roundRect(14, 12, W - 28, 30, 6); c.fill(); c.stroke();
        c.fillStyle = rCol;
        c.font = 'bold 12.5px "Songti SC", "STSong", serif';
        c.textAlign = "left";
        const lvTxt = tgtItem && tgtItem.lvl > 0 ? ` +${tgtItem.lvl}` : "";
        c.fillText(tgtItem ? `铁砧在锻：【${tgtItem.name}${lvTxt}】${isForged ? " ★天工开锋" : ""}` : "请在下方点选一件装备放上铁砧", 24, 31);
        c.textAlign = "right";
        c.fillStyle = "#9de8dc";
        c.font = "11px sans-serif";
        c.fillText(tgtItem ? formatGearStats(tgtItem) : "", W - 24, 31);
      } else {
        // Live 3-blow molten blade shaping + quench using real painted 3-stage sword art!
        const prev = computeForgeBlowPreview(billet, craftMinigame.forgeSelSeg, craftMinigame.forgePower, craftMinigame.forgeSpreadDir);
        const segRanges = [
          { idx: 0, x0: 112, x1: 244, cx: 178 },
          { idx: 1, x0: 244, x1: 382, cx: 313 },
          { idx: 2, x0: 382, x1: 520, cx: 451 }
        ];
        const zeroCnt = billet.filter(v => v === 0).length;
        const stageRow = craftMinigame.forgeDone ? 2 : (craftMinigame.forgePhase === "quench" || zeroCnt >= 2) ? 1 : 0;

        if (hasBladeSheet) {
          const shW = bladeSheet.naturalWidth, shH = bladeSheet.naturalHeight / 3;
          c.drawImage(bladeSheet, 0, stageRow * shH, shW, shH, 42, bladeY - 48, W - 84, 96);
        }

        // Overlay glowing thickness bulge indicators & clickable segment frames over the painted sword!
        segRanges.forEach(sg => {
          const val = billet[sg.idx];
          const halfH = Math.max(8, 12 + Math.max(0, val) * 7);
          const isSel = craftMinigame.forgePhase === "shape" && !craftMinigame.forgeDone && craftMinigame.forgeSelSeg === sg.idx;
          const isFlat = val === 0;
          const isOver = val < 0;

          if (!craftMinigame.forgeDone) {
            c.fillStyle = isOver ? "rgba(255, 76, 76, 0.34)" : isFlat ? "rgba(112, 255, 230, 0.16)" : `rgba(255, 160, 62, ${0.18 + Math.min(0.32, val * 0.08)})`;
            c.strokeStyle = isSel ? "#fff6cc" : isOver ? "#ff6b6b" : isFlat ? "rgba(112,255,230,0.72)" : "rgba(255, 214, 130, 0.48)";
            c.lineWidth = isSel ? 2.4 : 1.2;
            c.beginPath(); c.roundRect(sg.x0 + 2, bladeY - halfH, sg.x1 - sg.x0 - 4, halfH * 2, 6); c.fill(); c.stroke();

            if (craftMinigame.forgePhase === "shape" && prev.delta[sg.idx] !== 0) {
              const pHalf = Math.max(6, 12 + Math.max(0, prev.next[sg.idx]) * 7);
              c.strokeStyle = prev.next[sg.idx] < 0 ? "#ff5252" : "#70ffe6";
              c.lineWidth = 2;
              c.setLineDash([4, 3]);
              c.strokeRect(sg.x0 + 5, bladeY - pHalf, sg.x1 - sg.x0 - 10, pHalf * 2);
              c.setLineDash([]);
            }
          }

          c.fillStyle = "rgba(6, 15, 22, 0.86)";
          c.beginPath(); c.roundRect(sg.cx - 50, bladeY + 46, 100, 24, 5); c.fill();
          c.fillStyle = isOver ? "#ff8b8b" : isFlat ? "#70ffe6" : "#ffe89e";
          c.font = 'bold 11.5px "Songti SC", "STSong", serif';
          c.textAlign = "center";
          c.fillText(`${TIANGONG_SEG_NAMES[sg.idx]} · ${val === 0 ? "已平" : val < 0 ? `过锻${val}` : `余厚${val}`}`, sg.cx, bladeY + 62);
        });

        if (craftMinigame.forgePhase === "shape" && !craftMinigame.forgeDone && craftMinigame.forgePower === "heavy") {
          const sIdx = craftMinigame.forgeSelSeg;
          const tIdx = sIdx === 0 ? 1 : sIdx === 2 ? 1 : (craftMinigame.forgeSpreadDir > 0 ? 2 : 0);
          const xFrom = segRanges[sIdx].cx, xTo = segRanges[tIdx].cx;
          c.strokeStyle = "#ffe28a";
          c.lineWidth = 2;
          c.beginPath(); c.moveTo(xFrom, bladeY - 46); c.quadraticCurveTo((xFrom + xTo) * 0.5, bladeY - 64, xTo, bladeY - 46); c.stroke();
          c.fillStyle = "#ffe28a";
          c.font = "10.5px sans-serif";
          c.textAlign = "center";
          c.fillText("余力传压 -1", (xFrom + xTo) * 0.5, bladeY - 62);
        }

        const hImg = IMG_CACHE.ui_forge_hammer_head;
        if (hImg && hImg.complete && hImg.naturalWidth > 0 && craftMinigame.forgePhase === "shape" && !craftMinigame.forgeDone) {
          const hx = segRanges[craftMinigame.hammerAnim > 0 ? craftMinigame.hammerSeg : craftMinigame.forgeSelSeg].cx;
          const swing = craftMinigame.hammerAnim > 0 ? Math.sin(craftMinigame.hammerAnim * Math.PI) : 0;
          c.save();
          c.translate(hx + 30, 44 + swing * 52);
          c.rotate(-0.32 - swing * 0.62);
          c.drawImage(hImg, -44, -44, 88, 88);
          c.restore();
        }

        if (craftMinigame.forgePhase === "quench") {
          const qx = 90, qy = 204, qw = 420, qh = 22;
          c.fillStyle = "rgba(6, 18, 28, 0.92)";
          c.strokeStyle = "#70ffe6";
          c.lineWidth = 1.6;
          c.beginPath(); c.roundRect(qx, qy, qw, qh, 11); c.fill(); c.stroke();
          c.fillStyle = "rgba(112, 255, 230, 0.48)";
          c.beginPath(); c.roundRect(qx + qw * 0.36, qy + 2, qw * 0.28, qh - 4, 8); c.fill();
          const nx = qx + (craftMinigame.quenchPos || 0.5) * qw;
          c.fillStyle = "#fff8dc";
          c.beginPath(); c.roundRect(nx - 4, qy - 5, 8, qh + 10, 4); c.fill();
          c.fillStyle = "#9de8dc";
          c.font = "11px sans-serif";
          c.textAlign = "center";
          c.fillText("寒泉淬锋 · 盯准中央青玉水纹落剑入池！", W * 0.5, qy - 7);
        }

        if (craftMinigame.quenchFlash > 0) {
          c.fillStyle = `rgba(128, 255, 234, ${craftMinigame.quenchFlash * 0.32})`;
          c.fillRect(0, 0, W, H);
        }
      }
    }

    // Step & draw rising steam plumes (both alchemy venting and forge quenching!)
    const plumes = craftMinigame.steamPlumes || [];
    for (let i = plumes.length - 1; i >= 0; i--) {
      const pl = plumes[i];
      pl.x += pl.vx * stepDt; pl.y += pl.vy * stepDt; pl.r += stepDt * 14; pl.life -= stepDt;
      if (pl.life <= 0) { plumes.splice(i, 1); continue; }
      c.save();
      c.fillStyle = pl.col || "#cfe8e4";
      c.globalAlpha = Math.max(0, pl.life * 0.38);
      c.beginPath(); c.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    // Step & draw molten sparks
    for (let i = craftMinigame.sparks.length - 1; i >= 0; i--) {
      const sp = craftMinigame.sparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.vy += 6.5 * stepDt; sp.life -= stepDt;
      if (sp.life <= 0) { craftMinigame.sparks.splice(i, 1); continue; }
      c.fillStyle = sp.col;
      c.globalAlpha = Math.max(0, sp.life / 0.72);
      c.beginPath(); c.arc(sp.x, sp.y, 3.0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    c.restore();
  }

  // 4. Auto Highlight Frame Capture & 4-Panel Ink-Wash Comic Battle Scroll (`太虚剑意录 · 四格水墨连环画战报`)
  const comicSnapBuf = document.createElement("canvas");
  comicSnapBuf.width = 480;
  comicSnapBuf.height = 270;

  function captureBattleHighlightFrame(sealTag = "剑破苍穹", moveDesc = "太虚剑意·破势一击", dmgVal = 0, priority = 2) {
    try {
      const fxCv = document.getElementById("fx-canvas");
      const bgImg = document.getElementById("stage-bg-img");
      if (!fxCv || !fxCv.width) return false;
      if (!arena.highlightFrames) arena.highlightFrames = [];

      const sctx = comicSnapBuf.getContext("2d");
      sctx.clearRect(0, 0, 480, 270);
      const ph = getCurrentCelestialPhase();
      worldArt.composite(sctx, bgImg, fxCv);

      const dataUrl = comicSnapBuf.toDataURL("image/jpeg", 0.84);
      const entry = {
        sealTag: safeText(sealTag, "剑影").slice(0, 4),
        moveDesc,
        dmgVal: Math.max(0, Math.round(Number(dmgVal) || 0)),
        priority,
        phaseName: ph.name,
        dataUrl,
        ts: Date.now()
      };

      if (arena.highlightFrames.length < 4) {
        arena.highlightFrames.push(entry);
      } else {
        let minIdx = 0;
        for (let i = 1; i < arena.highlightFrames.length; i++) {
          if (arena.highlightFrames[i].priority <= arena.highlightFrames[minIdx].priority) minIdx = i;
        }
        if (priority >= arena.highlightFrames[minIdx].priority) {
          arena.highlightFrames[minIdx] = entry;
        }
      }
      syncV23EpochDock();
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureFourComicFrames() {
    if (!arena.highlightFrames) arena.highlightFrames = [];
    const fallbackSpecs = [
      ["起势问剑", "青霜四段连舞 · 御剑破阵", Math.round((getCombatStats(game).atk || 180) * 1.8)],
      ["奇门引火", "八卦阵眼共鸣 · 离火焚天", Math.round((getCombatStats(game).atk || 180) * 2.6)],
      ["双剑同游", "同心剑网交汇 · 灵力切割", Math.round((getCombatStats(game).atk || 180) * 3.4)],
      ["一剑诛仙", "太虚剑神极意 · 破界终结", Math.round((getCombatStats(game).atk || 180) * 5.2)]
    ];
    while (arena.highlightFrames.length < 4) {
      const sp = fallbackSpecs[arena.highlightFrames.length];
      if (!captureBattleHighlightFrame(sp[0], sp[1], sp[2], 1)) break;
    }
  }

  function renderFourPanelComicScrollCanvas() {
    const cv = document.getElementById("comic-scroll-canvas");
    if (!cv || !game) return false;
    ensureFourComicFrames();
    const c = cv.getContext("2d");
    const W = cv.width, H = cv.height;

    // 1. Aged Xuan-Paper Scroll Texture
    const pg = c.createLinearGradient(0, 0, W, H);
    pg.addColorStop(0, "#f5edd9");
    pg.addColorStop(0.5, "#ede1c6");
    pg.addColorStop(1, "#e2d2b2");
    c.fillStyle = pg;
    c.fillRect(0, 0, W, H);

    // Subtle Xuan-paper ink-wash clouds & double scroll border
    c.strokeStyle = "#5c4328";
    c.lineWidth = 4;
    c.strokeRect(14, 14, W - 28, H - 28);
    c.strokeStyle = "#9c7a4c";
    c.lineWidth = 1.5;
    c.strokeRect(22, 22, W - 44, H - 44);

    // 2. Top Calligraphic Header & Red Cinnabar Title Seal
    const ph = getCurrentCelestialPhase();
    const c2 = ensureCoop2PState();
    const partnerTxt = c2.active ? ` · 同游道侣：${PLAYABLE_COMPANIONS[c2.partnerId].name}` : "";
    c.fillStyle = "#241911";
    c.font = "bold 28px 'Noto Serif SC', 'STKaiti', serif";
    c.textAlign = "left";
    c.fillText(`《尘缘问道 · 太虚剑意四格水墨战报》`, 38, 62);

    c.fillStyle = "#5a4634";
    c.font = "bold 14px sans-serif";
    c.fillText(`道号：${game.name || "顾长青"}（${REALMS[game.realm].name}） · 四相天时：${ph.name}${partnerTxt}`, 42, 88);

    // Cinnabar Header Stamp
    c.fillStyle = "#b8251e";
    c.fillRect(W - 168, 34, 126, 44);
    c.strokeStyle = "#f5edd9";
    c.lineWidth = 1.5;
    c.strokeRect(W - 164, 38, 118, 36);
    c.fillStyle = "#fff6eb";
    c.font = "bold 18px serif";
    c.textAlign = "center";
    c.fillText("太初剑录", W - 105, 63);

    // 3. Render 4 Ink-Wash Comic Panels (`2x2` Asymmetric Martial Manga Layout)
    const chapterNumerals = ["壹", "贰", "叁", "肆"];
    const panelRects = [
      { x: 40,  y: 106, w: 508, h: 256 },
      { x: 572, y: 106, w: 508, h: 256 },
      { x: 40,  y: 382, w: 508, h: 256 },
      { x: 572, y: 382, w: 508, h: 256 }
    ];

    const frames = arena.highlightFrames.slice(0, 4);
    frames.forEach((fr, idx) => {
      const r = panelRects[idx];
      // Drop ink shadow
      c.fillStyle = "rgba(32, 22, 14, 0.22)";
      c.fillRect(r.x + 6, r.y + 6, r.w, r.h);

      c.save();
      c.beginPath();
      c.rect(r.x, r.y, r.w, r.h);
      c.clip();

      const im = new Image();
      im.src = fr.dataUrl;
      if (im.complete && im.naturalWidth > 0) {
        c.drawImage(im, r.x, r.y, r.w, r.h);
      } else {
        im.onload = () => {
          const liveCv = document.getElementById("comic-scroll-canvas");
          if (liveCv) renderFourPanelComicScrollCanvas();
        };
        c.fillStyle = "#122630";
        c.fillRect(r.x, r.y, r.w, r.h);
      }

      // Dynamic ink-wash comic speedlines along corners
      c.strokeStyle = "rgba(255, 245, 222, 0.26)";
      c.lineWidth = 1.4;
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * Math.PI * 2;
        c.beginPath();
        c.moveTo(r.x + r.w * 0.5 + Math.cos(ang) * 145, r.y + r.h * 0.5 + Math.sin(ang) * 85);
        c.lineTo(r.x + r.w * 0.5 + Math.cos(ang) * 290, r.y + r.h * 0.5 + Math.sin(ang) * 175);
        c.stroke();
      }

      // Bottom ink-scroll caption ribbon inside each panel
      const capGrad = c.createLinearGradient(r.x, r.y + r.h - 58, r.x, r.y + r.h);
      capGrad.addColorStop(0, "rgba(10, 16, 20, 0)");
      capGrad.addColorStop(0.35, "rgba(10, 16, 20, 0.84)");
      capGrad.addColorStop(1, "rgba(10, 16, 20, 0.95)");
      c.fillStyle = capGrad;
      c.fillRect(r.x, r.y + r.h - 58, r.w, 58);

      c.fillStyle = "#ffe89e";
      c.font = "bold 15px serif";
      c.textAlign = "left";
      c.fillText(`【第${chapterNumerals[idx]}格】${fr.moveDesc}`, r.x + 12, r.y + r.h - 28);
      c.fillStyle = "#80ffea";
      c.font = "bold 12.5px sans-serif";
      c.fillText(`天时：${fr.phaseName}${fr.dmgVal > 0 ? ` · 威能批注：${fr.dmgVal.toLocaleString()}` : ""}`, r.x + 14, r.y + r.h - 9);

      // Cinnabar Corner Action Stamp
      c.fillStyle = "rgba(186, 36, 28, 0.94)";
      c.fillRect(r.x + r.w - 92, r.y + 10, 80, 28);
      c.strokeStyle = "#ffe8c2";
      c.lineWidth = 1.2;
      c.strokeRect(r.x + r.w - 89, r.y + 13, 74, 22);
      c.fillStyle = "#fff7eb";
      c.font = "bold 13.5px serif";
      c.textAlign = "center";
      c.fillText(fr.sealTag, r.x + r.w - 52, r.y + 29);
      c.restore();

      // Sumi-Ink Double Panel Frame
      c.strokeStyle = "#1d140e";
      c.lineWidth = 3.2;
      c.strokeRect(r.x, r.y, r.w, r.h);
    });

    // 4. Bottom Poetic Colophon (`水墨题跋`)
    c.fillStyle = "#3b2a1a";
    c.font = "italic bold 14px serif";
    c.textAlign = "center";
    c.fillText(`题跋：仗剑同游九州暮，星河倒悬照丹心 · 累计破敌 ${game.wins || 0} 阵 · 剑道风华最高评级 ${getStyleRankSpec(arena.styleScore || 0).rank}`, W * 0.5, H - 30);
    return true;
  }

  function openComicBattleScrollModal() {
    if (!game) return;
    closeDrawer();
    ensureFourComicFrames();
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div>
          <span class="cinnabar-seal">太虚剑意录 · 四格水墨战报</span>
          <h2 style="font-family:var(--font-serif);font-size:19.5px;color:var(--gold-bright);margin-top:2px;">📜 四格水墨连环画高光战报长卷</h2>
        </div>
        <div style="display:flex;gap:7px;align-items:center;">
          <button type="button" id="btn-snap-comic-now" class="btn-jade" style="padding:6px 12px;font-size:11.5px;" data-action="snap-comic-now">📸 抓拍当前战况入卷</button>
          <button type="button" id="btn-export-comic-png" class="btn-gold" style="padding:6px 14px;font-size:12px;" data-action="export-comic-png">💾 导出高清战报 PNG</button>
          <button type="button" class="btn-ghost" data-modal-close="1">返回道场 ✕</button>
        </div>
      </div>
      <div class="comic-scroll-frame">
        <canvas id="comic-scroll-canvas" width="1120" height="686"></canvas>
      </div>
    `, true);
    renderFourPanelComicScrollCanvas();
  }

  function exportComicBattleScrollPng() {
    const cv = document.getElementById("comic-scroll-canvas");
    if (!cv) return null;
    renderFourPanelComicScrollCanvas();
    const url = cv.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `chenyuan-wendao-v23-comic-scroll-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("💾 已导出高清宣纸朱砂【四格水墨连环画战报 PNG】！");
    return url;
  }

  function syncV23EpochDock() {
    if (typeof syncV24GenesisDock === 'function') syncV24GenesisDock();
    if (!game) return;
    const c2 = ensureCoop2PState();
    const coopBtn = document.getElementById("btn-coop-2p");
    const coopImg = document.getElementById("img-coop-2p-ico");
    const coopTit = document.getElementById("lbl-coop-2p-title");
    const coopSub = document.getElementById("lbl-coop-2p-sub");
    if (coopBtn && coopImg && coopTit && coopSub) {
      const sp = PLAYABLE_COMPANIONS[c2.partnerId] || PLAYABLE_COMPANIONS.shen;
      coopImg.src = ART[sp.avatar];
      coopBtn.classList.toggle("active-ep", !!c2.active);
      if (c2.active) {
        const hpPct = Math.max(0, Math.round((c2.hp / Math.max(1, c2.maxHp)) * 100));
        coopTit.textContent = `2P·${sp.name}`;
        coopSub.textContent = c2.downed ? "⚠待渡气救援!" : `剑网中·${hpPct}%`;
      } else {
        coopTit.textContent = "双人同游";
        coopSub.textContent = `召2P·${sp.name}`;
      }
    }

    const ph = getCurrentCelestialPhase();
    const celBtn = document.getElementById("btn-celestial-time");
    const celImg = document.getElementById("img-celestial-ico");
    const celTit = document.getElementById("lbl-celestial-title");
    const celSub = document.getElementById("lbl-celestial-sub");
    if (celBtn && celImg && celTit && celSub) {
      celImg.src = ART.vfx_celestial_time_dial;
      celTit.textContent = ph.name;
      celTit.style.color = ph.color;
      celSub.textContent = ph.sub;
      celBtn.classList.toggle("active-ep", ph.id === "star_night" || ph.id === "blood_dusk");
    }

    const comImg = document.getElementById("img-comic-ico");
    const comCnt = document.getElementById("lbl-comic-count");
    if (comImg) comImg.src = ART.banner_karma_duality;
    if (comCnt) {
      const n = (arena.highlightFrames || []).length;
      comCnt.textContent = `四格抓拍 ${Math.min(4, n)}/4`;
    }
  }

  // ==================== V7.1 SANCTUM DEEP CRAFTING, SYNERGIES & INTERACTIVE VISUAL STAGES ====================
  // Dedicated high-craftsmanship gameplay data & 60fps interactive canvas controllers for:
  //   1. Gourd Soak Synergies (`仙酿共鸣秘方`) & Live Brewing Canvas
  //   2. Rough Jade Lantern Appraisal & Sword-Cut Reveal (`灵灯相石 · 一剑剖髓`)
  //   3. Spirit Eye Bagua Resonance & 3-Breath Qi Circulation (`三息引气周天`)
  //   4. Purple-Star Cauldron Inline Fire-Control (`紫微丹鼎控火`)
  //   5. Sect Defense Tactical Array Sandtable (`护山大阵战术沙盘`) & 3 Array Doctrines
  //   6. Companion Bespoke Interactive Decisions (Shen Apothecary / Lu Stargazing / Yan Mirror)

  const GOURD_SYNERGIES = [
    {
      id: "thunder_fire_brew",
      name: "雷火焚天酿",
      needs: ["samadhi_fire", "thunder_ginseng"],
      color: "#ff9e5e",
      badge: "饮葫雷火爆震",
      desc: "饮葫瞬间额外引爆半径 210 的雷火交感波（185% 剑攻真伤 + 灼烧地面并引爆感电）。"
    },
    {
      id: "mountain_ward_brew",
      name: "不动如山酿",
      needs: ["iron_lotus", "parry_brew"],
      color: "#70ffe6",
      badge: "霸体+16%护盾",
      desc: "饮葫霸体期间额外凝结 16% 最大气血莲华护盾，且本场下一次识破剑反立即回 1 缕灵酿。"
    },
    {
      id: "crimson_gale_brew",
      name: "惊鸿血沸酿",
      needs: ["wind_feather", "crimson_vine"],
      color: "#ff7488",
      badge: "疾风暴击+2秒",
      desc: "青鸾疾风与龙血暴击持续时间各延长 +2.0 秒，并瞬间刷新【一闪】身法冷却。"
    },
    {
      id: "lotus_thunder_brew",
      name: "莲华雷甲酿",
      needs: ["iron_lotus", "thunder_ginseng"],
      color: "#b79cff",
      badge: "落雷回盾净寒",
      desc: "饮葫降下的每道紫雷命中敌人时为自身追加 5% 最大气血护盾，并彻底驱散寒霜减速。"
    },
    {
      id: "plum_fire_brew",
      name: "寒梅真火酿",
      needs: ["parry_brew", "samadhi_fire"],
      color: "#ffd166",
      badge: "真火剑意返还",
      desc: "三昧真火附刃期间立刻回复 +20% 无上剑意，且下次重击额外叠加 2 层剑印。"
    },
    {
      id: "gale_plum_brew",
      name: "青鸾龙吟酿",
      needs: ["wind_feather", "parry_brew"],
      color: "#80ecff",
      badge: "饮葫御风剑气",
      desc: "饮葫瞬间向周围妖群挥出三道青岚追风剑气，削减架势并延长疾风 1.5 秒。"
    }
  ];

  const GOURD_PRESETS = [
    { id: "burst",   name: "破势强攻酿", soaks: ["samadhi_fire", "thunder_ginseng", "crimson_vine"], note: "雷火焚天 + 剑意暴击，专克首领与密集妖群" },
    { id: "fortress",name: "霸体稳守酿", soaks: ["iron_lotus", "parry_brew", "thunder_ginseng"],     note: "不动如山 + 莲华雷甲，容错极高稳渡险关" },
    { id: "swift",   name: "疾风连反酿", soaks: ["wind_feather", "crimson_vine", "parry_brew"],      note: "惊鸿血沸 + 青鸾龙吟，高速缩地与高频识破" }
  ];

  function getActiveGourdSynergies(soaks) {
    const set = new Set(Array.isArray(soaks) ? soaks : []);
    return GOURD_SYNERGIES.filter(syn => syn.needs.every(k => set.has(k)));
  }

  const TAIXU_CATALYSTS = [
    { id: "lotus_dew", name: "青莲露引", color: "#70ffe6", bandBonus: 7, heatMult: 1.0,  rateMult: 1.0,  bonusPill: false, desc: "三段目标温带各拓宽 ±3.5°（总 +7°），炉火温润极易成上品。" },
    { id: "crimson_sun", name: "赤阳火引", color: "#ff9e5e", bandBonus: 0, heatMult: 1.18, rateMult: 1.0,  bonusPill: true,  desc: "武火升温更快，若达成 3/3 九色丹雷圆满额外赠【回春丹 ×1】。" },
    { id: "frost_jade", name: "太虚玄冰引", color: "#80ecff", bandBonus: 2, heatMult: 0.94, rateMult: 1.24, bonusPill: false, desc: "炉温稳态累计提速 +24%，且开盖泄压冷却缩短至 1.8 秒。" }
  ];

  // 8 mathematically verified solvable billets (every billet reaches [0,0,0] in <= 3 blows!)
  const TIANGONG_BILLET_RECIPES = [
    { id: "qingfeng",  name: "青锋初坯", billet: [1, 2, 2], hint: "剑脊重锤传向剑尖，再轻修两端" },
    { id: "qiushui",   name: "秋水长坯", billet: [2, 2, 1], hint: "剑脊重锤传向剑根，再双轻收平" },
    { id: "longyuan",  name: "龙渊厚坯", billet: [1, 3, 1], hint: "先重锤中脊，余厚归整恰成三锤" },
    { id: "taie",      name: "太阿重坯", billet: [2, 3, 2], hint: "重锤剑根起势，再以中脊传向剑尖" },
    { id: "chunjun",   name: "纯钧古坯", billet: [2, 2, 2], hint: "两端重锤呼应，两锤即可全平" },
    { id: "zhanlu",    name: "湛卢玄坯", billet: [1, 3, 2], hint: "剑尖重锤借力中脊，两锤定形" },
    { id: "jingni",    name: "惊鲵锐坯", billet: [3, 2, 2], hint: "双端重锤先压中脊，末锤轻定剑根" },
    { id: "chengying", name: "承影灵坯", billet: [1, 4, 2], hint: "中脊双次重锤分传根尖，末锤收锋" }
  ];

  const SANCTUM_DEFENSE_DOCTRINES = [
    { id: "sword_rain", name: "连环剑雨阵", color: "#ffe28a", badge: "剑塔射速 +18%", desc: "灵脉灵气直灌剑塔，全护山剑塔齐射间隔缩短 18%，压制群妖冲锋。" },
    { id: "xuanwu_rock",name: "玄武磐石阵", color: "#70ffe6", badge: "灵核承伤 -25%", desc: "灵脉中枢外覆玄武重罡，贴核妖兽每秒折损灵核降低 25%，容错最高。" },
    { id: "thunder_bond",name: "同心雷引阵", color: "#c29eff", badge: "雷光剑威 +16%", desc: "玩家与护阵道侣在守山期间剑攻 +16%，剑塔攻击附带更高削韧破势。" }
  ];

  const SANCTUM_SHEN_PRESCRIPTIONS = [
    {
      id: "calm_lotus",
      title: "温润调和 · 青莲护脉方",
      tag: "仁心 +5 · 下战护盾",
      color: "#70ffe6",
      ailment: "山下采药老农为寒雨妖雾所侵，脉象虚浮。",
      effect: "以清露凝草缓和药性，保其元气不散——获【清禾药香护脉】：下趟出征初启自动凝结 20% 最大气血青莲护盾，仁心 +5（不扣背包回春丹）。",
      dao: { benevolence: 5 },
      buff: { kind: "shen_ward", label: "清禾药香护脉（下战首场 +20% 护盾）" }
    },
    {
      id: "nourish_qi",
      title: "固本培元 · 山雨采芝方",
      tag: "本真 +5 · 赠凝气草×2",
      color: "#ffe28a",
      ailment: "药庐新晒凝气草尚有余份，清禾欲与你对分入库。",
      effect: "与清禾分拣良草归笼——满盈九转仙葫并获清禾回赠【凝气草 ×2】，本真 +5（不扣背包丹药）。",
      dao: { serenity: 5 },
      grantHerbs: 2,
      buff: { kind: "shen_calm", label: "药庐清心（下战首场剑元回复提速）" }
    },
    {
      id: "ember_tonic",
      title: "烈火淬毒 · 断煞猛药方",
      tag: "锋芒 +5 · 下战锐攻",
      color: "#ff9e78",
      ailment: "秘境妖毒肆虐，需以猛火重药催发剑骨阳气。",
      effect: "以武火急煎祛邪猛药——获【烈药淬锋】：下趟出征前 2 房剑气暴击率额外 +10%，锋芒 +5（不扣背包丹药）。",
      dao: { edge: 5 },
      buff: { kind: "shen_fury", label: "烈药淬锋（下趟前两房暴击 +10%）" }
    }
  ];

  const SANCTUM_LU_DOCTRINES = [
    {
      id: "steady_flank",
      title: "稳健清野 · 步步为营",
      tag: "外围先清 · 减伤 +5",
      color: "#70ffe6",
      desc: "先择普通与灵泉房攒足道韵再入精英房——记入山门策令：下趟出征常驻护体减伤 +5。"
    },
    {
      id: "spearhead_elite",
      title: "直捣黄龙 · 破阵斩将",
      tag: "锐进强攻 · 破势 +15%",
      color: "#ffe28a",
      desc: "直取高回报精英与赌石房速成双法则羁绊——记入山门策令：下趟出征削减敌方架势 +15%。"
    },
    {
      id: "omen_harvest",
      title: "顺天采珍 · 敛石寻材",
      tag: "天时利市 · 灵石 +15%",
      color: "#b79cff",
      desc: "顺应当下天象扫荡秘境宝匣与悬赏灵材——记入山门策令：下趟出征斩妖灵石收益 +15%。"
    }
  ];

  const JADE_BOULDER_TYPES = [
    {
      id: "sword_vein",
      name: "青霄剑纹石",
      origin: "青云剑崖老坑",
      veinDesc: "石皮苍青，灯光透入隐见银白剑芒暗线",
      tendency: "倾向【剑符神通 / 跨派神通】",
      preferCats: ["剑符神通", "跨派神通"],
      shellCol: ["#2c4a46", "#172b2b"],
      veinCol: "#70ffe6",
      coreCol: "#c8fff5"
    },
    {
      id: "pill_flame",
      name: "丹霞暖玉石",
      origin: "紫微丹脉深井",
      veinDesc: "温润泛琥珀赤晕，贴近可感微弱雷火脉动",
      tendency: "倾向【丹器造化 / 不灭雷体 / 丹战神通】",
      preferCats: ["丹器造化", "不灭雷体", "丹战神通"],
      shellCol: ["#4d382c", "#261a16"],
      veinCol: "#ffbe76",
      coreCol: "#fff0c2"
    },
    {
      id: "star_fortune",
      name: "星砂灵运石",
      origin: "九霄陨星古矿",
      veinDesc: "表层嵌紫金星尘，灵灯扫过流转星轨微光",
      tendency: "倾向【气运财道 / 因果神通 / 御兽神通】",
      preferCats: ["气运财道", "财道气运", "因果神通", "御兽神通"],
      shellCol: ["#3a3350", "#1b1729"],
      veinCol: "#c7a6ff",
      coreCol: "#f2e6ff"
    }
  ];

  // Live stateful interactive controller for Sanctum workbench canvases
  const SanctumStage = (() => {
    const state = {
      time: 0,
      // 1. Spirit Eye 3-Breath Qi Circulation + V7.2 1.2s Ink-Wash Timelapse + 6-Point Meridian Pulse
      breath: {
        active: false,
        done: false,
        count: 0,
        maxBreaths: 3,
        perfects: 0,
        phase: 0,       // 0..1 oscillating ring radius
        dir: 1,
        targetR: 0.62,  // ideal alignment ratio
        tol: 0.14,
        flashT: 0,
        lastMsg: "点击【三息引气】或按空格开始：待青玉气环扩至金色丹田圈重合瞬间落印！"
      },
      timelapse: {
        active: false,
        t: 0,
        dur: 1.2,
        months: 0,
        xpGain: 0,
        stopReason: "",
        label: ""
      },
      meridian: {
        step: 0,        // 0..5 active acupoint index
        flashT: 0
      },
      // 2. Gourd Brewing Visual Effects + 6 Physical Painted Bowl Hotspots
      gourd: {
        splashT: 0,
        splashCol: "#70ffe6",
        hoverSoakId: null,
        trails: [],
        bubbles: Array.from({ length: 18 }, (_, i) => ({
          x: Math.random(), y: Math.random(), r: 2 + Math.random() * 4, spd: 0.16 + Math.random() * 0.24, ph: i * 0.7
        }))
      },
      // 3. Jade Lantern Appraisal, Two-Step Window Gamble & Sword-Cut Animation
      jade: {
        selectedIdx: 0,
        pointerX: 280,
        pointerY: 130,
        hovering: false,
        dragStart: null,
        dragEnd: null,
        cutting: false,
        cutT: 0,
        cutLine: null,
        cutStoneIdx: 0,
        cutSparks: [],
        pendingDraftCats: null,
        pendingExtraRerolls: 0
      },
      // 4. Inline Purple-Star Cauldron Fire-Control
      pillFurnace: {
        active: false,
        recipeId: null,
        pos: 0.1,
        dir: 1,
        speed: 1.05,
        sweetStart: 0.38,
        sweetWidth: 0.24,
        lastResult: ""
      },
      // 5. Defense Tactical Sandtable
      defense: {
        hoverTowerIdx: -1
      }
    };

    const SOAK_COLORS = {
      iron_lotus: "#70ffe6",
      samadhi_fire: "#ff8c52",
      parry_brew: "#a8e6ff",
      wind_feather: "#68f0b8",
      thunder_ginseng: "#c79eff",
      crimson_vine: "#ff5c77"
    };

    const GOURD_BOWL_SLOTS = [
      { id: "wind_feather",    fx: 0.518, fy: 0.652, rx: 0.072, ry: 0.088, tag: "青鸾羽" },
      { id: "iron_lotus",      fx: 0.688, fy: 0.652, rx: 0.072, ry: 0.088, tag: "铁莲子" },
      { id: "thunder_ginseng", fx: 0.858, fy: 0.652, rx: 0.072, ry: 0.088, tag: "雷鸣参" },
      { id: "samadhi_fire",    fx: 0.508, fy: 0.822, rx: 0.076, ry: 0.092, tag: "三昧芝" },
      { id: "crimson_vine",    fx: 0.688, fy: 0.822, rx: 0.076, ry: 0.092, tag: "龙血藤" },
      { id: "parry_brew",      fx: 0.870, fy: 0.822, rx: 0.076, ry: 0.092, tag: "寒梅酿" }
    ];

    const MERIDIAN_ACUPOINTS = [
      { idx: 0, name: "任脉·气海", short: "气海" },
      { idx: 1, name: "任脉·膻中", short: "膻中" },
      { idx: 2, name: "督脉·命门", short: "命门" },
      { idx: 3, name: "督脉·灵台", short: "灵台" },
      { idx: 4, name: "紫府·泥丸", short: "泥丸" },
      { idx: 5, name: "归元·丹田", short: "丹田" }
    ];

    function isModalOpen() {
      const bd = document.getElementById("modal-backdrop");
      return Boolean(bd && bd.classList.contains("open"));
    }

    function triggerGourdSplash(soakId) {
      state.gourd.splashT = 1.0;
      state.gourd.splashCol = SOAK_COLORS[soakId] || "#70ffe6";
      const bowl = GOURD_BOWL_SLOTS.find(b => b.id === soakId);
      if (bowl) {
        for (let i = 0; i < 10; i++) {
          state.gourd.trails.push({
            sx: bowl.fx, sy: bowl.fy,
            tx: 0.250, ty: 0.23,
            t: -i * 0.032,
            dur: 0.48 + Math.random() * 0.14,
            col: SOAK_COLORS[soakId] || "#70ffe6",
            arc: -0.22 - Math.random() * 0.12
          });
        }
      }
    }

    // ---------- A2. V7.2 SPIRIT EYE 1.2s INK-WASH TIMELAPSE RETREAT & 6-ACUPOINT MERIDIAN PULSE ----------
    function computeSafeTimelapsePlan(mode) {
      if (!game) return null;
      const r = REALMS[game.realm];
      const cap = (r && r.xpCap) || 0;
      if (cap <= 0) return { months: 0, xpGain: 0, stopReason: "已飞升真仙，无需闭关涨修" };
      const curXp = Math.floor(num(game.xp, 0));
      const remXp = Math.max(0, cap - curXp);
      if (remXp <= 0) return { months: 0, xpGain: 0, stopReason: "当前境界修为已圆满，可直接引动渡劫！" };
      const sb = getSanctumBonuses(game);
      const lf = getLifespanInfo(game);
      const effMult = lf.xpEfficiencyMult || 1;
      // 1 month of Spirit Eye secluded retreat yields ~5 ticks of meditation XP
      const xpPerMonth = Math.max(8, Math.round(cap * 0.0042 * 1.85 * sb.medMult * 5 * effMult));
      const rawMaxMonths = mode === "three_months" ? 3 : Math.min(36, Math.ceil(remXp / Math.max(1, xpPerMonth)));
      // Strictly respect 75% / 90% / 95% / 100% lifespan safety stops!
      const maxMonthsTotal = Math.max(12, Math.round((lf.maxYears || 100) * 12));
      const curMonthsTotal = Math.max(0, Math.round((lf.curYears || 18) * 12));
      let safeMonths = rawMaxMonths;
      let stopReason = mode === "three_months" ? "闭关三月期满" : "已冲至本境修为圆满线";
      const thresholds = [0.75, 0.90, 0.95, 1.0];
      for (const th of thresholds) {
        const thMonths = Math.floor(maxMonthsTotal * th);
        if (curMonthsTotal < thMonths && curMonthsTotal + safeMonths >= thMonths) {
          safeMonths = Math.max(1, thMonths - curMonthsTotal);
          stopReason = `触及 ${Math.round(th * 100)}% 寿元安全线自动出关`;
          break;
        }
      }
      const xpGain = Math.min(remXp, Math.max(1, Math.round(safeMonths * xpPerMonth)));
      return { months: safeMonths, xpGain, stopReason, xpPerMonth };
    }

    function startSpiritEyeTimelapse(mode = "three_months") {
      if (!game || state.timelapse.active) return false;
      if (!guardNotInTribulation("闭关流年推演")) return false;
      if (!guardNotPracticeMode("闭关流年推演")) return false;
      const plan = computeSafeTimelapsePlan(mode);
      if (!plan || plan.months <= 0 || plan.xpGain <= 0) {
        showToast((plan && plan.stopReason) || "当前修为已圆满，可直接准备渡劫！");
        return false;
      }
      state.timelapse.active = true;
      state.timelapse.t = 0.001;
      state.timelapse.dur = 1.2;
      state.timelapse.months = plan.months;
      state.timelapse.xpGain = plan.xpGain;
      state.timelapse.stopReason = plan.stopReason;
      state.timelapse.label = mode === "three_months" ? `水墨流年 · 闭关 ${plan.months} 月` : `水墨流年 · 冲境 ${plan.months} 月`;
      Sound.qiOrb(4);
      return true;
    }

    function finishSpiritEyeTimelapse() {
      const tl = state.timelapse;
      if (!game || !tl.active) return;
      tl.active = false;
      const months = tl.months;
      const xpGain = tl.xpGain;
      const stopReason = tl.stopReason;
      gainRealmXp(xpGain);
      const ageRes = advanceLifespanMonths(months, "spirit_eye_timelapse");
      const ageTxt = ageRes && ageRes.aged > 0 ? `耗寿 ${ageRes.aged} 月` : "无损寿元";
      Sound.fanfare();
      showToast(`✦ 出关收功（${stopReason}）：修为 +${xpGain} · ${ageTxt}！`);
      saveGame();
      updateHud();
      if (typeof openSanctumWorkbench === "function" && v6CurrentWorkbench && v6CurrentWorkbench.zone === "spirit_eye") {
        openSanctumWorkbench("spirit_eye", "meditate");
      }
    }

    function pulseMeridianNode(nodeIdx) {
      if (!game) return false;
      if (!guardNotInTribulation("周天经脉冲穴")) return false;
      if (!guardNotPracticeMode("周天经脉冲穴")) return false;
      if (!game.meridianPulsesByRealm || typeof game.meridianPulsesByRealm !== "object") game.meridianPulsesByRealm = {};
      const used = Math.floor(num(game.meridianPulsesByRealm[game.realm], 0));
      if (used >= 2) {
        showToast("本境界周天六穴已贯通圆满（2/2），晋升下境后可再行冲穴！");
        return false;
      }
      if (nodeIdx !== state.meridian.step) {
        Sound.pluck(311, 0.08, 0.04, "sawtooth");
        showToast(`需依周天次序点亮【${MERIDIAN_ACUPOINTS[state.meridian.step].name}】！`);
        return false;
      }
      state.meridian.step += 1;
      state.meridian.flashT = 1.0;
      Sound.bianzhong(523.25 + state.meridian.step * 65, 0.08);
      if (state.meridian.step >= MERIDIAN_ACUPOINTS.length) {
        state.meridian.step = 0;
        game.meridianPulsesByRealm[game.realm] = used + 1;
        const r = REALMS[game.realm];
        const cap = (r && r.xpCap) || 120;
        const burstXp = Math.max(18, Math.round(cap * 0.08));
        gainRealmXp(burstXp);
        if (arena && arena.player) {
          arena.player.zenStacks = Math.max(arena.player.zenStacks || 0, 2);
        }
        game.dao.serenity = (game.dao.serenity || 6) + 2;
        Sound.fanfare();
        showToast(`✦ 任督紫府六穴贯通（${used + 1}/2）！修为爆发 +${burstXp} · 初始剑意充盈 +2 · 本真 +2！`);
        saveGame();
        updateHud();
      }
      if (typeof openSanctumWorkbench === "function" && v6CurrentWorkbench && v6CurrentWorkbench.zone === "spirit_eye") {
        openSanctumWorkbench("spirit_eye", "meditate");
      }
      return true;
    }

    // ---------- A. SPIRIT EYE BAGUA CANVAS & 3-BREATH QI CIRCULATION ----------
    function startSpiritBreathRitual() {
      if (!game) return false;
      if (!guardNotInTribulation("引气周天")) return false;
      if (!guardNotPracticeMode("引气周天")) return false;
      const b = state.breath;
      b.active = true;
      b.done = false;
      b.count = 0;
      b.perfects = 0;
      b.phase = 0.12;
      b.dir = 1;
      b.flashT = 0.35;
      b.lastMsg = "第 1/3 息：吸气导引，待青环重合金色丹田圈时点击或按空格！";
      Sound.qiOrb(3);
      updateSpiritBreathDom();
      return true;
    }

    function pulseSpiritBreath() {
      if (!game) return false;
      const b = state.breath;
      if (!b.active) return startSpiritBreathRitual();
      const diff = Math.abs(b.phase - b.targetR);
      const isPerfect = diff <= b.tol;
      b.count += 1;
      if (isPerfect) {
        b.perfects += 1;
        Sound.bianzhong(659.25 + b.count * 70, 0.08);
      } else {
        Sound.pluck(392, 0.09, 0.04, "sine");
      }
      b.flashT = 1.0;
      b.phase = 0.14;
      b.dir = 1;

      if (b.count >= b.maxBreaths) {
        b.active = false;
        b.done = true;
        const r = REALMS[game.realm];
        const sb = getSanctumBonuses(game);
        const cap = (r && r.xpCap) || 120;
        const qualityMult = b.perfects === 3 ? 1.55 : b.perfects === 2 ? 1.25 : 0.90;
        const rawXp = Math.max(12, Math.round(cap * 0.075 * sb.medMult * qualityMult));
        const lfInfo = getLifespanInfo(game);
        const effXp = Math.max(4, Math.round(rawXp * (lfInfo.xpEfficiencyMult || 1)));
        gainRealmXp(effXp);
        const daoAdd = b.perfects >= 2 ? 2 : 1;
        game.dao.serenity = (game.dao.serenity || 6) + daoAdd;
        const ageRes = advanceLifespanMonths(1, "spirit_eye_breath");
        const ageTxt = ageRes && ageRes.aged > 0 ? ` · 耗寿 ${ageRes.aged} 月` : "";
        if (b.perfects === 3) {
          Sound.fanfare();
          b.lastMsg = `大周天圆满（3/3 息契合）！修为 +${effXp} · 本真 +${daoAdd}${ageTxt}`;
        } else {
          Sound.qiOrb(4);
          b.lastMsg = `引气收功（${b.perfects}/3 息契合）：修为 +${effXp} · 本真 +${daoAdd}${ageTxt}`;
        }
        showToast(b.lastMsg);
        saveGame();
        updateHud();
        updateSpiritBreathDom();
        // Refresh ledger numbers gently without closing
        const xpEl = document.getElementById("wb-eye-xp-val");
        if (xpEl && r) xpEl.textContent = `${r.name} · ${Math.floor(num(game.xp, 0))} / ${r.xpCap || "圆满"}`;
        return true;
      }

      b.lastMsg = `${isPerfect ? "气脉契合！" : "略偏半拍，继续凝神。"} 第 ${b.count + 1}/3 息：对准金环落印！`;
      updateSpiritBreathDom();
      return true;
    }

    function updateSpiritBreathDom() {
      const msgEl = document.getElementById("wb-breath-msg");
      const btnEl = document.getElementById("btn-wb-breath-act");
      const b = state.breath;
      if (msgEl) msgEl.textContent = b.lastMsg;
      if (btnEl) {
        btnEl.textContent = b.active
          ? `凝神落印（第 ${b.count + 1}/3 息 · 空格）`
          : b.done ? "再行三息周天 (耗1月寿)" : "三息引气周天 (耗1月寿)";
      }
    }

    function drawSpiritEyeCanvas(dt) {
      const cv = document.getElementById("wb-spirit-eye-canvas");
      if (!cv || !game) return;
      const c = cv.getContext("2d");
      const W = cv.width, H = cv.height;
      const b = state.breath;
      if (b.active) {
        b.phase += b.dir * dt * 0.78;
        if (b.phase >= 0.96) { b.phase = 0.96; b.dir = -1; }
        if (b.phase <= 0.10) { b.phase = 0.10; b.dir = 1; }
      }
      if (b.flashT > 0) b.flashT = Math.max(0, b.flashT - dt * 2.5);

      const eyeLv = getSanctumLevel(game, "spirit_eye");
      const r = REALMS[game.realm];
      const xpRatio = (r && r.xpCap > 0) ? Math.min(1, num(game.xp, 0) / r.xpCap) : 1;
      const lf = getLifespanInfo(game);
      const lfRatio = Math.min(1, lf.ratio || 0);

      // Deep tranquil pool backdrop
      const bg = c.createRadialGradient(W * 0.34, H * 0.52, 16, W * 0.34, H * 0.52, W * 0.7);
      bg.addColorStop(0, "#10323f");
      bg.addColorStop(0.55, "#091c26");
      bg.addColorStop(1, "#061018");
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      const cx = W * 0.34, cy = H * 0.52;
      const maxR = Math.min(H * 0.42, 88);

      // Draw actual painted spirit eye centerpiece gently pulsing
      const eyeImg = IMG_CACHE.world_sanctum_spirit_eye;
      if (eyeImg && eyeImg.complete && eyeImg.naturalWidth > 0) {
        c.save();
        c.globalAlpha = 0.42 + eyeLv * 0.07;
        c.drawImage(eyeImg, cx - maxR * 0.98, cy - maxR * 0.98, maxR * 1.96, maxR * 1.96);
        c.restore();
      }

      // Level-scaled rotating Bagua & water-vein ripples
      const ringCount = 1 + eyeLv;
      for (let i = 0; i < ringCount; i++) {
        const rr = 22 + (i / ringCount) * (maxR - 14) + Math.sin(state.time * 1.8 + i) * 2.2;
        c.strokeStyle = i % 2 === 0 ? "rgba(112, 255, 230, 0.24)" : "rgba(226, 195, 147, 0.22)";
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(cx, cy, rr, 0, Math.PI * 2);
        c.stroke();
      }

      // Outer Realm XP Progress Arc
      c.strokeStyle = "rgba(255, 245, 214, 0.12)";
      c.lineWidth = 5;
      c.beginPath(); c.arc(cx, cy, maxR + 8, -Math.PI * 0.5, Math.PI * 1.5); c.stroke();
      c.strokeStyle = xpRatio >= 1 ? "#ffe28a" : "#70ffe6";
      c.lineWidth = 5;
      c.lineCap = "round";
      c.beginPath(); c.arc(cx, cy, maxR + 8, -Math.PI * 0.5, -Math.PI * 0.5 + xpRatio * Math.PI * 2); c.stroke();
      c.lineCap = "butt";

      // 3-Breath Target Meridian Ring (Golden band)
      const targetRad = maxR * b.targetR;
      const bandHalf = maxR * b.tol;
      c.strokeStyle = b.active ? "rgba(255, 226, 138, 0.26)" : "rgba(255, 226, 138, 0.14)";
      c.lineWidth = bandHalf * 2;
      c.beginPath(); c.arc(cx, cy, targetRad, 0, Math.PI * 2); c.stroke();

      c.strokeStyle = b.active ? "rgba(255, 226, 138, 0.85)" : "rgba(255, 226, 138, 0.35)";
      c.lineWidth = 1.5;
      c.setLineDash([5, 4]);
      c.beginPath(); c.arc(cx, cy, targetRad, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);

      // Live expanding/contracting breath Qi ring
      if (b.active || b.flashT > 0) {
        const curRad = maxR * b.phase;
        const inZone = Math.abs(b.phase - b.targetR) <= b.tol;
        c.strokeStyle = inZone ? "#70ffe6" : "#ffbe76";
        c.lineWidth = inZone ? 3.4 : 2.4;
        c.beginPath(); c.arc(cx, cy, curRad, 0, Math.PI * 2); c.stroke();
        if (b.flashT > 0) {
          c.fillStyle = `rgba(112, 255, 230, ${b.flashT * 0.25})`;
          c.beginPath(); c.arc(cx, cy, targetRad + (1 - b.flashT) * 28, 0, Math.PI * 2); c.fill();
        }
      }

      // Floating Qi spirit motes rising with building level
      const moteCount = 6 + eyeLv * 3;
      for (let i = 0; i < moteCount; i++) {
        const ang = state.time * (0.45 + (i % 3) * 0.15) + i * 1.1;
        const dist = 26 + ((i * 19) % (maxR - 22));
        const mx = cx + Math.cos(ang) * dist;
        const my = cy + Math.sin(ang) * dist * 0.86;
        c.fillStyle = i % 3 === 0 ? "rgba(255, 226, 138, 0.72)" : "rgba(112, 255, 230, 0.68)";
        c.beginPath(); c.arc(mx, my, 1.8 + (i % 2), 0, Math.PI * 2); c.fill();
      }

      // Right-hand Diegetic Gauges: Realm Progress + Lifespan Sandglass Bar + Breath Pips
      const rx = W * 0.56, rw = W * 0.40;
      c.fillStyle = "rgba(8, 22, 31, 0.78)";
      c.strokeStyle = "rgba(226, 195, 147, 0.30)";
      c.lineWidth = 1;
      c.beginPath(); c.roundRect(rx, 16, rw, H - 32, 8); c.fill(); c.stroke();

      c.fillStyle = "#ffe89e";
      c.font = 'bold 13px "Songti SC", "STSong", serif';
      c.textAlign = "left";
      c.fillText(`聚气灵眼 Lv.${eyeLv} · 灵脉水位`, rx + 14, 38);

      c.fillStyle = "#9de8dc";
      c.font = "11.5px sans-serif";
      c.fillText(`当前修为：${Math.floor(num(game.xp, 0))} / ${r && r.xpCap ? r.xpCap : "圆满"} (${Math.round(xpRatio * 100)}%)`, rx + 14, 60);

      // Lifespan gauge bar with 75% / 90% / 95% ticks
      const bx = rx + 14, by = 78, bw = rw - 28, bh = 11;
      c.fillStyle = "#cce3dd";
      c.fillText(`本世寿元：${lf.curYears} / ${lf.maxYears} 载（效率 ${Math.round((lf.xpEfficiencyMult || 1) * 100)}%）`, bx, by - 5);
      c.fillStyle = "rgba(255, 255, 255, 0.10)";
      c.beginPath(); c.roundRect(bx, by + 2, bw, bh, 5); c.fill();
      const lfCol = lfRatio >= 0.90 ? "#ff6b6b" : lfRatio >= 0.75 ? "#ffbe76" : "#4ad2b8";
      c.fillStyle = lfCol;
      c.beginPath(); c.roundRect(bx, by + 2, Math.max(4, bw * lfRatio), bh, 5); c.fill();
      [0.75, 0.90, 0.95].forEach(mark => {
        c.strokeStyle = "rgba(255, 245, 214, 0.65)";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(bx + bw * mark, by + 1); c.lineTo(bx + bw * mark, by + bh + 3); c.stroke();
      });

      // 3 Breath seal pips
      c.fillStyle = "#e2c393";
      c.font = "11.5px sans-serif";
      c.fillText("三息引气印记：", bx, 122);
      for (let i = 0; i < 3; i++) {
        const px = bx + 92 + i * 32;
        const lit = i < b.count;
        const perf = i < b.perfects;
        c.fillStyle = perf ? "#70ffe6" : lit ? "#ffbe76" : "rgba(255,245,214,0.12)";
        c.strokeStyle = "rgba(226,195,147,0.55)";
        c.lineWidth = 1.2;
        c.beginPath(); c.arc(px, 118, 9, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = perf || lit ? "#07151c" : "#9dbab4";
        c.font = "bold 10px sans-serif";
        c.textAlign = "center";
        c.fillText(perf ? "圆" : lit ? "成" : String(i + 1), px, 121.5);
      }

      // Click prompt hint
      c.textAlign = "left";
      c.fillStyle = b.active ? "#70ffe6" : "#9ec2ba";
      c.font = "11px sans-serif";
      c.fillText(b.active ? "✦ 直接点击水阵或按【空格】凝神落印！" : "提示：点击左侧灵眼水阵亦可直接行气吐纳", bx, H - 30);

      // V7.2 1.2s Ink-Wash Sun/Moon Timelapse Curtain Overlay
      const tl = state.timelapse;
      if (tl.active) {
        tl.t += dt;
        const prog = Math.min(1, tl.t / Math.max(0.2, tl.dur));
        c.save();
        c.fillStyle = `rgba(4, 12, 18, ${(0.82 * Math.sin(Math.min(1, prog) * Math.PI * 0.85 + 0.15)).toFixed(3)})`;
        c.fillRect(0, 0, W, H);
        // Rotating ink-wash sun & moon celestial orbital ring!
        const ox = W * 0.5, oy = H * 0.46, orad = 56;
        c.strokeStyle = "rgba(226, 195, 147, 0.55)";
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(ox, oy, orad, 0, Math.PI * 2); c.stroke();
        const ang = prog * Math.PI * 4 - Math.PI * 0.5;
        // Golden sun
        const sx = ox + Math.cos(ang) * orad, sy = oy + Math.sin(ang) * orad;
        c.fillStyle = "#ffe082";
        c.beginPath(); c.arc(sx, sy, 10, 0, Math.PI * 2); c.fill();
        // Celadon crescent moon opposite
        const mx2 = ox - Math.cos(ang) * orad, my2 = oy - Math.sin(ang) * orad;
        c.fillStyle = "#88fff0";
        c.beginPath(); c.arc(mx2, my2, 8.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#fff5d6";
        c.font = 'bold 16px "Songti SC", "STSong", serif';
        c.textAlign = "center";
        c.fillText(`${tl.label} · 岁月流转 ${Math.max(1, Math.round(prog * tl.months))}/${tl.months} 月`, ox, oy + 4);
        c.fillStyle = "#70ffe6";
        c.font = "12px sans-serif";
        c.fillText(`修为精进 +${Math.round(prog * tl.xpGain)}（${tl.stopReason}）`, ox, oy + 82);
        c.restore();
        if (tl.t >= tl.dur) {
          finishSpiritEyeTimelapse();
        }
      }
    }

    // ---------- B. LIVE GOURD BREWING CANVAS ----------
    function drawGourdCanvas(dt) {
      const cv = document.getElementById("wb-gourd-canvas");
      if (!cv || !game) return;
      const c = cv.getContext("2d");
      const W = cv.width, H = cv.height;
      const g = state.gourd;
      if (g.splashT > 0) g.splashT = Math.max(0, g.splashT - dt * 2.1);

      const bgImg = IMG_CACHE.ui_workbench_gourd_shelf;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        c.drawImage(bgImg, 0, 0, W, H);
      } else {
        c.fillStyle = "#08161f";
        c.fillRect(0, 0, W, H);
      }

      const soaks = (game.gourd && Array.isArray(game.gourd.soaks)) ? game.gourd.soaks : [];
      const syns = getActiveGourdSynergies(soaks);
      const primaryCol = soaks.length ? (SOAK_COLORS[soaks[soaks.length - 1]] || "#70ffe6") : "#70ffe6";
      const secondCol = soaks.length > 1 ? (SOAK_COLORS[soaks[0]] || "#ffe28a") : primaryCol;

      // Painted celadon gourd belly sits around (0.26*W, 0.56*H) in ui_workbench_gourd_shelf.webp!
      const gx = W * 0.255, gy = H * 0.58;

      // Soft spirit-elixir internal glow pulsing inside the gourd
      c.save();
      c.globalCompositeOperation = "screen";
      const pulse = 0.85 + Math.sin(state.time * 2.6) * 0.15;
      const grad = c.createRadialGradient(gx, gy, 8, gx, gy, 74 * pulse);
      grad.addColorStop(0, primaryCol + "88");
      grad.addColorStop(0.55, secondCol + "38");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = grad;
      c.beginPath(); c.arc(gx, gy, 74 * pulse, 0, Math.PI * 2); c.fill();

      // Active synergy golden resonance halo behind gourd
      if (syns.length > 0) {
        c.strokeStyle = "rgba(255, 226, 138, 0.58)";
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(gx, gy - 16, 62 + Math.sin(state.time * 3.0) * 3, 0, Math.PI * 2); c.stroke();
      }

      // Rising spirit bubbles from gourd mouth
      for (const bb of g.bubbles) {
        bb.y -= dt * bb.spd;
        if (bb.y < 0) { bb.y = 1; bb.x = Math.random(); }
        const bx = gx + (bb.x - 0.5) * 48 + Math.sin(state.time * 2.4 + bb.ph) * 6;
        const by = gy - 54 - (1 - bb.y) * 58;
        const a = Math.sin(bb.y * Math.PI) * 0.72;
        c.fillStyle = primaryCol;
        c.globalAlpha = Math.max(0, a);
        c.beginPath(); c.arc(bx, by, bb.r * 0.65, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;

      // Drop-in splash ripple when adding/removing soak
      if (g.splashT > 0) {
        const sr = 20 + (1 - g.splashT) * 76;
        c.strokeStyle = g.splashCol;
        c.globalAlpha = g.splashT * 0.85;
        c.lineWidth = 3;
        c.beginPath(); c.arc(gx, gy - 36, sr, 0, Math.PI * 2); c.stroke();
      }
      c.restore();

      // Physical soaked ingredient medallions arranged cleanly in an arc above the gourd neck
      const maxSoaks = getMaxGourdSoaks(game);
      for (let i = 0; i < maxSoaks; i++) {
        const sid = soaks[i] || null;
        const sk = sid ? GOURD_SOAKS[sid] : null;
        const angle = -Math.PI * 0.82 + (i / Math.max(1, maxSoaks - 1)) * (Math.PI * 0.64);
        const mx = gx + Math.cos(angle) * 78;
        const my = gy - 26 + Math.sin(angle) * 62;
        c.fillStyle = sk ? "rgba(8, 24, 32, 0.90)" : "rgba(8, 18, 24, 0.55)";
        c.strokeStyle = sk ? (SOAK_COLORS[sid] || "#70ffe6") : "rgba(226, 195, 147, 0.35)";
        c.lineWidth = sk ? 2 : 1;
        c.beginPath(); c.arc(mx, my, 15, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = sk ? (SOAK_COLORS[sid] || "#fff5d6") : "rgba(255,245,214,0.4)";
        c.font = 'bold 11px "Songti SC", "STSong", serif';
        c.textAlign = "center";
        c.fillText(sk ? sk.name.slice(0, 1) : "空", mx, my + 4);
      }

      // V7.2 Interactive 6 Physical Painted Wooden Bowls on right half of ui_workbench_gourd_shelf!
      for (const bw of GOURD_BOWL_SLOTS) {
        const bx = bw.fx * W, by = bw.fy * H;
        const brx = bw.rx * W, bry = bw.ry * H;
        const isActive = soaks.includes(bw.id);
        const isHov = state.gourd.hoverSoakId === bw.id;
        const col = SOAK_COLORS[bw.id] || "#70ffe6";
        if (isActive || isHov) {
          c.save();
          c.strokeStyle = isActive ? col : "#ffe89e";
          c.lineWidth = isActive ? 2.4 : 1.6;
          c.beginPath(); c.ellipse(bx, by + 3, brx * 0.96, bry * 0.82, 0, 0, Math.PI * 2); c.stroke();
          if (isActive) {
            c.globalCompositeOperation = "screen";
            const bg2 = c.createRadialGradient(bx, by, 4, bx, by, brx);
            bg2.addColorStop(0, col + "55");
            bg2.addColorStop(1, "rgba(0,0,0,0)");
            c.fillStyle = bg2;
            c.beginPath(); c.arc(bx, by, brx, 0, Math.PI * 2); c.fill();
          }
          c.restore();
        }
        // Subtle crisp wood-slip tag floating neatly above each bowl rim
        c.fillStyle = isActive ? "rgba(8, 28, 34, 0.90)" : "rgba(8, 16, 22, 0.72)";
        c.strokeStyle = isActive ? col : "rgba(226, 195, 147, 0.36)";
        c.lineWidth = 1;
        c.beginPath(); c.roundRect(bx - 26, by - bry - 10, 52, 16, 4); c.fill(); c.stroke();
        c.fillStyle = isActive ? col : "#e6d8bc";
        c.font = 'bold 9.5px "Songti SC", "STSong", serif';
        c.textAlign = "center";
        c.fillText(isActive ? `✓${bw.tag}` : bw.tag, bx, by - bry + 1.5);
      }

      // Flying glowing herbal essence particles arcing from clicked bowl into gourd mouth!
      const trails = state.gourd.trails || [];
      for (let i = trails.length - 1; i >= 0; i--) {
        const tr = trails[i];
        tr.t += dt;
        if (tr.t < 0) continue;
        const u = tr.t / tr.dur;
        if (u >= 1) { trails.splice(i, 1); continue; }
        const inv = 1 - u;
        const cxm = (tr.sx + tr.tx) * 0.5;
        const cym = Math.min(tr.sy, tr.ty) + tr.arc;
        const px = (inv * inv * tr.sx + 2 * inv * u * cxm + u * u * tr.tx) * W;
        const py = (inv * inv * tr.sy + 2 * inv * u * cym + u * u * tr.ty) * H;
        c.save();
        c.globalCompositeOperation = "screen";
        c.fillStyle = tr.col;
        c.globalAlpha = Math.sin(u * Math.PI);
        c.beginPath(); c.arc(px, py, 4.2, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // Bottom subtle liquid charge ruler on the gourd table
      const maxCh = computeMaxGourdCharges(game);
      const curCh = game.gourd ? Math.max(0, Math.floor(num(game.gourd.charges, maxCh))) : maxCh;
      c.fillStyle = "rgba(6, 15, 22, 0.82)";
      c.beginPath(); c.roundRect(12, H - 38, W - 24, 28, 6); c.fill();
      c.strokeStyle = "rgba(226, 195, 147, 0.32)";
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = "#ffe89e";
      c.font = "11.5px sans-serif";
      c.textAlign = "left";
      c.fillText(`灵酿 ${curCh}/${maxCh} 缕`, 22, H - 20);
      for (let i = 0; i < maxCh; i++) {
        c.fillStyle = i < curCh ? primaryCol : "rgba(255,255,255,0.14)";
        c.beginPath(); c.roundRect(102 + i * 18, H - 29, 13, 10, 3); c.fill();
      }
      c.textAlign = "right";
      c.fillStyle = syns.length > 0 ? "#ffe28a" : "#9dbab4";
      c.fillText(syns.length > 0 ? `★ 已激共鸣：${syns.map(s => s.name).join(" · ")}` : "搭配互补泡材可激【仙酿共鸣】", W - 20, H - 20);
    }

    // ---------- C. V7.2 CLEAN JADE APPRAISAL DESK, 2-STEP WINDOW GAMBLE & SWORD-CUT ----------
    function getJadeBoulderRects(W, H) {
      return [0, 1, 2].map(i => ({
        idx: i,
        cx: W * (0.21 + i * 0.29),
        cy: H * 0.50,
        rx: 68,
        ry: 58
      }));
    }

    function getJadePrices(g) {
      const fair = g && currentOmen(g).id === "fair";
      return fair
        ? { windowCost: 16, remainCost: 32, fullCost: 48, fair: true }
        : { windowCost: 20, remainCost: 40, fullCost: 60, fair: false };
    }

    function openJadeWindow(stoneIdx = null) {
      if (!game || state.jade.cutting) return false;
      if (isAllDaoLawsCollected(game)) {
        showToast("十五大道法则已全数参悟，无需再相玉！");
        return false;
      }
      if (game.jadeDeskWindowState) {
        showToast("当前案头已有开窗原石，请先决定【补尾款切法则】或【见好就收·雕琢成材】！");
        return false;
      }
      const prices = getJadePrices(game);
      if ((game.stones || 0) < prices.windowCost) {
        showToast(`擦石开窗需 ${prices.windowCost} 灵石（当前 ${num(game.stones)}）`);
        return false;
      }
      const idx = stoneIdx !== null ? stoneIdx : state.jade.selectedIdx;
      const sp = JADE_BOULDER_TYPES[idx] || JADE_BOULDER_TYPES[0];
      // Deterministic-fair roll persisted IMMEDIATELY before reveal so refreshing cannot reroll!
      const roll = Math.random();
      const grade = roll < 0.35 ? "imperial_violet" : roll < 0.80 ? "ice_emerald" : "vein_mineral";
      game.stones -= prices.windowCost;
      game.jadeDeskWindowState = {
        stoneIdx: idx,
        grade,
        paidWindow: prices.windowCost,
        remainCut: prices.remainCost,
        preferCats: sp.preferCats.slice(),
        stoneName: sp.name
      };
      state.jade.selectedIdx = idx;
      Sound.clang(1.35, 0.12);
      Sound.qiOrb(3);
      saveGame();
      updateHud();
      const gradeTitle = grade === "imperial_violet" ? "★ 帝王紫髓（补款断玉额外赠 +1 免费换韵！）"
        : grade === "ice_emerald" ? "✦ 冰种灵翠（玉质澄澈，适宜补款悟法则）"
        : "◇ 裂纹伴生矿（建议免费雕琢保底材料，见好就收）";
      showToast(`擦石开窗【${sp.name}】：${gradeTitle}`);
      if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("craft_wing", "jade");
      return true;
    }

    function salvageJadeWindow() {
      if (!game || !game.jadeDeskWindowState) return false;
      const ws = game.jadeDeskWindowState;
      game.jadeDeskWindowState = null;
      let msg = "";
      if (ws.grade === "vein_mineral") {
        game.inventory.core = (game.inventory.core || 0) + 1;
        game.inventory.herb = (game.inventory.herb || 0) + 2;
        game.inventory.dew = (game.inventory.dew || 0) + 1;
        msg = `雕琢伴生灵矿收材：获【妖核×1 · 凝气草×2 · 灵露×1】！`;
      } else {
        game.inventory.jade = (game.inventory.jade || 0) + 1;
        game.stones = (game.stones || 0) + 10;
        msg = `雕琢灵翠成器：获【地脉灵玉×1 · 灵石 +10】！`;
      }
      Sound.pluck(659.25, 0.10, 0.05, "triangle");
      showToast(msg);
      saveGame();
      updateHud();
      if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("craft_wing", "jade");
      return true;
    }

    function completeJadeWindowCut() {
      if (!game || !game.jadeDeskWindowState || state.jade.cutting) return false;
      const ws = game.jadeDeskWindowState;
      const cost = ws.remainCut || getJadePrices(game).remainCost;
      if ((game.stones || 0) < cost) {
        showToast(`补足尾款需 ${cost} 灵石（当前 ${num(game.stones)}），亦可免费选【雕琢成材】`);
        return false;
      }
      game.stones -= cost;
      game.jadeCuts = (game.jadeCuts || 0) + 1;
      const extraRerolls = ws.grade === "imperial_violet" ? 1 : 0;
      const idx = ws.stoneIdx;
      const preferCats = ws.preferCats || [];
      game.jadeDeskWindowState = null;
      unlockAchievement("ach_jade");
      saveGame();
      updateHud();
      triggerJadeSplitVisual(idx, preferCats, extraRerolls, null);
      return true;
    }

    function triggerJadeSplitVisual(idx, preferCats, extraRerolls = 0, slashLine = null) {
      const spec = JADE_BOULDER_TYPES[idx] || JADE_BOULDER_TYPES[0];
      state.jade.selectedIdx = idx;
      state.jade.cutStoneIdx = idx;
      state.jade.cutting = true;
      state.jade.cutT = 0.001;
      state.jade.pendingDraftCats = preferCats.slice();
      state.jade.pendingExtraRerolls = extraRerolls;
      const cv = document.getElementById("wb-jade-canvas");
      const W = cv ? cv.width : 560, H = cv ? cv.height : 254;
      const bRect = getJadeBoulderRects(W, H)[idx];
      state.jade.cutLine = slashLine || {
        x1: bRect.cx - 52, y1: bRect.cy - 48,
        x2: bRect.cx + 52, y2: bRect.cy + 46
      };
      state.jade.cutSparks = [];
      for (let k = 0; k < 30; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 120;
        state.jade.cutSparks.push({
          x: bRect.cx, y: bRect.cy,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20,
          life: 0.74, col: k % 2 === 0 ? spec.veinCol : "#ffe89e"
        });
      }
      Sound.slash(true, 1);
      Sound.clang(1.45, 0.14);
    }

    function beginJadeSwordCut(stoneIdx = null, slashLine = null) {
      if (!game || state.jade.cutting) return false;
      if (game.jadeDeskWindowState) {
        return completeJadeWindowCut();
      }
      if (isAllDaoLawsCollected(game)) {
        showToast("十五大道法则已全数参悟，无需再切玉！");
        return false;
      }
      const prices = getJadePrices(game);
      if ((game.stones || 0) < prices.fullCost) {
        showToast(`全额剖玉需 ${prices.fullCost} 灵石（当前 ${num(game.stones)}），可先耗 ${prices.windowCost} 石【擦石开窗】`);
        return false;
      }
      const idx = stoneIdx !== null ? stoneIdx : state.jade.selectedIdx;
      const spec = JADE_BOULDER_TYPES[idx] || JADE_BOULDER_TYPES[0];
      game.stones -= prices.fullCost;
      game.jadeCuts = (game.jadeCuts || 0) + 1;
      unlockAchievement("ach_jade");
      saveGame();
      updateHud();
      triggerJadeSplitVisual(idx, spec.preferCats, 0, slashLine);
      return true;
    }

    function drawJadeAppraisalCanvas(dt) {
      const cv = document.getElementById("wb-jade-canvas");
      if (!cv || !game) return;
      const c = cv.getContext("2d");
      const W = cv.width, H = cv.height;
      const jd = state.jade;
      const ws = game.jadeDeskWindowState || null;

      if (jd.cutting) {
        jd.cutT += dt;
        if (jd.cutT >= 0.80) {
          jd.cutting = false;
          jd.cutT = 0;
          const cats = jd.pendingDraftCats || [];
          const extraRerolls = jd.pendingExtraRerolls || 0;
          jd.pendingDraftCats = null;
          jd.pendingExtraRerolls = 0;
          const bName = (JADE_BOULDER_TYPES[jd.cutStoneIdx] && JADE_BOULDER_TYPES[jd.cutStoneIdx].name) || "太初原石";
          openIconicUpgradeDraft(`断玉见髓 · ${bName}${extraRerolls > 0 ? "（帝王紫髓+1换韵）" : ""}`, false, { source: "jade_wager", preferCats: cats, extraRerolls });
          return;
        }
      }

      // Clean V7.2 emerald velvet appraisal desk (ZERO pre-painted center rock clash!)
      const bgImg = IMG_CACHE.ui_workbench_jade_desk_clean || IMG_CACHE.ui_workbench_jade_cutting;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        c.drawImage(bgImg, 0, 0, W, H);
      } else {
        c.fillStyle = "#081a1c";
        c.fillRect(0, 0, W, H);
      }

      const sheet = IMG_CACHE.ui_jade_boulders_sheet;
      const hasSheet = Boolean(sheet && sheet.complete && sheet.naturalWidth > 0);
      const cellW = hasSheet ? sheet.naturalWidth / 3 : 320;
      const cellH = hasSheet ? sheet.naturalHeight / 2 : 320;
      const rects = getJadeBoulderRects(W, H);

      rects.forEach((rc, i) => {
        const sp = JADE_BOULDER_TYPES[i];
        const isSel = ws ? (ws.stoneIdx === i) : (jd.selectedIdx === i);
        const isWindowed = Boolean(ws && ws.stoneIdx === i);
        const isSplitting = Boolean(jd.cutting && jd.cutStoneIdx === i);
        const distLamp = Math.hypot(jd.pointerX - rc.cx, jd.pointerY - rc.cy);
        const lampStrength = Math.max(0, 1 - distLamp / 128);
        const drawW = 136, drawH = 128;

        // Soft velvet contact shadow
        c.fillStyle = "rgba(0, 0, 0, 0.48)";
        c.beginPath(); c.ellipse(rc.cx, rc.cy + 48, 54, 15, 0, 0, Math.PI * 2); c.fill();

        if (isSel) {
          c.strokeStyle = isWindowed ? "#ffe28a" : sp.veinCol;
          c.lineWidth = 2.2;
          c.beginPath(); c.ellipse(rc.cx, rc.cy + 47, 62, 18, 0, 0, Math.PI * 2); c.stroke();
        }

        const dimmed = Boolean(ws && ws.stoneIdx !== i);
        c.save();
        if (dimmed) c.globalAlpha = 0.42;

        if (hasSheet) {
          // Draw uncut rough boulder (Row 0) or cleaved luminous marrow (Row 1) when cutting!
          const showCleaved = isSplitting && jd.cutT >= 0.16;
          if (showCleaved) {
            const lift = Math.min(10, (jd.cutT - 0.16) * 18);
            c.save();
            c.globalCompositeOperation = "screen";
            const mg = c.createRadialGradient(rc.cx, rc.cy, 8, rc.cx, rc.cy, 76);
            mg.addColorStop(0, sp.coreCol);
            mg.addColorStop(0.55, sp.veinCol + "99");
            mg.addColorStop(1, "rgba(0,0,0,0)");
            c.fillStyle = mg;
            c.beginPath(); c.arc(rc.cx, rc.cy, 76, 0, Math.PI * 2); c.fill();
            c.restore();
            c.drawImage(sheet, i * cellW, cellH, cellW, cellH, rc.cx - drawW * 0.5, rc.cy - drawH * 0.5 - lift * 0.4, drawW, drawH);
          } else {
            c.drawImage(sheet, i * cellW, 0, cellW, cellH, rc.cx - drawW * 0.5, rc.cy - drawH * 0.5, drawW, drawH);
            // Lantern glow peek OR polished Open Window revealing true inner jade marrow!
            if (isWindowed) {
              const marrowColIdx = ws.grade === "imperial_violet" ? 2 : ws.grade === "ice_emerald" ? 0 : 1;
              c.save();
              c.beginPath();
              c.ellipse(rc.cx - 4, rc.cy - 2, 32, 24, -0.35, 0, Math.PI * 2);
              c.clip();
              c.drawImage(sheet, marrowColIdx * cellW, cellH, cellW, cellH, rc.cx - drawW * 0.5, rc.cy - drawH * 0.5, drawW, drawH);
              c.restore();
              c.strokeStyle = ws.grade === "imperial_violet" ? "#d69eff" : ws.grade === "ice_emerald" ? "#70ffe6" : "#ffbe76";
              c.lineWidth = 2.2;
              c.beginPath();
              c.ellipse(rc.cx - 4, rc.cy - 2, 32, 24, -0.35, 0, Math.PI * 2);
              c.stroke();
            } else if (lampStrength > 0.08 && !dimmed) {
              c.save();
              c.globalAlpha = lampStrength * 0.72;
              c.beginPath();
              c.arc(jd.pointerX, jd.pointerY, 34, 0, Math.PI * 2);
              c.clip();
              c.drawImage(sheet, i * cellW, cellH, cellW, cellH, rc.cx - drawW * 0.5, rc.cy - drawH * 0.5, drawW, drawH);
              c.restore();
            }
          }
        }
        c.restore();

        // Plaque beneath each boulder
        c.fillStyle = "rgba(6, 16, 22, 0.82)";
        c.beginPath(); c.roundRect(rc.cx - 64, rc.cy + 58, 128, 34, 5); c.fill();
        c.fillStyle = isSel ? "#fff5d6" : "#b8d4ce";
        c.font = 'bold 11.5px "Songti SC", "STSong", serif';
        c.textAlign = "center";
        c.fillText(sp.name, rc.cx, rc.cy + 73);
        c.fillStyle = isWindowed ? "#ffe28a" : isSel ? sp.veinCol : "rgba(226,195,147,0.72)";
        c.font = "10px sans-serif";
        const subLbl = isWindowed
          ? (ws.grade === "imperial_violet" ? "★帝王紫髓 (+1换韵)" : ws.grade === "ice_emerald" ? "✦冰种灵翠" : "◇裂纹伴生矿")
          : (lampStrength > 0.3 || isSel ? sp.tendency.replace("倾向", "") : "移入灵灯照皮");
        c.fillText(subLbl, rc.cx, rc.cy + 87);
      });

      if (!jd.cutting) {
        c.save();
        c.globalCompositeOperation = "screen";
        const lg = c.createRadialGradient(jd.pointerX, jd.pointerY, 6, jd.pointerX, jd.pointerY, 102);
        lg.addColorStop(0, "rgba(255, 228, 148, 0.36)");
        lg.addColorStop(0.5, "rgba(255, 198, 92, 0.12)");
        lg.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.fillStyle = lg;
        c.beginPath(); c.arc(jd.pointerX, jd.pointerY, 102, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      if (jd.dragStart && jd.dragEnd) {
        c.strokeStyle = "#70ffe6";
        c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(jd.dragStart.x, jd.dragStart.y); c.lineTo(jd.dragEnd.x, jd.dragEnd.y); c.stroke();
      }
      if (jd.cutting && jd.cutLine && jd.cutT < 0.35) {
        const a = 1 - jd.cutT / 0.35;
        c.strokeStyle = `rgba(255, 250, 214, ${a})`;
        c.lineWidth = 4.5 * a;
        c.beginPath(); c.moveTo(jd.cutLine.x1, jd.cutLine.y1); c.lineTo(jd.cutLine.x2, jd.cutLine.y2); c.stroke();
      }

      for (let i = jd.cutSparks.length - 1; i >= 0; i--) {
        const sp = jd.cutSparks[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 120 * dt; sp.life -= dt;
        if (sp.life <= 0) { jd.cutSparks.splice(i, 1); continue; }
        c.fillStyle = sp.col;
        c.globalAlpha = Math.max(0, sp.life / 0.74);
        c.beginPath(); c.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }

      c.fillStyle = "rgba(6, 14, 20, 0.80)";
      c.beginPath(); c.roundRect(14, 10, W - 28, 26, 5); c.fill();
      c.fillStyle = "#ffe89e";
      c.font = "11.5px sans-serif";
      c.textAlign = "center";
      c.fillText(
        jd.cutting ? "✦ 一剑断玉 · 灵髓初现…"
          : ws ? "已开天窗见髓：请在下方抉择【补尾款悟法则】或【免费雕琢收材】"
          : "移灯照皮免费相石 · 择石后可先【20石擦石开窗】，或直接划剑全额剖玉",
        W * 0.5, 27
      );
    }

    // ---------- D. INLINE PURPLE-STAR CAULDRON FIRE-CONTROL ----------
    function startInlinePillFire(recId) {
      if (!game || !RECIPES[recId]) return false;
      if (!guardNotInTribulation("紫微控火炼丹")) return false;
      if (!guardNotPracticeMode("紫微控火炼丹")) return false;
      const rec = RECIPES[recId];
      if (rec.reqCauldronLv && getSanctumLevel(game, "cauldron") < rec.reqCauldronLv) {
        showToast(`需紫微丹鼎 Lv.${rec.reqCauldronLv} 方可炼制！`);
        return false;
      }
      const bd = computeRecipeCostBreakdown(game, rec);
      if (game.stones < bd.totalStoneCost) {
        showToast(`灵石不足（共需 ${bd.totalStoneCost} 灵石）`);
        return false;
      }
      if (bd.hasMissing) {
        openAlchemyBuyConfirmModal(recId, "quick");
        return false;
      }
      const sb = getSanctumBonuses(game);
      const bonusW = (game.perk === "medicine_sage" ? 0.10 : 0) +
        (currentOmen(game).id === "alchemy_star" ? 0.08 : 0) +
        (hasLaw(game, "nine_pill") ? 0.08 : 0) + sb.alchemySweetBonus;
      const pf = state.pillFurnace;
      pf.active = true;
      pf.recipeId = recId;
      pf.sweetWidth = Math.min(0.56, 0.24 + bonusW);
      pf.sweetStart = 0.50 - pf.sweetWidth * 0.5;
      pf.pos = 0.08;
      pf.dir = 1;
      pf.speed = 1.05;
      pf.lastResult = `【${ITEMS[rec.output].name}】文武控火中——盯准中央金火温区落印收丹，必额外多成 1 枚并赠丹道永久气血！`;
      Sound.drum(0.14);
      if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("craft_wing", "alchemy");
      return true;
    }

    function strikeInlinePillFire() {
      const pf = state.pillFurnace;
      if (!game || !pf.active) return false;
      pf.active = false;
      const rec = RECIPES[pf.recipeId] || RECIPES.healing;
      const bd = computeRecipeCostBreakdown(game, rec);
      if (game.stones < bd.totalStoneCost) {
        showToast(`灵石不足（共需 ${bd.totalStoneCost} 灵石），本次未扣费`);
        return false;
      }
      game.stones -= bd.totalStoneCost;
      Object.entries(rec.inputs || {}).forEach(([k, req]) => {
        game.inventory[k] = Math.max(0, (game.inventory[k] || 0) - req);
      });
      const outSpec = ITEMS[rec.output];
      const inSweet = pf.pos >= pf.sweetStart && pf.pos <= pf.sweetStart + pf.sweetWidth;
      const baseCount = hasLaw(game, "nine_pill") ? 2 : 1;
      const count = inSweet ? baseCount + 1 : baseCount;
      game.inventory[rec.output] = (game.inventory[rec.output] || 0) + count;
      if (getSanctumLevel(game, "cauldron") >= 4) {
        game.inventory.healing_pill = (game.inventory.healing_pill || 0) + 1;
      }
      game.immortalPills = (game.immortalPills || 0) + 1;
      const ageRes = advanceLifespanMonths(Math.max(1, Math.floor(num(rec.months, 3))), "alchemy");
      const ageTxt = ageRes && ageRes.aged > 0 ? ` · 耗寿 ${ageRes.aged} 月` : "";
      unlockAchievement("ach_pill");
      if (inSweet) {
        const bRes = grantPermanentStatBonus(game, { hp: 20, atk: 4, source: "alchemy" });
        Sound.fanfare();
        Sound.clang(1.2, 0.14);
        pf.lastResult = `★ 仙品云纹成丹！获【${outSpec.name}】×${count}（永久气血 +${bRes.grantedHp} · 剑攻 +${bRes.grantedAtk}${ageTxt}）`;
      } else {
        Sound.qiOrb(4);
        const bRes = grantPermanentStatBonus(game, { hp: 6, source: "alchemy" });
        pf.lastResult = `成丹【${outSpec.name}】×${count}（永久气血 +${bRes.grantedHp}${ageTxt}，落入中央金区可成仙品双丹）`;
      }
      showToast(pf.lastResult);
      saveGame();
      updateHud();
      if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("craft_wing", "alchemy");
      return true;
    }

    function drawInlinePillFurnaceCanvas(dt) {
      const cv = document.getElementById("wb-furnace-mini-canvas");
      if (!cv || !game) return;
      const pf = state.pillFurnace;
      if (pf.active) {
        pf.pos += pf.dir * pf.speed * dt;
        if (pf.pos >= 0.96) { pf.pos = 0.96; pf.dir = -1; }
        if (pf.pos <= 0.04) { pf.pos = 0.04; pf.dir = 1; }
      }
      const c = cv.getContext("2d");
      const W = cv.width, H = cv.height;
      c.clearRect(0, 0, W, H);
      const bg = c.createLinearGradient(0, 0, W, 0);
      bg.addColorStop(0, "#08161f");
      bg.addColorStop(0.5, "#112834");
      bg.addColorStop(1, "#08161f");
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Track
      const tx = 28, ty = 52, tw = W - 56, th = 26;
      c.fillStyle = "rgba(4, 10, 15, 0.88)";
      c.strokeStyle = "rgba(226, 195, 147, 0.45)";
      c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(tx, ty, tw, th, 13); c.fill(); c.stroke();

      // Golden sweet zone
      const sx = tx + pf.sweetStart * tw;
      const sw = pf.sweetWidth * tw;
      const sg = c.createLinearGradient(sx, ty, sx + sw, ty);
      sg.addColorStop(0, "rgba(255, 190, 92, 0.45)");
      sg.addColorStop(0.5, "rgba(255, 232, 148, 0.85)");
      sg.addColorStop(1, "rgba(255, 190, 92, 0.45)");
      c.fillStyle = sg;
      c.beginPath(); c.roundRect(sx, ty + 2, sw, th - 4, 10); c.fill();

      // Needle
      const nx = tx + pf.pos * tw;
      const inSweet = pf.pos >= pf.sweetStart && pf.pos <= pf.sweetStart + pf.sweetWidth;
      c.fillStyle = inSweet ? "#70ffe6" : "#fff5d6";
      c.shadowColor = inSweet ? "#70ffe6" : "#ffbe76";
      c.shadowBlur = 12;
      c.beginPath(); c.roundRect(nx - 4, ty - 8, 8, th + 16, 4); c.fill();
      c.shadowBlur = 0;

      c.fillStyle = "#ffe89e";
      c.font = 'bold 12px "Songti SC", "STSong", serif';
      c.textAlign = "center";
      c.fillText("仙品金火区（落印成双丹 + 永久气血）", sx + sw * 0.5, ty - 14);
      c.fillStyle = "#9de8dc";
      c.font = "11px sans-serif";
      c.fillText("点击轨道或下方按钮【凝火收丹】", W * 0.5, ty + th + 24);
    }

    // ---------- E. SECT DEFENSE TACTICAL SANDTABLE CANVAS ----------
    function getDefenseTowerNodes(W, H, hasThird) {
      const nodes = [
        { idx: 0, name: "西护山剑塔", x: W * 0.28, y: H * 0.54 },
        { idx: 1, name: "东护山剑塔", x: W * 0.72, y: H * 0.54 }
      ];
      if (hasThird) nodes.push({ idx: 2, name: "北护山剑塔", x: W * 0.50, y: H * 0.25 });
      return nodes;
    }

    function drawDefenseSandtableCanvas() {
      const cv = document.getElementById("wb-defense-canvas");
      if (!cv || !game) return;
      const c = cv.getContext("2d");
      const W = cv.width, H = cv.height;
      const sb = getSanctumBonuses(game);
      const plan = Array.isArray(game.sanctumDefenseTowerPlan) ? game.sanctumDefenseTowerPlan : ["guard_core", "intercept_near", "focus_boss"];
      const doctrineId = game.sanctumDefenseDoctrine || "sword_rain";
      const docSpec = SANCTUM_DEFENSE_DOCTRINES.find(d => d.id === doctrineId) || SANCTUM_DEFENSE_DOCTRINES[0];

      // Dark tactical courtyard blueprint
      const bgImg = IMG_CACHE.arena_sanctum_hub;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        c.drawImage(bgImg, 0, 0, W, H);
        c.fillStyle = "rgba(6, 15, 23, 0.76)";
        c.fillRect(0, 0, W, H);
      } else {
        c.fillStyle = "#08141d";
        c.fillRect(0, 0, W, H);
      }

      const cx = W * 0.50, cy = H * 0.56;

      // Animated wave invasion lanes (West, East, North)
      const lanes = [
        { label: "一波 · 西坡妖狼", x0: 26, y0: H * 0.58, col: "#ff9e78" },
        { label: "二波 · 东西夹击", x0: W - 26, y0: H * 0.58, col: "#ff7979" },
        { label: "三波 · 北麓雷狱魔将", x0: W * 0.50, y0: 20, col: "#ff5263" }
      ];
      lanes.forEach((ln, idx) => {
        const dashOff = -(state.time * 28) % 18;
        c.strokeStyle = ln.col + "99";
        c.lineWidth = idx === 2 ? 2.6 : 1.8;
        c.setLineDash([8, 6]);
        c.lineDashOffset = dashOff;
        c.beginPath(); c.moveTo(ln.x0, ln.y0); c.lineTo(cx, cy); c.stroke();
        c.setLineDash([]);
        c.fillStyle = ln.col;
        c.font = "10.5px sans-serif";
        c.textAlign = idx === 0 ? "left" : idx === 1 ? "right" : "center";
        c.fillText(ln.label, idx === 0 ? 16 : idx === 1 ? W - 16 : cx, idx === 2 ? 16 : H * 0.44);
      });

      // Doctrine resonance circle around core
      c.strokeStyle = docSpec.color + "88";
      c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, 56 + Math.sin(state.time * 2.2) * 3, 0, Math.PI * 2); c.stroke();

      // Spirit Vein Core centerpiece
      c.fillStyle = "rgba(14, 48, 56, 0.92)";
      c.strokeStyle = "#70ffe6";
      c.lineWidth = 2.4;
      c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#fff5d6";
      c.font = 'bold 11.5px "Songti SC", "STSong", serif';
      c.textAlign = "center";
      c.fillText("灵核", cx, cy + 4);
      c.fillStyle = "#9de8dc";
      c.font = "10px sans-serif";
      c.fillText(`血 ${1200 + sb.coreHpBonus}`, cx, cy + 37);

      // Clickable Sword Towers
      const modeMeta = {
        guard_core:     { lbl: "护核", col: "#70ffe6" },
        intercept_near: { lbl: "拦近", col: "#ffbe76" },
        focus_boss:     { lbl: "压强敌", col: "#ffe28a" }
      };
      const nodes = getDefenseTowerNodes(W, H, sb.hasThirdTower);
      nodes.forEach(tw => {
        const m = modeMeta[plan[tw.idx] || "guard_core"] || modeMeta.guard_core;
        const isHov = state.defense.hoverTowerIdx === tw.idx;
        c.fillStyle = m.col + (isHov ? "38" : "1c");
        c.beginPath(); c.arc(tw.x, tw.y, isHov ? 42 : 34, 0, Math.PI * 2); c.fill();

        c.fillStyle = "rgba(9, 22, 33, 0.94)";
        c.strokeStyle = m.col;
        c.lineWidth = isHov ? 2.6 : 1.8;
        c.beginPath(); c.arc(tw.x, tw.y, 20, 0, Math.PI * 2); c.fill(); c.stroke();

        c.fillStyle = m.col;
        c.font = 'bold 11px "Songti SC", "STSong", serif';
        c.textAlign = "center";
        c.fillText(m.lbl, tw.x, tw.y + 4);
        c.fillStyle = "#fff5d6";
        c.font = "10.5px sans-serif";
        c.fillText(tw.name, tw.x, tw.y + 33);
      });

      if (!sb.hasThirdTower) {
        c.strokeStyle = "rgba(255,245,214,0.22)";
        c.setLineDash([4, 4]);
        c.beginPath(); c.arc(W * 0.50, H * 0.25, 18, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
        c.fillStyle = "rgba(255,245,214,0.45)";
        c.font = "10px sans-serif";
        c.textAlign = "center";
        c.fillText("北塔 (大阵Lv.3解封)", W * 0.50, H * 0.25 + 31);
      }

      c.fillStyle = "rgba(6, 14, 20, 0.80)";
      c.beginPath(); c.roundRect(12, H - 28, W - 24, 20, 4); c.fill();
      c.fillStyle = "#ffe89e";
      c.font = "10.5px sans-serif";
      c.textAlign = "center";
      c.fillText(`当前主阵：【${docSpec.name}】(${docSpec.badge}) · 点击沙盘剑塔可直接切换索敌策略`, W * 0.5, H - 14);
    }

    // ---------- POINTER BINDINGS FOR ALL INTERACTIVE CANVASES ----------
    function canvasPos(cv, ev) {
      const r = cv.getBoundingClientRect();
      return {
        x: ((ev.clientX - r.left) / Math.max(1, r.width)) * cv.width,
        y: ((ev.clientY - r.top) / Math.max(1, r.height)) * cv.height
      };
    }

    function bindCanvasInteractions() {
      document.addEventListener("pointermove", (ev) => {
        if (!isModalOpen()) return;
        const jCv = document.getElementById("wb-jade-canvas");
        if (jCv && ev.target === jCv) {
          const p = canvasPos(jCv, ev);
          state.jade.pointerX = p.x;
          state.jade.pointerY = p.y;
          state.jade.hovering = true;
          if (state.jade.dragStart) state.jade.dragEnd = p;
        }
        const gCv = document.getElementById("wb-gourd-canvas");
        if (gCv && ev.target === gCv) {
          const p = canvasPos(gCv, ev);
          const nx = p.x / Math.max(1, gCv.width), ny = p.y / Math.max(1, gCv.height);
          const hitB = GOURD_BOWL_SLOTS.find(b => Math.hypot((nx - b.fx) / b.rx, (ny - b.fy) / b.ry) <= 1.08);
          state.gourd.hoverSoakId = hitB ? hitB.id : null;
          gCv.style.cursor = hitB ? "pointer" : "default";
        }
        const dCv = document.getElementById("wb-defense-canvas");
        if (dCv && ev.target === dCv && game) {
          const p = canvasPos(dCv, ev);
          const sb = getSanctumBonuses(game);
          const nodes = getDefenseTowerNodes(dCv.width, dCv.height, sb.hasThirdTower);
          const hit = nodes.find(tw => Math.hypot(p.x - tw.x, p.y - tw.y) <= 28);
          state.defense.hoverTowerIdx = hit ? hit.idx : -1;
          dCv.style.cursor = hit ? "pointer" : "default";
        }
      });

      document.addEventListener("pointerdown", (ev) => {
        if (!isModalOpen() || !game) return;
        const t = ev.target;

        // 1. Spirit Eye Canvas direct click -> 3-breath Qi circulation
        if (t && t.id === "wb-spirit-eye-canvas") {
          pulseSpiritBreath();
          return;
        }

        // 2. Inline Purple-Star Cauldron Fire-Control track click
        if (t && t.id === "wb-furnace-mini-canvas" && state.pillFurnace.active) {
          strikeInlinePillFire();
          return;
        }

        // 2b. Gourd Shelf Canvas direct click on the 6 painted wooden herb bowls!
        if (t && t.id === "wb-gourd-canvas") {
          const p = canvasPos(t, ev);
          const nx = p.x / Math.max(1, t.width), ny = p.y / Math.max(1, t.height);
          const hitB = GOURD_BOWL_SLOTS.find(b => Math.hypot((nx - b.fx) / b.rx, (ny - b.fy) / b.ry) <= 1.08);
          if (hitB) {
            if (!game.gourd) refillImmortalGourd();
            v6GourdHoverSoakId = hitB.id;
            const idx = game.gourd.soaks.indexOf(hitB.id);
            const maxSoaks = getMaxGourdSoaks(game);
            if (idx >= 0) game.gourd.soaks.splice(idx, 1);
            else {
              while (game.gourd.soaks.length >= maxSoaks) game.gourd.soaks.shift();
              game.gourd.soaks.push(hitB.id);
            }
            triggerGourdSplash(hitB.id);
            Sound.qiOrb(3);
            saveGame();
            updateHud();
            if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("craft_wing", "gourd");
          }
          return;
        }

        // 3. Tiangong Sword Forge Canvas direct click on blade segments!
        if (t && t.id === "craft-minigame-canvas" && craftMinigame.open && craftMinigame.mode === "forge" && craftMinigame.forgeActive && !craftMinigame.forgeDone) {
          const p = canvasPos(t, ev);
          if (craftMinigame.forgePhase === "quench") {
            if (typeof executeTiangongQuench === "function") executeTiangongQuench();
            return;
          }
          const segIdx = p.x < t.width * 0.36 ? 0 : p.x < t.width * 0.65 ? 1 : 2;
          if (craftMinigame.forgeSelSeg === segIdx && craftMinigame.billet[segIdx] > 0) {
            // Clicking already-selected segment strikes immediately!
            strikeTaixuCraftMinigame(false);
          } else {
            craftMinigame.forgeSelSeg = segIdx;
            if (typeof refreshTaixuCraftPanelUi === "function") refreshTaixuCraftPanelUi();
          }
          return;
        }

        // 4. Jade Appraisal Boulder click / start sword-swipe cut
        if (t && t.id === "wb-jade-canvas" && !state.jade.cutting) {
          const p = canvasPos(t, ev);
          const rects = getJadeBoulderRects(t.width, t.height);
          const hit = rects.find(rc => Math.hypot(p.x - rc.cx, p.y - rc.cy) <= 64);
          if (hit && !game.jadeDeskWindowState) {
            state.jade.selectedIdx = hit.idx;
            state.jade.dragStart = p;
            state.jade.dragEnd = p;
            const infoEl = document.getElementById("wb-jade-selected-info");
            const sp = JADE_BOULDER_TYPES[hit.idx];
            if (infoEl && sp) {
              infoEl.innerHTML = `<strong style="color:${sp.veinCol};">${sp.name}（${sp.origin}）</strong><div style="font-size:11px;color:#d6eee8;margin-top:2px;">${sp.veinDesc} · ${sp.tendency}</div>`;
            }
          }
          return;
        }

        // 5. Sect Defense Tactical Sandtable direct tower click
        if (t && t.id === "wb-defense-canvas") {
          const p = canvasPos(t, ev);
          const sb = getSanctumBonuses(game);
          const nodes = getDefenseTowerNodes(t.width, t.height, sb.hasThirdTower);
          const hit = nodes.find(tw => Math.hypot(p.x - tw.x, p.y - tw.y) <= 28);
          if (hit) {
            if (!Array.isArray(game.sanctumDefenseTowerPlan)) game.sanctumDefenseTowerPlan = ["guard_core", "intercept_near", "focus_boss"];
            const order = ["guard_core", "intercept_near", "focus_boss"];
            const cur = game.sanctumDefenseTowerPlan[hit.idx] || "guard_core";
            game.sanctumDefenseTowerPlan[hit.idx] = order[(order.indexOf(cur) + 1) % order.length];
            Sound.pluck(587.33, 0.08, 0.04, "triangle");
            saveGame();
            if (typeof openSanctumWorkbench === "function") openSanctumWorkbench("council_hall", "defense");
          }
        }
      });

      document.addEventListener("pointerup", () => {
        const jd = state.jade;
        if (jd.dragStart && jd.dragEnd) {
          const dist = Math.hypot(jd.dragEnd.x - jd.dragStart.x, jd.dragEnd.y - jd.dragStart.y);
          const line = { x1: jd.dragStart.x, y1: jd.dragStart.y, x2: jd.dragEnd.x, y2: jd.dragEnd.y };
          jd.dragStart = null;
          jd.dragEnd = null;
          // Swipe >= 42px across the chosen boulder cuts it cleanly!
          if (dist >= 42 && !jd.cutting) {
            beginJadeSwordCut(jd.selectedIdx, line);
          }
        }
      });
    }

    bindCanvasInteractions();

    function tick(dt) {
      const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      state.time += stepDt;
      if (!isModalOpen()) {
        if (state.breath.active) state.breath.active = false;
        if (state.pillFurnace.active) state.pillFurnace.active = false;
        return;
      }
      drawSpiritEyeCanvas(stepDt);
      drawGourdCanvas(stepDt);
      drawJadeAppraisalCanvas(stepDt);
      drawInlinePillFurnaceCanvas(stepDt);
      drawDefenseSandtableCanvas();
    }

    return {
      state,
      tick,
      MERIDIAN_ACUPOINTS,
      startSpiritBreathRitual,
      pulseSpiritBreath,
      computeSafeTimelapsePlan,
      startSpiritEyeTimelapse,
      pulseMeridianNode,
      triggerGourdSplash,
      getJadePrices,
      openJadeWindow,
      salvageJadeWindow,
      completeJadeWindowCut,
      beginJadeSwordCut,
      startInlinePillFire,
      strikeInlinePillFire
    };
  })();

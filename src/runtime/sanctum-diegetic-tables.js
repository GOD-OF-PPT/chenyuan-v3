  // ==================== V8.0 DIEGETIC FULL-CANVAS SANCTUM CRAFT TABLES & IN-COURTYARD TEA STRIP ====================
  // Replaces V7 `.wb-shell` SaaS multi-tab dashboards with 5 tactile full-canvas Oriental workshops:
  //   1. alchemy             — 紫微丹鼎：三段看火投药 + 风箱控温 + 寒露镇丹毒 + 拍鼎起丹 (`masteredRecipes` 门禁丹童代炼)
  //   2. forge               — 天工剑炉：红铁冷却剑坯 + 鼠标化锤定点落锤(根/脊/锋) + 鼓风复燃 + 寒泉入水淬火(含仙装强化)
  //   3. spirit_eye          — 聚气灵眼：内视任督十二重楼真气冲脉 + 震碎气滞 + 规避心魔 + 实景洞府渡劫
  //   4. jade_gourd          — 相玉切石案(灵灯透视玉脉+自由划剑切石) & 九转仙葫席(药碗投材酿酒即时品鉴)
  //   5. sandtable_scripture — 九州活态灵脉沙盘(魔潮异动事件/克制驻防/启护山阵) & 藏经剑谱台(三枚玉简翻牌+4式水墨连招预览)

  const V8SanctumTables = (() => {
    const W = 1040;
    const H = 560;
    const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

    let overlayEl = null;
    let canvasEl = null;
    let ctx = null;
    let companionStripEl = null;
    let activeStation = null; // null | "alchemy" | "forge" | "spirit_eye" | "jade_gourd" | "sandtable_scripture"
    let rafId = null;
    let lastTs = 0;
    let pointerDown = false;
    let mx = W * 0.5, my = H * 0.5;
    let sparks = [];
    let steamPuffs = [];
    let anvilShake = 0;

    // 1. Alchemy (`紫微丹鼎`) real-time tactile state
    const alch = {
      recipeId: "healing",
      running: false,
      stage: 0,           // 0=warm(君药), 1=boil(臣药), 2=condense(佐引), 3=lid-slap!
      temp: 22,
      bellowsHeld: false,
      herbDropped: [false, false, false],
      flyingHerb: null,
      toxicActive: false,
      toxicProg: 0,
      toxicCooldown: 2.8,
      qualityScore: 0,
      lidReady: false,
      lidTimer: 0,
      bannerMsg: "择定丹方后点【起火开炉】：控温并按序投入君、臣、佐三味灵药"
    };

    // 2. Sword Forge (`天工剑炉`) real-time tactile state
    const forge = {
      mode: "gear",       // "gear" (enhance equipped +1) | "tiangong" (forge new spirit blade / rift)
      slot: "weapon",
      active: false,
      phase: "heat",      // "heat" | "quench" | "done"
      heat: 88,           // cools over time; must be >= 50 to shape effectively
      shapeProg: 0,       // 0..100
      qualityPts: 0,
      strikes: 0,
      maxStrikes: 7,
      stars: [],          // [{ zone: 0|1|2, x, y, r, hit: false }]
      hammerSwing: 0,
      bannerMsg: "择定待锻神兵或仙装，拉风箱复燃赤金高温，直接瞄准剑身星位落锤！"
    };

    // 3. Spirit Eye Inner-Vision Meridian (`聚气灵眼内视经脉`) state
    const eye = {
      active: false,
      nodeIdx: 0,         // 0..4 (丹田 -> 膻中 -> 百会 -> 灵台 -> 紫府)
      orbX: 200,
      orbY: 430,
      pulseWave: 0,
      clarity: 100,
      blockages: [],      // [{ x, y, hp, maxHp, name }]
      demons: [],         // [{ x, y, vx, vy, r }]
      cyclesDone: 0,
      bannerMsg: "点击【运功内视】，牵引真气珠沿任督灵河前行，点击震碎气滞关隘并避开心魔！"
    };

    // 4. Jade Appraisal & Gourd Table (`相玉切石案 & 九转仙葫席`) state
    const jg = {
      subTab: "jade",     // "jade" | "gourd"
      // Jade cutting freehand sword line
      boulderActive: false,
      veinPts: [],        // hidden spline curve [{x,y}, ...]
      veinGrade: 1,       // 1=jade, 2=lotus, 3=mythic
      cutting: false,
      cutPath: [],        // player dragged stroke
      cutResult: null,    // { score, splitAnim, label }
      // Gourd bowl toss
      flyingSoak: null,
      sipGlow: 0,
      bannerMsg: "移动灵灯透视石皮玉脉，按住鼠标左键沿玉脉自由挥剑划切！"
    };

    // 5. Kyushu Live Sandtable & Scripture Stand (`九州活沙盘 & 藏经剑谱台`) state
    const ss = {
      subTab: "sandtable", // "sandtable" | "scripture"
      selectedNodeId: "qinglan_vein",
      mannequinT: 0,
      bannerMsg: "观览九州灵脉异动：遣克制故人驻守可化魔潮为双倍奇珍！"
    };

    const EYE_PATH = [
      { x: 190, y: 440, name: "丹田气海" },
      { x: 350, y: 310, name: "中脘灵枢" },
      { x: 520, y: 175, name: "百会天关" },
      { x: 700, y: 295, name: "灵台玉府" },
      { x: 855, y: 425, name: "紫府归元" }
    ];

    const LEYLINE_EVENT_TEMPLATES = [
      { id: "wolf_raid",    nodeId: "qinglan_vein", title: "青岚魔潮夜袭", desc: "妖狼窥伺灵矿 · 遣【裴照】镇守可斩魔获双倍灵石", bestNpc: "pei",  color: "#ff7e6b", rewardStones: 65, mat: "core" },
      { id: "frost_surge",  nodeId: "cold_pool",    title: "寒潭灵脉井喷", desc: "冰髓溢出寒潭 · 遣【沈清禾】采撷获双倍月华莲", bestNpc: "shen", color: "#80ecff", rewardStones: 55, mat: "lotus" },
      { id: "sword_echo",   nodeId: "sword_mound",  title: "剑冢古意共鸣", desc: "万剑残灵躁动 · 遣【砚尘】观镜定脉获双倍地脉玉", bestNpc: "yan",  color: "#d69eff", rewardStones: 75, mat: "jade" },
      { id: "star_omen",    nodeId: "qingyun_peak", title: "青云星象异变", desc: "天枢星辉垂落 · 遣【陆玄松】推演获鸿蒙星魄+15", bestNpc: "lu",   color: "#ffe28a", rewardStones: 70, mat: "dew" }
    ];

    function isRecipeMastered(g, recId) {
      return Boolean(g && g.masteredRecipes && g.masteredRecipes[recId]);
    }

    function markRecipeMastered(g, recId) {
      if (!g || !recId) return;
      if (!g.masteredRecipes || typeof g.masteredRecipes !== "object") g.masteredRecipes = {};
      g.masteredRecipes[recId] = true;
    }

    function ensureLeylineEvents(g) {
      if (!g) return {};
      if (!g.leylineEvents || typeof g.leylineEvents !== "object") g.leylineEvents = {};
      if (!g.leylineEvents.activeId) {
        const idx = Math.floor((num(g.elapsedMonths, 0) + num(g.wins, 0)) % LEYLINE_EVENT_TEMPLATES.length);
        const tpl = LEYLINE_EVENT_TEMPLATES[idx] || LEYLINE_EVENT_TEMPLATES[0];
        g.leylineEvents = { activeId: tpl.id, resolved: false, count: num(g.leylineEvents.count, 0) };
      }
      return g.leylineEvents;
    }

    function pushSparks(x, y, count = 14, col = "#ffcf6e") {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 220;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 65, life: 0.35 + Math.random() * 0.35, maxLife: 0.7, col });
      }
    }

    function pushSteam(x, y, count = 12, col = "rgba(210, 248, 244, 0.55)") {
      for (let i = 0; i < count; i++) {
        steamPuffs.push({
          x: x + (Math.random() - 0.5) * 90,
          y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 35,
          vy: -45 - Math.random() * 65,
          r: 18 + Math.random() * 26,
          life: 0.8 + Math.random() * 0.6,
          maxLife: 1.4,
          col
        });
      }
    }

    function ensureDom() {
      if (!overlayEl && typeof document !== "undefined") {
        overlayEl = document.createElement("div");
        overlayEl.id = "v8-diegetic-station";
        overlayEl.setAttribute("role", "dialog");
        overlayEl.setAttribute("aria-modal", "true");
        overlayEl.innerHTML = `
          <div class="v8-station-frame">
            <div class="v8-station-topbar">
              <div class="v8-station-title-wrap">
                <span class="v8-station-seal" id="v8-st-seal">器物工坊</span>
                <div>
                  <div class="v8-station-title" id="v8-st-title">紫微丹鼎</div>
                  <div class="v8-station-sub" id="v8-st-sub">实景器物交互</div>
                </div>
              </div>
              <button type="button" class="v8-station-exit" id="v8-st-exit">收功回院 [Esc]</button>
            </div>
            <div class="v8-station-canvas-shell">
              <canvas id="v8-station-canvas" width="${W}" height="${H}"></canvas>
            </div>
            <div class="v8-station-dock" id="v8-st-dock"></div>
          </div>
        `;
        document.body.appendChild(overlayEl);
        canvasEl = overlayEl.querySelector("#v8-station-canvas");
        ctx = canvasEl.getContext("2d");

        overlayEl.querySelector("#v8-st-exit").addEventListener("click", () => close());
        overlayEl.addEventListener("click", (ev) => {
          if (ev.target === overlayEl) close();
        });
        canvasEl.addEventListener("pointermove", onCanvasPointerMove);
        canvasEl.addEventListener("pointerdown", onCanvasPointerDown);
        window.addEventListener("pointerup", onCanvasPointerUp);
        window.addEventListener("keydown", onStationKeyDown, true);
        window.addEventListener("keyup", onStationKeyUp, true);
      }
      if (!companionStripEl && typeof document !== "undefined") {
        companionStripEl = document.createElement("div");
        companionStripEl.id = "v8-companion-strip";
        document.body.appendChild(companionStripEl);
      }
    }

    function toCanvasXY(ev) {
      if (!canvasEl) return { x: W * 0.5, y: H * 0.5 };
      const r = canvasEl.getBoundingClientRect();
      return {
        x: ((ev.clientX - r.left) / Math.max(1, r.width)) * W,
        y: ((ev.clientY - r.top) / Math.max(1, r.height)) * H
      };
    }

    // ==================== OPEN / CLOSE ====================
    function open(station, opts = {}) {
      if (!game) return false;
      if (typeof guardNotInTribulation === "function" && !guardNotInTribulation("洞府工坊")) return false;
      closeCompanionStrip();
      if (typeof closeModal === "function") closeModal();
      if (typeof closeDrawer === "function") closeDrawer();
      ensureDom();

      // Smooth camera zoom toward the courtyard station prop before presenting the tactile table
      if (opts && Number.isFinite(opts.propX) && typeof arena !== "undefined" && arena) {
        arena.camFocusX = opts.propX;
        arena.camFocusY = opts.propY;
        arena.camFocusT = 0.55;
        arena.camZoom = 1.15;
      }

      activeStation = station;
      sparks = [];
      steamPuffs = [];
      anvilShake = 0;

      if (station === "alchemy") {
        alch.running = false;
        alch.stage = 0;
        alch.temp = 24;
        alch.bellowsHeld = false;
        alch.herbDropped = [false, false, false];
        alch.toxicActive = false;
        alch.lidReady = false;
        if (opts.recipeId && RECIPES[opts.recipeId]) alch.recipeId = opts.recipeId;
        alch.bannerMsg = "择定丹方点【起火开炉】：按住风箱/Space 升温，于对应温区点左侧药碟投药！";
      } else if (station === "forge") {
        forge.active = false;
        forge.phase = "heat";
        forge.heat = 86;
        forge.shapeProg = 0;
        forge.stars = [];
        forge.bannerMsg = "择定【在身仙装淬火】或【天工铸剑】，点【引火开锻】后直接点击剑身红热星位落锤！";
      } else if (station === "spirit_eye") {
        eye.active = false;
        eye.nodeIdx = 0;
        eye.orbX = EYE_PATH[0].x;
        eye.orbY = EYE_PATH[0].y;
        eye.clarity = 100;
        eye.bannerMsg = "点【引气内视】沿任督灵河牵引真气珠，点击震碎气滞关隘；修为满则可直引实景雷劫！";
      } else if (station === "jade_gourd") {
        jg.subTab = opts.subTab === "gourd" ? "gourd" : "jade";
        jg.boulderActive = false;
        jg.cutPath = [];
        jg.cutResult = null;
        jg.bannerMsg = jg.subTab === "jade"
          ? "点【取原石上案】，移动照玉灵灯窥探玉脉，再按住左键沿玉脉自由挥剑划切！"
          : "点击案旁药碗将灵材投入九转仙葫，即时调配双泡材并【仰饮试酒】！";
      } else if (station === "sandtable_scripture") {
        ss.subTab = opts.subTab === "scripture" ? "scripture" : "sandtable";
        ensureLeylineEvents(game);
        ss.bannerMsg = ss.subTab === "sandtable"
          ? "九州活态灵脉沙盘：点击异常节点遣克制故人镇守，或直启三波【护山大阵】！"
          : "藏经剑谱台：点击案上三枚玉简翻牌切换流派心法，右侧实时演练四式剑光！";
      }

      if (typeof arena !== "undefined" && arena) arena.paused = true;
      overlayEl.classList.add("open");
      renderStationChrome();
      lastTs = performance.now();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      return true;
    }

    function close() {
      if (!activeStation) return;
      activeStation = null;
      alch.running = false;
      alch.bellowsHeld = false;
      forge.active = false;
      eye.active = false;
      jg.cutting = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (overlayEl) overlayEl.classList.remove("open");
      if (typeof arena !== "undefined" && arena) {
        arena.paused = false;
        if (arena.sanctumMode && arena.sanctumScene === "rest" && typeof buildSanctumRestProps === "function") {
          const wb = (typeof V8StageSpace !== "undefined") ? V8StageSpace.getWorldBounds() : { w: 2400, h: 1400 };
          arena.props = buildSanctumRestProps(wb.w, wb.h);
        }
      }
      if (typeof updateHud === "function") updateHud();
      if (typeof focusBattlefield === "function") focusBattlefield();
    }

    function isOpen() { return Boolean(activeStation); }

    // ==================== 1. ALCHEMY MECHANICS ====================
    const ALCH_STAGE_ZONES = [
      { name: "君药温鼎", lo: 34, hi: 54, herb: "君药 · 灵草", col: "#70ffe6" },
      { name: "臣药沸腾", lo: 56, hi: 76, herb: "臣药 · 妖丹", col: "#ffbe6b" },
      { name: "佐引凝丹", lo: 40, hi: 60, herb: "佐引 · 晨露", col: "#c99cff" }
    ];

    function startAlchemyBrew() {
      if (!game) return;
      const rec = RECIPES[alch.recipeId] || RECIPES.healing;
      const caulLv = typeof getSanctumLevel === "function" ? getSanctumLevel(game, "cauldron") : 1;
      if (rec.reqCauldronLv && caulLv < rec.reqCauldronLv) {
        showToast(`需将【紫微丹鼎】升至 Lv.${rec.reqCauldronLv} 方可开炉炼制此丹！`);
        return;
      }
      if (rec.min && rankOf(game.realm) < rankOf(rec.min)) {
        showToast(`需踏入【${REALMS[rec.min].name}期】方可炼制【${rec.name}】！`);
        return;
      }
      const bd = typeof computeRecipeCostBreakdown === "function" ? computeRecipeCostBreakdown(game, rec) : { totalStoneCost: 10, hasMissing: false };
      if (game.stones < bd.totalStoneCost) {
        showToast(`灵石不足（共需 ${bd.totalStoneCost} 灵石）！`);
        return;
      }
      // Consume ingredients & stones on start
      game.stones -= bd.totalStoneCost;
      Object.entries(rec.inputs || {}).forEach(([mk, req]) => {
        const have = Math.floor(num(game.inventory[mk], 0));
        game.inventory[mk] = Math.max(0, have - req);
      });
      alch.running = true;
      alch.stage = 0;
      alch.temp = 26;
      alch.bellowsHeld = false;
      alch.herbDropped = [false, false, false];
      alch.flyingHerb = null;
      alch.toxicActive = false;
      alch.toxicProg = 0;
      alch.toxicCooldown = 2.6;
      alch.qualityScore = 40;
      alch.lidReady = false;
      alch.lidTimer = 0;
      alch.bannerMsg = "一阶【君药温鼎】：按住风箱/Space 将鼎温升至青玉区(34-54°)，点击【君药碟】入鼎！";
      Sound.drum(0.18);
      renderStationChrome();
    }

    function dropAlchemyHerb(bowlIdx) {
      if (!alch.running || alch.lidReady || bowlIdx !== alch.stage || alch.herbDropped[bowlIdx]) return;
      const zone = ALCH_STAGE_ZONES[bowlIdx];
      const caulBonus = (typeof getSanctumBonuses === "function" ? (getSanctumBonuses(game).cauldronBandBonus || 0) : 0) * 0.5;
      const inBand = alch.temp >= (zone.lo - caulBonus) && alch.temp <= (zone.hi + caulBonus);
      alch.herbDropped[bowlIdx] = true;
      alch.flyingHerb = { x: 155, y: 175 + bowlIdx * 115, tx: 520, ty: 240, t: 0, col: zone.col };
      if (inBand) {
        alch.qualityScore += 22;
        alch.bannerMsg = `✦ 【${zone.herb}】火候精准入鼎！丹香四溢 (+22 品阶)`;
        Sound.qiOrb(4);
        pushSparks(520, 235, 16, zone.col);
      } else {
        alch.qualityScore += 6;
        alch.bannerMsg = `⚠ 火候略偏(${Math.round(alch.temp)}°)，${zone.herb}勉强融汁 (+6 品阶)`;
        Sound.clang(0.8, 0.08);
      }
      if (alch.stage < 2) {
        alch.stage += 1;
        const nxt = ALCH_STAGE_ZONES[alch.stage];
        alch.bannerMsg += ` → 准备投入【${nxt.herb}】(${nxt.lo}-${nxt.hi}°)`;
      } else {
        alch.lidReady = true;
        alch.lidTimer = 0;
        alch.bannerMsg = "✦ 三味归元！金霞满鼎 — 速点中央【紫微鼎盖】拍鼎起丹！！";
        Sound.bianzhong(587.33, 0.10);
      }
      renderStationChrome();
    }

    function suppressAlchemyToxin() {
      if (!alch.running || !alch.toxicActive) return;
      alch.toxicActive = false;
      alch.toxicProg = 0;
      alch.toxicCooldown = 3.6;
      alch.temp = Math.max(24, alch.temp - 12);
      alch.qualityScore += 12;
      alch.bannerMsg = "💧 寒露入鼎镇压丹毒暴沸！炉火复明 (+12 品阶)";
      Sound.qiOrb(5);
      pushSteam(520, 225, 16, "rgba(112, 255, 230, 0.65)");
      renderStationChrome();
    }

    function finishAlchemyHarvest() {
      if (!alch.running || !alch.lidReady) return;
      alch.running = false;
      alch.lidReady = false;
      const rec = RECIPES[alch.recipeId] || RECIPES.healing;
      const isHeaven = alch.qualityScore >= 96;
      const isSuperior = alch.qualityScore >= 76;
      const qty = isHeaven ? 3 : isSuperior ? 2 : 1;
      const hpBonus = isHeaven ? 40 : isSuperior ? 22 : 8;
      game.inventory[rec.output] = (game.inventory[rec.output] || 0) + qty;
      game.immortalPills = (game.immortalPills || 0) + qty;
      if (typeof grantPermanentStatBonus === "function") grantPermanentStatBonus(game, { hp: hpBonus, source: "alchemy" });
      if (game.goalStats) game.goalStats.craftOrLoot = (game.goalStats.craftOrLoot || 0) + 1;
      if (isSuperior || isHeaven) {
        markRecipeMastered(game, rec.id);
        if (typeof unlockAchievement === "function") unlockAchievement("ach_pill");
      }
      const gradeLabel = isHeaven ? "九转丹雷 · 仙品" : isSuperior ? "青莲云纹 · 上品" : "凡火初成 · 良品";
      alch.bannerMsg = `★ 拍鼎成丹【${gradeLabel}】！获得 ${rec.name} ×${qty}${isSuperior ? "（已永久解锁本方【丹童代炼】！）" : "（达成上品可解锁丹童代炼）"}`;
      Sound.fanfare();
      pushSparks(520, 180, 32, isHeaven ? "#d69eff" : "#ffe28a");
      pushSteam(520, 210, 18, "rgba(255, 232, 160, 0.65)");
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    function quickAcolyteBrew() {
      if (!game) return;
      const rec = RECIPES[alch.recipeId] || RECIPES.healing;
      if (!isRecipeMastered(game, rec.id)) {
        showToast(`🔒 须亲手控火炼成【${rec.name}】上品一次，方可授谱丹童代炼！`);
        return;
      }
      if (typeof executeAlchemyQuickCraft === "function") {
        executeAlchemyQuickCraft(rec.id);
        alch.bannerMsg = `丹童依你亲授上品丹谱稳炼【${rec.name}】×1 完成！`;
        pushSteam(520, 220, 12, "rgba(128, 255, 234, 0.55)");
        renderStationChrome();
      }
    }

    // ==================== 2. SWORD FORGE MECHANICS ====================
    function spawnForgeStars() {
      const zones = [
        { zone: 0, label: "剑根", x: 340 + (Math.random() - 0.5) * 48, y: 278 + (Math.random() - 0.5) * 18 },
        { zone: 1, label: "剑脊", x: 525 + (Math.random() - 0.5) * 60, y: 278 + (Math.random() - 0.5) * 18 },
        { zone: 2, label: "剑锋", x: 705 + (Math.random() - 0.5) * 52, y: 278 + (Math.random() - 0.5) * 16 }
      ];
      forge.stars = zones.map(z => ({ ...z, r: 28, hit: false, pulse: Math.random() * 6.28 }));
    }

    function startAnvilForging() {
      if (!game) return;
      if (forge.mode === "gear") {
        const it = game.equippedGear && game.equippedGear[forge.slot];
        if (!it) { showToast("该槽位尚未佩带仙装！"); return; }
        const cost = typeof getGearEnhanceCost === "function" ? getGearEnhanceCost(game, it) : 30;
        if (game.stones < cost) { showToast(`灵石不足（淬火需 ${cost} 灵石）！`); return; }
        game.stones -= cost;
      } else {
        const fc = typeof getTiangongForgeCost === "function" ? getTiangongForgeCost(game) : { stones: 45, core: 1 };
        if (game.stones < fc.stones || (game.inventory.core || 0) < fc.core) {
          showToast(`天工铸剑需 ${fc.stones} 灵石 + ${fc.core} 妖核！`);
          return;
        }
        game.stones -= fc.stones;
        game.inventory.core = Math.max(0, (game.inventory.core || 0) - fc.core);
      }
      forge.active = true;
      forge.phase = "heat";
      forge.heat = 92;
      forge.shapeProg = 0;
      forge.qualityPts = 0;
      forge.strikes = 0;
      spawnForgeStars();
      forge.bannerMsg = "炉火正旺！趁剑身赤红直接点击【剑根/剑脊/剑锋】星位落锤（冷却后点右侧风箱或按 E 复燃）！";
      Sound.drum(0.2);
      renderStationChrome();
    }

    function pumpForgeBellows() {
      if (!forge.active || forge.phase !== "heat") return;
      forge.heat = Math.min(100, forge.heat + 34);
      Sound.slash(false);
      pushSparks(880, 260, 14, "#ff9248");
      forge.bannerMsg = `风箱猛吹！剑坯复燃至 ${Math.round(forge.heat)}° 赤金锻温！`;
      renderStationChrome();
    }

    function strikeAnvilAt(x, y) {
      if (!forge.active || forge.phase !== "heat") return;
      forge.hammerSwing = 1.0;
      if (forge.heat < 46) {
        Sound.clang(0.65, 0.10);
        anvilShake = 5;
        forge.bannerMsg = "⚠ 剑坯发暗冷却弹锤！请先拉右侧风箱（或按 E）吹旺炉火再锻！";
        renderStationChrome();
        return;
      }
      let best = null, bestD = 54;
      for (const stStar of forge.stars) {
        if (stStar.hit) continue;
        const d = Math.hypot(x - stStar.x, y - stStar.y);
        if (d < bestD) { bestD = d; best = stStar; }
      }
      forge.strikes += 1;
      anvilShake = 11;
      if (best) {
        best.hit = true;
        const isBullseye = bestD <= 18;
        forge.shapeProg = Math.min(100, forge.shapeProg + (isBullseye ? 36 : 24));
        forge.qualityPts += isBullseye ? 30 : 18;
        Sound.clang(isBullseye ? 1.48 : 1.15, 0.16);
        pushSparks(best.x, best.y, isBullseye ? 28 : 16, isBullseye ? "#fff0a6" : "#ff9b48");
        forge.bannerMsg = isBullseye
          ? `★ 天工神锤正中【${best.label}】星眼！剑身延展光华大盛 (${forge.shapeProg}%)`
          : `落锤击中【${best.label}】，铁花四溅 (${forge.shapeProg}%)`;
      } else {
        forge.shapeProg = Math.min(100, forge.shapeProg + 10);
        Sound.clang(0.85, 0.10);
        pushSparks(x, y, 8, "#ff9b48");
        forge.bannerMsg = `偏离星位，仅微调坯形 (${forge.shapeProg}%)`;
      }
      if (forge.stars.every(s => s.hit) && forge.shapeProg < 100) spawnForgeStars();
      if (forge.shapeProg >= 100 || forge.strikes >= forge.maxStrikes) {
        forge.phase = "quench";
        forge.bannerMsg = "✦ 剑身成形红热逼人！点击下方【寒泉淬水槽】将神兵浸水淬锋！";
        Sound.bianzhong(523.25, 0.09);
      }
      renderStationChrome();
    }

    function quenchForgedBlade() {
      if (!forge.active || forge.phase !== "quench") return;
      forge.active = false;
      forge.phase = "done";
      const isMasterwork = forge.qualityPts >= 78;
      Sound.airLandWhoosh("water");
      Sound.fanfare();
      pushSteam(520, 465, 28, "rgba(196, 250, 245, 0.72)");
      pushSparks(520, 440, 22, "#70ffe6");
      if (forge.mode === "gear") {
        const it = game.equippedGear && game.equippedGear[forge.slot];
        if (it) {
          const gainLv = isMasterwork ? 2 : 1;
          it.lvl = Math.max(0, Math.floor(num(it.lvl, 0))) + gainLv;
          if (game.goalStats) game.goalStats.craftOrLoot = (game.goalStats.craftOrLoot || 0) + 1;
          forge.bannerMsg = `★ 寒泉淬锋大成！【${it.name}】跃升至 +${it.lvl}${isMasterwork ? "（天工神铸双级暴击！）" : ""}`;
        }
      } else {
        const tier = Math.max(arena.stageIdx || 0, rankOf(game.realm));
        const newSword = rollGearItem(tier, isMasterwork ? 3 : 2, "weapon", { usePity: true });
        if (isMasterwork) {
          newSword.atk = Math.round((newSword.atk || 20) * 1.15);
          if (typeof grantPermanentStatBonus === "function") grantPermanentStatBonus(game, { atk: 4, source: "alchemy" });
        }
        if (typeof acquireGearItem === "function") acquireGearItem(newSword);
        if (game.goalStats) game.goalStats.craftOrLoot = (game.goalStats.craftOrLoot || 0) + 1;
        forge.bannerMsg = `★ 寒泉出鞘！新铸神兵【${newSword.name}】(${(RARITIES[rarityNum(newSword.rarity)] || RARITIES[0]).name}) 已入行囊！`;
      }
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    // ==================== 3. SPIRIT EYE MERIDIAN MECHANICS ====================
    function startMeridianRun() {
      if (!game) return;
      eye.active = true;
      eye.nodeIdx = 0;
      eye.orbX = EYE_PATH[0].x;
      eye.orbY = EYE_PATH[0].y;
      eye.clarity = 100;
      eye.blockages = EYE_PATH.slice(1).map((pt, i) => ({
        x: pt.x, y: pt.y, name: pt.name, hp: 2, maxHp: 2, broken: false, idx: i + 1
      }));
      eye.demons = [
        { x: 430, y: 245, vx: 52, vy: 36, r: 24 },
        { x: 615, y: 235, vx: -48, vy: 44, r: 24 }
      ];
      eye.bannerMsg = "内视开启！移动鼠标牵引【本命真气珠】沿经脉前行，靠近关隘点击震碎气滞！";
      Sound.qiOrb(3);
      renderStationChrome();
    }

    function pulseMeridianOrb() {
      if (!eye.active) return;
      eye.pulseWave = 1.0;
      Sound.qiOrb(4);
      let brokeAny = false;
      for (const blk of eye.blockages) {
        if (blk.broken) continue;
        if (Math.hypot(eye.orbX - blk.x, eye.orbY - blk.y) < 62) {
          blk.hp -= 1;
          pushSparks(blk.x, blk.y, 16, "#70ffe6");
          if (blk.hp <= 0) {
            blk.broken = true;
            brokeAny = true;
            eye.nodeIdx = Math.max(eye.nodeIdx, blk.idx);
            eye.bannerMsg = `✦ 冲开【${blk.name}】大穴！周天灵流奔涌！`;
            Sound.bianzhong(587.33, 0.08);
          }
        }
      }
      if (brokeAny && eye.blockages.every(b => b.broken)) {
        eye.active = false;
        eye.cyclesDone += 1;
        const r = REALMS[game.realm];
        const sb = typeof getSanctumBonuses === "function" ? getSanctumBonuses(game) : { medMult: 1 };
        const xpGain = Math.max(24, Math.round(((r && r.xpCap) || 120) * 0.16 * (eye.clarity / 100) * (sb.medMult || 1)));
        game.xp = (game.xp || 0) + xpGain;
        const st = getCombatStats(game);
        game.hp = st.maxHp; game.mp = st.maxMp;
        if (arena.player) arena.player.zenStacks = Math.min(3, (arena.player.zenStacks || 0) + 1);
        eye.bannerMsg = `★ 任督大周天圆满！修为 +${xpGain}，澄明度 ${Math.round(eye.clarity)}%（剑心通明 +1 层）`;
        Sound.fanfare();
        pushSparks(eye.orbX, eye.orbY, 30, "#ffe28a");
        if (!sandboxMode && !isPracticeModeActive()) saveGame();
        updateHud();
        renderStationChrome();
      }
    }

    // ==================== 4. JADE FREEHAND CUT & GOURD TOSS ====================
    function placeNewRoughJade() {
      if (!game) return;
      const cost = 35;
      if (game.stones < cost) { showToast(`取鸿蒙原石上案需 ${cost} 灵石！`); return; }
      game.stones -= cost;
      jg.boulderActive = true;
      jg.cutPath = [];
      jg.cutResult = null;
      // Generate a smooth curved hidden jade vein across the boulder (320..720, 140..420)
      const startY = 200 + Math.random() * 140;
      const midY = 210 + Math.random() * 140;
      const endY = 200 + Math.random() * 140;
      jg.veinPts = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const inv = 1 - u;
        jg.veinPts.push({
          x: 345 + u * 350,
          y: inv * inv * startY + 2 * inv * u * midY + u * u * endY
        });
      }
      jg.veinGrade = Math.random() < 0.25 ? 3 : Math.random() < 0.65 ? 2 : 1;
      jg.bannerMsg = "原石已上案！先移动照玉灵灯窥探翡翠玉脉走向，再按住左键一剑沿脉划切！";
      Sound.drum(0.14);
      renderStationChrome();
    }

    function evaluateFreehandJadeCut() {
      if (!jg.boulderActive || jg.cutPath.length < 4 || !jg.veinPts.length) return;
      // Measure average minimum distance from hidden vein points to player's drawn sword cut
      let totalErr = 0;
      for (const vp of jg.veinPts) {
        let best = Infinity;
        for (const cp of jg.cutPath) {
          const d = Math.hypot(vp.x - cp.x, vp.y - cp.y);
          if (d < best) best = d;
        }
        totalErr += best;
      }
      const avgErr = totalErr / jg.veinPts.length;
      const strokeLen = Math.hypot(
        jg.cutPath[jg.cutPath.length - 1].x - jg.cutPath[0].x,
        jg.cutPath[jg.cutPath.length - 1].y - jg.cutPath[0].y
      );
      const accuracy = strokeLen < 120 ? 25 : clamp(100 - avgErr * 1.45, 10, 100);
      jg.boulderActive = false;
      game.jadeCuts = (game.jadeCuts || 0) + 1;
      if (typeof unlockAchievement === "function") unlockAchievement("ach_jade");
      let label = "薄皮青玉";
      if (accuracy >= 76) {
        label = jg.veinGrade >= 3 ? "帝王鸿蒙玉髓" : "冰种碧玉髓";
        game.inventory.jade = (game.inventory.jade || 0) + (jg.veinGrade >= 3 ? 3 : 2);
        game.stones += 65 + jg.veinGrade * 20;
        if (typeof grantPermanentStatBonus === "function") grantPermanentStatBonus(game, { atk: 3, source: "general" });
      } else if (accuracy >= 48) {
        label = "温润地脉灵玉";
        game.inventory.jade = (game.inventory.jade || 0) + 1;
        game.stones += 40;
      } else {
        label = "偏脉碎石玉渣";
        game.stones += 22;
      }
      jg.cutResult = { accuracy: Math.round(accuracy), label, splitAnim: 0 };
      jg.bannerMsg = `★ 剑落石开！契合度 ${Math.round(accuracy)}% → 切出【${label}】！`;
      Sound.slash(true);
      Sound.fanfare();
      pushSparks(520, 280, 28, accuracy >= 76 ? "#70ffe6" : "#ffe28a");
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    function tossGourdSoak(soakId) {
      if (!game || !game.gourd) return;
      if (!Array.isArray(game.gourd.soaks)) game.gourd.soaks = [];
      const idx = game.gourd.soaks.indexOf(soakId);
      if (idx >= 0) {
        game.gourd.soaks.splice(idx, 1);
        jg.bannerMsg = "已从九转仙葫取出该泡材，可另择灵材投入！";
      } else {
        if (game.gourd.soaks.length >= 2) game.gourd.soaks.shift();
        game.gourd.soaks.push(soakId);
        jg.flyingSoak = { x: 220, y: 410, tx: 520, ty: 245, t: 0 };
        jg.bannerMsg = `✦ 灵材入葫！当前仙葫双酿：${game.gourd.soaks.map(id => (GOURD_SOAKS[id] && GOURD_SOAKS[id].name) || id).join(" + ")}`;
        Sound.qiOrb(4);
        pushSparks(520, 240, 14, "#70ffe6");
      }
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    // ==================== 5. SANDTABLE & SCRIPTURE MECHANICS ====================
    function resolveLeylineCrisis(npcId) {
      if (!game) return;
      const evState = ensureLeylineEvents(game);
      const tpl = LEYLINE_EVENT_TEMPLATES.find(t => t.id === evState.activeId) || LEYLINE_EVENT_TEMPLATES[0];
      if (evState.resolved) {
        showToast("当前灵脉异动已平息，历练归来将生新天象！");
        return;
      }
      const isCounter = npcId === tpl.bestNpc;
      const mult = isCounter ? 2 : 1;
      const stGain = tpl.rewardStones * mult;
      game.stones += stGain;
      game.inventory[tpl.mat] = (game.inventory[tpl.mat] || 0) + mult;
      if (isCounter && tpl.bestNpc === "lu") game.bonusStarPts = (game.bonusStarPts || 0) + 15;
      evState.resolved = true;
      evState.count = (evState.count || 0) + 1;
      const npcName = (NPC_META[npcId] && NPC_META[npcId].name) || "故人";
      ss.bannerMsg = isCounter
        ? `★ 【${npcName}】精准克制【${tpl.title}】！获双倍赏赐：灵石 +${stGain}、${(ITEMS[tpl.mat] && ITEMS[tpl.mat].name) || tpl.mat} ×${mult}！`
        : `【${npcName}】已平息【${tpl.title}】，获灵石 +${stGain}（下次遣【${(NPC_META[tpl.bestNpc] && NPC_META[tpl.bestNpc].name) || "克制故人"}】可得双倍）`;
      Sound.fanfare();
      pushSparks(520, 260, 24, tpl.color);
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    function flipScriptureSlot(slotKey) {
      if (!game || !game.loadout) return;
      const pools = {
        mind: ["sword_still", "talisman_calm", "crimson_edge"],
        builder: ["sword_guard", "talisman_build", "talisman_ember", "talisman_frost"],
        finisher: ["sword_echo", "talisman_return", "sky_pierce"]
      };
      const list = pools[slotKey] || pools.mind;
      const curIdx = list.indexOf(game.loadout[slotKey]);
      game.loadout[slotKey] = list[(curIdx + 1) % list.length];
      Sound.pluck(587.33, 0.22, 0.08, "triangle");
      pushSparks(280, 280, 14, "#ffe28a");
      ss.bannerMsg = "✦ 玉简翻定！右侧剑影已同步切换四式演练刀光！";
      if (!sandboxMode && !isPracticeModeActive()) saveGame();
      updateHud();
      renderStationChrome();
    }

    // ==================== INPUT HANDLERS FOR CANVAS ====================
    function onCanvasPointerMove(ev) {
      if (!activeStation) return;
      const pt = toCanvasXY(ev);
      mx = pt.x; my = pt.y;
      if (activeStation === "jade_gourd" && jg.subTab === "jade" && jg.cutting && jg.boulderActive) {
        const last = jg.cutPath[jg.cutPath.length - 1];
        if (!last || Math.hypot(mx - last.x, my - last.y) > 8) {
          jg.cutPath.push({ x: mx, y: my });
          pushSparks(mx, my, 2, "#70ffe6");
        }
      }
    }

    function onCanvasPointerDown(ev) {
      if (!activeStation || ev.button !== 0) return;
      const pt = toCanvasXY(ev);
      mx = pt.x; my = pt.y;
      pointerDown = true;

      if (activeStation === "alchemy") {
        // Click 3 herb bowls on left
        for (let i = 0; i < 3; i++) {
          if (Math.hypot(mx - 155, my - (175 + i * 115)) <= 56) {
            dropAlchemyHerb(i);
            return;
          }
        }
        // Click Cold-Dew Scoop on right-bottom
        if (Math.hypot(mx - 865, my - 395) <= 64) {
          suppressAlchemyToxin();
          return;
        }
        // Click Cauldron Lid to harvest
        if (alch.lidReady && Math.hypot(mx - 520, my - 220) <= 98) {
          finishAlchemyHarvest();
          return;
        }
        // Click/Hold Bellows on right-top or cauldron hearth to pump fire
        if (alch.running) alch.bellowsHeld = true;
      } else if (activeStation === "forge") {
        if (!forge.active) return;
        if (forge.phase === "quench") {
          if (my >= 380 && mx >= 260 && mx <= 780) quenchForgedBlade();
          return;
        }
        if (mx >= 800 && my >= 170 && my <= 360) {
          pumpForgeBellows();
          return;
        }
        if (my >= 170 && my <= 360 && mx >= 240 && mx <= 790) {
          strikeAnvilAt(mx, my);
        }
      } else if (activeStation === "spirit_eye") {
        if (eye.active) pulseMeridianOrb();
        else startMeridianRun();
      } else if (activeStation === "jade_gourd") {
        if (jg.subTab === "jade" && jg.boulderActive) {
          jg.cutting = true;
          jg.cutPath = [{ x: mx, y: my }];
        } else if (jg.subTab === "gourd" && typeof GOURD_SOAKS !== "undefined") {
          const keys = Object.keys(GOURD_SOAKS).slice(0, 6);
          keys.forEach((sk, idx) => {
            const bx = idx < 3 ? 170 : 870;
            const by = 155 + (idx % 3) * 130;
            if (Math.hypot(mx - bx, my - by) <= 56) tossGourdSoak(sk);
          });
          if (Math.hypot(mx - 520, my - 285) <= 88) {
            jg.sipGlow = 1.0;
            Sound.gourdSipChime();
            jg.bannerMsg = "🍶 仰饮九转仙葫试酿：温润灵流贯通百脉！";
            renderStationChrome();
          }
        }
      } else if (activeStation === "sandtable_scripture") {
        if (ss.subTab === "scripture") {
          const slots = ["mind", "builder", "finisher"];
          slots.forEach((sl, idx) => {
            const cx = 170 + idx * 170;
            if (Math.abs(mx - cx) <= 68 && Math.abs(my - 285) <= 108) {
              flipScriptureSlot(sl);
            }
          });
        } else {
          // Clickable nodes on sandtable
          const coords = [
            { id: "qinglan_vein", x: 220, y: 360 },
            { id: "qingyun_peak", x: 390, y: 240 },
            { id: "cold_pool",    x: 560, y: 350 },
            { id: "sword_mound",  x: 720, y: 225 },
            { id: "sky_terrace",  x: 860, y: 155 }
          ];
          for (const nd of coords) {
            if (Math.hypot(mx - nd.x, my - nd.y) <= 44) {
              ss.selectedNodeId = nd.id;
              Sound.pluck(440, 0.14, 0.05, "sine");
              renderStationChrome();
              return;
            }
          }
        }
      }
    }

    function onCanvasPointerUp() {
      pointerDown = false;
      alch.bellowsHeld = false;
      if (activeStation === "jade_gourd" && jg.cutting) {
        jg.cutting = false;
        evaluateFreehandJadeCut();
      }
    }

    function onStationKeyDown(ev) {
      if (!activeStation) return;
      if (ev.code === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); return; }
      if (activeStation === "alchemy") {
        if (ev.code === "Space") { ev.preventDefault(); if (alch.running) alch.bellowsHeld = true; }
        if (ev.code === "KeyE") { ev.preventDefault(); suppressAlchemyToxin(); }
      } else if (activeStation === "forge") {
        if (ev.code === "KeyE") { ev.preventDefault(); pumpForgeBellows(); }
        if (ev.code === "Space" && forge.phase === "quench") { ev.preventDefault(); quenchForgedBlade(); }
      } else if (activeStation === "spirit_eye") {
        if (ev.code === "Space") { ev.preventDefault(); pulseMeridianOrb(); }
      }
    }

    function onStationKeyUp(ev) {
      if (ev.code === "Space") alch.bellowsHeld = false;
    }

    // ==================== CHROME / MINIMAL BAMBOO SLIP DOCK ====================
    function renderStationChrome() {
      if (!overlayEl || !activeStation || !game) return;
      const sealEl = overlayEl.querySelector("#v8-st-seal");
      const titleEl = overlayEl.querySelector("#v8-st-title");
      const subEl = overlayEl.querySelector("#v8-st-sub");
      const dockEl = overlayEl.querySelector("#v8-st-dock");

      if (activeStation === "alchemy") {
        const lv = getSanctumLevel(game, "cauldron");
        const rec = RECIPES[alch.recipeId] || RECIPES.healing;
        const mastered = isRecipeMastered(game, rec.id);
        sealEl.textContent = `丹房 Lv.${lv}`;
        titleEl.textContent = "紫微丹鼎 · 三段看火控温";
        subEl.textContent = alch.bannerMsg;
        const recIds = ["healing", "spirit", "longevity", "foundation", "golden", "nascent"].filter(id => RECIPES[id]);
        dockEl.innerHTML = `
          <div class="v8-slip-row">
            ${recIds.map(id => `<button type="button" class="v8-slip-btn ${alch.recipeId === id ? "active" : ""}" data-v8-alch-rec="${id}">${escapeHtml(RECIPES[id].name)}${isRecipeMastered(game, id) ? " ★" : ""}</button>`).join("")}
          </div>
          <div class="v8-slip-row">
            <span class="v8-station-status">灵石 ${num(game.stones)}</span>
            <button type="button" class="v8-slip-btn primary" data-v8-act="alch-start" ${alch.running ? "disabled" : ""}>🔥 起火开炉</button>
            <button type="button" class="v8-slip-btn ${mastered ? "" : "locked"}" data-v8-act="alch-acolyte" ${(!mastered || alch.running) ? "disabled" : ""} title="${mastered ? "已授上品丹谱，可由丹童稳炼" : "须亲手炼成上品一次方可授谱丹童"}">${mastered ? "丹童代炼 ×1" : "🔒 丹童代炼(须上品解锁)"}</button>
          </div>
        `;
      } else if (activeStation === "forge") {
        const lv = getSanctumLevel(game, "sword_forge");
        sealEl.textContent = `剑炉 Lv.${lv}`;
        titleEl.textContent = "天工剑炉 · 红铁落锤淬锋";
        subEl.textContent = forge.bannerMsg;
        const slots = [["weapon", "佩剑"], ["armor", "法衣"], ["ring", "灵佩"]];
        dockEl.innerHTML = `
          <div class="v8-slip-row">
            ${slots.map(([sl, nm]) => {
              const it = game.equippedGear && game.equippedGear[sl];
              return `<button type="button" class="v8-slip-btn ${forge.mode === "gear" && forge.slot === sl ? "active" : ""}" data-v8-forge-slot="${sl}">${nm}${it ? ` +${Math.floor(num(it.lvl, 0))}` : "(空)"}</button>`;
            }).join("")}
            <button type="button" class="v8-slip-btn ${forge.mode === "tiangong" ? "active" : ""}" data-v8-forge-mode="tiangong">铸新神兵</button>
          </div>
          <div class="v8-slip-row">
            <span class="v8-station-status">灵石 ${num(game.stones)} · 妖核 ${Math.floor(num(game.inventory.core, 0))}</span>
            <button type="button" class="v8-slip-btn primary" data-v8-act="forge-start" ${forge.active ? "disabled" : ""}>⚒ 引火开锻</button>
          </div>
        `;
      } else if (activeStation === "spirit_eye") {
        const lv = getSanctumLevel(game, "spirit_eye");
        const r = REALMS[game.realm];
        const canTrib = Boolean(r && r.xpCap > 0 && (game.xp || 0) >= r.xpCap);
        sealEl.textContent = `灵眼 Lv.${lv}`;
        titleEl.textContent = "聚气灵眼 · 内视任督冲脉";
        subEl.textContent = eye.bannerMsg;
        dockEl.innerHTML = `
          <div class="v8-slip-row">
            <span class="v8-station-status">当前境界：${escapeHtml((r && r.name) || "炼气")} · 修为 ${Math.floor(num(game.xp, 0))}/${(r && r.xpCap) || "圆满"}</span>
          </div>
          <div class="v8-slip-row">
            <button type="button" class="v8-slip-btn primary" data-v8-act="eye-start" ${eye.active ? "disabled" : ""}>✦ 运功冲脉</button>
            <button type="button" class="v8-slip-btn ${canTrib ? "primary" : "locked"}" data-v8-act="eye-trib" ${canTrib ? "" : "disabled"}>⚡ 实景引动九霄雷劫</button>
          </div>
        `;
      } else if (activeStation === "jade_gourd") {
        sealEl.textContent = jg.subTab === "jade" ? "相玉石案" : "九转仙葫";
        titleEl.textContent = jg.subTab === "jade" ? "相玉切石案 · 照灯挥剑解玉" : "九转仙葫席 · 药碗投材成酿";
        subEl.textContent = jg.bannerMsg;
        dockEl.innerHTML = `
          <div class="v8-slip-row">
            <button type="button" class="v8-slip-btn ${jg.subTab === "jade" ? "active" : ""}" data-v8-jg-tab="jade">相玉切石案</button>
            <button type="button" class="v8-slip-btn ${jg.subTab === "gourd" ? "active" : ""}" data-v8-jg-tab="gourd">九转仙葫席</button>
          </div>
          <div class="v8-slip-row">
            <span class="v8-station-status">灵石 ${num(game.stones)} · 灵玉 ${Math.floor(num(game.inventory.jade, 0))}</span>
            ${jg.subTab === "jade" ? `<button type="button" class="v8-slip-btn primary" data-v8-act="jade-place" ${jg.boulderActive ? "disabled" : ""}>取鸿蒙原石上案 (35石)</button>` : ""}
          </div>
        `;
      } else if (activeStation === "sandtable_scripture") {
        const evState = ensureLeylineEvents(game);
        const tpl = LEYLINE_EVENT_TEMPLATES.find(t => t.id === evState.activeId) || LEYLINE_EVENT_TEMPLATES[0];
        sealEl.textContent = ss.subTab === "sandtable" ? "九州沙盘" : "藏经剑谱";
        titleEl.textContent = ss.subTab === "sandtable" ? "九州活态灵脉沙盘 · 镇脉护山" : "藏经剑谱台 · 三简悟剑";
        subEl.textContent = ss.bannerMsg;
        dockEl.innerHTML = `
          <div class="v8-slip-row">
            <button type="button" class="v8-slip-btn ${ss.subTab === "sandtable" ? "active" : ""}" data-v8-ss-tab="sandtable">九州活沙盘</button>
            <button type="button" class="v8-slip-btn ${ss.subTab === "scripture" ? "active" : ""}" data-v8-ss-tab="scripture">藏经剑谱台</button>
          </div>
          <div class="v8-slip-row">
            ${ss.subTab === "sandtable" ? `
              ${!evState.resolved ? ["shen", "pei", "lu", "yan"].map(cid => `<button type="button" class="v8-slip-btn ${cid === tpl.bestNpc ? "active" : ""}" data-v8-dispatch="${cid}">遣${NPC_META[cid].name}${cid === tpl.bestNpc ? "(克制×2)" : ""}</button>`).join("") : `<span class="v8-station-status">本季魔潮已平</span>`}
              <button type="button" class="v8-slip-btn primary" data-v8-act="start-defense">🛡 启护山三波大阵</button>
            ` : `<span class="v8-station-status">点击画布上三枚立体玉简即可即时翻牌换招</span>`}
          </div>
        `;
      }

      dockEl.querySelectorAll("[data-v8-alch-rec]").forEach(b => b.addEventListener("click", () => {
        if (alch.running) return;
        alch.recipeId = b.getAttribute("data-v8-alch-rec");
        renderStationChrome();
      }));
      dockEl.querySelectorAll("[data-v8-forge-slot]").forEach(b => b.addEventListener("click", () => {
        if (forge.active) return;
        forge.mode = "gear";
        forge.slot = b.getAttribute("data-v8-forge-slot");
        renderStationChrome();
      }));
      dockEl.querySelectorAll("[data-v8-forge-mode]").forEach(b => b.addEventListener("click", () => {
        if (forge.active) return;
        forge.mode = b.getAttribute("data-v8-forge-mode");
        renderStationChrome();
      }));
      dockEl.querySelectorAll("[data-v8-jg-tab]").forEach(b => b.addEventListener("click", () => {
        jg.subTab = b.getAttribute("data-v8-jg-tab");
        renderStationChrome();
      }));
      dockEl.querySelectorAll("[data-v8-ss-tab]").forEach(b => b.addEventListener("click", () => {
        ss.subTab = b.getAttribute("data-v8-ss-tab");
        renderStationChrome();
      }));
      dockEl.querySelectorAll("[data-v8-dispatch]").forEach(b => b.addEventListener("click", () => {
        resolveLeylineCrisis(b.getAttribute("data-v8-dispatch"));
      }));
      dockEl.querySelectorAll("[data-v8-act]").forEach(b => b.addEventListener("click", () => {
        const act = b.getAttribute("data-v8-act");
        if (act === "alch-start") startAlchemyBrew();
        else if (act === "alch-acolyte") quickAcolyteBrew();
        else if (act === "forge-start") startAnvilForging();
        else if (act === "eye-start") startMeridianRun();
        else if (act === "eye-trib") { close(); if (typeof startLiveTribulation === "function") startLiveTribulation(); }
        else if (act === "jade-place") placeNewRoughJade();
        else if (act === "start-defense") { close(); if (typeof startSectDefenseSiege === "function") startSectDefenseSiege(); }
      }));
    }

    // ==================== 60FPS CANVAS SIMULATION & RENDERING ====================
    function loop(now) {
      if (!activeStation || !ctx) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;
      const sec = now * 0.001;

      stepStation(dt, sec);
      drawStation(sec);
      rafId = requestAnimationFrame(loop);
    }

    function stepStation(dt, sec) {
      if (anvilShake > 0) anvilShake = Math.max(0, anvilShake - dt * 36);
      if (forge.hammerSwing > 0) forge.hammerSwing = Math.max(0, forge.hammerSwing - dt * 6.5);
      if (eye.pulseWave > 0) eye.pulseWave = Math.max(0, eye.pulseWave - dt * 2.8);
      if (jg.sipGlow > 0) jg.sipGlow = Math.max(0, jg.sipGlow - dt * 1.4);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = steamPuffs.length - 1; i >= 0; i--) {
        const stp = steamPuffs[i];
        stp.x += stp.vx * dt; stp.y += stp.vy * dt; stp.r += 24 * dt; stp.life -= dt;
        if (stp.life <= 0) steamPuffs.splice(i, 1);
      }

      if (activeStation === "alchemy" && alch.running) {
        if (alch.bellowsHeld) {
          alch.temp = Math.min(100, alch.temp + 38 * dt);
          if (Math.random() < dt * 18) pushSparks(520 + (Math.random() - 0.5) * 90, 445, 1, "#ff9d42");
        } else {
          alch.temp = Math.max(15, alch.temp - 15 * dt);
        }
        if (alch.flyingHerb) {
          alch.flyingHerb.t += dt * 3.4;
          if (alch.flyingHerb.t >= 1) alch.flyingHerb = null;
        }
        if (!alch.lidReady) {
          if (alch.toxicActive) {
            alch.toxicProg += dt * 0.42;
            if (alch.toxicProg >= 1) {
              alch.toxicActive = false;
              alch.toxicProg = 0;
              alch.qualityScore = Math.max(15, alch.qualityScore - 18);
              alch.bannerMsg = "💥 丹毒未及时镇压而暴沸！品阶受损 (-18)";
              Sound.drum(0.24);
              renderStationChrome();
            }
          } else {
            alch.toxicCooldown -= dt;
            if (alch.toxicCooldown <= 0 && alch.stage >= 1) {
              alch.toxicActive = true;
              alch.toxicProg = 0;
              alch.bannerMsg = "⚠ 丹毒暴沸！！速点右侧【寒露镇毒杓】或按 E 泼露镇压！";
              Sound.perilousGong("low");
              renderStationChrome();
            }
          }
        } else {
          alch.lidTimer += dt;
        }
      } else if (activeStation === "forge" && forge.active && forge.phase === "heat") {
        forge.heat = Math.max(18, forge.heat - 7.5 * dt);
        for (const stStar of forge.stars) {
          stStar.pulse += dt * 4.5;
        }
      } else if (activeStation === "spirit_eye" && eye.active) {
        eye.orbX += (mx - eye.orbX) * Math.min(1, dt * 8.5);
        eye.orbY += (my - eye.orbY) * Math.min(1, dt * 8.5);
        for (const dm of eye.demons) {
          dm.x += dm.vx * dt; dm.y += dm.vy * dt;
          if (dm.x < 260 || dm.x > 780) dm.vx *= -1;
          if (dm.y < 140 || dm.y > 430) dm.vy *= -1;
          if (Math.hypot(eye.orbX - dm.x, eye.orbY - dm.y) < dm.r + 16) {
            eye.clarity = Math.max(30, eye.clarity - 26 * dt);
          }
        }
      } else if (activeStation === "jade_gourd") {
        if (jg.flyingSoak) {
          jg.flyingSoak.t += dt * 3.0;
          if (jg.flyingSoak.t >= 1) jg.flyingSoak = null;
        }
        if (jg.cutResult) jg.cutResult.splitAnim = Math.min(1, jg.cutResult.splitAnim + dt * 2.2);
      } else if (activeStation === "sandtable_scripture") {
        ss.mannequinT += dt;
      }
    }

    function drawStation(sec) {
      ctx.save();
      if (anvilShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * anvilShake, (Math.random() - 0.5) * anvilShake * 0.7);
      }
      // Deep painterly workshop studio backdrop
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.5, W * 0.68);
      bg.addColorStop(0, "#102833");
      bg.addColorStop(0.6, "#091720");
      bg.addColorStop(1, "#040b10");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle gilded workshop border frame
      ctx.strokeStyle = "rgba(224, 194, 138, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(16, 16, W - 32, H - 32);

      if (activeStation === "alchemy") drawAlchemyCanvas(sec);
      else if (activeStation === "forge") drawForgeCanvas(sec);
      else if (activeStation === "spirit_eye") drawSpiritEyeCanvas(sec);
      else if (activeStation === "jade_gourd") drawJadeGourdCanvas(sec);
      else if (activeStation === "sandtable_scripture") drawSandtableScriptureCanvas(sec);

      // Steam & Sparks shared tactile VFX pass
      for (const stp of steamPuffs) {
        ctx.save();
        ctx.globalAlpha = clamp(stp.life / stp.maxLife, 0, 1);
        ctx.fillStyle = stp.col;
        ctx.beginPath();
        ctx.arc(stp.x, stp.y, stp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const s of sparks) {
        ctx.save();
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    function drawAlchemyCanvas(sec) {
      // Painterly furnace backdrop art if loaded
      const bgIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.ui_workbench_taixu_furnace;
      if (bgIm && bgIm.complete && bgIm.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.drawImage(bgIm, 0, 0, W, H);
        ctx.restore();
      }
      // Hearth flame glow proportional to temp
      const heatRatio = clamp(alch.temp / 100, 0, 1);
      const flameG = ctx.createRadialGradient(520, 440, 10, 520, 440, 120 + heatRatio * 130);
      flameG.addColorStop(0, alch.bellowsHeld ? "rgba(255,244,180,0.92)" : "rgba(255,176,72,0.75)");
      flameG.addColorStop(0.55, "rgba(224,78,42,0.42)");
      flameG.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = flameG;
      ctx.beginPath(); ctx.arc(520, 440, 210, 0, Math.PI * 2); ctx.fill();

      // Ornate Purple-Star Cauldron body
      const caulIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.world_furnace_taixu_alchemy;
      if (caulIm && caulIm.complete && caulIm.naturalWidth) {
        ctx.drawImage(caulIm, 350, 115, 340, 340);
      } else {
        ctx.fillStyle = "#2b3942";
        ctx.beginPath(); ctx.ellipse(520, 315, 130, 105, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Toxic boil purple bubble warning or golden ready lid pulse
      if (alch.toxicActive) {
        const tr = 34 + alch.toxicProg * 58;
        ctx.fillStyle = "rgba(176, 62, 232, 0.56)";
        ctx.strokeStyle = "#f29eff";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(520, 225, tr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff5ff"; ctx.font = '700 16px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText("⚠ 丹毒暴沸 · 点寒露杓/按E", 520, 230);
      } else if (alch.lidReady) {
        const pulse = 1 + Math.sin(sec * 12) * 0.08;
        ctx.strokeStyle = "#ffe896"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(520, 220, 74 * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255, 226, 128, 0.25)"; ctx.fill();
        ctx.fillStyle = "#fff8dc"; ctx.font = '700 18px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText("✦ 点击拍鼎收丹 ✦", 520, 226);
      }

      // 3 Tactile Herb Bowls on left
      ALCH_STAGE_ZONES.forEach((z, idx) => {
        const bx = 155, by = 175 + idx * 115;
        const activeNow = alch.running && !alch.lidReady && alch.stage === idx && !alch.herbDropped[idx];
        ctx.fillStyle = alch.herbDropped[idx] ? "rgba(18, 36, 44, 0.55)" : activeNow ? "rgba(22, 62, 68, 0.92)" : "rgba(14, 30, 40, 0.85)";
        ctx.strokeStyle = activeNow ? z.col : "rgba(224, 194, 138, 0.35)";
        ctx.lineWidth = activeNow ? 2.8 : 1.3;
        ctx.beginPath(); ctx.arc(bx, by, 46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = alch.herbDropped[idx] ? "#7a9e98" : "#f9e9c4";
        ctx.font = '700 14px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText(z.herb, bx, by - 4);
        ctx.font = '500 11px sans-serif'; ctx.fillStyle = z.col;
        ctx.fillText(alch.herbDropped[idx] ? "已入鼎" : `${z.lo}–${z.hi}° 投入`, bx, by + 16);
      });

      // Flying herb arc into cauldron mouth
      if (alch.flyingHerb) {
        const fh = alch.flyingHerb;
        const u = clamp(fh.t, 0, 1);
        const fx = fh.x + (fh.tx - fh.x) * u;
        const fy = fh.y + (fh.ty - fh.y) * u - Math.sin(u * Math.PI) * 110;
        ctx.fillStyle = fh.col;
        ctx.beginPath(); ctx.arc(fx, fy, 11, 0, Math.PI * 2); ctx.fill();
      }

      // Right-side Brass Thermometer + Bellows + Cold-Dew Scoop
      const gx = 755, gy = 115, gh = 320;
      ctx.fillStyle = "rgba(8, 20, 28, 0.88)";
      ctx.strokeStyle = "rgba(224, 194, 138, 0.48)";
      ctx.lineWidth = 1.6;
      ctx.fillRect(gx, gy, 28, gh);
      ctx.strokeRect(gx, gy, 28, gh);
      const curZ = ALCH_STAGE_ZONES[Math.min(2, alch.stage)];
      const bandTop = gy + gh * (1 - curZ.hi / 100);
      const bandBot = gy + gh * (1 - curZ.lo / 100);
      ctx.fillStyle = "rgba(112, 255, 230, 0.32)";
      ctx.fillRect(gx + 2, bandTop, 24, Math.max(8, bandBot - bandTop));
      const fillH = gh * heatRatio;
      ctx.fillStyle = heatRatio > 0.78 ? "#ff6848" : "#ffbe58";
      ctx.fillRect(gx + 5, gy + gh - fillH, 18, fillH);
      ctx.fillStyle = "#fff5d8"; ctx.font = '700 13px serif'; ctx.textAlign = "center";
      ctx.fillText(`${Math.round(alch.temp)}°`, gx + 14, gy - 12);

      // Bellows interactive card
      ctx.fillStyle = alch.bellowsHeld ? "rgba(186, 86, 32, 0.85)" : "rgba(24, 46, 56, 0.88)";
      ctx.strokeStyle = alch.bellowsHeld ? "#ffe28a" : "rgba(224, 194, 138, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(865, 215, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffe8b4"; ctx.font = '700 14px "Noto Serif SC", serif';
      ctx.fillText("按住鼓风", 865, 212);
      ctx.font = '500 11px sans-serif'; ctx.fillStyle = "#ffd18a";
      ctx.fillText("Space / 左键", 865, 232);

      // Cold-dew scoop
      ctx.fillStyle = alch.toxicActive ? "rgba(26, 118, 124, 0.94)" : "rgba(16, 38, 48, 0.82)";
      ctx.strokeStyle = alch.toxicActive ? "#70ffe6" : "rgba(128, 220, 212, 0.35)";
      ctx.lineWidth = alch.toxicActive ? 3 : 1.5;
      ctx.beginPath(); ctx.arc(865, 395, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#c8fff6"; ctx.font = '700 14px "Noto Serif SC", serif';
      ctx.fillText("寒露镇毒", 865, 392);
      ctx.font = '500 11px sans-serif'; ctx.fillStyle = "#88f2e2";
      ctx.fillText("点击 / 按 E", 865, 412);
    }

    function drawForgeCanvas(sec) {
      const bgIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.ui_workbench_tiangong_anvil;
      if (bgIm && bgIm.complete && bgIm.naturalWidth) {
        ctx.save(); ctx.globalAlpha = 0.28; ctx.drawImage(bgIm, 0, 0, W, H); ctx.restore();
      }
      // Heavy iron anvil pedestal
      ctx.fillStyle = "#1c262e";
      ctx.strokeStyle = "rgba(224, 194, 138, 0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(240, 325); ctx.lineTo(790, 325); ctx.lineTo(740, 365); ctx.lineTo(290, 365);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Glowing molten cooling sword billet on the anvil (elongates as shapeProg 0 -> 100!)
      const bladeLen = 360 + forge.shapeProg * 1.35;
      const startX = 285;
      const heatU = clamp(forge.heat / 100, 0, 1);
      const rCol = Math.round(90 + heatU * 165);
      const gCol = Math.round(45 + Math.pow(heatU, 1.5) * 185);
      const bCol = Math.round(45 + Math.pow(heatU, 3) * 90);
      ctx.save();
      ctx.shadowColor = `rgba(${rCol}, ${gCol}, 40, ${0.4 + heatU * 0.5})`;
      ctx.shadowBlur = 18 + heatU * 20;
      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.beginPath();
      ctx.moveTo(startX, 260);
      ctx.lineTo(startX + bladeLen - 42, 263 - forge.shapeProg * 0.05);
      ctx.lineTo(startX + bladeLen, 278);
      ctx.lineTo(startX + bladeLen - 42, 293 + forge.shapeProg * 0.05);
      ctx.lineTo(startX, 296);
      ctx.closePath();
      ctx.fill();
      // Engraved golden fuller line grows as you forge
      ctx.strokeStyle = `rgba(255, 248, 210, ${0.25 + forge.shapeProg * 0.007})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(startX + 26, 278); ctx.lineTo(startX + bladeLen - 55, 278); ctx.stroke();
      ctx.restore();

      // Interactive forge hammer star nodes along Root / Spine / Tip
      if (forge.active && forge.phase === "heat") {
        for (const s of forge.stars) {
          if (s.hit) continue;
          const pulse = 1 + Math.sin(s.pulse) * 0.14;
          ctx.strokeStyle = forge.heat >= 46 ? "#fff2a6" : "#889aa4";
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = forge.heat >= 46 ? "rgba(255, 224, 112, 0.28)" : "rgba(120, 140, 150, 0.18)";
          ctx.fill();
          ctx.fillStyle = "#fff8dc"; ctx.font = '700 12px "Noto Serif SC", serif'; ctx.textAlign = "center";
          ctx.fillText(s.label, s.x, s.y + 4);
        }
      }

      // Heat & Shaping progress bars at top
      ctx.fillStyle = "rgba(8, 20, 28, 0.85)";
      ctx.fillRect(260, 74, 520, 16);
      ctx.fillStyle = forge.heat >= 46 ? "#ff9b48" : "#6c7f8c";
      ctx.fillRect(262, 76, 516 * heatU, 12);
      ctx.fillStyle = "#ffe8b4"; ctx.font = '700 12px "Noto Serif SC", serif'; ctx.textAlign = "left";
      ctx.fillText(`炉温 ${Math.round(forge.heat)}° (${forge.heat >= 46 ? "可锻红热" : "过冷请拉风箱!"})`, 260, 66);
      ctx.textAlign = "right";
      ctx.fillText(`塑形度 ${forge.shapeProg}% · 锤次 ${forge.strikes}/${forge.maxStrikes}`, 780, 66);

      // Right Bellows handle
      ctx.fillStyle = forge.heat < 52 ? "rgba(186, 74, 28, 0.90)" : "rgba(22, 42, 52, 0.85)";
      ctx.strokeStyle = forge.heat < 52 ? "#ffe28a" : "rgba(224, 194, 138, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(885, 275, 58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffe8b4"; ctx.font = '700 14px "Noto Serif SC", serif'; ctx.textAlign = "center";
      ctx.fillText("拉风箱复燃", 885, 272);
      ctx.font = '500 11px sans-serif'; ctx.fillText("点击 / 按 E", 885, 292);

      // Bottom Cold-Spring Quench Water Trough
      const qReady = forge.active && forge.phase === "quench";
      ctx.fillStyle = qReady ? "rgba(28, 122, 132, 0.90)" : "rgba(12, 36, 48, 0.85)";
      ctx.strokeStyle = qReady ? "#70ffe6" : "rgba(112, 232, 224, 0.35)";
      ctx.lineWidth = qReady ? 3 : 1.5;
      ctx.fillRect(270, 415, 500, 92);
      ctx.strokeRect(270, 415, 500, 92);
      ctx.fillStyle = qReady ? "#ffffff" : "#86cfc6";
      ctx.font = '700 17px "Noto Serif SC", serif'; ctx.textAlign = "center";
      ctx.fillText(qReady ? "✦ 点击浸入【寒泉淬水槽】淬锋成器 (Space) ✦" : "寒泉淬水槽（剑坯塑形满 100% 后入水淬锋）", 520, 466);

      // Live Hammer Cursor on blade
      if (forge.active && forge.phase === "heat") {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(-0.45 + forge.hammerSwing * 0.95);
        ctx.fillStyle = "#926234"; ctx.fillRect(-4, 0, 8, 42);
        ctx.fillStyle = "#d9c292"; ctx.fillRect(-18, -14, 36, 18);
        ctx.restore();
      }
    }

    function drawSpiritEyeCanvas(sec) {
      // Glowing Ren-Du meridian river spline
      ctx.save();
      ctx.strokeStyle = "rgba(86, 238, 214, 0.36)";
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      EYE_PATH.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();

      ctx.strokeStyle = "rgba(180, 255, 244, 0.72)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Acupoint stations & blockages
      EYE_PATH.forEach((pt, idx) => {
        const blk = eye.blockages.find(b => b.idx === idx);
        const isBroken = !blk || blk.broken;
        ctx.fillStyle = isBroken ? "rgba(74, 214, 188, 0.36)" : "rgba(220, 88, 72, 0.45)";
        ctx.strokeStyle = isBroken ? "#70ffe6" : "#ff9b7a";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, isBroken ? 24 : 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff5d8"; ctx.font = '700 13px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText(pt.name, pt.x, pt.y - 38);
        if (!isBroken) {
          ctx.fillStyle = "#ffd8c4"; ctx.font = '600 11px sans-serif';
          ctx.fillText(`气滞 ${blk.hp}/${blk.maxHp}`, pt.x, pt.y + 4);
        }
      });

      // Inner-demon eddies
      for (const dm of eye.demons) {
        ctx.fillStyle = "rgba(138, 46, 198, 0.55)";
        ctx.strokeStyle = "#e09eff";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dm.x, dm.y, dm.r + Math.sin(sec * 7) * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f4dcff"; ctx.font = '600 11px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText("心魔", dm.x, dm.y + 4);
      }

      // Player-steered Qi Orb & pulse ring
      if (eye.pulseWave > 0.02) {
        ctx.strokeStyle = `rgba(112, 255, 230, ${eye.pulseWave.toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(eye.orbX, eye.orbY, 20 + (1 - eye.pulseWave) * 58, 0, Math.PI * 2); ctx.stroke();
      }
      const orbG = ctx.createRadialGradient(eye.orbX, eye.orbY, 2, eye.orbX, eye.orbY, 24);
      orbG.addColorStop(0, "#ffffff");
      orbG.addColorStop(0.5, "#70ffe6");
      orbG.addColorStop(1, "rgba(74, 210, 184, 0)");
      ctx.fillStyle = orbG;
      ctx.beginPath(); ctx.arc(eye.orbX, eye.orbY, 24, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "#ffe8b4"; ctx.font = '700 14px "Noto Serif SC", serif'; ctx.textAlign = "left";
      ctx.fillText(`道心澄明度：${Math.round(eye.clarity)}%   ·   已完成大周天：${eye.cyclesDone} 轮`, 44, 54);
    }

    function drawJadeGourdCanvas(sec) {
      if (jg.subTab === "jade") {
        const bgIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.ui_workbench_jade_desk_clean;
        if (bgIm && bgIm.complete && bgIm.naturalWidth) {
          ctx.save(); ctx.globalAlpha = 0.42; ctx.drawImage(bgIm, 0, 0, W, H); ctx.restore();
        }
        // Rough Jade Boulder in center (splits smoothly on cutResult!)
        const splitOff = jg.cutResult ? jg.cutResult.splitAnim * 54 : 0;
        ctx.save();
        ctx.fillStyle = "#3a454d";
        ctx.strokeStyle = "#8ca4a0";
        ctx.lineWidth = 2.5;
        // Upper / Lower halves
        ctx.beginPath();
        ctx.ellipse(520, 275 - splitOff * 0.55, 195, 132, 0, Math.PI, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(520, 275 + splitOff * 0.55, 195, 132, 0, 0, Math.PI);
        ctx.fill(); ctx.stroke();

        // If split open, reveal gleaming inner jade marrow!
        if (jg.cutResult) {
          const marrowG = ctx.createRadialGradient(520, 275, 12, 520, 275, 125);
          marrowG.addColorStop(0, "#ffffff");
          marrowG.addColorStop(0.45, jg.cutResult.accuracy >= 76 ? "#58f3dc" : "#ffe28a");
          marrowG.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = marrowG;
          ctx.beginPath(); ctx.arc(520, 275, 125, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff8dc"; ctx.font = '700 22px "Noto Serif SC", serif'; ctx.textAlign = "center";
          ctx.fillText(`✦ ${jg.cutResult.label} (贴合度 ${jg.cutResult.accuracy}%) ✦`, 520, 282);
        }
        ctx.restore();

        // Lantern X-ray spotlight revealing hidden jade vein curve!
        if (jg.boulderActive && jg.veinPts.length) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(mx, my, 96, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = "rgba(255, 232, 168, 0.16)";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = jg.veinGrade >= 3 ? "#d69eff" : "#58f3dc";
          ctx.lineWidth = 8;
          ctx.lineCap = "round";
          ctx.beginPath();
          jg.veinPts.forEach((p0, idx) => idx === 0 ? ctx.moveTo(p0.x, p0.y) : ctx.lineTo(p0.x, p0.y));
          ctx.stroke();
          ctx.restore();

          // Lantern ring
          ctx.strokeStyle = "rgba(255, 232, 168, 0.72)";
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(mx, my, 96, 0, Math.PI * 2); ctx.stroke();
        }
        // Player freehand sword cut line
        if (jg.cutPath.length >= 2) {
          ctx.strokeStyle = "#fff8dc";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          jg.cutPath.forEach((p0, idx) => idx === 0 ? ctx.moveTo(p0.x, p0.y) : ctx.lineTo(p0.x, p0.y));
          ctx.stroke();
        }
      } else {
        // Nine-Turn Immortal Gourd Mat (`仙葫药席`)
        const soaks = (game && game.gourd && Array.isArray(game.gourd.soaks)) ? game.gourd.soaks : [];
        const gourdG = ctx.createRadialGradient(520, 280, 15, 520, 280, 140);
        gourdG.addColorStop(0, jg.sipGlow > 0 ? "rgba(112,255,230,0.85)" : "rgba(255,212,110,0.52)");
        gourdG.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gourdG;
        ctx.beginPath(); ctx.arc(520, 280, 140, 0, Math.PI * 2); ctx.fill();

        // Painted Golden Gourd Silhouette
        ctx.fillStyle = "#a67428";
        ctx.strokeStyle = "#ffe6a0";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(520, 325, 68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(520, 222, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff6db"; ctx.font = '700 15px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText("九转仙葫", 520, 322);
        ctx.font = '500 11.5px sans-serif'; ctx.fillStyle = "#9effea";
        ctx.fillText("点击仰饮试酒", 520, 344);

        const keys = typeof GOURD_SOAKS !== "undefined" ? Object.keys(GOURD_SOAKS).slice(0, 6) : [];
        keys.forEach((sk, idx) => {
          const sp = GOURD_SOAKS[sk];
          const active = soaks.includes(sk);
          const bx = idx < 3 ? 170 : 870;
          const by = 155 + (idx % 3) * 130;
          ctx.fillStyle = active ? "rgba(24, 72, 76, 0.94)" : "rgba(14, 30, 38, 0.86)";
          ctx.strokeStyle = active ? "#70ffe6" : "rgba(224, 194, 138, 0.42)";
          ctx.lineWidth = active ? 2.8 : 1.4;
          ctx.beginPath(); ctx.arc(bx, by, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = active ? "#9effec" : "#f7e5be";
          ctx.font = '700 13px "Noto Serif SC", serif'; ctx.textAlign = "center";
          ctx.fillText(sp.name || sk, bx, by - 4);
          ctx.font = '500 10.5px sans-serif'; ctx.fillStyle = "#b4d9d2";
          ctx.fillText(active ? "✦ 已入葫" : "点击投材", bx, by + 16);
        });

        if (jg.flyingSoak) {
          const u = clamp(jg.flyingSoak.t, 0, 1);
          const fx = jg.flyingSoak.x + (jg.flyingSoak.tx - jg.flyingSoak.x) * u;
          const fy = jg.flyingSoak.y + (jg.flyingSoak.ty - jg.flyingSoak.y) * u - Math.sin(u * Math.PI) * 90;
          ctx.fillStyle = "#70ffe6"; ctx.beginPath(); ctx.arc(fx, fy, 10, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    function drawSandtableScriptureCanvas(sec) {
      if (ss.subTab === "sandtable") {
        const bgIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.ui_workbench_council_map;
        if (bgIm && bgIm.complete && bgIm.naturalWidth) {
          ctx.save(); ctx.globalAlpha = 0.40; ctx.drawImage(bgIm, 0, 0, W, H); ctx.restore();
        }
        const evState = ensureLeylineEvents(game);
        const tpl = LEYLINE_EVENT_TEMPLATES.find(t => t.id === evState.activeId) || LEYLINE_EVENT_TEMPLATES[0];
        const nodes = [
          { id: "qinglan_vein", name: "青岚灵矿", x: 220, y: 360 },
          { id: "qingyun_peak", name: "青云云海", x: 390, y: 240 },
          { id: "cold_pool",    name: "照影寒潭", x: 560, y: 350 },
          { id: "sword_mound",  name: "太古剑冢", x: 720, y: 225 },
          { id: "sky_terrace",  name: "九霄仙台", x: 860, y: 155 }
        ];
        // Leyline luminous connections
        ctx.strokeStyle = "rgba(112, 255, 230, 0.42)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        nodes.forEach((nd, i) => i === 0 ? ctx.moveTo(nd.x, nd.y) : ctx.lineTo(nd.x, nd.y));
        ctx.stroke();

        for (const nd of nodes) {
          const isCrisis = !evState.resolved && tpl.nodeId === nd.id;
          const isSel = ss.selectedNodeId === nd.id;
          if (isCrisis) {
            const pulse = 36 + Math.sin(sec * 6) * 8;
            ctx.strokeStyle = tpl.color;
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(nd.x, nd.y, pulse, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.fillStyle = isCrisis ? "rgba(128, 34, 34, 0.90)" : isSel ? "rgba(28, 76, 84, 0.94)" : "rgba(12, 28, 36, 0.88)";
          ctx.strokeStyle = isCrisis ? tpl.color : isSel ? "#70ffe6" : "#d8b36a";
          ctx.lineWidth = isSel || isCrisis ? 2.8 : 1.6;
          ctx.beginPath(); ctx.arc(nd.x, nd.y, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#fff6de"; ctx.font = '700 13px "Noto Serif SC", serif'; ctx.textAlign = "center";
          ctx.fillText(nd.name, nd.x, nd.y + 52);
          if (isCrisis) {
            ctx.fillStyle = tpl.color; ctx.font = '700 12px "Noto Serif SC", serif';
            ctx.fillText(`⚠ ${tpl.title}`, nd.x, nd.y - 44);
          }
        }
        // Bottom live crisis dispatch scroll note
        ctx.fillStyle = "rgba(7, 18, 25, 0.88)";
        ctx.strokeStyle = "rgba(224, 194, 138, 0.42)";
        ctx.fillRect(140, 445, 760, 74);
        ctx.strokeRect(140, 445, 760, 74);
        ctx.fillStyle = "#ffe8b4"; ctx.font = '700 15px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText(evState.resolved ? "✦ 本季九州灵脉安稳，可启【护山三波大阵】或出征历练" : `【活态异动】${tpl.title} — ${tpl.desc}`, 520, 488);
      } else {
        // Scripture Stand: 3 Tactile Jade Talisman Cards + Live 4-Beat Ink-Swordsman Mannequin!
        const cards = [
          { key: "mind",     title: "起手心法玉简", val: (game && game.loadout && game.loadout.mind) || "sword_still", col: "#70ffe6" },
          { key: "builder",  title: "承接剑式玉简", val: (game && game.loadout && game.loadout.builder) || "sword_guard", col: "#ffe28a" },
          { key: "finisher", title: "终结神通玉简", val: (game && game.loadout && game.loadout.finisher) || "sword_echo", col: "#d69eff" }
        ];
        cards.forEach((cd, idx) => {
          const cx = 170 + idx * 170, cy = 285;
          ctx.fillStyle = "rgba(14, 34, 44, 0.94)";
          ctx.strokeStyle = cd.col;
          ctx.lineWidth = 2.2;
          ctx.fillRect(cx - 66, cy - 108, 132, 216);
          ctx.strokeRect(cx - 66, cy - 108, 132, 216);
          ctx.fillStyle = cd.col; ctx.font = '700 14px "Noto Serif SC", serif'; ctx.textAlign = "center";
          ctx.fillText(cd.title, cx, cy - 68);
          ctx.fillStyle = "#fff6de"; ctx.font = '700 15px "Noto Serif SC", serif';
          const skName = (typeof SKILLS !== "undefined" && SKILLS[cd.val] && SKILLS[cd.val].name) || cd.val;
          ctx.fillText(skName, cx, cy + 4);
          ctx.fillStyle = "#9dc9c1"; ctx.font = '500 11px sans-serif';
          ctx.fillText("点击翻牌切换", cx, cy + 74);
        });

        // Live 4-Beat Combo Preview Arena on Right
        const px = 795, py = 300;
        ctx.fillStyle = "rgba(7, 17, 24, 0.88)";
        ctx.strokeStyle = "rgba(224, 194, 138, 0.35)";
        ctx.fillRect(625, 115, 345, 340);
        ctx.strokeRect(625, 115, 345, 340);
        const beat = Math.floor(ss.mannequinT * 1.6) % 4;
        const beatPhase = (ss.mannequinT * 1.6) % 1;
        const beatNames = ["一式 · 斜月斩", "二式 · 双龙挑", "三式 · 剑轮旋", "四式 · 落星劈"];
        const beatCols = ["#70ffe6", "#80ecff", "#ffe28a", "#ff9b5c"];
        // Draw sweeping slash arc around ink-swordsman preview!
        ctx.save();
        ctx.strokeStyle = beatCols[beat];
        ctx.lineWidth = beat === 3 ? 14 : 9;
        ctx.globalAlpha = 1 - beatPhase * 0.7;
        ctx.beginPath();
        const a0 = beat === 0 ? -1.4 : beat === 1 ? 1.2 : beat === 2 ? 0 : -1.8;
        const a1 = a0 + (beat === 1 ? -2.2 : beat === 2 ? Math.PI * 1.8 : 2.3) * Math.min(1, beatPhase * 1.6);
        ctx.arc(px, py - 10, 82, Math.min(a0, a1), Math.max(a0, a1));
        ctx.stroke();
        ctx.restore();
        const heroIm = typeof IMG_CACHE !== "undefined" && IMG_CACHE.actor_player_battle;
        if (heroIm && heroIm.complete && heroIm.naturalWidth) {
          ctx.drawImage(heroIm, px - 58, py - 94, 116, 138);
        }
        ctx.fillStyle = beatCols[beat]; ctx.font = '700 15px "Noto Serif SC", serif'; ctx.textAlign = "center";
        ctx.fillText(`实时演练：${beatNames[beat]}`, 795, 428);
      }
    }

    // ==================== ZERO-MODAL COURTYARD COMPANION TEA LETTER STRIP ====================
    function openCompanionTeaStrip(npcId) {
      if (!game || !NPC_META[npcId]) return;
      ensureDom();
      const meta = NPC_META[npcId];
      const tier = typeof getCompanionBondTier === "function" ? getCompanionBondTier(game, npcId) : 1;
      const title = (typeof COMPANION_KEEPSAKES !== "undefined" && COMPANION_KEEPSAKES[npcId]?.tierTitles[tier]) || "同道故人";
      const pref = (typeof V6_COMPANION_PREF_MAT !== "undefined" && V6_COMPANION_PREF_MAT[npcId]) || { matId: "herb", qty: 2, label: "凝气草 ×2" };
      const lines = {
        shen: "雨歇荷香透衣，新焙了一盏青岚明前茶。临阵前可让我为你配一副护脉香囊。",
        pei: "东坪石面刚被山雨洗净，正宜试剑。若技痒，随我步赴东坪走上三合！",
        lu: "昨夜观星，九州灵脉气机交错。你若要赴下一卷，我可先为你勘破星图迷雾。",
        yan: "太虚古镜已拭净。欲拆破劲敌杀招，可同赴东坪以 0.75 倍慢镜细观破绽。"
      };
      const portraitKey = "portrait_" + npcId;
      const portraitSrc = (typeof ART !== "undefined" && ART[portraitKey]) || (typeof ART !== "undefined" && ART.portrait_shen) || "";

      const isEscort = typeof V9Systems !== "undefined" && V9Systems.getEscortCompanionId(game) === npcId;
      companionStripEl.innerHTML = `
        <img class="v8-comp-portrait" src="${portraitSrc}" alt="${escapeHtml(meta.name)}" />
        <div class="v8-comp-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-family:var(--font-serif);font-size:15.5px;color:#f9e6ba;">${escapeHtml(meta.name)} · <span style="color:#70ffe6;font-size:12.5px;">${escapeHtml(title)}</span>${isEscort ? ` <span class="tag-chip done" style="font-size:10px;">随行护道中(V)</span>` : ""}</strong>
            <button type="button" class="v8-slip-btn" style="padding:3px 9px;font-size:11px;" data-v8-comp-close="1">告辞 ✕</button>
          </div>
          <div style="font-size:12.5px;color:#dff3ef;line-height:1.5;">「${escapeHtml(lines[npcId] || lines.shen)}」</div>
          <div class="v8-comp-actions">
            <button type="button" class="v8-slip-btn ${isEscort ? "active" : ""}" data-v8-comp-escort="${npcId}">${isEscort ? "✓ 当前随行护道" : "🛡 钦定随行护道(V)"}</button>
            <button type="button" class="v8-slip-btn" data-v8-comp-tea="${npcId}">🍵 院中奉茶话旧</button>
            <button type="button" class="v8-slip-btn" data-v8-comp-gift="${npcId}">🎁 赠${escapeHtml(pref.label)}</button>
            ${npcId === "shen" ? `<button type="button" class="v8-slip-btn active" data-v8-comp-aid="shen">🌿 青囊配香囊</button>` : ""}
            ${npcId === "lu" ? `<button type="button" class="v8-slip-btn active" data-v8-comp-aid="lu">🧭 勘破星图迷雾</button>` : ""}
            <button type="button" class="v8-slip-btn primary" data-v8-comp-spar="${npcId}">⚔ 步赴东坪论剑</button>
          </div>
        </div>
      `;
      companionStripEl.classList.add("open");

      companionStripEl.querySelector("[data-v8-comp-close]").addEventListener("click", closeCompanionStrip);
      const escBtn = companionStripEl.querySelector("[data-v8-comp-escort]");
      if (escBtn) {
        escBtn.addEventListener("click", () => {
          if (typeof V9Systems !== "undefined") V9Systems.setEscortCompanion(npcId);
          openCompanionTeaStrip(npcId);
        });
      }
      companionStripEl.querySelector("[data-v8-comp-tea]").addEventListener("click", () => {
        const st = getCombatStats(game);
        game.hp = st.maxHp; game.mp = st.maxMp;
        Sound.qiOrb(3);
        addRipple(arena.player.x, arena.player.y + 24, 96, "#70ffe6");
        addFloat(`与${meta.name}对饮清茶 · 气血剑元满盈`, arena.player.x, arena.player.y - 46, "#9effec", 15, true);
        if (typeof grantCompanionActivityReward === "function") grantCompanionActivityReward(npcId, "茶廊清谈");
        closeCompanionStrip();
      });
      companionStripEl.querySelector("[data-v8-comp-gift]").addEventListener("click", () => {
        const have = Math.floor(num(game.inventory[pref.matId], 0));
        if (have < pref.qty) { showToast(`行囊中【${pref.label}】不足（当前 ${have}）！`); return; }
        game.inventory[pref.matId] = have - pref.qty;
        if (!game.bondTiers) game.bondTiers = { shen: 1, pei: 0, lu: 0, yan: 0 };
        game.bondTiers[npcId] = Math.min(3, (game.bondTiers[npcId] || 0) + 1);
        if (typeof V9Systems !== "undefined" && game.bondTiers[npcId] >= 2) {
          V9Systems.recordChronicle(`bond_t${game.bondTiers[npcId]}_${npcId}`, `与${meta.name}结【${COMPANION_KEEPSAKES[npcId]?.tierTitles[game.bondTiers[npcId]] || "深契"}】`, `于听雨茶廊赠礼交心，红尘羁绊升至第 ${game.bondTiers[npcId]} 阶。`, { kind: "bond" });
        }
        Sound.fanfare();
        addFloat(`羁绊加深 · ${meta.name} 好感升阶！`, arena.player.x, arena.player.y - 52, "#ffe28a", 16, true);
        saveGame();
        updateHud();
        openCompanionTeaStrip(npcId);
      });
      const aidBtn = companionStripEl.querySelector("[data-v8-comp-aid]");
      if (aidBtn) {
        aidBtn.addEventListener("click", () => {
          if (npcId === "shen") {
            game.shenSachetBuff = { primary: "chamomile", helper: "dew" };
            Sound.qiOrb(4);
            showToast("🌿 沈清禾已为你佩好【青岚甘菊护脉香囊】，下次出征自动展开 22% 青莲护盾！");
          } else if (npcId === "lu") {
            if (!game.luScoutedStages) game.luScoutedStages = {};
            game.luScoutedStages[String(Math.min(4, Math.max(0, rankOf(game.realm))))] = true;
            Sound.bianzhong(523.25, 0.09);
            showToast("🧭 陆玄松已为你推演星图，本卷所有迷雾节点提前现形！");
          }
          saveGame();
          closeCompanionStrip();
        });
      }
      companionStripEl.querySelector("[data-v8-comp-spar]").addEventListener("click", () => {
        closeCompanionStrip();
        if (typeof enterSanctumDojoScene === "function") {
          if (npcId === "yan") arena.yanMirrorArchetype = "warden";
          enterSanctumDojoScene(npcId === "pei" ? "pei_spar" : (npcId === "yan" ? "yan_mirror" : "wolf_triple"), {
            partnerNpcId: npcId,
            enemyTimeScale: npcId === "yan" ? 0.75 : 1.0
          });
        }
      });
    }

    function closeCompanionStrip() {
      if (companionStripEl) companionStripEl.classList.remove("open");
    }

    return {
      open,
      close,
      isOpen,
      openCompanionTeaStrip,
      closeCompanionStrip,
      isRecipeMastered,
      markRecipeMastered,
      ensureLeylineEvents,
      get activeStation() { return activeStation; }
    };
  })();

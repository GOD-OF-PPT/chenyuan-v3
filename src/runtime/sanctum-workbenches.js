  // ==================== V7.1 SANCTUM DEEP WORKBENCHES, UNIFIED LOOT TRIAGE & DOJO TRIAL ====================
  let v6LootTriageTab = "new";         // "new" | "bag" | "pills" | "pending"
  let v6LootSelectedUid = null;
  let v6LootTransferToggle = false;    // Default OFF: honest non-transferred stat comparison
  let v6ShortageReturnCtx = null;      // { zone, tab, matId }
  let v6GourdHoverSoakId = null;
  let v6ActiveFriendsNpcId = "shen";
  let v6ActiveFriendsSubView = "main"; // "main" | "shen_apoth" | "lu_strategy" | "yan_mirror"
  let v6ActiveSpiritEyeTab = "meditate"; // "meditate" | "build" | "pet_soul"
  let v6ActiveExpNodeId = "qinglan_vein";
  let v6RelicUseCoreToggle = true;
  let v6ActiveRelicId = "frost_sword";
  let v6CurrentWorkbench = null;       // { zone, tab }
  let v72ShenPrimary = "chamomile";
  let v72ShenHelper = "dew";
  let v72LuStageIdx = 0;
  let v72YanArchetype = "warden";
  let v72YanSlowMo = true;

  const V72_SHEN_PRIMARIES = [
    { id: "chamomile", name: "君药 · 青岚甘菊", col: "#70ffe6", effect: "出征首场自动凝结 22% 最大气血青莲护盾", note: "甘菊清润安脉，最宜抵御群妖初阵抢攻。" },
    { id: "lingzhi",   name: "君药 · 赤阳灵芝", col: "#ff9e78", effect: "出征初启 16 秒剑意暴击沸腾（暴击+12%）", note: "赤芝性烈阳刚，起手压垮首领架势甚佳。" },
    { id: "snow_lotus",name: "君药 · 寒潭雪莲", col: "#80ecff", effect: "满盈剑元并预蓄 40% 无上剑意入阵", note: "雪莲澄心聚元，令飞剑与法宝剑域连绵不绝。" }
  ];
  const V72_SHEN_HELPERS = [
    { id: "dew",   name: "佐引 · 晨露", col: "#70ffe6", effect: "当场回赠凝气草 ×1 并满盈仙葫" },
    { id: "pine",  name: "佐引 · 松针", col: "#ffe28a", effect: "额外叠加 +80 护体真气护盾" },
    { id: "amber", name: "佐引 · 琥珀", col: "#c7a6ff", effect: "额外预蓄 +25% 破势剑意专克首领" }
  ];
  const V72_GATE_BANNERS = [
    { id: "bulwark", name: "镇岳护脉旗", col: "#70ffe6", desc: "山门垂青玉阵旗：出征自动获 16% 护体真气盾，稳守长线星图。" },
    { id: "breaker", name: "破军斩将旗", col: "#ff9e78", desc: "山门悬赤金战旗：出征开局预蓄 45% 无上剑意，速破精英与首领！" },
    { id: "seeker",  name: "百宝寻踪旗", col: "#ffe28a", desc: "山门立玄金商旗：每趟出征直赐 +20 探脉灵石，加速洞府营造。" }
  ];
  const V72_SOUL_FUSIONS = {
    blood_warden:  "与【积水潭】交感→血雾蒸腾削甲；收招瞬按 C 无缝续连",
    frost_serpent: "与【积水潭】交感→寒渊冰封冻结 2.5s；与【灼火域】→水汽爆震",
    thunder_roc:   "与【积水潭】交感→九霄雷泽全场感电连锁麻痹",
    ember_demon:   "与【寒冰阵】交感→融冰真伤核爆；地面留 4s 烈焰灼域",
    void_sword:    "穿透一切护盾与金身，叠加 3 层剑印并触发太虚裂空"
  };

  // Unified with COMPANION_HUB_DIALOGUES so preference materials match everywhere!
  const V6_COMPANION_PREF_MAT = {
    shen: { matId: "herb",  qty: 3, label: "凝气草 ×3" },
    pei:  { matId: "core",  qty: 2, label: "妖核 ×2" },
    lu:   { matId: "jade",  qty: 2, label: "地脉灵玉 ×2" },
    yan:  { matId: "lotus", qty: 2, label: "月华莲 ×2" }
  };

  // Accurate gear stat calculator using real `it.lvl` & `effectiveGearVal` from gear-rules.mjs!
  function getV6EffectiveGearStats(it, transferFromEq = null) {
    if (!it) return { atk: 0, hp: 0, dr: 0, crit: 0, spd: 0, bonusSword: 0, power: 0, lvl: 0 };
    const ownLvl = Math.max(0, Math.floor(num(it.lvl, 0)));
    const eqLvl = transferFromEq ? Math.max(0, Math.floor(num(transferFromEq.lvl, 0))) : 0;
    const effLvl = transferFromEq ? Math.max(ownLvl, eqLvl) : ownLvl;
    const atk = typeof effectiveGearVal === "function" ? effectiveGearVal(it, "atk", effLvl) : Math.round((it.atk || 0) * (1 + effLvl * 0.08));
    const hp  = typeof effectiveGearVal === "function" ? effectiveGearVal(it, "hp", effLvl)  : Math.round((it.hp || 0) * (1 + effLvl * 0.08));
    const dr  = typeof effectiveGearVal === "function" ? effectiveGearVal(it, "dr", effLvl)  : Math.round((it.dr || 0) * (1 + effLvl * 0.08));
    const crit = num(it.crit, 0);
    const spd = num(it.spd, 0) + (it.affix === "wind_rider" ? 0.10 : 0);
    const bonusSword = Math.floor(num(it.bonusSword, 0));
    const affixScore = (it.affix ? 45 : 0) + (it.awakenedAffix ? 90 : 0);
    const power = Math.round(atk * 3.0 + hp * 0.4 + dr * 5.0 + crit * 240 + spd * 140 + bonusSword * 85 + affixScore);
    return { atk, hp, dr, crit, spd, bonusSword, power, lvl: effLvl };
  }

  function formatDeltaChip(label, diff, suffix = "") {
    if (!diff) return `<span class="tag-chip">${label} 0</span>`;
    const sign = diff > 0 ? "+" : "";
    const cls = diff > 0 ? "done" : "";
    const col = diff > 0 ? "#70ffe6" : "#ffb4ae";
    return `<span class="tag-chip ${cls}" style="color:${col};">${label} ${sign}${diff}${suffix}</span>`;
  }

  function getGearAffixDescHtml(it) {
    if (!it) return "";
    const parts = [];
    if (it.affix) {
      const af = SACRED_AFFIXES.find(a => a.id === it.affix);
      if (af) parts.push(`<div class="wb-affix-line"><b>【圣品词条 · ${escapeHtml(af.name)}】</b>${escapeHtml(af.desc)}</div>`);
    }
    if (it.awakenedAffix) {
      const aw = Object.values(PRIMORDIAL_AWAKENINGS).find(a => a.id === it.awakenedAffix);
      if (aw) parts.push(`<div class="wb-affix-line mythic"><b>★【紫气鸿蒙 · ${escapeHtml(aw.name)}】</b>${escapeHtml(aw.desc)}</div>`);
    }
    return parts.join("");
  }

  // ==================== 1. UNIFIED LOOT TRIAGE, 24-SLOT BAG & PILL SATCHEL ====================
  function openUnifiedLootTriageModal(tab = null, selectUid = null) {
    if (!game) return;
    closeDrawer();
    if (tab) v6LootTriageTab = tab;
    if (selectUid) v6LootSelectedUid = selectUid;

    const newUids = new Set((pendingCompareQueue || []).map(x => x && x.uid).filter(Boolean));
    const bagItems = Array.isArray(game.gearBag) ? game.gearBag.slice() : [];
    const newItems = bagItems.filter(it => newUids.has(it.uid));
    const pendingList = Array.isArray(game.pendingRewards) ? game.pendingRewards.slice() : [];
    const pillIds = ["healing_pill", "spirit_pill", "longevity_pill", "blood_fury_pill", "foundation_pill", "golden_pill", "nascent_pill", "spirit_seed", "ascension_seal"];
    const ownedPills = pillIds.filter(id => Math.floor(num(game.inventory && game.inventory[id], 0)) > 0);

    if (v6LootTriageTab === "new" && !newItems.length) {
      v6LootTriageTab = pendingList.length ? "pending" : "bag";
    }

    const listItems = v6LootTriageTab === "new" ? newItems : bagItems;
    if (v6LootTriageTab !== "pending" && v6LootTriageTab !== "pills") {
      if (!v6LootSelectedUid || !listItems.some(x => x.uid === v6LootSelectedUid)) {
        v6LootSelectedUid = listItems.length ? listItems[0].uid : null;
      }
    }

    const selItem = v6LootSelectedUid ? bagItems.find(x => x.uid === v6LootSelectedUid) : null;
    const eqItem = selItem && game.equippedGear ? game.equippedGear[selItem.slot] : null;
    const eqLvl = eqItem ? Math.max(0, Math.floor(num(eqItem.lvl, 0))) : 0;
    const selLvl = selItem ? Math.max(0, Math.floor(num(selItem.lvl, 0))) : 0;
    const canTransfer = Boolean(selItem && eqItem && eqLvl > selLvl);
    const transferCost = canTransfer ? Math.max(15, eqLvl * 12) : 0;
    const useTransfer = Boolean(canTransfer && v6LootTransferToggle);

    const curS = getV6EffectiveGearStats(eqItem, null);
    const nextS = getV6EffectiveGearStats(selItem, useTransfer ? eqItem : null);
    const lowRarityList = bagItems.filter(it => rarityNum(it.rarity) <= 1 && !it.locked);
    const lowRarityStones = lowRarityList.reduce((s, it) => s + Math.max(5, Math.floor(num(it.sell, 10))), 0);
    const setBonus = typeof getActiveSetBonus === "function" ? getActiveSetBonus(game) : null;
    const pity = typeof ensureDeterministicPity === "function" ? ensureDeterministicPity(game) : { epic: 0, mythic: 0 };

    const slotLabel = { weapon: "佩剑", armor: "法衣", ring: "灵佩" };

    // Equipped 3-slot summary strip at top
    const equippedStripHtml = `
      <div class="wb-equipped-bar">
        ${["weapon", "armor", "ring"].map(sl => {
          const eq = game.equippedGear && game.equippedGear[sl];
          const rIdx = eq ? rarityNum(eq.rarity) : 0;
          const rCol = (RARITIES[rIdx] || RARITIES[0]).color;
          const lv = eq ? Math.max(0, Math.floor(num(eq.lvl, 0))) : 0;
          return `<div class="wb-eq-mini" style="border-color:${rCol}55;">
            <img src="${ART[eq && hasOwn(ART, eq.art) ? eq.art : (sl === "armor" ? "icon_heart" : sl === "ring" ? "item_jade" : "icon_blade")]}" alt="${slotLabel[sl]}" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:11.5px;font-weight:700;color:${rCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${eq ? `${escapeHtml(eq.name)}${lv > 0 ? ` +${lv}` : ""}` : `${slotLabel[sl]} · 空`}</div>
              <div style="font-size:10px;color:#9fc4bd;">${eq ? escapeHtml(formatGearStats(eq)) : "历练或坊市获取"}</div>
            </div>
          </div>`;
        }).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:#b8d7d0;">
        <span>${setBonus ? `✦ 套装共鸣：<b style="color:${setBonus.aura || "#70ffe6"};">${setBonus.name}</b>（${setBonus.desc}）` : "集齐三件同阶仙装激活套装共鸣"}</span>
        <span>天机保底：紫品 <b style="color:#d69eff;">${pity.epic}/4</b> · 仙品 <b style="color:#ffe28a;">${pity.mythic}/8</b></span>
      </div>
    `;

    let mainBodyHtml = "";
    if (v6LootTriageTab === "pills") {
      mainBodyHtml = `
        <div class="jade-card" style="padding:12px;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="color:var(--gold-bright);font-size:13.5px;">随身灵丹与护劫至宝（点击即刻服用）</strong>
            <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:11px;" data-sanctum-zone="craft_wing">赴紫微丹鼎炼制 ▸</button>
          </div>
          ${ownedPills.length === 0 ? `<div style="font-size:12px;color:#8fbab3;padding:12px 0;">丹囊暂空。可在百工院紫微丹鼎炼制或于云岚商旅采买。</div>` : `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">
              ${ownedPills.map(pid => {
                const it = ITEMS[pid];
                const cnt = Math.floor(num(game.inventory[pid], 0));
                return `<div class="jade-card" style="padding:9px 11px;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <div style="display:flex;align-items:center;gap:7px;">
                      <img src="${ART[it.art]}" alt="${it.name}" style="width:28px;height:28px;object-fit:contain;" />
                      <strong style="font-size:12.5px;color:#ffe89e;">${escapeHtml(it.name)} ×${cnt}</strong>
                    </div>
                    <button type="button" class="btn-gold" style="padding:4px 10px;font-size:11px;" data-wb-consume-pill="${pid}">服用</button>
                  </div>
                  <div style="font-size:10.5px;color:#b8d7d0;line-height:1.45;">${escapeHtml(it.desc)}</div>
                </div>`;
              }).join("")}
            </div>
          `}
        </div>
      `;
    } else {
      let rightPaneHtml = "";
      if (v6LootTriageTab === "pending") {
        rightPaneHtml = `
          <div class="jade-card" style="padding:12px;gap:8px;">
            <strong style="color:var(--gold-bright);font-size:13.5px;">待安置奖励与神通抉择</strong>
            <div style="font-size:11.5px;color:#cfe4df;line-height:1.55;">
              所有战斗中产生的溢出行囊仙装、妖王魂印、先天道果与神通三选一，均静默收纳于此。逐项择取后不会强弹连锁弹窗。
            </div>
            ${pendingList.length === 0 ? `<div style="font-size:12px;color:#8fbab3;padding:12px 0;">当前无待安置项，行囊清朗。</div>` : `
              <div style="display:flex;flex-direction:column;gap:7px;">
                ${pendingList.map(rec => {
                  const descMap = {
                    gear_overflow: rec.payload && rec.payload.item ? `溢出仙装：${rec.payload.item.name}` : "溢出仙装",
                    soul_unlock: rec.payload && SOUL_SPIRITS[rec.payload.soulId] ? `新魂印：${SOUL_SPIRITS[rec.payload.soulId].name}` : "新魂印",
                    destiny_fruit: "逆天改命 · 先天道果抉择",
                    iconic_draft: (rec.payload && rec.payload.titleText) || "大道顿悟 · 神通三选一",
                    lifespan_exhausted: "寿元垂危 · 护道延寿"
                  };
                  return `<div class="jade-card" style="padding:8px 10px;flex-direction:row;justify-content:space-between;align-items:center;gap:8px;">
                    <div>
                      <strong style="font-size:12px;color:#ffe89e;">${escapeHtml(descMap[rec.kind] || rec.kind)}</strong>
                      <div style="font-size:10.5px;color:var(--text-sub);">点击即可单独处理此项，完成后可继续整理</div>
                    </div>
                    <button type="button" class="btn-gold" style="padding:5px 11px;font-size:11px;" data-resolve-pending-id="${escapeHtml(rec.eventId)}">处理此项</button>
                  </div>`;
                }).join("")}
              </div>
            `}
          </div>
        `;
      } else if (selItem) {
        const rarSpec = RARITIES[rarityNum(selItem.rarity)] || RARITIES[0];
        const rarCol = rarSpec.color;
        rightPaneHtml = `
          <div class="jade-card" style="padding:12px;gap:9px;border-color:${rarCol};">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div style="display:flex;gap:10px;align-items:center;">
                <img src="${ART[hasOwn(ART, selItem.art) ? selItem.art : "icon_blade"]}" alt="${escapeHtml(selItem.name)}" style="width:44px;height:44px;border-radius:8px;border:1px solid ${rarCol}66;background:rgba(6,16,24,0.85);padding:3px;" />
                <div>
                  <span class="tag-chip" style="border-color:${rarCol};color:${rarCol};">${rarSpec.name} · ${slotLabel[selItem.slot] || "仙装"}${selLvl > 0 ? ` +${selLvl}` : ""}</span>
                  <h3 style="font-family:var(--font-serif);font-size:16px;color:${rarCol};margin:4px 0 2px;">${escapeHtml(selItem.name)}</h3>
                  <div style="font-size:11px;color:var(--text-sub);">在身对比：${eqItem ? `${escapeHtml(eqItem.name)}${eqLvl > 0 ? ` +${eqLvl}` : ""}` : "空槽（直接穿戴）"}</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                <span class="tag-chip done">战力 ${nextS.power} (${nextS.power >= curS.power ? `+${nextS.power - curS.power}` : nextS.power - curS.power})</span>
                <button type="button" class="btn-ghost" style="padding:2px 8px;font-size:10.5px;" data-triage-lock="${escapeHtml(selItem.uid)}">${selItem.locked ? "🔒 已加锁" : "🔓 加锁防熔"}</button>
              </div>
            </div>

            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${formatDeltaChip("攻击", nextS.atk - curS.atk)}
              ${formatDeltaChip("气血", nextS.hp - curS.hp)}
              ${formatDeltaChip("减伤", nextS.dr - curS.dr)}
              ${nextS.crit !== curS.crit ? formatDeltaChip("暴击", Math.round((nextS.crit - curS.crit) * 100), "%") : ""}
              ${nextS.spd !== curS.spd ? formatDeltaChip("攻速", Math.round((nextS.spd - curS.spd) * 100), "%") : ""}
              ${nextS.bonusSword !== curS.bonusSword ? formatDeltaChip("飞剑", nextS.bonusSword - curS.bonusSword, "柄") : ""}
            </div>

            ${getGearAffixDescHtml(selItem)}

            ${canTransfer ? `
              <label style="display:flex;align-items:center;gap:7px;font-size:11.5px;color:#ffe89e;cursor:pointer;padding:6px 8px;border-radius:6px;background:rgba(4,12,18,0.65);border:1px solid rgba(216,179,106,0.28);">
                <input type="checkbox" id="chk-triage-transfer" data-triage-transfer-toggle="1" ${useTransfer ? "checked" : ""} />
                <span>无损继承旧装淬炼 +${eqLvl}（需 ${transferCost} 灵石 · 当前 ${num(game.stones)} 石）</span>
              </label>
            ` : ""}

            <div style="display:flex;gap:7px;flex-wrap:wrap;">
              <button type="button" class="btn-gold" style="padding:7px 14px;font-size:12px;" data-triage-equip="${escapeHtml(selItem.uid)}" data-triage-transfer="${useTransfer ? "1" : "0"}">${useTransfer ? `换装并继承 (+${eqLvl})` : "正式换装"}</button>
              ${arena && arena.sanctumMode ? `<button type="button" class="btn-jade" style="padding:7px 12px;font-size:12px;" data-triage-trial="${escapeHtml(selItem.uid)}">赴试剑坪试装</button>` : ""}
              <button type="button" class="btn-ghost" style="padding:7px 11px;font-size:12px;" data-craft-wing-tab="forge">赴剑炉淬炼/定刻</button>
              <button type="button" class="btn-ghost" style="padding:7px 11px;font-size:12px;" data-triage-smelt="${escapeHtml(selItem.uid)}" ${selItem.locked ? "disabled" : ""}>${selItem.locked ? "已锁不可熔" : `熔炼 (+${Math.max(5, Math.floor(num(selItem.sell, 10)))} 石)`}</button>
            </div>
          </div>
        `;
      } else {
        rightPaneHtml = `<div class="jade-card" style="padding:18px;color:#9cc2ba;font-size:12px;">左侧暂无选中仙装。可通过历练斩妖、云岚商旅或战后藏匣获取新装备。</div>`;
      }

      mainBodyHtml = `
        <div class="triage-grid">
          <div class="triage-list">
            ${v6LootTriageTab === "pending" ? `
              <div style="font-size:11.5px;color:#9cc2ba;padding:8px;">请在右侧逐项处理待安置奖励。</div>
            ` : listItems.length === 0 ? `
              <div style="font-size:11.5px;color:#9cc2ba;padding:12px;">当前分类为空。</div>
            ` : listItems.map(it => {
              const rCol = (RARITIES[rarityNum(it.rarity)] || RARITIES[0]).color;
              const isNew = newUids.has(it.uid);
              const itLvl = Math.max(0, Math.floor(num(it.lvl, 0)));
              const itS = getV6EffectiveGearStats(it, null);
              const eqSame = game.equippedGear && game.equippedGear[it.slot];
              const eqSameS = getV6EffectiveGearStats(eqSame, null);
              const isUp = itS.power > eqSameS.power;
              return `<button type="button" class="triage-item-btn ${it.uid === v6LootSelectedUid ? "selected" : ""}" data-triage-select="${escapeHtml(it.uid)}">
                <div style="min-width:0;">
                  <div style="font-size:12px;font-weight:700;color:${rCol};">${it.locked ? "🔒 " : ""}${escapeHtml(it.name)}${itLvl > 0 ? ` +${itLvl}` : ""}</div>
                  <div style="font-size:10px;color:var(--text-sub);">${slotLabel[it.slot] || "仙装"} · 攻${itS.atk} 血${itS.hp} 减${itS.dr}${it.affix ? " · 词条" : ""}</div>
                </div>
                <span class="tag-chip ${isUp ? "done" : ""}">${isNew ? (isUp ? "新·↑" : "新获") : isUp ? "↑强" : `售${Math.max(5, Math.floor(num(it.sell, 10)))}`}</span>
              </button>`;
            }).join("")}
          </div>
          <div>${rightPaneHtml}</div>
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("loot_triage")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">行囊整理 · 战获归置</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">储物行囊（${bagItems.length}/24）与灵丹宝囊</h2>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${lowRarityList.length > 0 ? `<button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="triage-smelt-low">一键熔炼未锁凡/灵品 (${lowRarityList.length}件 → +${lowRarityStones}石)</button>` : ""}
            <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
          </div>
        </div>
        ${equippedStripHtml}
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "new" ? "active" : ""}" data-triage-tab="new">本趟新获 (${newItems.length})</button>
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "bag" ? "active" : ""}" data-triage-tab="bag">全部行囊 (${bagItems.length}/24)</button>
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "pills" ? "active" : ""}" data-triage-tab="pills">随身灵丹 (${ownedPills.length})</button>
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "pending" ? "active" : ""}" data-triage-tab="pending">待安置奖励 (${pendingList.length})</button>
        </div>
        ${mainBodyHtml}
      </div>
    `, true, { kind: "loot_triage" });
  }

  function triageEquipItem(uid, withTransfer = false) {
    if (!game || !uid) return false;
    if (!guardNotInTribulation("换装")) return false;
    if (!guardNotPracticeMode("换装")) return false;
    const idx = (game.gearBag || []).findIndex(x => x && x.uid === uid);
    if (idx < 0) return false;
    const item = game.gearBag[idx];
    const oldEq = game.equippedGear[item.slot];
    const oldLvl = oldEq ? Math.max(0, Math.floor(num(oldEq.lvl, 0))) : 0;
    const newLvl = Math.max(0, Math.floor(num(item.lvl, 0)));
    if (withTransfer && oldEq && oldLvl > newLvl) {
      const cost = Math.max(15, oldLvl * 12);
      if ((game.stones || 0) < cost) {
        showToast(`灵石不足（无损继承 +${oldLvl} 需 ${cost} 灵石）`);
        return false;
      }
      game.stones -= cost;
      oldEq.lvl = newLvl;
      item.lvl = oldLvl;
    }
    game.gearBag.splice(idx, 1);
    if (oldEq) game.gearBag.unshift(oldEq);
    game.equippedGear[item.slot] = item;
    if (Array.isArray(pendingCompareQueue)) {
      for (let qi = pendingCompareQueue.length - 1; qi >= 0; qi--) {
        if (!pendingCompareQueue[qi] || pendingCompareQueue[qi].uid === uid) pendingCompareQueue.splice(qi, 1);
      }
    }
    syncFlyingSwords();
    Sound.clang(1.3, 0.10);
    showToast(`已换装【${item.name}】${withTransfer && oldLvl > newLvl ? `（已无损继承淬炼 +${oldLvl}）` : ""}`);
    saveGame();
    updateHud();
    if (typeof syncPendingRewardsBadge === "function") syncPendingRewardsBadge();
    openUnifiedLootTriageModal(v6LootTriageTab);
    return true;
  }

  function triageToggleLockItem(uid) {
    if (!game || !uid) return false;
    const it = (game.gearBag || []).find(x => x && x.uid === uid);
    if (!it) return false;
    it.locked = !it.locked;
    Sound.pluck(it.locked ? 659.25 : 493.88, 0.08, 0.035, "sine");
    saveGame();
    openUnifiedLootTriageModal(v6LootTriageTab, uid);
    return true;
  }

  function triageSmeltItem(uid) {
    if (!game || !uid) return false;
    if (!guardNotInTribulation("熔炼仙装")) return false;
    if (!guardNotPracticeMode("熔炼仙装")) return false;
    const idx = (game.gearBag || []).findIndex(x => x && x.uid === uid);
    if (idx < 0) return false;
    const it = game.gearBag[idx];
    if (it.locked) {
      showToast("该仙装已加锁保护，解锁后方可熔炼。");
      return false;
    }
    const gain = Math.max(5, Math.floor(num(it.sell, 10)));
    game.gearBag.splice(idx, 1);
    game.stones = (game.stones || 0) + gain;
    if (Array.isArray(pendingCompareQueue)) {
      for (let qi = pendingCompareQueue.length - 1; qi >= 0; qi--) {
        if (!pendingCompareQueue[qi] || pendingCompareQueue[qi].uid === uid) pendingCompareQueue.splice(qi, 1);
      }
    }
    Sound.pluck(587.33, 0.11, 0.05, "triangle");
    showToast(`已熔炼【${it.name}】，得灵石 +${gain}`);
    saveGame();
    updateHud();
    if (typeof syncPendingRewardsBadge === "function") syncPendingRewardsBadge();
    openUnifiedLootTriageModal(v6LootTriageTab);
    return true;
  }

  function triageSmeltLowRarityBatch() {
    if (!game) return false;
    if (!guardNotInTribulation("批量熔炼")) return false;
    if (!guardNotPracticeMode("批量熔炼")) return false;
    const keep = [];
    let count = 0, stones = 0;
    const removedUids = new Set();
    for (const it of (game.gearBag || [])) {
      if (it && rarityNum(it.rarity) <= 1 && !it.locked) {
        count += 1;
        stones += Math.max(5, Math.floor(num(it.sell, 10)));
        removedUids.add(it.uid);
      } else if (it) {
        keep.push(it);
      }
    }
    if (count === 0) return false;
    game.gearBag = keep;
    game.stones = (game.stones || 0) + stones;
    if (Array.isArray(pendingCompareQueue)) {
      for (let qi = pendingCompareQueue.length - 1; qi >= 0; qi--) {
        if (!pendingCompareQueue[qi] || removedUids.has(pendingCompareQueue[qi].uid)) pendingCompareQueue.splice(qi, 1);
      }
    }
    Sound.fanfare();
    showToast(`批量熔炼完成：清理 ${count} 件凡/灵品，入账灵石 +${stones}`);
    saveGame();
    updateHud();
    if (typeof syncPendingRewardsBadge === "function") syncPendingRewardsBadge();
    openUnifiedLootTriageModal(v6LootTriageTab);
    return true;
  }

  // ==================== 2. DOJO TERRACE & TEMPORARY TRIAL LOADOUT ====================
  function restoreDojoTrialLoadout(opts = {}) {
    if (!game || !arena || !arena.dojoFormalGearSnapshot) return false;
    const snap = arena.dojoFormalGearSnapshot;
    game.equippedGear = snap.equippedGear;
    game.gearBag = snap.gearBag;
    arena.dojoFormalGearSnapshot = null;
    arena.dojoTrialGear = null;
    syncFlyingSwords();
    updateHud();
    if (!(opts && opts.silent)) showToast("已恢复正式在身配装（试装未改写存档）。");
    return true;
  }

  function commitDojoTrialLoadout() {
    if (!game || !arena || !arena.dojoFormalGearSnapshot || !arena.dojoTrialGear) return false;
    const trialUid = arena.dojoTrialGear.uid;
    restoreDojoTrialLoadout({ silent: true });
    const ok = triageEquipItem(trialUid, false);
    if (ok) {
      closeModal();
      renderSanctumDojoBar();
    }
    return ok;
  }

  function recordCurrentDojoDpsBucket() {
    if (!arena || !arena.dojoSession) return;
    const ds = arena.dojoSession;
    const elapsedSec = Math.max(1, (Date.now() - (ds.startedAt || Date.now())) / 1000);
    const liveDps = ds.hits > 0 ? Math.round(ds.totalDmg / Math.min(elapsedSec, 15)) : 0;
    if (!arena.dojoDualDps) arena.dojoDualDps = { basePeak: 0, trialPeak: 0, usingTrial: true };
    if (arena.dojoDualDps.usingTrial) arena.dojoDualDps.trialPeak = Math.max(arena.dojoDualDps.trialPeak, liveDps);
    else arena.dojoDualDps.basePeak = Math.max(arena.dojoDualDps.basePeak, liveDps);
  }

  function swapDojoTrialPreview() {
    if (!game || !arena || !arena.dojoFormalGearSnapshot || !arena.dojoTrialGear) return false;
    recordCurrentDojoDpsBucket();
    const dd = arena.dojoDualDps;
    const trialSlot = arena.dojoTrialGear.slot;
    const formalEq = arena.dojoFormalGearSnapshot.equippedGear[trialSlot];
    if (dd.usingTrial) {
      game.equippedGear[trialSlot] = formalEq ? JSON.parse(JSON.stringify(formalEq)) : null;
      dd.usingTrial = false;
      showToast("已热切回【当前原装】测量基准 DPS");
    } else {
      game.equippedGear[trialSlot] = JSON.parse(JSON.stringify(arena.dojoTrialGear));
      dd.usingTrial = true;
      showToast(`已热切至【试装：${arena.dojoTrialGear.name}】实测对比`);
    }
    syncFlyingSwords();
    if (typeof resetDojoTrainingStats === "function") resetDojoTrainingStats();
    updateHud();
    renderSanctumDojoBar();
    return true;
  }

  function renderSanctumDojoBar() {
    const bar = document.getElementById("sanctum-dojo-bar");
    if (!bar) return;
    const active = typeof isSanctumDojoState === "function" && isSanctumDojoState();
    if (!active || !game) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    const modeSpec = (typeof DOJO_MODE_META !== "undefined" && DOJO_MODE_META[arena.dojoMode]) || { name: "定身测伤桩" };
    const hasTrial = Boolean(arena.dojoTrialGear && arena.dojoFormalGearSnapshot);
    const isSlow = (arena.dojoEnemyTimeScale || 1.0) < 0.9;
    if (hasTrial) recordCurrentDojoDpsBucket();
    const dd = arena.dojoDualDps || { basePeak: 0, trialPeak: 0, usingTrial: true };
    const pctDiff = (dd.basePeak > 0 && dd.trialPeak > 0) ? Math.round(((dd.trialPeak - dd.basePeak) / dd.basePeak) * 100) : null;
    bar.hidden = false;
    bar.innerHTML = `
      <span class="tag-chip done">试剑坪 · ${escapeHtml(modeSpec.name)}</span>
      <button type="button" class="${isSlow ? "btn-gold" : "btn-ghost"}" style="padding:4px 9px;font-size:11px;" data-action="dojo-toggle-slowmo">${isSlow ? "0.75× 慢镜拆招中" : "1.0× 实战原速"}</button>
      ${hasTrial ? `
        <span class="tag-chip mythic">${dd.usingTrial ? `试装：${escapeHtml(arena.dojoTrialGear.name)}` : "对照原装中"}</span>
        <span class="tag-chip done" style="font-size:10.5px;">原装峰值 ${dd.basePeak} vs 试装峰值 ${dd.trialPeak}${pctDiff !== null ? ` (${pctDiff >= 0 ? "+" : ""}${pctDiff}%)` : ""}</span>
        <button type="button" class="btn-jade" style="padding:4px 9px;font-size:11px;" data-action="dojo-swap-preview">${dd.usingTrial ? "切原装测基准" : "切试装测新兵"}</button>
      ` : ""}
      <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-action="open-dojo-picker">切换科目</button>
      <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-action="dojo-reset-trial">重置统计</button>
      ${hasTrial ? `
        <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-action="dojo-restore-gear">恢复原装</button>
        <button type="button" class="btn-gold" style="padding:4px 10px;font-size:11px;" data-action="dojo-commit-gear">正式换装</button>
      ` : ""}
      <button type="button" class="btn-jade" style="padding:4px 10px;font-size:11px;" data-action="dojo-exit-rest">收剑回院</button>
    `;
  }

  function enterSanctumDojoScene(mode = "static", opts = {}) {
    if (!game) return false;
    if (!guardNotInTribulation("试剑坪演武")) return false;
    closeModal();
    closeDrawer();
    if (!arena.sanctumMode) enterSanctumHub({ skipSave: true });
    arena.dojoOriginPos = { x: arena.player.x, y: arena.player.y };
    arena.sanctumScene = "dojo";
    arena.dojoMode = (typeof DOJO_MODE_META !== "undefined" && hasOwn(DOJO_MODE_META, mode)) ? mode : "static";
    arena.dojoPartnerNpcId = opts.partnerNpcId || null;
    arena.dojoEnemyTimeScale = (typeof opts.enemyTimeScale === "number" && opts.enemyTimeScale > 0) ? opts.enemyTimeScale : 1.0;
    arena.dojoDualDps = { basePeak: 0, trialPeak: 0, usingTrial: true };

    if (opts.trialItemUid) {
      restoreDojoTrialLoadout({ silent: true });
      const bagIdx = (game.gearBag || []).findIndex(x => x && x.uid === opts.trialItemUid);
      if (bagIdx >= 0) {
        arena.dojoFormalGearSnapshot = {
          equippedGear: JSON.parse(JSON.stringify(game.equippedGear)),
          gearBag: JSON.parse(JSON.stringify(game.gearBag))
        };
        const trialIt = game.gearBag[bagIdx];
        const prevEq = game.equippedGear[trialIt.slot];
        game.gearBag.splice(bagIdx, 1);
        if (prevEq) game.gearBag.push(prevEq);
        game.equippedGear[trialIt.slot] = trialIt;
        arena.dojoTrialGear = trialIt;
        syncFlyingSwords();
      }
    }

    const wb = (typeof V8StageSpace !== "undefined" && V8StageSpace.getWorldBounds) ? V8StageSpace.getWorldBounds() : { w: 2400, h: 1400 };
    const w = wb.w, h = wb.h;
    const pStart = clampToPlaza(w * 0.72, h * 0.66, w, h);
    arena.player.x = pStart.x; arena.player.y = pStart.y; arena.player.facing = 1;
    arena.props = [];
    arena.enemies = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.dojoSession = createFreshDojoSession(arena.dojoMode);
    spawnDojoDummy(arena.dojoMode);

    if (opts.spawnWaterPool || (game.gourd && Array.isArray(game.gourd.soaks) && game.gourd.soaks.includes("thunder_ginseng") && opts.forGourd)) {
      const wp = clampToPlaza(w * 0.78, h * 0.67, w, h);
      arena.waterPools.push({ x: wp.x, y: wp.y, r: 84, electroTimer: 0, frozenTimer: 0, tickCd: 0 });
    }
    if (typeof V7CombatFeel !== "undefined" && V7CombatFeel.snapCameraToPlayer) V7CombatFeel.snapCameraToPlayer();
    showDojoControlBar();
    renderSanctumDojoBar();
    if (typeof syncSceneVisualClasses === "function") syncSceneVisualClasses();
    updateHud();
    showToast(`已步入试剑坪 · 科目【${DOJO_MODE_META[arena.dojoMode].name}】（按收剑回院可随时返回庭院）`);
    return true;
  }

  function exitSanctumDojoScene(opts = {}) {
    if (!game) return;
    if (opts.commitTrial) commitDojoTrialLoadout();
    else restoreDojoTrialLoadout({ silent: true });
    if (arena.dojoPartnerNpcId && arena.dojoSession && arena.dojoSession.completed) {
      grantCompanionActivityReward(arena.dojoPartnerNpcId, arena.dojoMode === "pei_spar" ? "裴照三式对练" : "砚尘镜中复盘");
    }
    arena.dojoPartnerNpcId = null;
    arena.enemies = [];
    arena.waterPools = [];
    arena.fireZones = [];
    hideDojoControlBar();
    if (typeof setupSanctumRestScene === "function") setupSanctumRestScene();
    else enterSanctumHub();
    renderSanctumDojoBar();
    if (typeof syncSceneVisualClasses === "function") syncSceneVisualClasses();
    updateHud();
  }

  // ==================== 3. V8.0 DE-MODALIZED SANCTUM ROUTER (ZERO SAAS NAV BAR) ====================
  function renderSanctumZoneSwitcher() {
    // V8.0: Abolished 7-tab `.wb-zone-switcher` SaaS nav bar — walk the living 2400x1400 courtyard instead!
    return "";
  }

  function openSanctumWorkbench(zoneKey, subTab = null) {
    if (!game) return;
    if (!guardNotInTribulation("洞府设施")) return;
    closeDrawer();
    const z = zoneKey || "spirit_eye";
    v6CurrentWorkbench = { zone: z, tab: subTab };
    const hasDiegetic = typeof V8SanctumTables !== "undefined" && typeof V8SanctumTables.open === "function";

    if (z === "spirit_eye") {
      if (hasDiegetic && (!subTab || subTab === "meditate")) {
        closeModal();
        V8SanctumTables.open("spirit_eye");
        return;
      }
      if (hasDiegetic) V8SanctumTables.close();
      renderSpiritEyeWorkbench(subTab || "build");
      return;
    }
    if (z === "craft_wing") {
      if (hasDiegetic && (subTab === "alchemy" || subTab === "forge" || subTab === "jade" || subTab === "gourd")) {
        closeModal();
        if (subTab === "jade" || subTab === "gourd") V8SanctumTables.open("jade_gourd", { subTab });
        else V8SanctumTables.open(subTab);
        return;
      }
      if (hasDiegetic) V8SanctumTables.close();
      if (subTab === "relic") { renderCraftWingWorkbench("relic"); return; }
      renderSpiritEyeWorkbench("build");
      return;
    }
    if (z === "council_hall") {
      if (hasDiegetic && (subTab === "scripture" || subTab === "expedition" || subTab === "defense")) {
        closeModal();
        V8SanctumTables.open("sandtable_scripture", { subTab: subTab === "scripture" ? "scripture" : "sandtable" });
        return;
      }
      if (hasDiegetic) V8SanctumTables.close();
      renderCouncilHallWorkbench(subTab || "market");
      return;
    }
    if (z === "friends_veranda") {
      const targetNpc = (subTab && hasOwn(NPC_META, subTab)) ? subTab : (v6ActiveFriendsNpcId || (typeof getFeaturedSanctumVisitor === "function" ? getFeaturedSanctumVisitor(game) : "shen"));
      v6ActiveFriendsNpcId = targetNpc;
      v6ActiveFriendsSubView = "main";
      if (typeof V8SanctumTables !== "undefined" && typeof V8SanctumTables.openCompanionTeaStrip === "function") {
        closeModal();
        V8SanctumTables.openCompanionTeaStrip(targetNpc);
        return;
      }
      renderFriendsVerandaWorkbench(targetNpc);
      return;
    }
    if (hasDiegetic) V8SanctumTables.close();
    if (z === "dojo_terrace") { renderDojoPickerModal(); return; }
    if (z === "mountain_gate") { renderMountainGateModal(); return; }
    if (hasDiegetic) V8SanctumTables.open("spirit_eye");
    else renderSpiritEyeWorkbench("build");
  }

  // ==================== 3A. SPIRIT EYE: QI CIRCULATION, 5-BUILDING GROWTH, PETS & SOUL SEALS ====================
  function renderSpiritEyeWorkbench(tab = "meditate") {
    const activeTab = ["meditate", "build", "pet_soul"].includes(tab) ? tab : "meditate";
    v6ActiveSpiritEyeTab = activeTab;
    craftMinigame.open = false;

    const r = REALMS[game.realm];
    const sb = getSanctumBonuses(game);
    const pros = getSanctumProsperity(game);
    const lvMap = ensureSanctumLevels(game);
    const cap = r && r.xpCap > 0 ? r.xpCap : 0;
    const curXp = Math.floor(num(game.xp, 0));
    const remXp = Math.max(0, cap - curXp);
    const xpStep = Math.max(1, Math.round((cap || 60) * 0.0042 * 1.85 * sb.medMult));
    const estTicks = remXp > 0 ? Math.ceil(remXp / xpStep) : 0;
    const estMonths = Math.max(0, Math.ceil((estTicks * 0.60) / 3.0));
    const lfPrev = previewLifespanImpact(game, Math.max(1, estMonths));
    const bossGate = typeof getBreakthroughBossGate === "function" ? getBreakthroughBossGate(game) : null;
    const canTrib = cap > 0 && curXp >= cap && (!bossGate || !bossGate.locked);
    const goalMode = game.meditateGoalMode || "next_breakthrough";

    const nextPillId = r && r.pill ? r.pill : null;
    const nextPillSpec = nextPillId ? ITEMS[nextPillId] : null;
    const nextPillCnt = nextPillId ? Math.floor(num(game.inventory[nextPillId], 0)) : 0;

    let bodyHtml = "";
    if (activeTab === "meditate") {
      const bState = typeof SanctumStage !== "undefined" ? SanctumStage.state.breath : { active: false, done: false, count: 0, lastMsg: "" };
      const leyFocus = game.sanctumLeylineFocus || "cauldron";
      const leyOpts = [
        { id: "cauldron",       name: "引脉入鼎", col: "#ffbe76", eff: "丹房免20石炉火费 · 控温区+12%" },
        { id: "sword_forge",    name: "引脉入炉", col: "#ff9e78", eff: "淬炼再享9折 · 精锻+1容错锤" },
        { id: "scripture_hall", name: "引脉入阁", col: "#70ffe6", eff: "吐纳修为+15% · 远征灵石+20%" },
        { id: "guard_array",    name: "引脉入阵", col: "#ffe28a", eff: "护山灵核+25% · 渡劫减雷伤8%" }
      ];
      const plan3m = typeof SanctumStage !== "undefined" ? SanctumStage.computeSafeTimelapsePlan("three_months") : null;
      const planMax = typeof SanctumStage !== "undefined" ? SanctumStage.computeSafeTimelapsePlan("to_breakthrough") : null;
      const merUsed = Math.floor(num(game.meridianPulsesByRealm && game.meridianPulsesByRealm[game.realm], 0));
      const merStep = (typeof SanctumStage !== "undefined" && SanctumStage.state.meridian) ? SanctumStage.state.meridian.step : 0;
      const merNodes = (typeof SanctumStage !== "undefined" && SanctumStage.MERIDIAN_ACUPOINTS) || [];
      const bondedGuards = ["shen", "pei", "lu", "yan"].filter(nid => getCompanionBondTier(game, nid) >= 1);
      const guardLabels = {
        shen: "沈清禾 (波间回春18%)",
        pei:  "裴照 (-12%雷伤)",
        lu:   "陆玄松 (+1金钟丹障)",
        yan:  "砚尘 (雷圈慢15%)"
      };

      bodyHtml = `
        <div class="jade-card" style="padding:8px 11px;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:12px;color:#ffe89e;">天地主灵脉四向引流阵盘（庭院地面实时显现灵脉光流）</strong>
            <span style="font-size:10.5px;color:#9de8dc;">随时切换，即刻改变洞府修行与匠作偏向</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
            ${leyOpts.map(lo => `
              <button type="button" class="wb-choice-card ${leyFocus === lo.id ? "active" : ""}" style="padding:6px 8px;" data-wb-leyline="${lo.id}">
                <strong style="font-size:11.5px;color:${leyFocus === lo.id ? lo.col : "#e6d8bc"};">${leyFocus === lo.id ? "✦ " : ""}${lo.name}</strong>
                <span style="font-size:9.5px;color:#c7ded8;line-height:1.35;">${lo.eff}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <div class="wb-canvas-card">
          <canvas id="wb-spirit-eye-canvas" width="600" height="210" style="width:100%;height:auto;display:block;cursor:pointer;"></canvas>
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:rgba(112,255,230,0.42);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:12.5px;color:#70ffe6;">双轨闭关 · 水墨流年 & 周天六穴</strong>
              <span class="tag-chip done">吐纳 ×${(1.85 * sb.medMult).toFixed(2)}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-gold" style="padding:6px 11px;font-size:11.5px;flex:1;" data-wb-timelapse="three_months" ${!plan3m || plan3m.xpGain <= 0 ? "disabled" : ""}>水墨闭关三月 (${plan3m && plan3m.xpGain > 0 ? `+${plan3m.xpGain}修` : "已满"})</button>
              <button type="button" class="btn-jade" style="padding:6px 11px;font-size:11.5px;flex:1;" data-wb-timelapse="to_breakthrough" ${!planMax || planMax.xpGain <= 0 ? "disabled" : ""}>冲至突破线 (${planMax && planMax.xpGain > 0 ? `${planMax.months}月/+${planMax.xpGain}修` : "已满"})</button>
            </div>
            <div style="font-size:10px;color:#9fc4bd;">流年闭关自动遵循 75%/90%/95%/100% 寿元安全停机，绝不暗扣致死。</div>

            <div style="border-top:1px solid rgba(216,179,106,0.2);padding-top:6px;display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:11px;color:#ffe89e;font-weight:700;">周天任督六穴冲脉（本境 ${merUsed}/2 次 · 贯通即爆修为+2层剑意）</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;">
                ${merNodes.map((mn, i) => {
                  const lit = i < merStep;
                  const next = i === merStep && merUsed < 2;
                  return `<button type="button" class="wb-tab-btn ${lit ? "active" : ""}" style="padding:4px 2px;font-size:10px;border-color:${next ? "#ffe28a" : ""};color:${next ? "#ffe28a" : ""};" data-wb-meridian-idx="${i}" ${merUsed >= 2 ? "disabled" : ""}>${lit ? "✓" : ""}${mn.short}</button>`;
                }).join("")}
              </div>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
              <button type="button" id="btn-wb-breath-act" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="wb-spirit-breath">${bState.active ? `三息落印 (${bState.count + 1}/3)` : "三息引气 (耗1月寿)"}</button>
              <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="wb-start-meditate">院内盘膝静坐 (B)</button>
            </div>
          </div>

          <div class="jade-card" style="padding:10px 12px;gap:7px;">
            <strong style="font-size:12.5px;color:#ffe89e;">九霄渡劫法坛筹备卷</strong>
            <div class="wb-check-list">
              <div class="wb-check-row ${cap > 0 && curXp >= cap ? "ok" : ""}">
                <span>① 修为圆满线</span>
                <b id="wb-eye-xp-val">${cap === 0 ? "已飞升真仙" : curXp >= cap ? "✓ 已圆满" : `${curXp}/${cap} (差${remXp})`}</b>
              </div>
              <div class="wb-check-row ${!bossGate || !bossGate.locked ? "ok" : ""}">
                <span>② 首领关隘</span>
                <b>${!bossGate || !bossGate.locked ? "✓ 关隘已通" : escapeHtml(bossGate.reason || "需先斩本卷首领")}</b>
              </div>
              <div class="wb-check-row ok">
                <span>③ 护山大阵抗雷</span>
                <b>Lv.${lvMap.guard_array} 减雷伤 -${Math.round((sb.tribArrayMitigation || 0) * 100)}%</b>
              </div>
              ${nextPillSpec ? `
                <div class="wb-check-row ${nextPillCnt > 0 ? "ok" : ""}">
                  <span>④ 护劫丹【${escapeHtml(nextPillSpec.name)}】</span>
                  <b>${nextPillCnt > 0 ? `✓ 已备 ×${nextPillCnt} (+3层障)` : `<button type="button" class="mat-source-chip" data-craft-wing-tab="alchemy">赴丹房炼制</button>`}</b>
                </div>
              ` : ""}
            </div>
            <div style="border-top:1px solid rgba(216,179,106,0.2);padding-top:6px;">
              <div style="font-size:10.5px;color:#9de8dc;margin-bottom:4px;">邀约结缘故人入坛护法（渡劫实战生效）：</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${bondedGuards.length > 0 ? bondedGuards.map(nid => `
                  <button type="button" class="wb-tab-btn ${game.tribulationGuardianNpcId === nid ? "active" : ""}" style="padding:4px 8px;font-size:10.5px;" data-wb-trib-guardian="${nid}">${guardLabels[nid]}</button>
                `).join("") : `<span style="font-size:10.5px;color:#8fb8b1;">赴故人廊结缘后即可邀约入坛护法</span>`}
              </div>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:auto;">
              <span style="font-size:10px;color:#9fc4bd;">静坐止线：</span>
              <button type="button" class="wb-tab-btn ${goalMode === "next_breakthrough" ? "active" : ""}" style="padding:2px 7px;font-size:10px;" data-med-goal="next_breakthrough">突破线</button>
              <button type="button" class="wb-tab-btn ${goalMode === "target_xp" ? "active" : ""}" style="padding:2px 7px;font-size:10px;" data-med-goal="target_xp">+25%</button>
              <button type="button" class="wb-tab-btn ${goalMode === "free" ? "active" : ""}" style="padding:2px 7px;font-size:10px;" data-med-goal="free">自由</button>
              ${canTrib ? `<button type="button" class="btn-gold" style="padding:5px 12px;font-size:11.5px;margin-left:auto;" data-action="wb-open-tribulation">引动${r.name}大劫</button>` : ""}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "build") {
      const buildingArtMap = {
        spirit_eye: "world_sanctum_spirit_eye",
        cauldron: "world_sanctum_craft_wing",
        sword_forge: "anvil_tiangong_forge",
        scripture_hall: "world_sanctum_council_hall",
        guard_array: "world_defense_core_altar"
      };
      const milestoneMap = {
        spirit_eye: "Lv.3 / Lv.5 仙葫容量 +1，点亮庭心双环灵脉水纹",
        cauldron: "Lv.2 延寿青莲丹 · Lv.3/5 仙葫 4/5 泡槽 · Lv.4 炼丹附赠回春丹",
        sword_forge: "逐阶递减淬炼灵石耗费（-10%~-40%）；Lv.3/5 剑谱增伤；Lv.4 法宝升星八五折",
        scripture_hall: "逐阶放大远征与宗门悬赏收益；Lv.2 道韵换韵 +1；Lv.4 法则重掷 +1",
        guard_array: "Lv.3 增筑北护山剑塔；Lv.4/5 极速雷光阵与高额灵核护体"
      };
      // Fixed argument order: getGearEnhanceCost(game, eqObj)!
      const enhanceLv0Cur = typeof getGearEnhanceCost === "function" ? getGearEnhanceCost(game, { lvl: 0 }) : 25;
      const prosPct = Math.min(100, Math.round(((pros.totalLv - 5) / 20) * 100));

      bodyHtml = `
        <div class="jade-card" style="padding:10px 13px;gap:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13px;color:${pros.col};">洞府品阶：${pros.title}（总灵阶 ${pros.totalLv} / ${pros.maxTotalLv}）</strong>
            <span style="font-size:11px;color:#ffe89e;">持有灵石：<b>${num(game.stones)}</b></span>
          </div>
          <div class="wb-prosperity-track"><div class="wb-prosperity-fill" style="width:${prosPct}%;"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:10px;color:#8fb8b1;">
            ${SANCTUM_PROSPERITY_TIERS.map(tr => `<span style="color:${pros.totalLv >= tr.minLv ? tr.col : "#6f8d88"};">${tr.title}(${tr.minLv})</span>`).join("")}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(275px,1fr));gap:9px;">
          ${SANCTUM_BUILDINGS.map(b => {
            const lv = lvMap[b.id] || 1;
            const cost = getSanctumNextCost(b.id, lv);
            const afford = canAffordSanctumUpgrade(game, b.id);
            const artKey = buildingArtMap[b.id] && hasOwn(ART, buildingArtMap[b.id]) ? buildingArtMap[b.id] : b.art;
            const nextForgeSample = b.id === "sword_forge" && cost
              ? `（首阶淬炼 ${enhanceLv0Cur}→${Math.max(12, Math.round(25 * Math.max(0.60, 1 - lv * 0.10)))} 石）`
              : "";
            const matChecks = cost ? Object.entries(cost.mats || {}).map(([mk, req]) => {
              const own = Math.floor(num(game.inventory[mk], 0));
              const lack = Math.max(0, req - own);
              return `<span class="tag-chip ${lack > 0 ? "" : "done"}" style="${lack > 0 ? "color:#ffb4ae;" : ""}">${(ITEMS[mk] && ITEMS[mk].name) || mk} ${own}/${req}</span>${lack > 0 ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="${mk}" data-wb-ret-zone="spirit_eye" data-wb-ret-tab="build">补购</button>` : ""}`;
            }).join(" ") : "";
            return `<div class="jade-card" style="padding:10px 12px;gap:7px;border-color:${afford ? "rgba(112,255,230,0.52)" : "rgba(216,179,106,0.24)"};">
              <div style="display:flex;gap:10px;align-items:center;">
                <img src="${ART[artKey]}" alt="${b.name}" style="width:48px;height:48px;object-fit:contain;border-radius:8px;background:rgba(5,14,21,0.75);border:1px solid ${b.color}44;padding:3px;flex-shrink:0;" />
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                    <strong style="font-size:13.5px;color:${b.color};">${b.name} · Lv.${lv}/5</strong>
                    <div class="sanctum-lv-pips">${[1, 2, 3, 4, 5].map(i => `<span class="sanctum-pip ${i <= lv ? "lit" : ""}"></span>`).join("")}</div>
                  </div>
                  <div style="font-size:10.5px;color:#9effec;margin-top:2px;">当前：${b.summaryFn(lv)}</div>
                </div>
              </div>
              <div style="font-size:11px;color:#dff3ef;line-height:1.45;">${escapeHtml(cost ? `升至 Lv.${lv + 1}：${cost.eff}${nextForgeSample}` : "★ 已臻五阶圆满，庭院灵景满辉！")}</div>
              <div style="font-size:10px;color:#9dc2ba;">质变节点：${milestoneMap[b.id] || ""}</div>
              ${cost ? `
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                  <span class="tag-chip ${(game.stones || 0) >= cost.stones ? "done" : ""}">灵石 ${num(game.stones)}/${cost.stones}</span>
                  ${matChecks}
                </div>
                <button type="button" class="${afford ? "btn-gold" : "btn-ghost"}" style="padding:6px 11px;font-size:11.5px;margin-top:auto;" data-wb-upgrade-building="${b.id}" ${afford ? "" : "disabled"}>${afford ? `营造升阶至 Lv.${lv + 1}` : "灵石或灵材尚缺"}</button>
              ` : ""}
            </div>`;
          }).join("")}
        </div>
      `;
    } else {
      // Tab 3: Spirit Pets & Demon-Quelling Soul Seals right inside the Sanctum!
      const qiUnlocked = rankOf(game.realm) >= rankOf("qi");
      const foundUnlocked = rankOf(game.realm) >= rankOf("foundation");
      const petLv = Math.max(1, Math.min(5, Math.floor(num(game.pet && game.pet.level, 1))));
      const feedCost = game.pet && game.pet.id ? getPetNextFeedCost(petLv) : null;
      const canFeed = canAffordPetFeed(game);
      const petSkills = (game.pet && game.pet.skills) || {};
      const sk3 = (petLv >= 3 && petSkills.tier3 && hasOwn(PET_SKILLS_BY_ID, petSkills.tier3)) ? PET_SKILLS_BY_ID[petSkills.tier3] : null;
      const sk5 = (petLv >= 5 && petSkills.tier5 && hasOwn(PET_SKILLS_BY_ID, petSkills.tier5)) ? PET_SKILLS_BY_ID[petSkills.tier5] : null;

      bodyHtml = `
        <div class="wb-split">
          <div class="jade-card" style="padding:11px 13px;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;color:#ffe89e;">本命灵宠园（${game.pet && game.pet.id ? `Lv.${petLv}/5` : qiUnlocked ? "待契灵宠" : "炼气期解封"}）</strong>
              ${game.pet && game.pet.id ? `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-action="wb-goto-dojo">带灵宠试剑 ▸</button>` : ""}
            </div>
            ${!qiUnlocked ? `<div style="font-size:11.5px;color:#9fc4bd;">突破至【炼气期】即可契约四灵宠之一随行助战，并随阶化形择技。</div>` : `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
                ${Object.values(SPIRIT_PETS).map(sp => {
                  const eq = game.pet && game.pet.id === sp.id;
                  return `<button type="button" class="wb-choice-card ${eq ? "active" : ""}" data-wb-pick-pet="${sp.id}">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <img src="${ART[sp.art]}" alt="${sp.name}" style="width:36px;height:36px;object-fit:contain;" />
                      <div>
                        <strong style="font-size:12px;color:${sp.color};">${sp.name}${eq ? " · 随行" : ""}</strong>
                        <div style="font-size:10px;color:#9de8dc;">${sp.skill}</div>
                      </div>
                    </div>
                    <span style="font-size:10px;color:#c7ded8;line-height:1.4;">${sp.desc}</span>
                  </button>`;
                }).join("")}
              </div>
              ${game.pet && game.pet.id ? `
                <div class="jade-card" style="padding:8px 10px;gap:6px;background:rgba(6,16,24,0.75);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:11px;color:#ffe89e;">${feedCost ? `下一阶 Lv.${feedCost.nextLevel}（${feedCost.tierLabel}）：${formatPetFeedCost(feedCost, game.inventory)}` : "★ 已臻化境 Lv.5 圆满"}</span>
                    ${feedCost ? `<button type="button" class="${canFeed ? "btn-gold" : "btn-ghost"}" style="padding:4px 10px;font-size:11px;" data-action="wb-feed-pet" ${canFeed ? "" : "disabled"}>喂养升 Lv.${feedCost.nextLevel}</button>` : ""}
                  </div>
                  <div style="display:flex;flex-direction:column;gap:4px;font-size:10.5px;border-top:1px solid rgba(216,179,106,0.2);padding-top:5px;">
                    <strong style="color:#9de8dc;">Lv.1 → Lv.5 血脉觉醒谱（已达阶可随时重选灵技）</strong>
                    <div style="display:flex;justify-content:space-between;align-items:center;"><span>• Lv.1 随行本命技</span><span class="tag-chip done">${SPIRIT_PETS[game.pet.id].skill}</span></div>
                    <div style="display:flex;justify-content:space-between;align-items:center;"><span>• Lv.3 化形血脉技</span>${petLv >= 3 ? `<button type="button" class="btn-ghost" style="padding:2px 8px;font-size:10px;" data-open-pet-skill-tier="3">${sk3 ? `${escapeHtml(sk3.name)} (重选)` : "择 Lv.3 灵技"}</button>` : `<span class="tag-chip">Lv.3 解锁</span>`}</div>
                    <div style="display:flex;justify-content:space-between;align-items:center;"><span>• Lv.5 圣兽化境技</span>${petLv >= 5 ? `<button type="button" class="btn-gold" style="padding:2px 8px;font-size:10px;" data-open-pet-skill-tier="5">${sk5 ? `${escapeHtml(sk5.name)} (重选)` : "择 Lv.5 神通"}</button>` : `<span class="tag-chip">Lv.5 解锁</span>`}</div>
                  </div>
                </div>
              ` : ""}
            `}
          </div>

          <div class="jade-card" style="padding:11px 13px;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:13.5px;color:#c7a6ff;">太虚镇妖魂印（C 键化身破招）</strong>
              <div style="display:flex;gap:5px;align-items:center;">
                <span class="tag-chip ${foundUnlocked ? "done" : ""}">${foundUnlocked ? "筑基已启" : "筑基期解封"}</span>
                ${foundUnlocked ? `<button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-action="wb-goto-dojo">赴试剑坪测魂印</button>` : ""}
              </div>
            </div>
            <div style="font-size:11px;color:#b8d7d0;line-height:1.5;">
              施放可无缝取消招式后摇，并联动水洼/火域/寒潭触发五行核爆。击败对应秘境首领自动觉醒，或耗 80 灵石在洞府直接炼化。
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${Object.values(SOUL_SPIRITS).map(sp => {
                const unlocked = (game.unlockedSouls || []).includes(sp.id);
                const eq = game.equippedSoul === sp.id;
                const fus = V72_SOUL_FUSIONS[sp.id] || "与场地水/火/冰元素交感触发强力破势聚变";
                return `<div class="jade-card" style="padding:7px 9px;flex-direction:row;justify-content:space-between;align-items:center;gap:8px;border-color:${eq ? "rgba(112,255,230,0.62)" : "rgba(216,179,106,0.22)"};">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <img src="${ART[sp.art]}" alt="${sp.shortLbl}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex-shrink:0;" />
                    <div style="min-width:0;">
                      <strong style="font-size:12px;color:${eq ? "#70ffe6" : "#ffe89e"};">${escapeHtml(sp.name)}</strong>
                      <div style="font-size:10px;color:#b2d4ce;line-height:1.35;">${escapeHtml(sp.desc)}</div>
                      <div style="font-size:9.5px;color:#80ecff;margin-top:1px;">✦ 元素聚变：${escapeHtml(fus)}</div>
                    </div>
                  </div>
                  <button type="button" class="${eq ? "btn-ghost" : unlocked ? "btn-jade" : "btn-gold"}" style="padding:4px 9px;font-size:11px;white-space:nowrap;" data-wb-equip-soul="${sp.id}" ${!foundUnlocked ? "disabled" : ""}>${eq ? "佩带中" : unlocked ? "换佩" : "80石炼化"}</button>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("spirit_eye")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">庭心 · 聚气灵眼</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">周天吐纳 · 五殿营造 · 灵宠与魂印（${pros.title}）</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "meditate" ? "active" : ""}" data-spirit-eye-tab="meditate">周天吐纳与渡劫</button>
          <button type="button" class="wb-tab-btn ${activeTab === "build" ? "active" : ""}" data-spirit-eye-tab="build">洞府五殿营造 (${pros.totalLv}/${pros.maxTotalLv})</button>
          <button type="button" class="wb-tab-btn ${activeTab === "pet_soul" ? "active" : ""}" data-spirit-eye-tab="pet_soul">本命灵宠与魂印</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // ==================== 3B. BAIGONG COURTYARD (V7.2 UNIFIED 5 DIEGETIC WORKSPACES) ====================
  function renderCraftWingWorkbench(tab = "alchemy") {
    // Redirect legacy split tabs cleanly into unified Alchemy & Forge!
    const normTab = tab === "taixu_alchemy" ? "alchemy" : tab === "taixu_forge" ? "forge" : tab;
    const activeTab = ["alchemy", "forge", "relic", "gourd", "jade"].includes(normTab) ? normTab : "alchemy";
    game.sanctumLastCraftTab = activeTab;
    v6CurrentWorkbench = { zone: "craft_wing", tab: activeTab };

    if (activeTab === "alchemy") {
      if (!craftMinigame.open || craftMinigame.mode !== "alchemy") {
        const keepRec = craftMinigame.recipeId || "healing";
        resetTaixuCraftState("alchemy");
        craftMinigame.recipeId = keepRec;
      }
    } else if (activeTab === "forge") {
      if (!craftMinigame.open || craftMinigame.mode !== "forge") {
        const keepUid = craftMinigame.forgeTargetUid || (game.equippedGear && game.equippedGear.weapon && game.equippedGear.weapon.uid) || null;
        resetTaixuCraftState("forge");
        craftMinigame.forgeTargetUid = keepUid;
      }
    } else {
      craftMinigame.open = false;
      craftMinigame.thermalRunning = false;
      craftMinigame.heatHeld = false;
    }

    const sb = getSanctumBonuses(game);
    const pc = ensurePrimordialCrafts(game);
    const permCaps = getPermGrowthCaps(game);
    const pg = ensurePermGrowth(game);
    let bodyHtml = "";

    if (activeTab === "alchemy") {
      const cauldronLv = getSanctumLevel(game, "cauldron");
      const allAlchRecipes = [
        RECIPES.healing, RECIPES.spirit, RECIPES.longevity,
        RECIPES.foundation, RECIPES.golden, RECIPES.nascent, RECIPES.spirit_seed, RECIPES.ascension,
        (typeof TAIXU_NINE_TURN_RECIPE !== "undefined" ? TAIXU_NINE_TURN_RECIPE : null)
      ].filter(Boolean);
      const selRec = typeof getUnifiedAlchemyRecipe === "function" ? getUnifiedAlchemyRecipe(craftMinigame.recipeId) : RECIPES.healing;
      craftMinigame.recipeId = selRec.id;
      const outIt = ITEMS[selRec.output] || { name: selRec.name, desc: selRec.desc || "", art: "item_healing_pill" };
      const lockedCaul = selRec.reqCauldronLv && cauldronLv < selRec.reqCauldronLv;
      const lockedRealm = selRec.min && rankOf(game.realm) < rankOf(selRec.min);
      const selLocked = Boolean(lockedCaul || lockedRealm);
      const selBd = selRec.isTaixuSpecial
        ? {
            totalStoneCost: sb.cauldronFreeFee ? 0 : (selRec.baseStoneFee || 20),
            hasMissing: Object.entries(selRec.inputs || {}).some(([mk, req]) => (game.inventory[mk] || 0) < req)
          }
        : computeRecipeCostBreakdown(game, selRec);
      const cat = typeof getSelectedTaixuCatalyst === "function" ? getSelectedTaixuCatalyst() : { id: "lotus_dew", name: "青莲露引", bandBonus: 7 };
      const halfBand = ((cat.bandBonus || 0) + (sb.cauldronBandBonus || 0)) * 0.5;
      const quickDrinkPills = ["healing_pill", "spirit_pill", "longevity_pill", "blood_fury_pill"].filter(id => Math.floor(num(game.inventory[id], 0)) > 0);
      const selMatTags = Object.entries(selRec.inputs || {}).map(([mk, req]) => {
        const own = Math.floor(num(game.inventory[mk], 0));
        const lack = Math.max(0, req - own);
        return `<span class="tag-chip ${lack > 0 ? "" : "done"}">${(ITEMS[mk] && ITEMS[mk].name) || mk} ${own}/${req}</span>${lack > 0 ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="${mk}" data-wb-shortage-qty="${lack}" data-wb-ret-zone="craft_wing" data-wb-ret-tab="alchemy">补购${lack}份</button>` : ""}`;
      }).join(" ");

      bodyHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:10.5px;">
          <span class="tag-chip done">紫微丹鼎 Lv.${cauldronLv}/5${sb.cauldronFreeFee ? " · 灵脉入鼎(免炉火费+温区宽12%)" : ""}</span>
          <span class="tag-chip ${pc.goldenAcolyte ? "mythic" : ""}">${pc.goldenAcolyte ? "★ 已觉醒：金甲丹童护法" : "控温上品解锁：金甲丹童护法"}</span>
          <span class="tag-chip ${pg.alchemyHp >= permCaps.alchemyHp ? "done" : ""}">丹体气血 ${pg.alchemyHp}/${permCaps.alchemyHp}</span>
          <span class="tag-chip">灵石 ${num(game.stones)}</span>
        </div>

        <div class="wb-split" style="grid-template-columns:1.22fr 0.96fr;align-items:start;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="craft-stage-wrap" style="border-radius:10px;overflow:hidden;border:1px solid rgba(216,179,106,0.42);background:#07131a;">
              <canvas id="craft-minigame-canvas" width="600" height="246" style="width:100%;height:auto;display:block;"></canvas>
            </div>
            <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:${craftMinigame.thermalRunning ? "rgba(255,226,138,0.62)" : "rgba(216,179,106,0.28)"};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div style="flex:1;min-width:180px;">
                  <strong id="lbl-craft-progress" style="font-size:12.5px;color:#ffe28a;">${craftMinigame.thermalRunning ? `控火炼制中 · ${escapeHtml(selRec.name)}` : `当前丹方：【${escapeHtml(selRec.name)}】 · 丹引【${escapeHtml(cat.name)}】`}</strong>
                  <div id="lbl-craft-judge" style="font-size:11px;color:#9de8dc;margin-top:2px;">${escapeHtml(craftMinigame.lastJudge)}</div>
                </div>
                ${craftMinigame.thermalRunning ? `
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    <button type="button" id="btn-craft-fire-hold" class="btn-gold" style="padding:6px 12px;font-size:11.5px;" data-action="craft-fire-hold">按住武火 (空格)</button>
                    <button type="button" id="btn-craft-vent" class="btn-jade" style="padding:6px 11px;font-size:11.5px;" data-action="craft-vent-steam">启盖泄压 (Q)</button>
                    <button type="button" id="btn-craft-bellows" class="btn-gold" style="padding:6px 11px;font-size:11.5px;" data-action="craft-fan-bellows">猛扇风箱 (E)</button>
                    <button type="button" id="btn-craft-fire-toggle" class="btn-ghost ${craftMinigame.heatToggle ? "active-pill" : ""}" style="padding:5px 9px;font-size:11px;" data-action="craft-fire-toggle">${craftMinigame.heatToggle ? "武火常开：开" : "文武切换"}</button>
                  </div>
                ` : ""}
              </div>
              <div id="lbl-thermal-numeric" style="font-size:10.5px;color:#c7ded8;display:flex;gap:10px;flex-wrap:wrap;">
                <span>温鼎(${Math.round(32 - halfBand)}–${Math.round(52 + halfBand)}°)：<b>${(craftMinigame.phaseInBand[0] || 0).toFixed(1)}/1.8s</b></span>
                <span>凝液(${Math.round(52 - halfBand)}–${Math.round(72 + halfBand)}°)：<b>${(craftMinigame.phaseInBand[1] || 0).toFixed(1)}/1.8s</b></span>
                <span>收火(${Math.round(36 - halfBand)}–${Math.round(56 + halfBand)}°)：<b>${(craftMinigame.phaseInBand[2] || 0).toFixed(1)}/1.8s</b></span>
              </div>
              ${!craftMinigame.thermalRunning && typeof TAIXU_CATALYSTS !== "undefined" ? `
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:2px;">
                  ${TAIXU_CATALYSTS.map(ct => `
                    <button type="button" class="wb-choice-card ${craftMinigame.catalystId === ct.id ? "active" : ""}" style="padding:6px 8px;" data-craft-catalyst="${ct.id}">
                      <strong style="color:${ct.color};font-size:11px;">${ct.name}</strong>
                      <span style="font-size:9.5px;color:#cde4df;line-height:1.35;">${ct.desc}</span>
                    </button>
                  `).join("")}
                </div>
              ` : ""}
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="jade-card" style="padding:10px 12px;gap:7px;">
              <strong style="font-size:12.5px;color:#ffe89e;">古卷丹方录（择方入鼎）</strong>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:178px;overflow-y:auto;padding-right:2px;">
                ${allAlchRecipes.map(rc => {
                  const it = ITEMS[rc.output] || { name: rc.name, art: "item_healing_pill" };
                  const lk = Boolean((rc.reqCauldronLv && cauldronLv < rc.reqCauldronLv) || (rc.min && rankOf(game.realm) < rankOf(rc.min)));
                  const active = selRec.id === rc.id;
                  const ownCnt = rc.isTaixuSpecial ? (pc.pillBatches || 0) : Math.floor(num(game.inventory[rc.output], 0));
                  return `<button type="button" class="wb-choice-card ${active ? "active" : ""}" style="padding:6px 8px;opacity:${lk ? "0.62" : "1"};" data-wb-select-recipe="${rc.id}">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <img src="${ART[it.art || "item_healing_pill"]}" alt="" style="width:20px;height:20px;object-fit:contain;" />
                      <strong style="font-size:11px;color:${active ? "#70ffe6" : rc.isTaixuSpecial ? "#ffe28a" : "#f6e7c4"};">${escapeHtml(rc.name)}</strong>
                    </div>
                    <span style="font-size:9.5px;color:#9fc4bd;">${lk ? (rc.reqCauldronLv && cauldronLv < rc.reqCauldronLv ? `需丹鼎Lv.${rc.reqCauldronLv}` : `${REALMS[rc.min].name}期启`) : rc.isTaixuSpecial ? `丹体秘方 · 已炼${ownCnt}炉` : `持有 ${ownCnt} · 耗${rc.months || 3}月`}</span>
                  </button>`;
                }).join("")}
              </div>
              <div style="border-top:1px solid rgba(216,179,106,0.22);padding-top:7px;display:flex;flex-direction:column;gap:5px;">
                <div style="font-size:11px;color:#dff3ef;line-height:1.45;">${escapeHtml(selRec.desc || outIt.desc || "")}</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">${selMatTags} <span class="tag-chip">${selBd.totalStoneCost > 0 ? `耗 ${selBd.totalStoneCost} 石` : "灵脉免灵石"}</span></div>
                <div style="font-size:10px;color:#9de8dc;">亲手控温保底零损药材：凡成1×(+8血) · 上品<b>2×双丹</b>(+24血) · 丹雷<b>2×+1丹</b>(+45血)</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
                  <button type="button" class="btn-gold" style="padding:6px 12px;font-size:11.5px;flex:1;" data-action="craft-start-thermal" ${selLocked || craftMinigame.thermalRunning ? "disabled" : ""}>🔥 亲手开炉控温 (冲双丹)</button>
                  ${!selRec.isTaixuSpecial ? `
                    <button type="button" class="btn-jade" style="padding:6px 10px;font-size:11.5px;" data-wb-quick-craft="${selRec.id}" ${selLocked || craftMinigame.thermalRunning ? "disabled" : ""}>丹童稳炼×1</button>
                    <button type="button" class="btn-ghost" style="padding:6px 9px;font-size:11px;" data-open-batch-craft="${selRec.id}" ${selLocked || craftMinigame.thermalRunning ? "disabled" : ""}>批量</button>
                  ` : ""}
                </div>
              </div>
            </div>

            <div class="jade-card" style="padding:8px 11px;gap:5px;">
              <strong style="font-size:11.5px;color:#ffe89e;">随身药匣（一键服丹）</strong>
              ${quickDrinkPills.length > 0 ? `
                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                  ${quickDrinkPills.map(pid => `<button type="button" class="btn-jade" style="padding:4px 9px;font-size:10.5px;" data-wb-consume-pill="${pid}">服【${ITEMS[pid].name}】×${Math.floor(num(game.inventory[pid], 0))}</button>`).join("")}
                </div>
              ` : `<div style="font-size:10.5px;color:#8fb8b1;">药匣暂空，可先开炉炼制回春丹或培元丹。</div>`}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "forge") {
      const forgeLv = getSanctumLevel(game, "sword_forge");
      const showFoundTier = rankOf(game.realm) >= rankOf("foundation");
      const showGoldTier = rankOf(game.realm) >= rankOf("golden");
      const tgt = typeof getUnifiedAnvilTargetItem === "function" ? getUnifiedAnvilTargetItem() : null;
      const tgtItem = tgt && tgt.item;
      const tgtLvl = tgtItem ? Math.max(0, Math.floor(num(tgtItem.lvl, 0))) : 0;
      const tgtRar = tgtItem ? rarityNum(tgtItem.rarity) : 0;
      const tgtCol = (RARITIES[tgtRar] || RARITIES[0]).color;
      const enhCost = tgtItem ? getGearEnhanceCost(game, tgtItem) : 0;
      const fCost = typeof getTiangongForgeCost === "function" ? getTiangongForgeCost(game) : { stones: 45, core: 1 };
      const coreCnt = Math.floor(num(game.inventory.core, 0));
      const maxBlows = typeof getTiangongForgeMaxBlows === "function" ? getTiangongForgeMaxBlows() : 3;
      const billet = craftMinigame.billet || [1, 2, 2];
      const preview = computeForgeBlowPreview(billet, craftMinigame.forgeSelSeg, craftMinigame.forgePower, craftMinigame.forgeSpreadDir);
      const slots = [["weapon", "在身佩剑"], ["armor", "护身法衣"], ["ring", "乾坤灵佩"]];
      const bagWeapons = (game.gearBag || []).filter(it => it && it.slot === "weapon").slice(0, 4);
      const schoolRecAffix = game.school === "sword" ? "sword_echo" : game.school === "talisman" ? "thunder_spirit" : "vampiric_edge";

      bodyHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:10.5px;">
          <span class="tag-chip done">天工剑炉 Lv.${forgeLv}/5（淬炼省 ${Math.round((1 - sb.quenchDiscMult) * 100)}%${sb.forgeExtraBlow ? " · 灵脉入炉+1容错锤" : ""}）</span>
          <span class="tag-chip ${pc.voidSwordRift ? "mythic" : ""}">${pc.voidSwordRift ? "★ 已铭刻：太初裂空剑痕" : "三锤上品解锁：太初裂空剑痕"}</span>
          <span class="tag-chip ${pg.alchemyAtk >= permCaps.alchemyAtk ? "done" : ""}">百炼永久攻 ${pg.alchemyAtk}/${permCaps.alchemyAtk}</span>
          <span class="tag-chip">灵石 ${num(game.stones)} · 妖核 ${coreCnt}</span>
        </div>

        <div class="wb-split" style="grid-template-columns:1.2fr 0.98fr;align-items:start;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="craft-stage-wrap" style="border-radius:10px;overflow:hidden;border:1px solid rgba(216,179,106,0.42);background:#07131a;">
              <canvas id="craft-minigame-canvas" width="600" height="246" style="width:100%;height:auto;display:block;cursor:${craftMinigame.forgeActive && !craftMinigame.forgeDone ? "pointer" : "default"};"></canvas>
            </div>

            ${craftMinigame.forgePhase === "quench" ? `
              <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:rgba(112,255,230,0.62);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div>
                    <strong style="font-size:12.5px;color:#70ffe6;">剑坯定形 [${billet.join(" / ")}] → 寒泉淬水收锋！</strong>
                    <div style="font-size:10.5px;color:#d6eee8;">待青玉游标掠过中央水纹瞬间落剑入池（空格/点击铁砧）！</div>
                  </div>
                  <button type="button" id="btn-craft-strike" class="btn-gold" style="padding:7px 16px;font-size:12.5px;" data-action="craft-quench-blade">入池淬锋 (空格)</button>
                </div>
              </div>
            ` : craftMinigame.forgeActive && !craftMinigame.forgeDone ? `
              <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:rgba(255,226,138,0.58);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <div>
                    <strong id="lbl-craft-progress" style="font-size:12px;color:#ffe28a;">【${escapeHtml(craftMinigame.billetName || "青锋初坯")}】余锤 ${Math.max(0, maxBlows - craftMinigame.strikes)}/${maxBlows} · [${billet.join("/")}] → [${preview.next.join("/")}]${preview.overforged ? " ⚠过锻" : ""}</strong>
                    <div id="lbl-craft-judge" style="font-size:10.5px;color:#9de8dc;">${escapeHtml(craftMinigame.lastJudge)}</div>
                  </div>
                  <button type="button" id="btn-craft-strike" class="btn-gold" style="padding:6px 14px;font-size:12px;" data-action="craft-strike" ${billet[craftMinigame.forgeSelSeg] <= 0 ? "disabled" : ""}>落锤定形 (空格)</button>
                </div>
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                  ${TIANGONG_SEG_NAMES.map((sn, i) => `
                    <button type="button" class="wb-tab-btn ${craftMinigame.forgeSelSeg === i ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-forge-seg="${i}">${sn}(${billet[i]})</button>
                  `).join("")}
                  <button type="button" class="wb-tab-btn ${craftMinigame.forgePower === "light" ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-forge-power="light">轻锤(-1)</button>
                  <button type="button" class="wb-tab-btn ${craftMinigame.forgePower === "heavy" ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-forge-power="heavy">重锤(-2/邻-1)</button>
                  ${craftMinigame.forgePower === "heavy" && craftMinigame.forgeSelSeg === 1 ? `
                    <button type="button" class="wb-tab-btn ${craftMinigame.forgeSpreadDir < 0 ? "active" : ""}" style="padding:4px 8px;font-size:10.5px;" data-forge-dir="-1">←传剑根</button>
                    <button type="button" class="wb-tab-btn ${craftMinigame.forgeSpreadDir > 0 ? "active" : ""}" style="padding:4px 8px;font-size:10.5px;" data-forge-dir="1">传剑尖→</button>
                  ` : ""}
                </div>
              </div>
            ` : `
              <div class="jade-card" style="padding:9px 12px;gap:6px;">
                <div style="font-size:11px;color:#9de8dc;line-height:1.45;">${escapeHtml(craftMinigame.lastJudge)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="btn-gold" style="padding:6px 13px;font-size:11.5px;" data-action="wb-start-tiangong-forge" ${!tgtItem || tgtItem.slot !== "weapon" || coreCnt < fCost.core || (game.stones || 0) < fCost.stones ? "disabled" : ""}>🔨 三锤开锋精锻 (${fCost.stones}石 + 妖核×${fCost.core})</button>
                  ${coreCnt < fCost.core ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="core" data-wb-shortage-qty="1" data-wb-ret-zone="craft_wing" data-wb-ret-tab="forge">补购妖核</button>` : ""}
                  <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;margin-left:auto;" data-action="wb-goto-dojo">赴试剑坪验锋 ▸</button>
                </div>
              </div>
            `}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="jade-card" style="padding:9px 11px;gap:6px;">
              <strong style="font-size:12px;color:#ffe89e;">择器上砧（点击切换铁砧目标）</strong>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;">
                ${slots.map(([sl, lbl]) => {
                  const eq = game.equippedGear && game.equippedGear[sl];
                  const isSel = Boolean(eq && tgtItem && eq.uid === tgtItem.uid);
                  const rCol = eq ? (RARITIES[rarityNum(eq.rarity)] || RARITIES[0]).color : "#8fb8b1";
                  return `<button type="button" class="wb-choice-card ${isSel ? "active" : ""}" style="padding:6px 7px;" data-wb-anvil-uid="${eq ? escapeHtml(eq.uid) : ""}" ${eq ? "" : "disabled"}>
                    <strong style="font-size:10.5px;color:${rCol};">${lbl}</strong>
                    <span style="font-size:9.5px;color:#d6eee8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${eq ? `${escapeHtml(eq.name)}${eq.lvl > 0 ? `+${eq.lvl}` : ""}` : "空槽"}</span>
                  </button>`;
                }).join("")}
              </div>
              ${bagWeapons.length > 0 ? `
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;font-size:10px;color:#9fc4bd;">
                  <span>行囊兵刃：</span>
                  ${bagWeapons.map(bw => `<button type="button" class="wb-tab-btn ${tgtItem && tgtItem.uid === bw.uid ? "active" : ""}" style="padding:2px 7px;font-size:10px;" data-wb-anvil-uid="${escapeHtml(bw.uid)}">${escapeHtml(bw.name)}</button>`).join("")}
                </div>
              ` : ""}
            </div>

            ${tgtItem ? `
              <div class="jade-card" style="padding:10px 12px;gap:6px;border-color:${tgtCol}55;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="font-size:12.5px;color:${tgtCol};">${escapeHtml(tgtItem.name)}${tgtLvl > 0 ? ` +${tgtLvl}` : ""}${tgtItem.taixuForged ? " · ★天工开锋" : ""}</strong>
                  <span class="tag-chip">${tgt && tgt.inBag ? "行囊中" : "在身佩带"}</span>
                </div>
                <div style="font-size:10.5px;color:#9de8dc;">${escapeHtml(formatGearStats(tgtItem))}</div>
                ${getGearAffixDescHtml(tgtItem)}
                ${tgt && !tgt.inBag ? `
                  <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
                    <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-wb-enhance="${tgt.slot}" ${tgtLvl >= 10 || (game.stones || 0) < enhCost ? "disabled" : ""}>${tgtLvl >= 10 ? "已圆满 +10" : `灵石速淬 +${tgtLvl + 1} (${enhCost}石)`}</button>
                    <button type="button" class="btn-jade" style="padding:5px 9px;font-size:11px;" data-open-batch-enhance="${tgt.slot}" ${tgtLvl >= 10 ? "disabled" : ""}>多阶淬炼</button>
                    ${showGoldTier ? (tgtRar >= 5 ? `<span class="tag-chip mythic">★紫气鸿蒙</span>` : `<button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;border-color:#ff9eff;color:#ffd6ff;" data-awaken-primordial="${tgt.slot}">紫气突破 (120石)</button>`) : ""}
                  </div>
                  ${showFoundTier ? `
                    <div style="border-top:1px solid rgba(216,179,106,0.2);padding-top:6px;margin-top:2px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                        <span style="font-size:11px;color:#ffe89e;font-weight:700;">圣品古篆铭刻（35灵石）</span>
                        <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-reforge-slot="${tgt.slot}">开启定向铭刻 ▸</button>
                      </div>
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                        ${SACRED_AFFIXES.map(af => {
                          const isRec = af.id === schoolRecAffix;
                          const isCur = tgtItem.affix === af.id;
                          return `<div style="padding:4px 6px;border-radius:5px;background:rgba(6,16,24,0.72);border:1px solid ${isCur ? "#70ffe6" : isRec ? "rgba(255,226,138,0.55)" : "rgba(216,179,106,0.18)"};font-size:9.5px;color:#cbe2dc;">
                            <b style="color:${isCur ? "#70ffe6" : isRec ? "#ffe28a" : "#e6d8bc"};">${af.name}${isCur ? " ✓" : isRec ? " ★契合" : ""}</b>
                            <div style="opacity:0.86;">${af.desc}</div>
                          </div>`;
                        }).join("")}
                      </div>
                    </div>
                  ` : `<div style="font-size:10px;color:#8fb8b1;">筑基期解锁圣品古篆词条铭刻 · 金丹期解锁紫气鸿蒙突破。</div>`}
                ` : `<div style="font-size:10.5px;color:#ffe89e;">该兵刃位于行囊，可直接进行【三锤开锋精锻】，或于行囊穿戴后灵石速淬。</div>`}
              </div>
            ` : ""}
          </div>
        </div>
      `;
    } else if (activeTab === "relic") {
      // Dedicated Pentagram 5-Star Relic Astrolabe Workspace
      const coreCnt = Math.floor(num(game.inventory.core, 0));
      const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
      const relicList = Object.values(RELICS);
      if (!hasOwn(RELICS, v6ActiveRelicId)) v6ActiveRelicId = (game.loadout && game.loadout.relic) || relicList[0].id;
      const selRel = RELICS[v6ActiveRelicId];
      const owned = (game.ownedRelics || []).includes(selRel.id);
      const eq = game.loadout && game.loadout.relic === selRel.id;
      const stars = owned ? Math.max(1, Math.floor(num(game.relicStars && game.relicStars[selRel.id], 1))) : 0;
      const craftCost = Math.round(selRel.stones * fairDisc);
      const temper = typeof getRelicTemperCost === "function" ? getRelicTemperCost(game, Math.max(1, stars), v6RelicUseCoreToggle) : { finalStones: 85 + stars * 45, applyCore: false };
      const starTiers = [
        { lv: 1, title: "★1 初铸器灵", eff: `解锁被动与 E 键太虚剑域【${selRel.activeName}】` },
        { lv: 2, title: "★2 灵纹初醒", eff: "法宝剑域伤害 +20% · 触发范围与灵威提升" },
        { lv: 3, title: "★3 剑域共振", eff: "被动数值强化 +35% · 剑域附带高额削韧破势" },
        { lv: 4, title: "★4 器灵化神", eff: "法宝冷却缩减 -15% · 剑域命中返还剑元" },
        { lv: 5, title: "★5 鸿蒙至宝", eff: "全效臻极：剑域伤害 +65% · 激活满星天威光环" }
      ];

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${relicList.map(rel => {
              const rOwn = (game.ownedRelics || []).includes(rel.id);
              const rSt = rOwn ? Math.max(1, Math.floor(num(game.relicStars && game.relicStars[rel.id], 1))) : 0;
              const isSel = rel.id === selRel.id;
              return `<button type="button" class="wb-tab-btn ${isSel ? "active" : ""}" data-wb-relic-inspect="${rel.id}">${escapeHtml(rel.name)}${rOwn ? ` ★${rSt}` : " (未铸)"}</button>`;
            }).join("")}
          </div>
          <label style="display:flex;align-items:center;gap:5px;font-size:11px;color:#9de8dc;cursor:pointer;">
            <input type="checkbox" data-wb-relic-core-toggle="1" ${v6RelicUseCoreToggle ? "checked" : ""} />
            <span>升星以妖核抵扣 30 石 (持 ${coreCnt} 核 · 灵石 ${num(game.stones)})</span>
          </label>
        </div>

        <div class="wb-split" style="grid-template-columns:0.95fr 1.15fr;align-items:stretch;">
          <div class="jade-card" style="padding:14px;gap:10px;align-items:center;text-align:center;justify-content:center;background:radial-gradient(circle at 50% 42%, rgba(36,96,104,0.34), rgba(6,15,22,0.92));border-color:${eq ? "rgba(112,255,230,0.62)" : "rgba(216,179,106,0.32)"};">
            <div style="position:relative;width:132px;height:132px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:1.5px dashed rgba(226,195,147,0.48);box-shadow:0 0 32px rgba(112,255,230,0.22);">
              <img src="${ART[selRel.art]}" alt="${escapeHtml(selRel.name)}" style="width:86px;height:86px;object-fit:contain;filter:drop-shadow(0 0 12px rgba(112,255,230,0.5));" />
            </div>
            <div>
              <strong style="font-family:var(--font-serif);font-size:18px;color:#ffe89e;">${escapeHtml(selRel.name)} ${owned ? `★${stars}/5` : "· 待铸"}</strong>
              <div style="font-size:11.5px;color:#70ffe6;margin-top:3px;">太虚剑域【${escapeHtml(selRel.activeName)}】· 耗 ${selRel.mp} 剑元</div>
            </div>
            <div style="font-size:11px;color:#d6eee8;line-height:1.5;"><b>器灵被动：</b>${escapeHtml(selRel.passive)}</div>
            <div style="font-size:11px;color:#9fc4bd;line-height:1.5;">${escapeHtml(selRel.activeDesc)}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
              <button type="button" class="${eq ? "btn-ghost" : "btn-jade"}" style="padding:7px 14px;font-size:12px;" data-wb-relic="${selRel.id}">${eq ? "✓ 当前佩带中" : owned ? "佩挂为主战法宝" : `铸造法宝 (${craftCost}石)`}</button>
              ${owned && stars < 5 ? `<button type="button" class="btn-gold" style="padding:7px 14px;font-size:12px;" data-wb-relic-star="${selRel.id}" ${(game.stones || 0) < temper.finalStones ? "disabled" : ""}>晋升 ★${stars + 1} (${temper.finalStones}石${temper.applyCore ? "+1核" : ""})</button>` : ""}
            </div>
          </div>

          <div class="jade-card" style="padding:12px 14px;gap:7px;">
            <strong style="font-size:13px;color:#ffe89e;">五芒星轨升阶谱（★1 → ★5 全程透明质变）</strong>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${starTiers.map(st => {
                const lit = stars >= st.lv;
                const isNext = owned && stars + 1 === st.lv;
                return `<div style="padding:7px 10px;border-radius:7px;background:${lit ? "rgba(20,58,64,0.72)" : isNext ? "rgba(44,36,20,0.65)" : "rgba(6,15,22,0.58)"};border:1px solid ${lit ? "rgba(112,255,230,0.55)" : isNext ? "rgba(255,226,138,0.62)" : "rgba(216,179,106,0.18)"};display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div>
                    <strong style="font-size:11.5px;color:${lit ? "#70ffe6" : isNext ? "#ffe28a" : "#9dbab4"};">${st.title}</strong>
                    <div style="font-size:10.5px;color:#d6eee8;">${st.eff}</div>
                  </div>
                  <span class="tag-chip ${lit ? "done" : isNext ? "mythic" : ""}" style="font-size:9.5px;">${lit ? "已点亮" : isNext ? "下一星" : "待升阶"}</span>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "gourd") {
      if (!game.gourd) refillImmortalGourd();
      const maxSoaks = getMaxGourdSoaks(game);
      const curSoaks = game.gourd.soaks || [];
      const activeSyns = typeof getActiveGourdSynergies === "function" ? getActiveGourdSynergies(curSoaks) : [];
      const focusSoak = GOURD_SOAKS[v6GourdHoverSoakId] || GOURD_SOAKS[curSoaks[0]] || GOURD_SOAKS.iron_lotus;
      const willDrop = !curSoaks.includes(focusSoak.id) && curSoaks.length >= maxSoaks ? GOURD_SOAKS[curSoaks[0]] : null;
      const sipSummaryParts = [
        "瞬回 34% 气血",
        ...curSoaks.map(sid => GOURD_SOAKS[sid] ? GOURD_SOAKS[sid].badge : null).filter(Boolean),
        ...activeSyns.map(s => `★${s.badge}`)
      ];

      bodyHtml = `
        <div class="jade-card" style="padding:8px 12px;gap:3px;border-color:rgba(112,255,230,0.48);background:rgba(12,38,44,0.82);">
          <div style="font-size:11px;color:#ffe89e;font-weight:700;">当前一口仙酿实战总效（H 键饮用 · 直接点击下方药案 6 只木碗投材入葫）：</div>
          <div style="font-size:12px;color:#70ffe6;font-weight:600;">${escapeHtml(sipSummaryParts.join("  +  "))}</div>
        </div>

        <div class="wb-split">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="wb-canvas-card">
              <canvas id="wb-gourd-canvas" width="480" height="276" style="width:100%;height:auto;display:block;cursor:pointer;"></canvas>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${(typeof GOURD_PRESETS !== "undefined" ? GOURD_PRESETS : []).map(pr => `
                  <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" data-wb-gourd-preset="${pr.id}" title="${escapeHtml(pr.note)}">${pr.name}</button>
                `).join("")}
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" data-action="wb-gourd-clear">清槽</button>
                <button type="button" class="btn-jade" style="padding:5px 9px;font-size:11px;" data-action="wb-gourd-refill">满酿</button>
                <button type="button" class="btn-gold" style="padding:5px 9px;font-size:11px;" data-action="wb-gourd-trial">试剑坪试饮</button>
              </div>
            </div>
          </div>

          <div class="wb-step-pane">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;color:#ffe89e;">六味泡材（已浸 ${curSoaks.length}/${maxSoaks} 槽）</strong>
              <span style="font-size:10.5px;color:#9de8dc;">丹鼎 Lv.3/5 可扩至 4/5 槽</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${Object.values(GOURD_SOAKS).map(sk => {
                const active = curSoaks.includes(sk.id);
                return `<button type="button" class="gourd-soak-pill wb-choice-card ${active ? "active" : ""}" data-wb-toggle-soak="${sk.id}">
                  <div style="font-size:11.5px;font-weight:700;color:${active ? "#70ffe6" : "#ffe89e"};">${sk.name} ${active ? "✓" : ""}</div>
                  <div style="font-size:10px;color:#b8d7d0;">${sk.badge}</div>
                </button>`;
              }).join("")}
            </div>
            <div class="jade-card" style="padding:8px 10px;gap:4px;font-size:11px;">
              <strong style="color:#ffe28a;">泡材细解：${escapeHtml(focusSoak.name)}</strong>
              <div style="color:#d6eee8;">${escapeHtml(focusSoak.desc)}</div>
              ${willDrop ? `<div style="color:#ffb4ae;">槽满提示：装入此味将顶替最早槽位【${escapeHtml(willDrop.name)}】。</div>` : ""}
            </div>
          </div>
        </div>

        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:#ffe89e;">六大仙酿共鸣秘方（浸入成对泡材即在实战饮葫触发！）</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:7px;">
            ${(typeof GOURD_SYNERGIES !== "undefined" ? GOURD_SYNERGIES : []).map(syn => {
              const lit = activeSyns.some(x => x.id === syn.id);
              const pairTxt = syn.needs.map(id => GOURD_SOAKS[id] ? GOURD_SOAKS[id].name : id).join(" + ");
              return `<div class="jade-card" style="padding:7px 10px;gap:3px;border-color:${lit ? syn.color : "rgba(216,179,106,0.18)"};background:${lit ? "rgba(18,46,54,0.82)" : "rgba(7,16,24,0.62)"};">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <strong style="font-size:11.5px;color:${lit ? syn.color : "#b8d4ce"};">${lit ? "★ " : ""}${syn.name}</strong>
                  <span class="tag-chip ${lit ? "done" : ""}" style="font-size:9.5px;">${lit ? "已激活" : pairTxt}</span>
                </div>
                <div style="font-size:10px;color:#c7ded8;line-height:1.4;">${escapeHtml(syn.desc)}</div>
              </div>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "jade") {
      const allCollected = isAllDaoLawsCollected(game);
      const prices = typeof SanctumStage !== "undefined" ? SanctumStage.getJadePrices(game) : { windowCost: 20, remainCost: 40, fullCost: 60, fair: false };
      const ws = game.jadeDeskWindowState || null;
      const selIdx = ws ? ws.stoneIdx : ((typeof SanctumStage !== "undefined" ? SanctumStage.state.jade.selectedIdx : 0) || 0);
      const selBoulder = (typeof JADE_BOULDER_TYPES !== "undefined" && JADE_BOULDER_TYPES[selIdx]) || { name: "青霄剑纹石", origin: "青云剑崖", veinDesc: "", tendency: "", veinCol: "#70ffe6" };
      const gradeBadge = ws
        ? (ws.grade === "imperial_violet" ? "★ 帝王紫髓（补款悟法则额外赠 +1 免费换韵！）"
          : ws.grade === "ice_emerald" ? "✦ 冰种灵翠（玉髓澄澈，适宜补款解髓悟法则）"
          : "◇ 裂纹伴生矿（推荐免费雕琢收材：妖核×1 + 凝气草×2 + 灵露×1）")
        : "";

      bodyHtml = `
        <div class="wb-canvas-card">
          <canvas id="wb-jade-canvas" width="580" height="256" style="width:100%;height:auto;display:block;cursor:crosshair;"></canvas>
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:10px 12px;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="tag-chip ${allCollected ? "mythic" : "done"}">大道法则：${(game.laws || []).length} / ${Object.keys(DAO_LAWS).length}</span>
              <span class="tag-chip">持有灵石 ${num(game.stones)} · 已剖玉 ${num(game.jadeCuts)} 次</span>
            </div>
            <div id="wb-jade-selected-info">
              <strong style="color:${selBoulder.veinCol};font-size:13.5px;">${ws ? `已开天窗：${selBoulder.name}` : `当前选中：${selBoulder.name}（${selBoulder.origin}）`}</strong>
              <div style="font-size:11px;color:#d6eee8;margin-top:2px;">${ws ? gradeBadge : `${selBoulder.veinDesc} · ${selBoulder.tendency}`}</div>
            </div>
            ${!ws ? `
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
                ${(typeof JADE_BOULDER_TYPES !== "undefined" ? JADE_BOULDER_TYPES : []).map((jb, i) => `
                  <button type="button" class="wb-tab-btn ${selIdx === i ? "active" : ""}" style="padding:4px 10px;font-size:11px;" data-wb-pick-jade="${i}">${jb.name}</button>
                `).join("")}
              </div>
            ` : ""}
          </div>

          <div class="jade-card" style="padding:10px 12px;gap:7px;justify-content:space-between;">
            ${ws ? `
              <div style="font-size:11px;color:#ffe89e;line-height:1.55;">
                <b>天窗已开（已付 ${ws.paidWindow} 石并存档）：</b><br/>
                • 若看好内蕴紫髓/冰翠，可补尾款 <b>${ws.remainCut} 灵石</b> 一剑解髓参悟三选一法则；<br/>
                • 若见裂纹伴生矿，可直接<b>免费雕琢成材</b>止损收料！
              </div>
              <div style="display:flex;gap:7px;flex-wrap:wrap;">
                <button type="button" class="btn-gold" style="padding:8px 14px;font-size:12px;flex:1;" data-action="wb-jade-finish-window" ${(game.stones || 0) < ws.remainCut ? "disabled" : ""}>补尾款 (${ws.remainCut}石) 断玉悟法则</button>
                <button type="button" class="btn-jade" style="padding:8px 13px;font-size:12px;" data-action="wb-jade-salvage">见好就收 · 免费雕琢成材</button>
              </div>
            ` : `
              <div style="font-size:11px;color:#cbe2dc;line-height:1.55;">
                <b>两步相玉法${prices.fair ? "（万宝吉日八折）" : ""}：</b><br/>
                ① <b>${prices.windowCost} 灵石擦石开窗</b>（立即存档验明紫髓/冰翠/伴生矿，再决定补 ${prices.remainCost} 石切法则或免费雕琢保底材料）；<br/>
                ② 或直接 <b>${prices.fullCost} 灵石</b> 一剑断玉（亦可在石面划剑直切）。
              </div>
              <div style="display:flex;gap:7px;flex-wrap:wrap;">
                <button type="button" class="btn-jade" style="padding:8px 13px;font-size:12px;flex:1;" data-action="wb-jade-window" ${allCollected || (game.stones || 0) < prices.windowCost ? "disabled" : ""}>擦石开窗验髓 (${prices.windowCost}石)</button>
                <button type="button" class="btn-gold" style="padding:8px 13px;font-size:12px;flex:1;" data-action="wb-cut-jade" ${allCollected || (game.stones || 0) < prices.fullCost ? "disabled" : ""}>全额一剑断玉 (${prices.fullCost}石)</button>
              </div>
            `}
          </div>
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("craft_wing")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">左廊 · 百工院</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">紫微丹房 · 天工剑炉 · 本命法宝 · 九转仙葫 · 相玉赌石</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "alchemy" ? "active" : ""}" data-craft-wing-tab="alchemy">紫微丹房</button>
          <button type="button" class="wb-tab-btn ${activeTab === "forge" ? "active" : ""}" data-craft-wing-tab="forge">天工剑炉</button>
          <button type="button" class="wb-tab-btn ${activeTab === "relic" ? "active" : ""}" data-craft-wing-tab="relic">本命法宝</button>
          <button type="button" class="wb-tab-btn ${activeTab === "gourd" ? "active" : ""}" data-craft-wing-tab="gourd">九转仙葫</button>
          <button type="button" class="wb-tab-btn ${activeTab === "jade" ? "active" : ""}" data-craft-wing-tab="jade">相玉赌石</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: activeTab === "alchemy" || activeTab === "forge" ? "taixu_craft" : "sanctum_workbench" });

    if (activeTab === "alchemy" || activeTab === "forge") {
      renderCraftMinigameCanvas(0.016);
    }
  }

  // ==================== 3C. COUNCIL HALL: SCRIPTURE FORGE / BOUNTIES / MARKET+KARMA / INTERACTIVE MAP EXPEDITION / DEFENSE SANDTABLE ====================
  function renderCouncilHallWorkbench(tab = "scripture") {
    const activeTab = ["scripture", "bounty", "market", "expedition", "defense"].includes(tab) ? tab : "scripture";
    game.sanctumLastCouncilTab = activeTab;
    v6CurrentWorkbench = { zone: "council_hall", tab: activeTab };
    craftMinigame.open = false;

    let bodyHtml = "";
    if (activeTab === "scripture") {
      const drafts = game.savedBuildDrafts || { A: null, B: null };
      const curSt = getCombatStats(game);
      const curSeq = ensureCustomComboSeq(game);
      const schoolSkills = Object.values(SKILLS).filter(s => s.school === game.school);
      const showQi = rankOf(game.realm) >= rankOf("qi");
      const showFound = rankOf(game.realm) >= rankOf("foundation");
      const showGold = rankOf(game.realm) >= rankOf("golden");
      const activeLaws = (game.laws || []).map(id => DAO_LAWS[id]).filter(Boolean);
      const activeSyns = typeof SYNERGIES !== "undefined" ? SYNERGIES.filter(syn => syn.active(game)) : [];

      const computeBuildAxes = (cfg) => {
        const sch = (cfg && cfg.school) || game.school;
        const wf = (cfg && cfg.weaponForm) || game.weaponForm || "sword";
        const stId = (cfg && cfg.stance) || ((SWORD_STANCES[arena.stanceIdx] && SWORD_STANCES[arena.stanceIdx].id) || "orbit");
        const atk = Math.min(100, 56 + (sch === "sword" ? 20 : sch === "talisman" ? 14 : 10) + (wf === "spear" ? 12 : 6) + (stId === "summit" ? 10 : 0));
        const surv = Math.min(100, 52 + (sch === "alchemy" ? 24 : 10) + (stId === "orbit" ? 16 : 6) + (cfg && cfg.relic === "jade_seal" ? 10 : 0));
        const brk = Math.min(100, 50 + (wf === "spear" ? 24 : wf === "sword" ? 14 : 10) + (cfg && cfg.seqEnabled ? 14 : 0));
        const mob = Math.min(100, 54 + (wf === "chakram" ? 24 : wf === "sword" ? 14 : 8) + (stId === "dragons" ? 12 : 0));
        const sust = Math.min(100, 50 + (sch === "alchemy" ? 24 : sch === "talisman" ? 14 : 8) + (cfg && cfg.relic === "soul_lamp" ? 12 : 0));
        return [
          { lbl: "攻击", v: atk, col: "#ff9e78" },
          { lbl: "生存", v: surv, col: "#70ffe6" },
          { lbl: "破势", v: brk, col: "#ffe28a" },
          { lbl: "机动", v: mob, col: "#80ecff" },
          { lbl: "续航", v: sust, col: "#c7a6ff" }
        ];
      };
      const renderDraftCard = (slotKey, title) => {
        const d = drafts[slotKey];
        const stName = d && SWORD_STANCES.find(x => x.id === d.stance)?.name;
        const axes = d ? computeBuildAxes(d) : null;
        return `<div class="jade-card" style="padding:10px 12px;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#ffe89e;">${title}</strong>
            <span class="tag-chip ${d ? "done" : ""}">${d ? (SCHOOLS[d.school] ? SCHOOLS[d.school].name : d.school) : "未录方案"}</span>
          </div>
          ${d ? `
            <div style="font-size:10.5px;color:#cfe6e0;line-height:1.45;">
              宗派：${escapeHtml((SCHOOLS[d.school] && SCHOOLS[d.school].name) || d.school)} · 剑阵：${escapeHtml(stName || d.stance)} · 器型：${escapeHtml((WEAPON_ARSENAL_SPECS[d.weaponForm || "sword"]?.short) || "剑")} · 法宝：${escapeHtml(d.relic && RELICS[d.relic] ? RELICS[d.relic].name : "无")}
            </div>
            <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:2px;">
              ${axes.map(ax => `<div style="font-size:9.5px;color:#b8d7d0;text-align:center;">
                <div>${ax.lbl} <b style="color:${ax.col};">${ax.v}</b></div>
                <div style="height:4px;border-radius:2px;background:rgba(255,255,255,0.1);overflow:hidden;margin-top:2px;"><div style="width:${ax.v}%;height:100%;background:${ax.col};"></div></div>
              </div>`).join("")}
            </div>
          ` : `<div style="font-size:11px;color:#8fb8b1;">可将当前宗派、功法槽、剑阵姿态、器型与法宝录入此册，直观对照五维战力并秒切。</div>`}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
            <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-build-save="${slotKey}">录入当前构筑</button>
            ${d ? `<button type="button" class="btn-jade" style="padding:4px 9px;font-size:11px;" data-build-apply="${slotKey}">切换此方案</button>` : ""}
          </div>
        </div>`;
      };

      bodyHtml = `
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>主修宗派与剑阵</span><strong>${escapeHtml((SCHOOLS[game.school] && SCHOOLS[game.school].name) || game.school)} · ${escapeHtml((SWORD_STANCES[arena.stanceIdx] && SWORD_STANCES[arena.stanceIdx].name) || "游龙护身")}</strong></div>
          <div class="wb-ledger-cell"><span>实时战力基线</span><strong>攻 ${curSt.atk} · 血 ${curSt.maxHp} · 减 ${curSt.dr} · 暴 ${Math.round((curSt.crit || 0) * 100)}%</strong></div>
          <div class="wb-ledger-cell"><span>飞剑 / 法则 / 星宿</span><strong>${getSwordCount(game)} 柄 · ${activeLaws.length} 法则 · ${(game.litStars || []).length}/28 星</strong></div>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${Object.values(SCHOOLS).map(sc => `<button type="button" class="wb-tab-btn ${game.school === sc.id ? "active" : ""}" data-wb-school="${sc.id}">${sc.name}</button>`).join("")}
            ${showQi ? SWORD_STANCES.map((stItem, idx) => `<button type="button" class="wb-tab-btn ${arena.stanceIdx === idx ? "active" : ""}" style="padding:5px 10px;font-size:11.5px;" data-wb-stance="${idx}">${stItem.name}</button>`).join("") : ""}
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${showGold ? `<button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="open-sequencer">四段创招谱 (${curSeq.enabled ? "已启" : "未启"})</button>` : ""}
            ${showGold ? `<button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="open-star-chart">周天星图</button>` : ""}
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-action="wb-goto-dojo">赴试剑坪实测</button>
          </div>
        </div>

        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:#ffe89e;">心法 · 起势 · 收势功法研习（持有灵石 ${num(game.stones)}）</strong>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;">
            ${schoolSkills.map(s => {
              const eq = game.loadout && game.loadout[s.slot] === s.id;
              const owned = (game.learned || []).includes(s.id);
              const realmOk = rankOf(game.realm) >= rankOf(s.min);
              const slotTag = s.slot === "mind" ? "心法" : s.slot === "builder" ? "起势" : "收势";
              const btnLbl = eq ? "已佩带" : owned ? "换佩" : !realmOk ? `${REALMS[s.min].name}期悟` : `研习 (${s.price}石)`;
              return `<button type="button" class="wb-choice-card ${eq ? "active" : ""}" data-wb-skill="${s.id}" ${!owned && !realmOk ? "disabled" : ""}>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <strong style="font-size:12px;color:${eq ? "#70ffe6" : "#ffe89e"};">${escapeHtml(s.name)}</strong>
                  <span class="tag-chip ${eq ? "done" : ""}" style="font-size:9.5px;">${slotTag} · ${btnLbl}</span>
                </div>
                <span style="font-size:10px;color:#c7ded8;line-height:1.38;">${escapeHtml(s.desc)}</span>
              </button>`;
            }).join("")}
          </div>
        </div>

        ${showFound ? `
          <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:11.5px;color:#ffe89e;font-weight:700;">太虚剑匣三器：</span>
            ${Object.values(WEAPON_ARSENAL_SPECS).map(wf => `
              <button type="button" class="wb-tab-btn ${(game.weaponForm || "sword") === wf.id ? "active" : ""}" style="padding:5px 11px;font-size:11.5px;" data-wb-weapon-form="${wf.id}">${wf.name} · ${wf.badge}</button>
            `).join("")}
          </div>
        ` : ""}

        ${showGold ? `
          <div class="jade-card" style="padding:9px 12px;gap:7px;border-color:rgba(255,226,138,0.42);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:12px;color:#ffe89e;">太初四段连招阁内快编（点击任意段位直接轮换剑/枪/轮招式）</strong>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="${curSeq.enabled ? "btn-gold" : "btn-ghost"}" style="padding:3px 9px;font-size:10.5px;" data-action="wb-seq-toggle">${curSeq.enabled ? "✓ 创招谱生效中" : "启用自创四段谱"}</button>
                ${(typeof COMBO_SEQ_PRESETS !== "undefined" ? COMBO_SEQ_PRESETS : []).map(pr => `<button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10px;" data-wb-seq-preset="${pr.id}">${pr.name.replace(/^[^\s]+\s*/, "")}</button>`).join("")}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
              ${(curSeq.slots || []).map((modId, idx) => {
                const mod = (typeof COMBO_SEQ_MODULES !== "undefined" && COMBO_SEQ_MODULES[modId]) || { short: modId, color: "#ffe89e", desc: "" };
                return `<button type="button" class="wb-choice-card ${curSeq.enabled ? "active" : ""}" style="padding:6px 8px;" data-wb-seq-step="${idx}">
                  <strong style="font-size:11px;color:${mod.color};">第${idx + 1}段 · ${escapeHtml(mod.short)}</strong>
                  <span style="font-size:9.5px;color:#c7ded8;line-height:1.35;">${escapeHtml(mod.desc)}</span>
                </button>`;
              }).join("")}
            </div>
          </div>
        ` : ""}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
          ${renderDraftCard("A", "方案甲 · 构筑手札")}
          ${renderDraftCard("B", "方案乙 · 构筑手札")}
        </div>

        ${activeLaws.length > 0 ? `
          <div class="jade-card" style="padding:9px 12px;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <strong style="font-size:12px;color:#c7a6ff;">已悟大道法则（${activeLaws.length}/${Object.keys(DAO_LAWS).length}）${activeSyns.length ? ` · 激活羁绊：${activeSyns.map(x => x.name).join(" / ")}` : ""}</strong>
              <button type="button" class="btn-ghost" style="padding:3px 9px;font-size:10.5px;" data-craft-wing-tab="jade">赴百工院切玉悟道 ▸</button>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${activeLaws.map(l => `<span class="tag-chip done" title="${escapeHtml(l.desc)}">${escapeHtml(l.name)} · ${escapeHtml(l.cat)}</span>`).join("")}
            </div>
          </div>
        ` : ""}
      `;
    } else if (activeTab === "bounty") {
      const sb = getSanctumBonuses(game);
      const mats = ["herb", "dew", "core", "jade", "lotus", "soul", "dao"];
      bodyHtml = `
        <div class="jade-card" style="padding:9px 12px;font-size:11.5px;color:#cde4df;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <span>藏经阁 Lv.${getSanctumLevel(game, "scripture_hall")} 悬赏增幅：<b style="color:#ffe28a;">×${sb.sourceMult.toFixed(2)}</b>（已实时折算于下方赏格${getSanctumLevel(game, "scripture_hall") >= 5 ? " · 满阶奇数重另赠妖核×1" : ""}）</span>
          <span class="tag-chip done">当前天象：${escapeHtml(currentOmen(game).name)}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:9px;">
          ${SECT_BOUNTY_CHAINS.map(ch => {
            const b = getBountySpec(game, ch);
            const pct = Math.min(100, Math.round((b.cur / Math.max(1, b.need)) * 100));
            return `<div class="jade-card" style="padding:11px 12px;gap:7px;border-color:${b.ready ? "rgba(112,255,230,0.65)" : "rgba(216,179,106,0.24)"};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:13px;color:var(--gold-bright);">${escapeHtml(b.title)}</strong>
                <span class="tag-chip ${b.ready ? "mythic" : ""}">${b.cur} / ${b.need}</span>
              </div>
              <div class="wb-prosperity-track"><div class="wb-prosperity-fill" style="width:${pct}%;"></div></div>
              <div style="font-size:11px;color:#cbe2dc;">${escapeHtml(b.desc)}</div>
              <div style="font-size:11px;color:#ffe28a;">赏格：灵石 +${b.stones} · 修为 +${b.xp} · 妖核 ×${1 + (b.bonusCore || 0)}</div>
              <button type="button" class="${b.ready ? "btn-gold" : "btn-ghost"}" style="padding:6px 10px;font-size:11.5px;margin-top:auto;" data-wb-claim-bounty="${b.slot}" ${b.ready ? "" : "disabled"}>${b.ready ? "盖印交割领赏" : "历练推进中"}</button>
            </div>`;
          }).join("")}
        </div>
        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:#ffe89e;">七类灵材产地总录（点击标记追踪，山门出征自动指引）</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${mats.map(mk => {
              const pinned = game.pinnedMaterialId === mk;
              return `<button type="button" class="wb-tab-btn ${pinned ? "active" : ""}" data-pin-mat="${mk}">${(ITEMS[mk] && ITEMS[mk].name) || mk} (持${Math.floor(num(game.inventory[mk], 0))})${pinned ? " · 追踪中" : ""}</button>`;
            }).join("")}
          </div>
          ${game.pinnedMaterialId && MATERIAL_SOURCE_CATALOG[game.pinnedMaterialId] ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:6px;background:rgba(6,16,24,0.72);font-size:11.5px;color:#9de8dc;">
              <span>【${escapeHtml(ITEMS[game.pinnedMaterialId].name)}】主要产出：${escapeHtml((MATERIAL_SOURCE_CATALOG[game.pinnedMaterialId].sources || []).join(" / "))}</span>
              <button type="button" class="btn-jade" style="padding:4px 10px;font-size:11px;" data-sanctum-zone="mountain_gate">赴山门出征采集 ▸</button>
            </div>
          ` : ""}
        </div>
      `;
    } else if (activeTab === "market") {
      if (!Array.isArray(game.marketStock) || game.marketStock.length === 0) {
        if (typeof refreshMarketStock === "function") refreshMarketStock(true);
      }
      const ks = getKarmaState(game);
      const fairDisc = (currentOmen(game).id === "fair" ? 0.8 : 1.0) * (ks.mode === "righteous" ? 0.9 : 1.0);
      const karmaSpecials = typeof getKarmaMarketSpecials === "function" ? getKarmaMarketSpecials(game) : [];
      const matsBuyable = ["herb", "dew", "core", "jade", "lotus"];
      const retCtxMat = v6ShortageReturnCtx && ITEMS[v6ShortageReturnCtx.matId];
      const retQty = Math.max(1, Math.floor(num(v6ShortageReturnCtx && v6ShortageReturnCtx.qty, 1)));
      const retUnitP = retCtxMat ? Math.max(4, Math.round((retCtxMat.buy || 12) * fairDisc)) : 12;
      const retTotalP = retUnitP * retQty;
      const karmaPct = Math.max(0, Math.min(100, Math.round(((num(game.karmaScore, 0) + 100) / 200) * 100)));
      const retBanner = v6ShortageReturnCtx ? `
        <div class="jade-card" style="padding:8px 12px;flex-direction:row;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-color:rgba(112,255,230,0.62);">
          <span style="font-size:11.5px;color:#80ffea;">缺料快捷补齐：缺【${escapeHtml((retCtxMat && retCtxMat.name) || v6ShortageReturnCtx.matId)}】×${retQty}（总计 ${retTotalP} 灵石）</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-gold" style="padding:4px 11px;font-size:11px;" data-action="wb-autofill-shortage" ${(game.stones || 0) < retTotalP ? "disabled" : ""}>一键精确买齐 ${retQty} 份并返回 (${retTotalP}石)</button>
            <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-action="wb-return-from-shortage">直接返回原工坊</button>
          </div>
        </div>
      ` : "";

      bodyHtml = `
        ${retBanner}

        <!-- Karma Alignment Gauge (-100 .. +100) & Exclusive Pavilion / Black Market -->
        <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:${ks.mode === "demonic" ? "rgba(255,96,104,0.55)" : ks.mode === "righteous" ? "rgba(112,255,230,0.52)" : "rgba(216,179,106,0.34)"};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13px;color:${ks.color};">${ks.mode === "righteous" ? "太清仙珍阁 · 清虚正道特供（全场九折）" : ks.mode === "demonic" ? "赤渊魔道黑市 · 血煞禁货特供" : "云岚因果秘阁（正魔道心 ±25 解封专属奇珍）"}</strong>
            <span class="tag-chip ${ks.mode === "demonic" ? "mythic" : "done"}">因果 ${Math.round(num(game.karmaScore, 0))} · ${ks.label} · 灵石 ${num(game.stones)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:10px;color:#9fc4bd;">
            <span style="color:#ff8b8b;">-100 魔道(≤-25开黑市)</span>
            <div style="position:relative;flex:1;height:8px;border-radius:4px;background:linear-gradient(90deg,#8f242c 0%,#2d3c44 50%,#2d8c7c 100%);">
              <span style="position:absolute;left:37.5%;top:-2px;bottom:-2px;width:1px;background:rgba(255,150,150,0.65);"></span>
              <span style="position:absolute;left:62.5%;top:-2px;bottom:-2px;width:1px;background:rgba(112,255,230,0.65);"></span>
              <span style="position:absolute;left:${karmaPct}%;top:-3px;width:10px;height:14px;transform:translateX(-50%);border-radius:3px;background:#ffe89e;border:1px solid #08141c;"></span>
            </div>
            <span style="color:#70ffe6;">+100 正道(≥+25九折)</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:7px;">
            ${karmaSpecials.map(sp => {
              const bought = !!(game.karmaMarketBought && game.karmaMarketBought[sp.id]);
              const bfQuota = sp.itemId === "blood_fury_pill" ? getBloodFuryQuota(game) : null;
              const quotaExhausted = Boolean(bfQuota && bfQuota.remaining <= 0);
              const btnLbl = quotaExhausted ? `本境已满 (${bfQuota.bought}/${bfQuota.max})` : bought ? "本批已购罄" : `${sp.cost} 石购入`;
              return `<div class="jade-card" style="padding:8px 10px;gap:5px;flex-direction:row;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <img src="${ART[sp.art]}" alt="${sp.name}" style="width:32px;height:32px;object-fit:contain;flex-shrink:0;" />
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:700;color:#ffe89e;">${escapeHtml(sp.name)}</div>
                    <div style="font-size:10px;color:#b8d7d0;line-height:1.38;">${escapeHtml(sp.desc)}</div>
                  </div>
                </div>
                <button type="button" class="${ks.mode === "demonic" ? "btn-gold" : "btn-jade"}" style="padding:5px 10px;font-size:11px;white-space:nowrap;" data-wb-buy-karma="${sp.id}" ${quotaExhausted || bought || (game.stones || 0) < sp.cost ? "disabled" : ""}>${btnLbl}</button>
              </div>`;
            }).join("")}
          </div>
        </div>

        <!-- Fixed Material Pricing (sp.buy) + x1 / x5 Bulk Purchase -->
        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:var(--gold-bright);">灵材商铺（${currentOmen(game).id === "fair" ? "万宝云集八折 · " : ""}${ks.mode === "righteous" ? "正道九折 · " : ""}当前灵石 ${num(game.stones)}）</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:7px;">
            ${matsBuyable.map(mk => {
              const sp = ITEMS[mk];
              // FIXED: use sp.buy (not non-existent sp.price!)
              const unitPrice = Math.max(4, Math.round((sp.buy || 12) * fairDisc));
              const fivePrice = unitPrice * 5;
              const highlight = v6ShortageReturnCtx && v6ShortageReturnCtx.matId === mk;
              return `<div class="jade-card" style="padding:7px 9px;gap:5px;border-color:${highlight ? "rgba(112,255,230,0.68)" : "rgba(216,179,106,0.20)"};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <img src="${ART[sp.art]}" alt="${sp.name}" style="width:22px;height:22px;object-fit:contain;" />
                    <strong style="font-size:11.5px;color:#ffe89e;">${sp.name}</strong>
                  </div>
                  <span style="font-size:10px;color:#9de8dc;">持 ${Math.floor(num(game.inventory[mk], 0))}</span>
                </div>
                <div style="display:flex;gap:5px;">
                  <button type="button" class="${highlight ? "btn-gold" : "btn-ghost"}" style="flex:1;padding:4px 6px;font-size:10.5px;" data-wb-buy-mat="${mk}" data-buy-qty="1" ${(game.stones || 0) < unitPrice ? "disabled" : ""}>×1 (${unitPrice}石)</button>
                  <button type="button" class="btn-ghost" style="flex:1;padding:4px 6px;font-size:10.5px;" data-wb-buy-mat="${mk}" data-buy-qty="5" ${(game.stones || 0) < fivePrice ? "disabled" : ""}>×5 (${fivePrice}石)</button>
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>

        <!-- Cloud Gear Shelf with LIVE comparison delta against currently equipped gear! -->
        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:12.5px;color:#ffe89e;">云岚仙装货架（实时对照在身装备差值 · 切页不重置货单）</strong>
            <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:11px;" data-action="wb-refresh-market">手动换一批货 (20 灵石)</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">
            ${(game.marketStock || []).map((it, i) => {
              const p = Math.round((it.price || 60) * fairDisc);
              const rSpec = RARITIES[rarityNum(it.rarity)] || RARITIES[0];
              const eqSame = game.equippedGear && game.equippedGear[it.slot];
              const itS = getV6EffectiveGearStats(it, null);
              const eqS = getV6EffectiveGearStats(eqSame, null);
              const pDiff = itS.power - eqS.power;
              return `<div class="jade-card" style="padding:9px 10px;gap:5px;border-color:${rSpec.color}55;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;">
                  <strong style="font-size:12px;color:${rSpec.color};">${escapeHtml(it.name)}</strong>
                  <span class="tag-chip ${pDiff > 0 ? "done" : ""}" style="font-size:9.5px;color:${pDiff > 0 ? "#70ffe6" : "#ffb4ae"};">战力 ${pDiff >= 0 ? "+" : ""}${pDiff}</span>
                </div>
                <div style="font-size:10.5px;color:#d6eee8;">${escapeHtml(formatGearStats(it))}</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  ${formatDeltaChip("攻", itS.atk - eqS.atk)}
                  ${formatDeltaChip("血", itS.hp - eqS.hp)}
                  ${formatDeltaChip("减", itS.dr - eqS.dr)}
                </div>
                <div style="display:flex;gap:5px;margin-top:auto;">
                  <button type="button" class="btn-jade" style="flex:1;padding:5px 8px;font-size:11px;" data-wb-buy-gear="${i}" ${(game.stones || 0) < p ? "disabled" : ""}>购入 (${p}石)</button>
                  ${eqSame && !eqSame.locked ? (() => {
                    const rebate = Math.max(5, Math.floor(num(eqSame.sell, 10)));
                    const netP = Math.max(10, p - rebate);
                    return `<button type="button" class="btn-gold" style="flex:1;padding:5px 8px;font-size:10.5px;" data-wb-tradein-gear="${i}" ${(game.stones || 0) < netP ? "disabled" : ""} title="自动熔炼旧装抵扣 ${rebate} 灵石并直接换穿">折旧换穿 (${netP}石)</button>`;
                  })() : ""}
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "expedition") {
      // ZERO native <select> dropdowns! Interactive Nine-Provinces Painted Map Pins + Companion Token Dispatch!
      const ex = ensureExpeditionState(game);
      const activeNodes = EXPEDITION_NODES.filter(nd => ex.assignments && ex.assignments[nd.id] && isGarrisonHeroUnlocked(game, ex.assignments[nd.id]));
      const sb = getSanctumBonuses(game);
      const cloudMult = game.cloudSeaCleared ? 1.15 : 1.0;
      const claimStones = Math.round((ex.bankedStones || 0) * sb.expMult * cloudMult);
      const claimStars = Math.round((ex.bankedStars || 0) * (sb.expMult >= 1.4 ? 1.5 : 1));
      const perCycleStones = activeNodes.reduce((s, nd) => s + computeExpeditionNodeCycleStones(game, nd), 0);
      const vaultEmpty = ex.bankedStones <= 0 && ex.bankedStars <= 0;
      const stonesCap = typeof getExpeditionBankedStonesCap === "function" ? getExpeditionBankedStonesCap(game) : EXPEDITION_BANKED_STONES_CAP;
      const stoneFillPct = Math.min(100, Math.round(((ex.bankedStones || 0) / stonesCap) * 100));

      if (!EXPEDITION_NODES.some(n => n.id === v6ActiveExpNodeId)) v6ActiveExpNodeId = EXPEDITION_NODES[0].id;
      const selNode = EXPEDITION_NODES.find(n => n.id === v6ActiveExpNodeId) || EXPEDITION_NODES[0];
      const selHeroId = (ex.assignments && ex.assignments[selNode.id]) || "";
      const selSyn = getExpeditionNodeStageSynergy(game, selNode.id);
      const selCyc = computeExpeditionNodeCycleStones(game, selNode);

      // V7.2 FIXED Exact EXPEDITION_NODES coordinates pinned onto mountain ranges of ui_workbench_council_map.webp!
      const mapCoords = {
        qinglan_vein:  { left: "20%", top: "66%", x: 20, y: 66 },
        qingyun_peak:  { left: "42%", top: "34%", x: 42, y: 34 },
        zhaoying_lake: { left: "64%", top: "66%", x: 64, y: 66 },
        suoyao_altar:  { left: "80%", top: "38%", x: 80, y: 38 },
        jiuxiao_sky:   { left: "54%", top: "18%", x: 54, y: 18 }
      };

      bodyHtml = `
        <div class="wb-split">
          <div class="wb-map-board">
            <img src="${ART.ui_workbench_council_map}" alt="九州灵脉舆图" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;">
              <polyline points="20,66 42,34 64,66 80,38 54,18 42,34" fill="none" stroke="rgba(112,255,230,0.42)" stroke-width="0.65" stroke-dasharray="2 1.6" />
            </svg>
            ${EXPEDITION_NODES.map(nd => {
              const coord = mapCoords[nd.id] || { left: "50%", top: "50%" };
              const hid = (ex.assignments && ex.assignments[nd.id]) || "";
              const hero = GARRISON_ROSTER.find(h => h.id === hid);
              const isSel = nd.id === selNode.id;
              const cyc = computeExpeditionNodeCycleStones(game, nd);
              return `<button type="button" class="wb-map-pin ${isSel ? "selected" : ""} ${hero ? "occupied" : ""}" style="left:${coord.left};top:${coord.top};z-index:2;" data-wb-exp-pin="${nd.id}">
                <span class="wb-pin-dot"></span>
                <span class="wb-pin-label">${escapeHtml(nd.name.replace(/·.*/, "").trim())}</span>
                <span class="wb-pin-sub">${hero ? `${escapeHtml(hero.name)} +${cyc}石` : "待驻防"}</span>
              </button>`;
            }).join("")}
            <div class="wb-map-footer">
              驻防 ${activeNodes.length}/5 灵脉 · 实产 <b>+${perCycleStones} 石 / ${EXPEDITION_YIELD_SEC}秒</b>（仅秘境交战推进）
            </div>
          </div>

          <div class="wb-step-pane" style="justify-content:space-between;">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="wb-ledger" style="padding:8px 10px;">
                <div class="wb-ledger-cell"><span>待领基础</span><strong>${num(ex.bankedStones)} 石 · ${num(ex.bankedStars)} 星</strong></div>
                <div class="wb-ledger-cell"><span>折算入库</span><strong style="color:#70ffe6;">${claimStones} 石 · ${claimStars} 星</strong></div>
              </div>
              <div style="font-size:10.5px;color:#b8d7d0;">
                军资宝库仓容 (${num(ex.bankedStones)}/${stonesCap} 灵石${stonesCap > EXPEDITION_BANKED_STONES_CAP ? " · 金甲丹童扩容" : ""})
                <div class="wb-prosperity-track" style="margin-top:4px;"><div class="wb-prosperity-fill" style="width:${stoneFillPct}%;"></div></div>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                <span style="font-size:11px;color:var(--text-sub);">雷援优先：</span>
                ${EXPEDITION_AID_PREFS.map(pf => `<button type="button" class="wb-tab-btn ${ex.aidTargetPref === pf.id ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-exp-aid-pref="${pf.id}">${pf.label}</button>`).join("")}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="btn-claim-expedition" class="btn-gold" style="flex:1;padding:7px 13px;font-size:12px;" data-action="claim-expedition" ${vaultEmpty ? "disabled" : ""}>一键征收军资</button>
              <button type="button" class="btn-ghost" style="padding:7px 11px;font-size:11.5px;" data-action="open-star-chart">周天星图</button>
            </div>
          </div>
        </div>

        <!-- Stylized Companion Dispatch Roster with 5 Unique Garrison Hero Specialties -->
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(112,255,230,0.42);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:14px;color:var(--gold-bright);">当前驻点：${escapeHtml(selNode.name)}</strong>
              <span class="tag-chip ${selSyn.tier === "full_star" ? "mythic" : selSyn.tier === "cleared" ? "done" : ""}" style="margin-left:6px;">${escapeHtml(selSyn.label)}</span>
              <span style="font-size:11px;color:#9de8dc;margin-left:8px;">每周期实产：<b>+${selCyc} 灵石</b></span>
            </div>
            ${selHeroId ? `<button type="button" class="btn-ghost" style="padding:4px 10px;font-size:11px;" data-recall-exp-node="${selNode.id}">撤回此点守将</button>` : ""}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:7px;">
            ${GARRISON_ROSTER.map(h => {
              const unlocked = isGarrisonHeroUnlocked(game, h.id);
              const isHere = selHeroId === h.id;
              const other = EXPEDITION_NODES.find(o => o.id !== selNode.id && ex.assignments && ex.assignments[o.id] === h.id);
              const artKey = (h.art && hasOwn(ART, h.art)) ? h.art : (hasOwn(ART, "portrait_" + h.id) ? "portrait_" + h.id : "actor_shen");
              return `<button type="button" class="wb-choice-card ${isHere ? "active" : ""}" data-wb-assign-exp-node="${selNode.id}" data-wb-assign-hero="${h.id}" ${!unlocked ? "disabled" : ""}>
                <div style="display:flex;align-items:center;gap:7px;">
                  <img src="${ART[artKey]}" alt="${h.name}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;flex-shrink:0;" />
                  <div style="min-width:0;">
                    <strong style="font-size:12px;color:${isHere ? "#70ffe6" : "#ffe89e"};">${escapeHtml(h.name)}</strong>
                    <div style="font-size:10px;color:${!unlocked ? "#ff9e9b" : other ? "#ffd166" : "#9fc4bd"};">${!unlocked ? "尚未结缘" : isHere ? "✓ 镇守本脉" : other ? `一键调防自：${other.name.replace(/·.*/, "").trim()}` : "空闲可派"}</div>
                  </div>
                </div>
                <div style="font-size:9.5px;color:#80ecff;line-height:1.35;margin-top:2px;">特长：${escapeHtml(h.specialty || h.role)}</div>
              </button>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "defense") {
      const sb = getSanctumBonuses(game);
      const guardLv = getSanctumLevel(game, "guard_array");
      const plan = Array.isArray(game.sanctumDefenseTowerPlan) ? game.sanctumDefenseTowerPlan : ["guard_core", "intercept_near", "focus_boss"];
      const activeDoc = game.sanctumDefenseDoctrine || "sword_rain";
      const towerList = sb.hasThirdTower
        ? [{ idx: 0, name: "西护山剑塔" }, { idx: 1, name: "东护山剑塔" }, { idx: 2, name: "北护山剑塔 (Lv.3+)" }]
        : [{ idx: 0, name: "西护山剑塔" }, { idx: 1, name: "东护山剑塔" }];

      bodyHtml = `
        <div class="wb-split">
          <div class="wb-canvas-card">
            <canvas id="wb-defense-canvas" width="560" height="248" style="width:100%;height:auto;display:block;"></canvas>
          </div>
          <div class="wb-step-pane" style="justify-content:space-between;">
            <div style="display:flex;flex-direction:column;gap:7px;">
              <div class="wb-ledger" style="padding:8px 10px;">
                <div class="wb-ledger-cell"><span>护山大阵</span><strong>Lv.${guardLv} · 灵核 ${1200 + sb.coreHpBonus}</strong></div>
                <div class="wb-ledger-cell"><span>历史最佳</span><strong>${game.sectDefenseBestGrade ? `${game.sectDefenseBestGrade} 级` : "待首胜"}</strong></div>
              </div>
              <strong style="font-size:12px;color:#ffe89e;">择定本战护山阵法策令</strong>
              ${(typeof SANCTUM_DEFENSE_DOCTRINES !== "undefined" ? SANCTUM_DEFENSE_DOCTRINES : []).map(doc => `
                <button type="button" class="wb-choice-card ${activeDoc === doc.id ? "active" : ""}" data-wb-def-doctrine="${doc.id}">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong style="font-size:12px;color:${doc.color};">${doc.name}</strong>
                    <span class="tag-chip ${activeDoc === doc.id ? "done" : ""}" style="font-size:9.5px;">${doc.badge}</span>
                  </div>
                  <span style="font-size:10px;color:#c7ded8;">${doc.desc}</span>
                </button>
              `).join("")}
            </div>
            <button type="button" class="btn-gold" style="padding:9px 16px;font-size:13px;" data-action="wb-launch-defense">击鼓开阵 · 迎击三波妖潮</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
          ${towerList.map(tw => `
            <div class="jade-card" style="padding:8px 10px;gap:6px;">
              <strong style="font-size:12px;color:#ffe89e;">${tw.name}</strong>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${DEFENSE_TOWER_MODES.map(m => `<button type="button" class="wb-tab-btn ${(plan[tw.idx] || "guard_core") === m.id ? "active" : ""}" style="padding:4px 8px;font-size:10.5px;" data-plan-tower-idx="${tw.idx}" data-plan-tower-mode="${m.id}">${m.label}</button>`).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("council_hall")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">右阁 · 议事堂</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">藏经功法 · 宗门悬赏 · 云岚正魔商旅 · 九州舆图 · 护山沙盘</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "scripture" ? "active" : ""}" data-council-tab="scripture">藏经研习</button>
          <button type="button" class="wb-tab-btn ${activeTab === "bounty" ? "active" : ""}" data-council-tab="bounty">宗门悬赏</button>
          <button type="button" class="wb-tab-btn ${activeTab === "market" ? "active" : ""}" data-council-tab="market">云岚商旅与黑市</button>
          <button type="button" class="wb-tab-btn ${activeTab === "expedition" ? "active" : ""}" data-council-tab="expedition">九州远征</button>
          <button type="button" class="wb-tab-btn ${activeTab === "defense" ? "active" : ""}" data-council-tab="defense">护山布阵</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // ==================== 3D. FRIENDS VERANDA: TEA, BOND LADDER & 4 REAL INTERACTIVE SHORT ACTIVITIES ====================
  function isCompanionActivityDoneThisRealm(npcId) {
    if (!game || !npcId) return false;
    const key1 = `spar_${npcId}_${game.realm}`;
    const key2 = `spar_${npcId}_${game.realm}`;
    return Boolean((game.choices && game.choices[key1]) || (game.sanctumChatStage && game.sanctumChatStage[key2]));
  }

  function grantCompanionActivityReward(npcId, actTitle) {
    if (!game || !npcId) return false;
    const sparKey = `spar_${npcId}_${game.realm}`;
    if (isCompanionActivityDoneThisRealm(npcId)) return false;
    if (!game.choices) game.choices = {};
    if (!game.sanctumChatStage) game.sanctumChatStage = {};
    game.choices[sparKey] = true;
    game.sanctumChatStage[sparKey] = true;
    const r = REALMS[game.realm];
    const xpGain = Math.max(18, Math.round((r.xpCap || 120) * 0.14));
    gainRealmXp(xpGain);
    game.stones = (game.stones || 0) + 28;
    if (!game.bondTiers) game.bondTiers = { shen: 1, pei: 0, lu: 0, yan: 0 };
    if (game.bondTiers[npcId] < 1) game.bondTiers[npcId] = 1;
    game.aids[npcId] = true;
    Sound.fanfare();
    showToast(`【${actTitle}】功成：修为 +${xpGain} · 灵石 +28`);
    saveGame();
    updateHud();
    return true;
  }

  function renderFriendsVerandaWorkbench(npcId = "shen") {
    const nid = hasOwn(NPC_META, npcId) ? npcId : "shen";
    v6ActiveFriendsNpcId = nid;
    const meta = NPC_META[nid];
    const kp = COMPANION_KEEPSAKES[nid];
    const dlg = COMPANION_HUB_DIALOGUES[nid];
    const ks = getKarmaState(game);
    const tier = getCompanionBondTier(game, nid);
    const pref = V6_COMPANION_PREF_MAT[nid] || { matId: "herb", qty: 3, label: "凝气草 ×3" };
    const prefOwned = Math.floor(num(game.inventory[pref.matId], 0));
    const activityDone = isCompanionActivityDoneThisRealm(nid);
    const teaDone = Boolean(game.sanctumChatStage && game.sanctumChatStage[`tea_${nid}_${game.realm}`]);

    const activitySpec = {
      shen: { title: "药庐分药调方", desc: "同沈清禾斟酌三味山雨药方，亲手择定仁心护盾、固本采芝或烈药淬锋（不私扣背包灵丹）。", btn: "步入药庐分药 ▸" },
      pei:  { title: "试剑坪三式论剑", desc: "赴试剑坪与裴照演练 3 轮金芒识破对招，实战校验切手剑反与追击节奏。", btn: "赴试剑坪论剑 ▸" },
      lu:   { title: "观星卜卦 · 看天择路", desc: "与陆执事对坐研判下一卷妖敌构成与四相天时，亲定一条行前兵法策令带入出征山门。", btn: "展卷看天择路 ▸" },
      yan:  { title: "古镜照心 · 受击复盘", desc: "检视你最近秘境交战受创与识破记录，于太虚古镜中择取危招招型直入试剑坪拆解。", btn: "启镜复盘招式 ▸" }
    }[nid];

    const stories = typeof getAvailableCompanionStories === "function" ? getAvailableCompanionStories(game, { npcId: nid }) : [];
    const greetLine = typeof getCompanionDynamicGreeting === "function" ? getCompanionDynamicGreeting(game, nid) : (ks.mode === "demonic" ? kp.demonQuote : kp.rightQuote);

    // V7.2 Bespoke Multi-Step Interactive Panels for Shen (3x3 Sachet), Lu (5-Layer Star Map & Mountain Banner), Yan (5-Archetype 0.75x Slow-Mo Mirror)!
    let rightPaneHtml = "";
    if (v6ActiveFriendsSubView === "shen_apoth" && nid === "shen") {
      const pSpec = V72_SHEN_PRIMARIES.find(x => x.id === v72ShenPrimary) || V72_SHEN_PRIMARIES[0];
      const hSpec = V72_SHEN_HELPERS.find(x => x.id === v72ShenHelper) || V72_SHEN_HELPERS[0];
      const nextStg = STAGES[Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)))] || STAGES[0];
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(112,255,230,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#70ffe6;">沈清禾 · 青囊君臣配药匣（9 种辨证香囊）</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="font-size:10.5px;color:#c7ded8;">清禾脉案：前路【${escapeHtml(nextStg.name)}】煞气渐浓——「${escapeHtml(pSpec.note)}」（绝不扣减你的破境灵丹）</div>
          <div style="font-size:11px;color:#ffe89e;font-weight:700;">一择君药（主效）：</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
            ${V72_SHEN_PRIMARIES.map(pm => `
              <button type="button" class="wb-choice-card ${v72ShenPrimary === pm.id ? "active" : ""}" style="padding:6px 7px;" data-wb-shen-primary="${pm.id}">
                <strong style="font-size:10.5px;color:${pm.col};">${pm.name.replace("君药 · ", "")}</strong>
                <span style="font-size:9.5px;color:#d6eee8;line-height:1.35;">${pm.effect}</span>
              </button>
            `).join("")}
          </div>
          <div style="font-size:11px;color:#9de8dc;font-weight:700;">二择佐引（辅效）：</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
            ${V72_SHEN_HELPERS.map(hm => `
              <button type="button" class="wb-choice-card ${v72ShenHelper === hm.id ? "active" : ""}" style="padding:6px 7px;" data-wb-shen-helper="${hm.id}">
                <strong style="font-size:10.5px;color:${hm.col};">${hm.name.replace("佐引 · ", "")}</strong>
                <span style="font-size:9.5px;color:#d6eee8;line-height:1.35;">${hm.effect}</span>
              </button>
            `).join("")}
          </div>
          <div style="padding:7px 9px;border-radius:6px;background:rgba(6,16,24,0.75);font-size:11px;color:#80ffea;">
            当前香囊预览：<b>【${pSpec.name.replace("君药 · ", "")}·${hSpec.name.replace("佐引 · ", "")}囊】</b> = ${pSpec.effect} + ${hSpec.effect}
          </div>
          <button type="button" class="btn-gold" style="padding:7px 14px;font-size:12px;" data-action="wb-seal-shen-sachet">封囊佩挂带入下趟出征</button>
        </div>
      `;
    } else if (v6ActiveFriendsSubView === "lu_strategy" && nid === "lu") {
      const maxUnlocked = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
      if (v72LuStageIdx > maxUnlocked) v72LuStageIdx = maxUnlocked;
      const stg = STAGES[v72LuStageIdx] || STAGES[0];
      const om = currentOmen(game);
      const stageScouts = [
        { layers: "破庙外围 → 山林伏狼 → 灵泉/商摊 → 狼群精英 → 青岚妖狼王", counter: "推荐【寒梅酿/铁莲子】防狼王三连扑，金芒起手空格弹反即瞬破架势。" },
        { layers: "山门残阶 → 剑修怨影 → 奇遇/赌石 → 铁甲魔卫 → 堕剑首领", counter: "推荐【龙枪破盾 + 雷鸣参】击碎重卫前盾，遇红危侧闪触发太虚凝时。" },
        { layers: "玄冰岸畔 → 寒蛇双巡 → 寒泉休整 → 机关剑傀 → 照影古镜主", counter: "推荐【三昧火芝 + 雷火焚天酿】克制玄冰减速，注意 Z 键跃起踏过下段冰扫。" },
        { layers: "锁妖底层 → 血煞卫队 → 血坛/藏匣 → 紫擒魔将 → 镇塔妖尊", counter: "推荐【不动如山酿 + 龙胆枪】硬拼紫擒，善用 C 键镇妖魂印取消后摇。" },
        { layers: "九霄云阶 → 天门巡狩 → 星枢奇遇 → 双精英守卫 → 天门道影本体", counter: "推荐【满星本命法宝 + 四段创招谱】压制多阶段连招，携破境丹稳守收官。" }
      ];
      const sc = stageScouts[v72LuStageIdx] || stageScouts[0];
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:7px;border-color:rgba(255,226,138,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#ffe89e;">陆玄松 · 九州五层星图推演 & 山门令旗</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${STAGES.map((stItem, idx) => `<button type="button" class="wb-tab-btn ${v72LuStageIdx === idx ? "active" : ""}" style="padding:3px 8px;font-size:10.5px;" data-wb-lu-stage="${idx}" ${idx > maxUnlocked ? "disabled" : ""}>${escapeHtml(stItem.name.slice(0, 4))}</button>`).join("")}
          </div>
          <div style="font-size:10.5px;color:#d6eee8;line-height:1.5;padding:7px 9px;border-radius:6px;background:rgba(5,14,21,0.72);">
            <div><b>五层拓扑：</b>${sc.layers}</div>
            <div style="color:#70ffe6;margin-top:2px;"><b>克敌策论：</b>${sc.counter}（天象：${escapeHtml(om.name)}）</div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;border-radius:6px;background:rgba(22,18,42,0.72);border:1px solid rgba(199,168,255,0.38);">
            <div style="font-size:10.5px;color:#e5d8ff;">
              <b>星图勘破：</b>${(game.luScoutedStages && game.luScoutedStages[String(v72LuStageIdx)]) ? "已勘破本卷全部【迷雾奇域】真容（入图直显房型与双倍灵材）" : "本卷星图仍存迷雾奇域，可请玄松提前推演勘破"}
            </div>
            <button type="button" class="${(game.luScoutedStages && game.luScoutedStages[String(v72LuStageIdx)]) ? "btn-ghost" : "btn-jade"}" style="padding:4px 10px;font-size:10.5px;white-space:nowrap;" data-wb-lu-scout="${v72LuStageIdx}" ${(game.luScoutedStages && game.luScoutedStages[String(v72LuStageIdx)]) ? "disabled" : ""}>${(game.luScoutedStages && game.luScoutedStages[String(v72LuStageIdx)]) ? "已勘破" : "推演勘破迷雾"}</button>
          </div>
          <div style="font-size:11px;color:#ffe89e;font-weight:700;">择一面【青云山门令旗】插于洞府北山门（庭院实景显现）：</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
            ${V72_GATE_BANNERS.map(bn => `
              <button type="button" class="wb-choice-card ${game.sanctumGateBanner === bn.id ? "active" : ""}" style="padding:6px 7px;" data-wb-gate-banner="${bn.id}">
                <strong style="font-size:11px;color:${bn.col};">${game.sanctumGateBanner === bn.id ? "⚑ " : ""}${bn.name}</strong>
                <span style="font-size:9.5px;color:#d6eee8;line-height:1.35;">${bn.desc}</span>
              </button>
            `).join("")}
          </div>
        </div>
      `;
    } else if (v6ActiveFriendsSubView === "yan_mirror" && nid === "yan") {
      const et = (arena && arena.encounterTelemetry) || {};
      const lastHit = Array.isArray(et.recentHits) && et.recentHits.length ? et.recentHits[et.recentHits.length - 1] : null;
      const archList = [
        { id: "wolf",     name: "青岚妖狼" },
        { id: "warden",   name: "重锤魔卫" },
        { id: "serpent",  name: "寒渊玄蛇" },
        { id: "puppet",   name: "机关剑傀" },
        { id: "sentinel", name: "天门巡狩" }
      ];
      const drills = [
        { kind: "gold", name: "金芒识破对拆", col: "#ffe28a", desc: "金芒亮起瞬间空格/右键迎击识破。" },
        { kind: "red",  name: "红危太虚凝时", col: "#ff7979", desc: "红危抵近前侧闪触发太虚凝时。" },
        { kind: "low",  name: "青跃凌空踏波", col: "#70ffe6", desc: "青色地裂横扫瞬间按 Z 腾跃破势。" },
        { kind: "grab", name: "紫擒拼刀破防", col: "#c7a6ff", desc: "暗金擒拿瞬间右键迎击硬拼。" }
      ];
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:7px;border-color:rgba(199,166,255,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#c7a6ff;">砚尘 · 太虚古镜心魔慢镜拆招</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="font-size:10.5px;color:#d6eee8;padding:6px 9px;border-radius:6px;background:rgba(5,14,21,0.72);">
            近战实录：累计识破 <b>${num(et.parryCount, 0)} 次</b> · 最近受创：<b>${lastHit ? escapeHtml(lastHit.moveName || "重击") : "无受击（可任选五类强敌幻影）"}</b>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:10.5px;color:#9de8dc;">镜影真身：</span>
            ${archList.map(a => `<button type="button" class="wb-tab-btn ${v72YanArchetype === a.id ? "active" : ""}" style="padding:3px 8px;font-size:10.5px;" data-wb-yan-arch="${a.id}">${a.name}</button>`).join("")}
          </div>
          <div style="display:flex;gap:5px;align-items:center;">
            <span style="font-size:10.5px;color:#ffe89e;">演武流速：</span>
            <button type="button" class="wb-tab-btn ${v72YanSlowMo ? "active" : ""}" style="padding:3px 9px;font-size:10.5px;" data-wb-yan-speed="0.75">0.75× 慢镜拆招</button>
            <button type="button" class="wb-tab-btn ${!v72YanSlowMo ? "active" : ""}" style="padding:3px 9px;font-size:10.5px;" data-wb-yan-speed="1.0">1.0× 实战原速</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${drills.map(dr => `
              <button type="button" class="wb-choice-card" style="padding:7px 9px;" data-wb-yan-drill="${dr.kind}" data-wb-yan-mode="yan_mirror">
                <strong style="font-size:11.5px;color:${dr.col};">${dr.name} ▸</strong>
                <span style="font-size:10px;color:#c7ded8;line-height:1.35;">${dr.desc}</span>
              </button>
            `).join("")}
          </div>
        </div>
      `;
    } else {
      rightPaneHtml = `
        <div class="jade-card" style="padding:10px 12px;gap:6px;border-color:rgba(112,255,230,0.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#80ffea;">专属短篇互动 · ${activitySpec.title}</strong>
            <span class="tag-chip ${activityDone ? "done" : "mythic"}">${activityDone ? "本境已领赏（仍可重玩）" : "本境首通有赏"}</span>
          </div>
          <div style="font-size:11px;color:#cfe4df;line-height:1.5;">${escapeHtml(activitySpec.desc)}</div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:2px;">
            <button type="button" class="btn-gold" style="padding:6px 13px;font-size:12px;" data-friend-activity="${nid}">${activitySpec.btn}</button>
            <button type="button" class="btn-jade" style="padding:6px 12px;font-size:12px;" data-wb-friend-tea="${nid}">${teaDone ? "品茗重温对谈" : "洞府品茗茶叙 (本真+5 · 满血葫)"}</button>
          </div>
        </div>

        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12.5px;color:#ffe89e;">透明赠礼晋阶（当前 ${tier}/3 阶）</strong>
            <span class="tag-chip ${tier >= 3 ? "mythic" : ""}">${kp.tierTitles[tier] || "初识"}</span>
          </div>
          ${tier >= 3 ? `<div style="font-size:11px;color:#70ffe6;">★ 已缔结生死三阶羁绊，信物【${kp.keepsake}】常驻护道：${kp.bonusDesc}</div>` : `
            <div style="font-size:11px;color:#b8d7d0;">以下两项均明示扣减前后余量，择一晋升至【${kp.tierTitles[tier + 1]}】：</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-wb-gift-npc="${nid}" data-gift-mode="mat" ${prefOwned < pref.qty ? "disabled" : ""}>赠偏好灵材 ${pref.label}（${prefOwned}→${Math.max(0, prefOwned - pref.qty)}）</button>
              <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-wb-gift-npc="${nid}" data-gift-mode="stone" ${(game.stones || 0) < 40 ? "disabled" : ""}>赠 40 灵石（${num(game.stones)}→${Math.max(0, num(game.stones) - 40)}）</button>
            </div>
          `}
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("friends_veranda")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">下廊 · 故人廊</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">飞笺邀约 · 听雨品茗 · 四位故人专属互动与信物</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>

        <div class="wb-tabs">
          ${["shen", "pei", "lu", "yan"].map(id => {
            const done = isCompanionActivityDoneThisRealm(id);
            return `<button type="button" class="wb-tab-btn ${nid === id ? "active" : ""}" data-friends-npc="${id}">${NPC_META[id].name}（${getCompanionBondTier(game, id)}/3 阶${!done ? " · 新" : ""}）</button>`;
          }).join("")}
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:12px;gap:8px;">
            <div style="display:flex;gap:12px;align-items:center;">
              <img src="${ART["portrait_" + nid] || ART[meta.art]}" alt="${meta.name}" style="width:88px;height:88px;border-radius:10px;object-fit:cover;border:1px solid rgba(216,179,106,0.50);" />
              <div>
                <span class="tag-chip ${tier >= 3 ? "mythic" : "done"}">${kp.tierTitles[tier] || "初识"}</span>
                <h3 style="font-family:var(--font-serif);font-size:17px;color:#ffe89e;margin:3px 0 2px;">${meta.name} · ${meta.title}</h3>
                <div style="font-size:11px;color:#9de8dc;">三阶信物【${kp.keepsake}】：${kp.bonusDesc}</div>
              </div>
            </div>
            <div style="font-size:12px;color:#edf7f4;line-height:1.62;padding:9px 11px;border-radius:8px;background:rgba(4,12,18,0.68);font-family:var(--font-serif);">
              『${escapeHtml(greetLine)}』
            </div>
            ${dlg ? `<div style="font-size:10.5px;color:#9fc4bd;">合击绝技：${escapeHtml(meta.coopName || "同心合击")} · 偏好灵材：${pref.label}</div>` : ""}
            ${stories.length > 0 ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${stories.slice(0, 3).map(st => `<button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-open-companion-story="${escapeHtml(st.id)}">章节故人录 · ${escapeHtml(st.title)}</button>`).join("")}
              </div>
            ` : ""}
          </div>

          <div class="wb-step-pane">${rightPaneHtml}</div>
        </div>
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  function runCompanionBespokeActivity(npcId) {
    if (!game) return;
    if (npcId === "shen") {
      v6ActiveFriendsSubView = "shen_apoth";
      renderFriendsVerandaWorkbench("shen");
      return;
    }
    if (npcId === "pei") {
      v6ActiveFriendsSubView = "main";
      enterSanctumDojoScene("pei_spar", { partnerNpcId: "pei" });
      return;
    }
    if (npcId === "lu") {
      v6ActiveFriendsSubView = "lu_strategy";
      renderFriendsVerandaWorkbench("lu");
      return;
    }
    if (npcId === "yan") {
      v6ActiveFriendsSubView = "yan_mirror";
      renderFriendsVerandaWorkbench("yan");
    }
  }

  function applyShenPrescriptionChoice(rxId) {
    if (!game || typeof SANCTUM_SHEN_PRESCRIPTIONS === "undefined") return false;
    const rx = SANCTUM_SHEN_PRESCRIPTIONS.find(x => x.id === rxId);
    if (!rx) return false;
    const firstTime = grantCompanionActivityReward("shen", `沈清禾 · ${rx.title}`);
    if (firstTime) {
      if (rx.dao) Object.entries(rx.dao).forEach(([k, v]) => { game.dao[k] = (game.dao[k] || 6) + v; });
      if (rx.grantHerbs) game.inventory.herb = (game.inventory.herb || 0) + rx.grantHerbs;
    }
    refillImmortalGourd();
    game.shenSortieBuff = Object.assign({}, rx.buff);
    v6ActiveFriendsSubView = "main";
    Sound.gourdSipChime();
    saveGame();
    updateHud();
    showToast(`【${rx.title}】已配成：${rx.buff.label}`);
    renderFriendsVerandaWorkbench("shen");
    return true;
  }

  function applyLuDoctrineChoice(docId) {
    if (!game || typeof SANCTUM_LU_DOCTRINES === "undefined") return false;
    const doc = SANCTUM_LU_DOCTRINES.find(x => x.id === docId);
    if (!doc) return false;
    const nextIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
    const stg = STAGES[nextIdx] || STAGES[0];
    const om = currentOmen(game);
    game.luDoctrine = { id: doc.id, title: doc.title, tag: doc.tag };
    game.luRouteAdvice = { stageIdx: nextIdx, text: `【${doc.title}】${stg.name}当下天象【${om.name}】(${om.short})，策令已记入山门。` };
    grantCompanionActivityReward("lu", `陆玄松 · ${doc.title}`);
    v6ActiveFriendsSubView = "main";
    saveGame();
    if (typeof renderSanctumHudShell === "function") renderSanctumHudShell();
    showToast(`行前策令已定：【${doc.title}】(${doc.tag})，下趟出征自动生效！`);
    renderFriendsVerandaWorkbench("lu");
    return true;
  }

  // ==================== 3E. DOJO TERRACE COURSE PICKER MODAL ====================
  function renderDojoPickerModal() {
    const groups = [
      {
        title: "自由试伤与配装检验",
        items: [
          { id: "static",      tag: "测 DPS", col: "#70ffe6", desc: "自由测连招、剑阵与行囊临时试装前后伤害差" },
          { id: "carp_shield", tag: "破盾专练", col: "#80ecff", desc: "带护盾木人，专练叠剑印爆剑与龙枪瞬破" }
        ]
      },
      {
        title: "四象危招反制专训",
        items: [
          { id: "gold_parry",  tag: "金芒识破", col: "#ffe28a", desc: "反复练习敌方金芒闪烁时空格/切手迎击识破" },
          { id: "red_peril",   tag: "红危凝时", col: "#ff7979", desc: "练习红危扑杀抵近前极限侧闪触发太虚凝时" },
          { id: "low_sweep",   tag: "青跃踏波", col: "#70ffe6", desc: "练习青色裂地横扫瞬间按 Z 凌空踏剑借力" },
          { id: "blade_clash", tag: "紫擒拼刀", col: "#c7a6ff", desc: "练习紫擒起手瞬间右键迎击硬拼破势" }
        ]
      },
      {
        title: "首领模演与专项考核",
        items: [
          { id: "wolf_triple",         tag: "狼王三段", col: "#ffbe76", desc: "模拟青岚狼王金芒与红危三段交替节奏" },
          { id: "drill_mark_detonate", tag: "爆剑考核", col: "#ffe89e", desc: "满印 ≥3 层爆剑碎盾（3 次达标）" }
        ]
      }
    ];
    const eqW = game.equippedGear && game.equippedGear.weapon;
    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("dojo_terrace")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">东侧 · 试剑坪</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">择取演武科目 · 危招精练与无损试装</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前试剑佩剑</span><strong>${eqW ? `${escapeHtml(eqW.name)}${eqW.lvl ? ` +${eqW.lvl}` : ""}` : "青竹初剑"}</strong></div>
          <div class="wb-ledger-cell"><span>当前流派 / 剑阵</span><strong>${escapeHtml((SCHOOLS[game.school]?.name) || game.school)} · ${escapeHtml((SWORD_STANCES[arena.stanceIdx]?.name) || "游龙")}</strong></div>
          <div class="wb-ledger-cell"><span>说明</span><strong>试剑不耗寿元与灵丹，随时收剑回院</strong></div>
        </div>
        ${groups.map(gp => `
          <div style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:12px;color:#ffe89e;">${gp.title}</strong>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:8px;">
              ${gp.items.map(c => `
                <button type="button" class="wb-choice-card" data-launch-dojo-mode="${c.id}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong style="font-size:13px;color:${c.col};">${DOJO_MODE_META[c.id].name}</strong>
                    <span class="tag-chip done" style="font-size:9.5px;">${c.tag}</span>
                  </div>
                  <span style="font-size:11px;color:#b8d7d0;line-height:1.42;">${c.desc}</span>
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // ==================== 3F. MOUNTAIN GATE DEPARTURE HALL ====================
  function renderMountainGateModal() {
    const curRank = rankOf(game.realm);
    const nextIdx = Math.min(STAGES.length - 1, Math.max(0, curRank));
    const stg = STAGES[nextIdx] || STAGES[0];
    const whisper = typeof getSanctumPreDepartureWhisper === "function" ? getSanctumPreDepartureWhisper() : null;
    const maxCh = computeMaxGourdCharges(game);
    const om = currentOmen(game);
    const hasTower = curRank >= rankOf("qi");
    const hasSpire = curRank >= rankOf("nascent");

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("mountain_gate")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">北端 · 出征山门</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">整备检视 · 御剑重赴九州秘境</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂留洞府 ✕</button>
        </div>
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>气血 / 仙葫</span><strong>满状态 · ${(game.gourd && game.gourd.charges) || maxCh}/${maxCh} 缕</strong></div>
          <div class="wb-ledger-cell"><span>当下天象</span><strong>${escapeHtml(om.name)}（${escapeHtml(om.short)}）</strong></div>
          <div class="wb-ledger-cell"><span>故人行前加持</span><strong>${game.shenSortieBuff ? escapeHtml(game.shenSortieBuff.label.slice(0, 10)) : game.luDoctrine ? escapeHtml(game.luDoctrine.title) : "可赴故人廊领受"}</strong></div>
        </div>
        ${whisper ? `<div class="jade-card" style="padding:9px 12px;font-size:11.5px;color:#d6eee8;border-color:rgba(112,255,230,0.42);"><strong style="color:#ffe89e;">【${escapeHtml(whisper.tag)}】</strong>${escapeHtml(whisper.text)}</div>` : ""}

        <div style="font-size:12px;color:#ffe89e;font-weight:700;">六卷秘境直达（点击即可御剑出征）</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
          ${STAGES.map((st, idx) => {
            const unlocked = curRank >= rankOf(st.min || "mortal");
            const stars = (game.stageStars && game.stageStars[idx]) || 0;
            const isRec = idx === nextIdx;
            return `<button type="button" class="wb-choice-card ${isRec ? "active" : ""}" data-action="wb-depart-now" data-stage-idx="${idx}" ${!unlocked ? "disabled" : ""}>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <strong style="font-size:12.5px;color:${unlocked ? "#ffe89e" : "#7a9590"};">${escapeHtml(st.name)}</strong>
                <span class="tag-chip ${stars >= 3 ? "mythic" : unlocked ? "done" : ""}" style="font-size:9.5px;">${!unlocked ? `需${REALMS[st.min].name}期` : stars > 0 ? `★${stars}/3` : isRec ? "推荐" : "已通"}</span>
              </div>
              <span style="font-size:10px;color:#b8d7d0;">${escapeHtml(st.sub || st.desc || "五层秘境星图历练")}</span>
            </button>`;
          }).join("")}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${hasTower ? `<button type="button" class="btn-jade" style="padding:6px 12px;font-size:11.5px;" data-action="wb-enter-tower">锁妖古塔 (第 ${num(game.towerFloor, 1)} 层)</button>` : ""}
            ${hasSpire ? `<button type="button" class="btn-ghost" style="padding:6px 12px;font-size:11.5px;" data-action="open-spire">太虚登仙台</button>` : ""}
            <button type="button" class="btn-ghost" style="padding:6px 12px;font-size:11.5px;" data-action="open-world-map">展开九州大舆图</button>
          </div>
          <button type="button" class="btn-gold" style="padding:7px 16px;font-size:12.5px;" data-action="wb-depart-now" data-stage-idx="${nextIdx}">直接出征 · ${escapeHtml(stg.name)}</button>
        </div>
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // ==================== 4. DUNGEON & PROLOGUE HELPER MODALS ====================
  function openPrologueRescueDialogue() {
    if (!game) return;
    playCutscene("prologue_rescue", (gift) => {
      if (typeof captureHeldKeysInto === "function" && cutscene.heldKeysUntilRelease) {
        captureHeldKeysInto(cutscene.heldKeysUntilRelease);
      }
      if (!game || arena.sanctumMode) return;
      if (gift === "help" || gift === "trade") {
        activatePedestalChoice(gift, { suppressToast: true });
        if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
        updateHud();
        if (typeof renderQuestTrackerHud === "function") renderQuestTrackerHud();
        if (typeof renderOnboardingCoach === "function") renderOnboardingCoach();
      } else {
        showToast("尚未定下破庙初缘，可随时点击沈清禾或下方入口继续叙话。");
        if (typeof renderBattleClearStrip === "function") renderBattleClearStrip();
      }
    });
  }

  function openBloodAltarConfirmModal(pr) {
    if (!game || !pr) return;
    const curHp = Math.max(0, Math.round(game.hp || 0));
    const costHp = Math.max(1, Math.round(curHp * 0.25));
    const remHp = curHp - costHp;
    const safe = remHp >= 10;
    const swordCapped = (game.bonusSwords || 0) >= 3 || (typeof getSwordCount === "function" && getSwordCount(game) >= 10);
    const rewardLabel = swordCapped ? "【血煞剑狂】本趟爆剑伤害 +32%" : "本命环身飞剑 +2 柄";
    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">险境抉择 · 血祭剑坛</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:#ffb4ae;margin-top:3px;">心魔血剑坛 · 择一道途问剑</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂离剑坛 ✕</button>
        </div>
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前气血</span><strong>${curHp}</strong></div>
          <div class="wb-ledger-cell"><span>燃血祭剑代价</span><strong style="color:#ffb4ae;">-${costHp} 气血（余 ${Math.max(0, remHp)}）</strong></div>
          <div class="wb-ledger-cell"><span>剑坛机缘</span><strong style="color:#70ffe6;">${rewardLabel}</strong></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
          <div class="jade-card" style="padding:11px;gap:6px;border-color:rgba(255,130,130,0.45);">
            <strong style="color:#ffb4ae;font-family:var(--font-serif);font-size:15px;">其一 · 燃血祭剑</strong>
            <div style="font-size:11.5px;color:#d6eee8;line-height:1.5;">立刻损耗 25% 当前气血（-${costHp}），直接获得【${rewardLabel}】，无需开战。</div>
            ${!safe ? `<div style="font-size:11px;color:#ff8a8a;">当前气血过低，强行燃血将危及性命。</div>` : ""}
            <button type="button" class="btn-gold" data-confirm-blood-altar="${escapeHtml(pr.id)}" ${safe ? "" : "disabled"}>确认血祭 (-${costHp} 血)</button>
          </div>
          <div class="jade-card" style="padding:11px;gap:6px;border-color:rgba(112,255,230,0.45);">
            <strong style="color:#70ffe6;font-family:var(--font-serif);font-size:15px;">其二 · 拔剑试炼</strong>
            <div style="font-size:11.5px;color:#d6eee8;line-height:1.5;">无损气血！唤醒【血坛剑影护法】限时 22 秒死斗，斩破后同获【${rewardLabel}】并额外得剑意原石与灵石！</div>
            <button type="button" class="btn-jade" data-blood-altar-trial="${escapeHtml(pr.id)}">拔剑死斗 (22秒试炼)</button>
          </div>
        </div>
      </div>
    `, true, { kind: "blood_altar_confirm" });
  }

  function openFieldMerchantRoomModal(pr) {
    if (!game) return;
    if (pr && pr.id) arena.activeMerchantPropId = pr.id;
    const mProp = pr || (arena.props || []).find(p => p && p.id === arena.activeMerchantPropId) || (arena.props || []).find(p => p && p.kind === "field_merchant_stall") || null;
    if (mProp && !mProp.specialStock) {
      mProp.specialStock = {
        gear: rollGearItem(arena.stageIdx || 0, Math.min(4, 2 + Math.floor((arena.stageIdx || 0) / 2))),
        gearBought: false,
        boonBought: false,
        wildBrewDone: false
      };
    }
    const sp = mProp ? mProp.specialStock : null;
    const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
    const healPrice = Math.round(28 * fairDisc);
    const herbPrice = Math.round(18 * fairDisc);
    const fullHealPrice = Math.round(35 * fairDisc);
    const spGearPrice = Math.round((75 + (arena.stageIdx || 0) * 22) * fairDisc);
    const spBoonPrice = Math.round((68 + (arena.stageIdx || 0) * 18) * fairDisc);
    const herbs = Math.floor(num(game.inventory.herb, 0));
    const cores = Math.floor(num(game.inventory.core, 0));
    const canWildTiger = cores >= 1 || herbs >= 3;
    const junkItems = (game.gearBag || []).filter(it => it && (it.rarity || 0) <= 2);
    const junkStones = junkItems.reduce((acc, it) => acc + 12 + (it.rarity || 0) * 10, 0);
    const rarCol = sp && sp.gear && RARITIES[sp.gear.rarity] ? RARITIES[sp.gear.rarity].color : "#ffe28a";

    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">秘境行商 · 商旅野炼</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:var(--gold-bright);margin-top:3px;">云游灵商摊（当前灵石：${num(game.stones)}）</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">离开商摊 ✕</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:8px;">
          <div class="jade-card" style="padding:10px;gap:5px;">
            <strong style="color:#ffe89e;">回春丹 ×1</strong>
            <div style="font-size:11px;color:#b8d7d0;">战中应急回血（持有 ${Math.floor(num(game.inventory.healing_pill, 0))}）</div>
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="healing_pill" data-price="${healPrice}" ${(game.stones || 0) < healPrice ? "disabled" : ""}>购入 (${healPrice} 石)</button>
          </div>
          <div class="jade-card" style="padding:10px;gap:5px;">
            <strong style="color:#ffe89e;">凝气草 ×2</strong>
            <div style="font-size:11px;color:#b8d7d0;">炼丹与野炼基料（持有 ${herbs}）</div>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="herb2" data-price="${herbPrice}" ${(game.stones || 0) < herbPrice ? "disabled" : ""}>购入 (${herbPrice} 石)</button>
          </div>
          <div class="jade-card" style="padding:10px;gap:5px;">
            <strong style="color:#80ffea;">行商疗脉药汤</strong>
            <div style="font-size:11px;color:#b8d7d0;">立即回满气血与剑元，续战无忧</div>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="full_heal" data-price="${fullHealPrice}" ${(game.stones || 0) < fullHealPrice ? "disabled" : ""}>饮汤回满 (${fullHealPrice} 石)</button>
          </div>
          ${sp && sp.gear ? `
          <div class="jade-card" style="padding:10px;gap:5px;border-color:${rarCol};">
            <strong style="color:${rarCol};">奇货 · ${escapeHtml(sp.gear.name)}</strong>
            <div style="font-size:11px;color:#d6eee8;">${escapeHtml(typeof formatGearStats === "function" ? formatGearStats(sp.gear) : "高品阶秘境仙装")}</div>
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="special_gear" data-price="${spGearPrice}" ${(sp.gearBought || (game.stones || 0) < spGearPrice) ? "disabled" : ""}>${sp.gearBought ? "已售罄" : `买下奇货 (${spGearPrice} 石)`}</button>
          </div>` : ""}
          ${sp ? `
          <div class="jade-card" style="padding:10px;gap:5px;border-color:rgba(199,168,255,0.5);">
            <strong style="color:#e2c6ff;">太虚悟道残卷</strong>
            <div style="font-size:11px;color:#b8d7d0;">立刻开启一次【秘境道韵三选一】或二阶极意升阶</div>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="special_boon" data-price="${spBoonPrice}" ${(sp.boonBought || (game.stones || 0) < spBoonPrice) ? "disabled" : ""}>${sp.boonBought ? "已研读" : `请购参悟 (${spBoonPrice} 石)`}</button>
          </div>` : ""}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:4px;">
          <div class="jade-card" style="padding:10px;gap:6px;border-color:rgba(112,255,230,0.4);">
            <strong style="color:#70ffe6;">战地小丹炉（本摊限炼 1 次）</strong>
            <div style="font-size:11px;color:#b8d7d0;">可借行商余火野炼【回春丹×2】或【虎狼剑威散（对首领伤+18% · 破势+20%）】</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-jade" style="padding:5px 9px;font-size:11px;" data-field-shop-buy="wild_heal_pill" data-price="0" ${(sp && sp.wildBrewDone) || herbs < 2 ? "disabled" : ""}>${sp && sp.wildBrewDone ? "余火已熄" : "野炼回春丹 (耗草×2)"}</button>
              <button type="button" class="btn-gold" style="padding:5px 9px;font-size:11px;" data-field-shop-buy="wild_tiger_elixir" data-price="0" ${(sp && sp.wildBrewDone) || arena.fieldTigerElixir || !canWildTiger ? "disabled" : ""}>${arena.fieldTigerElixir ? "已服剑威散" : (sp && sp.wildBrewDone ? "余火已熄" : (cores >= 1 ? "炼虎狼散 (耗妖核×1)" : "炼虎狼散 (耗草×3)"))}</button>
            </div>
          </div>
          <div class="jade-card" style="padding:10px;gap:6px;border-color:rgba(255,226,138,0.4);">
            <strong style="color:#ffe89e;">行囊一键清包 · 仙装熔石</strong>
            <div style="font-size:11px;color:#b8d7d0;">可熔炼行囊内 <b>${junkItems.length}</b> 件蓝/绿/白冗余仙装，换取 <b>+${junkStones} 灵石</b></div>
            <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="sell_junk_gear" data-price="0" ${junkItems.length === 0 ? "disabled" : ""}>${junkItems.length ? `一键熔石 (+${junkStones} 灵石)` : "行囊无低品冗余仙装"}</button>
          </div>
        </div>
      </div>
    `, true, { kind: "field_merchant" });
  }

  function openSpiritSpringChoiceModal(pr) {
    if (!game || !pr) return;
    const st = getCombatStats(game);
    const maxGourdNow = (game.gourd ? game.gourd.maxCharges : 5) + (arena.bonusGourdCap || 0);
    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">灵泉造化 · 三择其一</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:#80ffea;margin-top:3px;">太初灵泉 · 择一修行机缘</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂缓离开 ✕</button>
        </div>
        <div style="font-size:12px;color:#b8d7d0;">清冽泉气自灵脉涌出，当前气血 ${Math.round(game.hp)}/${st.maxHp} · 仙葫余量 ${game.gourd ? game.gourd.charges : 0}/${maxGourdNow}。</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:9px;">
          <div class="jade-card" style="padding:11px;gap:6px;border-color:rgba(112,255,230,0.5);">
            <strong style="color:#80ffea;font-family:var(--font-serif);font-size:15px;">一 · 清泉洗髓</strong>
            <div style="font-size:11.5px;color:#d6eee8;line-height:1.5;">回满气血、剑元、仙葫与 100% 剑意，并永久提升剑道攻击 +8！</div>
            <button type="button" class="btn-jade" data-spring-choice="cleanse" data-spring-id="${escapeHtml(pr.id)}">踏泉洗髓</button>
          </div>
          <div class="jade-card" style="padding:11px;gap:6px;border-color:rgba(255,226,138,0.55);">
            <strong style="color:#ffe28a;font-family:var(--font-serif);font-size:15px;">二 · 灵泉淬韵</strong>
            <div style="font-size:11.5px;color:#d6eee8;line-height:1.5;">回复 60% 气血与剑元，并立刻升阶一道已有道韵至【极意 II】（或领悟新道韵）！</div>
            <button type="button" class="btn-gold" data-spring-choice="temper_boon" data-spring-id="${escapeHtml(pr.id)}">引泉淬韵</button>
          </div>
          <div class="jade-card" style="padding:11px;gap:6px;border-color:rgba(199,168,255,0.5);">
            <strong style="color:#d6b8ff;font-family:var(--font-serif);font-size:15px;">三 · 凝露封葫</strong>
            <div style="font-size:11.5px;color:#d6eee8;line-height:1.5;">回满气血与剑元，本趟秘境仙葫容量上限 +1 且灌满，并获 18 秒剑暴增幅！</div>
            <button type="button" class="btn-jade" data-spring-choice="bottle_gourd" data-spring-id="${escapeHtml(pr.id)}">凝露封葫</button>
          </div>
        </div>
      </div>
    `, true, { kind: "spirit_spring_choice" });
  }

  function openReturnSanctumConfirmModal() {
    if (!game) return;
    const isActiveDungeon = Boolean(arena && arena.dungeonMap && !arena.sanctumMode && !arena.towerMode && !arena.stageClearDeparture);
    if (!isActiveDungeon) {
      if (game.prologueStage === "await_depart") game.prologueStage = "departed";
      enterSanctumHub();
      return;
    }
    const boonCnt = Array.isArray(arena.runBoons) ? arena.runBoons.length : 0;
    const layerIdx = (arena.dungeonMap && arena.dungeonMap.nodes && arena.dungeonMap.nodes[arena.dungeonMap.currentNodeId])
      ? (arena.dungeonMap.nodes[arena.dungeonMap.currentNodeId].layer + 1) : 1;
    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">归程确认</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:var(--gold-bright);margin-top:3px;">现在御剑返回听雨洞府？</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">留守秘境 ✕</button>
        </div>
        <div class="jade-card" style="padding:10px 12px;font-size:12px;color:#d6eee8;line-height:1.6;">
          已拾取的全部仙装、灵石、灵材与修为均会完整带回洞府；但当前正在进行的第 ${layerIdx}/5 层星图路线${boonCnt > 0 ? `与 ${boonCnt} 项本趟临时道韵` : ""}将被重置，下次需自山门重新入图。
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn-ghost" data-modal-close="1">继续当前秘境</button>
          <button type="button" class="btn-gold" data-action="confirm-return-sanctum">确认返回听雨洞府</button>
        </div>
      </div>
    `, true, { kind: "return_sanctum_confirm" });
  }

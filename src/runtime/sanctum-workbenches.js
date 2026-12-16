  // ==================== V7.1 SANCTUM DEEP WORKBENCHES, UNIFIED LOOT TRIAGE & DOJO TRIAL ====================
  let v6LootTriageTab = "new";         // "new" | "bag" | "pills" | "pending"
  let v6LootSelectedUid = null;
  let v6LootTransferToggle = false;    // Default OFF: honest non-transferred stat comparison
  let v6ShortageReturnCtx = null;      // { zone, tab, matId }
  let v6GourdHoverSoakId = null;
  let v6ActiveFriendsNpcId = "shen";
  let v6ActiveFriendsSubView = "main"; // "main" | "shen_apoth" | "lu_strategy" | "yan_mirror"
  let v6ActiveSpiritEyeTab = "meditate"; // "meditate" | "build" | "pet_soul"
  let v6ActiveExpNodeId = "qinglan";
  let v6RelicUseCoreToggle = true;
  let v6CurrentWorkbench = null;       // { zone, tab }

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
    bar.hidden = false;
    bar.innerHTML = `
      <span class="tag-chip done">试剑坪 · ${escapeHtml(modeSpec.name)}</span>
      ${hasTrial ? `<span class="tag-chip mythic">试装中：${escapeHtml(arena.dojoTrialGear.name)}</span>` : ""}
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

    const cv = document.getElementById("fx-canvas");
    const w = (cv && cv.width) || 1440, h = (cv && cv.height) || 900;
    const pStart = clampToPlaza(w * 0.42, h * 0.56, w, h);
    arena.player.x = pStart.x; arena.player.y = pStart.y; arena.player.facing = 1;
    arena.props = [];
    arena.enemies = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.dojoSession = createFreshDojoSession(arena.dojoMode);
    spawnDojoDummy(arena.dojoMode);

    if (opts.spawnWaterPool || (game.gourd && Array.isArray(game.gourd.soaks) && game.gourd.soaks.includes("thunder_ginseng") && opts.forGourd)) {
      const wp = clampToPlaza(w * 0.54, h * 0.58, w, h);
      arena.waterPools.push({ x: wp.x, y: wp.y, r: 84, electroTimer: 0, frozenTimer: 0, tickCd: 0 });
    }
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

  // ==================== 3. SIX SANCTUM SPATIAL ZONE WORKBENCHES ====================
  function renderSanctumZoneSwitcher(activeKey) {
    if (!arena || !arena.sanctumMode) return "";
    const pendingCnt = (Array.isArray(game?.pendingRewards) ? game.pendingRewards.length : 0) +
      ((typeof pendingCompareQueue !== "undefined" && Array.isArray(pendingCompareQueue))
        ? pendingCompareQueue.filter(it => game?.gearBag && game.gearBag.includes(it)).length
        : 0);
    const items = [
      { key: "spirit_eye", label: "聚气灵眼", attr: `data-sanctum-zone="spirit_eye"` },
      { key: "craft_wing", label: "百工院", attr: `data-sanctum-zone="craft_wing"` },
      { key: "council_hall", label: "议事堂", attr: `data-sanctum-zone="council_hall"` },
      { key: "friends_veranda", label: "故人廊", attr: `data-sanctum-zone="friends_veranda"` },
      { key: "dojo_terrace", label: "试剑坪", attr: `data-sanctum-zone="dojo_terrace"` },
      { key: "loot_triage", label: pendingCnt > 0 ? `行囊(${pendingCnt})` : "行囊", attr: `data-action="open-loot-triage"` },
      { key: "mountain_gate", label: "出征山门", attr: `data-sanctum-zone="mountain_gate"` }
    ];
    return `<nav class="wb-zone-switcher" aria-label="洞府各殿快速切换">
      ${items.map(it => `<button type="button" class="wb-zone-pill ${activeKey === it.key ? "active" : ""}" ${it.attr}>${it.label}</button>`).join("")}
    </nav>`;
  }

  function openSanctumWorkbench(zoneKey, subTab = null) {
    if (!game) return;
    if (!guardNotInTribulation("洞府设施")) return;
    closeDrawer();
    const z = zoneKey || "spirit_eye";
    v6CurrentWorkbench = { zone: z, tab: subTab };
    if (z === "spirit_eye") { renderSpiritEyeWorkbench(subTab || v6ActiveSpiritEyeTab); return; }
    if (z === "craft_wing") { renderCraftWingWorkbench(subTab || game.sanctumLastCraftTab || "alchemy"); return; }
    if (z === "council_hall") { renderCouncilHallWorkbench(subTab || game.sanctumLastCouncilTab || "scripture"); return; }
    if (z === "friends_veranda") {
      if (subTab && hasOwn(NPC_META, subTab)) {
        v6ActiveFriendsNpcId = subTab;
        v6ActiveFriendsSubView = "main";
      }
      renderFriendsVerandaWorkbench(v6ActiveFriendsNpcId);
      return;
    }
    if (z === "dojo_terrace") { renderDojoPickerModal(); return; }
    if (z === "mountain_gate") { renderMountainGateModal(); return; }
    renderSpiritEyeWorkbench();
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
      bodyHtml = `
        <div class="wb-canvas-card">
          <canvas id="wb-spirit-eye-canvas" width="600" height="218" style="width:100%;height:auto;display:block;cursor:pointer;"></canvas>
        </div>

        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前境界与修为</span><strong id="wb-eye-xp-val">${r.name} · ${curXp} / ${cap || "圆满"}</strong></div>
          <div class="wb-ledger-cell"><span>灵眼吐纳增速</span><strong>×${(1.85 * sb.medMult).toFixed(2)}（每 0.6s +${xpStep} 修为）</strong></div>
          <div class="wb-ledger-cell"><span>满修为预估耗寿</span><strong>${remXp > 0 ? `约 ${estMonths} 月（${lfPrev.before.curYears}→${lfPrev.after.curYears}/${lfPrev.after.maxYears} 载）` : "修为已满，可直接渡劫"}</strong></div>
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(112,255,230,0.42);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:13px;color:#70ffe6;">三息引气周天 · 亲手行气</strong>
              <span class="tag-chip done">3 息契合最高 1.55× 修为</span>
            </div>
            <div id="wb-breath-msg" style="font-size:11.5px;color:#d6eee8;line-height:1.5;">${escapeHtml(bState.lastMsg)}</div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:auto;">
              <button type="button" id="btn-wb-breath-act" class="btn-gold" style="padding:6px 14px;font-size:12px;" data-action="wb-spirit-breath">${bState.active ? `凝神落印（第 ${bState.count + 1}/3 息）` : "三息引气周天 (耗1月寿)"}</button>
              <button type="button" class="btn-jade" style="padding:6px 12px;font-size:12px;" data-action="wb-start-meditate">盘膝持续吐纳 (B)</button>
            </div>
          </div>

          <div class="jade-card" style="padding:11px 13px;gap:7px;">
            <strong style="font-size:13px;color:#ffe89e;">渡劫筹备三印检视</strong>
            <div class="wb-check-list">
              <div class="wb-check-row ${cap > 0 && curXp >= cap ? "ok" : ""}">
                <span>① 修为圆满线</span>
                <b>${cap === 0 ? "已飞升真仙" : curXp >= cap ? "✓ 已圆满" : `尚差 ${remXp} 修为`}</b>
              </div>
              <div class="wb-check-row ${!bossGate || !bossGate.locked ? "ok" : ""}">
                <span>② 破境首领关隘</span>
                <b>${!bossGate || !bossGate.locked ? "✓ 关隘已通" : escapeHtml(bossGate.reason || "需先击败当前卷首领")}</b>
              </div>
              ${nextPillSpec ? `
                <div class="wb-check-row ${nextPillCnt > 0 ? "ok" : ""}">
                  <span>③ 护劫丹【${escapeHtml(nextPillSpec.name)}】</span>
                  <b>${nextPillCnt > 0 ? `✓ 已备 ×${nextPillCnt}（渡劫+3层丹障）` : `<button type="button" class="mat-source-chip" data-craft-wing-tab="alchemy">赴丹鼎炼制</button>`}</b>
                </div>
              ` : ""}
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:2px;">
              <span style="font-size:10.5px;color:#9fc4bd;">持续吐纳目标：</span>
              <button type="button" class="wb-tab-btn ${goalMode === "next_breakthrough" ? "active" : ""}" style="padding:3px 8px;font-size:10.5px;" data-med-goal="next_breakthrough">至突破线</button>
              <button type="button" class="wb-tab-btn ${goalMode === "target_xp" ? "active" : ""}" style="padding:3px 8px;font-size:10.5px;" data-med-goal="target_xp">+25% 停</button>
              <button type="button" class="wb-tab-btn ${goalMode === "free" ? "active" : ""}" style="padding:3px 8px;font-size:10.5px;" data-med-goal="free">自由</button>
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
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px;">
                    <span style="color:#9fc4bd;">血脉择技：</span>
                    ${sk3 ? `<span class="tag-chip done">Lv.3 ${escapeHtml(sk3.name)}</span>` : petLv >= 3 ? `<button type="button" class="btn-gold" style="padding:3px 9px;font-size:10.5px;" data-open-pet-skill-tier="3">择 Lv.3 化形灵技</button>` : `<span class="tag-chip">Lv.3 解锁</span>`}
                    ${sk5 ? `<span class="tag-chip mythic">Lv.5 ${escapeHtml(sk5.name)}</span>` : petLv >= 5 ? `<button type="button" class="btn-gold" style="padding:3px 9px;font-size:10.5px;" data-open-pet-skill-tier="5">择 Lv.5 化境神通</button>` : `<span class="tag-chip">Lv.5 解锁</span>`}
                  </div>
                </div>
              ` : ""}
            `}
          </div>

          <div class="jade-card" style="padding:11px 13px;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:13.5px;color:#c7a6ff;">太虚镇妖魂印（C 键化身破招）</strong>
              <span class="tag-chip ${foundUnlocked ? "done" : ""}">${foundUnlocked ? "筑基已启" : "筑基期解封"}</span>
            </div>
            <div style="font-size:11px;color:#b8d7d0;line-height:1.5;">
              施放可无缝取消招式后摇，并联动水洼/火域/寒潭触发五行核爆。击败对应秘境首领自动觉醒，或耗 80 灵石在洞府直接炼化。
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${Object.values(SOUL_SPIRITS).map(sp => {
                const unlocked = (game.unlockedSouls || []).includes(sp.id);
                const eq = game.equippedSoul === sp.id;
                return `<div class="jade-card" style="padding:7px 9px;flex-direction:row;justify-content:space-between;align-items:center;gap:8px;border-color:${eq ? "rgba(112,255,230,0.62)" : "rgba(216,179,106,0.22)"};">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <img src="${ART[sp.art]}" alt="${sp.shortLbl}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex-shrink:0;" />
                    <div style="min-width:0;">
                      <strong style="font-size:12px;color:${eq ? "#70ffe6" : "#ffe89e"};">${escapeHtml(sp.name)}</strong>
                      <div style="font-size:10px;color:#b2d4ce;line-height:1.35;">${escapeHtml(sp.desc)}</div>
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

  // ==================== 3B. BAIGONG COURTYARD: ALCHEMY / TAIXU THERMAL / FORGE / TIANGONG BLADE / GOURD / JADE ====================
  function renderCraftWingWorkbench(tab = "alchemy") {
    const activeTab = ["alchemy", "taixu_alchemy", "forge", "taixu_forge", "gourd", "jade"].includes(tab) ? tab : "alchemy";
    game.sanctumLastCraftTab = activeTab;
    v6CurrentWorkbench = { zone: "craft_wing", tab: activeTab };

    if (activeTab === "taixu_alchemy" || activeTab === "taixu_forge") {
      const craftMode = activeTab === "taixu_forge" ? "forge" : "alchemy";
      if (!craftMinigame.open || craftMinigame.mode !== craftMode) {
        resetTaixuCraftState(craftMode);
      }
    } else {
      craftMinigame.open = false;
      craftMinigame.thermalRunning = false;
      craftMinigame.heatHeld = false;
    }

    let bodyHtml = "";
    if (activeTab === "alchemy") {
      const cauldronLv = getSanctumLevel(game, "cauldron");
      const pf = typeof SanctumStage !== "undefined" ? SanctumStage.state.pillFurnace : { active: false, lastResult: "" };
      const dailyRecs = ["healing", "spirit", "longevity"].map(k => RECIPES[k]).filter(Boolean);
      const breakRecs = ["foundation", "golden", "nascent", "spirit_seed", "ascension"].map(k => RECIPES[k]).filter(Boolean);
      const renderRecipeCard = (rec) => {
        const outIt = ITEMS[rec.output] || { name: rec.name };
        const lockedCaul = rec.reqCauldronLv && cauldronLv < rec.reqCauldronLv;
        const lockedRealm = rec.min && rankOf(game.realm) < rankOf(rec.min);
        const locked = lockedCaul || lockedRealm;
        const bd = computeRecipeCostBreakdown(game, rec);
        const matTags = Object.entries(rec.inputs || {}).map(([mk, req]) => {
          const own = Math.floor(num(game.inventory[mk], 0));
          const lack = Math.max(0, req - own);
          return `<span class="tag-chip ${lack > 0 ? "" : "done"}">${(ITEMS[mk] && ITEMS[mk].name) || mk} ${own}/${req}</span>${lack > 0 ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="${mk}" data-wb-ret-zone="craft_wing" data-wb-ret-tab="alchemy">补料</button>` : ""}`;
        }).join(" ");
        return `<div class="jade-card" style="padding:10px 12px;gap:6px;opacity:${locked ? "0.72" : "1"};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div style="display:flex;align-items:center;gap:7px;">
              <img src="${ART[outIt.art || "item_healing_pill"]}" alt="${escapeHtml(outIt.name)}" style="width:26px;height:26px;object-fit:contain;" />
              <strong style="font-size:13px;color:var(--gold-bright);">${escapeHtml(outIt.name)}（持 ${Math.floor(num(game.inventory[rec.output], 0))}）</strong>
            </div>
            <span class="tag-chip ${locked ? "" : "done"}">${lockedCaul ? `需丹鼎 Lv.${rec.reqCauldronLv}` : lockedRealm ? `${REALMS[rec.min].name}期启` : `耗 ${rec.months || 3} 月`}</span>
          </div>
          <div style="font-size:10.5px;color:#b8dad4;line-height:1.4;">${escapeHtml(outIt.desc || "")}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">${matTags} <span class="tag-chip">总计 ${bd.totalStoneCost} 石</span></div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-wb-fire-craft="${rec.id}" ${locked ? "disabled" : ""}>亲手控火 (双丹)</button>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-wb-quick-craft="${rec.id}" ${locked ? "disabled" : ""}>稳成 ×1</button>
            <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" data-open-batch-craft="${rec.id}" ${locked ? "disabled" : ""}>批量</button>
          </div>
        </div>`;
      };

      const quickDrinkPills = ["healing_pill", "spirit_pill", "longevity_pill", "blood_fury_pill"].filter(id => Math.floor(num(game.inventory[id], 0)) > 0);
      bodyHtml = `
        ${pf.active ? `
          <div class="jade-card" style="padding:10px 12px;gap:8px;border-color:rgba(255,226,138,0.62);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:13px;color:#ffe28a;">紫微丹鼎 · 手动控火炼制【${escapeHtml(ITEMS[RECIPES[pf.recipeId].output].name)}】</strong>
              <button type="button" class="btn-gold" style="padding:6px 16px;font-size:12px;" data-action="wb-strike-pill-fire">凝火收丹 (点击轨道)</button>
            </div>
            <canvas id="wb-furnace-mini-canvas" width="560" height="118" style="width:100%;height:auto;border-radius:8px;cursor:pointer;"></canvas>
          </div>
        ` : pf.lastResult ? `
          <div class="jade-card" style="padding:8px 12px;font-size:11.5px;color:#80ffea;border-color:rgba(112,255,230,0.42);">${escapeHtml(pf.lastResult)}</div>
        ` : ""}

        <div style="font-size:11.5px;color:#ffe89e;font-weight:700;">日常疗伤与延寿丹方（紫微丹鼎 Lv.${cauldronLv}${cauldronLv >= 4 ? " · 控火成丹必附赠回春丹 ×1" : ""}）</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:8px;">
          ${dailyRecs.map(renderRecipeCard).join("")}
        </div>

        <div style="font-size:11.5px;color:#9de8dc;font-weight:700;margin-top:4px;">破境护劫丹方（渡劫携丹护脉 3 层，亦可直服涨修为）</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:8px;">
          ${breakRecs.map(renderRecipeCard).join("")}
        </div>

        ${quickDrinkPills.length > 0 ? `
          <div class="jade-card" style="padding:9px 12px;gap:6px;">
            <strong style="font-size:12px;color:#ffe89e;">丹架即服（无需切换抽屉）</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${quickDrinkPills.map(pid => `<button type="button" class="btn-jade" style="padding:5px 11px;font-size:11px;" data-wb-consume-pill="${pid}">服【${ITEMS[pid].name}】(持 ${Math.floor(num(game.inventory[pid], 0))})</button>`).join("")}
            </div>
          </div>
        ` : ""}
      `;
    } else if (activeTab === "taixu_alchemy" || activeTab === "taixu_forge") {
      bodyHtml = `<div id="taixu-craft-dynamic-body">${buildTaixuCraftStageHtml(activeTab === "taixu_forge" ? "forge" : "alchemy")}</div>`;
    } else if (activeTab === "forge") {
      const slots = [["weapon", "本命佩剑"], ["armor", "护身法衣"], ["ring", "乾坤灵佩"]];
      const coreCnt = Math.floor(num(game.inventory.core, 0));
      const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
      const forgeLv = getSanctumLevel(game, "sword_forge");
      const showFoundTier = rankOf(game.realm) >= rankOf("foundation");
      const showGoldTier = rankOf(game.realm) >= rankOf("golden");

      bodyHtml = `
        <div class="wb-split">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13px;color:var(--gold-bright);">仙装淬炼 · 词条定刻 · 紫气突破（剑炉 Lv.${forgeLv} · 省 ${(forgeLv - 1) * 10}%）</strong>
            </div>
            ${slots.map(([sl, lbl]) => {
              const eq = game.equippedGear && game.equippedGear[sl];
              const eqLvl = eq ? Math.max(0, Math.floor(num(eq.lvl, 0))) : 0;
              const eqRar = eq ? rarityNum(eq.rarity) : 0;
              const rarCol = (RARITIES[eqRar] || RARITIES[0]).color;
              // FIXED: pass (game, eq) in exact signature order!
              const cost = eq ? getGearEnhanceCost(game, eq) : 0;
              const effS = eq ? getV6EffectiveGearStats(eq, null) : null;
              return `<div class="jade-card" style="padding:10px 12px;gap:6px;border-color:${rarCol}55;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <img src="${ART[eq && hasOwn(ART, eq.art) ? eq.art : "icon_blade"]}" alt="${lbl}" style="width:32px;height:32px;object-fit:contain;" />
                    <div>
                      <strong style="font-size:12.5px;color:${rarCol};">${lbl}：${eq ? `${escapeHtml(eq.name)}${eqLvl > 0 ? ` +${eqLvl}` : ""}` : "未装备"}</strong>
                      ${effS ? `<div style="font-size:10.5px;color:#9de8dc;">攻${effS.atk} · 血${effS.hp} · 减${effS.dr}${effS.crit ? ` · 暴+${Math.round(effS.crit * 100)}%` : ""}${effS.bonusSword ? ` · 飞剑+${effS.bonusSword}` : ""}</div>` : ""}
                    </div>
                  </div>
                </div>
                ${eq ? getGearAffixDescHtml(eq) : ""}
                ${eq ? `
                  <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
                    <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-wb-enhance="${sl}" ${eqLvl >= 10 || (game.stones || 0) < cost ? "disabled" : ""}>${eqLvl >= 10 ? "已圆满 +10" : `淬炼 +${eqLvl + 1} (${cost} 石)`}</button>
                    <button type="button" class="btn-jade" style="padding:5px 9px;font-size:11px;" data-open-batch-enhance="${sl}" ${eqLvl >= 10 ? "disabled" : ""}>多阶淬炼</button>
                    ${showFoundTier ? `<button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" data-reforge-slot="${sl}">定向刻词条 (35石)</button>` : ""}
                    ${showGoldTier ? (eqRar >= 5 ? `<span class="tag-chip mythic">★紫气鸿蒙</span>` : `<button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;border-color:#ff9eff;color:#ffd6ff;" data-awaken-primordial="${sl}">紫气突破 (120石)</button>`) : ""}
                  </div>
                ` : ""}
              </div>`;
            }).join("")}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;color:var(--gold-bright);">本命法宝铸造与升星（E 键太虚剑域）</strong>
              <label style="display:flex;align-items:center;gap:5px;font-size:11px;color:#9de8dc;cursor:pointer;">
                <input type="checkbox" data-wb-relic-core-toggle="1" ${v6RelicUseCoreToggle ? "checked" : ""} />
                <span>妖核抵 30 石 (持 ${coreCnt})</span>
              </label>
            </div>
            ${Object.values(RELICS).map(rel => {
              const owned = (game.ownedRelics || []).includes(rel.id);
              const eq = game.loadout && game.loadout.relic === rel.id;
              const stars = owned ? Math.max(1, Math.floor(num(game.relicStars && game.relicStars[rel.id], 1))) : 0;
              const craftCost = Math.round(rel.stones * fairDisc);
              const temper = typeof getRelicTemperCost === "function" ? getRelicTemperCost(game, stars, v6RelicUseCoreToggle) : { finalStones: 85 + stars * 45, applyCore: false };
              return `<div class="jade-card" style="padding:9px 11px;gap:5px;border-color:${eq ? "rgba(112,255,230,0.65)" : "rgba(216,179,106,0.22)"};">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <img src="${ART[rel.art]}" alt="${rel.name}" style="width:30px;height:30px;object-fit:contain;" />
                    <div>
                      <strong style="font-size:12.5px;color:#ffe89e;">${escapeHtml(rel.name)}${owned ? ` ★${stars}/5` : ""}</strong>
                      <div style="font-size:10px;color:#80ffea;">主动技【${escapeHtml(rel.activeName)}】· 耗 ${rel.mp} 剑元</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:5px;">
                    <button type="button" class="${eq ? "btn-ghost" : "btn-jade"}" style="padding:4px 9px;font-size:11px;" data-wb-relic="${rel.id}">${eq ? "佩带中" : owned ? "换佩" : `铸造 (${craftCost}石)`}</button>
                    ${owned && stars < 5 ? `<button type="button" class="btn-gold" style="padding:4px 9px;font-size:11px;" data-wb-relic-star="${rel.id}" ${(game.stones || 0) < temper.finalStones ? "disabled" : ""}>升★ (${temper.finalStones}石${temper.applyCore ? "+1核" : ""})</button>` : ""}
                  </div>
                </div>
                <div style="font-size:10.5px;color:#d6eee8;line-height:1.4;">被动：${escapeHtml(rel.passive)}</div>
                <div style="font-size:10.5px;color:#9fc4bd;line-height:1.4;">${escapeHtml(rel.activeDesc)}</div>
              </div>`;
            }).join("")}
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

      bodyHtml = `
        <div class="wb-split">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="wb-canvas-card">
              <canvas id="wb-gourd-canvas" width="460" height="276" style="width:100%;height:auto;display:block;"></canvas>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between;align-items:center;">
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${(typeof GOURD_PRESETS !== "undefined" ? GOURD_PRESETS : []).map(pr => `
                  <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;" data-wb-gourd-preset="${pr.id}" title="${escapeHtml(pr.note)}">预设：${pr.name}</button>
                `).join("")}
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-action="wb-gourd-refill">免费满酿</button>
                <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-action="wb-gourd-trial">试剑坪试饮</button>
              </div>
            </div>
          </div>

          <div class="wb-step-pane">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;color:#ffe89e;">六味仙葫泡材（已浸 ${curSoaks.length}/${maxSoaks} 槽）</strong>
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
              ${willDrop ? `<div style="color:#ffb4ae;">槽满提示：若装入此味，将顶替最早槽位【${escapeHtml(willDrop.name)}】。</div>` : ""}
            </div>
          </div>
        </div>

        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:#ffe89e;">仙酿共鸣秘方（同时浸入两味互补泡材即可在实战饮葫激活！）</strong>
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
      const cost = currentOmen(game).id === "fair" ? 48 : 60;
      const rerolls = getSanctumLevel(game, "scripture_hall") >= 4 ? 1 : 0;
      const selIdx = (typeof SanctumStage !== "undefined" ? SanctumStage.state.jade.selectedIdx : 0) || 0;
      const selBoulder = (typeof JADE_BOULDER_TYPES !== "undefined" && JADE_BOULDER_TYPES[selIdx]) || { name: "青霄剑纹石", origin: "青云剑崖", veinDesc: "", tendency: "", veinCol: "#70ffe6" };

      bodyHtml = `
        <div class="wb-canvas-card">
          <canvas id="wb-jade-canvas" width="560" height="248" style="width:100%;height:auto;display:block;cursor:crosshair;"></canvas>
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:10px 12px;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="tag-chip ${allCollected ? "mythic" : "done"}">大道法则：${(game.laws || []).length} / ${Object.keys(DAO_LAWS).length}</span>
              <span class="tag-chip">已剖玉 ${num(game.jadeCuts)} 次</span>
            </div>
            <div id="wb-jade-selected-info">
              <strong style="color:${selBoulder.veinCol};font-size:13.5px;">当前选中：${selBoulder.name}（${selBoulder.origin}）</strong>
              <div style="font-size:11px;color:#d6eee8;margin-top:2px;">${selBoulder.veinDesc} · ${selBoulder.tendency}</div>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
              ${(typeof JADE_BOULDER_TYPES !== "undefined" ? JADE_BOULDER_TYPES : []).map((jb, i) => `
                <button type="button" class="wb-tab-btn ${selIdx === i ? "active" : ""}" style="padding:4px 10px;font-size:11px;" data-wb-pick-jade="${i}">${jb.name}</button>
              `).join("")}
            </div>
          </div>

          <div class="jade-card" style="padding:10px 12px;gap:7px;justify-content:space-between;">
            <div style="font-size:11px;color:#cbe2dc;line-height:1.55;">
              ① 移动鼠标以黄铜灵灯照透三枚原石，观其石脉灵晕；<br/>
              ② 在所选原石上<b>拖划剑痕</b>或点击下方按钮落剑剖髓（扣 <b>${cost} 灵石</b>${currentOmen(game).id === "fair" ? " · 仙市八折" : ""}并即刻存档，法则三选一将顺应石脉流派${rerolls > 0 ? "，藏经阁 Lv.4 享重掷" : ""}）。
            </div>
            <button type="button" class="btn-gold" style="padding:9px 16px;font-size:13px;" data-action="wb-cut-jade" ${allCollected || (game.stones || 0) < cost ? "disabled" : ""}>${allCollected ? "十五大道法则已全数参悟" : `落剑剖玉（消耗 ${cost} 灵石 · 持有 ${num(game.stones)}）`}</button>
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
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">丹鼎控火 · 太虚炼丹 · 剑炉法宝 · 实体手锻 · 仙葫共鸣 · 灵灯切玉</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "alchemy" ? "active" : ""}" data-craft-wing-tab="alchemy">紫微丹鼎</button>
          <button type="button" class="wb-tab-btn ${activeTab === "taixu_alchemy" ? "active" : ""}" data-craft-wing-tab="taixu_alchemy">太虚控温</button>
          <button type="button" class="wb-tab-btn ${activeTab === "forge" ? "active" : ""}" data-craft-wing-tab="forge">剑炉与法宝</button>
          <button type="button" class="wb-tab-btn ${activeTab === "taixu_forge" ? "active" : ""}" data-craft-wing-tab="taixu_forge">太虚手锻</button>
          <button type="button" class="wb-tab-btn ${activeTab === "gourd" ? "active" : ""}" data-craft-wing-tab="gourd">九转仙葫</button>
          <button type="button" class="wb-tab-btn ${activeTab === "jade" ? "active" : ""}" data-craft-wing-tab="jade">灵灯切玉</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: activeTab === "taixu_alchemy" || activeTab === "taixu_forge" ? "taixu_craft" : "sanctum_workbench" });

    if (activeTab === "taixu_alchemy" || activeTab === "taixu_forge") {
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

      const renderDraftCard = (slotKey, title) => {
        const d = drafts[slotKey];
        const stName = d && SWORD_STANCES.find(x => x.id === d.stance)?.name;
        return `<div class="jade-card" style="padding:10px 12px;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#ffe89e;">${title}</strong>
            <span class="tag-chip ${d ? "done" : ""}">${d ? (SCHOOLS[d.school] ? SCHOOLS[d.school].name : d.school) : "未录方案"}</span>
          </div>
          ${d ? `
            <div style="font-size:11px;color:#cfe6e0;line-height:1.5;">
              宗派：${escapeHtml((SCHOOLS[d.school] && SCHOOLS[d.school].name) || d.school)} · 剑阵：${escapeHtml(stName || d.stance)} · 器型：${escapeHtml((WEAPON_ARSENAL_SPECS[d.weaponForm || "sword"]?.short) || "剑")} · 法宝：${escapeHtml(d.relic && RELICS[d.relic] ? RELICS[d.relic].name : "无")}
            </div>
          ` : `<div style="font-size:11px;color:#8fb8b1;">可将当前宗派、功法槽、剑阵姿态、器型与法宝录入此册，方便双案秒切对照。</div>`}
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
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
      const retBanner = v6ShortageReturnCtx ? `
        <div class="jade-card" style="padding:8px 12px;flex-direction:row;justify-content:space-between;align-items:center;border-color:rgba(112,255,230,0.55);">
          <span style="font-size:11.5px;color:#80ffea;">缺料补齐追踪：正在补购【${escapeHtml((ITEMS[v6ShortageReturnCtx.matId] && ITEMS[v6ShortageReturnCtx.matId].name) || v6ShortageReturnCtx.matId)}】</span>
          <button type="button" class="btn-gold" style="padding:4px 10px;font-size:11px;" data-action="wb-return-from-shortage">购齐并返回原工坊</button>
        </div>
      ` : "";

      bodyHtml = `
        ${retBanner}

        <!-- Restored Karma Exclusive Pavilion / Black Market! -->
        <div class="jade-card" style="padding:10px 12px;gap:7px;border-color:${ks.mode === "demonic" ? "rgba(255,96,104,0.55)" : ks.mode === "righteous" ? "rgba(112,255,230,0.52)" : "rgba(216,179,106,0.34)"};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13px;color:${ks.color};">${ks.mode === "righteous" ? "太清仙珍阁 · 清虚正道特供（全场九折）" : ks.mode === "demonic" ? "赤渊魔道黑市 · 血煞禁货特供" : "云岚因果秘阁（正魔道心 ±25 解封专属奇珍）"}</strong>
            <span class="tag-chip ${ks.mode === "demonic" ? "mythic" : "done"}">${ks.label} · 灵石 ${num(game.stones)}</span>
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
                <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;margin-top:auto;" data-wb-buy-gear="${i}" ${(game.stones || 0) < p ? "disabled" : ""}>购入 (${p} 灵石)</button>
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
      const stoneFillPct = Math.min(100, Math.round(((ex.bankedStones || 0) / EXPEDITION_BANKED_STONES_CAP) * 100));

      if (!EXPEDITION_NODES.some(n => n.id === v6ActiveExpNodeId)) v6ActiveExpNodeId = EXPEDITION_NODES[0].id;
      const selNode = EXPEDITION_NODES.find(n => n.id === v6ActiveExpNodeId) || EXPEDITION_NODES[0];
      const selHeroId = (ex.assignments && ex.assignments[selNode.id]) || "";
      const selSyn = getExpeditionNodeStageSynergy(game, selNode.id);
      const selCyc = computeExpeditionNodeCycleStones(game, selNode);

      // Coordinates pinned directly onto the mountain ranges of `ui_workbench_council_map.webp`
      const mapCoords = {
        qinglan:  { left: "22%", top: "64%" },
        qingyun:  { left: "34%", top: "34%" },
        zhaoying: { left: "58%", top: "68%" },
        swordtomb:{ left: "76%", top: "54%" },
        jiuxiao:  { left: "55%", top: "26%" }
      };

      bodyHtml = `
        <div class="wb-split">
          <div class="wb-map-board">
            <img src="${ART.ui_workbench_council_map}" alt="九州灵脉舆图" />
            ${EXPEDITION_NODES.map(nd => {
              const coord = mapCoords[nd.id] || { left: "50%", top: "50%" };
              const hid = (ex.assignments && ex.assignments[nd.id]) || "";
              const hero = GARRISON_ROSTER.find(h => h.id === hid);
              const isSel = nd.id === selNode.id;
              const cyc = computeExpeditionNodeCycleStones(game, nd);
              return `<button type="button" class="wb-map-pin ${isSel ? "selected" : ""} ${hero ? "occupied" : ""}" style="left:${coord.left};top:${coord.top};" data-wb-exp-pin="${nd.id}">
                <span class="wb-pin-dot"></span>
                <span class="wb-pin-label">${escapeHtml(nd.name.replace(/·.*/, "").trim())}</span>
                <span class="wb-pin-sub">${hero ? `${escapeHtml(hero.name)} +${cyc}石` : "待驻防"}</span>
              </button>`;
            }).join("")}
            <div class="wb-map-footer">
              驻防 ${activeNodes.length}/5 灵脉 · 实产 <b>+${perCycleStones} 石 / ${EXPEDITION_YIELD_SEC}秒</b>（仅秘境交战推进 · 25% 共检星魄）
            </div>
          </div>

          <div class="wb-step-pane" style="justify-content:space-between;">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="wb-ledger" style="padding:8px 10px;">
                <div class="wb-ledger-cell"><span>待领基础</span><strong>${num(ex.bankedStones)} 石 · ${num(ex.bankedStars)} 星</strong></div>
                <div class="wb-ledger-cell"><span>折算入库</span><strong style="color:#70ffe6;">${claimStones} 石 · ${claimStars} 星</strong></div>
              </div>
              <div style="font-size:10.5px;color:#b8d7d0;">
                军资宝库仓容 (${num(ex.bankedStones)}/${EXPEDITION_BANKED_STONES_CAP} 灵石)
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

        <!-- Stylized Companion Dispatch Roster for the Selected Map Node (Zero Native <select>!) -->
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(112,255,230,0.42);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:14px;color:var(--gold-bright);">当前驻点：${escapeHtml(selNode.name)}</strong>
              <span class="tag-chip ${selSyn.tier === "full_star" ? "mythic" : selSyn.tier === "cleared" ? "done" : ""}" style="margin-left:6px;">${escapeHtml(selSyn.label)}</span>
              <span style="font-size:11px;color:#9de8dc;margin-left:8px;">每周期实产：<b>+${selCyc} 灵石</b>（基础 ${selNode.stoneRate} × 0.35 × 共鸣）</span>
            </div>
            ${selHeroId ? `<button type="button" class="btn-ghost" style="padding:4px 10px;font-size:11px;" data-recall-exp-node="${selNode.id}">撤回此点守将</button>` : ""}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:7px;">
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
                    <div style="font-size:10px;color:${!unlocked ? "#ff9e9b" : other ? "#ffd166" : "#9fc4bd"};">${!unlocked ? "尚未结缘" : isHere ? "✓ 镇守本脉" : other ? `调防自：${other.name.replace(/·.*/, "").trim()}` : `${h.role} · 空闲`}</div>
                  </div>
                </div>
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

    // Bespoke interactive sub-panels for Shen, Lu, Yan!
    let rightPaneHtml = "";
    if (v6ActiveFriendsSubView === "shen_apoth" && nid === "shen") {
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(112,255,230,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#70ffe6;">沈清禾 · 药庐分药案（择一药方调配）</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="font-size:11px;color:#c7ded8;">当前药囊：回春丹 ×${Math.floor(num(game.inventory.healing_pill, 0))} · 凝气草 ×${Math.floor(num(game.inventory.herb, 0))} · 晨曦灵露 ×${Math.floor(num(game.inventory.dew, 0))}（以下调方绝不扣减你的成品丹药）</div>
          ${(typeof SANCTUM_SHEN_PRESCRIPTIONS !== "undefined" ? SANCTUM_SHEN_PRESCRIPTIONS : []).map(rx => `
            <button type="button" class="wb-choice-card" data-wb-shen-rx="${rx.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:12px;color:${rx.color};">${rx.title}</strong>
                <span class="tag-chip done" style="font-size:9.5px;">${rx.tag}</span>
              </div>
              <div style="font-size:10.5px;color:#9fc4bd;">症候：${rx.ailment}</div>
              <div style="font-size:10.5px;color:#e0f4ef;line-height:1.42;">${rx.effect}</div>
            </button>
          `).join("")}
        </div>
      `;
    } else if (v6ActiveFriendsSubView === "lu_strategy" && nid === "lu") {
      const nextIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
      const stg = STAGES[nextIdx] || STAGES[0];
      const om = currentOmen(game);
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(255,226,138,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#ffe89e;">陆玄松 · 观星卜卦与行前择策</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="font-size:11px;color:#d6eee8;line-height:1.5;padding:7px 9px;border-radius:6px;background:rgba(5,14,21,0.72);">
            下一卷目标：<b>${escapeHtml(stg.name)}</b> · 当下天象：<b>【${escapeHtml(om.name)}】</b>（${escapeHtml(om.short)}）。<br/>
            择定一条行前策令记入出征山门，下次出征开场即刻应验！
          </div>
          ${(typeof SANCTUM_LU_DOCTRINES !== "undefined" ? SANCTUM_LU_DOCTRINES : []).map(doc => `
            <button type="button" class="wb-choice-card ${game.luDoctrine && game.luDoctrine.id === doc.id ? "active" : ""}" data-wb-lu-doc="${doc.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:12px;color:${doc.color};">${doc.title}</strong>
                <span class="tag-chip done" style="font-size:9.5px;">${doc.tag}</span>
              </div>
              <div style="font-size:10.5px;color:#d6eee8;line-height:1.42;">${doc.desc}</div>
            </button>
          `).join("")}
        </div>
      `;
    } else if (v6ActiveFriendsSubView === "yan_mirror" && nid === "yan") {
      const et = (arena && arena.encounterTelemetry) || {};
      const lastHit = Array.isArray(et.recentHits) && et.recentHits.length ? et.recentHits[et.recentHits.length - 1] : null;
      let recKind = "red";
      if (lastHit && lastHit.moveName) {
        if (/扫|地裂|下段/.test(lastHit.moveName)) recKind = "low";
        else if (/擒|抓|投/.test(lastHit.moveName)) recKind = "grab";
        else if (!lastHit.isHeavy) recKind = "gold";
      }
      const drills = [
        { kind: "gold", mode: "gold_parry", name: "金芒识破对拆", col: "#ffe28a", desc: "敌方金芒闪烁瞬间空格/右键迎击识破，打断连招。" },
        { kind: "red",  mode: "red_peril",  name: "红危太虚凝时", col: "#ff7979", desc: "红光扑杀抵近前极限侧闪，触发太虚凝时反打。" },
        { kind: "low",  mode: "low_sweep",  name: "青跃凌空踏波", col: "#70ffe6", desc: "青色裂地横扫瞬间按 Z 腾跃踩头破势。" },
        { kind: "grab", mode: "blade_clash",name: "紫擒拼刀破势", col: "#c7a6ff", desc: "妖敌蓄力擒拿瞬间右键迎击硬拼破防。" }
      ];
      rightPaneHtml = `
        <div class="jade-card" style="padding:11px 13px;gap:8px;border-color:rgba(199,166,255,0.52);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;color:#c7a6ff;">砚尘 · 古镜照心复盘台</strong>
            <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10.5px;" data-friend-subview="main">返回</button>
          </div>
          <div style="font-size:11px;color:#d6eee8;padding:7px 9px;border-radius:6px;background:rgba(5,14,21,0.72);">
            古镜映照近战实录：累计识破 <b>${num(et.parryCount, 0)} 次</b> · 最近受创招式：<b>${lastHit ? escapeHtml(lastHit.moveName || "重击") : "近期无受击（可任择四象危招演练）"}</b>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            ${drills.map(dr => `
              <button type="button" class="wb-choice-card ${recKind === dr.kind ? "active" : ""}" data-wb-yan-drill="${dr.kind}" data-wb-yan-mode="${dr.mode}">
                <strong style="font-size:12px;color:${dr.col};">${dr.name}${recKind === dr.kind ? " · 推荐" : ""}</strong>
                <span style="font-size:10px;color:#c7ded8;line-height:1.4;">${dr.desc}</span>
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
    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">险境抉择 · 血祭剑坛</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:#ffb4ae;margin-top:3px;">确认以气血祭剑？</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂不血祭 ✕</button>
        </div>
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前气血</span><strong>${curHp}</strong></div>
          <div class="wb-ledger-cell"><span>本次献祭代价</span><strong style="color:#ffb4ae;">-${costHp} 气血（余 ${Math.max(0, remHp)}）</strong></div>
          <div class="wb-ledger-cell"><span>永久剑道收益</span><strong style="color:#70ffe6;">本命环身飞剑 +2 柄</strong></div>
        </div>
        ${!safe ? `<div class="lifespan-preview-strip danger">气血过低，血祭将危及性命，请先疗伤后再择血祭。</div>` : ""}
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn-ghost" data-modal-close="1">放弃</button>
          <button type="button" class="btn-gold" data-confirm-blood-altar="${escapeHtml(pr.id)}" ${safe ? "" : "disabled"}>确认血祭 (-${costHp} 血)</button>
        </div>
      </div>
    `, true, { kind: "blood_altar_confirm" });
  }

  function openFieldMerchantRoomModal(pr) {
    if (!game) return;
    const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
    const healPrice = Math.round(28 * fairDisc);
    const herbPrice = Math.round(18 * fairDisc);
    const fullHealPrice = Math.round(35 * fairDisc);
    openModal(`
      <div class="wb-shell">
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">秘境行商 · 轻装补给</span>
            <h2 style="font-family:var(--font-serif);font-size:18px;color:var(--gold-bright);margin-top:3px;">云游灵商摊（当前灵石：${num(game.stones)}）</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">离开商摊 ✕</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">
          <div class="jade-card" style="padding:10px;gap:6px;">
            <strong style="color:#ffe89e;">回春丹 ×1</strong>
            <div style="font-size:11px;color:#b8d7d0;">战中应急回血（持有 ${Math.floor(num(game.inventory.healing_pill, 0))}）</div>
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="healing_pill" data-price="${healPrice}" ${(game.stones || 0) < healPrice ? "disabled" : ""}>购入 (${healPrice} 石)</button>
          </div>
          <div class="jade-card" style="padding:10px;gap:6px;">
            <strong style="color:#ffe89e;">凝气草 ×2</strong>
            <div style="font-size:11px;color:#b8d7d0;">回府炼丹基料（持有 ${Math.floor(num(game.inventory.herb, 0))}）</div>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="herb2" data-price="${herbPrice}" ${(game.stones || 0) < herbPrice ? "disabled" : ""}>购入 (${herbPrice} 石)</button>
          </div>
          <div class="jade-card" style="padding:10px;gap:6px;">
            <strong style="color:#80ffea;">行商疗脉药汤</strong>
            <div style="font-size:11px;color:#b8d7d0;">立即回满气血与剑元，续战无忧</div>
            <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-field-shop-buy="full_heal" data-price="${fullHealPrice}" ${(game.stones || 0) < fullHealPrice ? "disabled" : ""}>饮汤回满 (${fullHealPrice} 石)</button>
          </div>
        </div>
      </div>
    `, true, { kind: "field_merchant" });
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

  // ==================== V6.0 SANCTUM ARTISAN WORKBENCHES, UNIFIED LOOT TRIAGE & DOJO TRIAL ====================
  let v6LootTriageTab = "new";         // "new" | "bag" | "pending"
  let v6LootSelectedUid = null;
  let v6LootTransferToggle = false;    // Default OFF: honest non-transferred stat comparison
  let v6ShortageReturnCtx = null;      // { zone, tab, matId }
  let v6GourdHoverSoakId = null;
  let v6ActiveFriendsNpcId = "shen";
  let v6CurrentWorkbench = null;       // { zone, tab }

  const V6_COMPANION_PREF_MAT = {
    shen: { matId: "herb",  qty: 3, label: "凝气草 ×3" },
    pei:  { matId: "core",  qty: 2, label: "妖兽内核 ×2" },
    lu:   { matId: "dew",   qty: 3, label: "灵露 ×3" },
    yan:  { matId: "jade",  qty: 1, label: "地脉灵玉 ×1" }
  };

  function getV6EffectiveGearStats(it, transferFromEq = null) {
    if (!it) return { atk: 0, hp: 0, dr: 0, crit: 0, spd: 0, bonusSword: 0, power: 0, enh: 0 };
    const enh = transferFromEq ? Math.max(it.enhance || 0, transferFromEq.enhance || 0) : (it.enhance || 0);
    const mult = 1 + enh * 0.12;
    const atk = Math.round((it.atk || 0) * mult);
    const hp = Math.round((it.hp || 0) * mult);
    const dr = Math.round((it.dr || 0) * mult);
    const crit = it.crit || 0;
    const spd = it.spd || 0;
    const bonusSword = it.bonusSword || 0;
    const power = Math.round(atk * 2.2 + hp * 0.35 + dr * 3.8 + crit * 140 + spd * 110 + bonusSword * 24);
    return { atk, hp, dr, crit, spd, bonusSword, power, enh };
  }

  function formatDeltaChip(label, diff, suffix = "") {
    if (!diff) return `<span class="tag-chip">${label} 0</span>`;
    const sign = diff > 0 ? "+" : "";
    const cls = diff > 0 ? "done" : "";
    const col = diff > 0 ? "#70ffe6" : "#ffb4ae";
    return `<span class="tag-chip ${cls}" style="color:${col};">${label} ${sign}${diff}${suffix}</span>`;
  }

  // ==================== 1. UNIFIED LOOT TRIAGE & 24-SLOT BAG WORKBENCH ====================
  function openUnifiedLootTriageModal(tab = null, selectUid = null) {
    if (!game) return;
    closeDrawer();
    if (tab) v6LootTriageTab = tab;
    if (selectUid) v6LootSelectedUid = selectUid;

    const newUids = new Set((pendingCompareQueue || []).map(x => x && x.uid).filter(Boolean));
    const bagItems = Array.isArray(game.gearBag) ? game.gearBag.slice() : [];
    const newItems = bagItems.filter(it => newUids.has(it.uid));
    const pendingList = Array.isArray(game.pendingRewards) ? game.pendingRewards.slice() : [];

    // Default to non-empty sensible tab if current tab is empty
    if (v6LootTriageTab === "new" && !newItems.length) {
      v6LootTriageTab = pendingList.length ? "pending" : "bag";
    }

    const listItems = v6LootTriageTab === "new" ? newItems : bagItems;
    if (v6LootTriageTab !== "pending") {
      if (!v6LootSelectedUid || !listItems.some(x => x.uid === v6LootSelectedUid)) {
        v6LootSelectedUid = listItems.length ? listItems[0].uid : null;
      }
    }

    const selItem = v6LootSelectedUid ? bagItems.find(x => x.uid === v6LootSelectedUid) : null;
    const eqItem = selItem && game.equippedGear ? game.equippedGear[selItem.slot] : null;
    const canTransfer = Boolean(selItem && eqItem && (eqItem.enhance || 0) > (selItem.enhance || 0));
    const transferCost = canTransfer ? Math.max(15, (eqItem.enhance || 0) * 12) : 0;
    const useTransfer = Boolean(canTransfer && v6LootTransferToggle);

    const curS = getV6EffectiveGearStats(eqItem, null);
    const nextS = getV6EffectiveGearStats(selItem, useTransfer ? eqItem : null);
    const lowRarityList = bagItems.filter(it => rarityNum(it.rarity) <= 1 && !it.locked);
    const lowRarityStones = lowRarityList.reduce((s, it) => s + Math.max(5, Math.floor(num(it.sell, 10))), 0);

    const slotLabel = { weapon: "佩剑", armor: "法衣", ring: "灵佩" };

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
      const rarCol = (RARITIES[rarityNum(selItem.rarity)] || RARITIES[0]).color;
      rightPaneHtml = `
        <div class="jade-card" style="padding:12px;gap:9px;border-color:${rarCol};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <span class="tag-chip" style="border-color:${rarCol};color:${rarCol};">${slotLabel[selItem.slot] || "仙装"}${selItem.enhance ? ` +${selItem.enhance}` : ""}</span>
              <h3 style="font-family:var(--font-serif);font-size:16px;color:${rarCol};margin:4px 0 2px;">${escapeHtml(selItem.name)}</h3>
              <div style="font-size:11px;color:var(--text-sub);">当前在身：${eqItem ? `${escapeHtml(eqItem.name)}${eqItem.enhance ? ` +${eqItem.enhance}` : ""}` : "空槽（直接穿戴）"}</div>
            </div>
            <span class="tag-chip done">战力 ${nextS.power}</span>
          </div>

          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${formatDeltaChip("攻击", nextS.atk - curS.atk)}
            ${formatDeltaChip("气血", nextS.hp - curS.hp)}
            ${formatDeltaChip("减伤", nextS.dr - curS.dr)}
            ${nextS.crit !== curS.crit ? formatDeltaChip("暴击", Math.round((nextS.crit - curS.crit) * 100), "%") : ""}
            ${nextS.bonusSword !== curS.bonusSword ? formatDeltaChip("飞剑", nextS.bonusSword - curS.bonusSword, "柄") : ""}
          </div>

          <div style="font-size:11px;color:#cde4df;background:rgba(4,12,18,0.65);border:1px solid rgba(216,179,106,0.22);border-radius:8px;padding:7px 9px;">
            ${useTransfer
              ? `按【继承当前淬炼 +${eqItem.enhance}】口径对比（换装时将一并耗 ${transferCost} 灵石无损传承）。`
              : "默认按【不继承淬炼】真实即战差值对比，避免高强化旧装误判。"}
          </div>

          ${canTransfer ? `
            <label style="display:flex;align-items:center;gap:7px;font-size:11.5px;color:#ffe89e;cursor:pointer;">
              <input type="checkbox" id="chk-triage-transfer" data-triage-transfer-toggle="1" ${useTransfer ? "checked" : ""} />
              <span>同时继承旧装淬炼 +${eqItem.enhance}（需 ${transferCost} 灵石，当前持有 ${num(game.stones)}）</span>
            </label>
          ` : ""}

          <div style="display:flex;gap:7px;flex-wrap:wrap;">
            <button type="button" class="btn-gold" style="padding:7px 14px;font-size:12px;" data-triage-equip="${escapeHtml(selItem.uid)}" data-triage-transfer="${useTransfer ? "1" : "0"}">${useTransfer ? `换装并继承 (+${eqItem.enhance})` : "正式换装"}</button>
            ${arena && arena.sanctumMode ? `<button type="button" class="btn-jade" style="padding:7px 12px;font-size:12px;" data-triage-trial="${escapeHtml(selItem.uid)}">赴试剑坪试装</button>` : ""}
            <button type="button" class="btn-ghost" style="padding:7px 12px;font-size:12px;" data-triage-smelt="${escapeHtml(selItem.uid)}">熔炼 (+${Math.max(5, Math.floor(num(selItem.sell, 10)))} 灵石)</button>
          </div>
        </div>
      `;
    } else {
      rightPaneHtml = `<div class="jade-card" style="padding:18px;color:#9cc2ba;font-size:12px;">左侧暂无选中仙装。可通过历练斩妖、云岚商旅或战后藏匣获取新装备。</div>`;
    }

    openModal(`
      <div class="wb-shell">
        ${typeof renderSanctumZoneSwitcher === "function" ? renderSanctumZoneSwitcher("loot_triage") : ""}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">行囊整理 · 战获归置</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">储物行囊（${bagItems.length}/24）与战获整理台</h2>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${lowRarityList.length > 0 ? `<button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="triage-smelt-low">一键熔炼凡/灵品 (${lowRarityList.length}件 → +${lowRarityStones}石)</button>` : ""}
            <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
          </div>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "new" ? "active" : ""}" data-triage-tab="new">本趟新获 (${newItems.length})</button>
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "bag" ? "active" : ""}" data-triage-tab="bag">全部行囊 (${bagItems.length}/24)</button>
          <button type="button" class="wb-tab-btn ${v6LootTriageTab === "pending" ? "active" : ""}" data-triage-tab="pending">待安置奖励 (${pendingList.length})</button>
        </div>
        <div class="triage-grid">
          <div class="triage-list">
            ${v6LootTriageTab === "pending" ? `
              <div style="font-size:11.5px;color:#9cc2ba;padding:8px;">请在右侧逐项处理待安置奖励。</div>
            ` : listItems.length === 0 ? `
              <div style="font-size:11.5px;color:#9cc2ba;padding:12px;">当前分类为空。</div>
            ` : listItems.map(it => {
              const rCol = (RARITIES[rarityNum(it.rarity)] || RARITIES[0]).color;
              const isNew = newUids.has(it.uid);
              return `<button type="button" class="triage-item-btn ${it.uid === v6LootSelectedUid ? "selected" : ""}" data-triage-select="${escapeHtml(it.uid)}">
                <div>
                  <div style="font-size:12px;font-weight:700;color:${rCol};">${escapeHtml(it.name)}${it.enhance ? ` +${it.enhance}` : ""}</div>
                  <div style="font-size:10px;color:var(--text-sub);">${slotLabel[it.slot] || "仙装"} · 攻${it.atk || 0} 血${it.hp || 0} 减${it.dr || 0}</div>
                </div>
                <span class="tag-chip ${isNew ? "done" : ""}">${isNew ? "新获" : `售${Math.max(5, Math.floor(num(it.sell, 10)))}`}</span>
              </button>`;
            }).join("")}
          </div>
          <div>${rightPaneHtml}</div>
        </div>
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
    if (withTransfer && oldEq && (oldEq.enhance || 0) > (item.enhance || 0)) {
      const cost = Math.max(15, (oldEq.enhance || 0) * 12);
      if ((game.stones || 0) < cost) {
        showToast(`灵石不足（无损继承 +${oldEq.enhance} 需 ${cost} 灵石）`);
        return false;
      }
      game.stones -= cost;
      const oldEnh = oldEq.enhance || 0;
      oldEq.enhance = item.enhance || 0;
      item.enhance = oldEnh;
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
    showToast(`已换装【${item.name}】${withTransfer ? "（已无损继承淬炼）" : ""}`);
    saveGame();
    updateHud();
    if (typeof syncPendingRewardsBadge === "function") syncPendingRewardsBadge();
    openUnifiedLootTriageModal(v6LootTriageTab);
    return true;
  }

  function triageSmeltItem(uid) {
    if (!game || !uid) return false;
    if (!guardNotInTribulation("熔炼仙装")) return false;
    if (!guardNotPracticeMode("熔炼仙装")) return false;
    const idx = (game.gearBag || []).findIndex(x => x && x.uid === uid);
    if (idx < 0) return false;
    const it = game.gearBag[idx];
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

    // Optional temporary gear swap (never persisted unless player commits!)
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
    // Clear Sanctum rest props so training ring is 100% clean
    arena.props = [];
    arena.enemies = [];
    arena.waterPools = [];
    arena.fireZones = [];
    arena.dojoSession = createFreshDojoSession(arena.dojoMode);
    spawnDojoDummy(arena.dojoMode);

    // If testing Thunder Ginseng Gourd Soak, place a real conductive water pool!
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
    // Grant companion short-activity reward once per realm if Pei/Yan drill completed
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
    if (z === "spirit_eye") { renderSpiritEyeWorkbench(subTab); return; }
    if (z === "craft_wing") { renderCraftWingWorkbench(subTab || game.sanctumLastCraftTab || "alchemy"); return; }
    if (z === "council_hall") { renderCouncilHallWorkbench(subTab || game.sanctumLastCouncilTab || "scripture"); return; }
    if (z === "friends_veranda") { renderFriendsVerandaWorkbench(subTab || v6ActiveFriendsNpcId || "shen"); return; }
    if (z === "dojo_terrace") { renderDojoPickerModal(); return; }
    if (z === "mountain_gate") { renderMountainGateModal(); return; }
    renderSpiritEyeWorkbench();
  }

  // 3A. Spirit Eye: Goal-Based Meditation + 5-Building Construction Growth
  function renderSpiritEyeWorkbench(subTab = null) {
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

    const milestoneMap = {
      spirit_eye: "Lv.3 / Lv.5 仙葫满酿次数 +1，并逐阶点亮庭心灵脉水纹",
      cauldron: "Lv.2 破境丹 · Lv.3 延寿丹 · Lv.4 炼丹附赠回春丹 · Lv.5 满阶控火容错",
      sword_forge: "逐阶递减淬炼灵石消耗（如 Lv.1→Lv.2 首阶淬炼 25→23 灵石），Lv.4+ 开启洗炼词缀",
      scripture_hall: "逐阶放大宗门悬赏灵石/修为与远征收益；Lv.4 法则重掷 +1；Lv.5 悬赏额外妖核",
      guard_array: "Lv.3 增筑北护山剑塔与北坛阵基；Lv.5 灵脉满强与最高剑塔射速"
    };

    const enhanceLv0Cur = typeof getGearEnhanceCost === "function" ? getGearEnhanceCost(0, game) : 25;

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("spirit_eye")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">庭心 · 聚气灵眼</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">吐纳渡劫 · 听雨洞府营造（${pros.title} · 灵阶 ${pros.totalLv}/${pros.maxTotalLv}）</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>

        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前境界与修为</span><strong>${r.name} · ${curXp} / ${cap || "圆满"}</strong></div>
          <div class="wb-ledger-cell"><span>灵眼吐纳增速</span><strong>×${(1.85 * sb.medMult).toFixed(2)}（每 0.6s +${xpStep} 修为）</strong></div>
          <div class="wb-ledger-cell"><span>满修为预估耗寿</span><strong>${remXp > 0 ? `约 ${estMonths} 月（${lfPrev.before.curYears}→${lfPrev.after.curYears}/${lfPrev.after.maxYears} 载）` : "修为已满，可直接渡劫"}</strong></div>
        </div>

        <div class="jade-card" style="padding:10px 12px;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span style="font-size:11.5px;color:#cfe4df;">吐纳目标：</span>
              <button type="button" class="wb-tab-btn ${goalMode === "next_breakthrough" ? "active" : ""}" data-med-goal="next_breakthrough">至下一次突破线</button>
              <button type="button" class="wb-tab-btn ${goalMode === "target_xp" ? "active" : ""}" data-med-goal="target_xp">增修 +25% 停</button>
              <button type="button" class="wb-tab-btn ${goalMode === "free" ? "active" : ""}" data-med-goal="free">自由吐纳</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-jade" style="padding:6px 13px;font-size:12px;" data-action="wb-start-meditate">于灵眼开始吐纳 (B)</button>
              ${canTrib ? `<button type="button" class="btn-gold" style="padding:6px 14px;font-size:12px;" data-action="wb-open-tribulation">引动${r.name}大劫</button>` : ""}
            </div>
          </div>
          <div style="font-size:11px;color:#9dc6be;">寿元安全阈值保护已开启：吐纳将在跨越 90% / 95% / 100% 寿元红线前自动暂停，绝不意外耗尽寿元。</div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:9px;">
          ${SANCTUM_BUILDINGS.map(b => {
            const lv = lvMap[b.id] || 1;
            const cost = getSanctumNextCost(b.id, lv);
            const afford = canAffordSanctumUpgrade(game, b.id);
            const nextForgeSample = b.id === "sword_forge" && cost
              ? `（当前 +1 淬炼 ${enhanceLv0Cur} 石 → 升阶再省 ${Math.max(1, Math.round(25 * 0.08))} 石）`
              : "";
            const matChecks = cost ? Object.entries(cost.mats || {}).map(([mk, req]) => {
              const own = Math.floor(num(game.inventory[mk], 0));
              const lack = Math.max(0, req - own);
              return `<span class="tag-chip ${lack > 0 ? "" : "done"}" style="${lack > 0 ? "color:#ffb4ae;" : ""}">${(ITEMS[mk] && ITEMS[mk].name) || mk} ${own}/${req}</span>${lack > 0 ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="${mk}" data-wb-ret-zone="spirit_eye" data-wb-ret-tab="build">补齐</button>` : ""}`;
            }).join(" ") : "";
            return `<div class="jade-card" style="padding:10px 12px;gap:6px;border-color:${afford ? "rgba(112,255,230,0.48)" : "rgba(216,179,106,0.22)"};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:13px;color:${b.color};">${b.name} · Lv.${lv}/5</strong>
                <span class="tag-chip ${lv >= 5 ? "mythic" : "done"}">${lv >= 5 ? "已圆满" : `下阶 Lv.${lv + 1}`}</span>
              </div>
              <div style="font-size:11px;color:#dff3ef;">${escapeHtml(cost ? `本步收益：${cost.eff}${nextForgeSample}` : "已达满阶圆满，享受全部洞府灵脉加成。")}</div>
              <div style="font-size:10.5px;color:#9dc2ba;">成长节点：${milestoneMap[b.id] || ""}</div>
              ${cost ? `
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                  <span class="tag-chip ${(game.stones || 0) >= cost.stones ? "done" : ""}">灵石 ${num(game.stones)}/${cost.stones}</span>
                  ${matChecks}
                </div>
                <button type="button" class="${afford ? "btn-gold" : "btn-ghost"}" style="padding:5px 10px;font-size:11.5px;margin-top:2px;" data-wb-upgrade-building="${b.id}" ${afford ? "" : "disabled"}>${afford ? `营造升阶至 Lv.${lv + 1}` : "灵石或灵材尚缺"}</button>
              ` : ""}
            </div>`;
          }).join("")}
        </div>
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // 3B. Baigong Courtyard: Alchemy / Taixu Thermal / Sword Forge / Tiangong 3-Blow / Gourd Shelf / Jade Cutting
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
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(275px,1fr));gap:9px;">
          ${Object.values(RECIPES).map(rec => {
            const outIt = ITEMS[rec.output] || { name: rec.name };
            const locked = rec.reqCauldronLv && cauldronLv < rec.reqCauldronLv;
            const bd = computeRecipeCostBreakdown(game, rec);
            const matTags = Object.entries(rec.inputs || {}).map(([mk, req]) => {
              const own = Math.floor(num(game.inventory[mk], 0));
              const lack = Math.max(0, req - own);
              return `<span class="tag-chip ${lack > 0 ? "" : "done"}">${(ITEMS[mk] && ITEMS[mk].name) || mk} ${own}/${req}</span>${lack > 0 ? `<button type="button" class="mat-source-chip" data-wb-shortage-mat="${mk}" data-wb-ret-zone="craft_wing" data-wb-ret-tab="alchemy">商旅补料</button>` : ""}`;
            }).join(" ");
            return `<div class="jade-card" style="padding:10px 12px;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:13px;color:var(--gold-bright);">${escapeHtml(outIt.name)}（持有 ${Math.floor(num(game.inventory[rec.output], 0))}）</strong>
                <span class="tag-chip ${locked ? "" : "done"}">${locked ? `需丹鼎 Lv.${rec.reqCauldronLv}` : `耗 ${rec.months || 3} 月`}</span>
              </div>
              <div style="font-size:11px;color:#b8dad4;">${escapeHtml(outIt.desc || rec.desc || "")}</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">${matTags} <span class="tag-chip">总计 ${bd.totalStoneCost} 石${bd.hasMissing ? `（含补料 ${bd.matBuyCost}）` : ""}</span></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
                <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-wb-quick-craft="${rec.id}" ${locked ? "disabled" : ""}>稳成 ×1</button>
                <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-open-batch-craft="${rec.id}" ${locked ? "disabled" : ""}>批量炼制</button>
              </div>
            </div>`;
          }).join("")}
        </div>
      `;
    } else if (activeTab === "taixu_alchemy" || activeTab === "taixu_forge") {
      bodyHtml = `<div id="taixu-craft-dynamic-body">${buildTaixuCraftStageHtml(activeTab === "taixu_forge" ? "forge" : "alchemy")}</div>`;
    } else if (activeTab === "forge") {
      const slots = [["weapon", "本命佩剑"], ["armor", "护身法衣"], ["ring", "乾坤灵佩"]];
      const coreCnt = Math.floor(num(game.inventory.core, 0));
      const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
      bodyHtml = `
        <div class="wb-split">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <strong style="font-size:13px;color:var(--gold-bright);">仙装淬炼（天工剑炉 Lv.${getSanctumLevel(game, "sword_forge")}）</strong>
            ${slots.map(([sl, lbl]) => {
              const eq = game.equippedGear && game.equippedGear[sl];
              const enh = eq ? (eq.enhance || 0) : 0;
              const cost = eq ? getGearEnhanceCost(enh, game) : 0;
              return `<div class="jade-card" style="padding:9px 11px;gap:5px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:12.5px;color:#ffe89e;">${lbl}：${eq ? `${escapeHtml(eq.name)} +${enh}` : "未装备"}</strong>
                  ${eq ? `<span class="tag-chip done">攻${eq.atk || 0} 血${eq.hp || 0} 减${eq.dr || 0}</span>` : ""}
                </div>
                ${eq ? `
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-wb-enhance="${sl}" ${enh >= 10 || (game.stones || 0) < cost ? "disabled" : ""}>${enh >= 10 ? "已圆满 +10" : `淬炼 +1 (${cost} 灵石)`}</button>
                    <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-open-batch-enhance="${sl}" ${enh >= 10 ? "disabled" : ""}>批量淬炼</button>
                    <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="open-loot-triage">整理行囊/试装</button>
                  </div>
                ` : ""}
              </div>`;
            }).join("")}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13px;color:var(--gold-bright);">本命法宝铸造与升星</strong>
              <span class="tag-chip">妖核持有：${coreCnt}</span>
            </div>
            ${Object.values(RELICS).map(rel => {
              const owned = (game.ownedRelics || []).includes(rel.id);
              const eq = game.loadout && game.loadout.relic === rel.id;
              const stars = owned ? Math.max(1, Math.floor(num(game.relicStars && game.relicStars[rel.id], 1))) : 0;
              const craftCost = Math.round(rel.stones * fairDisc);
              const upCost = Math.round((85 + stars * 45) * fairDisc);
              return `<div class="jade-card" style="padding:9px 11px;gap:5px;border-color:${eq ? "rgba(112,255,230,0.65)" : "rgba(216,179,106,0.22)"};">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <img src="${ART[rel.art]}" alt="${rel.name}" style="width:28px;height:28px;object-fit:contain;" />
                    <strong style="font-size:12px;color:#ffe89e;">${escapeHtml(rel.name)}${owned ? ` ★${stars}/5` : ""}</strong>
                  </div>
                  <div style="display:flex;gap:5px;">
                    <button type="button" class="${eq ? "btn-ghost" : "btn-jade"}" style="padding:4px 9px;font-size:11px;" data-wb-relic="${rel.id}">${eq ? "佩带中" : owned ? "换佩" : `铸造 (${craftCost}石)`}</button>
                    ${owned && stars < 5 ? `<button type="button" class="btn-gold" style="padding:4px 9px;font-size:11px;" data-wb-relic-star="${rel.id}" ${(game.stones || 0) < upCost ? "disabled" : ""}>升★ (${upCost}石)</button>` : ""}
                  </div>
                </div>
                <div style="font-size:10.5px;color:#b2d4ce;">${escapeHtml(rel.desc)}</div>
              </div>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "gourd") {
      if (!game.gourd) refillImmortalGourd();
      const maxSoaks = getMaxGourdSoaks(game);
      const maxCharges = computeMaxGourdCharges(game);
      const curSoaks = game.gourd.soaks || [];
      const focusSoak = GOURD_SOAKS[v6GourdHoverSoakId] || GOURD_SOAKS[curSoaks[0]] || GOURD_SOAKS.iron_lotus;
      const willDrop = !curSoaks.includes(focusSoak.id) && curSoaks.length >= maxSoaks ? GOURD_SOAKS[curSoaks[0]] : null;
      bodyHtml = `
        <div class="wb-split">
          <div class="wb-stage-pane">
            <img src="${ART.ui_workbench_gourd_shelf}" alt="九转仙葫药架" />
            <div style="position:absolute;left:10px;right:10px;bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(5,13,18,0.88);border:1px solid rgba(216,179,106,0.34);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <strong style="font-size:12px;color:#80ffea;">灵酿容量：${game.gourd.charges}/${maxCharges} 缕 · 泡材槽 ${curSoaks.length}/${maxSoaks}</strong>
                <div style="font-size:10.5px;color:#cde4df;">当前已浸：${curSoaks.map(id => GOURD_SOAKS[id] ? GOURD_SOAKS[id].name : id).join(" · ") || "无"}</div>
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-action="wb-gourd-refill">免费满酿</button>
                <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-action="wb-gourd-trial">试剑坪试饮</button>
              </div>
            </div>
          </div>
          <div class="wb-step-pane">
            <div style="font-size:11.5px;color:#ffe89e;font-weight:700;">六味仙葫泡材 · 点击装入或取下</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${Object.values(GOURD_SOAKS).map(sk => {
                const active = curSoaks.includes(sk.id);
                return `<button type="button" class="gourd-soak-pill ${active ? "active" : ""}" data-wb-toggle-soak="${sk.id}">
                  <div style="font-size:11.5px;font-weight:700;color:${active ? "#80ffea" : "#ffe89e"};">${sk.name} ${active ? "✓" : ""}</div>
                  <div style="font-size:10px;color:#b8d7d0;">${sk.badge}</div>
                </button>`;
              }).join("")}
            </div>
            <div class="jade-card" style="padding:8px 10px;gap:4px;font-size:11px;">
              <strong style="color:#ffe28a;">泡材细解：${escapeHtml(focusSoak.name)}</strong>
              <div style="color:#d6eee8;">${escapeHtml(focusSoak.desc)}</div>
              ${willDrop ? `<div style="color:#ffb4ae;">槽位已满：若直接装入此味，将先顶替最旧槽位【${escapeHtml(willDrop.name)}】。</div>` : ""}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "jade") {
      const allCollected = isAllDaoLawsCollected(game);
      const cost = currentOmen(game).id === "fair" ? 48 : 60;
      const rerolls = getSanctumLevel(game, "scripture_hall") >= 4 ? 1 : 0;
      bodyHtml = `
        <div class="wb-split">
          <div class="wb-stage-pane">
            <img src="${ART.ui_workbench_jade_cutting}" alt="原石切玉案" />
          </div>
          <div class="wb-step-pane" style="justify-content:space-between;">
            <div style="display:flex;flex-direction:column;gap:7px;">
              <span class="tag-chip ${allCollected ? "mythic" : "done"}">大道法则进度：${(game.laws || []).length} / ${Object.keys(DAO_LAWS).length}</span>
              <strong style="font-size:15px;color:var(--gold-bright);">百工赌石坊 · 一剑开玉悟道</strong>
              <div style="font-size:11.5px;color:#d6eee8;line-height:1.6;">
                此案为洞府付费切玉（每刀 <b>${cost} 灵石</b>${currentOmen(game).id === "fair" ? " · 仙市吉日八折" : ""}）；秘境精英房战后出现的太初原石则可免费挥剑斩裂。
                点击落刀后将先完成扣费存档，再现断玉灵光并展开神通法则三选一${rerolls > 0 ? "（藏经阁 Lv.4 享 1 次重掷）" : ""}。
              </div>
              <div class="wb-ledger" style="grid-template-columns:1fr 1fr;">
                <div class="wb-ledger-cell"><span>当前灵石</span><strong>${num(game.stones)}</strong></div>
                <div class="wb-ledger-cell"><span>已开玉次数</span><strong>${num(game.jadeCuts)} 次</strong></div>
              </div>
            </div>
            <button type="button" class="btn-gold" style="padding:9px 16px;font-size:13px;" data-action="wb-cut-jade" ${allCollected || (game.stones || 0) < cost ? "disabled" : ""}>${allCollected ? "十五大道法则已全数参悟" : `一剑断玉（消耗 ${cost} 灵石）`}</button>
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
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">丹鼎 · 控温 · 剑炉 · 手锻 · 仙葫 · 切玉</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "alchemy" ? "active" : ""}" data-craft-wing-tab="alchemy">紫微丹鼎</button>
          <button type="button" class="wb-tab-btn ${activeTab === "taixu_alchemy" ? "active" : ""}" data-craft-wing-tab="taixu_alchemy">太虚控温</button>
          <button type="button" class="wb-tab-btn ${activeTab === "forge" ? "active" : ""}" data-craft-wing-tab="forge">天工剑炉与法宝</button>
          <button type="button" class="wb-tab-btn ${activeTab === "taixu_forge" ? "active" : ""}" data-craft-wing-tab="taixu_forge">太虚手锻</button>
          <button type="button" class="wb-tab-btn ${activeTab === "gourd" ? "active" : ""}" data-craft-wing-tab="gourd">九转仙葫</button>
          <button type="button" class="wb-tab-btn ${activeTab === "jade" ? "active" : ""}" data-craft-wing-tab="jade">原石切玉</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: activeTab === "taixu_alchemy" || activeTab === "taixu_forge" ? "taixu_craft" : "sanctum_workbench" });

    if (activeTab === "taixu_alchemy" || activeTab === "taixu_forge") {
      renderCraftMinigameCanvas(0.016);
    }
  }

  // 3C. Council Hall: Scripture 2-Build Compare / Bounties / Market / Expedition / Guard Defense Deploy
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
      const renderDraftCard = (slotKey, title) => {
        const d = drafts[slotKey];
        return `<div class="jade-card" style="padding:10px 12px;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#ffe89e;">${title}</strong>
            <span class="tag-chip ${d ? "done" : ""}">${d ? (SCHOOLS[d.school] ? SCHOOLS[d.school].name : d.school) : "未录方案"}</span>
          </div>
          ${d ? `
            <div style="font-size:11px;color:#cfe6e0;">
              流派：${escapeHtml((SCHOOLS[d.school] && SCHOOLS[d.school].name) || d.school)} · 剑阵：${escapeHtml(d.stance)} · 混编谱：${d.seqEnabled ? "开启" : "关闭"} · 法宝：${escapeHtml(d.relic && RELICS[d.relic] ? RELICS[d.relic].name : "无")}
            </div>
          ` : `<div style="font-size:11px;color:#8fb8b1;">可将当前流派、剑阵姿态与本命法宝录入此册，方便双案对照与试剑坪实测。</div>`}
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-build-save="${slotKey}">录入当前构筑</button>
            ${d ? `<button type="button" class="btn-jade" style="padding:4px 9px;font-size:11px;" data-build-apply="${slotKey}">切换此方案</button>` : ""}
          </div>
        </div>`;
      };
      bodyHtml = `
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>当前主修宗派</span><strong>${escapeHtml((SCHOOLS[game.school] && SCHOOLS[game.school].name) || game.school)}</strong></div>
          <div class="wb-ledger-cell"><span>当前战力基线</span><strong>攻 ${curSt.atk} · 血 ${curSt.maxHp} · 飞剑 ${getSwordCount(game)} 柄</strong></div>
          <div class="wb-ledger-cell"><span>法则与创招谱</span><strong>${(game.laws || []).length} 法则 · 混编${curSeq.enabled ? "已启" : "未启"}</strong></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${Object.values(SCHOOLS).map(sc => `<button type="button" class="wb-tab-btn ${game.school === sc.id ? "active" : ""}" data-wb-school="${sc.id}">${sc.name}</button>`).join("")}
          <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-action="open-sequencer">四段创招谱</button>
          <button type="button" class="btn-gold" style="padding:5px 10px;font-size:11px;" data-action="wb-goto-dojo">赴试剑坪实测</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
          ${renderDraftCard("A", "方案甲 · 构筑手札")}
          ${renderDraftCard("B", "方案乙 · 构筑手札")}
        </div>
      `;
    } else if (activeTab === "bounty") {
      const sb = getSanctumBonuses(game);
      const mats = ["herb", "dew", "core", "jade", "lotus", "soul", "dao"];
      bodyHtml = `
        <div class="jade-card" style="padding:8px 12px;font-size:11.5px;color:#cde4df;">
          藏经阁 Lv.${getSanctumLevel(game, "scripture_hall")} 现行悬赏增幅：<b style="color:#ffe28a;">×${sb.sourceMult.toFixed(2)}</b>（灵石与修为已实时折算于下方每项悬赏，满阶 Lv.5 奇数重另赠妖核 ×1）。
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:9px;">
          ${SECT_BOUNTY_CHAINS.map(ch => {
            const b = getBountySpec(game, ch);
            return `<div class="jade-card" style="padding:10px 12px;gap:6px;border-color:${b.ready ? "rgba(112,255,230,0.58)" : "rgba(216,179,106,0.24)"};">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:12.5px;color:var(--gold-bright);">${escapeHtml(b.title)}</strong>
                <span class="tag-chip ${b.ready ? "done" : ""}">${b.cur}/${b.need}</span>
              </div>
              <div style="font-size:11px;color:#cbe2dc;">${escapeHtml(b.desc)}</div>
              <div style="font-size:11px;color:#ffe28a;">赏格：灵石 +${b.stones} · 修为 +${b.xp} · 妖核 ×${1 + (b.bonusCore || 0)}</div>
              <button type="button" class="${b.ready ? "btn-gold" : "btn-ghost"}" style="padding:5px 10px;font-size:11.5px;" data-wb-claim-bounty="${b.slot}" ${b.ready ? "" : "disabled"}>${b.ready ? "交割领赏" : "历练推进中"}</button>
            </div>`;
          }).join("")}
        </div>
        <div class="jade-card" style="padding:10px 12px;gap:6px;">
          <strong style="font-size:12.5px;color:#ffe89e;">七类灵材产地总录（点击标记追踪，出征山门将自动提醒）</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${mats.map(mk => {
              const pinned = game.pinnedMaterialId === mk;
              return `<button type="button" class="wb-tab-btn ${pinned ? "active" : ""}" data-pin-mat="${mk}">${(ITEMS[mk] && ITEMS[mk].name) || mk} (${Math.floor(num(game.inventory[mk], 0))})${pinned ? " · 追踪中" : ""}</button>`;
            }).join("")}
          </div>
          ${game.pinnedMaterialId && MATERIAL_SOURCE_CATALOG[game.pinnedMaterialId] ? `
            <div style="font-size:11px;color:#9de8dc;">【${escapeHtml(ITEMS[game.pinnedMaterialId].name)}】主要产出：${escapeHtml((MATERIAL_SOURCE_CATALOG[game.pinnedMaterialId].sources || []).join(" / "))}</div>
          ` : ""}
        </div>
      `;
    } else if (activeTab === "market") {
      if (!Array.isArray(game.marketStock) || game.marketStock.length === 0) {
        if (typeof refreshMarketStock === "function") refreshMarketStock(true);
      }
      const fairDisc = currentOmen(game).id === "fair" ? 0.8 : 1.0;
      const matsBuyable = ["herb", "dew", "core", "jade", "lotus"];
      const retBanner = v6ShortageReturnCtx ? `
        <div class="jade-card" style="padding:8px 12px;flex-direction:row;justify-content:space-between;align-items:center;border-color:rgba(112,255,230,0.55);">
          <span style="font-size:11.5px;color:#80ffea;">缺料补齐追踪：正在补购【${escapeHtml((ITEMS[v6ShortageReturnCtx.matId] && ITEMS[v6ShortageReturnCtx.matId].name) || v6ShortageReturnCtx.matId)}】</span>
          <button type="button" class="btn-gold" style="padding:4px 10px;font-size:11px;" data-action="wb-return-from-shortage">购齐并返回原工坊</button>
        </div>
      ` : "";
      bodyHtml = `
        ${retBanner}
        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <strong style="font-size:12.5px;color:var(--gold-bright);">灵材直购（当前灵石：${num(game.stones)}${currentOmen(game).id === "fair" ? " · 仙市吉日八折" : ""}）</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${matsBuyable.map(mk => {
              const sp = ITEMS[mk];
              const price = Math.max(8, Math.round((sp.price || 20) * fairDisc));
              const highlight = v6ShortageReturnCtx && v6ShortageReturnCtx.matId === mk;
              return `<button type="button" class="${highlight ? "btn-gold" : "btn-ghost"}" style="padding:5px 10px;font-size:11px;" data-wb-buy-mat="${mk}" ${(game.stones || 0) < price ? "disabled" : ""}>购 ${sp.name} ×1 (${price}石 · 持${Math.floor(num(game.inventory[mk], 0))})</button>`;
            }).join("")}
          </div>
        </div>
        <div class="jade-card" style="padding:10px 12px;gap:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12.5px;color:#ffe89e;">云岚仙装货架（切页不刷新货单）</strong>
            <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:11px;" data-action="wb-refresh-market">手动换一批货 (20 灵石)</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:7px;">
            ${(game.marketStock || []).map((it, i) => {
              const p = Math.round((it.price || 60) * fairDisc);
              const rCol = (RARITIES[rarityNum(it.rarity)] || RARITIES[0]).color;
              return `<div class="jade-card" style="padding:8px 10px;gap:4px;">
                <strong style="font-size:12px;color:${rCol};">${escapeHtml(it.name)}</strong>
                <div style="font-size:10.5px;color:var(--text-sub);">攻${it.atk || 0} 血${it.hp || 0} 减${it.dr || 0}</div>
                <button type="button" class="btn-jade" style="padding:4px 9px;font-size:11px;" data-wb-buy-gear="${i}" ${(game.stones || 0) < p ? "disabled" : ""}>购入 (${p} 灵石)</button>
              </div>`;
            }).join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "expedition") {
      const ex = ensureExpeditionState(game);
      const activeNodes = EXPEDITION_NODES.filter(nd => ex.assignments && ex.assignments[nd.id] && isGarrisonHeroUnlocked(game, ex.assignments[nd.id]));
      const sb = getSanctumBonuses(game);
      const cloudMult = game.cloudSeaCleared ? 1.15 : 1.0;
      const claimStones = Math.round((ex.bankedStones || 0) * sb.expMult * cloudMult);
      const claimStars = Math.round((ex.bankedStars || 0) * (sb.expMult >= 1.4 ? 1.5 : 1));
      const perCycleStones = activeNodes.reduce((s, nd) => s + computeExpeditionNodeCycleStones(game, nd), 0);
      const vaultEmpty = ex.bankedStones <= 0 && ex.bankedStars <= 0;
      bodyHtml = `
        <div class="wb-split">
          <div class="wb-stage-pane">
            <img src="${ART.ui_workbench_council_map}" alt="九州灵脉舆图" />
            <div style="position:absolute;left:10px;right:10px;bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(5,13,18,0.88);border:1px solid rgba(216,179,106,0.34);font-size:11px;color:#dff3ef;">
              驻防 ${activeNodes.length}/5 灵脉 · 实产 <b>+${perCycleStones} 石 / ${EXPEDITION_YIELD_SEC}秒</b> · 共享 25% 星魄检定 · ${arena && arena.sanctumMode ? "仅秘境交战推进，下次出征续算" : "交战推进中"}
            </div>
          </div>
          <div class="wb-step-pane">
            <div class="wb-ledger">
              <div class="wb-ledger-cell"><span>待领基础</span><strong>${num(ex.bankedStones)} 石 · ${num(ex.bankedStars)} 星</strong></div>
              <div class="wb-ledger-cell"><span>实得入库</span><strong>${claimStones} 石 · ${claimStars} 星</strong></div>
              <div class="wb-ledger-cell"><span>仓容上限</span><strong>${EXPEDITION_BANKED_STONES_CAP} / ${EXPEDITION_BANKED_STARS_CAP}</strong></div>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
              <span style="font-size:11px;color:var(--text-sub);">雷援优先：</span>
              ${EXPEDITION_AID_PREFS.map(pf => `<button type="button" class="wb-tab-btn ${ex.aidTargetPref === pf.id ? "active" : ""}" data-exp-aid-pref="${pf.id}">${pf.label}</button>`).join("")}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="btn-claim-expedition" class="btn-gold" style="padding:6px 13px;font-size:11.5px;" data-action="claim-expedition" ${vaultEmpty ? "disabled" : ""}>一键征收军资</button>
              <button type="button" class="btn-ghost" style="padding:6px 11px;font-size:11.5px;" data-action="open-star-chart">周天星图</button>
            </div>
          </div>
        </div>
        <div class="expedition-grid">
          ${EXPEDITION_NODES.map(nd => {
            const curHero = (ex.assignments && ex.assignments[nd.id]) || "";
            const syn = getExpeditionNodeStageSynergy(game, nd.id);
            const cyc = computeExpeditionNodeCycleStones(game, nd);
            return `<div class="expedition-node-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div>
                  <strong style="font-size:12px;color:var(--gold-bright);">${nd.name}</strong>
                  <span class="tag-chip ${syn.tier === "full_star" ? "mythic" : syn.tier === "cleared" ? "done" : ""}" style="font-size:9px;">${escapeHtml(syn.label)}</span>
                  <div style="font-size:10px;color:#9de8dc;">每周期实得 +${cyc} 灵石</div>
                </div>
                ${curHero ? `<button type="button" class="btn-ghost" style="padding:2px 8px;font-size:10.5px;" data-recall-exp-node="${nd.id}">撤防</button>` : ""}
              </div>
              <select class="workshop-select" data-exp-node="${nd.id}">
                <option value="" ${!curHero ? "selected" : ""}>— 暂未驻守 —</option>
                ${GARRISON_ROSTER.map(h => {
                  const unlocked = isGarrisonHeroUnlocked(game, h.id);
                  const other = EXPEDITION_NODES.find(o => o.id !== nd.id && ex.assignments[o.id] === h.id);
                  const lbl = !unlocked ? `${h.name}（未解锁）` : other ? `${h.name}（改派自：${other.name}）` : `${h.name}（${h.role}）`;
                  return `<option value="${h.id}" ${curHero === h.id ? "selected" : ""} ${!unlocked && curHero !== h.id ? "disabled" : ""}>${lbl}</option>`;
                }).join("")}
              </select>
            </div>`;
          }).join("")}
        </div>
      `;
    } else if (activeTab === "defense") {
      const sb = getSanctumBonuses(game);
      const guardLv = getSanctumLevel(game, "guard_array");
      const plan = Array.isArray(game.sanctumDefenseTowerPlan) ? game.sanctumDefenseTowerPlan : ["guard_core", "intercept_near", "focus_boss"];
      const towerList = sb.hasThirdTower
        ? [{ idx: 0, name: "西护山剑塔" }, { idx: 1, name: "东护山剑塔" }, { idx: 2, name: "北护山剑塔 (Lv.3+)" }]
        : [{ idx: 0, name: "西护山剑塔" }, { idx: 1, name: "东护山剑塔" }];
      bodyHtml = `
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>护山大阵等级</span><strong>Lv.${guardLv} · 灵脉血量 ${1200 + sb.coreHpBonus}</strong></div>
          <div class="wb-ledger-cell"><span>在阵剑塔</span><strong>${towerList.length} 座（射速 ${sb.towerCd.toFixed(2)}s）</strong></div>
          <div class="wb-ledger-cell"><span>历史最佳评定</span><strong>${game.sectDefenseBestGrade ? `${game.sectDefenseBestGrade} 级` : "尚未守阵"}</strong></div>
        </div>
        <div class="jade-card" style="padding:10px 12px;gap:8px;">
          <strong style="font-size:13px;color:var(--gold-bright);">战前布阵 · 三波妖潮防线与剑塔索敌策略</strong>
          <div style="font-size:11.5px;color:#cde4df;">开战后将切入专属纯净守山场景（隐藏休整建筑与无关物件），仅保留灵脉中枢与护山剑塔；波次间隙可随时切换剑塔目标优先级。</div>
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
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
            <button type="button" class="btn-gold" style="padding:8px 16px;font-size:12.5px;" data-action="wb-launch-defense">击鼓开阵 · 迎击三波妖潮</button>
          </div>
        </div>
      `;
    }

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("council_hall")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">右阁 · 议事堂</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">藏经 · 悬赏 · 商旅 · 九州远征 · 护山布阵</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div class="wb-tabs">
          <button type="button" class="wb-tab-btn ${activeTab === "scripture" ? "active" : ""}" data-council-tab="scripture">藏经研习</button>
          <button type="button" class="wb-tab-btn ${activeTab === "bounty" ? "active" : ""}" data-council-tab="bounty">宗门悬赏</button>
          <button type="button" class="wb-tab-btn ${activeTab === "market" ? "active" : ""}" data-council-tab="market">云岚商旅</button>
          <button type="button" class="wb-tab-btn ${activeTab === "expedition" ? "active" : ""}" data-council-tab="expedition">九州远征</button>
          <button type="button" class="wb-tab-btn ${activeTab === "defense" ? "active" : ""}" data-council-tab="defense">护山布阵</button>
        </div>
        ${bodyHtml}
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // 3D. Friends Veranda: 4 Companions, Transparent Gift Preview & 4 Bespoke Short Activities
  function grantCompanionActivityReward(npcId, actTitle) {
    if (!game || !npcId) return false;
    const sparKey = `spar_${npcId}_${game.realm}`;
    if (game.choices && game.choices[sparKey]) return false;
    if (!game.choices) game.choices = {};
    game.choices[sparKey] = true;
    const r = REALMS[game.realm];
    const xpGain = Math.max(18, Math.round((r.xpCap || 120) * 0.14));
    gainRealmXp(xpGain);
    game.stones = (game.stones || 0) + 28;
    if (!game.bondTiers) game.bondTiers = { shen: 1, pei: 0, lu: 0, yan: 0 };
    if (game.bondTiers[npcId] < 1) game.bondTiers[npcId] = 1;
    game.aids[npcId] = true;
    Sound.fanfare();
    showToast(`【${actTitle}】功成：修为 +${xpGain} · 灵石 +28（本境共享故人切磋赏格）`);
    saveGame();
    updateHud();
    return true;
  }

  function renderFriendsVerandaWorkbench(npcId = "shen") {
    const nid = hasOwn(NPC_META, npcId) ? npcId : "shen";
    v6ActiveFriendsNpcId = nid;
    const meta = NPC_META[nid];
    const kp = COMPANION_KEEPSAKES[nid];
    const tier = getCompanionBondTier(game, nid);
    const pref = V6_COMPANION_PREF_MAT[nid] || { matId: "herb", qty: 3, label: "凝气草 ×3" };
    const prefOwned = Math.floor(num(game.inventory[pref.matId], 0));
    const sparKey = `spar_${nid}_${game.realm}`;
    const activityDone = Boolean(game.choices && game.choices[sparKey]);

    const activitySpec = {
      shen: { title: "药庐分药", desc: `核对现有回春丹（${Math.floor(num(game.inventory.healing_pill, 0))}）与草药配伍，获清禾调方静心收益（绝不私自扣丹）。`, btn: "与清禾分药调方" },
      pei:  { title: "三式对练", desc: "赴试剑坪与裴照演练 3 轮金芒识破对招，实战检验剑反手感。", btn: "赴试剑坪三式对练" },
      lu:   { title: "看天择路", desc: "同观当下四相天时与下一卷险隘，将嘱托记入出征山门而不改写随机种子。", btn: "听陆执事看天择路" },
      yan:  { title: "镜中复盘", desc: "取你最近受创招式（若无受击则取当前卷首领绝招）映入试剑坪镜影反复拆解。", btn: "入镜影复盘对拆" }
    }[nid];

    const stories = typeof getAvailableCompanionStories === "function" ? getAvailableCompanionStories(game, { npcId: nid }) : [];

    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("friends_veranda")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">下廊 · 故人廊</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">飞笺邀约 · 茶叙赠礼 · 四位故人专属互动</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>

        <div class="wb-tabs">
          ${["shen", "pei", "lu", "yan"].map(id => `
            <button type="button" class="wb-tab-btn ${nid === id ? "active" : ""}" data-friends-npc="${id}">${NPC_META[id].name}（${getCompanionBondTier(game, id)}/3 阶）</button>
          `).join("")}
        </div>

        <div class="wb-split">
          <div class="jade-card" style="padding:12px;gap:8px;">
            <div style="display:flex;gap:12px;align-items:center;">
              <img src="${ART["portrait_" + nid] || ART[meta.art]}" alt="${meta.name}" style="width:82px;height:82px;border-radius:10px;object-fit:cover;border:1px solid rgba(216,179,106,0.45);" />
              <div>
                <span class="tag-chip ${tier >= 3 ? "mythic" : "done"}">${kp.tierTitles[tier] || "初识"}</span>
                <h3 style="font-family:var(--font-serif);font-size:17px;color:#ffe89e;margin:3px 0 2px;">${meta.name} · ${meta.title}</h3>
                <div style="font-size:11px;color:#9de8dc;">三阶信物【${kp.keepsake}】：${kp.bonusDesc}</div>
              </div>
            </div>
            <div style="font-size:11.5px;color:#dfeeea;line-height:1.6;padding:8px 10px;border-radius:8px;background:rgba(4,12,18,0.65);">
              ${escapeHtml(getKarmaState(game).mode === "demonic" ? kp.demonQuote : kp.rightQuote)}
            </div>
            ${stories.length > 0 ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${stories.slice(0, 3).map(st => `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;" data-open-companion-story="${escapeHtml(st.id)}">章节故人录 · ${escapeHtml(st.title)}</button>`).join("")}
              </div>
            ` : ""}
          </div>

          <div class="wb-step-pane">
            <div class="jade-card" style="padding:10px 12px;gap:6px;border-color:rgba(112,255,230,0.45);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:13px;color:#80ffea;">专属短互动 · ${activitySpec.title}</strong>
                <span class="tag-chip ${activityDone ? "done" : "mythic"}">${activityDone ? "本境已领赏（仍可畅玩）" : "本境首通有赏"}</span>
              </div>
              <div style="font-size:11px;color:#cfe4df;">${escapeHtml(activitySpec.desc)}</div>
              <button type="button" class="btn-gold" style="padding:6px 12px;font-size:12px;" data-friend-activity="${nid}">${activitySpec.btn}</button>
            </div>

            <div class="jade-card" style="padding:10px 12px;gap:6px;">
              <strong style="font-size:12.5px;color:#ffe89e;">透明赠礼晋阶（当前 ${tier}/3 阶）</strong>
              ${tier >= 3 ? `<div style="font-size:11px;color:#70ffe6;">已缔结生死三阶羁绊，信物【${kp.keepsake}】常驻护道。</div>` : `
                <div style="font-size:11px;color:#b8d7d0;">以下两项均明示扣减前后余量，择一即可晋升羁绊至 ${tier + 1} 阶：</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn-jade" style="padding:5px 10px;font-size:11px;" data-wb-gift-npc="${nid}" data-gift-mode="mat" ${prefOwned < pref.qty ? "disabled" : ""}>赠偏好灵材 ${pref.label}（${prefOwned}→${Math.max(0, prefOwned - pref.qty)}）</button>
                  <button type="button" class="btn-ghost" style="padding:5px 10px;font-size:11px;" data-wb-gift-npc="${nid}" data-gift-mode="stone" ${(game.stones || 0) < 40 ? "disabled" : ""}>赠 40 灵石（${num(game.stones)}→${Math.max(0, num(game.stones) - 40)}）</button>
                </div>
              `}
            </div>
          </div>
        </div>
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  function runCompanionBespokeActivity(npcId) {
    if (!game) return;
    if (npcId === "shen") {
      const gained = grantCompanionActivityReward("shen", "沈清禾 · 药庐分药");
      const pills = Math.floor(num(game.inventory.healing_pill, 0));
      const herbs = Math.floor(num(game.inventory.herb, 0));
      if (!gained) {
        showToast(`清禾为你清点药囊：回春丹 ${pills} 枚、凝气草 ${herbs} 株，建议赴百工院随时补足。`);
      }
      renderFriendsVerandaWorkbench("shen");
      return;
    }
    if (npcId === "pei") {
      enterSanctumDojoScene("pei_spar", { partnerNpcId: "pei" });
      return;
    }
    if (npcId === "lu") {
      const nextIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
      const stg = STAGES[nextIdx] || STAGES[0];
      const om = currentOmen(game);
      const adviceText = `${stg.name}当下天象【${om.name}】，${om.short}；择路时宜先清外围再入精英房。`;
      game.luRouteAdvice = { stageIdx: nextIdx, text: adviceText };
      grantCompanionActivityReward("lu", "陆玄松 · 看天择路");
      saveGame();
      if (typeof renderSanctumHudShell === "function") renderSanctumHudShell();
      showToast(`陆执事嘱托已记入出征山门：${adviceText}`);
      renderFriendsVerandaWorkbench("lu");
      return;
    }
    if (npcId === "yan") {
      const et = arena && arena.encounterTelemetry;
      const lastHit = et && Array.isArray(et.recentHits) && et.recentHits.length
        ? et.recentHits[et.recentHits.length - 1]
        : null;
      let kind = "red";
      if (lastHit && lastHit.moveName) {
        if (/扫|地裂|下段/.test(lastHit.moveName)) kind = "low";
        else if (/擒|抓|投/.test(lastHit.moveName)) kind = "grab";
        else if (!lastHit.isHeavy) kind = "gold";
      }
      arena.yanMirrorReplayKind = kind;
      enterSanctumDojoScene("yan_mirror", { partnerNpcId: "yan" });
    }
  }

  // 3E. Dojo Terrace Course Picker Modal
  function renderDojoPickerModal() {
    const courses = [
      { id: "static",              tag: "自由试伤", desc: "测 DPS、连招与临时试装前后伤害差" },
      { id: "gold_parry",          tag: "金芒反制", desc: "反复练习金芒亮起时空格/切手识破" },
      { id: "red_peril",           tag: "红危凝时", desc: "练习红光【危】闪现瞬间触发太虚凝时" },
      { id: "low_sweep",           tag: "青跃踏波", desc: "练习青色地裂横扫时按 Z 凌空踏剑" },
      { id: "blade_clash",         tag: "拼刀破擒", desc: "练习【擒】字亮起时右键迎击拼刀" },
      { id: "wolf_triple",         tag: "首领模演", desc: "模拟青岚狼王金芒与红危三段交替" },
      { id: "carp_shield",         tag: "破盾专练", desc: "带盾木人，练习叠印爆剑与龙枪瞬破" },
      { id: "drill_mark_detonate", tag: "专项考核", desc: "满印 ≥3 层爆剑碎盾（3 次达标）" }
    ];
    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("dojo_terrace")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">东侧 · 试剑坪</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">择取演武科目 · 无伤切磋与配装实测</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">收卷 ✕</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
          ${courses.map(c => `
            <button type="button" class="jade-card" style="padding:10px 12px;text-align:left;cursor:pointer;gap:4px;" data-launch-dojo-mode="${c.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:13px;color:#ffe89e;">${DOJO_MODE_META[c.id].name}</strong>
                <span class="tag-chip done">${c.tag}</span>
              </div>
              <div style="font-size:11px;color:#b8d7d0;">${c.desc}</div>
            </button>
          `).join("")}
        </div>
      </div>
    `, true, { kind: "sanctum_workbench" });
  }

  // 3F. Mountain Gate Departure Modal
  function renderMountainGateModal() {
    const nextIdx = Math.min(STAGES.length - 1, Math.max(0, rankOf(game.realm)));
    const stg = STAGES[nextIdx] || STAGES[0];
    const whisper = typeof getSanctumPreDepartureWhisper === "function" ? getSanctumPreDepartureWhisper() : null;
    const maxCh = computeMaxGourdCharges(game);
    openModal(`
      <div class="wb-shell">
        ${renderSanctumZoneSwitcher("mountain_gate")}
        <div class="wb-header">
          <div>
            <span class="cinnabar-seal">北端 · 出征山门</span>
            <h2 style="font-family:var(--font-serif);font-size:19px;color:var(--gold-bright);margin-top:3px;">整备就绪 · 御剑重赴九州秘境</h2>
          </div>
          <button type="button" class="btn-ghost" data-modal-close="1">暂留洞府 ✕</button>
        </div>
        <div class="wb-ledger">
          <div class="wb-ledger-cell"><span>气血 / 仙葫</span><strong>满状态 · ${(game.gourd && game.gourd.charges) || maxCh}/${maxCh} 缕</strong></div>
          <div class="wb-ledger-cell"><span>当前主线推荐</span><strong>${escapeHtml(stg.name)}</strong></div>
          <div class="wb-ledger-cell"><span>当下天象</span><strong>${escapeHtml(currentOmen(game).name)}</strong></div>
        </div>
        ${whisper ? `<div class="jade-card" style="padding:9px 12px;font-size:11.5px;color:#d6eee8;"><strong style="color:#ffe89e;">【${escapeHtml(whisper.tag)}】</strong>${escapeHtml(whisper.text)}</div>` : ""}
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
          <button type="button" class="btn-ghost" data-action="open-world-map">展开九州舆图选关</button>
          <button type="button" class="btn-gold" data-action="wb-depart-now" data-stage-idx="${nextIdx}">直接出征 · ${escapeHtml(stg.name)}</button>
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
        // Player closed without choosing: keep Shen interactive on the floor! Never coerce choice!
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
      // No in-progress 5-layer run to forfeit (e.g. prologue post-thanks or volume-clear courtyard) -> return directly!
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

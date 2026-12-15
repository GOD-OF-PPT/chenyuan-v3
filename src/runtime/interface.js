  // The title, settings and field guide all read the same preferences as combat.
  function refreshCoverTools() {
    const btn = document.getElementById("title-mute");
    btn.setAttribute("aria-pressed", String(!Sound.muted));
    btn.title = Sound.muted ? "恢复声音" : "静音";
    const dust = document.getElementById("title-embers");
    if (!dust.firstChild && !isReducedMotionActive()) {
      dust.innerHTML = Array.from({length: 38}, (_, i) =>
        `<i style="--x:${i * 61 % 101}%;--y:${i * 31 % 100}%;--d:${7+i%9}s;--s:${1+i%4}px;animation-delay:-${i*1.3}s"></i>`
      ).join("");
    }
  }

  function setOriginDrawer(open) {
    const origin = document.getElementById("title-custom-drawer");
    const toggle = document.getElementById("btn-toggle-origin");
    origin.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) { const input = document.getElementById("player-name-input"); input.focus(); input.select(); }
    else toggle.focus({preventScroll:true});
  }

  async function toggleFullView() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      showToast("浏览器未允许切换全屏，可使用 F11。");
    }
  }

  function openFieldGuide() {
    const home = isWelcomeScreenVisible();
    const bindOf = act => {
      if (typeof combatIntent !== "undefined" && typeof combatIntent.primaryBindingOnly === "function") {
        const live = combatIntent.primaryBindingOnly(act);
        if (live) return live;
      }
      const cfg = keybinds && keybinds[act];
      if (!cfg) return act === "spiritCrest" ? "0" : "";
      return cfg.kb ? formatKeyCodeShort(cfg.kb) : (cfg.mouseLabel || "");
    };
    const kbOf = act => {
      const cfg = keybinds && keybinds[act];
      return cfg && cfg.kb ? formatKeyCodeShort(cfg.kb) : bindOf(act);
    };
    const slashKey = bindOf("slash") || "左键";
    const slashAlt = kbOf("slash");
    const recallKey = bindOf("recall") || "右键";
    const recallAlt = kbOf("recall");
    const dashKey = bindOf("dash") || "空格";
    const jumpKey = bindOf("jump") || "Z";
    const crestKey = bindOf("spiritCrest") || "0";
    const pillKey = bindOf("pill") || "Q";
    const medKey = bindOf("meditate") || "B";
    const hubKey = bindOf("hub") || "H";
    const photoKey = bindOf("photo") || "P";

    const moves = [
      ["W A S D", "八向走位，指针瞄准，滚轮切换目标"],
      [slashAlt && slashAlt !== slashKey ? `${slashKey} / ${slashAlt}` : slashKey, "轻点出剑，按住四连，末击必暴"],
      [recallAlt && recallAlt !== recallKey ? `${recallKey} / ${recallAlt}` : recallKey, "切手窗内变招，停手轻点爆印，长按蓄力齐射"],
      [crestKey, `朝指针唤灵；命中见金环再按 ${crestKey} 追招（回风 / 护身）`],
      [pillKey, "饮仙葫回血，空葫改用回春丹"],
      [medKey, "安全区吐纳吸取掉落，修满后引动天劫"],
      ["Enter", "与近旁的人物、丹炉或阵门互动"],
      [`M / ${hubKey} / T / ${photoKey}`, "九州舆图 · 往返洞府 · 问道目标 · 定格摄影"]
    ];
    const actionsHtml = home
      ? `<div class="field-guide-actions"><button type="button" class="btn-gold" data-modal-close="1">返回封面</button></div>`
      : `<div class="field-guide-actions">
          <button type="button" class="btn-gold" data-modal-close="1">继续问道</button>
          <button type="button" class="btn-jade" data-sys-tab="controls">系统设置与声音</button>
          <button type="button" class="btn-ghost" data-action="return-title-safe">返回封面</button>
        </div>`;

    openModal(`<section class="field-guide">
      <div class="origin-head"><strong>${home ? "初入山门" : "暂歇片刻"}</strong><button type="button" data-modal-close="1">关闭 ×</button></div>
      <p>斜月后${escapeHtml(recallKey)}挑飞，双龙后破盾突刺，剑轮后聚敌，落星后重劈。筑基后按兵器与姿态切换六象。破势目标有三层剑印时可${escapeHtml(recallKey)}处决。</p>
      <dl>${moves.map(([k, desc]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(desc)}</dd></div>`).join("")}</dl>
      <div class="counters">
        <span>◆ 金芒　临身按 ${escapeHtml(dashKey)} 识破反击</span>
        <span>▲ 红危　临身按 ${escapeHtml(dashKey)} 闪避凝时</span>
        <span>〰 下段　按 ${escapeHtml(jumpKey)} 跃起踏波避开</span>
        <span>⬡ 擒投　按 ${escapeHtml(recallKey)} 截击，拼刀连按${escapeHtml(slashKey)}</span>
      </div>
      <p>${escapeHtml(recallKey)}蓄力 0.25 秒松开齐射；蓄满 0.58 秒或直接按 ${escapeHtml(crestKey)} 唤灵，命中见金环再按 ${escapeHtml(crestKey)} 追招。回听雨洞府可更换灵契，战中按 Esc 随时暂歇。</p>
      ${actionsHtml}
    </section>`, true, { kind: "field_guide" });
  }

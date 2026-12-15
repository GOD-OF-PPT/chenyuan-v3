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
    const key = act => formatKeyCodeShort(keybinds[act].kb);
    const moves = [
      ["W A S D", "八向走位，指针瞄准，滚轮切换目标"],
      ["左键 / "+key("slash"), "轻点出剑，按住四连，末击必暴"],
      ["右键 / "+key("recall"), "看金线接切手，线尽轻点爆印"],
      [key("pill"), "饮仙葫回血，空葫改用回春丹"],
      [key("meditate"), "吐纳吸取掉落，修满后渡劫"],
      ["Enter", "与近旁的人物或机关互动"],
      ["M / "+key("hub"), "查阅舆图 / 往返洞府"],
      ["T / "+key("photo"), "查看目标 / 定格摄影"]
    ];
    openModal(`<section class="field-guide">
      <div class="origin-head"><strong>${home ? "初入山门" : "暂歇片刻"}</strong><button type="button" data-modal-close>关闭 ×</button></div>
      <p>斜月后右键挑飞，双龙后破盾突刺，剑轮后聚敌，落星后重劈。筑基后按兵器与姿态切换六象。破势目标有三层剑印时可右键处决。</p>
      <dl>${moves.map(([k,desc])=>`<div><dt>${k}</dt><dd>${desc}</dd></div>`).join("")}</dl>
      <div class="counters">
        <span>◆ 金芒　临身按${key("dash")}反击</span><span>▲ 红危　${key("dash")}闪避凝时</span>
        <span>〰 下段　${key("jump")} 跃起避开</span><span>⬡ 擒投　拼刀时连按左键</span>
      </div>
      <p>右键蓄力 0.25 秒松开齐射。再蓄到 0.58 秒松开唤灵，也可直接按 0。命中见金环，再按 0 追击或结盾。换契请回洞府。战中按 Esc 暂停。</p>
      <button class="btn-gold" data-modal-close>${home ? "返回封面" : "继续问道"}</button>
    </section>`,true,{kind:"field_guide"});
  }

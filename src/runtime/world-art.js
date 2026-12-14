// V3. World painting, combat telegraph and annotation passes. No gameplay RNG in rendering.
const worldArt = (() => {
  const tau = 2 * Math.PI;
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const frac = (x) => x - Math.floor(x);
  const sample = (n) => frac(Math.sin(n * 12.9898 + 19.87) * 43758.5453);
  const serif = '"STKaiti","KaiTi","Songti SC","SimSun",serif';
  const sans = '"Microsoft YaHei","PingFang SC",sans-serif';
  let lastTime = 0,
    fog = null;
  let cache = null;
  function artTime(now, rm) {
    if (rm) return 0;
    if (!photoMode.active && !arena.paused) lastTime = now;
    return lastTime;
  }
  function offscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function petal(g, x, y, size, angle, color, scaleY = 1) {
    g.save();
    g.translate(x, y);
    g.scale(size, size * scaleY);
    g.rotate(angle);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-0.92, 0);
    g.bezierCurveTo(-0.43, -0.38, 0.24, -0.54, 1, 0);
    g.quadraticCurveTo(0.02, 0.66, -0.92, 0);
    g.fill();
    g.fillStyle = 'rgba(255,222,159,.34)';
    g.beginPath();
    g.moveTo(-0.85, 0);
    g.quadraticCurveTo(0.23, -0.3, 0.89, -0.04);
    g.lineTo(0.22, -0.12);
    g.fill();
    g.restore();
  }
  // Foreground branches are cached in two narrow corner strips outside the walkable diamond.
  function paintFoliage(mode, width, height, index) {
    const img = offscreen(width + 22, height + 12);
    const b = img.getContext('2d');
    if (index) {
      b.translate(img.width, 0);
      b.scale(-1, 1);
    }
    b.translate(20, 0);
    const red = mode === 'vol1';
    const gold = mode === 'vol2';
    const dark = red ? '#101919' : '#071f24';
    const leaf = red
      ? ['#681e17', '#994029', '#782619', '#c56126', '#42211c']
      : gold
        ? ['#87632d', '#986e2c', '#663b1d', '#704623', '#be8737']
        : ['#14423c', '#0d3937', '#0a2625', '#236158', '#193936'];
    const seed = index * 131 + 4;
    b.lineCap = 'round';
    const shoots = [
      [-0.1, 0.98, 0.37, 0.55],
      [0.11, 0.91, 0.78, 0.7],
      [-0.15, 0.67, 0.23, 0.3],
      [-0.04, 0.82, 0.51, 0.44],
    ];
    for (let j = 0; j < shoots.length; j++) {
      const [x0, y0, x1, y1] = shoots[j];
      const dx = x1 - x0,
        dy = y1 - y0;
      const jitter = (sample(j + seed) - 0.5) * 0.22;
      for (let k = 0; k < 5; k++) {
        const t = k / 5,
          t2 = t + 0.2;
        b.strokeStyle = dark;
        b.lineWidth = width * (0.046 - 0.038 * t);
        b.beginPath();
        b.moveTo((x0 + dx * t) * width, (y0 + dy * t + jitter * t) * height);
        b.lineTo((x0 + dx * t2) * width, (y0 + dy * t2 + jitter * t2) * height);
        b.stroke();
        const a0 = -1.61 + sample(seed + j * 13 + k) * 2.4;
        const xt = (x0 + dx * t2) * width,
          yt = (y0 + (dy + jitter) * t2) * height;
        for (let m = 0; m < 10; m++) {
          const q = seed + j * 40 + k * 11 + m;
          const ang = a0 + sample(q + 3) * 3 - 1.5;
          const s = width * (0.041 + 0.088 * sample(q + 11));
          const xc = xt + Math.cos(ang) * s * 1.47,
            yc = yt + Math.sin(ang) * s * 1.5;
          b.lineWidth = 0.8;
          b.beginPath();
          b.moveTo(xt, yt);
          b.lineTo(xc, yc);
          b.stroke();
          petal(b, xc, yc, s, ang, leaf[Math.floor(sample(q + 17) * leaf.length)]);
        }
      }
    }
    return img;
  }
  function mistBrush() {
    if (fog) return fog;
    fog = offscreen(384, 96);
    const layer = fog.getContext('2d');
    const puff = getGlowStamp('rgba(210,240,244,.27)');
    for (let k = 0; k < 90; k++) {
      const x = 52 + sample(k) * 273;
      const y = 47 + Math.sin(x * 0.024) * 11 + sample(k + 201) * 12;
      const r = 14 + sample(k + 828) * 35;
      layer.drawImage(puff, x - r, y - r * 0.5, r * 2, r);
    }
    return fog;
  }
  function layers(mode, w, h) {
    if (cache && mode === cache.mode && w === cache.w && h === cache.h) return cache;
    const leafy = ['vol1', 'vol2', 'sanctum'].includes(mode);
    const width = w * 0.103,
      height = h * 0.35;
    cache = {
      mode,
      w,
      h,
      fog: mistBrush(),
      fg: leafy ? [paintFoliage(mode, width, height, 0), paintFoliage(mode, width, height, 1)] : [],
    };
    return cache;
  }
  // Relative positions within the painted image, aligned through the same cover transform as the DOM.
  const lights = {
    vol1: [
      [0.56, 0.178],
      [0.584, 0.159],
      [0.86, 0.159],
      [0.885, 0.178],
      [0.127, 0.305],
      [0.159, 0.541],
      [0.85, 0.543],
    ],
    sanctum: [
      [0.16, 0.163],
      [0.346, 0.163],
      [0.144, 0.848],
      [0.824, 0.803],
    ],
    vol2: [
      [0.148, 0.47],
      [0.853, 0.47],
      [0.774, 0.2],
    ],
    vol3: [
      [0.079, 0.478],
      [0.92, 0.478],
      [0.197, 0.576],
      [0.803, 0.576],
    ],
    vol4: [
      [0.128, 0.363],
      [0.197, 0.303],
      [0.871, 0.363],
      [0.804, 0.303],
      [0.201, 0.686],
      [0.799, 0.686],
    ],
    vol5: [
      [0.164, 0.71],
      [0.836, 0.71],
      [0.5, 0.105],
    ],
  };
  function depthPass(mode, w, h, t, px, py, quality) {
    const c = layers(mode, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pale = mode === 'vol3' || mode === 'vol4';
    const lamp = getGlowStamp(pale ? 'rgba(85,243,224,.42)' : 'rgba(255,118,30,.58)');
    const iw = 1.08 * Math.max(w, (h * 16) / 9),
      ih = (iw * 9) / 16;
    (lights[mode] || []).forEach(([x, y], i) => {
      const u = (x - 0.5) * iw + w / 2 + px,
        v = (y - 0.5) * ih + h / 2 + py;
      const r = ih * (0.05 + 0.009 * Math.sin(t * 2.4 + i * 1.3));
      ctx.globalAlpha = 0.46 + 0.19 * Math.sin(t * 3 + i) + 0.1 * Math.sin(t * 7 + i * 2.5);
      ctx.drawImage(lamp, u - r, v - r, 2 * r, 2 * r);
    });
    if (mode === 'vol5' && game && ['spirit', 'ascended'].includes(game.realm) && !arena.celestialSpire) {
      const r = h * 0.47;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(getGlowStamp('rgba(255,150,64,.25)'), w / 2 - r, h * 0.09 - r, r * 2, r * 2);
      drawSprite(
        'vfx_celestial_time_dial',
        w / 2 + px,
        h * 0.076 + py,
        h * 0.38,
        false,
        false,
        0.48,
        1,
        1,
        t * 0.115,
      );
      ctx.globalCompositeOperation = 'source-over';
      drawSprite('world_gate', w / 2 + px, h * 0.073 + py, h * 0.204, false, false, 0.75);
    }
    // Soft mist behind the action, then a moving shadow on the ground.
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const size = w * (0.42 + 0.1 * i);
      const x = w * (i === 0 ? 0.045 : i === 1 ? 0.89 : 0.37) + px * 0.7 + Math.sin(t * 0.13 + i) * w * 0.097;
      const y = h * (i === 0 ? 0.3 : i === 1 ? 0.41 : 0.95) + py * 0.7;
      ctx.globalAlpha = mode === 'vol1' || mode === 'vol3' || mode === 'sanctum' ? 0.18 : 0.11;
      ctx.drawImage(c.fog, x - size / 2, y - size * 0.115, size, size * 0.23);
    }
    ctx.globalAlpha = 1;
    const sx = w * (0.3 + Math.sin(t * 0.17) * 0.26) + px * 0.33;
    ctx.drawImage(getGlowStamp('rgba(2,11,22,.15)'), sx - w * 0.29, h * 0.18 + py * 0.33, w * 0.58, h * 0.61);
    if (mode === 'vol1' && quality === 0) {
      // Thin rings dissipating into wet pavement. No extra gameplay entities or random calls.
      ctx.strokeStyle = '#b6ecff';
      ctx.lineWidth = 1.05;
      for (let i = 0; i < 32; i++) {
        const x = sample(i * 7 + 1) - 0.5,
          y = (sample(i * 2 + 1) - 0.5) * (1 - Math.abs(x) * 1.6);
        const phase = frac(t * 0.86 + i * 0.618);
        ctx.globalAlpha = 0.42 * (1 - phase) ** 2;
        ctx.beginPath();
        ctx.ellipse(w * (0.5 + x * 0.68), h * (0.54 + y * 0.53), 3 + phase * 23, 1.2 + phase * 8, 0, 0, tau);
        ctx.stroke();
      }
    }
    ctx.restore();
    return c;
  }
  function nearPass(c, t, rm, quality, px, py) {
    const { w, h, mode, fg } = c;
    ctx.save();
    if (fg.length) {
      const sway = rm ? 0 : Math.sin(t * 0.91) * 3.5;
      ctx.globalAlpha = 0.82;
      ctx.drawImage(fg[0], -20 + px, h - fg[0].height + 10 + py + sway);
      ctx.drawImage(fg[1], w - fg[1].width + 20 + px, h - fg[1].height + 10 + py - sway);
    }
    if (!rm) {
      const count = quality === 0 ? 30 : 14;
      for (let i = 0; i < count; i++) {
        const phase = sample(i + 107) * tau;
        const up = !fg.length && mode !== 'vol3';
        const y = frac(sample(i + 29) + t * (0.037 + sample(i) * 0.06) * (up ? -1 : 1));
        const x = frac(sample(i + 6) + y * (i % 2 ? 0.19 : -0.2) + Math.sin(phase + t * 0.86) * 0.045);
        const r = 2 + sample(i + 39) * 6;
        const nearCenter = Math.abs(x - 0.5) < 0.3 && Math.abs(y - 0.5) < 0.27;
        ctx.globalAlpha = Math.sin(y * Math.PI) * (nearCenter ? 0.18 : 0.84);
        if (fg.length) {
          petal(
            ctx,
            x * w,
            y * h,
            r,
            phase + t * 1.1,
            mode === 'sanctum' ? '#ffc0ac' : mode === 'vol1' ? '#ff7936' : '#ffda7d',
            0.32 + 0.54 * Math.abs(Math.sin(t * 1.9 + phase)),
          );
        } else if (up) {
          const tint = mode === 'vol4' ? 'rgba(102,255,190,.51)' : 'rgba(251,201,103,.58)';
          ctx.drawImage(getGlowStamp(tint), x * w - r, y * h - r, 2 * r, 2 * r);
          ctx.fillStyle = '#fff1cf';
          ctx.fillRect(x * w - 0.65, y * h - r * 0.29, 1.4, r * 0.56);
        }
      }
    }
    ctx.restore();
  }

  const warning = {
    gold: { color: '#ffd865', rune: '反', action: 'dash', title: '识破', sides: 4 },
    red: { color: '#ff6471', rune: '危', action: 'dash', title: '闪避', sides: 3 },
    low: { color: '#58f3dc', rune: '跃', action: 'jump', title: '跃起', sides: 0 },
    grab: { color: '#ffa14c', rune: '擒', action: 'recall', title: '拼刀', sides: 6 },
  };
  function danger(e) {
    const shape = getEnemyAttackSpec(e);
    const kind = e.grabWindup ? 'grab' : e.lowSweepWindup ? 'low' : e.perilous ? 'red' : 'gold';
    const data = warning[kind];
    const ready = e.grabWindup || e.mirrorTimer > 0 || e.timer <= counterWindowSec(e, game);
    const progress = 1 - clamp(e.timer / (e.curWindupTotal || e.windupDur || 0.8));
    const binds = keybinds[data.action];
    const key =
      GamepadSystem.inputMode === 'pad' && binds.padBtn != null
        ? binds.padGlyph
        : binds.mouseLabel || formatKeyCodeShort(binds.kb);
    return { e, shape, data, ready, progress, key };
  }
  // One source of geometry for collision logic and telegraphs. Keep the boundary
  // visible for the full wind-up. The inner line shows remaining time.
  function groundSignal({ e, shape: s, data: { color }, ready, progress: p }) {
    const weight = ready ? 1 : 0.76;
    function paintZone(thin = false) {
      ctx.lineJoin = 'round';
      ctx.globalAlpha = thin ? 0.07 : 0.15 + p * 0.14;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.61;
      ctx.strokeStyle = '#06141d';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = weight;
      ctx.strokeStyle = color;
      ctx.lineWidth = ready ? 2.65 : 1.85;
      ctx.stroke();
    }
    function progressLine() {
      ctx.globalAlpha = weight;
      ctx.strokeStyle = ready ? '#fffbe4' : color;
      ctx.lineWidth = ready ? 2.15 : 1.4;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(s.x ?? e.x, s.y ?? e.y + s.originYOff);
    if (s.shape === 'rect' || s.shape === 'cross') {
      const count = s.shape === 'rect' ? 1 : s.arms || 4;
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate(s.ang + (i * Math.PI) / 2);
        ctx.beginPath();
        ctx.rect(0, -s.halfW, s.len, s.halfW * 2);
        paintZone();
        const g = ctx.createLinearGradient(0, 0, s.len, 0);
        g.addColorStop(0, color + '00');
        g.addColorStop(1, color + '70');
        ctx.fillStyle = g;
        ctx.fillRect(0, -s.halfW, s.len * p, s.halfW * 2);
        ctx.beginPath();
        const x = 8 + (s.len - 9) * p;
        ctx.moveTo(x - 10, -s.halfW + 2);
        ctx.lineTo(x, 0);
        ctx.lineTo(x - 10, s.halfW - 2);
        progressLine();
        ctx.restore();
      }
    } else if (s.shape === 'cone') {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s.len, s.ang - s.spread, s.ang + s.spread);
      ctx.closePath();
      paintZone(true);
      const offsets =
        s.kind === 'blood_claw'
          ? e.partSevered
            ? [0]
            : [-0.36, 0, 0.36]
          : s.kind === 'frost_barrage' || e.enraged
            ? [-0.44, -0.22, 0, 0.22, 0.44]
            : [-0.24, 0, 0.24];
      for (const offset of offsets) {
        const a = s.ang + offset;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * s.len, Math.sin(a) * s.len);
        ctx.globalAlpha = 0.67;
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s.len * p, s.ang - s.spread, s.ang + s.spread);
      progressLine();
      if (s.frostPoolR > 0) {
        ctx.beginPath();
        ctx.ellipse(s.aimX - e.x, s.aimY - e.y - s.originYOff, s.frostPoolR, s.frostPoolR * 0.56, 0, 0, tau);
        ctx.strokeStyle = '#a1efff';
        ctx.fillStyle = 'rgba(74,186,255,.21)';
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r, s.r * s.ellY, 0, 0, tau);
      if (s.kind === 'sweep') ctx.setLineDash([11, 6]);
      paintZone(s.kind === 'sweep');
      ctx.setLineDash([]);
      const r = s.r * (0.12 + 0.88 * p);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * s.ellY, 0, 0, tau);
      progressLine();
      if (s.kind === 'sky_bolt') {
        const g = ctx.createLinearGradient(0, -190, 0, 0);
        g.addColorStop(0, color + '00');
        g.addColorStop(1, color + '99');
        ctx.fillStyle = g;
        ctx.fillRect(-2, -190, 4, 190);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * s.r, Math.sin(a) * s.r * s.ellY);
          ctx.lineTo(Math.cos(a) * (s.r + 8), Math.sin(a) * (s.r * s.ellY + 8));
          progressLine();
        }
      }
    }
    ctx.restore();
  }

  function seal({ data: d, ready, progress: p, key }, x, y, width) {
    const color = d.color;
    ctx.save();
    ctx.translate(x - width / 2, y);
    const h = 13,
      r = d.sides === 3 ? 20 : 17;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(5,18,25,.95)';
    ctx.beginPath();
    ctx.moveTo(r, -h);
    ctx.lineTo(width - 5, -h);
    ctx.lineTo(width, 0);
    ctx.lineTo(width - 5, h);
    ctx.lineTo(r, h);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.62;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = ready ? '#fffbd4' : color;
    ctx.fillRect(24, h - 1, (width - 30) * p, 2.4);
    ctx.translate(15, 0);
    ctx.beginPath();
    if (d.sides) {
      for (let k = 0; k < d.sides; k++) {
        const angle = (k * tau) / d.sides - Math.PI / 2;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r + (d.sides === 3 ? 3 : 0));
      }
      ctx.closePath();
    } else {
      ctx.arc(0, 0, 15, 0, tau);
    }
    ctx.strokeStyle = '#04141a';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.fillStyle = ready ? color : '#071c26';
    ctx.fill();
    ctx.strokeStyle = ready || a11ySettings.colorblindGlyphs ? '#fff6ce' : color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = ready ? '#07161f' : color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px ' + serif;
    ctx.fillText(d.rune, 0, d.sides === 3 ? 3 : 1);
    if (!d.sides) {
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.quadraticCurveTo(-8, 7, 0, 12);
      ctx.quadraticCurveTo(8, 17, 16, 12);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.font = 'bold 14px ' + sans;
    ctx.textAlign = 'left';
    ctx.fillStyle = ready ? '#fff9df' : color;
    ctx.fillText(key + ' ' + d.title, 24, 1);
    ctx.restore();
  }
  function enemyMeter(e, x, y, width) {
    const hp = clamp(e.hp / Math.max(1, e.maxHp));
    const guard = clamp(e.posture / Math.max(1, e.maxPosture));
    const extra =
      e.wardHp > 0 && e.maxWardHp > 0
        ? ['#80ecff', e.wardHp / e.maxWardHp]
        : e.isBoss && !e.partSevered && e.maxPartHp > 0
          ? ['#ff97cc', e.partHp / e.maxPartHp]
          : e.frontShieldHp > 0 && e.maxFrontShieldHp > 0
            ? ['#ffc464', e.frontShieldHp / e.maxFrontShieldHp]
            : null;
    const h = extra ? 12 : 9;
    ctx.save();
    ctx.translate(Math.round(x - width / 2), Math.round(y - h / 2));
    ctx.fillStyle = 'rgba(4,14,19,.92)';
    ctx.fillRect(-2, -1, width + 4, h + 1);
    ctx.fillStyle = e.isTreasure ? '#f8d277' : e.enraged ? '#ed363e' : '#de5451';
    ctx.fillRect(0, 0, width * hp, 4);
    ctx.fillStyle = 'rgba(255,217,184,.68)';
    ctx.fillRect(0, 0, width * hp, 1);
    ctx.fillStyle = '#f4d18d';
    ctx.fillRect(0, 5, width * guard, 2);
    if (extra) {
      ctx.fillStyle = extra[0];
      ctx.fillRect(0, 8, width * clamp(extra[1]), 2);
    }
    if (e.isBoss) {
      ctx.strokeStyle = '#e0be7c';
      ctx.lineWidth = 1;
      ctx.strokeRect(-2.5, -1.5, width + 5, h + 2);
    }
    const marks = clamp(e.swordMarks || 0, 0, 6);
    if (marks) {
      ctx.fillStyle = marks === 6 ? '#ffcb53' : '#83f6ec';
      ctx.strokeStyle = '#061623';
      ctx.lineWidth = 1;
      for (let i = 0; i < marks; i++) {
        ctx.beginPath();
        const x0 = i * 7 + 2;
        ctx.moveTo(x0 - 1, h + 4);
        ctx.lineTo(x0 + 5, h - 1);
        ctx.lineTo(x0 + 4, h + 4);
        ctx.lineTo(x0 - 2, h + 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const hubNames = {
    八卦太虚丹炉: '控火',
    天工星火剑炉: '天工剑炉',
    青云天命悬赏榜: '悬赏榜',
    云岚百宝坊市: '百宝坊',
    试剑鸿蒙石: '试剑石',
    出征: '出征',
  };
  const roles = { shield_vanguard: '盾卫', hex_chanter: '妖师', flank_assassin: '影袭' };
  function plate(text, sub, x, y, w, h, color, plain) {
    const tint = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y);
    tint.addColorStop(0, 'rgba(3,16,24,0)');
    tint.addColorStop(0.18, 'rgba(5,20,25,.80)');
    tint.addColorStop(0.5, 'rgba(4,17,23,.89)');
    tint.addColorStop(0.82, 'rgba(5,20,25,.80)');
    tint.addColorStop(1, 'rgba(3,16,24,0)');
    ctx.fillStyle = tint;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    if (!plain) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.73;
      ctx.fillRect(x - w * 0.34, y + h / 2 - 1, w * 0.68, 1);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px ' + serif;
    ctx.fillStyle = plain ? color : '#fff5da';
    ctx.fillText(text, x, y + (sub ? -9 : 1), w - 16);
    if (sub) {
      ctx.font = '13px ' + sans;
      ctx.fillStyle = color;
      ctx.fillText(sub, x, y + 10, w - 16);
    }
  }
  function annotate(annotations, signals, w, h, rm) {
    if (cutscene.active || (photoMode.active && photoMode.uiHidden)) return;
    const level = a11ySettings.combatNoticeLevel;
    const full = level === 'full',
      tiny = level === 'minimal';
    const occupied = [],
      p = arena.player;
    const list = arena.enemies;
    function reserve(x, y, width, height, tries = 4, force = false) {
      let top = Math.round(y);
      x = clamp(Math.round(x), width / 2 + 6, w - width / 2 - 6);
      for (let i = 0; i <= tries; i++) {
        const b = occupied.find(
          (r) => Math.abs(x - r.x) < (r.width + width) / 2 + 3 && Math.abs(top - r.y) < (r.height + height) / 2 + 3,
        );
        if (!b) break;
        if (i === tries && !force) return null;
        top = b.y - (b.height + height) / 2 - 4;
      }
      if (top < height / 2 + 6 && !force) return null;
      const point = { x, y: Math.round(Math.max(height / 2 + 6, top)), width, height };
      occupied.push(point);
      return point;
    }
    ctx.save();
    const aimHere = (e) => Math.hypot(pointer.x - e.x, pointer.y - e.y) < (e.r || 32) + 10;
    if (game && p) occupied.push({ x: p.x, y: p.y - 16 - (p.z || 0), width: 48, height: 91 });
    const meterY = (e) => e.y - (e.airborneZ || 0) - (e.isBoss ? 90 : 65);
    for (const e of list) {
      if (e.isTitan) continue;
      occupied.push({
        x: e.x,
        y: e.y - 14 - (e.airborneZ || 0),
        width: e.isBoss ? 74 : 53,
        height: e.isBoss ? 100 : 66,
      });
    }
    // Reserve timing advice before ornamental text. Distinct shapes work without emoji fonts.
    for (const s of signals) {
      ctx.font = 'bold 14px ' + sans;
      const sw = ctx.measureText(s.key + ' ' + s.data.title).width + 50;
      const point = reserve(s.e.x, meterY(s.e) - 30, sw, 33, 9, true);
      if (meterY(s.e) - point.y > 48) {
        ctx.globalAlpha = 0.77;
        ctx.strokeStyle = s.data.color;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(point.x, point.y + 14);
        ctx.lineTo(s.e.x, meterY(s.e) - 8);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      seal(s, point.x, point.y, sw);
    }
    const canDetonate =
      p &&
      p.recallCd <= 0 &&
      (p.z || 0) <= 14 &&
      !(p.comboWindow > 0.25 && (arena.morphCd || 0) <= 0) &&
      !(arena.cloudFlight?.active || arena.mountState?.active || arena.astralForm?.active);
    for (const e of list) {
      if (e.isTitan || (e.isDummy && e.hp >= e.maxHp && !e.swordMarks && e.state !== 'windup' && !aimHere(e)))
        continue;
      const mw = e.isBoss ? 94 : 50;
      const pt = reserve(e.x, meterY(e), mw + 4, e.swordMarks ? 24 : 14, 6);
      if (!pt) continue;
      enemyMeter(e, pt.x, pt.y, mw);
      if (e.state === 'windup') continue;
      const label = e.isTreasure
        ? '聚宝 ' + Math.ceil(e.timer) + 's'
        : e.state === 'stun'
          ? '破势'
          : e.mirrorTimer > 0
            ? '一闪破镜'
            : e.wardHp > 0
              ? '重击破盾'
              : e.swordMarks >= 3 && (aimHere(e) || e === arena.softLockTarget)
                ? canDetonate
                  ? '右键爆剑'
                  : '剑印 ×' + e.swordMarks
                : roles[e.tacticalRole] || ((full || aimHere(e)) && e.variantTag && !e.isBoss ? e.variantTag : '');
      if (label) {
        const box = reserve(pt.x, pt.y - 20, label.length * 14 + 20, 21, 1);
        if (box)
          plate(label, '', box.x, box.y, box.width, box.height, e.state === 'stun' ? '#8ffff0' : '#ffde92', true);
      }
    }
    for (const it of annotations) {
      const text = String(it.text || '').replace(/^[^\u4e00-\u9fff\w]+/u, '');
      const focus = Boolean(it.showSub && it.subText);
      let main = text;
      let sub = focus ? it.subText : '';
      const rescue = text.includes('围困');
      if (rescue) {
        main = '沈清禾 · 求援';
        sub = '';
      } else if (arena.sanctumMode && !focus && !full) {
        const title = text.split(' · ')[0];
        main = hubNames[title] || title;
      }
      if (!full && !arena.sanctumMode && list.length && !focus && !rescue && !it.showSub && !/阵眼|道韵/.test(main))
        continue;
      const bw = Math.min(w * 0.75, Math.max(main.length * 15, sub.length * 13) + 36);
      const bh = sub ? 43 : 23;
      // In a short window keep the market, scripture and companion labels
      // out of the two fixed dojo controls. Place them below the upper row.
      const below = arena.sanctumMode && it.y - bh < 111 && Math.abs(it.x - w * 0.5) < 290;
      const box = reserve(it.x, below ? it.y + 106 + bh / 2 : it.y - bh / 2, bw, bh, focus ? 6 : 2);
      if (!box) continue;
      plate(main, sub, box.x, box.y, bw, bh, rescue ? '#99f6e0' : it.accentCol, !focus && !rescue);
    }
    let bannerCount = 0,
      damageCount = 0;
    const hasThreat = signals.length > 0;
    const floats = arena.floats;
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      if (f.alpha <= 0.05) continue;
      const banner = f.isBannerFloat || f.text.length > 8;
      if (banner) {
        if (!full && ((tiny && !f.isPerilous) || bannerCount || (hasThreat && !f.isPerilous))) continue;
        if (!full && hasThreat && /暗金夺命投|下段危|木人横扫|金芒喂招/.test(f.text)) continue;
        bannerCount++;
      } else {
        if (!full && (damageCount >= (tiny ? 2 : hasThreat ? 3 : 6) || f.age > 0.68)) continue;
        damageCount++;
      }
      const text = f.text.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '').replace(/[！!]{2,}/g, '！');
      const age = f.age;
      const pop = !rm && f.isCrit && age < 0.1 ? 1.12 - age * 1.2 : 1;
      const size = clamp(f.size, 13, banner ? 18 : 20) * pop;
      ctx.font = 'bold ' + size + 'px ' + (banner ? serif : sans);
      const width = Math.min(w * 0.64, Math.ceil(ctx.measureText(text).width) + 6);
      const pt = reserve(f.x, f.y - (banner ? 19 : 10), width, size + 2, full ? 9 : 4);
      if (!pt) continue;
      ctx.globalAlpha = clamp(f.alpha);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5,14,20,.86)';
      ctx.strokeText(text, pt.x, pt.y, width);
      ctx.fillStyle = f.color;
      ctx.fillText(text, pt.x, pt.y, width);
    }
    ctx.restore();
  }

  // Tapered calligraphic stroke for ordinary slashes; named weapon techniques retain their spline.
  function blade(sl, rm) {
    const u = clamp(sl.t),
      weight = 1 - u;
    const radius = sl.r * (0.48 + 0.62 * u);
    const width = (sl.heavy ? 22 : 12) * (0.42 + 0.58 * weight);
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(1, 0.64);
    ctx.rotate(sl.ang);
    // Joined varying-width ribbon around an exact circular arc.
    ctx.beginPath();
    ctx.arc(0, 0, radius, -1.18, 1.18);
    for (let k = 12; k >= 0; k--) {
      const t = k / 12,
        a = t * 2.36 - 1.18;
      const r = radius - width * Math.sin(t * Math.PI) * (0.45 + 0.8 * t);
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(radius - width, 0, radius, 0);
    g.addColorStop(0, sl.color || '#7cf3d0');
    g.addColorStop(1, '#fffbd7');
    ctx.fillStyle = g;
    ctx.globalAlpha = weight * 0.82;
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, -1.05, 0.94);
    ctx.stroke();
    if (!rm && sl.heavy) {
      for (let i = 0; i < 7; i++) {
        const a0 = sample(i) * 2 - 1;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 6 + sample(i + 20) * 18, a0, a0 + 0.16);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Reconstruct the actual object-fit:cover viewport, including its pan and zoom,
  // before cropping a movie panel. A raw drawImage would stretch the ground and
  // move all landmarks relative to the actors on non-16:9 displays.
  function composite(out, bg, stage) {
    const w = stage.width,
      h = stage.height;
    const ow = out.canvas.width,
      oh = out.canvas.height;
    const scale = Math.max(ow / w, oh / h);
    out.save();
    out.translate((ow - w * scale) * 0.5, (oh - h * scale) * 0.5);
    out.scale(scale, scale);
    out.fillStyle = '#061015';
    out.fillRect(0, 0, w, h);
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const view = stage.getBoundingClientRect(),
        rect = bg.getBoundingClientRect();
      const rx = w / (view.width || w),
        ry = h / (view.height || h);
      const bw = rect.width * rx,
        bh = rect.height * ry;
      const cx = (rect.x - view.x) * rx + bw / 2,
        cy = (rect.y - view.y) * ry + bh / 2;
      const ratio = Math.max(bw / bg.naturalWidth, bh / bg.naturalHeight);
      const dw = bg.naturalWidth * ratio,
        dh = bg.naturalHeight * ratio;
      out.filter = bg.style.filter || getComputedStyle(bg).filter || 'none';
      out.drawImage(bg, cx - dw / 2, cy - dh / 2, dw, dh);
    }
    out.filter = stage.style.filter || 'none';
    out.drawImage(stage, 0, 0);
    out.filter = 'none';
    const radius = Math.hypot(w * 0.5, h * 0.52);
    const shade = out.createRadialGradient(w * 0.5, h * 0.52, 0, w * 0.5, h * 0.52, radius);
    shade.addColorStop(0.46, 'rgba(2,8,11,0)');
    shade.addColorStop(1, 'rgba(2,8,11,.48)');
    out.fillStyle = shade;
    out.fillRect(0, 0, w, h);
    out.restore();
  }
  function forgeMotes(x, y, kind, t, rm) {
    const spark = kind === 'taixu_craft_forge';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3);
    const tint = kind === 'taixu_craft_alchemy' ? 'rgba(188,125,244,.61)' : 'rgba(255,124,45,.62)';
    ctx.drawImage(getGlowStamp(tint), x - 40, y - 38, 80, 58);
    if (!rm) {
      ctx.fillStyle = spark ? '#ffd479' : '#e4fff8';
      for (let k = 0; k < 8; k++) {
        const phase = frac(t * (spark ? 1.1 : 0.49) + k * 0.683);
        const u = x + Math.sin(k * 54 + phase * 3) * 17,
          v = y - 16 - phase * 41;
        ctx.globalAlpha = 0.87 * (1 - phase);
        if (spark) ctx.fillRect(u, v, 1.3, 3);
        else ctx.drawImage(getGlowStamp('rgba(223,255,249,.36)'), u - 8, v - 8, 16, 16);
      }
    }
    ctx.restore();
  }
  return { artTime, depthPass, nearPass, danger, groundSignal, annotate, blade, composite, forgeMotes };
})();

  const SVG = {
    sword: `<svg class="svg-ico" viewBox="0 0 24 24"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4"/></svg>`,
    spark: `<svg class="svg-ico" viewBox="0 0 24 24"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z"/></svg>`,
    crown: `<svg class="svg-ico" viewBox="0 0 24 24"><path d="M3 18h18M4 15l2-9 6 5 6-5 2 9H4z"/></svg>`
  };

  // ==================== 1. WEB AUDIO FOLEY, TAIKO DRUM, METALLIC CLANG & GUOFENG BGM ====================
  const Sound = {
    ctx: null, muted: false, bgmEnabled: true, bgmStep: 0, noiseBuf: null,
    bgmFilter: null, bgmDuckGain: null, reverbNode: null, reverbWet: null,
    duckState: { active: false, hz: 18500, gain: 1.0, restoreTimer: null },
    rainCtx: null, rainSrc: null, rainFilter: null, rainGain: null, rainBuf: null,
    rainState: { level: "off", targetGain: 0, filterHz: 1450 },
    cueLog: [],
    lastCue: null,
    recordCue(cue, tier = "ui", meta = {}) {
      const stemKey = meta && meta.stem ? meta.stem : null;
      const stemVal = stemKey && this.stems && typeof this.stems[stemKey] === "number" ? this.stems[stemKey] : 1.0;
      const stemMuted = stemVal <= 0.0005;
      const rec = Object.assign({}, meta, {
        cue,
        tier,
        ts: Date.now(),
        audible: Boolean(this.ctx && !this.muted && !stemMuted),
        stemMuted,
        stemVal: Number(stemVal.toFixed(2))
      });
      this.lastCue = rec;
      this.cueLog.push(rec);
      if (this.cueLog.length > 40) this.cueLog.shift();
      return rec;
    },
    getCueLog() {
      return this.cueLog.slice();
    },
    clearCueLog() {
      this.cueLog.length = 0;
      this.lastCue = null;
    },
    ensure() {
      if (this.muted) return null;
      if (typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      if (this.ctx && !this.noiseBuf) {
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : .86;
        const ceiling = this.ctx.createDynamicsCompressor();
        ceiling.threshold.value = -11;
        ceiling.ratio.value = 5;
        ceiling.attack.value = .003;
        ceiling.release.value = .165;
        this.master.connect(ceiling).connect(this.ctx.destination);
        const sr = this.ctx.sampleRate;
        // Full 1.5s un-decayed noise buffer so sweeps (jadeVoice, slash, dash, thunder) never truncate early
        const len = Math.floor(sr * 1.5);
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;

        // V16 BGM Dynamic Low-Pass Filter + Sidechain Ducking Bus
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = "lowpass";
        this.bgmFilter.frequency.value = 18500;
        this.bgmFilter.Q.value = 0.9;
        this.bgmDuckGain = this.ctx.createGain();
        this.bgmDuckGain.gain.value = 1.0;
        this.bgmFilter.connect(this.bgmDuckGain).connect(this.master || this.ctx.destination);

        // V16 Procedural Stereo Canyon-Shrine Spatial Convolver Reverb (1.25s tail)
        try {
          const irLen = Math.floor(sr * 1.25);
          const irBuf = this.ctx.createBuffer(2, irLen, sr);
          for (let ch = 0; ch < 2; ch++) {
            const cd = irBuf.getChannelData(ch);
            for (let i = 0; i < irLen; i++) {
              const t = i / irLen;
              const early = (i === Math.floor(sr * 0.028) || i === Math.floor(sr * 0.061)) ? 0.55 : 0;
              cd[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, 2.75) * 0.48) + early;
            }
          }
          this.reverbNode = this.ctx.createConvolver();
          this.reverbNode.buffer = irBuf;
          this.reverbWet = this.ctx.createGain();
          this.reverbWet.gain.value = 0.24;
          this.reverbNode.connect(this.reverbWet).connect(this.master || this.ctx.destination);
        } catch (e) {}
      }
      return this.ctx;
    },
    lastPanVal: 0,
    lastSurface: "stone",
    stems: { guqin: 1.0, chime: 1.0, drum: 1.0, blade: 1.0, reverb: 1.0 },
    connectSfxOut(node, wetSend = 0.28, worldX = null) {
      wetSend = wetSend * (this.stems ? this.stems.reverb : 1.0);
      if (!this.ctx) return;
      let outNode = node;
      if (worldX !== null && typeof this.ctx.createStereoPanner === "function") {
        try {
          const cv = document.getElementById("fx-canvas");
          const w = (cv && cv.width) ? cv.width : 1440;
          const refX = (arena && arena.player) ? arena.player.x : w * 0.5;
          const pan = Math.max(-0.92, Math.min(0.92, (worldX - refX) / (w * 0.45)));
          this.lastPanVal = Number(pan.toFixed(2));
          const panner = this.ctx.createStereoPanner();
          panner.pan.setValueAtTime(pan, this.ctx.currentTime);
          node.connect(panner);
          outNode = panner;
        } catch (e) {}
      }
      outNode.connect(this.master || this.ctx.destination);
      if (this.reverbNode && wetSend > 0) {
        const sg = this.ctx.createGain();
        sg.gain.value = wetSend;
        outNode.connect(sg).connect(this.reverbNode);
      }
    },
    footstep(surface = "stone", worldX = null) {
      this.lastSurface = surface;
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      if (surface === "water") {
        // Crisp shallow spirit-spring splash droplets
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(680 + Math.random() * 240, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.065);
        g.gain.setValueAtTime(0.032, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
        osc.connect(g); this.connectSfxOut(g, 0.35, worldX);
        osc.start(now); osc.stop(now + 0.08);
      } else if (surface === "jade") {
        // Crystalline Sanctum white-jade step tap
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1320 + Math.random() * 140, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.045);
        g.gain.setValueAtTime(0.026, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
        osc.connect(g); this.connectSfxOut(g, 0.32, worldX);
        osc.start(now); osc.stop(now + 0.06);
      } else if (surface === "scorch") {
        // Gritty sword-graveyard gravel & ember step
        if (this.noiseBuf) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(980 + Math.random() * 220, now);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.035, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          src.connect(bp).connect(g); this.connectSfxOut(g, 0.14, worldX);
          src.start(now);
        }
      } else {
        // Solid mossy bluestone tap
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(195 + Math.random() * 35, now);
        osc.frequency.exponentialRampToValueAtTime(72, now + 0.05);
        g.gain.setValueAtTime(0.034, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g); this.connectSfxOut(g, 0.18, worldX);
        osc.start(now); osc.stop(now + 0.06);
      }
    },
    airLandWhoosh(surface = "stone", worldX = null) {
      this.footstep(surface, worldX);
      const ctx = this.ensure();
      if (!ctx || this.muted || !this.noiseBuf) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(860, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(lp).connect(g); this.connectSfxOut(g, 0.24, worldX);
      src.start(now);
    },
    spatialSwordHum(worldX) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(740 + Math.random() * 180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
      g.gain.setValueAtTime(0.022, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      osc.connect(g); this.connectSfxOut(g, 0.22, worldX);
      osc.start(now); osc.stop(now + 0.13);
    },
    soulManifestRoar() {
      this.triggerDucking(360, 0.26, 900);
      this.drum(0.30);
      this.bianzhong(329.63, 0.12);
      this.clang(0.72, 0.16);
    },
    bladeClashGrind() {
      this.clang(1.55, 0.14);
      setTimeout(() => this.clang(1.72, 0.11), 55);
    },
    triggerDucking(lowpassHz = 380, duckVol = 0.26, holdMs = 1250) {
      this.duckState.active = true;
      this.duckState.hz = lowpassHz;
      this.duckState.gain = duckVol;
      const ctx = this.ensure();
      if (ctx && this.bgmFilter && this.bgmDuckGain) {
        const now = ctx.currentTime;
        this.bgmFilter.frequency.cancelScheduledValues(now);
        this.bgmDuckGain.gain.cancelScheduledValues(now);
        this.bgmFilter.frequency.setTargetAtTime(lowpassHz, now, 0.035);
        this.bgmDuckGain.gain.setTargetAtTime(duckVol, now, 0.028);
      }
      if (this.duckState.restoreTimer) clearTimeout(this.duckState.restoreTimer);
      this.duckState.restoreTimer = setTimeout(() => {
        this.duckState.active = false;
        this.duckState.hz = 18500;
        this.duckState.gain = 1.0;
        if (this.ctx && this.bgmFilter && this.bgmDuckGain) {
          const t2 = this.ctx.currentTime;
          this.bgmFilter.frequency.setTargetAtTime(18500, t2, 0.18);
          this.bgmDuckGain.gain.setTargetAtTime(this.muted ? 0 : 1.0, t2, 0.16);
        }
      }, holdMs);
    },
    setMuted(nextMuted) {
      this.muted = Boolean(nextMuted);
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : .86, this.ctx.currentTime, .008);
      }
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.muted) {
          if (this.rainGain) {
            this.rainGain.gain.cancelScheduledValues(now);
            this.rainGain.gain.setValueAtTime(0, now);
          }
          if (this.bgmDuckGain) {
            this.bgmDuckGain.gain.cancelScheduledValues(now);
            this.bgmDuckGain.gain.setValueAtTime(0, now);
          }
          this.rainState.targetGain = 0;
        } else {
          if (this.bgmDuckGain) {
            const targetBgm = this.duckState && this.duckState.active ? this.duckState.gain : 1.0;
            this.bgmDuckGain.gain.cancelScheduledValues(now);
            this.bgmDuckGain.gain.setTargetAtTime(targetBgm, now, 0.05);
          }
          if (this.rainState && this.rainState.level && this.rainState.level !== "off") {
            this.syncRainAmbience(this.rainState.level, 0.25);
          }
        }
      } else if (this.muted) {
        this.rainState.targetGain = 0;
      }
      return this.muted;
    },
    ensureRainNodes() {
      if (!this.ctx || this.ctx.state !== "running" || this.muted) return false;
      if (this.rainCtx !== this.ctx) {
        if (this.rainSrc) {
          try { this.rainSrc.stop(); } catch (e) {}
        }
        this.rainCtx = this.ctx;
        this.rainSrc = null;
        this.rainFilter = null;
        this.rainGain = null;
        this.rainBuf = null;
      }
      if (this.rainSrc && this.rainFilter && this.rainGain) return true;
      try {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 2.0);
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.14) * 0.45;
        }
        // Smooth crossfade at loop seam so rain loop never clicks
        const seam = Math.min(2048, Math.floor(len * 0.04));
        for (let i = 0; i < seam; i++) {
          const t = i / seam;
          data[i] = data[i] * t + data[len - seam + i] * (1 - t);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 1450;
        filter.Q.value = 0.65;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(filter).connect(g).connect(this.master || this.ctx.destination);
        src.start();
        this.rainBuf = buf;
        this.rainSrc = src;
        this.rainFilter = filter;
        this.rainGain = g;
        return true;
      } catch (e) {
        return false;
      }
    },
    syncRainAmbience(level = "off", rampSec = 0.35) {
      const nextLevel = (level === "combat" || level === "calm") ? level : "off";
      this.rainState.level = nextLevel;
      const targetGain = nextLevel === "combat" ? 0.022 : nextLevel === "calm" ? 0.007 : 0;
      const targetHz = nextLevel === "combat" ? 1550 : 820;
      this.rainState.filterHz = targetHz;
      if (this.muted) {
        this.rainState.targetGain = 0;
        if (this.ctx && this.rainCtx === this.ctx && this.rainGain) {
          const now = this.ctx.currentTime;
          this.rainGain.gain.cancelScheduledValues(now);
          this.rainGain.gain.setTargetAtTime(0, now, 0.025);
        }
        return;
      }
      if (nextLevel === "off") {
        this.rainState.targetGain = 0;
        if (this.ctx && this.rainCtx === this.ctx && this.rainGain) {
          const now = this.ctx.currentTime;
          this.rainGain.gain.cancelScheduledValues(now);
          if (rampSec <= 0) this.rainGain.gain.setValueAtTime(0, now);
          else this.rainGain.gain.setTargetAtTime(0, now, Math.max(0.03, rampSec * 0.35));
        }
        return;
      }
      this.rainState.targetGain = targetGain;
      if (!this.ctx || this.ctx.state !== "running") return;
      if (!this.ensureRainNodes()) return;
      const now = this.ctx.currentTime;
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainFilter.frequency.cancelScheduledValues(now);
      if (rampSec <= 0) {
        this.rainGain.gain.setValueAtTime(targetGain, now);
        this.rainFilter.frequency.setValueAtTime(targetHz, now);
      } else {
        const tau = Math.max(0.05, rampSec * 0.38);
        this.rainGain.gain.setTargetAtTime(targetGain, now, tau);
        this.rainFilter.frequency.setTargetAtTime(targetHz, now, tau);
      }
    },
    settleRainAmbience(instant = false, durSec = 0.8) {
      const hasRain = Boolean(
        typeof arena !== "undefined" && arena && !arena.sanctumMode && (
          (typeof STAGES !== "undefined" && STAGES[arena.stageIdx] && STAGES[arena.stageIdx].particleKind === "rain_mist") ||
          (arena.bossDomain && arena.bossDomain.weather === "blood_rain")
        )
      );
      if (hasRain) {
        this.syncRainAmbience("calm", instant ? 0 : durSec);
      }
      if (!instant && !this.muted && this.ctx && this.ctx.state === "running") {
        this.triggerDucking(1150, 0.52, Math.round(durSec * 1000) + 320);
      }
    },
    pluck(freq = 392, dur = 0.36, vol = 0.085, type = "triangle", toBgmBus = false) {
      vol = vol * (this.stems ? this.stems.guqin : 1.0);
      if (vol <= 0.0005) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Short courses of a plucked string. Upper partials die earlier.
      const amplitude = type === "sine" ? [1, .18, .09] : [.86, .31, .18, .09];
      const body = ctx.createGain();
      body.gain.value = vol * .84;
      if (toBgmBus && this.bgmFilter) body.connect(this.bgmFilter);
      else this.connectSfxOut(body,.17);
      for (let n=0; n<amplitude.length; n++) {
        const voice = ctx.createOscillator();
        const env = ctx.createGain();
        const hz = freq * (n+1) * (1+.00053*n*n);
        const end = now + dur * (toBgmBus ? 1.53 : 1) / (1 + n*.53);
        voice.frequency.setValueAtTime(hz*1.009,now);
        voice.frequency.exponentialRampToValueAtTime(hz,now+.042);
        env.gain.setValueAtTime(0, now);
        env.gain.linearRampToValueAtTime(amplitude[n],now+.004);
        env.gain.exponentialRampToValueAtTime(.0005,Math.max(now+.01,end));
        voice.connect(env).connect(body);
        voice.start(now);
        voice.stop(end+.014);
      }
    },
    clang(pitch = 1.0, vol = 0.12) {
      vol = vol * (this.stems ? this.stems.blade : 1.0);
      if (vol <= 0.0005) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Metallic inharmonic bell partials
      [1180 * pitch, 1795 * pitch, 2640 * pitch].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.24);
        g.gain.setValueAtTime(vol / (idx + 1.2), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
        osc.connect(g); this.connectSfxOut(g, 0.36);
        osc.start(now);
        osc.stop(now + 0.28);
      });
      // Crisp steel air burst
      if (this.noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(3200 * pitch, now);
        bp.Q.setValueAtTime(3.2, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.85, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(bp).connect(ng).connect(this.master || ctx.destination);
        src.start(now);
      }
    },
    drum(vol = 0.2, toBgmBus = false) {
      vol = vol * (this.stems ? this.stems.drum : 1.0);
      if (vol <= 0.0005) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dest = (toBgmBus && this.bgmFilter) ? this.bgmFilter : (this.master || ctx.destination);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.30);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.38);
      // Crisp wooden mallet attack transient for non-BGM combat impacts
      if (!toBgmBus && this.noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const lp = ctx.createBiquadFilter();
        lp.type = "bandpass"; lp.frequency.setValueAtTime(420, now); lp.Q.value = 1.4;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.28, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        src.connect(lp).connect(ng).connect(dest);
        src.start(now, Math.random() * 0.7, 0.055);
      }
    },
    qiOrb(combo) {
      const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
      const f = scale[combo % scale.length];
      this.pluck(f, 0.32, 0.095, "sine");
      setTimeout(() => this.pluck(f * 1.5, 0.22, 0.055, "triangle"), 44);
    },
    dashWhoosh(worldX = null) {
      const bScale = this.stems ? this.stems.blade : 1.0;
      const ctx = (bScale > 0.0005) ? this.ensure() : null;
      if (bScale <= 0.0005 || !ctx || this.muted || !this.noiseBuf) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.Q.value = 1.45;
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1950, now + 0.032);
      bp.frequency.exponentialRampToValueAtTime(480, now + 0.125);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * bScale, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);
      src.connect(bp).connect(g);
      this.connectSfxOut(g, 0.16, worldX);
      src.start(now, Math.random() * 0.8, 0.14);
    },
    slash(heavy, step = 0, weapon = "sword", worldX = null) {
      const bScale = this.stems ? this.stems.blade : 1.0;
      const ctx = (bScale > 0.0005) ? this.ensure() : null;
      this.recordCue(heavy ? "slash_heavy" : "slash_light", heavy ? "heavy" : "light", { stem: "blade", step, weapon });
      if (bScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      const stroke = Math.floor(Math.max(0, step)) % 4;
      const jit = 0.93 + Math.random() * 0.14;
      const wPitch = weapon === "spear" ? 0.72 : weapon === "chakram" ? 1.24 : 1.0;
      const dur = [.125, .148, .195, .235][stroke] * (heavy && stroke < 2 ? 1.15 : 1);
      const whoosh = (offset, ratio, amplitude) => {
        if (!this.noiseBuf) return;
        const at = now + offset;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const air = ctx.createBiquadFilter();
        air.type = "bandpass";
        air.Q.value = weapon === "chakram" ? 3.2 : weapon === "spear" ? 1.6 : 1.25;
        const r = ratio * wPitch * jit;
        air.frequency.setValueAtTime(520 * r, at);
        air.frequency.exponentialRampToValueAtTime((heavy ? 1880 : 3180) * r, at + .026);
        air.frequency.exponentialRampToValueAtTime((heavy ? 310 : 680) * r, at + dur);
        const amp = ctx.createGain();
        amp.gain.setValueAtTime(.0001, at);
        amp.gain.linearRampToValueAtTime(amplitude * bScale, at + .020);
        amp.gain.exponentialRampToValueAtTime(.0003, at + dur);
        src.connect(air).connect(amp);
        this.connectSfxOut(amp, .15, worldX);
        src.start(at, Math.random() * 0.9);
        src.stop(at + dur + .01);
      };
      whoosh(0, [1.08, 1.32, .88, .72][stroke], heavy ? .26 : .19);
      if (stroke === 1 || stroke === 3) whoosh(stroke === 1 ? .044 : .064, .84, .14);
      // Crisp metallic blade shimmer (differentiated per weapon)
      const glint = ctx.createOscillator(), gg = ctx.createGain();
      glint.type = weapon === "chakram" ? "triangle" : "sine";
      const baseHz = (weapon === "spear" ? 1120 : weapon === "chakram" ? 1740 : 2150) * jit;
      glint.frequency.setValueAtTime(baseHz, now);
      glint.frequency.exponentialRampToValueAtTime(baseHz * (weapon === "chakram" ? 1.35 : 0.62), now + 0.085);
      gg.gain.setValueAtTime(0.0001, now);
      gg.gain.linearRampToValueAtTime((heavy ? 0.032 : 0.020) * bScale, now + 0.012);
      gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      glint.connect(gg); this.connectSfxOut(gg, 0.14, worldX);
      glint.start(now); glint.stop(now + 0.10);
      if (heavy) {
        const hum = ctx.createOscillator(), g = ctx.createGain();
        hum.type = "sine";
        hum.frequency.setValueAtTime(246 * jit, now);
        hum.frequency.exponentialRampToValueAtTime(72, now + .14);
        g.gain.setValueAtTime(.0002, now);
        g.gain.linearRampToValueAtTime(.075 * bScale, now + .018);
        g.gain.exponentialRampToValueAtTime(.0002, now + .17);
        hum.connect(g); this.connectSfxOut(g, .10, worldX);
        hum.start(now); hum.stop(now + .18);
      }
    },
    // Gliding partials over a full un-truncated filtered air or water stream.
    jadeVoice(kind, fromX, toX, reply = false) {
      const vol = this.stems?.blade ?? 1;
      if (this.muted || vol <= .0005) return;
      const ac = this.ensure();
      if (!ac) return;
      const at = ac.currentTime;
      const bird = kind === "crane";
      const notes = bird ? [1319, 1760, 1976, 1568] : [262, 392, 523, 784, 1047, 1568];
      if (reply) notes.reverse();
      notes.forEach((hz, i) => {
        const t = at + i * (bird ? .072 : .053), u = i / (notes.length - 1);
        const x = fromX + (toX - fromX) * u;
        const wave = ac.createOscillator(), g = ac.createGain();
        wave.type = "sine";
        wave.frequency.setValueAtTime(hz * (bird ? 1.11 : .58), t);
        wave.frequency.exponentialRampToValueAtTime(hz, t + (bird ? .092 : .044));
        wave.frequency.exponentialRampToValueAtTime(hz * (bird ? .86 : 1.08), t + .26);
        g.gain.setValueAtTime(.0001, t);
        g.gain.linearRampToValueAtTime(vol * (bird ? .032 : .054) / (1 + i * .18), t + .021);
        g.gain.exponentialRampToValueAtTime(.0001, t + .29);
        wave.connect(g); this.connectSfxOut(g, .28, x);
        wave.start(t); wave.stop(t + .31);
        if (!this.noiseBuf || i % 2) return;
        const noise = ac.createBufferSource(), band = ac.createBiquadFilter(), gain = ac.createGain();
        noise.buffer = this.noiseBuf; noise.loop = true;
        band.type = "bandpass";
        band.Q.value = bird ? .96 : 3.4;
        band.frequency.setValueAtTime(bird ? 3180 : 390, t);
        band.frequency.exponentialRampToValueAtTime(bird ? 320 : 1810, t + .34);
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.linearRampToValueAtTime(vol * (bird ? .115 : .155), t + .065);
        gain.gain.exponentialRampToValueAtTime(.0001, t + .38);
        noise.connect(band).connect(gain); this.connectSfxOut(gain, .2, x);
        noise.start(t, Math.random() * 0.7); noise.stop(t + .39);
      });
    },
    swordContact(x, guarded, step) {
      const scale = this.stems?.blade ?? 1;
      if (this.muted || scale <= .0005) return;
      const ac = this.ensure();
      if (!ac) return;
      const at = ac.currentTime;
      const jit = 0.94 + Math.random() * 0.12;
      const tone = guarded ? [780, 1290, 2240] : [175, 420, 880];
      const notes = [1, 1.125, 1.26, 1.5];
      tone.forEach((f, i) => {
        const sample = ac.createOscillator(), amp = ac.createGain();
        sample.type = i === 0 && !guarded ? "triangle" : "sine";
        const hz = f * (notes[step % 4] || 1) * jit;
        sample.frequency.setValueAtTime(hz, at);
        sample.frequency.exponentialRampToValueAtTime(hz * (guarded ? .94 : .52), at + .055);
        amp.gain.setValueAtTime((guarded ? .068 : .082) * scale / (i + 1), at);
        const duration = guarded ? .17 : .092;
        amp.gain.exponentialRampToValueAtTime(.0001, at + duration);
        sample.connect(amp); this.connectSfxOut(amp, .14, x);
        sample.start(at); sample.stop(at + duration + .005);
      });
      // Crisp 24ms blade-impact transient so light strikes feel tactile instead of soft sine blips!
      if (this.noiseBuf) {
        const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
        n.buffer = this.noiseBuf;
        f.type = "bandpass";
        f.frequency.setValueAtTime(guarded ? 3400 * jit : 1450 * jit, at);
        f.Q.value = guarded ? 3.5 : 1.1;
        ng.gain.setValueAtTime((guarded ? 0.11 : 0.095) * scale, at);
        ng.gain.exponentialRampToValueAtTime(0.0005, at + (guarded ? 0.055 : 0.036));
        n.connect(f).connect(ng); this.connectSfxOut(ng, 0.12, x);
        n.start(at, Math.random() * 0.8, 0.065);
      }
    },
    enemyDeathSfx(worldX = null, isBoss = false) {
      const bScale = this.stems ? this.stems.blade : 1.0;
      const ctx = (bScale > 0.0005) ? this.ensure() : null;
      if (bScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      if (this.noiseBuf) {
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = this.noiseBuf;
        bp.type = "bandpass"; bp.Q.value = 1.6;
        bp.frequency.setValueAtTime(isBoss ? 860 : 1380, now);
        bp.frequency.exponentialRampToValueAtTime(220, now + (isBoss ? 0.34 : 0.18));
        g.gain.setValueAtTime((isBoss ? 0.16 : 0.085) * bScale, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (isBoss ? 0.36 : 0.19));
        src.connect(bp).connect(g); this.connectSfxOut(g, 0.24, worldX);
        src.start(now, Math.random() * 0.7, 0.38);
      }
      const osc = ctx.createOscillator(), og = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(isBoss ? 293.66 : 523.25, now);
      osc.frequency.exponentialRampToValueAtTime(isBoss ? 146.83 : 329.63, now + (isBoss ? 0.42 : 0.14));
      og.gain.setValueAtTime((isBoss ? 0.09 : 0.038) * bScale, now);
      og.gain.exponentialRampToValueAtTime(0.0005, now + (isBoss ? 0.44 : 0.16));
      osc.connect(og); this.connectSfxOut(og, 0.26, worldX);
      osc.start(now); osc.stop(now + (isBoss ? 0.46 : 0.18));
    },
    fanfare() {
      const qScale = this.stems ? this.stems.guqin : 1.0;
      if (qScale > 0.0005) this.ensure();
      this.recordCue("fanfare", "ui", { stem: "guqin" });
      [261.63, 329.63, 392.0, 523.25, 659.25].forEach((n, i) => {
        setTimeout(() => this.pluck(n, 0.52, 0.105, "triangle"), i * 72);
      });
    },
    deflectClang() {
      // Sekiro / Black Myth style resonant bronze-steel parry ring!
      const bScale = this.stems ? this.stems.blade : 1.0;
      if (bScale > 0.0005) this.ensure();
      this.recordCue("deflect_clang", "deflect", { stem: "blade" });
      this.clang(1.42, 0.20);
      this.bianzhong(783.99, 0.11);
      this.drum(0.24);
    },
    shieldAbsorb(kind = "player") {
      const cScale = this.stems ? this.stems.chime : 1.0;
      const ctx = (cScale > 0.0005) ? this.ensure() : null;
      this.recordCue("shield_absorb", "block", { kind, stem: "chime" });
      if (cScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      const baseF = kind === "enemy" ? 460 : 620;
      [1.0, 1.498].forEach((ratio, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(baseF * ratio, now);
        osc.frequency.exponentialRampToValueAtTime(baseF * ratio * 0.78, now + 0.18);
        g.gain.setValueAtTime((idx === 0 ? 0.085 : 0.048) * cScale, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.20);
        osc.connect(g); this.connectSfxOut(g, 0.30);
        osc.start(now); osc.stop(now + 0.22);
      });
    },
    postureBreak() {
      const dScale = this.stems ? this.stems.drum : 1.0;
      const ctx = (dScale > 0.0005) ? this.ensure() : null;
      this.recordCue("posture_break", "break", { stem: "drum" });
      this.drum(0.30);
      this.clang(0.84, 0.18);
      this.bianzhong(440.0, 0.10);
      if (dScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(124, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
      g.gain.setValueAtTime(0.22 * dScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.39);
      sub.connect(g); this.connectSfxOut(g, 0.28);
      sub.start(now); sub.stop(now + 0.42);
    },
    playerHurt(isHeavy = false) {
      const dScale = this.stems ? this.stems.drum : 1.0;
      const ctx = (dScale > 0.0005) ? this.ensure() : null;
      this.recordCue("player_hurt", "hurt", { isHeavy: !!isHeavy, stem: "drum" });
      if (dScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isHeavy ? 156 : 188, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + (isHeavy ? 0.24 : 0.16));
      g.gain.setValueAtTime((isHeavy ? 0.20 : 0.14) * dScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.26 : 0.18));
      osc.connect(g); this.connectSfxOut(g, 0.18);
      osc.start(now); osc.stop(now + 0.28);
      if (this.noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(640, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime((isHeavy ? 0.09 : 0.055) * dScale, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        src.connect(lp).connect(ng); this.connectSfxOut(ng, 0.12);
        src.start(now);
      }
    },
    dialogueCue(subject) {
      const qScale = this.stems ? this.stems.guqin : 1.0;
      if (qScale > 0.0005) this.ensure();
      this.recordCue("dialogue_cue", "ui", { stem: "guqin" });
      if (qScale <= 0.0005) return;
      const theme=({shen:659.25,lu:329.63,yan:293.66,pei:587.33,player:493.88})[subject]||392;
      this.pluck(theme, 0.24, 0.047, "sine");
    },
    noticeCue(tier = 2) {
      const cScale = this.stems ? this.stems.chime : 1.0;
      if (cScale > 0.0005) this.ensure();
      this.recordCue("notice_cue", "ui", { noticeTier: tier, stem: "chime" });
      if (cScale <= 0.0005) return;
      this.bianzhong(tier <= 1 ? 659.25 : 587.33, tier <= 1 ? 0.065 : 0.042);
    },
    perilousGong(kind = "red") {
      const cScale = this.stems ? this.stems.chime : 1.0;
      const ctx = (cScale > 0.0005) ? this.ensure() : null;
      this.recordCue("perilous_gong", "ui", { perilous: true, kind, stem: "chime" });
      if (kind !== "gold") this.triggerDucking(460, 0.36, 760);
      if (cScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      if (kind === "gold") {
        // Crisp short antique-brass ping for gold parry windup
        [880, 1318.5].forEach((f, idx) => {
          const osc = ctx.createOscillator(), g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 1.04, now + 0.14);
          g.gain.setValueAtTime((idx === 0 ? 0.045 : 0.025) * cScale, now);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
          osc.connect(g); this.connectSfxOut(g, 0.24);
          osc.start(now); osc.stop(now + 0.19);
        });
        return;
      }
      if (kind === "low") {
        // Deep rolling ground-tremor thud for jumpable sweep
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(126, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.34);
        g.gain.setValueAtTime(0.14 * cScale, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
        osc.connect(g); this.connectSfxOut(g, 0.28);
        osc.start(now); osc.stop(now + 0.38);
        return;
      }
      if (kind === "grab") {
        // Sharp metallic iron chain-clank for grab intercept
        [523.25, 783.99, 1568].forEach((f, idx) => {
          const osc = ctx.createOscillator(), g = ctx.createGain();
          osc.type = idx === 0 ? "sawtooth" : "triangle";
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.26);
          g.gain.setValueAtTime((idx === 0 ? 0.042 : 0.055) * cScale, now);
          g.gain.exponentialRampToValueAtTime(0.0006, now + 0.28);
          osc.connect(g); this.connectSfxOut(g, 0.30);
          osc.start(now); osc.stop(now + 0.30);
        });
        return;
      }
      // Unmistakable ominous 【危】 crimson warning bell
      [196.0, 207.65, 392.0].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 1 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(f * 1.08, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.46);
        g.gain.setValueAtTime((idx === 1 ? 0.042 : 0.082) * cScale, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);
        osc.connect(g); this.connectSfxOut(g, 0.30);
        osc.start(now);
        osc.stop(now + 0.50);
      });
    },
    thunderCrack() {
      const dScale = this.stems ? this.stems.drum : 1.0;
      const ctx = (dScale > 0.0005) ? this.ensure() : null;
      this.recordCue("thunder_crack", "heavy", { stem: "drum" });
      if (dScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      this.drum(0.18);
      if (this.noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1650, now);
        bp.frequency.exponentialRampToValueAtTime(520, now + 0.26);
        bp.Q.setValueAtTime(1.2, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.15 * dScale, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        src.connect(bp).connect(ng); this.connectSfxOut(ng, 0.26);
        src.start(now, Math.random() * 0.7, 0.30);
      }
    },
    _lastFleshTs: 0,
    fleshHit(tier = 1, worldX = null) {
      const bScale = this.stems ? this.stems.blade : 1.0;
      const ctx = (bScale > 0.0005) ? this.ensure() : null;
      this.recordCue(tier >= 2 ? "flesh_heavy" : "flesh_light", tier >= 2 ? "heavy" : "light", { hitTier: tier, stem: "blade" });
      if (bScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      // Smooth 24ms throttle so multi-target heavy AoEs sound crisp without clipping the master compressor
      if (now - this._lastFleshTs < 0.024) return;
      this._lastFleshTs = now;
      const jit = 0.92 + Math.random() * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime((tier >= 2 ? 176 : 228) * jit, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + (tier >= 2 ? 0.16 : 0.095));
      g.gain.setValueAtTime((tier >= 2 ? 0.145 : 0.078) * bScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g); this.connectSfxOut(g, tier >= 2 ? 0.22 : 0.14, worldX);
      osc.start(now); osc.stop(now + 0.18);
      if (this.noiseBuf) {
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
        src.buffer = this.noiseBuf;
        bp.type = "bandpass";
        bp.frequency.setValueAtTime((tier >= 2 ? 1150 : 1850) * jit, now);
        bp.Q.value = 1.1;
        ng.gain.setValueAtTime((tier >= 2 ? 0.13 : 0.075) * bScale, now);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + (tier >= 2 ? 0.065 : 0.036));
        src.connect(bp).connect(ng); this.connectSfxOut(ng, 0.14, worldX);
        src.start(now, Math.random() * 0.7, 0.08);
      }
    },
    bianzhong(freq = 523.25, vol = 0.08, toBgmBus = false) {
      vol = vol * (this.stems ? this.stems.chime : 1.0);
      if (vol <= 0.0005) return;
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      [1.0, 2.02, 2.98].forEach((harm, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * harm, now);
        g.gain.setValueAtTime(vol / (idx * 1.6 + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
        osc.connect(g);
        if (toBgmBus && this.bgmFilter) g.connect(this.bgmFilter);
        else this.connectSfxOut(g, 0.42);
        osc.start(now);
        osc.stop(now + 1.4);
      });
    },
    switchStanceChime(toHeavy = false) {
      const stemKey = toHeavy ? "chime" : "guqin";
      const stScale = this.stems ? this.stems[stemKey] : 1.0;
      const ctx = (stScale > 0.0005) ? this.ensure() : null;
      this.recordCue(toHeavy ? "stance_heavy" : "stance_light", "ui", { stem: stemKey });
      if (stScale <= 0.0005 || !ctx || this.muted) return;
      if (toHeavy) {
        this.bianzhong(293.66, 0.11);
        this.drum(0.22);
      } else {
        this.pluck(587.33, 0.24, 0.095, "triangle");
        setTimeout(() => this.pluck(880.0, 0.22, 0.075, "sine"), 36);
      }
    },
    shieldBreakSub() {
      const dScale = this.stems ? this.stems.drum : 1.0;
      const ctx = (dScale > 0.0005) ? this.ensure() : null;
      this.recordCue("shield_break", "break", { stem: "drum" });
      if (dScale <= 0.0005 || !ctx || this.muted) return;
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.42);
      g.gain.setValueAtTime(0.26 * dScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      sub.connect(g); this.connectSfxOut(g, 0.35);
      sub.start(now); sub.stop(now + 0.46);
      this.clang(0.78, 0.18);
    },
    coreSeverBoom() {
      const ctx = this.ensure();
      this.triggerDucking(330, 0.22, 1300);
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      [98.0, 146.83].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(26, now + 0.62);
        g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g); this.connectSfxOut(g, 0.48);
        osc.start(now); osc.stop(now + 0.68);
      });
      this.bianzhong(587.33, 0.13);
    },
    wallSplatCrunch() {
      this.drum(0.24);
      this.clang(0.68, 0.13);
    },
    skyLeapWhoosh() {
      this.pluck(659.25, 0.18, 0.065, "sine");
      setTimeout(() => this.pluck(880.0, 0.16, 0.055, "triangle"), 35);
    },
    vaultStompClang() {
      this.triggerDucking(380, 0.26, 860);
      this.drum(0.28);
      this.clang(1.32, 0.18);
      this.bianzhong(783.99, 0.11);
    },
    meteorPlungeBoom() {
      this.drum(0.32);
      this.shieldBreakSub();
      this.bianzhong(392.0, 0.10);
    },
    gourdSipChime() {
      this.qiOrb(4);
      setTimeout(() => this.bianzhong(659.25, 0.08), 50);
    },
    bgmModeName: "清平宫调",
    tickBgm(inBattle) {
      const hasInnerDemon = !!(arena && arena.enemies && arena.enemies.some(e => e.isInnerDemon));
      const hasPartBrokenBoss = !!(arena && arena.enemies && arena.enemies.some(e => e.isBoss && e.partSevered));
      const isBossOrTrib = !!(arena && (arena.tribulation || (arena.enemies && arena.enemies.some(e => e.isBoss && e.enraged))));
      const isSanctum = !!(arena && arena.sanctumMode);

      // V17 5-Phase Dynamic Guofeng Music Theory Key Modulation!
      this.bgmModeName = hasInnerDemon ? "变徵心魔调" : hasPartBrokenBoss ? "太簇破阵宫调" : isBossOrTrib ? "太虚羽杀调" : inBattle ? "青锋商战调" : "清平古琴调";
      if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== "running") return;

      // 「檐雨」. Four eight-beat phrases.  0 = rest.
      const notes = [0,146.83,164.81,185,220,246.94,293.66,329.63,369.99,440,493.88,587.33];
      const refuge = [6,0,4,2,3,0,2,0, 1,0,4,3,6,0,7,0, 9,8,7,4,6,0,3,4, 2,0,3,0,1,0,0,0];
      const storm = [1,4,3,6,0,3,4,5, 6,0,7,8,6,0,4,3, 4,7,9,0,8,6,5,3, 6,4,3,2,1,0,4,0];
      const ascent = [6,8,9,11,0,9,6,4, 5,0,7,9,6,4,3,0, 4,5,7,8,9,0,7,4, 6,0,7,0,6,0,0,0];
      const intense = hasPartBrokenBoss || hasInnerDemon || isBossOrTrib;
      const phrase = hasPartBrokenBoss ? ascent : inBattle || intense ? storm : refuge;
      const beat = this.bgmStep++ % 32;
      const key = hasInnerDemon ? .75 : isSanctum ? 1 : (1 + (arena.stageIdx % 3)*.125);
      const freq = notes[phrase[beat]] * key;
      if (freq) this.pluck(freq, intense ? .46 : inBattle ? .65 : 1.45, intense ? .069 : .047, "triangle", true);
      if (!(beat % 4)) this.pluck(notes[[1,4,5,3,1,2,4,1][beat/4]] * key * .5,1.95,.046,"sine",true);
      if (intense && (beat % 8 === 0 || beat % 8 === 5)) this.bianzhong(293.66 * key, .041, true);
      if ((intense && beat % 2 === 0) || (inBattle && beat % 4 === 0)) this.drum(intense ? .065 : .043, true);
    }
  };


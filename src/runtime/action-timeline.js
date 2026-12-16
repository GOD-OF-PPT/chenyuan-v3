  // ==================== V6.5 UNIFIED ACTION TIMELINE, CAST PAYLOADS & CALIBRATED POSE ANCHORS ====================
  // Separates logical cooldown, action pose duration, real simulation contact, cancel windows, and VFX trail fade.
  // Formal campaign preserves immediate-hit responsiveness; Free Spar (`cuts` tab) offers a clear toggle for the
  // 50ms (3rd fixed step) delayed-hit Piercing Cloud (`穿云`) prototype for manual side-by-side comparison.
  const HERO_POSE_ANCHORS = {
    // Base calibrated poses (plantFoot [fx, fy], pelvis [px, py], grip [gx, gy], bladeBaseAngle rad, relH)
    // All coords normalized 0..1 on the cropped RGBA WebP facing RIGHT; left-facing mirrors cleanly around plantFoot.
    actor_player_battle:       { foot: [0.50, 0.98], pelvis: [0.51, 0.54], grip: [0.37, 0.25], bladeBase: -0.42, relH: 1.00, weaponHand: true },
    actor_player_twin_cross:   { foot: [0.54, 0.98], pelvis: [0.54, 0.56], grip: [0.46, 0.45], bladeBase: -0.22, relH: 0.97, weaponHand: true },
    actor_player_thrust_lunge: { foot: [0.48, 0.98], pelvis: [0.49, 0.55], grip: [0.95, 0.25], bladeBase:  0.00, relH: 0.90, weaponHand: true },
    actor_player_slash_draw:   { foot: [0.54, 0.98], pelvis: [0.54, 0.55], grip: [0.90, 0.09], bladeBase: -0.68, relH: 0.98, weaponHand: true },
    actor_player_spin_wheel:   { foot: [0.46, 0.98], pelvis: [0.48, 0.54], grip: [0.95, 0.19], bladeBase:  0.08, relH: 0.96, weaponHand: true },
    actor_player_heavy_cleave: { foot: [0.50, 0.98], pelvis: [0.49, 0.58], grip: [0.93, 0.62], bladeBase:  0.86, relH: 1.04, weaponHand: true },
    actor_player_spirit_cast:  { foot: [0.44, 0.98], pelvis: [0.46, 0.55], grip: [0.95, 0.21], bladeBase: -0.06, relH: 0.96, weaponHand: false },
    actor_player_spirit_recast:{ foot: [0.49, 0.98], pelvis: [0.50, 0.55], grip: [0.93, 0.20], bladeBase: -0.35, relH: 0.97, weaponHand: false },
    actor_player_parry_guard:  { foot: [0.50, 0.98], pelvis: [0.50, 0.55], grip: [0.90, 0.22], bladeBase: -1.18, relH: 0.97, weaponHand: true },
    actor_player_dash:         { foot: [0.58, 0.92], pelvis: [0.54, 0.56], grip: [0.92, 0.80], bladeBase:  0.14, relH: 0.78, weaponHand: false },
    actor_player_flight:       { foot: [0.52, 0.90], pelvis: [0.52, 0.56], grip: [0.84, 0.42], bladeBase:  0.18, relH: 0.92, weaponHand: true }
  };

  const MOVE_POSE_PROFILES = {
    // 4 Ground Sword Steps: 斜月 -> 双龙 -> 剑轮 -> 青莲落星
    light1_xieyue:      { pose: "actor_player_slash_draw",    followPose: "actor_player_slash_draw",    bladeOffset: -0.35, contactHold: 0.055, lean:  0.10, showWeapon: true },
    light2_shuanglong:  { pose: "actor_player_twin_cross",    followPose: "actor_player_twin_cross",    bladeOffset: -0.18, contactHold: 0.055, lean:  0.08, showWeapon: true },
    light3_jianlun:     { pose: "actor_player_spin_wheel",    followPose: "actor_player_spin_wheel",    bladeOffset:  0.14, contactHold: 0.060, lean:  0.06, showWeapon: true, spinBlade: true },
    light4_luoxing:     { pose: "actor_player_heavy_cleave",  followPose: "actor_player_heavy_cleave",  bladeOffset:  0.42, contactHold: 0.075, lean:  0.14, showWeapon: true },
    // 4 Derived Follow-ups: 挑月 / 穿云 / 归潮 / 落星
    follow_tiaoyue:     { pose: "actor_player_slash_draw",    followPose: "actor_player_slash_draw",    bladeOffset: -0.68, contactHold: 0.060, lean: -0.06, showWeapon: true },
    follow_chuanyun:    { pose: "actor_player_thrust_lunge",  windupPose: "actor_player_twin_cross",    bladeOffset:  0.00, contactHold: 0.055, lean:  0.06, showWeapon: true, linearThrust: true },
    follow_guichao:     { pose: "actor_player_spin_wheel",    followPose: "actor_player_spin_wheel",    bladeOffset:  0.05, contactHold: 0.065, lean:  0.05, showWeapon: true, spinBlade: true },
    follow_luoxing:     { pose: "actor_player_heavy_cleave",  followPose: "actor_player_heavy_cleave",  bladeOffset:  0.65, contactHold: 0.080, lean:  0.12, showWeapon: true },
    // Spirit Casts & Recasts (青鸾 / 回风 / 赤鲤 / 护身)
    spirit_crane:       { pose: "actor_player_spirit_cast",   followPose: "actor_player_spirit_cast",   bladeOffset:  0.00, contactHold: 0.090, lean:  0.04, showWeapon: false },
    spirit_crane_recast:{ pose: "actor_player_spirit_recast", followPose: "actor_player_spirit_recast", bladeOffset:  0.00, contactHold: 0.070, lean: -0.04, showWeapon: false },
    spirit_carp:        { pose: "actor_player_spirit_cast",   followPose: "actor_player_spirit_cast",   bladeOffset:  0.18, contactHold: 0.090, lean:  0.05, showWeapon: false },
    spirit_carp_recast: { pose: "actor_player_spirit_recast", followPose: "actor_player_spirit_recast", bladeOffset:  0.00, contactHold: 0.070, lean: -0.02, showWeapon: false },
    // Six Aspects (三兵 × 双姿)
    aspect_youlong:     { pose: "actor_player_thrust_lunge",  followPose: "actor_player_thrust_lunge",  bladeOffset:  0.00, contactHold: 0.070, lean:  0.08, showWeapon: true, linearThrust: true },
    aspect_juque:       { pose: "actor_player_heavy_cleave",  followPose: "actor_player_heavy_cleave",  bladeOffset:  0.72, contactHold: 0.095, lean:  0.14, showWeapon: true },
    aspect_bainiao:     { pose: "actor_player_thrust_lunge",  followPose: "actor_player_thrust_lunge",  bladeOffset: -0.06, contactHold: 0.075, lean:  0.08, showWeapon: true, linearThrust: true },
    aspect_pojun:       { pose: "actor_player_slash_draw",    followPose: "actor_player_slash_draw",    bladeOffset: -0.62, contactHold: 0.085, lean: -0.05, showWeapon: true },
    aspect_riyue:       { pose: "actor_player_spin_wheel",    followPose: "actor_player_spin_wheel",    bladeOffset:  0.10, contactHold: 0.075, lean:  0.06, showWeapon: true, spinBlade: true },
    aspect_qiankun:     { pose: "actor_player_heavy_cleave",  followPose: "actor_player_heavy_cleave",  bladeOffset:  0.52, contactHold: 0.090, lean:  0.12, showWeapon: true, spinBlade: true },
    // Counters, Mobility, Aerials, Bursts & High Arts
    parry_gold:         { pose: "actor_player_parry_guard",   followPose: "actor_player_parry_guard",   bladeOffset: -0.25, contactHold: 0.090, lean: -0.04, showWeapon: true },
    dodge_red:          { pose: "actor_player_dash",          followPose: "actor_player_dash",          bladeOffset:  0.00, contactHold: 0.040, lean:  0.08, showWeapon: false },
    dash_step:          { pose: "actor_player_dash",          followPose: "actor_player_dash",          bladeOffset:  0.00, contactHold: 0.030, lean:  0.06, showWeapon: false },
    blink_step:         { pose: "actor_player_thrust_lunge",  followPose: "actor_player_thrust_lunge",  bladeOffset:  0.00, contactHold: 0.050, lean:  0.08, showWeapon: true, linearThrust: true },
    aerial1:            { pose: "actor_player_flight",        followPose: "actor_player_flight",        bladeOffset: -0.45, contactHold: 0.045, lean:  0.05, showWeapon: true },
    aerial2:            { pose: "actor_player_flight",        followPose: "actor_player_flight",        bladeOffset:  0.38, contactHold: 0.045, lean: -0.04, showWeapon: true },
    aerial3:            { pose: "actor_player_flight",        followPose: "actor_player_flight",        bladeOffset: -0.82, contactHold: 0.055, lean:  0.08, showWeapon: true },
    plunge_fall:        { pose: "actor_player_flight",        followPose: "actor_player_flight",        bladeOffset:  1.38, contactHold: 0.040, lean:  0.22, showWeapon: true },
    plunge_land:        { pose: "actor_player_heavy_cleave",  followPose: "actor_player_heavy_cleave",  bladeOffset:  0.70, contactHold: 0.090, lean:  0.10, showWeapon: true },
    execute_zhuxie:     { pose: "actor_player_thrust_lunge",  followPose: "actor_player_thrust_lunge",  bladeOffset:  0.00, contactHold: 0.110, lean:  0.10, showWeapon: true, linearThrust: true },
    volley_release:     { pose: "actor_player_spirit_cast",   followPose: "actor_player_spirit_cast",   bladeOffset:  0.00, contactHold: 0.065, lean:  0.04, showWeapon: false },
    burst_marks:        { pose: "actor_player_spirit_recast", followPose: "actor_player_spirit_recast", bladeOffset:  0.00, contactHold: 0.070, lean: -0.03, showWeapon: false },
    backswing:          { pose: "actor_player_slash_draw",    followPose: "actor_player_slash_draw",    bladeOffset: -0.20, contactHold: 0.050, lean:  0.05, showWeapon: true },
    relic_cast:         { pose: "actor_player_spirit_cast",   followPose: "actor_player_spirit_cast",   bladeOffset:  0.00, contactHold: 0.080, lean:  0.03, showWeapon: false },
    ult_cast:           { pose: "actor_player_spirit_cast",   followPose: "actor_player_spirit_cast",   bladeOffset: -0.15, contactHold: 0.110, lean:  0.04, showWeapon: true },
    switch_slash:       { pose: "actor_player_spin_wheel",    followPose: "actor_player_spin_wheel",    bladeOffset:  0.10, contactHold: 0.065, lean:  0.08, showWeapon: true },
    charge_hold:        { pose: "actor_player_twin_cross",    followPose: "actor_player_twin_cross",    bladeOffset: -0.28, contactHold: 0.040, lean: -0.04, showWeapon: true }
  };

  const playerAction = (() => {
    let seqId = 1;
    let current = null;
    let lastCommittedPose = "actor_player_battle";
    let pendingDelayed = null;
    let delayedChuanyunProto = false;
    let lastContactAudioCastId = -1;
    let lastHeavyAccentCastId = -1;
    let lastRoomToken = null;
    let lastEpoch = -1;

    function clearPending(reason = "cancel") {
      if (pendingDelayed) {
        pendingDelayed.cancelled = true;
        pendingDelayed = null;
      }
    }

    function reset(reason = "reset") {
      clearPending(reason);
      current = null;
      lastCommittedPose = "actor_player_battle";
      lastContactAudioCastId = -1;
      lastHeavyAccentCastId = -1;
      lastRoomToken = arena ? arena.roomToken : null;
      lastEpoch = arena ? arena.stageEpoch : -1;
    }

    function commit(spec = {}) {
      if (!arena || !arena.player) return null;
      const p = arena.player;
      // Supersede any old pending delayed strike cleanly
      clearPending("superseded");
      const prevCast = current;
      if (prevCast && prevCast.moveId) {
        const prof = MOVE_POSE_PROFILES[prevCast.moveId];
        if (prof) lastCommittedPose = prof.pose;
      }
      const id = seqId++;
      const aim = Number.isFinite(spec.aim) ? spec.aim : (p.facing < 0 ? Math.PI : 0);
      const facing = Math.cos(aim) >= 0 ? 1 : -1;
      const dur = Math.max(0.10, Number(spec.duration) || 0.24);
      const impactAt = Math.max(0, Number(spec.impactAt) || 0);
      const profile = MOVE_POSE_PROFILES[spec.moveId] || MOVE_POSE_PROFILES.light1_xieyue;
      const cast = {
        castId: id,
        sourceId: spec.sourceId || "player",
        roomToken: arena.roomToken || null,
        stageEpoch: arena.stageEpoch || 0,
        moveId: spec.moveId || "light1_xieyue",
        moveName: spec.moveName || "",
        form: spec.form || (game && game.weaponForm) || "sword",
        posture: spec.posture || arena.weaponPosture || "qinglian",
        step: Number.isFinite(spec.step) ? spec.step : 0,
        aim,
        facing,
        origin: { x: p.x, y: p.y, z: p.z || 0 },
        elapsed: 0,
        prevElapsed: 0,
        duration: dur,
        releaseAt: Math.max(0, Number(spec.releaseAt) || 0),
        impactAt,
        impactFired: impactAt <= 0,
        recoverAt: Math.min(dur, Math.max(impactAt + 0.055, Number(spec.recoverAt) || dur * 0.72)),
        cancelWindows: {
          slash: Number.isFinite(spec.cancelSlash) ? spec.cancelSlash : dur * 0.72,
          recall: Number.isFinite(spec.cancelRecall) ? spec.cancelRecall : impactAt + 0.04,
          dash: Number.isFinite(spec.cancelDash) ? spec.cancelDash : 0,
          jump: Number.isFinite(spec.cancelJump) ? spec.cancelJump : impactAt + 0.02,
          spiritCrest: 0,
          tagSwitch: 0
        },
        profile,
        fromPose: lastCommittedPose,
        isDelayedProto: Boolean(spec.isDelayedProto),
        contacts: [],
        interrupted: false
      };
      current = cast;
      lastRoomToken = cast.roomToken;
      lastEpoch = cast.stageEpoch;
      if (typeof bladeShow !== "undefined" && typeof bladeShow.supersedePrevious === "function") {
        bladeShow.supersedePrevious(id, spec.moveId);
      }
      return cast;
    }

    function scheduleDelayedImpact(cast, delaySec, onImpact) {
      if (!cast || typeof onImpact !== "function") return;
      clearPending("reschedule");
      pendingDelayed = {
        castId: cast.castId,
        roomToken: cast.roomToken,
        stageEpoch: cast.stageEpoch,
        impactAt: Math.max(1 / 60, delaySec),
        onImpact,
        cancelled: false
      };
    }

    function interrupt(reason = "interrupt") {
      clearPending(reason);
      if (current) {
        current.interrupted = true;
        if (reason === "stagger" || reason === "knockdown" || reason === "room_change" || reason === "pause") {
          current = null;
        }
      }
    }

    function recordContact(castId, info = {}) {
      const c = current && (!castId || current.castId === castId) ? current : null;
      if (c) c.contacts.push(info);
      // Track 2 (Contact) & Track 3 (Outcome) audio separation:
      // Guarded damage NEVER plays posture-break audio; multi-target single swing coalesces heavy accent ONCE per castId!
      const effectiveId = castId || (c ? c.castId : -99);
      const posX = info.contactPoint ? info.contactPoint.x : (arena.player ? arena.player.x : null);
      if (info.absorbed && !info.shieldBroken) {
        if (lastContactAudioCastId !== effectiveId) {
          lastContactAudioCastId = effectiveId;
          Sound.swordContact(posX, true, c ? c.step : 0);
        }
        return;
      }
      if (info.shieldBroken) {
        // Distinct 2nd-layer shield shatter crack handled at break site; avoid duplicate clang
        lastContactAudioCastId = effectiveId;
        return;
      }
      if (info.heavy && lastHeavyAccentCastId !== effectiveId) {
        lastHeavyAccentCastId = effectiveId;
        Sound.clang(info.crit ? 1.18 : 1.06, info.crit ? 0.12 : 0.095);
      } else if (!info.heavy && lastContactAudioCastId !== effectiveId) {
        lastContactAudioCastId = effectiveId;
        Sound.swordContact(posX, false, c ? c.step : 0);
      }
    }

    function step(dt) {
      if (!arena || !game) { reset("no_game"); return; }
      if (arena.stageEpoch !== lastEpoch || arena.roomToken !== lastRoomToken) {
        reset("room_change");
        return;
      }
      if (arena.paused || cutscene.active || arena.defeatPending || game.hp <= 0) {
        if (game.hp <= 0 || arena.defeatPending) clearPending("defeat");
        return;
      }
      if ((arena.hitStop || 0) > 0.005) return;
      if (!current) return;

      const c = current;
      const prev = c.elapsed;
      c.prevElapsed = prev;
      c.elapsed += dt;

      // Exact fixed-step boundary crossing: prev < eventAt <= now (zero-time impacts fire on commit)
      if (pendingDelayed && !pendingDelayed.cancelled && pendingDelayed.castId === c.castId) {
        const pd = pendingDelayed;
        if (pd.roomToken !== arena.roomToken || pd.stageEpoch !== arena.stageEpoch) {
          clearPending("stale_token");
        } else if (prev + 1e-6 < pd.impactAt && c.elapsed + 1e-6 >= pd.impactAt) {
          pendingDelayed = null;
          c.impactFired = true;
          pd.onImpact(c);
        }
      }

      // Keep pose alive slightly beyond logical slashCd (smooth elbow bend & settle) without blocking inputs!
      const tailGrace = c.profile ? (c.profile.contactHold || 0.06) + 0.08 : 0.12;
      if (c.elapsed >= c.duration + tailGrace) {
        lastCommittedPose = "actor_player_battle";
        current = null;
      }
    }

    function getActivePoseKey() {
      if (!current) return null;
      const c = current;
      const prof = c.profile || MOVE_POSE_PROFILES.light1_xieyue;
      if (c.isDelayedProto && !c.impactFired && c.elapsed < c.impactAt) {
        return prof.windupPose || "actor_player_twin_cross";
      }
      return prof.pose || "actor_player_battle";
    }

    function setDelayedChuanyunProto(flag) {
      delayedChuanyunProto = Boolean(flag);
      if (!delayedChuanyunProto) clearPending("proto_off");
      return delayedChuanyunProto;
    }

    function isDelayedChuanyunActive() {
      return Boolean(delayedChuanyunProto && typeof swordRoom !== "undefined" && swordRoom.active && sandboxMode);
    }

    return {
      commit,
      scheduleDelayedImpact,
      interrupt,
      reset,
      step,
      recordContact,
      getActivePoseKey,
      setDelayedChuanyunProto,
      isDelayedChuanyunActive,
      get current() { return current; },
      get currentCastId() { return current ? current.castId : 0; },
      get prototypeDelayedChuanyun() { return delayedChuanyunProto; }
    };
  })();

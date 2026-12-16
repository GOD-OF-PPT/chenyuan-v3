  // ==================== V6.6 UNIFIED ACTION TIMELINE, MULTI-STAGE KEYFRAMES & ANATOMICAL ANCHORS ====================
  // Separates logical cooldown, physical multi-stage pose sequences, real simulation contact, cancel windows,
  // support-foot pinning, and VFX trail fade. Every move consumes real transition/recovery keyframes
  // (`gather_wrist -> charge_coil -> spirit_cast -> recover_elbow -> settle_poise` & `slash_draw -> slash_follow -> settle_poise`)
  // instead of holding a single static frame or stretching/rotating one cutout.
  //
  // Normalized anatomical coordinates (0..1 on right-facing cropped RGBA WebP; left-facing mirrors cleanly around `root`):
  //   root      : ground root projection under center of mass (kept aliased as `foot` for backward compatibility)
  //   leftSole  : rear boot sole contact center
  //   rightSole : front boot sole contact center
  //   support   : primary weight-bearing sole ("rear" | "front" | "center")
  //   pelvis / shoulder / elbow / wrist / fingertip / grip : anatomical joint & attachment chain
  const HERO_POSE_ANCHORS = {
    actor_player_battle: {
      root: [0.50, 0.98], foot: [0.50, 0.98], leftSole: [0.34, 0.98], rightSole: [0.66, 0.98], support: "center",
      pelvis: [0.51, 0.54], shoulder: [0.46, 0.31], elbow: [0.41, 0.34], wrist: [0.38, 0.27], fingertip: [0.37, 0.23],
      grip: [0.37, 0.25], bladeBase: -0.42, relH: 1.00, weaponHand: true
    },
    // --- V6.6 Continuous Transition & Recovery Keyframes (pixel-calibrated from qa_v66_new6.png) ---
    actor_player_gather_wrist: {
      root: [0.58, 0.98], foot: [0.58, 0.98], leftSole: [0.35, 0.98], rightSole: [0.77, 0.98], support: "rear",
      pelvis: [0.58, 0.54], shoulder: [0.44, 0.30], elbow: [0.37, 0.42], wrist: [0.49, 0.42], fingertip: [0.59, 0.41],
      grip: [0.55, 0.41], bladeBase: -0.24, relH: 1.00, weaponHand: true
    },
    actor_player_charge_coil: {
      root: [0.53, 0.98], foot: [0.53, 0.98], leftSole: [0.25, 0.98], rightSole: [0.84, 0.98], support: "rear",
      pelvis: [0.53, 0.57], shoulder: [0.65, 0.33], elbow: [0.78, 0.41], wrist: [0.88, 0.30], fingertip: [0.94, 0.24],
      grip: [0.92, 0.26], bladeBase: -0.35, relH: 0.97, weaponHand: false
    },
    actor_player_recover_elbow: {
      root: [0.55, 0.98], foot: [0.55, 0.98], leftSole: [0.17, 0.98], rightSole: [0.81, 0.98], support: "front",
      pelvis: [0.55, 0.55], shoulder: [0.66, 0.31], elbow: [0.78, 0.43], wrist: [0.71, 0.37], fingertip: [0.67, 0.36],
      grip: [0.69, 0.37], bladeBase: 0.12, relH: 0.98, weaponHand: true
    },
    actor_player_settle_poise: {
      root: [0.57, 0.98], foot: [0.57, 0.98], leftSole: [0.36, 0.98], rightSole: [0.76, 0.98], support: "center",
      pelvis: [0.57, 0.54], shoulder: [0.68, 0.32], elbow: [0.79, 0.42], wrist: [0.87, 0.47], fingertip: [0.93, 0.50],
      grip: [0.90, 0.49], bladeBase: 0.48, relH: 1.00, weaponHand: true
    },
    actor_player_slash_follow: {
      root: [0.50, 0.98], foot: [0.50, 0.98], leftSole: [0.16, 0.98], rightSole: [0.75, 0.98], support: "front",
      pelvis: [0.50, 0.55], shoulder: [0.62, 0.28], elbow: [0.78, 0.35], wrist: [0.89, 0.40], fingertip: [0.96, 0.44],
      grip: [0.94, 0.43], bladeBase: 0.36, relH: 0.97, weaponHand: true
    },
    actor_player_step_stride: {
      root: [0.56, 0.98], foot: [0.56, 0.98], leftSole: [0.20, 0.97], rightSole: [0.86, 0.98], support: "front",
      pelvis: [0.56, 0.54], shoulder: [0.66, 0.31], elbow: [0.76, 0.41], wrist: [0.84, 0.43], fingertip: [0.91, 0.45],
      grip: [0.88, 0.44], bladeBase: 0.26, relH: 0.98, weaponHand: true
    },
    // --- V6.5 Core Combat Action Keyframes (with explicit left/right soles & full joint chain) ---
    actor_player_twin_cross: {
      root: [0.54, 0.98], foot: [0.54, 0.98], leftSole: [0.14, 0.98], rightSole: [0.83, 0.98], support: "center",
      pelvis: [0.54, 0.56], shoulder: [0.44, 0.32], elbow: [0.35, 0.43], wrist: [0.45, 0.45], fingertip: [0.64, 0.28],
      grip: [0.46, 0.45], bladeBase: -0.22, relH: 0.97, weaponHand: true
    },
    actor_player_thrust_lunge: {
      root: [0.48, 0.98], foot: [0.48, 0.98], leftSole: [0.09, 0.98], rightSole: [0.72, 0.98], support: "front",
      pelvis: [0.49, 0.55], shoulder: [0.63, 0.31], elbow: [0.79, 0.28], wrist: [0.92, 0.26], fingertip: [0.97, 0.25],
      grip: [0.95, 0.25], bladeBase: 0.00, relH: 0.90, weaponHand: true
    },
    actor_player_slash_draw: {
      root: [0.54, 0.98], foot: [0.54, 0.98], leftSole: [0.14, 0.98], rightSole: [0.84, 0.98], support: "front",
      pelvis: [0.54, 0.55], shoulder: [0.62, 0.31], elbow: [0.79, 0.22], wrist: [0.88, 0.11], fingertip: [0.92, 0.07],
      grip: [0.90, 0.09], bladeBase: -0.68, relH: 0.98, weaponHand: true
    },
    actor_player_spin_wheel: {
      root: [0.46, 0.98], foot: [0.46, 0.98], leftSole: [0.14, 0.98], rightSole: [0.70, 0.98], support: "front",
      pelvis: [0.48, 0.54], shoulder: [0.60, 0.30], elbow: [0.77, 0.24], wrist: [0.92, 0.20], fingertip: [0.97, 0.18],
      grip: [0.95, 0.19], bladeBase: 0.08, relH: 0.96, weaponHand: true
    },
    actor_player_heavy_cleave: {
      root: [0.50, 0.98], foot: [0.50, 0.98], leftSole: [0.14, 0.98], rightSole: [0.80, 0.98], support: "front",
      pelvis: [0.49, 0.58], shoulder: [0.66, 0.42], elbow: [0.81, 0.51], wrist: [0.90, 0.59], fingertip: [0.95, 0.64],
      grip: [0.93, 0.62], bladeBase: 0.86, relH: 1.04, weaponHand: true
    },
    actor_player_spirit_cast: {
      root: [0.44, 0.98], foot: [0.44, 0.98], leftSole: [0.14, 0.98], rightSole: [0.68, 0.98], support: "front",
      pelvis: [0.46, 0.55], shoulder: [0.56, 0.30], elbow: [0.74, 0.26], wrist: [0.86, 0.23], fingertip: [0.96, 0.20],
      grip: [0.95, 0.21], bladeBase: -0.06, relH: 0.96, weaponHand: false
    },
    actor_player_spirit_recast: {
      root: [0.49, 0.98], foot: [0.49, 0.98], leftSole: [0.16, 0.98], rightSole: [0.77, 0.98], support: "rear",
      pelvis: [0.50, 0.55], shoulder: [0.62, 0.33], elbow: [0.78, 0.38], wrist: [0.88, 0.26], fingertip: [0.93, 0.19],
      grip: [0.93, 0.20], bladeBase: -0.35, relH: 0.97, weaponHand: false
    },
    actor_player_parry_guard: {
      root: [0.50, 0.98], foot: [0.50, 0.98], leftSole: [0.15, 0.98], rightSole: [0.82, 0.98], support: "rear",
      pelvis: [0.50, 0.55], shoulder: [0.63, 0.33], elbow: [0.78, 0.37], wrist: [0.88, 0.25], fingertip: [0.91, 0.20],
      grip: [0.90, 0.22], bladeBase: -1.18, relH: 0.97, weaponHand: true
    },
    actor_player_dash: {
      root: [0.58, 0.92], foot: [0.58, 0.92], leftSole: [0.22, 0.92], rightSole: [0.78, 0.92], support: "front",
      pelvis: [0.54, 0.56], shoulder: [0.66, 0.42], elbow: [0.78, 0.62], wrist: [0.88, 0.76], fingertip: [0.93, 0.80],
      grip: [0.92, 0.80], bladeBase: 0.14, relH: 0.78, weaponHand: false
    },
    actor_player_flight: {
      root: [0.52, 0.90], foot: [0.52, 0.90], leftSole: [0.28, 0.90], rightSole: [0.72, 0.88], support: "center",
      pelvis: [0.52, 0.56], shoulder: [0.60, 0.38], elbow: [0.72, 0.40], wrist: [0.82, 0.42], fingertip: [0.86, 0.42],
      grip: [0.84, 0.42], bladeBase: 0.18, relH: 0.92, weaponHand: true
    }
  };

  // Multi-stage keyframe choreography per move.
  // Each stage specifies `{ at, pose, bladeOffset?, showWeapon?, spark?, lean? }` where `at` is elapsed ratio (0..1).
  // `recoverRatio` marks when recovery begins (handing legs cleanly back to walking/new charge without blocking inputs!).
  const MOVE_POSE_PROFILES = {
    // --- 4 Ground Sword Steps: 斜月 -> 双龙 -> 剑轮 -> 落星 ---
    // 斜月: brief high draw peak (0..22%) -> sweeping shoulder-below follow-through (22..68%) -> elbow recover -> poised settle!
    light1_xieyue: {
      pose: "actor_player_slash_draw", followPose: "actor_player_slash_follow", recoverRatio: 0.64,
      bladeOffset: -0.28, contactHold: 0.045, lean: 0.07, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_slash_draw",    bladeOffset: -0.48, lean:  0.07 },
        { at: 0.22, pose: "actor_player_slash_follow",  bladeOffset:  0.22, lean:  0.05 },
        { at: 0.66, pose: "actor_player_recover_elbow", bladeOffset:  0.14, lean:  0.02 },
        { at: 0.84, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    // 双龙: flows straight out of 斜月's low cross into twin-cross -> slash_follow -> settle!
    light2_shuanglong: {
      pose: "actor_player_twin_cross", followPose: "actor_player_slash_follow", recoverRatio: 0.64,
      bladeOffset: -0.14, contactHold: 0.048, lean: 0.06, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_twin_cross",    bladeOffset: -0.18, lean:  0.06 },
        { at: 0.52, pose: "actor_player_slash_follow",  bladeOffset:  0.26, lean:  0.04 },
        { at: 0.78, pose: "actor_player_settle_poise",  bladeOffset:  0.36, lean:  0.00 }
      ]
    },
    light3_jianlun: {
      pose: "actor_player_spin_wheel", followPose: "actor_player_recover_elbow", recoverRatio: 0.62,
      bladeOffset: 0.14, contactHold: 0.055, lean: 0.05, showWeapon: true, spinBlade: true,
      stages: [
        { at: 0.00, pose: "actor_player_spin_wheel",    bladeOffset:  0.12, lean:  0.06 },
        { at: 0.58, pose: "actor_player_recover_elbow", bladeOffset:  0.18, lean:  0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    light4_luoxing: {
      pose: "actor_player_heavy_cleave", followPose: "actor_player_recover_elbow", recoverRatio: 0.62,
      bladeOffset: 0.42, contactHold: 0.070, lean: 0.09, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_heavy_cleave",  bladeOffset:  0.52, lean:  0.09 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset:  0.20, lean:  0.03 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset:  0.38, lean:  0.00 }
      ]
    },
    // --- 4 Derived Follow-ups: 挑月 / 穿云 / 归潮 / 落星 ---
    follow_tiaoyue: {
      pose: "actor_player_slash_draw", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: -0.64, contactHold: 0.055, lean: -0.04, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_slash_draw",    bladeOffset: -0.66, lean: -0.04 },
        { at: 0.42, pose: "actor_player_recover_elbow", bladeOffset:  0.10, lean:  0.01 },
        { at: 0.76, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    // 穿云: front-foot full extension -> elbow draw back -> relaxed settle (formal immediate OR Free Spar 50ms coiled windup!)
    follow_chuanyun: {
      pose: "actor_player_thrust_lunge", windupPose: "actor_player_charge_coil", followPose: "actor_player_recover_elbow", recoverRatio: 0.56,
      bladeOffset: 0.00, contactHold: 0.055, lean: 0.05, showWeapon: true, linearThrust: true,
      stages: [
        { at: 0.00, pose: "actor_player_thrust_lunge",  bladeOffset:  0.00, lean:  0.05 },
        { at: 0.50, pose: "actor_player_recover_elbow", bladeOffset:  0.14, lean:  0.02 },
        { at: 0.78, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    follow_guichao: {
      pose: "actor_player_spin_wheel", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.05, contactHold: 0.060, lean: 0.05, showWeapon: true, spinBlade: true,
      stages: [
        { at: 0.00, pose: "actor_player_spin_wheel",    bladeOffset:  0.06, lean:  0.05 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset:  0.16, lean:  0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    follow_luoxing: {
      pose: "actor_player_heavy_cleave", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.60, contactHold: 0.075, lean: 0.09, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_heavy_cleave",  bladeOffset:  0.60, lean:  0.09 },
        { at: 0.54, pose: "actor_player_recover_elbow", bladeOffset:  0.18, lean:  0.03 },
        { at: 0.78, pose: "actor_player_settle_poise",  bladeOffset:  0.36, lean:  0.00 }
      ]
    },
    // --- Spirit Casts & Recasts (青鸾 03送出->04回肘->05回稳 / 回风 / 赤鲤 / 护身) ---
    spirit_crane: {
      pose: "actor_player_spirit_cast", followPose: "actor_player_recover_elbow", recoverRatio: 0.56,
      bladeOffset: 0.00, contactHold: 0.085, lean: 0.04, showWeapon: false,
      stages: [
        // When cast directly via key 0 (not from charge_coil), a crisp 40ms gather_wrist opens the send; from charge_coil it snaps right into 03 送出!
        { at: 0.00, pose: "actor_player_spirit_cast",   lean: 0.04, spark: true  },
        { at: 0.56, pose: "actor_player_recover_elbow", lean: 0.01, spark: false, showWeapon: false },
        { at: 0.80, pose: "actor_player_settle_poise",  lean: 0.00, spark: false, showWeapon: false }
      ]
    },
    spirit_crane_recast: {
      pose: "actor_player_spirit_recast", followPose: "actor_player_settle_poise", recoverRatio: 0.55,
      bladeOffset: 0.00, contactHold: 0.060, lean: -0.02, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_recast", lean: -0.02, spark: true  },
        { at: 0.64, pose: "actor_player_settle_poise",  lean:  0.00, spark: false, showWeapon: false }
      ]
    },
    spirit_carp: {
      pose: "actor_player_spirit_cast", followPose: "actor_player_recover_elbow", recoverRatio: 0.56,
      bladeOffset: 0.14, contactHold: 0.085, lean: 0.04, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_cast",   lean: 0.04, spark: true  },
        { at: 0.56, pose: "actor_player_recover_elbow", lean: 0.01, spark: false, showWeapon: false },
        { at: 0.80, pose: "actor_player_settle_poise",  lean: 0.00, spark: false, showWeapon: false }
      ]
    },
    spirit_carp_recast: {
      pose: "actor_player_spirit_recast", followPose: "actor_player_settle_poise", recoverRatio: 0.55,
      bladeOffset: 0.00, contactHold: 0.060, lean: -0.02, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_recast", lean: -0.02, spark: true  },
        { at: 0.64, pose: "actor_player_settle_poise",  lean:  0.00, spark: false, showWeapon: false }
      ]
    },
    // --- Six Aspects (三兵 × 双姿) ---
    aspect_youlong: {
      pose: "actor_player_thrust_lunge", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: 0.00, contactHold: 0.065, lean: 0.06, showWeapon: true, linearThrust: true,
      stages: [
        { at: 0.00, pose: "actor_player_thrust_lunge",  bladeOffset: 0.00, lean: 0.06 },
        { at: 0.54, pose: "actor_player_recover_elbow", bladeOffset: 0.14, lean: 0.02 },
        { at: 0.78, pose: "actor_player_settle_poise",  bladeOffset: 0.34, lean: 0.00 }
      ]
    },
    aspect_juque: {
      pose: "actor_player_heavy_cleave", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.68, contactHold: 0.090, lean: 0.10, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_heavy_cleave",  bladeOffset: 0.68, lean: 0.10 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset: 0.20, lean: 0.03 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.36, lean: 0.00 }
      ]
    },
    aspect_bainiao: {
      pose: "actor_player_thrust_lunge", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: -0.04, contactHold: 0.070, lean: 0.06, showWeapon: true, linearThrust: true,
      stages: [
        { at: 0.00, pose: "actor_player_thrust_lunge",  bladeOffset: -0.04, lean: 0.06 },
        { at: 0.54, pose: "actor_player_recover_elbow", bladeOffset:  0.12, lean: 0.02 },
        { at: 0.78, pose: "actor_player_settle_poise",  bladeOffset:  0.30, lean: 0.00 }
      ]
    },
    aspect_pojun: {
      pose: "actor_player_slash_draw", followPose: "actor_player_slash_follow", recoverRatio: 0.60,
      bladeOffset: -0.58, contactHold: 0.075, lean: -0.03, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_slash_draw",    bladeOffset: -0.58, lean: -0.03 },
        { at: 0.36, pose: "actor_player_slash_follow",  bladeOffset:  0.24, lean:  0.04 },
        { at: 0.72, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean:  0.00 }
      ]
    },
    aspect_riyue: {
      pose: "actor_player_spin_wheel", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.10, contactHold: 0.070, lean: 0.05, showWeapon: true, spinBlade: true,
      stages: [
        { at: 0.00, pose: "actor_player_spin_wheel",    bladeOffset: 0.10, lean: 0.05 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset: 0.18, lean: 0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.32, lean: 0.00 }
      ]
    },
    aspect_qiankun: {
      pose: "actor_player_heavy_cleave", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.50, contactHold: 0.085, lean: 0.09, showWeapon: true, spinBlade: true,
      stages: [
        { at: 0.00, pose: "actor_player_heavy_cleave",  bladeOffset: 0.50, lean: 0.09 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset: 0.18, lean: 0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.34, lean: 0.00 }
      ]
    },
    // --- Counters, Mobility, Aerials, Bursts & High Arts ---
    parry_gold: {
      pose: "actor_player_parry_guard", followPose: "actor_player_recover_elbow", recoverRatio: 0.62,
      bladeOffset: -0.25, contactHold: 0.090, lean: -0.04, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_parry_guard",   bladeOffset: -0.25, lean: -0.04 },
        { at: 0.58, pose: "actor_player_recover_elbow", bladeOffset:  0.08, lean:  0.01 },
        { at: 0.82, pose: "actor_player_settle_poise",  bladeOffset:  0.30, lean:  0.00 }
      ]
    },
    dodge_red: { pose: "actor_player_dash", followPose: "actor_player_step_stride", recoverRatio: 0.72, bladeOffset: 0.00, contactHold: 0.035, lean: 0.06, showWeapon: false },
    dash_step: { pose: "actor_player_dash", followPose: "actor_player_step_stride", recoverRatio: 0.72, bladeOffset: 0.00, contactHold: 0.025, lean: 0.05, showWeapon: false },
    blink_step: {
      pose: "actor_player_thrust_lunge", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: 0.00, contactHold: 0.048, lean: 0.06, showWeapon: true, linearThrust: true,
      stages: [
        { at: 0.00, pose: "actor_player_thrust_lunge",  bladeOffset: 0.00, lean: 0.06 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset: 0.14, lean: 0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.32, lean: 0.00 }
      ]
    },
    aerial1:     { pose: "actor_player_flight", followPose: "actor_player_flight", recoverRatio: 0.72, bladeOffset: -0.45, contactHold: 0.045, lean:  0.05, showWeapon: true },
    aerial2:     { pose: "actor_player_flight", followPose: "actor_player_flight", recoverRatio: 0.72, bladeOffset:  0.38, contactHold: 0.045, lean: -0.04, showWeapon: true },
    aerial3:     { pose: "actor_player_flight", followPose: "actor_player_flight", recoverRatio: 0.72, bladeOffset: -0.82, contactHold: 0.055, lean:  0.08, showWeapon: true },
    plunge_fall: { pose: "actor_player_flight", followPose: "actor_player_flight", recoverRatio: 0.90, bladeOffset:  1.38, contactHold: 0.040, lean:  0.22, showWeapon: true },
    plunge_land: {
      pose: "actor_player_heavy_cleave", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: 0.65, contactHold: 0.085, lean: 0.08, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_heavy_cleave",  bladeOffset: 0.65, lean: 0.08 },
        { at: 0.54, pose: "actor_player_recover_elbow", bladeOffset: 0.20, lean: 0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.36, lean: 0.00 }
      ]
    },
    execute_zhuxie: {
      pose: "actor_player_thrust_lunge", followPose: "actor_player_recover_elbow", recoverRatio: 0.62,
      bladeOffset: 0.00, contactHold: 0.105, lean: 0.08, showWeapon: true, linearThrust: true,
      stages: [
        { at: 0.00, pose: "actor_player_thrust_lunge",  bladeOffset: 0.00, lean: 0.08 },
        { at: 0.58, pose: "actor_player_recover_elbow", bladeOffset: 0.14, lean: 0.02 },
        { at: 0.82, pose: "actor_player_settle_poise",  bladeOffset: 0.34, lean: 0.00 }
      ]
    },
    volley_release: {
      pose: "actor_player_spirit_cast", followPose: "actor_player_recover_elbow", recoverRatio: 0.55,
      bladeOffset: 0.00, contactHold: 0.060, lean: 0.04, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_cast",   lean: 0.04, spark: true  },
        { at: 0.50, pose: "actor_player_recover_elbow", lean: 0.01, spark: false, showWeapon: false },
        { at: 0.78, pose: "actor_player_settle_poise",  lean: 0.00, spark: false, showWeapon: false }
      ]
    },
    burst_marks: {
      pose: "actor_player_spirit_recast", followPose: "actor_player_settle_poise", recoverRatio: 0.56,
      bladeOffset: 0.00, contactHold: 0.065, lean: -0.02, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_recast", lean: -0.02, spark: true  },
        { at: 0.62, pose: "actor_player_settle_poise",  lean:  0.00, spark: false, showWeapon: false }
      ]
    },
    backswing: {
      pose: "actor_player_slash_draw", followPose: "actor_player_slash_follow", recoverRatio: 0.58,
      bladeOffset: -0.18, contactHold: 0.045, lean: 0.04, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_slash_draw",    bladeOffset: -0.34, lean: 0.05 },
        { at: 0.24, pose: "actor_player_slash_follow",  bladeOffset:  0.22, lean: 0.03 },
        { at: 0.72, pose: "actor_player_settle_poise",  bladeOffset:  0.34, lean: 0.00 }
      ]
    },
    relic_cast: {
      pose: "actor_player_spirit_cast", followPose: "actor_player_recover_elbow", recoverRatio: 0.58,
      bladeOffset: 0.00, contactHold: 0.075, lean: 0.03, showWeapon: false,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_cast",   lean: 0.03, spark: true  },
        { at: 0.58, pose: "actor_player_recover_elbow", lean: 0.01, spark: false, showWeapon: false },
        { at: 0.80, pose: "actor_player_settle_poise",  lean: 0.00, spark: false, showWeapon: false }
      ]
    },
    ult_cast: {
      pose: "actor_player_spirit_cast", followPose: "actor_player_recover_elbow", recoverRatio: 0.64,
      bladeOffset: -0.14, contactHold: 0.100, lean: 0.04, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_spirit_cast",   bladeOffset: -0.14, lean: 0.04, spark: true },
        { at: 0.64, pose: "actor_player_recover_elbow", bladeOffset:  0.14, lean: 0.01, spark: false },
        { at: 0.84, pose: "actor_player_settle_poise",  bladeOffset:  0.32, lean: 0.00, spark: false }
      ]
    },
    switch_slash: {
      pose: "actor_player_spin_wheel", followPose: "actor_player_recover_elbow", recoverRatio: 0.60,
      bladeOffset: 0.10, contactHold: 0.060, lean: 0.06, showWeapon: true,
      stages: [
        { at: 0.00, pose: "actor_player_spin_wheel",    bladeOffset: 0.10, lean: 0.06 },
        { at: 0.56, pose: "actor_player_recover_elbow", bladeOffset: 0.18, lean: 0.02 },
        { at: 0.80, pose: "actor_player_settle_poise",  bladeOffset: 0.34, lean: 0.00 }
      ]
    },
    charge_hold: {
      pose: "actor_player_charge_coil", followPose: "actor_player_charge_coil", recoverRatio: 0.0,
      bladeOffset: -0.28, contactHold: 0.035, lean: -0.03, showWeapon: false
    }
  };

  const playerAction = (() => {
    let seqId = 1;
    let current = null;
    let lastRenderedPose = "actor_player_battle";
    let lastSampleSnapshot = null;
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
      lastRenderedPose = "actor_player_battle";
      lastSampleSnapshot = null;
      lastContactAudioCastId = -1;
      lastHeavyAccentCastId = -1;
      lastRoomToken = arena ? arena.roomToken : null;
      lastEpoch = arena ? arena.stageEpoch : -1;
    }

    function noteRenderedSample(sample) {
      if (!sample) return;
      lastSampleSnapshot = sample;
      if (sample.poseKey) lastRenderedPose = sample.poseKey;
    }

    function commit(spec = {}) {
      if (!arena || !arena.player) return null;
      const p = arena.player;
      clearPending("superseded");
      const fromSample = lastSampleSnapshot ? {
        poseKey: lastSampleSnapshot.poseKey,
        flipLeft: lastSampleSnapshot.flipLeft,
        supportFoot: lastSampleSnapshot.supportFoot,
        fingertipWorld: lastSampleSnapshot.fingertipWorld ? { ...lastSampleSnapshot.fingertipWorld } : null,
        wristWorld: lastSampleSnapshot.wristWorld ? { ...lastSampleSnapshot.wristWorld } : null
      } : null;
      const fromPose = (fromSample && fromSample.poseKey) || lastRenderedPose || "actor_player_battle";

      const id = seqId++;
      const aim = Number.isFinite(spec.aim) ? spec.aim : (p.facing < 0 ? Math.PI : 0);
      const facing = Math.cos(aim) >= 0 ? 1 : -1;
      const dur = Math.max(0.10, Number(spec.duration) || 0.24);
      const impactAt = Math.max(0, Number(spec.impactAt) || 0);
      const profile = MOVE_POSE_PROFILES[spec.moveId] || MOVE_POSE_PROFILES.light1_xieyue;
      const recRatio = Number.isFinite(profile.recoverRatio) ? profile.recoverRatio : 0.60;
      const recoverAt = Math.min(dur * 0.86, Math.max(impactAt + 0.055, Number(spec.recoverAt) || dur * recRatio));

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
        recoverAt,
        cancelWindows: {
          slash: Number.isFinite(spec.cancelSlash) ? spec.cancelSlash : recoverAt,
          recall: Number.isFinite(spec.cancelRecall) ? spec.cancelRecall : impactAt + 0.04,
          dash: Number.isFinite(spec.cancelDash) ? spec.cancelDash : 0,
          jump: Number.isFinite(spec.cancelJump) ? spec.cancelJump : impactAt + 0.02,
          spiritCrest: 0,
          tagSwitch: 0
        },
        profile,
        fromPose,
        fromSample,
        fromCoiledCharge: fromPose === "actor_player_charge_coil",
        isDelayedProto: Boolean(spec.isDelayedProto),
        contacts: [],
        interrupted: false,
        movingOutAt: -1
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

    // Immediate visible handover on real interrupts (dodge / jump / stagger / knockdown / meditate / blink / room change).
    // Never cancels independent live world projectiles or an already-launched crane!
    function interrupt(reason = "interrupt") {
      clearPending(reason);
      if (!current) return;
      current.interrupted = true;
      const clearBodyNow = reason === "stagger" || reason === "knockdown" || reason === "room_change" ||
        reason === "pause" || reason === "cancel_dash" || reason === "cancel_jump" ||
        reason === "cancel_meditate" || reason === "cancel_swordBlink" || reason === "cancel_tagSwitch";
      if (clearBodyNow) {
        current = null;
      }
    }

    function recordContact(castId, info = {}) {
      const c = current && (!castId || current.castId === castId) ? current : null;
      if (c) c.contacts.push(info);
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

      // Exact fixed-step boundary crossing (epsilon-safe so 3*(1/60) always triggers on exact tick 3 = 50ms)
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

      // If player moves during recovery (`elapsed >= recoverAt`), hand body cleanly back to stride -> walk after a brief 55ms step!
      if (c.elapsed >= c.recoverAt && arena.player && arena.player.isMoving && c.movingOutAt < 0) {
        c.movingOutAt = c.elapsed;
      }
      if (c.movingOutAt >= 0 && (c.elapsed - c.movingOutAt) >= 0.055) {
        current = null;
        return;
      }

      // Clean lifetime termination at exact move duration (ZERO +0.17s zombie pose hangover!)
      if (c.elapsed >= c.duration) {
        current = null;
      }
    }

    // Resolve the REAL active keyframe stage from `fromPose`, `stages[]`, `recoverAt`, and live movement!
    function resolveStage(cast, isMoving = false) {
      if (!cast) return null;
      const prof = cast.profile || MOVE_POSE_PROFILES.light1_xieyue;
      // 1. Free Spar 50ms delayed 穿云 windup
      if (cast.isDelayedProto && !cast.impactFired && cast.elapsed < cast.impactAt) {
        return {
          pose: prof.windupPose || "actor_player_charge_coil",
          bladeOffset: -0.26,
          lean: -0.04,
          showWeapon: prof.showWeapon !== false,
          spark: false,
          inRecovery: false,
          movingStep: false
        };
      }
      // 2. Recovery movement handoff -> brief crisp stride before returning to articulated walk legs
      if (cast.elapsed >= cast.recoverAt && isMoving) {
        return {
          pose: "actor_player_step_stride",
          bladeOffset: 0.24,
          lean: 0.03,
          showWeapon: prof.showWeapon !== false,
          spark: false,
          inRecovery: true,
          movingStep: true
        };
      }
      // 3. Direct key-0 spirit cast (not coming from coiled charge): 40ms crisp gather_wrist before full send!
      if ((cast.moveId === "spirit_crane" || cast.moveId === "spirit_carp") && !cast.fromCoiledCharge && cast.elapsed < 0.042) {
        return {
          pose: "actor_player_gather_wrist",
          bladeOffset: 0,
          lean: 0.01,
          showWeapon: false,
          spark: true,
          inRecovery: false,
          movingStep: false
        };
      }
      // 4. Sample multi-stage sequence along real normalized progress
      const ratio = Math.max(0, Math.min(1, cast.elapsed / Math.max(0.08, cast.duration)));
      const stages = prof.stages;
      let chosen = null;
      if (Array.isArray(stages) && stages.length) {
        chosen = stages[0];
        for (let i = 1; i < stages.length; i++) {
          if (ratio >= stages[i].at) chosen = stages[i];
          else break;
        }
      }
      const inRecovery = cast.elapsed >= cast.recoverAt;
      const fallbackPose = inRecovery ? (prof.followPose || prof.pose) : prof.pose;
      const poseKey = (chosen && chosen.pose) || fallbackPose || "actor_player_battle";
      return {
        pose: poseKey,
        bladeOffset: chosen && Number.isFinite(chosen.bladeOffset) ? chosen.bladeOffset : (prof.bladeOffset || 0),
        lean: chosen && Number.isFinite(chosen.lean) ? chosen.lean : (prof.lean || 0),
        showWeapon: chosen && typeof chosen.showWeapon === "boolean" ? chosen.showWeapon : (prof.showWeapon !== false),
        spark: Boolean(chosen && chosen.spark),
        inRecovery,
        movingStep: false
      };
    }

    function getActivePoseKey() {
      if (!current) return null;
      const st = resolveStage(current, Boolean(arena && arena.player && arena.player.isMoving));
      return st ? st.pose : "actor_player_battle";
    }

    // Returns true ONLY when the active move still occupies body stance (pre-recovery OR stationary recovery).
    // Once recovery begins AND player moves (or begins charging), body hands over immediately!
    function isOccupyingBody() {
      if (!current || current.interrupted) return false;
      if (current.elapsed >= current.recoverAt) {
        if (arena && arena.player && arena.player.isMoving) return false;
        if (typeof duelControl !== "undefined" && duelControl.holdingRight) return false;
      }
      return true;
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
      resolveStage,
      getActivePoseKey,
      noteRenderedSample,
      isOccupyingBody,
      setDelayedChuanyunProto,
      isDelayedChuanyunActive,
      get current() { return current; },
      get currentCastId() { return current ? current.castId : 0; },
      get lastSample() { return lastSampleSnapshot; },
      get prototypeDelayedChuanyun() { return delayedChuanyunProto; }
    };
  })();

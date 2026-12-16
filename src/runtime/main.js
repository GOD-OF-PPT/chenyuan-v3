  // ==================== 13. MAIN 60FPS RUNTIME LOOP SHELL ====================
  setInterval(() => {
    const onWelcome = !game || document.getElementById("welcome-screen").style.display !== "none";
    if (!onWelcome && !arena.paused) {
      Sound.tickBgm(!arena.sanctumMode && arena.enemies.length > 0);
      if (typeof isClearSettling !== "function" || !isClearSettling()) {
        const stg = arena.sanctumMode ? STAGES[1] : arena.towerMode ? STAGES[3] : STAGES[arena.stageIdx];
        const domWeather = arena.bossDomain ? arena.bossDomain.weather : null;
        const isRainy = Boolean(swordRoom.rainy || !arena.sanctumMode && ((stg && stg.particleKind === "rain_mist") || domWeather === "blood_rain"));
        Sound.syncRainAmbience(isRainy ? (arena.enemies.length > 0 ? "combat" : "calm") : "off", 0.45);
      }
    } else if (!onWelcome && cutscene.active && (!arena.sanctumMode||swordRoom.rainy)) {
      const stg = arena.towerMode ? STAGES[3] : STAGES[arena.stageIdx];
      const domWeather = arena.bossDomain ? arena.bossDomain.weather : null;
      const isRainy = Boolean((stg && stg.particleKind === "rain_mist") || domWeather === "blood_rain");
      Sound.syncRainAmbience(isRainy ? "calm" : "off", 0.45);
    } else if (onWelcome) {
      Sound.syncRainAmbience("off", 0.25);
    }
  }, 620);

  let lastTs = performance.now();
  // Keep per-tick motion and cooldowns in sync at 30, 60 and high refresh rates.
  const tick = 1 / 60;
  let carry = 0;
  document.addEventListener("visibilitychange", () => { carry = 0; lastTs = performance.now(); });
  function mainLoop(now) {
    const rawFrameMs = Math.max(0, now - lastTs);
    recordPerfFrameSample(rawFrameMs);
    const dt = Math.min(0.05, rawFrameMs / 1000);
    lastTs = now;
    if (isWelcomeScreenVisible()) { carry = 0; requestAnimationFrame(mainLoop); return; }
    carry += dt;
    while (carry + 1e-9 >= tick) {
      bladeShow.step(tick);
      duelControl.step(tick);
      if (typeof playerAction !== "undefined") playerAction.step(tick);
      rainSpirits.tick(tick);
      stepArena(tick);
      stepCombatCalmScheduler(tick);
      if (typeof stepPendingRoomSettle === "function") stepPendingRoomSettle(tick);
      carry -= tick;
    }
    renderArenaCanvas(dt);
    bladeShow.sync();
    rainSpirits.sync();
    if (typeof syncSceneVisualClasses === "function") syncSceneVisualClasses();
    if (drawerOpen && currentTab === "cultivate") renderWardrobePreviewCanvas();
    if (craftMinigame.open) renderCraftMinigameCanvas(dt);
    if (typeof SanctumStage !== "undefined") SanctumStage.tick(dt);
    requestAnimationFrame(mainLoop);
  }

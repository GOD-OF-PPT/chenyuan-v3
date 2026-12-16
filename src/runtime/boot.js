  let __playableV6Booted = false;
  function dismissBootLoadingVeil() {
    const veil = document.getElementById("boot-loading-veil");
    if (!veil) return;
    veil.classList.add("boot-done");
    veil.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      if (veil && veil.parentElement) veil.style.display = "none";
    }, 380);
  }
  function bootPlayableV6() {
    if (__playableV6Booted) return;
    __playableV6Booted = true;
    preloadSprites();
    if (typeof syncAudioToggleUi === "function") syncAudioToggleUi();
    document.body.setAttribute('data-celestial-phase', getCurrentCelestialPhase().id);
    resizeCanvas();
    initAmbientEcosystem();
    renderWelcomeScreen();
    dismissBootLoadingVeil();
    requestAnimationFrame(mainLoop);
  }
  if (document.readyState !== "loading") {
    bootPlayableV6();
  } else {
    document.addEventListener("DOMContentLoaded", bootPlayableV6, { once: true });
    window.addEventListener("load", bootPlayableV6, { once: true });
  }

  // ==================== V7.0 WEBGL2 GPU 2.5D RENDERING ENGINE ====================
  // Owns the dedicated WebGL2 canvas (`#v7-gl-canvas`), planar water reflection FBO,
  // post-process shockwave FBO, lazy RGBA WebP texture cache, 12-slot dynamic point light pool,
  // lit animated sprite rendering, GPU calligraphy ribbon meshes, and diegetic floor shaders.
  const V7GL = (() => {
    let glCanvas = null;
    let gl = null;
    let ready = false;
    let width = 1440;
    let height = 900;
    let dpr = 1;

    let progSprite = null;
    let progRibbon = null;
    let progReflect = null;
    let progFloor = null;
    let progPost = null;

    let vaoQuad01 = null;
    let vaoQuadClip = null;
    let vaoRibbon = null;
    let vboRibbon = null;
    let ribbonCapFloats = 16384;
    let ribbonBuf = new Float32Array(ribbonCapFloats);

    let sceneFbo = null, sceneTex = null;
    let reflFbo = null, reflTex = null;
    let fboW = 0, fboH = 0;

    const texCache = new Map(); // artKey -> { tex, w, h, src }
    const lightsPos = new Float32Array(12 * 4);
    const lightsCol = new Float32Array(12 * 4);
    let lightCount = 0;

    let curCam = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    let curAmbient = [1, 1, 1, 0.85];
    let curTime = 0;

    // Active radial shockwave state
    let shock = { active: false, x: 0.5, y: 0.5, radius: 0, strength: 0, t: 0, dur: 0.34 };
    let chromaPulse = 0;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error("V7GL shader compile error: " + err);
      }
      return sh;
    }

    function link(vsSrc, fsSrc, uniforms) {
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const err = gl.getProgramInfoLog(prog);
        gl.deleteProgram(prog);
        throw new Error("V7GL program link error: " + err);
      }
      const loc = {};
      for (const u of uniforms) loc[u] = gl.getUniformLocation(prog, u);
      return { prog, loc };
    }

    function createFbo(w, h) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex };
    }

    function ensureFbos(w, h) {
      const pw = Math.max(2, Math.round(w));
      const ph = Math.max(2, Math.round(h));
      if (sceneFbo && fboW === pw && fboH === ph) return;
      if (sceneFbo) { gl.deleteFramebuffer(sceneFbo); gl.deleteTexture(sceneTex); }
      if (reflFbo) { gl.deleteFramebuffer(reflFbo); gl.deleteTexture(reflTex); }
      const s = createFbo(pw, ph);
      sceneFbo = s.fbo; sceneTex = s.tex;
      const r = createFbo(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
      reflFbo = r.fbo; reflTex = r.tex;
      fboW = pw; fboH = ph;
    }

    function initGeometry() {
      // Unit quad 0..1
      vaoQuad01 = gl.createVertexArray();
      gl.bindVertexArray(vaoQuad01);
      const b01 = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b01);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // Clip quad -1..1
      vaoQuadClip = gl.createVertexArray();
      gl.bindVertexArray(vaoQuadClip);
      const bc = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bc);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // Dynamic ribbon vertex array (stride = 8 floats: x, y, u, v, r, g, b, a)
      vaoRibbon = gl.createVertexArray();
      gl.bindVertexArray(vaoRibbon);
      vboRibbon = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vboRibbon);
      gl.bufferData(gl.ARRAY_BUFFER, ribbonBuf.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      gl.bindVertexArray(null);
    }

    function init() {
      if (ready && gl && !gl.isContextLost()) return true;
      const stage = document.getElementById("visual-stage");
      const fx = document.getElementById("fx-canvas");
      if (!stage || !fx) return false;
      glCanvas = document.getElementById("v7-gl-canvas");
      if (!glCanvas) {
        glCanvas = document.createElement("canvas");
        glCanvas.id = "v7-gl-canvas";
        glCanvas.setAttribute("aria-hidden", "true");
        glCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;display:block;";
        stage.insertBefore(glCanvas, fx);
        glCanvas.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); ready = false; });
        glCanvas.addEventListener("webglcontextrestored", () => { texCache.clear(); sceneFbo = null; reflFbo = null; init(); });
      }
      try {
        gl = glCanvas.getContext("webgl2", { alpha: true, antialias: true, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
      } catch (_) { gl = null; }
      if (!gl) return false;

      try {
        progSprite = link(V7_SHADERS.litSpriteVert, V7_SHADERS.litSpriteFrag, [
          "uResolution", "uCam", "uTransform", "uPivotRot", "uUvRect", "uFlipX",
          "uTex", "uTexSize", "uTint", "uFlash", "uAmbient", "uRimStyle",
          "uLightCount", "uLightPos", "uLightCol"
        ]);
        progRibbon = link(V7_SHADERS.ribbonVert, V7_SHADERS.ribbonFrag, [
          "uResolution", "uCam", "uTime", "uMode"
        ]);
        progReflect = link(V7_SHADERS.waterReflectVert, V7_SHADERS.waterReflectFrag, [
          "uReflectTex", "uTime", "uAlpha", "uRippleStrength", "uWaterZoneCount", "uWaterZones"
        ]);
        progFloor = link(V7_SHADERS.diegeticFloorVert, V7_SHADERS.diegeticFloorFrag, [
          "uResolution", "uCam", "uOriginSize", "uDir", "uMode",
          "uProgress", "uReady", "uTime", "uAssist", "uColor", "uExtra"
        ]);
        progPost = link(V7_SHADERS.postVert, V7_SHADERS.postFrag, [
          "uSceneTex", "uResolution", "uShock", "uGrade", "uFlashCol"
        ]);
        initGeometry();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied standard blend
        ready = true;
        return true;
      } catch (err) {
        console.warn("[V7GL] Shader init failed, falling back gracefully:", err);
        ready = false;
        return false;
      }
    }

    function resize(w, h) {
      if (!ready || !glCanvas) return;
      width = Math.max(1, Math.round(w));
      height = Math.max(1, Math.round(h));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      if (glCanvas.width !== pw || glCanvas.height !== ph) {
        glCanvas.width = pw;
        glCanvas.height = ph;
      }
      ensureFbos(pw, ph);
    }

    function getTexture(key) {
      if (!ready || !key) return null;
      const im = typeof IMG_CACHE !== "undefined" ? IMG_CACHE[key] : null;
      if (!im || !im.complete || !im.naturalWidth) return null;
      const cached = texCache.get(key);
      if (cached && cached.src === im.src) return cached;
      if (cached) gl.deleteTexture(cached.tex);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      } catch (e) {
        gl.deleteTexture(tex);
        return null;
      }
      const entry = { tex, w: im.naturalWidth, h: im.naturalHeight, src: im.src };
      texCache.set(key, entry);
      return entry;
    }

    function setBlend(mode) {
      if (mode === "add") {
        gl.blendFunc(gl.ONE, gl.ONE);
      } else {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    }

    function setCamera(tx, ty, scale) {
      // Maps world (wx, wy) -> screen (sx, sy) matching renderer camera:
      // sx = (wx - width/2) * scale + width/2 + tx
      const s = scale || 1;
      const ox = width * 0.5 * (1 - s) + tx;
      const oy = height * 0.5 * (1 - s) + ty;
      curCam[0] = s;  curCam[1] = 0; curCam[2] = 0;
      curCam[3] = 0;  curCam[4] = s; curCam[5] = 0;
      curCam[6] = ox; curCam[7] = oy; curCam[8] = 1;
    }

    function clearLights() { lightCount = 0; }
    function pushLight(x, y, radius, r, g, b, intensity = 1.0, rimBoost = 1.0) {
      if (lightCount >= 12) return;
      const i4 = lightCount * 4;
      lightsPos[i4] = x; lightsPos[i4 + 1] = y; lightsPos[i4 + 2] = radius; lightsPos[i4 + 3] = intensity;
      lightsCol[i4] = r; lightsCol[i4 + 1] = g; lightsCol[i4 + 2] = b; lightsCol[i4 + 3] = rimBoost;
      lightCount++;
    }

    function setAmbient(r, g, b, weight = 0.85) {
      curAmbient[0] = r; curAmbient[1] = g; curAmbient[2] = b; curAmbient[3] = weight;
    }

    function triggerShockwave(worldX, worldY, strength = 1.0, dur = 0.32) {
      // Convert world -> normalized screen UV
      const sx = curCam[0] * worldX + curCam[6];
      const sy = curCam[4] * worldY + curCam[7];
      shock.active = true;
      shock.x = Math.max(0.05, Math.min(0.95, sx / Math.max(1, width)));
      shock.y = Math.max(0.05, Math.min(0.95, 1.0 - sy / Math.max(1, height)));
      shock.t = 0;
      shock.dur = dur;
      shock.strength = Math.max(shock.strength, strength);
      chromaPulse = Math.max(chromaPulse, strength * 0.0055);
    }

    function stepFx(dt) {
      curTime += dt;
      if (shock.active) {
        shock.t += dt;
        if (shock.t >= shock.dur) {
          shock.active = false;
          shock.strength = 0;
        }
      }
      chromaPulse = Math.max(0, chromaPulse - dt * 0.028);
    }

    function beginReflectionPass() {
      if (!ready || !reflFbo) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, reflFbo);
      gl.viewport(0, 0, Math.max(2, fboW >> 1), Math.max(2, fboH >> 1));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      setBlend("normal");
    }

    function beginScenePass() {
      if (!ready || !sceneFbo) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
      gl.viewport(0, 0, fboW, fboH);
      gl.clearColor(0.02, 0.05, 0.08, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      setBlend("normal");
    }

    function compositeReflections(alpha = 0.24, rippleStrength = 1.0, waterZonesBuf = null, waterZoneCount = 0) {
      if (!ready || !reflTex || alpha <= 0.005 || waterZoneCount <= 0 || !waterZonesBuf) return;
      gl.useProgram(progReflect.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, reflTex);
      gl.uniform1i(progReflect.loc.uReflectTex, 0);
      gl.uniform1f(progReflect.loc.uTime, curTime);
      gl.uniform1f(progReflect.loc.uAlpha, alpha);
      gl.uniform1f(progReflect.loc.uRippleStrength, rippleStrength);
      gl.uniform1i(progReflect.loc.uWaterZoneCount, Math.min(8, waterZoneCount));
      gl.uniform4fv(progReflect.loc.uWaterZones, waterZonesBuf);
      setBlend("normal");
      gl.bindVertexArray(vaoQuadClip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Draw a full sprite or one frame cell from a grid atlas with full dynamic lighting & rim illumination!
    function drawSprite(key, opts) {
      if (!ready) return;
      const t = getTexture(key);
      if (!t) return;
      const {
        x = 0, y = 0, w = t.w, h = t.h,
        px = 0.5, py = 0.5, rot = 0, flipX = false, flipY = false,
        cols = 1, rows = 1, frame = 0,
        r = 1, g = 1, b = 1, a = 1,
        flashR = 1, flashG = 0.96, flashB = 0.85, flashA = 0,
        rimR = 0, rimG = 0, rimB = 0, rimA = 0,
        lit = 1.0, blend = "normal"
      } = opts || {};

      const fc = Math.max(1, cols), fr = Math.max(1, rows);
      const fIdx = ((Math.floor(frame) % (fc * fr)) + (fc * fr)) % (fc * fr);
      const col = fIdx % fc, row = Math.floor(fIdx / fc);
      const padU = 0.5 / Math.max(1, t.w), padV = 0.5 / Math.max(1, t.h);
      let u0 = col / fc + padU, u1 = (col + 1) / fc - padU;
      let v0 = row / fr + padV, v1 = (row + 1) / fr - padV;
      if (flipY) { const tmp = v0; v0 = v1; v1 = tmp; }

      setBlend(blend);
      gl.useProgram(progSprite.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform1i(progSprite.loc.uTex, 0);
      gl.uniform2f(progSprite.loc.uTexSize, t.w, t.h);
      gl.uniform2f(progSprite.loc.uResolution, width, height);
      gl.uniformMatrix3fv(progSprite.loc.uCam, false, curCam);
      gl.uniform4f(progSprite.loc.uTransform, x, y, w, h);
      gl.uniform4f(progSprite.loc.uPivotRot, px, py, Math.cos(rot), Math.sin(rot));
      gl.uniform4f(progSprite.loc.uUvRect, u0, v0, u1, v1);
      gl.uniform1f(progSprite.loc.uFlipX, flipX ? -1.0 : 1.0);
      gl.uniform4f(progSprite.loc.uTint, r, g, b, a);
      gl.uniform4f(progSprite.loc.uFlash, flashR, flashG, flashB, flashA);
      gl.uniform4f(progSprite.loc.uAmbient, curAmbient[0], curAmbient[1], curAmbient[2], curAmbient[3] * lit);
      gl.uniform4f(progSprite.loc.uRimStyle, rimR, rimG, rimB, rimA);
      gl.uniform1i(progSprite.loc.uLightCount, lit > 0.01 ? lightCount : 0);
      if (lit > 0.01 && lightCount > 0) {
        gl.uniform4fv(progSprite.loc.uLightPos, lightsPos);
        gl.uniform4fv(progSprite.loc.uLightCol, lightsCol);
      }

      gl.bindVertexArray(vaoQuad01);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Draw a dynamic triangle-strip ribbon mesh (`pts`: [{x, y, halfW, r, g, b, a}, ...]) with GLSL feibai/cloth/dragon shader!
    function drawRibbon(pts, mode = 0, blend = "normal") {
      if (!ready || !pts || pts.length < 2) return;
      const n = pts.length;
      const needed = n * 2 * 8;
      if (needed > ribbonCapFloats) {
        ribbonCapFloats = Math.max(needed, ribbonCapFloats * 2);
        ribbonBuf = new Float32Array(ribbonCapFloats);
        gl.bindBuffer(gl.ARRAY_BUFFER, vboRibbon);
        gl.bufferData(gl.ARRAY_BUFFER, ribbonBuf.byteLength, gl.DYNAMIC_DRAW);
      }
      let off = 0;
      for (let i = 0; i < n; i++) {
        const cur = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(n - 1, i + 1)];
        let tx = next.x - prev.x, ty = next.y - prev.y;
        const len = Math.hypot(tx, ty) || 1;
        const nx = -ty / len, ny = tx / len;
        const hw = cur.halfW || 8;
        const u = i / (n - 1);
        const r = cur.r ?? 0.48, g = cur.g ?? 0.96, b = cur.b ?? 0.88, a = cur.a ?? 1;

        ribbonBuf[off++] = cur.x + nx * hw; ribbonBuf[off++] = cur.y + ny * hw;
        ribbonBuf[off++] = u; ribbonBuf[off++] = 0.0;
        ribbonBuf[off++] = r; ribbonBuf[off++] = g; ribbonBuf[off++] = b; ribbonBuf[off++] = a;

        ribbonBuf[off++] = cur.x - nx * hw; ribbonBuf[off++] = cur.y - ny * hw;
        ribbonBuf[off++] = u; ribbonBuf[off++] = 1.0;
        ribbonBuf[off++] = r; ribbonBuf[off++] = g; ribbonBuf[off++] = b; ribbonBuf[off++] = a;
      }

      setBlend(blend);
      gl.useProgram(progRibbon.prog);
      gl.uniform2f(progRibbon.loc.uResolution, width, height);
      gl.uniformMatrix3fv(progRibbon.loc.uCam, false, curCam);
      gl.uniform1f(progRibbon.loc.uTime, curTime);
      gl.uniform1f(progRibbon.loc.uMode, mode);

      gl.bindVertexArray(vaoRibbon);
      gl.bindBuffer(gl.ARRAY_BUFFER, vboRibbon);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonBuf.subarray(0, off));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
    }

    // Draw organic ground-integrated telegraph / corridor / ripple (NO CAD rectangles!)
    function drawDiegeticFloor(opts) {
      if (!ready) return;
      const {
        mode = 0, x = 0, y = 0, rx = 100, ry = 50, angle = 0,
        progress = 0, readyFlag = 0, assist = 0,
        r = 1, g = 0.82, b = 0.42, a = 0.85,
        spread = 0.6, liveRatio = 0.5, aspectY = 0.56, isSweep = 0, blend = "normal"
      } = opts || {};
      setBlend(blend);
      gl.useProgram(progFloor.prog);
      gl.uniform2f(progFloor.loc.uResolution, width, height);
      gl.uniformMatrix3fv(progFloor.loc.uCam, false, curCam);
      gl.uniform4f(progFloor.loc.uOriginSize, x, y, rx, ry);
      gl.uniform2f(progFloor.loc.uDir, Math.cos(angle), Math.sin(angle));
      gl.uniform1f(progFloor.loc.uMode, mode);
      gl.uniform1f(progFloor.loc.uProgress, progress);
      gl.uniform1f(progFloor.loc.uReady, readyFlag);
      gl.uniform1f(progFloor.loc.uTime, curTime);
      gl.uniform1f(progFloor.loc.uAssist, assist);
      gl.uniform4f(progFloor.loc.uColor, r, g, b, a);
      gl.uniform4f(progFloor.loc.uExtra, spread, liveRatio, aspectY, isSweep);

      gl.bindVertexArray(vaoQuadClip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function endFrameAndPost(opts = {}) {
      if (!ready || !sceneTex) return;
      const { witchAmt = 0, vignette = 0.28, flashAlpha = 0, flashCol = [1, 0.94, 0.78] } = opts;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.BLEND);

      gl.useProgram(progPost.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.uniform1i(progPost.loc.uSceneTex, 0);
      gl.uniform2f(progPost.loc.uResolution, width, height);
      const sU = shock.active ? (shock.t / Math.max(0.05, shock.dur)) : 0;
      const sStr = shock.active ? shock.strength * (1.0 - sU) : 0;
      gl.uniform4f(progPost.loc.uShock, shock.x, shock.y, 0.04 + sU * 0.58, sStr);
      gl.uniform4f(progPost.loc.uGrade, chromaPulse, witchAmt, vignette, flashAlpha);
      gl.uniform3f(progPost.loc.uFlashCol, flashCol[0], flashCol[1], flashCol[2]);

      gl.bindVertexArray(vaoQuadClip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
    }

    return {
      init, resize, getTexture, setCamera, clearLights, pushLight, setAmbient,
      triggerShockwave, stepFx, beginReflectionPass, beginScenePass, compositeReflections,
      drawSprite, drawRibbon, drawDiegeticFloor, endFrameAndPost,
      get ready() { return ready; },
      get width() { return width; },
      get height() { return height; },
      get time() { return curTime; },
      getCamMat3() { return curCam; }
    };
  })();

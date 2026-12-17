  // ==================== V7.0 WEBGL2 GLSL ES 3.00 SHADERS ====================
  // Commercial-grade 2.5D Eastern-fantasy ink, dynamic rim-lighting, planar water refraction,
  // feibai calligraphy blade-smear ribbons, diegetic ground telegraphs, and radial shockwave post-FX.
  const V7_SHADERS = {
    // 1. Dynamic Multi-Light & Directional 2D Rim-Lit Animated Sprite Shader
    litSpriteVert: `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aQuad; // 0..1 unit quad
      uniform vec2 uResolution;
      uniform mat3 uCam;
      uniform vec4 uTransform; // x, y, w, h (world space, origin at pivot)
      uniform vec4 uPivotRot;  // px (0..1), py (0..1), cosA, sinA
      uniform vec4 uUvRect;    // u0, v0, u1, v1
      uniform float uFlipX;
      out vec2 vUv;
      out vec2 vWorldPos;
      out vec2 vLocalQuad;
      void main() {
        vec2 q = aQuad;
        vLocalQuad = q;
        float lx = (q.x - uPivotRot.x) * uTransform.z * (uFlipX < 0.0 ? -1.0 : 1.0);
        float ly = (q.y - uPivotRot.y) * uTransform.w;
        vec2 rot = vec2(lx * uPivotRot.z - ly * uPivotRot.w, lx * uPivotRot.w + ly * uPivotRot.z);
        vec2 wp = uTransform.xy + rot;
        vWorldPos = wp;
        vec3 sp = uCam * vec3(wp, 1.0);
        vec2 clip = (sp.xy / uResolution) * 2.0 - 1.0;
        clip.y = -clip.y;
        gl_Position = vec4(clip, 0.0, 1.0);
        vUv = mix(uUvRect.xy, uUvRect.zw, q);
      }
    `,
    litSpriteFrag: `#version 300 es
      precision highp float;
      in vec2 vUv;
      in vec2 vWorldPos;
      in vec2 vLocalQuad;
      uniform sampler2D uTex;
      uniform vec2 uTexSize;
      uniform vec4 uTint;       // rgba multiplier
      uniform vec4 uFlash;      // rgb flash color, a = flash amount (hit / telegraph glint)
      uniform vec4 uAmbient;    // rgb ambient tint, a = lighting weight (0 = unlit backdrop, 1 = fully lit actor)
      uniform vec4 uRimStyle;   // rgb outline/rim tint, a = rim intensity
      uniform int uLightCount;
      uniform vec4 uLightPos[12]; // x, y, radius, intensity
      uniform vec4 uLightCol[12]; // r, g, b, rimBoost
      out vec4 fragColor;

      void main() {
        vec4 tex = texture(uTex, vUv);
        if (tex.a < 0.01) discard;
        vec3 base = tex.rgb * uTint.rgb;
        float alpha = tex.a * uTint.a;

        if (uAmbient.a > 0.001) {
          // Sample 4 neighboring alpha pixels to compute real 2D silhouette normal for directional rim-lighting!
          vec2 stepUv = 2.0 / max(uTexSize, vec2(64.0));
          float aL = texture(uTex, vUv - vec2(stepUv.x, 0.0)).a;
          float aR = texture(uTex, vUv + vec2(stepUv.x, 0.0)).a;
          float aU = texture(uTex, vUv - vec2(0.0, stepUv.y)).a;
          float aD = texture(uTex, vUv + vec2(0.0, stepUv.y)).a;
          vec2 grad = vec2(aL - aR, aU - aD);
          float edgeMag = clamp(length(grad) * 1.45, 0.0, 1.0);
          vec2 edgeN = edgeMag > 0.05 ? normalize(grad) : vec2(0.0, -1.0);

          vec3 lightAccum = mix(vec3(1.0), uAmbient.rgb, uAmbient.a);
          vec3 rimAccum = vec3(0.0);

          for (int i = 0; i < 12; i++) {
            if (i >= uLightCount) break;
            vec2 toL = uLightPos[i].xy - vWorldPos;
            float dist = length(toL);
            float rad = max(1.0, uLightPos[i].z);
            if (dist < rad) {
              float atten = 1.0 - dist / rad;
              atten = atten * atten * uLightPos[i].w;
              vec2 lDir = dist > 0.5 ? (toL / dist) : vec2(0.0, -1.0);
              float ndl = max(0.22, dot(edgeN, lDir) * 0.55 + 0.45);
              lightAccum += uLightCol[i].rgb * atten * ndl * 0.52;
              float rimDir = max(0.0, dot(edgeN, lDir));
              rimAccum += uLightCol[i].rgb * atten * edgeMag * (0.25 + 0.95 * rimDir) * uLightCol[i].a;
            }
          }

          base = base * lightAccum + rimAccum * 0.65;
          // Crisp painterly rim highlight or status aura along silhouette edge
          if (uRimStyle.a > 0.001) {
            base = mix(base, base + uRimStyle.rgb * 0.85, edgeMag * clamp(uRimStyle.a, 0.0, 1.0));
          }
        }

        // Crisp hit-flash or parry glint blend
        if (uFlash.a > 0.001) {
          base = mix(base, uFlash.rgb, clamp(uFlash.a, 0.0, 1.0));
        }

        fragColor = vec4(base * alpha, alpha); // premultiplied output
      }
    `,

    // 2. GPU Calligraphy & Feibai (飞白) Blade-Smear / Wind-Ribbon / Cloth / Ink-Dragon Mesh Shader
    ribbonVert: `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aPos;
      layout(location = 1) in vec2 aUv;    // x: along 0..1 (tail->head), y: across 0..1
      layout(location = 2) in vec4 aColor; // rgba
      uniform vec2 uResolution;
      uniform mat3 uCam;
      out vec2 vUv;
      out vec4 vColor;
      void main() {
        vec3 sp = uCam * vec3(aPos, 1.0);
        vec2 clip = (sp.xy / uResolution) * 2.0 - 1.0;
        clip.y = -clip.y;
        gl_Position = vec4(clip, 0.0, 1.0);
        vUv = aUv;
        vColor = aColor;
      }
    `,
    ribbonFrag: `#version 300 es
      precision highp float;
      in vec2 vUv;
      in vec4 vColor;
      uniform float uTime;
      uniform float uMode; // 0 = feibai sword smear, 1 = ink-jade scarf/wind, 2 = spirit dragon body
      out vec4 fragColor;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float centerDist = abs(v - 0.5) * 2.0; // 0 at spine, 1 at edge

        if (uMode < 0.5) {
          // Feibai Calligraphy Blade Smear: translucent flowing sword-qi mist with subtle core highlight (ZERO opaque sticker border!)
          float bristle = vnoise(vec2(u * 14.0 - uTime * 7.5, v * 26.0));
          float bristle2 = vnoise(vec2(u * 6.0 - uTime * 3.0, v * 11.0));
          float tailFade = smoothstep(0.0, 0.26, u) * smoothstep(1.0, 0.84, u);
          float feibaiCut = smoothstep(0.22 + (1.0 - u) * 0.44, 0.78, bristle * 0.65 + bristle2 * 0.35 + (1.0 - centerDist) * 0.52);
          float edgeMask = pow(smoothstep(1.0, 0.08, centerDist), 1.35) * tailFade * feibaiCut;
          if (edgeMask < 0.02) discard;

          // Subtle luminous leading sword-edge core (no dark opaque rim!)
          float hotCore = smoothstep(0.28, 0.0, abs(v - 0.38)) * smoothstep(0.28, 0.90, u);
          vec3 col = mix(vColor.rgb, vec3(0.98, 0.99, 0.96), hotCore * 0.42);
          float a = edgeMask * vColor.a * 0.84;
          fragColor = vec4(col * a, a);
        } else if (uMode < 1.5) {
          // Silky wind stream / Verlet celadon scarf cloth
          float streak = vnoise(vec2(u * 9.0 - uTime * 5.0, v * 12.0));
          float mask = smoothstep(1.0, 0.18, centerDist) * smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.84, u);
          mask *= (0.72 + 0.28 * streak);
          if (mask < 0.015) discard;
          vec3 col = mix(vColor.rgb * 0.82, vColor.rgb * 1.25 + vec3(0.10), smoothstep(0.7, 0.0, centerDist));
          float a = mask * vColor.a;
          fragColor = vec4(col * a, a);
        } else {
          // Undulating Ink-Gold Spirit Dragon Spine Body (scales + glowing spine ridge)
          float scales = sin(u * 68.0 - uTime * 8.0) * 0.5 + 0.5;
          float ridge = smoothstep(0.32, 0.0, centerDist);
          float body = smoothstep(1.0, 0.22, centerDist) * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.90, u);
          if (body < 0.02) discard;
          vec3 darkScale = vec3(0.04, 0.13, 0.18);
          vec3 jadeScale = vColor.rgb;
          vec3 goldSpine = vec3(1.0, 0.91, 0.64);
          vec3 col = mix(darkScale, jadeScale, 0.45 + 0.55 * scales * (1.0 - centerDist * 0.6));
          col = mix(col, goldSpine, ridge * 0.82);
          float a = body * vColor.a;
          fragColor = vec4(col * a, a);
        }
      }
    `,

    // 3. Planar Water Reflection with Animated Rain-Ripple UV Distortion & Localized Water-Zone Mask
    waterReflectVert: `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aPos;
      out vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `,
    waterReflectFrag: `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uReflectTex;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uRippleStrength;
      uniform int uWaterZoneCount;
      uniform vec4 uWaterZones[8]; // screen UV: (cx, cy, rx, ry)
      out vec4 fragColor;

      void main() {
        if (uWaterZoneCount <= 0) discard;
        // Localized wet-puddle / spirit-pond mask: ZERO ghostly reflections on dry stairs, grass or wooden halls!
        float mask = 0.0;
        for (int i = 0; i < 8; i++) {
          if (i >= uWaterZoneCount) break;
          vec4 z = uWaterZones[i];
          vec2 d = (vUv - z.xy) / max(vec2(0.008), z.zw);
          float dist = length(d);
          // Organic shoreline feather with gentle angular ripple
          float ang = atan(d.y, d.x);
          float edgeNoise = 0.06 * sin(ang * 3.0 + uTime * 0.6) + 0.04 * cos(ang * 5.0 - uTime * 0.5);
          float zoneMask = 1.0 - smoothstep(0.60 + edgeNoise, 1.0 + edgeNoise, dist);
          mask = max(mask, zoneMask);
        }
        if (mask < 0.015) discard;

        // Subtle organic raindrop water ripple + gentle horizontal breeze wave
        vec2 uv = vUv;
        float wave1 = sin(uv.y * 85.0 + uTime * 3.8 + sin(uv.x * 22.0) * 1.6) * 0.0022;
        float wave2 = cos(uv.x * 58.0 - uTime * 2.9) * 0.0011;
        uv.x += (wave1 + wave2) * uRippleStrength;
        uv.y += wave2 * 0.7 * uRippleStrength;

        vec4 c = texture(uReflectTex, clamp(uv, 0.002, 0.998));
        if (c.a < 0.01) discard;
        // Cool rainwater reflection tint + localized shoreline softness
        vec3 wet = c.rgb * vec3(0.76, 0.90, 0.98);
        float a = c.a * uAlpha * mask;
        fragColor = vec4(wet * a, a);
      }
    `,

    // 4. Diegetic Ground-Integrated Telegraph & Natural Floor FX Shader (ZERO CAD BOXES!)
    diegeticFloorVert: `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aQuad; // -1..1
      uniform vec2 uResolution;
      uniform mat3 uCam;
      uniform vec4 uOriginSize; // ox, oy, halfLenOrRx, halfWOrRy
      uniform vec2 uDir;        // cosA, sinA
      uniform float uMode;      // 0=lunge furrow, 1=cone sweep, 2=ellipse ripple/slam, 3=crane wind corridor
      out vec2 vLocal;          // normalized shape coords
      void main() {
        vec2 wp;
        if (uMode < 0.5 || (uMode > 2.5 && uMode < 3.5)) {
          // Corridor starting at origin (0..len) x (-halfW..+halfW)
          float u = aQuad.x * 0.5 + 0.5;
          vec2 pLocal = vec2(u * uOriginSize.z, aQuad.y * uOriginSize.w);
          vLocal = vec2(u, aQuad.y); // x: 0..1, y: -1..1
          wp = uOriginSize.xy + vec2(
            pLocal.x * uDir.x - pLocal.y * uDir.y,
            pLocal.x * uDir.y + pLocal.y * uDir.x
          );
        } else if (uMode < 1.5) {
          // 2.5D ground-plane projected cone sector (rotates in polar ground space, then foreshortens Y onto floor!)
          vec2 rawOff = vec2(aQuad.x * uOriginSize.z, aQuad.y * uOriginSize.z);
          vec2 rotOff = vec2(
            rawOff.x * uDir.x - rawOff.y * uDir.y,
            rawOff.x * uDir.y + rawOff.y * uDir.x
          );
          wp = uOriginSize.xy + vec2(rotOff.x, rotOff.y * 0.58);
          vLocal = aQuad; // -1..1 in un-skewed sector space
        } else {
          // Centered ellipse / ground slam
          vec2 pLocal = vec2(aQuad.x * uOriginSize.z, aQuad.y * uOriginSize.w);
          vLocal = aQuad; // -1..1
          wp = uOriginSize.xy + vec2(
            pLocal.x * uDir.x - pLocal.y * uDir.y,
            pLocal.x * uDir.y + pLocal.y * uDir.x
          );
        }
        vec3 sp = uCam * vec3(wp, 1.0);
        vec2 clip = (sp.xy / uResolution) * 2.0 - 1.0;
        clip.y = -clip.y;
        gl_Position = vec4(clip, 0.0, 1.0);
      }
    `,
    diegeticFloorFrag: `#version 300 es
      precision highp float;
      in vec2 vLocal;
      uniform float uMode;     // 0=lunge furrow, 1=cone sweep, 2=ellipse slam/sweep, 3=crane wind corridor
      uniform float uProgress; // 0..1 telegraph charge progress
      uniform float uReady;    // 1 when in active counter/imminent window
      uniform float uTime;
      uniform float uAssist;   // 0=natural diegetic default, 1=assist outline mode
      uniform vec4 uColor;     // primary signature tint (amber / crimson / jade-cyan / crane-jade), a = opacity
      uniform vec4 uExtra;     // x=spreadRad (for cone), y=liveRatio (for expanding sweep), z=aspectY, w=isSweepRing
      out vec4 fragColor;

      float hash(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        float a = 0.0;
        vec3 col = uColor.rgb;
        vec3 inkCol = vec3(0.03, 0.08, 0.12);
        vec3 hotCol = vec3(1.0, 0.96, 0.84);

        if (uMode < 0.5) {
          // 0: Enemy Lunge Ground Disturbance (wind-parted water + twin dark-ink claw furrows + advancing pressure front)
          float u = vLocal.x;         // 0..1 along lunge
          float v = abs(vLocal.y);    // 0..1 across half-width
          float flow = noise(vec2(u * 10.0 - uTime * 5.2, vLocal.y * 5.5));
          float fine = noise(vec2(u * 24.0 - uTime * 9.0, vLocal.y * 12.0));

          // Soft ground mist hugging inside true footprint (NO hard opaque yellow rectangle!)
          float bodyWash = (1.0 - smoothstep(0.55, 1.0, v)) * smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.82, u);
          bodyWash *= (0.14 + 0.18 * flow) * (0.55 + 0.45 * uProgress);

          // Twin organic wind/claw-furrow edges right inside v = 0.86..0.98
          float edgeBand = smoothstep(0.76, 0.92, v) * smoothstep(1.0, 0.94, v);
          float brokenBrush = smoothstep(0.28, 0.72, flow * 0.7 + fine * 0.3 + uAssist * 0.55);
          float edgeStroke = edgeBand * brokenBrush * (0.48 + 0.36 * uProgress + uReady * 0.28);

          // Advancing ground-skimming pressure wave front tracking real windup progress!
          float frontDist = abs(u - uProgress);
          float frontWave = exp(-frontDist * 22.0) * (1.0 - smoothstep(0.62, 1.0, v)) * (0.42 + 0.48 * uReady);

          // Subtle claw-scrape streak lines near center
          float clawTrack = exp(-abs(v - 0.32) * 28.0) * smoothstep(0.0, uProgress + 0.08, u) * smoothstep(uProgress + 0.16, uProgress, u) * 0.38;

          float mask = clamp(bodyWash + edgeStroke + frontWave + clawTrack, 0.0, 1.0);
          if (mask < 0.015) discard;
          // Dark ink contrast backing under edge + hot flare on advancing wave front
          float isHot = clamp(frontWave * 1.4 + uReady * edgeStroke * 0.7, 0.0, 1.0);
          col = mix(mix(inkCol, uColor.rgb, 0.78), hotCol, isHot * 0.72);
          a = mask * uColor.a;
        } else if (uMode < 1.5) {
          // 1: Organic 2.5D Ground Wind / Breath Ripples (ZERO straight protractor walls, radial spokes, or opaque peach rim!)
          float r = length(vLocal);
          if (r > 1.0 || r < 0.06) discard;
          float ang = atan(vLocal.y, vLocal.x);
          float spread = max(0.15, uExtra.x);
          float angNorm = abs(ang) / spread;
          if (angNorm > 1.0) discard;

          float flow = noise(vec2(r * 9.0 - uTime * 5.0, ang * 5.0));
          float fine = noise(vec2(r * 18.0 - uTime * 8.2, ang * 9.0));
          // Feathered organic angular & radial masks so no geometric pie-slice edges appear
          float angFade = smoothstep(1.0, 0.30, angNorm + (flow - 0.5) * 0.22);
          float radFade = smoothstep(0.06, 0.22, r) * smoothstep(1.0, 0.72, r);
          float mistWash = radFade * angFade * (0.14 + 0.16 * flow) * (0.55 + 0.45 * uProgress);
          // Flowing wind/frost pressure wave-crests skimming outward across wet stone
          float ripples = (0.5 + 0.5 * sin(r * 18.0 - uTime * 7.6 + flow * 2.4)) * radFade * angFade * (0.18 + 0.14 * fine);
          float progWave = exp(-abs(r - (0.16 + 0.74 * uProgress)) * 14.0) * angFade * (0.30 + 0.26 * uReady);
          // Only add crisp outer hairline when Accessibility Assist Telegraph mode is explicitly enabled
          float assistArc = uAssist * smoothstep(0.92, 0.97, r) * smoothstep(1.0, 0.985, r) * angFade * 0.55;

          float mask = clamp(mistWash + ripples + progWave + assistArc, 0.0, 0.85);
          if (mask < 0.015) discard;
          col = mix(mix(inkCol, uColor.rgb, 0.82), hotCol, clamp(progWave * 0.45 + uReady * 0.14, 0.0, 0.38));
          a = mask * uColor.a * 0.60;
        } else if (uMode < 2.5) {
          // 2: Radial Ground Slam / Low Sweep Shock-Crest / Carp Pool
          float r = length(vLocal);
          if (r > 1.0) discard;
          float ang = atan(vLocal.y, vLocal.x);
          float swirl = noise(vec2(r * 9.0 - uTime * 3.5, ang * 4.0 + uTime * 1.4));
          if (uExtra.w > 0.5) {
            // Expanding jumpable low-sweep shock-crest (razor clear bright crest, hollow safe interior!)
            float liveR = clamp(uExtra.y, 0.04, 1.0);
            float crest = exp(-abs(r - liveR) * 26.0);
            float foam = exp(-abs(r - (liveR - 0.05)) * 18.0) * swirl * 0.55;
            float outerHint = smoothstep(0.94, 0.98, r) * smoothstep(1.0, 0.985, r) * (0.22 + uAssist * 0.45);
            float mask = clamp(crest * 1.15 + foam + outerHint, 0.0, 1.0);
            if (mask < 0.015) discard;
            col = mix(uColor.rgb, hotCol, clamp(crest * (0.55 + 0.45 * uReady), 0.0, 0.95));
            a = mask * uColor.a;
          } else {
            // Impact zone / radial telegraph / carp vortex
            float wash = (1.0 - smoothstep(0.55, 1.0, r)) * (0.12 + 0.16 * swirl) * (0.45 + 0.55 * uProgress);
            float outerRim = smoothstep(0.88, 0.96, r) * smoothstep(1.0, 0.975, r) * (0.52 + 0.32 * swirl + uAssist * 0.45);
            float innerWave = exp(-abs(r - (0.15 + 0.83 * uProgress)) * 20.0) * (0.48 + 0.42 * uReady);
            float mask = clamp(wash + outerRim + innerWave, 0.0, 1.0);
            if (mask < 0.015) discard;
            col = mix(uColor.rgb, hotCol, clamp(innerWave * 1.2 + uReady * 0.35, 0.0, 0.85));
            a = mask * uColor.a;
          }
        } else if (uMode < 3.5) {
          // 3: Crane Aim Wind-Corridor (exact 520x200 bounds, flowing calligraphy wind threads + feather-tip crest!)
          float u = vLocal.x;
          float v = abs(vLocal.y);
          float flow = noise(vec2(u * 8.5 - uTime * 4.4, vLocal.y * 4.2));
          // Delicate continuous outer thread at v = 0.96
          float outerThread = exp(-abs(v - 0.96) * 44.0) * smoothstep(0.03, 0.08, u) * smoothstep(1.0, 0.94, u) * (0.36 + uAssist * 0.45);
          // Staggered organic wind filaments strictly inside boundary (v in 0.72..0.93)
          float innerWisp = exp(-abs(v - (0.82 + 0.06 * sin(u * 14.0 - uTime * 3.2))) * 30.0) * smoothstep(0.32, 0.78, flow) * smoothstep(0.05, 0.15, u) * smoothstep(0.98, 0.88, u) * 0.62;
          // Converging feather-tip terminal crest right at u = 0.88..1.0
          float featherArc = exp(-abs(v - (1.0 - u) * 5.2) * 28.0) * smoothstep(0.86, 0.92, u) * smoothstep(1.0, 0.992, u) * 0.92;
          float tipDiamond = smoothstep(0.035, 0.0, length(vec2((u - 0.988) * 2.6, v * 0.55))) * 1.1;
          float mask = clamp(outerThread + innerWisp + featherArc + tipDiamond, 0.0, 1.0);
          if (mask < 0.015) discard;
          col = mix(uColor.rgb, hotCol, clamp(tipDiamond + featherArc * 0.45, 0.0, 0.95));
          a = mask * uColor.a;
        } else {
          // 4: Soft Grounded Ambient-Occlusion Contact Shadow Ellipse (smooth radial falloff, zero bright ring)
          float r = length(vLocal);
          if (r > 1.0) discard;
          float falloff = 1.0 - smoothstep(0.12, 1.0, r);
          falloff = falloff * falloff;
          if (falloff < 0.01) discard;
          col = uColor.rgb;
          a = falloff * uColor.a;
        }

        fragColor = vec4(col * a, a);
      }
    `,

    // 5. Post-Processing Pass (Radial Shockwave Space-Warp + Parry Chromatic Pulse + Witch-Time + Ink Vignette)
    postVert: `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aPos;
      out vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `,
    postFrag: `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uSceneTex;
      uniform vec2 uResolution;
      uniform vec4 uShock;     // cx (0..1), cy (0..1), radius (0..1), strength
      uniform vec4 uGrade;     // x=chromaAmt, y=witchAmt, z=vignetteStrength, w=flashAlpha
      uniform vec3 uFlashCol;
      out vec4 fragColor;

      void main() {
        vec2 uv = vUv;
        float aspect = uResolution.x / max(1.0, uResolution.y);
        float chroma = uGrade.x;

        // Radial shockwave refraction ring on heavy parries / breaks / executions
        if (uShock.w > 0.001) {
          vec2 d = uv - uShock.xy;
          vec2 da = vec2(d.x * aspect, d.y);
          float dist = length(da);
          float band = exp(-pow((dist - uShock.z) * 18.0, 2.0));
          vec2 dir = dist > 0.001 ? normalize(d) : vec2(0.0);
          uv -= dir * band * uShock.w * 0.022;
          chroma += band * uShock.w * 0.0045;
        }

        vec3 col;
        if (chroma > 0.0004) {
          vec2 off = (uv - 0.5) * chroma;
          col.r = texture(uSceneTex, clamp(uv + off, 0.001, 0.999)).r;
          col.g = texture(uSceneTex, clamp(uv, 0.001, 0.999)).g;
          col.b = texture(uSceneTex, clamp(uv - off, 0.001, 0.999)).b;
        } else {
          col = texture(uSceneTex, clamp(uv, 0.001, 0.999)).rgb;
        }

        // Witch-time subtle celestial ink-violet contrast shift
        if (uGrade.y > 0.01) {
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 wt = mix(vec3(lum) * vec3(0.74, 0.88, 1.08), col * vec3(0.90, 0.96, 1.15), 0.55);
          col = mix(col, wt, clamp(uGrade.y * 0.65, 0.0, 0.65));
        }

        // Restrained impact flash
        if (uGrade.w > 0.002) {
          col = mix(col, uFlashCol, clamp(uGrade.w * 0.45, 0.0, 0.45));
        }

        // Subtle atmospheric filmic vignette (leaves central 75% untouched)
        vec2 vc = (vUv - 0.5) * vec2(1.0, 1.05);
        float vig = smoothstep(0.42, 0.92, length(vc));
        col *= (1.0 - vig * uGrade.z);

        fragColor = vec4(col, 1.0);
      }
    `
  };

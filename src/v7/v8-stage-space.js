  // ==================== V8.0 TRUE 2.5D SCROLLABLE STAGE SPACE, POLYGON NAVMESH & WATER MASK ====================
  // Provides authoritative scrollable world dimensions (2400x1400 Sanctum / 1960-2360x1180-1300 battle rooms),
  // per-stage convex/concave walkable polygon navigation meshes, solid obstacle ellipse pushout colliders,
  // Y-axis perspective depth scaling, localized water-reflection screen-UV masks, and foreground parallax occluders.

  const V8StageSpace = (() => {
    const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

    function getViewportSize() {
      if (typeof document !== "undefined") {
        const c = document.getElementById("fx-canvas");
        if (c && c.width > 0 && c.height > 0) return { w: c.width, h: c.height };
      }
      return { w: 1440, h: 900 };
    }

    function getWorldBounds() {
      if (typeof arena === "undefined" || !arena) {
        return { w: 2200, h: 1300, isViewportLocked: false, archetype: "courtyard" };
      }
      // Horizontal cloud-flight barrage remains viewport-locked for deterministic bullet dodging
      if (arena.cloudFlight && arena.cloudFlight.active) {
        const vp = getViewportSize();
        return { w: vp.w, h: vp.h, isViewportLocked: true, archetype: "flight" };
      }
      // Living Tingyu Sanctum courtyard (rest, east dojo terrace, sect defense all live in one continuous 2400x1400 garden!)
      if (arena.sanctumMode) {
        return { w: 2400, h: 1400, isViewportLocked: false, archetype: "sanctum" };
      }
      // Combat room archetype aspect-ratio differentiation
      const rb = arena.roomBranch || "outpost";
      if (rb === "vanguard_clash" || rb === "ambush" || rb === "trial") {
        return { w: 2360, h: 1180, isViewportLocked: false, archetype: "corridor" };
      }
      if (rb === "boss" || (arena.bossRush && arena.bossRush.active) || (arena.celestialSpire && arena.celestialSpire.active)) {
        return { w: 2060, h: 1280, isViewportLocked: false, archetype: "altar" };
      }
      if (rb === "merchant_event" || rb === "spirit_spring" || rb === "mystery_shrine" || rb === "jade") {
        return { w: 1960, h: 1200, isViewportLocked: false, archetype: "grotto" };
      }
      return { w: 2200, h: 1300, isViewportLocked: false, archetype: "courtyard" };
    }

    // Normalized walkable floor polygons (clockwise in 0..1 world coords) tailored to avoid walls, cliffs, roofs & abyss edges
    const STAGE_POLYGONS = {
      sanctum: [
        [0.14, 0.24], [0.36, 0.20], [0.64, 0.20], [0.85, 0.26],
        [0.90, 0.48], [0.89, 0.72], [0.78, 0.86], [0.54, 0.89],
        [0.26, 0.87], [0.12, 0.75], [0.10, 0.48]
      ],
      corridor: [
        [0.09, 0.34], [0.28, 0.30], [0.72, 0.30], [0.91, 0.35],
        [0.93, 0.56], [0.90, 0.78], [0.70, 0.82], [0.30, 0.82],
        [0.10, 0.77], [0.07, 0.56]
      ],
      altar: [
        [0.24, 0.24], [0.50, 0.20], [0.76, 0.24], [0.88, 0.42],
        [0.89, 0.64], [0.76, 0.82], [0.50, 0.86], [0.24, 0.82],
        [0.11, 0.64], [0.12, 0.42]
      ],
      grotto: [
        [0.17, 0.27], [0.50, 0.23], [0.83, 0.27], [0.88, 0.54],
        [0.82, 0.81], [0.50, 0.85], [0.18, 0.81], [0.12, 0.54]
      ],
      // Qinglan ruined temple courtyard & main expedition plazas: avoids rear temple facade & bottom cliff edges
      courtyard: [
        [0.15, 0.27], [0.35, 0.23], [0.65, 0.23], [0.85, 0.28],
        [0.90, 0.52], [0.85, 0.78], [0.64, 0.85], [0.36, 0.85],
        [0.15, 0.78], [0.10, 0.52]
      ]
    };

    function getWalkablePolygon(bounds) {
      const b = bounds || getWorldBounds();
      const norm = STAGE_POLYGONS[b.archetype] || STAGE_POLYGONS.courtyard;
      return norm.map(([nx, ny]) => ({ x: nx * b.w, y: ny * b.h }));
    }

    function pointInPolygon(px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
          (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }

    function clampToWalkable(x, y, boundsOverride = null) {
      const b = boundsOverride || getWorldBounds();
      if (b.isViewportLocked) {
        const cx = clamp(x, 48, b.w - 48);
        const cy = clamp(y, 64, b.h - 64);
        return { x: cx, y: cy, hitBoundary: (cx !== x || cy !== y) };
      }
      const poly = getWalkablePolygon(b);
      if (pointInPolygon(x, y, poly)) {
        return { x, y, hitBoundary: false };
      }
      // Project outside point to nearest point on polygon boundary, nudged 1.5px toward polygon centroid
      let bestX = x, bestY = y, bestDistSq = Infinity;
      let cx = 0, cy = 0;
      for (let i = 0; i < poly.length; i++) { cx += poly[i].x; cy += poly[i].y; }
      cx /= poly.length; cy /= poly.length;

      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const c = poly[(i + 1) % poly.length];
        const abx = c.x - a.x, aby = c.y - a.y;
        const lenSq = abx * abx + aby * aby || 1;
        const t = clamp(((x - a.x) * abx + (y - a.y) * aby) / lenSq, 0, 1);
        const px = a.x + abx * t;
        const py = a.y + aby * t;
        const dx = x - px, dy = y - py;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = px;
          bestY = py;
        }
      }
      const toCx = cx - bestX, toCy = cy - bestY;
      const toLen = Math.hypot(toCx, toCy) || 1;
      return {
        x: bestX + (toCx / toLen) * 1.5,
        y: bestY + (toCy / toLen) * 1.5,
        hitBoundary: true
      };
    }

    // Solid prop/architecture obstacle colliders (elliptical isometric footprint)
    const SOLID_PROP_KINDS = new Set([
      "sword_remnant", "fire_brazier", "frost_crystal", "ward_pylon",
      "vanguard_banner", "elem_stele", "rough_jade", "stone_pillar", "sect_core",
      "sanctum_craft_wing", "sanctum_council_hall", "sanctum_friends_veranda",
      "sanctum_cauldron", "sanctum_anvil", "sanctum_jade_desk", "sanctum_gourd_mat",
      "sanctum_scripture_stand", "sanctum_sandtable", "sanctum_weapon_rack"
    ]);

    function getSolidObstacles() {
      const out = [];
      if (typeof arena === "undefined" || !arena || !Array.isArray(arena.props)) return out;
      for (const pr of arena.props) {
        if (!pr || pr.used) continue;
        if (pr.destructible && (pr.hp || 0) <= 0) continue;
        if (pr.kind === "sanctum_mountain_gate") {
          // Mountain Gate has two solid stone pillars flanking an open walkable central archway!
          out.push({ x: pr.x - 82, y: pr.y + 8, rx: 30, ry: 20, prop: pr });
          out.push({ x: pr.x + 82, y: pr.y + 8, rx: 30, ry: 20, prop: pr });
          continue;
        }
        if (SOLID_PROP_KINDS.has(pr.kind) || pr.solid) {
          const baseR = pr.colR || (
            pr.kind === "sanctum_craft_wing" || pr.kind === "sanctum_council_hall" ? 54
            : pr.kind === "sanctum_friends_veranda" ? 46
            : pr.kind.startsWith("sanctum_") ? 34
            : Math.max(22, (pr.r || 32) * 0.78)
          );
          out.push({ x: pr.x, y: pr.y + 8, rx: baseR, ry: baseR * 0.66, prop: pr });
        }
      }
      return out;
    }

    function resolveObstacleCollisions(x, y, actorR = 18, opts = {}) {
      if (opts && opts.ignoreSolid) return { x, y, hitProp: null };
      const obstacles = opts && opts.obstacles ? opts.obstacles : getSolidObstacles();
      let nx = x, ny = y;
      let hitProp = null;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const rx = ob.rx + actorR;
        const ry = ob.ry + actorR * 0.66;
        const dx = nx - ob.x;
        const dy = ny - ob.y;
        const ex = dx / rx;
        const ey = dy / ry;
        const dSq = ex * ex + ey * ey;
        if (dSq < 1.0) {
          hitProp = ob.prop || hitProp;
          if (dSq < 1e-6) {
            ny += ry;
          } else {
            const d = Math.sqrt(dSq);
            const push = (1.0 - d) / d;
            nx += dx * push;
            ny += dy * push;
          }
        }
      }
      return { x: nx, y: ny, hitProp };
    }

    // Y-axis perspective depth scaling (far smaller ~0.85x, near larger ~1.07x)
    function getDepthScale(worldY) {
      if (typeof arena !== "undefined" && arena && arena.cloudFlight && arena.cloudFlight.active) return 1.0;
      const b = getWorldBounds();
      const t = clamp((worldY - b.h * 0.20) / Math.max(1, b.h * 0.72), 0, 1);
      return 0.85 + t * 0.22;
    }

    // Strictly localized water reflection zones (ZERO ghostly double-images on dry stairs/grass/wood!)
    function getWaterZonesWorld() {
      const zones = [];
      if (typeof arena === "undefined" || !arena) return zones;
      if (arena.cloudFlight && arena.cloudFlight.active) return zones;
      const b = getWorldBounds();
      const isRainy = Boolean(
        (typeof swordRoom !== "undefined" && swordRoom.rainy) ||
        (!arena.sanctumMode && (arena.stageIdx === 0 || (typeof STAGES !== "undefined" && STAGES[arena.stageIdx]?.particleKind === "rain_mist")))
      );
      if (arena.sanctumMode) {
        // Central Spirit Eye Lotus Pond + SW Bamboo Brook
        zones.push({ x: b.w * 0.492, y: b.h * 0.515, rx: 215, ry: 116 });
        zones.push({ x: b.w * 0.305, y: b.h * 0.755, rx: 145, ry: 68 });
      } else if (arena.stageIdx === 2) {
        // Vol 3 Reflecting Cold Pool (`照影寒潭`)
        zones.push({ x: b.w * 0.51, y: b.h * 0.55, rx: 340, ry: 165 });
      } else if (isRainy) {
        // Vol 1 Qinglan Ruined Temple rainwater puddles (center flagstones + east wet hollow)
        zones.push({ x: b.w * 0.48, y: b.h * 0.57, rx: 255, ry: 112 });
        zones.push({ x: b.w * 0.65, y: b.h * 0.49, rx: 165, ry: 78 });
      }
      // Dynamic skill/room water pools & glossy ice pools always reflect!
      for (const wp of (arena.waterPools || [])) {
        if (zones.length >= 8) break;
        zones.push({ x: wp.x, y: wp.y, rx: (wp.r || 84) * 1.06, ry: (wp.r || 84) * 0.58 });
      }
      for (const fp of (arena.frostPools || [])) {
        if (zones.length >= 8) break;
        zones.push({ x: fp.x, y: fp.y, rx: (fp.r || 78) * 1.0, ry: (fp.r || 78) * 0.56 });
      }
      return zones.slice(0, 8);
    }

    const _waterUvBuf = new Float32Array(32);
    function getWaterZonesScreenUV(viewW, viewH, camMat3) {
      const worldZones = getWaterZonesWorld();
      const count = Math.min(8, worldZones.length);
      const sxScale = camMat3 ? camMat3[0] : 1;
      const syScale = camMat3 ? camMat3[4] : 1;
      const ox = camMat3 ? camMat3[6] : 0;
      const oy = camMat3 ? camMat3[7] : 0;
      const invW = 1 / Math.max(1, viewW);
      const invH = 1 / Math.max(1, viewH);
      for (let i = 0; i < count; i++) {
        const z = worldZones[i];
        const sx = sxScale * z.x + ox;
        const sy = syScale * z.y + oy;
        _waterUvBuf[i * 4 + 0] = sx * invW;
        _waterUvBuf[i * 4 + 1] = 1.0 - sy * invH; // WebGL FBO UV y=0 is bottom!
        _waterUvBuf[i * 4 + 2] = Math.max(0.01, (z.rx * sxScale) * invW);
        _waterUvBuf[i * 4 + 3] = Math.max(0.01, (z.ry * syScale) * invH);
      }
      return { buf: _waterUvBuf, count };
    }

    // Biome-tailored 1.14x foreground parallax occluders (pine/bamboo boughs, temple eaves, ice swords, charred rocks)
    function getForegroundOccluders(worldW, worldH) {
      if (typeof arena === "undefined" || !arena || (arena.cloudFlight && arena.cloudFlight.active)) return [];
      const w = worldW || getWorldBounds().w;
      const h = worldH || getWorldBounds().h;
      if (arena.sanctumMode) {
        return [
          { x: w * 0.10, y: h * 0.88, frame: 0, size: 320, flipX: false, parallax: 1.14 },
          { x: w * 0.90, y: h * 0.86, frame: 0, size: 310, flipX: true,  parallax: 1.14 },
          { x: w * 0.08, y: h * 0.22, frame: 1, size: 280, flipX: false, parallax: 1.12 },
          { x: w * 0.92, y: h * 0.22, frame: 1, size: 280, flipX: true,  parallax: 1.12 }
        ];
      }
      const stIdx = arena.stageIdx || 0;
      if (stIdx === 0) {
        return [
          { x: w * 0.11, y: h * 0.86, frame: 1, size: 310, flipX: false, parallax: 1.14 },
          { x: w * 0.89, y: h * 0.85, frame: 0, size: 300, flipX: true,  parallax: 1.14 },
          { x: w * 0.10, y: h * 0.23, frame: 0, size: 250, flipX: false, parallax: 1.11 }
        ];
      }
      if (stIdx === 2) {
        return [
          { x: w * 0.11, y: h * 0.86, frame: 2, size: 310, flipX: false, parallax: 1.14 },
          { x: w * 0.89, y: h * 0.86, frame: 2, size: 300, flipX: true,  parallax: 1.14 }
        ];
      }
      if (stIdx >= 3) {
        return [
          { x: w * 0.11, y: h * 0.87, frame: 3, size: 310, flipX: false, parallax: 1.14 },
          { x: w * 0.89, y: h * 0.86, frame: 3, size: 300, flipX: true,  parallax: 1.14 }
        ];
      }
      return [
        { x: w * 0.11, y: h * 0.86, frame: 0, size: 295, flipX: false, parallax: 1.14 },
        { x: w * 0.89, y: h * 0.85, frame: 1, size: 290, flipX: true,  parallax: 1.14 }
      ];
    }

    return {
      getWorldBounds,
      getWalkablePolygon,
      clampToWalkable,
      getSolidObstacles,
      resolveObstacleCollisions,
      getDepthScale,
      getWaterZonesWorld,
      getWaterZonesScreenUV,
      getForegroundOccluders
    };
  })();

  // Rig artwork is built offline. All poses read the same simulation clocks as combat.
  const actorMotion = (() => {
    const regions = {
    // BEGIN BAKED REGIONS
      heel: [1893, 1057, 66, 60, 58, 250],
      toe: [1822, 1057, 67, 67, 222, 250],
      ribbon: [1143, 1057, 149, 92, 15, 5],
      face: [972, 1057, 99, 97, 106, 2],
      breast: [345, 1057, 92, 110, 121, 46],
      coat: [408, 686, 179, 181, 76, 119],
      tail: [1855, 686, 171, 165, 9, 116],
      skirt: [1299, 686, 145, 175, 169, 111],
      call: [239, 1057, 102, 119, 187, 41],
      sleeve: [4, 1057, 149, 120, 28, 60],
      hair: [1254, 889, 150, 137, -6, 2],
      qing: [157, 1057, 78, 120, 73, 54],
      silk: [180, 686, 224, 190, 16, 127],
      flower: [374, 889, 98, 160, 122, 31],
      hand: [1504, 889, 131, 132, 5, 60],
      peiUpper: [1536, 686, 189, 171, -8, 5],
      peiLower: [4, 686, 172, 199, 32, 117],
      peiArm: [391, 424, 182, 220, 56, 57],
      luTop: [620, 889, 104, 157, 60, -1],
      luLower: [1516, 424, 154, 203, 36, 114],
      luArm: [4, 889, 189, 164, 18, 72],
      yanTop: [476, 889, 140, 160, 7, -4],
      yanLower: [1674, 424, 154, 203, 4, 114],
      yanArm: [197, 889, 173, 164, 2, 72],
      brush: [1002, 889, 89, 144, 212, 29],
      farLeg: [1075, 1057, 64, 97, 145, 130],
      haunch: [1729, 686, 122, 166, 158, 80],
      fore: [1819, 889, 104, 125, 9, 151],
      wolf: [1026, 686, 157, 177, 57, 28],
      near: [1448, 686, 84, 172, 103, 102],
      snout: [728, 889, 134, 152, 16, 40],
      golem: [1846, 4, 172, 272, 84, 4],
      rockFoot: [866, 889, 132, 148, 15, 141],
      right: [1187, 686, 108, 177, 180, 61],
      fist: [1832, 424, 124, 200, 17, 36],
      iron: [844, 4, 220, 292, 75, 2],
      gauntlet: [741, 1057, 64, 106, 91, 38],
      ironBlade: [890, 686, 132, 178, 4, 113],
      coil: [591, 686, 295, 181, 4, 115],
      cobra: [577, 424, 161, 217, 65, 17],
      fang: [1639, 889, 176, 126, 8, -1],
      leftFan: [171, 424, 106, 249, 16, 18],
      rightFan: [281, 424, 106, 249, 188, 18],
      portal: [606, 4, 234, 301, 24, 2],
      cloud: [1095, 889, 155, 139, 16, 67],
      blade: [1485, 1057, 333, 76, 0, 6],
      lance: [1408, 889, 92, 134, 122, 1],
      moon: [809, 1057, 159, 106, 84, 198],
      shade: [1617, 4, 225, 279, 13, 23],
      shadeHands: [441, 1057, 296, 109, -6, 70],
      haunt: [1296, 1057, 185, 89, 8, 55],
      thunder: [1068, 4, 276, 290, 13, -7],
      staff: [1517, 4, 96, 282, 168, 3],
      sentinel: [4, 424, 163, 258, 66, 28],
      wingL: [742, 424, 171, 214, -6, 4],
      wingR: [917, 424, 171, 214, 135, 4],
      roc: [1348, 4, 165, 286, 63, 5],
      titan: [176, 4, 426, 413, 5, 16],
      titanMask: [1259, 424, 253, 209, 63, 15],
      claw: [1092, 424, 163, 210, -8, 190],
      halberd: [4, 4, 168, 416, 265, 5],
    // END BAKED REGIONS
    };

    const mirrors = new Set(["actor_lu", "actor_yan", "enemy_wolf", "enemy_serpent"]);
    const flip = (key, left) => !!left !== mirrors.has(key);
    const available = () => !!IMG_CACHE.v3_actor_parts?.naturalWidth;
    const sat = value => Math.min(1, Math.max(0, value));
    const smooth = v => { v = sat(v); return v*v*(3-2*v); };
    const { sin, cos } = Math;

    // Transform local coordinates about an anatomical joint. The outer transform is
    // inherited by all children, e.g. a moving elbow carries the attached blade.
    function joint(x, y, angle, dx = 0, dy = 0, sx = 1, sy = 1) {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      if (angle) ctx.rotate(angle);
      if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
      ctx.translate(-x, -y);
    }

    function part(id, x = 0, y = 0, angle = 0, dx = 0, dy = 0, sx = 1, sy = 1) {
      const r = regions[id];
      joint(x, y, angle, dx, dy, sx, sy);
      ctx.drawImage(IMG_CACHE.v3_actor_parts, r[0], r[1], r[2], r[3], r[4], r[5], r[2], r[3]);
      ctx.restore();
    }

    function start(key, left, x, y, scale, ox, oy) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(flip(key, left) ? -scale : scale, scale);
      ctx.translate(-ox, -oy);
    }

    function lit(amount) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha *= amount;
    }

    // The on-field painting is 320 units tall. All joints, grips and feet
    // stay in that coordinate system; the outer mirror handles facing.
    const mix = (a,b,t) => a + (b-a)*t;
    const range = (t,a,b) => smooth((t-a)/(b-a));

    // Painted bones, pointing right. The moving arm needs an actual gripping
    // hand and elbow; the idle "sword fingers" stay in the opposite sleeve.
    // The paths are compiled once, never regenerated on an animation frame.
    const inks = new Map();
    function detail(path, color, border, width = 1.65) {
      let shape = inks.get(path);
      if (!shape) { shape = new Path2D(path); inks.set(path,shape); }
      ctx.fillStyle = color;
      ctx.fill(shape);
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = width;
        ctx.lineJoin = "round";
        ctx.stroke(shape);
      }
    }
    function bone(ax,ay,bx,by,length) {
      ctx.save();
      ctx.translate(ax,ay);
      ctx.rotate(Math.atan2(by-ay,bx-ax));
      ctx.scale(Math.hypot(bx-ax,by-ay)/length,1);
    }
    function leg(id,hipX,hipY,kneeX,kneeY,x,y,roll,reverse=false) {
      bone(hipX,hipY,kneeX,kneeY,85);
      detail("M-9 -18 Q42 -28 90 -15 L98 7 83 16 36 23 -8 18Z","#243546","#101d27");
      detail("M28 -13L77 -12 93 0 76 -6 31 -6Z","#647477");
      ctx.restore();
      bone(kneeX,kneeY,x,y,82);
      detail("M-6 -16 L24 -20 81 -12 89 6 61 15 16 17 -10 9Z","#162c37","#0c1523");
      detail("M-3 -11L26 -15 76 -6 37 -8 16 -3 -1 0Z","#6a8084");
      detail("M29 -19L40 -14 33 16 26 16 36 -12Z M55 -12L59 -12 48 15 44 15Z","#cfac64");
      ctx.restore();
      const origin=id==="heel"?110:245;
      part(id, origin,268,roll,x-origin,y-268,reverse ? -1.06 : 1.06,1.03);
    }
    function arm(sx,sy,angle,reach,sway,twoHanded=false) {
      // Solve two fixed-length bones. Both the wrist and blade use this
      // exact endpoint, including the moment the elbow straightens.
      const r = Math.max(32,Math.min(113,reach));
      const elbow = angle + Math.acos(Math.min(1,r/114)) * (twoHanded ? -1 : 1);
      const ex=sx+57*cos(elbow), ey=sy+57*sin(elbow);
      const wx=sx+r*cos(angle), wy=sy+r*sin(angle);
      // Silk hanging from the elbow swings independently of the vambrace.
      ctx.save();
      ctx.translate(ex,ey);
      ctx.rotate(sway);
      detail("M-15 -11 Q-25 21 -94 61 L-63 59 -82 80 Q-17 69 11 26 L18 3Z","#83aba9","#112734");
      detail("M-10 5 Q-30 41 -74 61 L-46 54 -71 72 Q-12 46 1 17Z","#f5f0da");
      detail("M13 3 Q6 50 -51 95 L-39 76 -83 86 Q-19 53 -3 21Z","#183e48","#101d27");
      detail("M9 20Q-6 47 -60 76L-29 65 -43 82 -22 61Z","#ebc579");
      ctx.restore();
      bone(sx,sy,ex,ey,57);
      detail("M-10 -13 Q2 -28 25 -21L57 -16 71 -6 65 25 23 26 -14 11Z",twoHanded?"#8cafa9":"#f0f1dd","#102334");
      detail("M-6 -6Q29 26 48 7L36 -3 63 9 61 25 22 24 -11 8Z","#789b99");
      detail("M-6 -10L30 -16 49 -8 29 -11Z","#fffde3");
      detail("M39 -19L48 -18 44 24 34 24Z","#143942");
      detail("M46 -18L49 -18 46 24 42 24Z","#dfb96f");
      ctx.restore();
      bone(ex,ey,wx,wy,57);
      detail("M-5 -13L14 -19 53 -12 53 11 4 17 -7 8Z","#102b35","#0a1523");
      detail("M3 -9L23 -14 51 -9 32 -4 12 7Z","#327679");
      detail("M9 -14L37 9 40 -12 45 -12 43 12 35 13 7 -7Z M21 -15L8 15 3 13 16 -15Z","#dbb76d");
      detail("M13 0L20 -10 26 -1 18 9Z","#ba3333","#ffe792",1.8);
      ctx.restore();
      return {x:wx,y:wy};
    }
    function grasp(x,y,tilt) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(tilt);
      detail("M-10 -7Q-3 -15 8 -12L14 -4 10 8 2 12 -10 7Z","#f4c195","#532f2b");
      detail("M-10 3L0 6 10 3 8 10 -2 11Z","#ba7656");
      detail("M-7 -4L0 -8 10 -6 8 -2 -1 -1 -8 4Z","#ffe3b3","#8c5136",1.2);
      ctx.restore();
    }

    // Local coordinates match the flying-sword path: tip +24, pommel -18.
    function blade(width, aura, edge) {
      if (!available()) return false;
      ctx.save();
      ctx.translate(-17.8, 0);
      ctx.scale(0.126, width/21);
      ctx.translate(0,-44);
      part("blade");
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = aura;
      ctx.lineCap = "round";
      ctx.globalAlpha *= 0.20;
      ctx.beginPath();
      ctx.moveTo(103,44);
      ctx.lineTo(321,44);
      ctx.lineWidth = 29;
      ctx.stroke();
      ctx.globalAlpha *= 2.7;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      return true;
    }

    // Choreography keys: normalized time, hip travel, hip sink, body pitch,
    // shoulder extension, arm angle, wrist reach, blade angle, foot spread,
    // rear heel lift, silk lag. Angles are radians in screen space.
    // The outgoing guard of each cut anticipates the next cut's leading foot.
    const strokes = {
      light1: [ // 斜月 · high outside line, diagonal slice, low guard
        [0,   -5,  6,-.08,-16,-.66, 65,-1.17,  3, 0,-.23],
        [.19, 22, 19, .36,  9, .04,111,-.25, 22, 5, .16],
        [.39, 33, 29, .47, 21, .49,109, .44, 31, 7, .47],
        [.65, 23, 23, .32, 14, .81, 79, .82, 24, 3, .33],
        [1,    6, 15, .13,  2, .91, 61, .57,  7, 0, .05]
      ],
      light2: [ // 双龙 · rising reverse stroke crossing the first diagonal
        [0,    6, 15, .13,  2, .91, 61, .57,  7, 0, .05],
        [.18, 16, 27, .30, 14, .42,106, .24, 15, 3, .35],
        [.36, 10,  1,-.13,  8,-.23,112,-.58,  5,18,-.07],
        [.59, -5, -4,-.26, -6,-.72, 98,-1.15,-6,29,-.32],
        [1,   -6,  7,-.11,-13,-.20, 67,-1.03,-5, 9,-.11]
      ],
      light3: [ // 剑轮 · pivot around the lead boot and sweep in depth
        [0,   -6,  7,-.11,-13,-.20, 67,-1.03, -5, 9,-.11],
        [.16,-17, 23,-.21,-29, .16, 64,-.42,-16,13,-.39],
        [.35, 28, 40, .32, 25, .12,112, .06, 22,19, .66],
        [.56, 35, 36, .48, 31, .69, 87, .29, 35,20, .88],
        [.76, 15, 18, .19,  5,1.12, 64,-.07, 14, 7, .56],
        [1,   -4,  4,-.11,-10,-.33, 63,-1.08, -5, 1,-.15]
      ],
      light4: [ // 青莲落星 · rise, drive through, planted low follow-through
        [0,   -8,  1,-.17, -8,-.82, 83,-1.95, -7, 9,-.27],
        [.13, 10,  7, .14,  8,-.61,104,-1.07, 11,14, .11],
        [.29, 35, 47, .64, 25, .21,113,-.07, 39,12, .53],
        [.43, 43, 68, .79, 26, .63,106, .36, 46, 7, .80],
        [.63, 36, 63, .66, 14, .77, 89, .43, 37, 5, .57],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      heavy: [ // 爆剑 · open hand, outrush, sink, retract
        [0,  -13, 22,-.25,-25, .55, 60,-.86, 18, 0,-.35],
        [.17,  8, 15, .25,  7, .06, 88,-.42, 24, 0, .12],
        [.29, 42, 30, .55, 28,-.06,113,-.12, 37, 9, .78],
        [.55, 35, 37, .46, 24, .05,109, .05, 37, 6, .44],
        [.78,  9, 16, .24,  5, .40, 82, .17, 12, 0, .18],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      counter: [ // 识破 · catch the attacking line before following through
        [0,   -7, 33,-.06, 19, .30, 81,-1.08, 22, 0,-.14],
        [.24,-15, 38,-.17, 10, .26, 70,-1.31, 30, 0,-.22],
        [.44, 36, 27, .49, 30,-.12,113,-.33, 31,11, .55],
        [.67, 27, 12, .14, 18,-.43, 99,-.64, 17,23, .46],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      evade: [ // 凝时 · lean back under the threat, then snap forward
        [0,  -11, 25,-.33,-10, .69, 77,-.54, 21, 6, .23],
        [.27, -6, 48,-.70,  9, .94,108,-.12, 27,26,-.13],
        [.64, 28, 48, .37,-17,1.35, 72,-.16, 10,49, .85],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      dodge: [
        [0,   -5, 18, .15, -7, .69, 57,-.55, 14, 0, .14],
        [.19, 28, 46, .87,-11,1.76, 85,-.43, 33,12, .79],
        [.57, 27, 39, .95,-15,2.30,101,-.09, 21,42, .88],
        [.82, 16, 29, .54,-10,1.71, 63,-.21, 18, 9, .55],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      hit: [
        [0,    0,  2,-.14,  0, .93, 62, .20,  0, 0,-.24],
        [.18,-27,  9,-.61,-24,1.57, 92, .05, 14, 4,-.63],
        [.47,-22, 28,-.24,-14,1.19, 84, .39, 22, 0,-.14],
        [.76, -8, 23, .20, -3, .76, 65, .17, 11, 0, .34],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ],
      plunge: [
        [0,   14, 17, .16, 11,-.52, 95,-1.49,  4,36,-.35],
        [.33, 10, 21, .42, 17, .23, 99, .23, 20,36, .38],
        [1,    0, 30, .57,  9,1.05,100,1.37, 25,17, .74]
      ],
      landing: [
        [0,   17, 62, .65, 24, .54, 92, .44, 41, 0, .67],
        [.18, 23, 73, .78, 26, .57, 93, .38, 45, 0, .73],
        [.46, 13, 49, .46,  6, .49, 83, .67, 27, 0, .35],
        [1,    0,  0,   0,  0, .89, 55, .29,  0, 0,   0]
      ]
    };

    function sample(keys, t) {
      let i=1;
      while (i+1<keys.length && t>keys[i][0]) i++;
      const a=keys[i-1], b=keys[i];
      const u=range(t,a[0],b[0]);
      const pose=[];
      for (let j=1;j<a.length;j++) pose.push(mix(a[j],b[j],u));
      return pose;
    }

    const gestures = new WeakMap();
    function trackAction(p,key) {
      let rec=gestures.get(p);
      const deflects=arena.parryCount || 0;
      const dodges=arena.witchCount || 0;
      if (!rec || rec.stage!==arena.stageEpoch || rec.key!==key) {
        rec={stage:arena.stageEpoch,key,deflects,dodges,move:"",frame:0,airStep:0,grip:null};
        gestures.set(p,rec);
      }
      const state=p.animState || "idle";
      const frame=p.animT || 0;
      const airStep=p.z>14 && p.slashCd>0 ? p.airComboStep || 0 : 0;
      // Movement may change the base idle/run animation mid-air. It must
      // never restart an airborne slash that is already in its recovery.
      const keepAir=airStep && airStep===rec.airStep && !["hit","dodge","knockdown"].includes(state);
      const newMove=!keepAir && (state!==rec.move || frame<rec.frame || airStep!==rec.airStep);
      if (newMove) {
        rec.entry=rec.grip;
        rec.mode=state;
        rec.contact=0;
        rec.left=p.facing<0;
        rec.aim=0;
        rec.airDuration=Math.max(0.04,p.slashCd||0.17);
        rec.arc=null;
        if (airStep || state.startsWith("light") || state==="heavy") {
          // Sample the emitted trajectory only at launch. Later sword echoes,
          // camera movement and pointer motion must not rotate a committed cut.
          const heading=bladeShow.aim;
          if(heading!==null){
            rec.left=cos(heading)<0;
            rec.aim=Math.atan2(sin(heading)*0.71,Math.abs(cos(heading)))*0.68;
          }
          const arcs=heading===null ? arena.bladeArcs || [] : [];
          for (let i=arcs.length-1;i>=0;i--) {
            const a=arcs[i];
            if (a.t>0.33 || Math.abs(a.x-p.x)>110 || Math.abs(a.y-p.y+(p.z||0))>120) continue;
            rec.arc=a;
            rec.left=cos(a.ang)<0;
            rec.aim=Math.atan2(sin(a.ang)*0.62,Math.abs(cos(a.ang)))*0.68;
            break;
          }
        }
      }
      if (state==="dodge" && deflects>rec.deflects) rec.mode="counter";
      else if (state==="dodge" && dodges>rec.dodges) rec.mode="evade";
      rec.deflects=deflects;
      rec.dodges=dodges;
      rec.airStep=airStep;
      rec.move=state;
      rec.frame=frame;
      return rec;
    }

    // Every grip is local to the solved wrist. Draw the hilt under the
    // knuckles and shorten only the projected blade during a horizontal turn.
    function summon(form,angle,progress,tint,giant,projection,opacity) {
      ctx.save();
      ctx.rotate(angle);
      ctx.globalAlpha *= opacity;
      ctx.scale(projection,1);
      if (form === "chakram") {
        ctx.translate(67+54*sin(progress*Math.PI), 0);
        ctx.rotate(9.3*progress);
        ctx.scale(0.92,0.92);
        ctx.translate(-166,-224);
        part("moon");
        part("moon",166,224,Math.PI);
      } else if (form === "spear") {
        ctx.fillStyle = "#284453";
        ctx.fillRect(-153,-5,340,10);
        ctx.fillStyle = "#bc8845";
        ctx.fillRect(-153,-4,340,7);
        ctx.fillStyle = "#ffe6aa";
        ctx.fillRect(-153,-3,340,2);
        for (const x of [-150,-143,-125,-112,102,109,129,148]) ctx.fillRect(x,-7,4,14);
        ctx.translate(153,0);
        ctx.rotate(Math.PI/2);
        ctx.scale(0.75,0.84);
        ctx.translate(-168,-109);
        part("lance");
      } else {
        ctx.translate(giant ? 76 : 62,0);
        ctx.scale(giant ? 6.1 : 5.0,giant ? 5.2 : 3.2);
        drawLuminousSword(0,0,0,giant?"gold":tint);
      }
      ctx.restore();
    }

    function hero(p, key, floor, time, hit, tint, mounted) {
      const rec=trackAction(p,key);
      const rm=isReducedMotionActive(), amount=rm?0.67:1;
      const flight=!!arena.cloudFlight?.active;
      const air=flight || mounted?0:sat((p.z||0)/25);
      const clash=arena.bladeClash;
      const down=rec.move==="knockdown";
      const airborne=!!(rec.airStep && air && !down && !clash && rec.move!=="hit" && rec.move!=="dodge");
      let state=airborne ? "light"+rec.airStep : rec.mode;
      let t=airborne ? sat(1-p.slashCd/rec.airDuration) : sat(rec.frame/(p.animDur||0.24));
      if (p.plunging && !down && rec.move!=="hit") {
        state="plunge";
        t=sat(1-(p.z||0)/112);
      } else if (clash) {
        state="counter";
        t=0.13+0.13*sat((clash.power||0)/100);
      } else if (!air && (state==="idle" || state==="run")) {
        const burst=arena.meteorBursts?.find(b=>b.r===175 && b.t<=0.49 && Math.hypot(b.x-p.x,b.y-p.y-8)<80);
        if (burst) { state="landing"; t=sat(burst.t/0.49); }
      }
      const step=state.startsWith("light") ? Number(state[5]) : 0;
      const heavy=arena.weaponPosture==="xuanzhong";
      const attack=step>0 || state==="heavy" || state==="counter" || state==="plunge" || state==="landing";
      const action=strokes[state];
      const sequence=game.customComboSeq;
      const custom=sequence?.enabled && step && !air ? sequence.slots[step-1] : null;
      const form=custom==="greatsword_cleave" ? "greatsword" : COMBO_SEQ_MODULES[custom]?.form || game.weaponForm || "sword";
      const planted=step===4 || state==="landing";
      const giant=form==="greatsword" || heavy || planted;
      const riposte=state==="counter";
      const side=clash ? clash.midX<p.x : attack && state!=="landing" ? rec.left : p.facing<0;
      const aim=step || state==="heavy" ? rec.aim : 0;
      const running=state==="run" && !air && !mounted && !flight;
      const phase=(p.bob||0)*1.21;
      const pace=running?sin(phase):0;
      const bob=rm?0:Math.abs(pace);
      const breath=rm || attack || down ? 0 : sin(time*2.7);
      // Gameplay hit-stop can begin on the very same frame as a strike.
      // Hold the contact pose through the stop, never a frame of wind-up.
      const contact=step===1?0.22:step===2?0.29:step===3?0.35:step===4?0.32:0.29;
      if (attack && !clash && !riposte && state!=="plunge" && state!=="landing") {
        if (arena.hitStop>0 && t<contact) rec.contact=contact;
        t=Math.max(t,rec.contact||0);
      }
      const reachBeat=state==="plunge" || clash?1:1-range(t,0.65,1);
      const pose=action ? sample(action,t) : [
        running?10:0, running?12-10*bob:0, running?0.36:0,0,0.89,55,0.29,0,0,0
      ];
      if (step || state==="heavy") {
        // The push-off leads the hip. Wrist and silk settle last. Neutralise
        // this offset at either end so cancelled attacks can keep their pose.
        const lead=sin(Math.PI*t)*(giant?0.11:0.075);
        const plantedFeet=sample(action,sat(t+lead));
        const follow=sample(action,sat(t-lead*0.60));
        pose[7]=plantedFeet[7];
        pose[8]=plantedFeet[8];
        pose[6]=follow[6];
        pose[9]=follow[9];
      }
      // Blend the end of a cancelled cut into the next entry. Keep force
      // immediate on impact, interruption and successful counter.
      if (rec.entry && (step || state==="heavy" || state==="idle" || running)) {
        const blend=range(airborne?t*rec.airDuration:rec.frame,0,0.055);
        if (blend<1 && !rec.contact) {
          for(let i=0;i<pose.length;i++) pose[i]=mix(rec.entry[i],pose[i],blend);
        }
      }
      rec.grip=pose;
      let [dx,sink,lean,turn,armAngle,reach,bladeAngle,spread,heelLift,lag]=pose;
      dx*=amount;
      lean*=amount;
      lag*=amount;
      const arcBeat=step===3 ? sin(Math.PI*range(t,0.08,0.83)) : 0;
      const up=air*sat((p.vz||0)/8);
      if (air && state!=="plunge") {
        // Pull up the leading knee on ascent; extend a landing boot as
        // vertical velocity becomes negative. Each air cut changes the tuck.
        lean+=(0.14-0.42*up)*air;
        spread-=air*(step===2?44:19);
        lag-=air*(0.15+0.25*up);
        if (step) {
          armAngle-=step===1?0.32:step===2?0.13:0;
          bladeAngle-=step===1?0.47:step===2?0.18:0;
        }
      }
      if (attack) {
        const focus=clash?sat(clash.power/100):0;
        if (clash) {
          dx+=focus*29;
          lean+=focus*0.31;
          armAngle=0.03+0.12*focus;
          bladeAngle=-1.2+0.55*focus;
          reach=76+32*focus;
        } else if (form==="spear" && state!=="plunge") {
          // The spear's first three beats are thrusts, with the fourth a sweep.
          const thrust=(step>=1 && step<=3) || (step!==4 && rec.arc?.form==="spear_thrust");
          if (thrust || step===1 || step===2) {
            const stab=range(t,0.07,0.23)*(1-range(t,0.48,0.82));
            armAngle=mix(armAngle,0.21+aim*0.40,stab);
            bladeAngle=mix(0.23,0.015,stab)+aim;
            reach=mix(reach,113,stab);
            dx+=stab*13;
            turn+=stab*9;
          } else bladeAngle+=aim;
        } else {
          armAngle+=aim*0.52;
          bladeAngle+=aim*0.85;
          if (step===3 && form==="sword") {
            // Foreshorten the reach while crossing the camera plane.
            const wrap=range(t,0.35,0.77)*(1-range(t,0.77,1));
            armAngle+=wrap*0.86;
            bladeAngle+=wrap*1.96;
            reach-=wrap*29;
          }
          if (form==="chakram") turn+=14*sin(t*Math.PI);
          else if (giant) {
            sink+=8*reachBeat;
            lean+=0.08*reachBeat;
          }
        }
      }
      if (heavy && !attack) { sink+=9; lean+=0.09; }
      if (mounted || flight) { spread*=0.32; sink*=0.50; }
      const power=attack?reachBeat*(0.52+0.48*range(t,0,0.18)):0;
      if (key!=="actor_player_battle") {
        companion(key,p.x,floor-bob*3,side,112,time,power,lean,pace,down,hit,false,{step,state,t,aim});
        return;
      }
      if (!available()) {
        drawSprite(key,p.x,floor-12,112,side,hit,1,1,1,lean*0.4,true);
        return;
      }
      start(key,side,p.x,floor,114/320,168,310);
      if (down) {
        ctx.translate(74,-80);
        joint(160,310,-1.2,0,0,0.88,0.87);
      }
      if (flight && p.barrelRollTimer>0 && !rm) {
        joint(164,145,Math.PI*2*(1-p.barrelRollTimer/0.46));
      }
      const rise=cos(phase);
      const tuck=state==="plunge"?0:air;
      const liftL=heelLift+(running ? 59*Math.max(0,rise):0)+tuck*(33+18*(1-up));
      const liftR=(running ? 53*Math.max(0,-rise):0)+tuck*(29+38*up+19*Number(step===2));
      const hx=running?175+75*pace:110-spread*0.80+air*13;
      const tx=running?176-78*pace:236+spread+air*12;
      const waistX=165+dx, waistY=129+sink;
      leg("heel",waistX-10,waistY, mix(hx,waistX,0.44)+liftL*0.28, 208+sink*0.47-liftL*0.46,
        hx,270-liftL,running?0.32:-liftL*0.008,running);
      leg("toe",waistX+7,waistY,mix(tx,waistX,0.33)+sink*0.53+liftR*0.58,201+sink*0.44-liftR*0.58,
        tx,266-liftR,0.31*Number(running)-0.38*tuck);
      const flow=0.21*Number(running) + lag*0.64 + 0.06*air;
      const billow=rm?0:0.035*sin(time*3.3+0.8);
      joint(164,127,0,dx,sink,1,Math.max(0.53,1-sink/194));
      part("coat",169,129,flow*0.39+billow,0,0,1.18);
      part("skirt",179,131,0.24*pace + flow*0.35 - 0.13*power - 0.26*arcBeat,0,0,1.02,1-0.18*tuck);
      part("tail",161,135,flow+billow-0.17*pace+0.31*arcBeat,0,-1,1.12,1-0.08*tuck);
      ctx.restore();

      // Upper body rotates around the belt. The back arm counterbalances the
      // leading shoulder and the near elbow is solved after torso rotation.
      joint(165,129,lean,dx,sink,1,1+breath*0.017);
      const handRaised=attack || state==="dodge" || state==="evade";
      const wristTilt=bladeAngle-lean;
      const projection=step===3 ? 0.44+0.56*Math.abs(cos((t-0.35)*Math.PI*2.6)) : 1;
      const loaded=(planted || riposte || form==="greatsword") && attack;
      const shoulderX=141+turn, shoulderY=76+6*arcBeat;
      const theta=armAngle-lean;
      const gripX=shoulderX+Math.min(113,reach)*cos(theta);
      const gripY=shoulderY+Math.min(113,reach)*sin(theta);
      if (loaded) {
        const ax=gripX-22*cos(wristTilt), ay=gripY-22*sin(wristTilt);
        const back=arm(195,75,Math.atan2(ay-75,ax-195),Math.hypot(ax-195,ay-75),0.08+lag*0.36,true);
        grasp(back.x,back.y,wristTilt);
      } else {
        const callTurn=handRaised ? -0.32-0.81*lag-0.34*arcBeat : -lean-0.20*pace-0.06*breath;
        part("call",201,70,callTurn,-turn*0.52,0,1+0.12*power);
      }
      const torsoScale=1.09-0.18*arcBeat-0.09*Math.abs(turn/31);
      part("breast",162,95,0,0,0,torsoScale,1.10);
      const neck=-0.67*lean+0.075*power+0.025*breath+aim*0.23;
      joint(171,55,neck);
      part("ribbon",146,22,0.09*breath+0.36*flow+0.11*pace-0.16*up,0,0,1+0.48*Math.abs(flow));
      part("face");
      ctx.restore();
      if (attack) {
        const wrist=arm(shoulderX,shoulderY,theta,reach,lag*0.69-lean*0.7+0.24);
        ctx.save();
        ctx.translate(wrist.x,wrist.y);
        const alpha=state==="plunge" || clash?1:1-range(t,0.76,1);
        if (!rm && step===2 && form==="sword" && !custom && !air && t<0.69) {
          // The paired projectiles have opposite diagonals. The second
          // spectral blade separates from the first as the wrist rolls.
          const twin=range(t,0.12,0.40);
          ctx.save();
          ctx.translate(29*twin,12*twin);
          summon("sword",aim-lean-0.49+1.19*twin,t,"gold",false,0.90,
            0.57*twin*(1-range(t,0.4,0.69)));
          ctx.restore();
        }
        summon(form,wristTilt,t,riposte?"gold":tint,giant,projection,alpha);
        ctx.restore();
        grasp(wrist.x,wrist.y,wristTilt);
      } else {
        const swing=state==="dodge" ? 0.41 : state==="evade" ? -0.54 : state==="hit" ? lag*0.82 : 0.29*pace;
        part("sleeve",141,75,swing+0.05*breath);
      }
      if (hit) {
        const flash=sat((p.hitFlash||0)/0.24);
        lit(rm ? 0.16 : 0.25+flash*0.42);
        part("breast",162,95,0,0,0,torsoScale,1.10);
        part("face",171,55,neck);
      }
      ctx.restore();
      if (flight && p.barrelRollTimer>0 && !rm) ctx.restore();
      if (down) ctx.restore();
      ctx.restore();
    }
    const people = { actor_shen: 114, actor_pei: 128, actor_lu: 106, actor_yan: 76 };
    const wardHistory = new WeakMap();
    function wardPose(npc, time) {
      if (npc.kind !== "npc_ward") return 0;
      if (!npc.rescued) {
        wardHistory.set(npc,time);
        return 1;
      }
      if (!wardHistory.has(npc) || isReducedMotionActive()) return 0;
      return 1-smooth((time-wardHistory.get(npc))/0.75);
    }
    function companion(key, x, y, left, size, time, cast = 0, lean = 0, pace = 0, down = false, hit = false, ward = 0, move = null) {
      if (!available() || !people[key]) {
        drawSprite(key, x, y - size*0.11, size, flip(key, left), hit, 1, 1, 1, 0, true);
        return;
      }
      const reverse = mirrors.has(key) ? -1 : 1;
      const t = time*2.6 + (move ? 0 : x*0.023);
      const motion = isReducedMotionActive() ? 0 : 1;
      const b = motion * sin(t);
      const float = motion * cos(t*0.74);
      const cx = people[key];
      start(key, left, x, y, size / 320, cx, 312);
      if (down) {
        ctx.translate(cx,312);
        ctx.rotate(-reverse*1.12);
        ctx.scale(0.85,0.76);
        ctx.translate(-cx,-312);
      }
      if (ward) {
        // The barrier is failing. Fold the skirt behind the knees, bring
        // both hands back and lower the chin into the shield instead of hovering.
        part("silk", 110, 307, 0.06*ward, -9*ward, 3*ward, 1+0.16*ward, 1-0.53*ward);
        joint(100, 155, (0.27 + b*0.055)*ward, -16*ward, (70 + b*3)*ward);
        part("qing");
        part("hair", 111, 52, 0.16*ward);
        part("flower", 143, 111, 0.42*ward+0.12*float, -15*ward, 8*ward, 1-0.18*ward, 1-0.1*ward);
        part("hand", 100, 109, -0.36*ward);
        ctx.restore();
        ctx.restore();
        return;
      }
      // The companion AI and second player send a decaying casting envelope,
      // while direct control supplies the real swing clock. Each performer
      // leads with a different joint, then catches up with the trailing robe.
      const phase = move?.t ?? (1-sat(cast));
      const snap = cast*range(phase,0.03,0.26);
      const release = snap*(1-range(phase,0.41,0.97));
      const follow = cast*range(phase,0.20,0.54);
      const returnCut = move?.step===2;
      const stamp = move?.step===4 || move?.state==="heavy";
      const brace = move?.state==="counter";
      const tilt = reverse*(lean*0.60 + 0.02*b + release*(key==="actor_pei"?0.21:0.08));
      const sway = 0.075*pace + 0.017*float + reverse*(0.06*release - 0.11*follow);
      const sink = Math.min(0.22,0.10*Math.abs(lean)+release*(stamp?0.13:0.045));
      joint(cx,310,0,0,0,1,1-sink);
      if (key === "actor_shen") {
        part("silk", cx, 309, sway);
        joint(cx, 155, tilt, -sway*130, 0, 1, 1+b*0.018);
        part("qing");
        part("hair",111,52,-tilt*0.65-0.07*follow,-2,1);
        // Raise the lotus first, then send the leaves off the palm.
        joint(141,91,-0.53*cast+0.78*follow+float*0.10,release*16,-12*cast,1+0.22*release);
        part("flower");
        if (cast>0.05) {
          ctx.save();
          ctx.translate(174+follow*37,62-release*28);
          ctx.globalAlpha*=cast;
          for (let i=-1;i<=1;i++) {
            ctx.save();
            ctx.rotate(i*0.61+phase*0.4);
            detail("M0 0 Q-9 -12 2 -27Q10 -11 0 0Z","#b7ffed","#65d4bd",1.5);
            ctx.restore();
          }
          ctx.restore();
        }
        ctx.restore();
        part("hand",91,81,0.10*b-0.62*release+0.28*follow);
        if (hit) { lit(0.44); part("qing"); part("hair",111,52,-tilt*0.65-0.07*follow,-2,1); }
      } else if (key === "actor_pei") {
        part("peiLower", cx, 309, sway);
        joint(cx, 132, tilt, -sway*166, 0, 1, 1+b*0.018);
        part("peiUpper");
        const sweep = returnCut ? 0.24*cast-1.73*snap : -1.84*cast+1.29*follow;
        const angle = (brace ? -1.41 : sweep) + 0.055*float + 0.18*pace + (move?.aim||0)*release*0.47;
        part("peiArm",103,83,angle,9*release,0,1+0.07*release,1+0.11*release);
        if (hit) { lit(0.48); part("peiUpper"); }
      } else if (key === "actor_lu") {
        part("luLower", cx, 309, sway);
        joint(cx, 129, tilt, -sway*178, 0, 1, 1+b*0.018);
        part("luTop");
        // The end of the horsetail whisk crosses the release point late.
        part("luArm",105,119,0.54*cast+0.48*release-0.90*follow+0.08*float,
          -release*23,-11*cast,1+0.21*release,1+0.18*follow);
        if (hit) { lit(0.56); part("luTop"); }
      } else {
        part("yanLower", cx, 309, sway);
        joint(cx, 129, tilt, -sway*178, 0, 1, 1+b*0.018);
        part("yanTop");
        // Yanchen lifts his seal vertically, drives it down, and locks.
        const press = 28*release - 42*(cast-snap);
        joint(cx,130,-0.13*cast+0.038*b,-25*release,press);
        part("yanArm");
        if (release>0.04) {
          ctx.save();
          ctx.translate(cx,112);
          ctx.rotate(0.78);
          ctx.globalAlpha*=release;
          ctx.strokeStyle="#ffe397";
          ctx.lineWidth=3;
          ctx.strokeRect(-19,-19,38,38);
          ctx.strokeRect(-26,-26,52,52);
          ctx.restore();
        }
        ctx.restore();
        if (hit) { lit(0.56); part("yanTop"); }
      }
      ctx.restore();
      ctx.restore();
      ctx.restore();
    }

    // Measure distance walked rather than elapsed wall time. A stopped, frozen
    // or distant wolf does not trot in place. No metadata goes into the save.
    const steps = new WeakMap();
    function stepPhase(e, time) {
      let prev = steps.get(e);
      if (!prev) {
        prev = { x:e.x, y:e.y, dist:0, last:time, stride:0 };
        steps.set(e,prev);
      }
      if (arena.paused || photoMode.active) return prev.stride;
      const distance = Math.hypot(e.x-prev.x, e.y-prev.y);
      if (distance < 24 && e.state === "chase") prev.dist += distance;
      if (distance > 0.15) prev.last = time;
      prev.x = e.x;
      prev.y = e.y;
      prev.stride = sin(prev.dist * (e.isBoss ? 0.093 : 0.131)) * (1-smooth((time-prev.last-0.04)/0.1));
      return prev.stride;
    }

    function wolf(e,wind,strike,pace,breathe,stun,flinch,flash,rm) {
      const stride=pace*0.42;
      const rake=e.perilous && !e.lowSweepWindup && !e.grabWindup;
      const rear=wind*(rake?1:0);
      const gather=wind-rear;
      const charge=e.state==="lunge" ? sat(1-e.timer/(e.lungeDur||0.30)) : 0;
      const leap=rm?0:sin(charge*Math.PI);
      const compress=stun*37+gather*32-rear*20;
      const shoulderX=20*wind-20*strike+15*flinch;
      const shoulderY=compress*0.52+2*breathe-8*Math.abs(pace)-22*leap;
      // The rear legs plant while the forequarters coil. Red attacks carry
      // the near claw high; the gold lunge lowers the muzzle to the ground.
      part("brush",226,139,0.18*breathe+0.47*gather-0.32*rear-0.51*strike+0.15*flinch,
        3*wind-7*leap,compress*0.37-15*leap);
      part("farLeg",180,140,stride+0.37*gather-0.33*strike,-5*leap,-11*leap);
      part("haunch",201,120,-stride*0.70-0.52*strike+wind*0.26,0,-10*leap);
      part("fore",91,176,-stride*0.83-0.12*wind+0.51*strike,shoulderX*0.5,
        Math.min(0,14*pace)-8*wind-18*leap);
      const pitch=-0.24*gather+0.29*rear+0.14*strike+0.13*flinch;
      joint(182,122,pitch,shoulderX,shoulderY);
      part("wolf");
      joint(100,118,0.13*gather+0.19*strike-0.06*breathe-0.35*stun+0.22*flinch,
        -15*strike+7*flinch,3*gather);
      const jaw=0.21*wind+0.48*strike+0.19*flinch;
      if (jaw>0.04) {
        joint(73,153,-jaw);
        detail("M77 145 Q70 194 33 190L59 174 58 157Z","#1a2736","#0c1825");
        detail("M45 185L49 170 55 180 59 167 64 174Z","#e7faff","#4c7b81");
        ctx.restore();
      }
      part("snout");
      if (wind>0.16) {
        ctx.save();
        ctx.globalAlpha*=wind;
        const ember=rake?"#ff7148":"#ffd873";
        detail("M45 140L76 123 58 143Z",ember,"#fff4db",2.3);
        ctx.restore();
      }
      if (flash) { lit(flash); part("snout"); }
      ctx.restore();
      ctx.restore();
      part("near",157,148,stride+0.67*strike-0.23*gather+1.12*rear-0.18*flinch,
        shoulderX*0.64-9*strike,Math.min(0,-10*pace)-22*leap-29*rear);
    }

    const articulated = new Set(["enemy_wolf","enemy_warden","enemy_serpent","enemy_puppet","enemy_trial_gate",
      "enemy_shadow","enemy_trial_heart","enemy_sentinel","enemy_roc_sky_general","enemy_trial_thunder"]);
    function enemy(e, floor, size, left, time) {
      const key = e.art;
      const hit = e.hitFlash > 0;
      const load=e.state==="windup"?sat(1-e.timer/(e.curWindupTotal||e.windupDur||1)):0;
      const recovery=e.state==="recover"?sat(1-e.timer/(e.recoverTotal||0.45)):1;
      const stagger=sat((e.flinchTimer || 0)/0.24);
      const parried=(e.counterOpening||0)>0 || (e.state==="recover" && e.recoverTotal===0.64);
      const wind=range(load,0,0.70)*(1-0.23*range(load,0.89,1));
      // An interrupted windup must not visually follow through into a hit.
      const strike=parried || stagger>0 ? 0 : e.state==="lunge" ? 1 : 1-range(recovery,0.10,0.84);
      const stun = Number(e.state === "stun");
      const rm = isReducedMotionActive();
      const pace = e.state === "chase" && !rm ? stepPhase(e, time) : 0;
      const breathe = rm ? 0 : sin(time*3.1 + (e.x + e.y)*0.01);
      if (!available() || !articulated.has(key)) {
        drawSprite(key, e.x, floor - size*0.09, size, flip(key, left), hit, 1, e.sx, e.sy, (left ? -1 : 1)*(0.15*strike-0.12*wind), true);
        return;
      }
      const flash=sat((e.hitFlash || 0)/0.14);
      const flinch=(rm?0.23:1)*Math.max(0.67*stagger,flash*flash)*(e.isBoss?0.76:1);
      const recoil=(left?1:-1)*4*flinch;
      const lift=sat((e.airborneZ||0)/53);
      const isWolf = key === "enemy_wolf";
      const scale = size / (isWolf ? 270 : 300);
      start(key, left, e.x+recoil, floor, scale, 150, isWolf ? 259 : 291);
      if (stun) joint(150,288,0,0,0,1,0.85);
      if (!isWolf && (flinch || lift)) {
        const kick=(mirrors.has(key)?1:-1)*(0.15*flinch+0.11*lift);
        joint(150,218,kick,0,-5*flinch);
      }
      if (isWolf) {
        wolf(e,wind,strike,pace,breathe,stun,flinch,flash*(rm?0.22:0.74),rm);
      } else if (key === "enemy_warden") {
        const sweep=e.lowSweepWindup;
        const crush=strike*(sweep?0.58:1);
        part("right",222,145,-0.78*wind-0.51*crush+0.22*pace+0.31*flinch,0,19*crush);
        joint(174,247,-0.115*wind+0.18*crush+0.024*breathe,0,0,1,1-0.12*crush);
        part("golem");
        part("fist",107,77,(sweep?0.57:1.95)*wind-(sweep?1.31:0.37)*strike+0.11*pace+0.29*flinch,
          -9*wind+24*strike,35*crush);
        if (hit) { lit(0.58*flash); part("golem"); }
        ctx.restore();
        part("rockFoot",137,184,pace*0.12+0.08*wind,-15*crush,-24*Math.max(0,pace));
      } else if (key === "enemy_serpent") {
        part("coil");
        joint(118,204,0.31*wind-0.32*strike+0.07*breathe+0.09*pace+0.13*flinch,0,0,1,1-0.13*wind);
        part("cobra");
        part("fang",143,57,-0.13*wind+0.46*strike-0.08*breathe+0.17*flinch,-15*strike);
        if (hit) { lit(0.6); part("cobra"); }
        ctx.restore();
      } else if (key === "enemy_puppet") {
        joint(158,260,0.08*pace-0.16*wind+0.20*strike-0.08*flinch);
        part("iron");
        joint(128,65,1.09*wind-1.07*strike+0.12*pace+0.24*flinch);
        part("gauntlet");
        part("ironBlade",110,137,0.71*wind-1.31*strike+0.10*breathe + 0.46*flinch);
        ctx.restore();
        if (hit) { lit(0.6); part("iron"); }
        ctx.restore();
      } else if (key === "enemy_sentinel") {
        part("staff", 225,134, 0.38*wind - 0.24*strike, 0, -14*wind);
        part("sentinel", 162, 268, -0.12*wind + 0.10*strike, 0, -11*wind - 6*breathe);
        part("cloud", 150,107, 0.31*wind - 0.29*strike + 0.11*breathe);
        if (hit) { lit(0.6); part("sentinel"); }
      } else if (key === "enemy_shadow" || key === "enemy_trial_heart") {
        part("shadeHands", 144,148, 0.19*breathe, 0, 10*breathe - 34*wind, 1+0.20*strike,1+0.36*wind);
        part("shade", 151,186, -0.19*wind + 0.16*strike,0,6*breathe);
        if (key === "enemy_trial_heart") part("haunt",160,99, -0.13*wind+0.11*strike,0,5*breathe);
        if (hit) { lit(0.6); part("shade"); }
      } else if (key === "enemy_roc_sky_general") {
        const flap = (rm ? 0 : 0.42*sin(time*9)) + 0.40*wind - 0.6*strike;
        part("wingL",142,135,flap);
        part("wingR",158,135,-flap);
        part("roc",150,155,0,0,flap*11);
        if (hit) { lit(0.6); part("roc"); }
      } else if (key === "enemy_trial_thunder") {
        part("thunder",150,150,0.22*breathe-0.45*wind+0.32*strike,0,0,1+wind*0.1,1+wind*0.1);
        if (hit) { lit(0.6); part("thunder"); }
      } else {
        part("leftFan", 68, 131, -0.28*wind + 0.08*breathe, -25*wind, 11*breathe - 30*wind);
        part("rightFan", 226, 142, 0.39*wind - 0.12*breathe, 24*wind, -15*breathe - 28*wind);
        part("portal", 162, 268, -0.15*wind + 0.11*strike, 0, -15*wind - 6*breathe);
        part("cloud", 150, 107, -0.14*breathe + 0.53*wind - 0.37*strike, 0, -21*wind);
        if (hit) { lit(0.6); part("portal"); }
      }
      if (!isWolf && (flinch || lift)) ctx.restore();
      if (stun) ctx.restore();
      ctx.restore();
    }
    // The seal, gauntlet and halberd sit on the three real target coordinates.
    // Shattering either arm removes that plate. The brow folds on collapse.
    function titan(e,y,time) {
      if (!available() || !e.titanParts) {
        drawSprite("boss_zhulong_titan", e.x, y, 385, false, e.hitFlash > 0);
        return;
      }
      const pulse = isReducedMotionActive() ? 0 : sin(time*2.2);
      const down = !!e.titanCollapsed;
      const rise = down ? 0 : e.state === "windup" ? smooth(1-e.timer/(e.curWindupTotal||1)) : 0;
      start("boss_zhulong_titan",false,e.x,y,385/440,220,220);
      if (down) joint(220,339,0,0,0,1,0.76);
      part("titan");
      part("titanMask",217,133,0.035*pulse,0,down ? 29 : pulse*5-7*rise);
      if (!e.titanParts.left_claw?.broken) part("claw",76,289,0.08*pulse + 0.31*rise,0,8*pulse-11*rise);
      if (!e.titanParts.right_halberd?.broken) part("halberd",355,281,0.033*pulse - 0.15*rise,0,-6*pulse-17*rise);
      if (e.hitFlash > 0) { lit(0.42); part("titan"); }
      if (down) ctx.restore();
      ctx.restore();
    }
    return { hero, companion, enemy, flip, blade, titan, wardPose };
  })();

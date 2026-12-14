  // Chenyuan V3 • Higher arts. All state below is ephemeral paint state. The
  // combat clock, damage, cooldowns and actual targeting remain with the simulation.
  const artsEffects = (() => {
    const pi = Math.PI;
    const tau = 2 * pi;
    const { sin, cos, atan2, hypot, abs, min, max, sqrt } = Math;
    const clip = v => max(0, min(1, v));
    const smooth = v => { const k = clip(v); return k * k * (3 - 2 * k); };
    const out = v => 1 - (1 - clip(v)) ** 3;
    const frac = v => v - Math.floor(v);
    const seed = n => frac(sin(n * 437.31 + 19.77) * 18341.75);
    const lerp = (a,b,t) => a + (b-a)*t;
    const ink = '#102332', gold = '#ffcf79', ivory = '#fff6d6', cyan = '#6cf4d8', violet = '#d7aeff';
    let width, height, simple, still, danger, clock = 0, previousTime = 0;
    let paint = {};
    const paths = new Map();

    function place(x,y,a=0,sx=1,sy=sx,alpha=1) {
      ctx.save();
      ctx.translate(x,y);
      if (a) ctx.rotate(a);
      ctx.scale(sx,sy);
      ctx.globalAlpha *= clip(alpha);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    }
    function shape(d, fill, stroke=null, lineWidth=1) {
      // Only fixed vector motifs use this cache, never animated coordinates.
      let p = paths.get(d);
      if (!p) { p = new Path2D(d); paths.set(d,p); }
      if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth=lineWidth; ctx.stroke(p); }
    }
    function paintPath(fill,stroke,sw=1) {
      if (fill) { ctx.fillStyle=fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=sw; ctx.stroke(); }
    }
    function ellipse(x,y,rx,ry,fill,stroke=null,sw=1,angle=0) {
      ctx.beginPath();ctx.ellipse(x,y,max(0,rx),max(0,ry),angle,0,tau);paintPath(fill,stroke,sw);
    }
    function stroke(x,y,u,v,color,sw=1) {
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);paintPath(null,color,sw);
    }
    function gradient(x0,y0,x1,y1,...colors) {
      const g=ctx.createLinearGradient(x0,y0,x1,y1);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function glint(x,y,r,color,alpha=1,angle=0) {
      if(r<.3||alpha<.02)return;
      place(x,y,angle,r,r,alpha);
      ctx.globalCompositeOperation='lighter';
      shape('M0 -1Q.04 -.1 .16 -.045L.62 0 .16 .045Q.04 .1 0 1Q-.04 .1 -.16 .045L-.62 0 -.16 -.045Q-.04 -.1 0 -1',color);
      ctx.restore();
    }
    function shard(x,y,r,a,color,alpha=1) {
      if (alpha<=.015 || r<.12)return;
      place(x,y,a,r,r,alpha);
      shape('M-.95 0Q-.28 -.46 1 0Q.14 .38 -.95 0',color);
      ctx.restore();
    }
    // A tapered ink wash between two moving points, with one bright bristle.
    function silk(x,y,u,v,bend,w,color,alpha=1) {
      const dist=hypot(u-x,v-y);
      if (dist<2||alpha<=.02||w<=0) return;
      place(x,y,atan2(v-y,u-x),1,1,alpha);
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.quadraticCurveTo(dist*.56,2*bend-w,dist,0);
      ctx.quadraticCurveTo(dist*.44,2*bend+w,0,0);
      paintPath(color);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(dist*.56,2*bend-w*1.29,dist,0);
      paintPath(null,ivory,min(1.4,w*.19));
      ctx.restore();
    }
    // Tip is at the origin. These are spectral weapons, separate from the hero's hand pose.
    function spiritBlade(x,y,angle,length,color,alpha=1,fat=1) {
      if (length<3||alpha<=.01)return;
      place(x,y,angle,length*.01,length*.01*fat,alpha);
      shape('M0 0L-17 -4 -70 -3 -79 0 -70 3 -17 4Z',color,ink,1.25);
      shape('M0 0L-17 -3 -71 -2 -66 0Z',ivory);
      shape('M-72 0L-65 -12 -74 -9 -79 -3 -95 -2 -99 0 -95 2 -79 3 -74 9 -65 12Z',gold,ink,1.15);
      if (!simple && length>=72) {
        shape('M-10 0L-23 2 -57 0 -23 -.5Z',ink);
        shape('M-69 0L-75 -4 -81 0 -75 4Z',color,ivory,.65);
        shape('M-82 -2L-85 2M-87 -2L-90 2',null,ink,.8);
      }
      ctx.restore();
    }
    function flower(x,y,r,color,n=8,alpha=1,rot=0) {
      if (r<1||alpha<.01)return;
      place(x,y,0,r,r*.58,alpha);
      ctx.rotate(rot);
      for(let k=0;k<n;k++) {
        ctx.rotate(tau/n);
        shape('M0 .02Q-.45 -.39 0 -1Q.45 -.39 0 .02',color,ivory,.012);
        shape('M0 0Q-.14 -.45 0 -.88Q.10 -.4 0 0',ivory);
      }
      ellipse(0,0,.20,.20,gold,ivory,.012);
      ctx.restore();
    }

    function flame(x,y,r,c,t,alpha=1) {
      place(x,y,0,r*(1+.1*sin(t)),r*(1+.16*sin(t*1.6)),alpha);
      shape('M0 0Q-.7 -.21 -.45 -.73L-.22 -.55Q-.3 -1.02 .14 -1.42Q.02 -.83 .39 -.65Q.33 -.99 .45 -1Q.76 -.28 0 0',c);
      shape('M0 0Q-.45 -.39 .05 -.93Q.03 -.51 .21 -.38Q.31 -.1 0 0',ivory);
      ctx.restore();
    }
    function floorBadge(x,y,sign,c,size=1) {
      place(x,y,0,size);
      shape('M-10 -14L9 -14 12 -10 11 13 -10 14 -12 11Z',ink,c,1.6);
      ctx.font='bold 16px KaiTi,STKaiti,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=ivory;ctx.fillText(sign,0,1);
      ctx.restore();
    }

    function lightning(x,y,u,v,color,age,energy=1,branches=true) {
      const d=hypot(u-x,v-y);
      if(d<3||age>=1)return;
      const n=still||simple?6:min(22,Math.ceil(d/26)+4);
      const pulse=still ? .6:1-age;
      const jitter=still?0:Math.floor(age*5);
      const points=[0];
      const band=min(d*.17,38)*(still ? .30:1);
      for(let i=1;i<n;i++) {
        const t=i/n;
        points.push((seed(i*11+Math.floor(x*.28)+jitter)-.5)*band*(1+.44*sin(t*pi)));
      }
      points.push(0);
      place(x,y,atan2(v-y,u-x),1,1,pulse*(danger ? .70:.96));
      ctx.globalCompositeOperation='lighter';
      ctx.beginPath();ctx.moveTo(0,0);
      for(let i=1;i<=n;i++)ctx.lineTo(i*d/n,points[i]);
      const a=ctx.globalAlpha;
      if (!simple) {
        ctx.globalAlpha=a*.18;
        paintPath(null,color,energy*13);
      }
      ctx.globalAlpha=a*.56;paintPath(null,color,energy*5);
      ctx.globalAlpha=a;paintPath(null,'#faf7ff',energy*1.67);
      if(branches&&!simple&&!still) {
        for(let i=1;i<n-2;i+=4) {
          const side=(i%8===1?-1:1);
          const start=i*d/n,h=points[i];
          ctx.beginPath();ctx.moveTo(start,h);
          ctx.lineTo(start+11,h+side*band*.71);
          ctx.lineTo(start+28,h+side*band*.6);
          ctx.lineTo(start+35,h+side*band*1.25);
          ctx.lineTo(start+60,h+side*band*1.62);
          paintPath(null,color,energy*1.26);
        }
      }
      ctx.restore();
    }

    function bolt(x,y,age,color='#e2b8ff') {
      const k=clip(age);
      if(k>=1)return;
      // A thunderhead gathers into a crooked descending trunk. The crooked
      // afterimage follows the strike point even if the victim moves away.
      const drift=(seed(x+y)-.5)*116;
      const strength=(arena.skyBolts.length>5 ? .62:1)*(danger ? .72:1);
      lightning(x+drift,-28,x,y,color,k,1.68*strength,arena.skyBolts.length<=6);
      glint(x,y-4,(still?32:92)*(1-k),color,strength,-.34);
      if(!still&&!simple&&arena.skyBolts.length<=6) {
        for(let i=0;i<5;i++){
          const a=i*tau/5+seed(x)*.8;
          const r=28+out(k)*(38+seed(i)*53);
          lightning(x,y,x+cos(a)*r,y+sin(a)*r*.52,color,k,.62,false);
          shard(x+cos(a)*r,y+sin(a)*r*.52-sin(k*pi)*29,10*(1-k),a,color,.76);
        }
      }
    }
    function thunderOrb(to) {
      const pulse=still ? .5:1-clip(to.tickCd/.55);
      const y=to.y-25+sin(clock*4)*3;
      place(to.x,y,0,1,1,min(1,to.life*4));
      drawPointLight(0,0,64,'rgba(168,108,255,.33)');
      for(let i=0;i<(simple?3:5);i++){
        const a=i*tau/(simple?3:5)+clock*1.65;
        const r=25-pulse*9;
        place(cos(a)*r,sin(a)*r,a,.88,.88);
        shape('M-3 -9L5 0 -4 9 -1 2 -5 -1Z',violet,ink,.85);
        ctx.restore();
      }
      floorBadge(0,0,'雷',violet,.93);
      glint(0,-11,9+pulse*20,'#e9d1ff');
      ctx.restore();
      stroke(to.x,y+14,to.x,to.y+4,'rgba(214,158,255,.55)',1);
    }

    // E • The four relics all span the same 0.62 collision ellipse. Only
    // their motifs and attack rhythms are stylised, never the effective reach.
    const sanctums={
      jade_seal:['#ffca66','#653816','镇'],
      soul_lamp:['#eaaff8','#442349','魂'],
      cloud_mirror:['#80ffe6','#124856','照'],
      frost_sword:['#96eaff','#123755','霜']
    };
    function domain(dm) {
      const [color,deep,mark]=sanctums[dm.relicId]||sanctums.frost_sword;
      const age=max(0,dm.maxLife-dm.life);
      const fade=min(1,dm.life*1.6);
      const rise=still?1:out(age/.52);
      const pulse=still ? .25:age<.35?0:clip(dm.tickCd/.52)**3;
      const r=dm.r;
      const overlap=arena.qimenArray?.active||arena.shanheDomain?.active;
      place(dm.x,dm.y,0,1,1,fade*(danger ? .53:overlap ? .72:.94));
      ellipse(0,0,r,.62*r,'rgba(3,16,29,.21)',color,1.35);
      place(0,0,0,1,.62,.26+.17*pulse);
      drawSprite('vfx_relic_dharma_wheel',0,0,r*2.14*rise,false,false,.84,1,1,-clock*.18);
      ctx.restore();

      if (dm.relicId==='cloud_mirror') {
        // Twin streams return from opposite banks. Their reflections move in reverse.
        for(const d of [-1,1]){
          place(0,0,0,d,d,rise);
          silk(-r*.91,-r*.18,r*.64,-r*.46,-43+sin(clock*2)*13,18,color,.43);
          silk(-r*.74,-r*.19,r*.32,-r*.57,-33,5,ivory,.58);
          if(!simple){
            const t=still ? .65:frac(clock*.42);
            glint(lerp(-r*.91,r*.64,t),lerp(-r*.18,-r*.46,t)-172*t*(1-t),22,color);
          }
          ctx.restore();
        }
      }
      const count=dm.relicId==='jade_seal'?4:8;
      for(let i=0;i<count;i++){
        const a=tau*i/count+pi/4+(dm.relicId==='soul_lamp'?clock*.31:0);
        const k=still?1:out((age-(i%4)*.045)/.42);
        const x=r*cos(a)*(.69+.31*k),y=r*.62*sin(a)*(.69+.31*k);
        const stagger=sin(clock*2.4+i*1.71);
        place(x,y,0,1,1,k);
        if(dm.relicId==='jade_seal') {
          const lift=still?0:119*(1-k)+pulse*4;
          ellipse(0,0,34,11,'rgba(20,12,4,.39)',gold);
          place(0,-lift,0,1,1);
          shape('M-25 0L-25 -19 -17 -22 -16 -59 -22 -64 -22 -71 22 -71 22 -64 16 -59 17 -22 25 -19 25 0 0 5Z',gradient(-25,0,25,0,deep,'#984827','#4d2418'),color,1.6);
          shape('M-25 -17L0 -12 25 -17M-17 -26L17 -26M-17 -58H17M-12 -73L0 -84 12 -73',null,gold,2);
          floorBadge(0,-40,'镇',color,.82);
          if(pulse>.05)glint(0,-3,40*pulse,color,.85,pi/2);
          ctx.restore();
        } else if(dm.relicId==='soul_lamp') {
          const lift=17+stagger*8;
          ellipse(0,0,12,4,'rgba(248,168,255,.34)');
          silk(0,0,0,-lift-20,7,5,color,.45);
          flame(0,-lift,22+7*pulse,color,clock*4+i,.91);
          shape('M-12 -14Q0 -9 12 -14L4 -4H-4Z',deep,gold,1);
        } else if(dm.relicId==='cloud_mirror') {
          place(0,-27+stagger*3,a+.6,1,1);
          shape('M-10 -24Q-32 -3 -3 27L9 20Q26 1 10 -20Z',gradient(-16,-18,12,15,'#15455b',color,deep),ivory,1.75);
          shape('M-12 6L8 -14M-10 12L4 -2',null,ivory);
          ctx.restore();
        } else {
          const lift=still?0:112*(1-k)+8*stagger;
          for(let d=-1;d<=1;d++){
            const len=(d===0?58:28)*(1+pulse*.46);
            place(d*7,0,d*.41,1,len/56,.78);
            shape('M0 2L-8 -29 0 -56 9 -31 6 -4Z',color,ivory,1.3);
            shape('M0 0V-54L-8 -29Z',deep);
            ctx.restore();
          }
          spiritBlade(0,-lift+2,pi/2,72,color,.95,1.24);
        }
        ctx.restore();
      }
      // Reserve the middle of the field for actors. The relic descends to
      // its upper edge; the stamp briefly grows with each actual damage tick.
      const y=-r*.53-34-(still?0:72*(1-rise));
      if(dm.relicId&&RELICS[dm.relicId])drawSprite(RELICS[dm.relicId].art,0,y,75+14*pulse,false,false,rise);
      floorBadge(0,-r*.57,mark,color,rise);
      if(!simple&&pulse>.05)for(const e of arena.enemies){
        if(hypot(e.x-dm.x,(e.y-dm.y)/.62)<dm.r+e.r)glint(e.x-dm.x,e.y-dm.y-28,28*pulse,color,pulse,.58);
      }
      ctx.restore();
    }

    function formation(stance) {
      const p=arena.player;
      const changed=stance!==paint.stance;
      if(changed){
        paint.changedAt=paint.stance?clock:-10;
        paint.stance=stance;
      }
      const u=clip((clock-paint.changedAt)/.61);
      const y=p.y-7-(p.z||0);
      if(!still&&u<1){
        for(let i=0;i<6;i++){
          const a=tau*i/6+u*.76;
          const r=45+out(u)*69;
          spiritBlade(p.x+cos(a)*r,y+sin(a)*r*.49,a,58,stance==='giant'?gold:cyan,1-u);
        }
      }
      if(stance!=='ring')return;
      place(p.x,p.y-6,0,1,.62,danger ? .47:.9);
      for(let i=0;i<3;i++){
        place(0,0,tau*i/3+clock*2.75);
        shape('M-78 -27Q-26 -119 56 -59Q-16 -97 -55 -37L-42 -39Z',
          gradient(-70,0,57,-36,'#6bffe7','rgba(69,204,221,.1)'),ivory,1.2);
        shape('M-57 -58Q-17 -90 36 -68M-71 -45Q-58 -71 -38 -78',null,'#69ffdb',1.7);
        ctx.restore();
      }
      ctx.restore();
    }
    function flight(sw,tint,isRing,alpha,scale) {
      if (sw.state==='strike' && sw.trail.length>=2 && !isRing) {
        const accent=tint==='gold'?gold:tint==='thunder'?violet:tint==='frost'?'#89deff':cyan;
        const older=sw.trail[max(0,sw.trail.length-6)];
        const angle=atan2(sw.y-older.y,sw.x-older.x);
        const a=clip((sw.timer||0)/max(.001,sw.maxStrikeT||.42));
        if (!still && !simple) {
          for(const d of [-1,1])silk(older.x,older.y,sw.x,sw.y,d*(9+8*a),4,accent,.68*alpha);
        }
        place(sw.x,sw.y,angle,scale,scale,alpha);
        shape('M18 0L3 -8 -13 -10 -6 -4 -19 -4 -8 1 -16 6 -6 5 -12 11 4 6Z',ink,accent,1.6);
        shape('M11 -1Q-4 -5 -13 -16L-6 -5M5 3Q-6 12 -15 13',null,gold,1.4);
        ellipse(6,-2,1.9,1.4,ivory);
        ctx.restore();
      }
      if(isRing){
        const theta=atan2((sw.y-arena.player.y+6)/.62,sw.x-arena.player.x);
        place(sw.x,sw.y,theta,1,1,alpha*.82);
        shape('M-6 -23Q23 -4 -6 24Q6 3 -6 -23',cyan,ivory,1.35);
        ctx.restore();
      }
    }
    function giant(gs) {
      const charging=gs.state==='hover'?clip(1-gs.timer/.58):0;
      const drop=gs.state==='slam';
      const shock=clip(gs.slamAlpha||0);
      const y=gs.y-gs.z-(still?0:charging*43);
      const color='#ffe491';
      place(gs.x,gs.y+12,0,1,1,danger ? .52:.91);
      if(drop||charging>0){
        for(let i=0;i<4;i++){
          const a=i*pi/2+pi*.25;
          const d=112-(still?0:charging*32);
          silk(d*cos(a),d*sin(a)*.62,0,0,8,7,color,.61);
        }
      }
      if(shock>0) {
        for(let k=0;k<(simple?4:10);k++){
          const a=tau*k/(simple?4:10);
          const r=still?45:127*out(1-shock);
          const h=still?0:sin(shock*pi)*(16+seed(k)*42);
          silk(0,0,cos(a)*r,sin(a)*r*.55,5,5,gold,shock);
          place(cos(a)*r,sin(a)*r*.55-h,a+shock,shock,shock);
          shape('M-14 -6L0 -11 9 -3 5 7 -11 4Z','#39495b',gold,1.7);
          ctx.restore();
        }
      }
      ctx.restore();
      if(!still&&drop){
        silk(gs.x,y,gs.x,y-230,0,40,color,.57);
        for(let d of [-1,1]) silk(gs.x+d*18,y-24,gs.x+d*51,y-217,d*9,7,ivory,.65);
      }
      place(gs.x,y,0,1,1,danger ? .65:.94);
      const wing=still ? .82:drop ? .52:1+charging*.42;
      for(let d of [-1,1]){
        place(0,-126,0,d*wing,1);
        for(let i=0;i<4;i++){
          place(20+i*7,-i*6,.21*i);
          shape('M0 0L37 -27 26 -6 7 6Z',i%2?'#176c6d':'#be8c42',ivory,1.2);
          ctx.restore();
        }
        ctx.restore();
      }
      shape('M0 17L-19 -33 -14 -113 0 -127 14 -113 19 -33Z',gradient(-12,0,15,0,'#6c461c',color,'#fffcec',gold),ivory,1.7);
      shape('M0 8L-10 -36 -7 -116 6 -116 10 -36Z','#105055',gold);
      shape('M-39 -139L0 -120 39 -139 29 -111 0 -101 -29 -111Z','#754724',gold,2.7);
      shape('M-7 -131L-5 -179 0 -192 5 -179 7 -131Z',ink,gold,2);
      shape('M0 -139L14 -119 0 -99 -14 -119Z',cyan,ivory,2.1);
      ctx.textAlign='center';ctx.font='bold 14px KaiTi,serif';ctx.fillStyle=color;
      ['巨','阙'].forEach((ch,i)=>ctx.fillText(ch,0,-70+i*23));
      glint(0,-118,18+charging*49,ivory,.82);
      ctx.restore();
    }

    function qimen(qa) {
      const id=qa.gate.id, c=qa.gate.color;
      const word={sheng:'生',jing_fire:'景',jing_thunder:'惊',si:'死'}[id];
      if(paint.qimen!==qa){
        paint.qimen=qa;
        paint.qimenBorn=clock;
        paint.qimenRadius=qa.r;
        paint.resonate=-10;
      }
      if(paint.qimenRadius!==qa.r){
        paint.resonate=clock;
        paint.qimenRadius=qa.r;
      }
      const t=clock-paint.qimenBorn;
      const wave=still?0:clip(1-(clock-paint.resonate)/.67);
      const rise=still?1:out(t/.62), r=qa.r;
      place(qa.x,qa.y,0,1,1,min(1,qa.life*2.1)*(danger ? .55:.92));
      place(0,0,0,1,.62);
      ellipse(0,0,r,r,'rgba(9,25,32,.27)',c,2);
      drawSprite('vfx_qimen_bagua_dial',0,0,r*2.11*rise,false,false,arena.domain ? .26:.55,1,1,-clock*.19);
      for(let i=0;i<8;i++) {
        const angle=(i+.5)*pi/4;
        const rr=r*(.77+.19*rise);
        place(cos(angle)*rr,sin(angle)*rr,angle+pi/2,r/172,r/172);
        shape('M-33 -9H33L26 8H-26Z',ink,c,1.6);
        for(let j=0;j<3;j++){
          const y=-5+j*5;
          if((i>>j)&1)stroke(-15,y,15,y,c,2.2);
          else {stroke(-16,y,-3,y,c,2.2);stroke(3,y,16,y,c,2.2);}
        }
        ctx.restore();
      }
      ctx.restore();
      // Each tactical gate has its own direction of flow and a different silhouette.
      for(let k=0;k<8;k++){
        const a=k*tau/8+pi/8;
        const sign=k%2?1:-1;
        const x=cos(a)*r*.79, y=sin(a)*r*.49;
        const unit=still ? .5:frac(clock*.52+k*.38);
        const pulse=sin(pi*unit);
        switch(id){
          case 'sheng': {
            flower(x,y,17*rise,c,6,.84,a);
            if(!simple) {
              const lift=unit*72;
              silk(x,y,x+cos(a)*18,y-lift,sign*8,3,c,pulse);
              shard(x+cos(a)*18,y-lift,8,a+unit,c,pulse);
            }
            break;
          }
          case 'jing_fire': {
            const h=rise*(19+15*pulse+24*wave);
            flame(x,y,h,c,clock*7+k);
            if(!simple)flame(x+10*sign,y+2,h*.54,gold,clock*4-k);
            break;
          }
          case 'jing_thunder': {
            const start=a+clock*1.15;
            const rr=r*(.8-.66*unit);
            const x0=cos(start)*rr,y0=sin(start)*rr*.62;
            silk(x0,y0,0,0,rr*.31,6,c,pulse);
            shard(x0,y0,14,start+1.2,c,pulse);
            if(k===0)glint(0,0,32+qa.tickCd*44,violet);
            break;
          }
          default:
            spiritBlade(x,y,pi*.5+sign*.25,(48+wave*31+9*pulse)*rise,'#ef5072',.94,1.22);
            silk(x,y,cos(a)*r*.32,sin(a)*r*.2,sign*7,5,c,.72);
        }
        if(wave>0) {
          const len=r*(1.45-wave*.8);
          silk(x,y,cos(a)*len,sin(a)*len*.62,17,13,c,wave);
        }
      }
      floorBadge(0,-r*.62-10,word,c,1.21*rise);
      ctx.restore();
    }

    function ultimate() {
      const left=arena.ultCineTimer||0;
      if(left<=0 || arena.titanClimbCine){
        paint.ult=null;
        return;
      }
      if(!paint.ult||paint.ult.left<left-.005){
        // The dual-bond cut-in and ordinary style ultimates use separate timers.
        // Sample their identity once, before combat can change the set of allies.
        const dual=left>1.55||document.getElementById('style-ult-cutin')?.classList.contains('dual-bond');
        const p=arena.player;
        const mate=dual?arena.activeAllies[arena.activeAllies.length-1]:null;
        paint.ult={left,arch:dual?'bond':detectPrimaryBuildArchetype(game),
          mate:mate?.color||cyan,x:p.x,y:p.y,duration:dual?1.65:1.55};
      }
      const event=paint.ult;
      event.left=left;
      const age=event.duration-left;
      const u=still ? .56:clip(age/event.duration);
      const open=out(u/.25),end=still?1:clip(left/.37);
      const center=getPlazaCenter(width,height);
      const x=event.arch==='bond'?event.x:center.x;
      const y=event.arch==='bond'?event.y:center.y;
      const extent=min(width*.39,height*.64);
      place(x,y,0,1,1,end*(danger ? .57:.91));
      // Two opposing strokes describe the opening. Perimeter remains transparent.
      if(!still && u<.40){
        for(let sign of [-1,1])silk(sign*extent,-sign*108,sign*extent*(1-open),0,-sign*61,19,gold,.78*(1-u/.40));
      }
      if(event.arch==='wanjian'){
        const count=simple?12:36;
        for(let i=0;i<count;i++){
          const a=pi*((i+.5)/count-.5);
          const wave=(i%6)*.185;
          const flight=still ? .18:clip((age-wave-.08)/.43);
          const t=out(flight);
          if(flight>=1)continue;
          const tx=cos(i*2.71)*(68+seed(i)*139), ty=sin(i*1.23)*106;
          const dx=sin(a)*extent*open, dy=-cos(a)*extent*.48-70;
          const px=lerp(dx,tx,t), py=lerp(dy,ty,t)-sin(t*pi)*41;
          const angle=atan2(ty-dy,tx-dx);
          const c=i%3?gold:cyan;
          const length=(61+seed(i)*51)*(1-flight*.64);
          if(flight>0&&!simple)silk(dx,dy,px,py,-sin(a)*53,7,c,.52*(1-flight));
          spiritBlade(px,py,angle,length,c,.87);
        }
        if(!still&&age>.91){
          const k=out((age-.91)/.38);
          spiritBlade(0,(k-1)*extent*.58,pi/2,extent*.66,gold,.96,1.32);
          if(k>.87)glint(0,0,171,ivory,.82,pi/2);
        }
      }else if(event.arch==='thunder'){
        for(let s of [-1,1]){
          place(0,0,0,s,1,.7);
          for(let j=0;j<3;j++) {
            const y0=-height*.31+31*j;
            silk(extent*1.38,y0-59,35+(1-open)*extent,y0+33,-38,51,'#382c59',.95);
            silk(extent*1.14,y0-43,70+(1-open)*extent,y0+39,-29,6,violet,.72);
          }
          ctx.restore();
        }
        for(let i=0;i<9;i++){
          const a=i*pi/4.5;
          const px=cos(a)*extent*.62*open,py=sin(a)*extent*.27;
          const k=still ? .33:frac((age+.085*i)/.83);
          const y0=-height*.27+24*cos(3*a);
          if(!simple && k<.62)lightning(px*.67,y0,px,py,violet,k/.62,1.44,false);
          floorBadge(px,py-15,'雷',violet,min(1,.42+1-k));
        }
      }else if(event.arch==='companion'){
        const arms=[arena.player,...arena.activeAllies].slice(0,3);
        const nodes=[];
        for(let i=0;i<3;i++){
          const a=tau*i/3-pi/2;
          const actor=arms[i];
          const px=actor?actor.x-x:cos(a)*236;
          const py=actor?actor.y-y:sin(a)*139;
          nodes.push([px,py]);
          flower(px,py+17,65*open,i===0?gold:cyan,7,.85,a+clock*.37);
          silk(px,py+17,0,0,44*sin(a),14,ivory,.74);
        }
        for(let i=0;i<3;i++){
          const [a,b]=nodes[i], [u0,v]=nodes[(i+1)%3];
          silk(a,b+17,u0,v+17,24,8,cyan,.81);
        }
        flower(0,0,open*(168+26*sin(clock*5)),cyan,12,.44,clock*.56);
        flower(0,0,open*91,ivory,8,.69,-clock*.53);
      }else{
        // Entwined gold and partner-coloured streams cross on the paired strike.
        for(const d of [-1,1]){
          const c=d<0?event.mate:gold;
          const rot=.45+d*.72+u*.7;
          const len=extent*.81*open;
          place(0,0,rot,d,1);
          for(let k=0;k<3;k++){
            const h=93+k*13;
            silk(-len,-h,0,0,-h*.72,16-k*4,c,.87);
            silk(0,0,len,h,h*.72,16-k*4,c,.87);
          }
          const lead=still ? .63:smooth(u/.79);
          spiritBlade((lead*2-1)*len,0,0,187,c,.96);
          ctx.restore();
        }
        glint(0,0,137*open,ivory,.74,pi*.3);
      }
      ctx.restore();
    }

    // 5 • An ink landscape assembled once, without frame-by-frame noise or
    // full-screen pixel filters. Broad brush washes leave a clear battle lane.
    let landscape;
    function sceneBrush() {
      if (landscape) return landscape;
      landscape=document.createElement('canvas');
      landscape.width=1440;
      landscape.height=288;
      const g=landscape.getContext('2d');
      const paper=g.createLinearGradient(0,0,0,288);
      paper.addColorStop(0,'rgba(255,231,175,0)');
      paper.addColorStop(.27,'#f7e4ba');
      paper.addColorStop(.79,'#d7d8b0');
      paper.addColorStop(1,'#93c4b6');
      g.fillStyle=paper;g.fillRect(0,0,1440,288);
      g.fillStyle='#df6441';g.beginPath();g.arc(1020,124,56,0,tau);g.fill();
      for(let layer=0;layer<3;layer++){
        const shade=['#7da8a0','#396e71','#164348'][layer];
        for(let i=0;i<17;i++){
          const x=i*98-45+seed(i+layer)*55;
          const peak=62+seed(i+layer*78)*67+layer*55;
          const y=peak+166;
          g.beginPath();g.moveTo(x-136,y);
          const outline=[];
          for(let k=-40;k<=40;k++){
            const a=k/40;
            const u=x+a*145+sin(k*.48)*3+layer*21*a*a;
            const v=peak+(y-peak)*sqrt(abs(a))+(seed(k+i*13+layer)*19);
            g.lineTo(u,v);
            outline.push([u,v]);
          }
          g.lineTo(x+100,310);g.lineTo(x-161,310);g.closePath();
          g.fillStyle=shade;g.fill();
          for(let k=4;k<78;k+=3){
            const [u,v]=outline[k];
            g.strokeStyle=k<40?'rgba(249,237,199,.19)':'rgba(3,29,41,.19)';
            g.lineWidth=.5+seed(k+i)*2.4;
            g.beginPath();g.moveTo(u,v);g.quadraticCurveTo(u+2,v+21,u+17,v+32+seed(k)*54);g.stroke();
          }
        }
        const haze=g.createLinearGradient(0,144+layer*29,0,279);
        haze.addColorStop(0,'rgba(251,233,191,0)');
        haze.addColorStop(1,'rgba(227,234,191,.86)');
        g.fillStyle=haze;g.fillRect(0,0,1440,288);
      }
      for(let i=0;i<10;i++){
        const u=275+97*seed(i),v=93+51*seed(i+62);
        g.strokeStyle='#203b3c';g.lineWidth=1.4;
        g.beginPath();g.moveTo(u-7,v-6);g.lineTo(u,v);g.lineTo(u+9,v-4);g.stroke();
      }
      g.globalCompositeOperation='destination-in';
      const blend=g.createLinearGradient(0,0,0,288);
      blend.addColorStop(0,'rgba(0,0,0,0)');
      blend.addColorStop(.27,'#000');blend.addColorStop(.78,'#000');
      blend.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=blend;g.fillRect(0,0,1440,288);
      return landscape;
    }
    function manuscript(sd) {
      if(sd?.active) {
        paint.paper=sd;
        paint.closeAt=null;
      } else if(paint.paper && paint.closeAt===null) {
        paint.closeAt=clock;
      }
      if (!paint.paper) return;
      const tail=paint.closeAt!==null;
      const close=tail?(still?1:clip((clock-paint.closeAt)/.77)):0;
      if(close>=1){paint.paper=null;return;}
      const sheet=paint.paper;
      const open=(still?1:out((sheet.maxLife-sheet.life)/.62))*(1-smooth((close-.26)/.74));
      const radius=width*.46*open;
      const center=width/2;
      const top=height*.098, bottom=height*.863;
      const inkOpacity=danger ? .43:.74;
      place(0,0,0,1,1,(1-close)*inkOpacity);
      ctx.beginPath();ctx.rect(center-radius,top,2*radius,bottom-top);ctx.clip();
      ctx.fillStyle='rgba(235,235,193,.13)';ctx.fillRect(0,top,width,bottom-top);
      ctx.drawImage(sceneBrush(),center-width*.46,top-height*.042,width*.92,height*.31);
      if(!simple){
        for(let i=0;i<12;i++){
          const y=bottom-height*.093+seed(i)*height*.085;
          const x=seed(i+15)*width*.74+width*.05;
          silk(x,y,x+150+seed(i+2)*260,y-5,-18+sin(clock+i)*6,6,'#82ccbb',.53);
        }
      }
      ctx.restore();

      for(const d of [-1,1]){
        place(center+d*radius,0,0,1,1,inkOpacity*(1-close));
        const bar=gradient(-11,0,11,0,'#56352b','#d7b26e','#fff6c5','#91602c','#522d23');
        ctx.fillStyle=bar;ctx.fillRect(-10,top,20,bottom-top);
        for(const y of [top,bottom]){
          ctx.fillStyle=ink;ctx.fillRect(-12,y-13,24,26);
          ctx.fillStyle=gold;ctx.fillRect(-14,y-8,28,4);ctx.fillRect(-14,y+5,28,3);
        }
        ctx.restore();
      }
      // A new seal starts at the struck position then binds into the poem.
      // The ninth stamp can already have cleared the live domain this frame.
      const row=height*.304;
      const step=min(width*.053,60);
      const target=arena.player;
      for(let i=0;i<9;i++){
        const m=sheet.mantras[i];
        const amount=still?1:m?smooth(m.t/.55):1;
        const x0=center+(i-4)*step*open;
        const y0=row-abs(i-4)*3;
        const px=m?lerp(m.x,x0,amount):x0;
        const py=m?lerp(m.y,y0,amount)-sin(amount*pi)*57:y0;
        const x=lerp(px,target.x,smooth(close*1.8));
        const y=lerp(py,target.y-8,smooth(close*1.8));
        const shine=m?min(1,.52+amount):.21;
        place(x,y,(i%2-0.5)*.12,min(1,step/43)*(m?1.22-.22*amount:.74),min(1,step/43),
          shine*(1-close)*open*(danger ? .63:1));
        shape('M-15 -17L11 -18 16 -11 16 13 10 18 -15 16Z',m?'#ad3723':'#194346',ivory,1.6);
        ctx.strokeStyle=m?'#fcc577':'#d0c08f';ctx.lineWidth=1;ctx.strokeRect(-11,-14,23,28);
        ctx.font='bold 20px KaiTi,STKaiti,serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle=ivory;ctx.fillText(m?.ch||NINE_MANTRAS[i],0,1);
        ctx.restore();
      }
      if(tail){
        const t=out(close*2.1);
        const x=target.x,y=target.y-16;
        for(const d of [-1,1]){
          silk(x,y,x+width*.64*t*d,y-height*.32*t*d,17*d,51,'#102c33',1-close);
          silk(x,y,x+width*.62*t*d,y-height*.32*t*d,-4*d,9,gold,1-close);
        }
        if(!simple)for(let i=0;i<29;i++){
          const a=seed(i)*tau;
          const r=(78+seed(i+67)*396)*t;
          shard(x+r*cos(a),y+r*sin(a)*.53,4+seed(i+41)*19,a,i%2?ink:gold,1-close);
        }
      }
    }

    function mountWing(near,t) {
      const k=near?1:-1;
      const wingbeat=sin(t)*.53;
      place(7,2,(near ? .35:-.28)+wingbeat,1,near ? .84:-.87,near ? .96:.84);
      for(let i=0;i<8;i++){
        const len=1-i*.057;
        place(-i*1.1,i,1.02-i*.17,len,1);
        shape('M-8 -4Q-56 -28 -98 -8Q-68 -5 -41 4Q-18 11 -8 -4',
          i%2?'#197b87':'#329f9c','#b9fff1',.91);
        shape('M-89 -10L-24 -3 -53 -9Z',ivory);
        ctx.restore();
      }
      shape('M22 3Q-8 -29 -57 -4Q-34 -2 -20 13L-11 8 3 13Z','#0f4c65',gold,1.5);
      for(let i=0;i<4;i++)shard(-13-i*9,3-i*1.2,6,-.33*k,gold);
      ctx.restore();
    }
    function quadruped(white,t,moving) {
      const fur=white?'#c6eef6':'#12585b', rim=white?'#87d3ff':'#e9aa4d';
      const low=white?'#4c8399':'#092631';
      const bright=white?'#fffbee':'#66c7bd';
      for(let i=0;i<4;i++){
        const sway=sin(t+i*.7);
        silk(-25,0,-89+i*5,-21+i*7+sway*10,14*sin(t*.47+i),14,i%2?fur:bright,.89);
      }
      function leg(front,back) {
        const phase=t+(front?pi:0)+(back?pi:0);
        const stride=moving?sin(phase):.04;
        const lift=moving?max(0,cos(phase)):0;
        place(front?28:-26,0,.40*stride+(front?-.2:.27),front?1:-1,1);
        shape('M-14 -5L8 -3 9 7 2 20 -7 17 -11 9Z',back?low:fur,ink,1.7);
        place(-1,15,-.65*lift+.11);
        shape('M-6 0L5 -1 3 13 12 19 2 21 -6 17Z',back?low:fur,ink,1.6);
        shape('M-6 11L6 12 12 19 0 21 -7 18Z',low,rim,1.6);
        stroke(-6,4,4,5,gold,2.3);
        ctx.restore();ctx.restore();
      }
      leg(true,true);leg(false,true);
      shape('M-40 3Q-44 -18 -21 -19Q6 -12 18 -22L33 -42 49 -35Q51 -2 32 13Q9 9 -13 6Q-32 22 -40 3',
        gradient(-14,-25,4,14,bright,fur,low),ink,2.1);
      shape('M-29 -16Q2 -7 19 -26L13 6 -3 19 -27 4Z','#982f24',gold,1.8);
      shape('M-22 -5L-5 10 13 -8 -4 3Z',gold);
      leg(false,false);leg(true,false);
      place(35,-30,sin(t)*.055);
      for(const d of [-1,1]){
        place(d*6,-6,d*.19);
        shape('M6 -9L-10 -24 -5 -35 -14 -27 -29 -43 -27 -32 -19 -21 -32 -23 -5 -12 -3 1Z',
          rim,ink,1.2);
        ctx.restore();
      }
      shape('M-3 -21Q-17 -16 -37 -12L-20 -6 -38 1 -26 2 -40 15 -22 11 -26 22 -11 16 -5 28 10 11 15 -7Z',
        fur,ink,2.2);
      shape('M-2 -19L-25 -26 -13 -12 -5 -8Z',fur,rim);
      shape('M-4 -17L12 -20 22 -13 23 -9 39 -3 34 6 17 10 0 2 -9 6Z',fur,ink,2);
      shape('M1 4Q0 25 -16 40L0 33 2 42 21 7Z',bright,low,1.54);
      shape('M9 -13L16 -7 23 -10 15 -4Z',ink);
      ellipse(17,-8,2,1.5,gold);
      shape('M29 -4L40 -3 35 4 30 3Z',low);
      shape('M1 -18Q8 -8 14 -6L19 4M-18 -6L-6 -12 -14 -1 -27 5',null,gold,1.43);
      if(!white)flame(-14,10,16,'#f48132',t);
      ctx.restore();
    }
    function mount(p,ms,lift) {
      if(ms!==paint.mount){paint.mount=ms;paint.mountUntil=clock+.56;}
      if(hypot((paint.lastX??p.x)-p.x,(paint.lastY??p.y)-p.y)>.5)paint.mountUntil=clock+.09;
      paint.lastX=p.x;paint.lastY=p.y;
      const moving=!still&&clock<paint.mountUntil;
      const vigor=still?0:clip(1-(8-(arena.mountCd||0))/.55);
      const speed=clock*(moving?13:3.7);
      const y=p.y-lift+(moving?sin(speed*2)*2.4:0);
      const flying=ms.mountId==='qingluan';
      const white=ms.mountId==='baize';
      const c=MYTHIC_MOUNTS[ms.mountId]?.color||gold;
      place(p.x,y,flying?-.07*p.facing:0,p.facing<0?-1:1,1);
      if(vigor>.01) {
        for(let i=0;i<5;i++){
          const offset=i*12-33;
          silk(-6,offset*.52,-188*vigor-25,offset,12*sin(speed+i),8,c,vigor*.82);
        }
      }
      if(flying) {
        for(let i=-2;i<=2;i++) {
          const tx=-126-14*cos(i);
          const ty=i*15+11*sin(clock*4+i);
          silk(-8,-1,tx,ty,-17+i*4,12,i%2?cyan:'#268bad',.86);
          shard(tx+3,ty,14,.18,gold,.91);
        }
        mountWing(false,clock*7);
        shape('M-60 4Q-32 -17 14 -11Q34 -10 44 -33Q39 -49 23 -50Q50 -62 62 -41L78 -37 58 -31Q44 14 14 17Q-29 22 -60 4',
          gradient(0,-45,3,12,'#a7ffdd','#137987','#204860'),ink,2);
        shape('M54 -41L78 -37 57 -33Z',gold);
        shape('M52 -50Q19 -75 -19 -53L23 -56 13 -50 42 -45Z',cyan,ivory,1.21);
        ellipse(52,-41,2.1,2,ink,ivory);
        mountWing(true,clock*7);
      }else{
        quadruped(white,speed,moving);
        for (let i=0;i<(simple?3:7);i++) {
          const phase=still ? .44:frac(clock*1.6+i*.21);
          const x=26-i*13-31*phase;
          if(white) {
            shard(x,31-12*phase,8,-1.18,'#aeeaff',1-phase);
          }else{
            flame(x,34+sin(i)*3,6+(1-phase)*(moving?27:9),'#fc762c',speed+i,.78);
          }
        }
      }
      ctx.restore();
    }

    function astral(p,af,lift) {
      const age=af.maxLife-af.life;
      const rise=still?1:out(age/.68);
      const fade=clip(af.life/.77);
      const dark=af.mode==='demonic';
      const tint=af.color;
      const x=p.x-p.facing*48;
      const y=p.y-lift+25;
      const size=min(414,height*.48);
      const clash=arena.titanDualClash;
      const a=clash?clip(clash.t):0;
      const time=still?0:clock;
      const active=typeof p.animState==='string' && /light|heavy|air|slash/.test(p.animState);
      const swing=active&&!still&&p.animDur>0?sin(clip(p.animT/p.animDur)*pi):0;
      const ceiling=size*(.6+.38*rise);
      const h=ceiling*(.76+.24*fade);
      place(x,y,0,p.facing<0?-1:1,1,fade*rise*(danger ? .46:.83));
      drawPointLight(0,-h*.55,h*.72,dark?'rgba(255,56,89,.34)':'rgba(255,218,128,.32)');
      // Martial pennants of the celestial court and torn infernal plumes.
      for(const d of [-1,1]){
        for(let i=0;i<(simple?3:6);i++){
          const theta=pi/2+d*(.29+.22*i+.09*sin(time+i));
          const len=h*(.72-.064*i);
          const dx=h*.28*d;
          const u=dx+cos(theta+pi)*len,v=-h*.38+sin(theta+pi)*len;
          if(dark) {
            silk(dx,-h*.31,u,v,-49*d,27,tint,.71);
            flame(u,v,29,tint,time*2+i,.78);
          }else{
            spiritBlade(u,v,theta+pi,len,gold,.81,1.2);
            silk(dx,-h*.38,u-d*23,v+44,-41*d,8,ivory,.48);
          }
        }
      }
      drawSprite(af.art,0,-h*.49+sin(time*2.1)*5,h,false,false,.85);
      const hand=h*.22, shoulder=-h*.44;
      if(clash){
        const u=(clash.midX-x)*p.facing,v=clash.midY-31-y;
        silk(hand,shoulder,u,v,-27,31,tint,.96);
        spiritBlade(u,v,atan2(v-shoulder,u-hand),max(76,hypot(v-shoulder,u-hand)),tint,1,1.46);
        glint(u,v,74+90*a,ivory,.93,.32);
        if(!simple)for(let j=0;j<9;j++){
          const b=seed(j)*tau;
          const r=still?66:frac(clock*2+j/9)*166;
          shard(u+cos(b)*r,v+sin(b)*r,23,b,tint,.76);
        }
      }else{
        const angle=-1.26+1.59*swing;
        const reach=h*.64;
        const sx=hand+cos(angle)*reach, sy=shoulder+sin(angle)*reach;
        spiritBlade(sx,sy,angle,reach*1.28,tint,.95,1.54);
        if(swing>.09)silk(hand,shoulder-reach,sx,sy,-67,31,tint,swing*.78);
      }
      for(let d of [-1,1])silk(0,-55,h*.48*d,-16+sin(time*2+d)*18,30*d,16,tint,.48);
      ctx.restore();
    }

    // 4 • Project the two bodies from the hero, then use their live echo timer.
    function clones(p,sq,lift) {
      const birth=still?1:out((sq.maxLife-sq.life)/.46);
      const fade=clip(sq.life/.61);
      const reach=birth*fade;
      if(sq!==paint.clones || !sq.swapUsed) {
        paint.swaps=sq.swapCount;
        paint.clones=sq;
        paint.cross=null;
      }
      if(sq.swapCount!==paint.swaps) {
        paint.swaps=sq.swapCount;
        const foe=arena.enemies.find(e=>e.hp>0&&!e.isTreasure);
        paint.cross={x:foe?.x??p.x,y:foe?.y??p.y,start:clock};
      }
      for(let i=0;i<sq.clones.length;i++) {
        const cl=sq.clones[i];
        const sign=i===0?-1:1;
        const c=cl.color;
        const x=lerp(p.x,cl.x,reach), y=lerp(p.y-lift,cl.y,reach);
        const pulse=clip(cl.lungeT/.24);
        const side=cl.facing<0?-1:1;
        const fromX=p.x,fromY=p.y-26-lift;
        silk(fromX,fromY,x,y-26,sign*(19+12*sin(clock*3)),6,c,.58*reach);
        place(x,y,0,1,1,reach*(danger ? .65:.94));
        if(i===0)flower(0,23,35+11*pulse,cyan,8,.66,clock*.55);
        else{
          for(let j=0;j<4;j++){
            const a=clock*1.83+j*pi/2;
            const endX=cos(a)*37, endY=22+sin(a)*18;
            lightning(endX,endY,0,12,violet,.30,.55,false);
          }
        }
        drawSprite(cl.art,0,-17,102,side<0,false,.78);
        if(!still&&pulse>.02){
          drawSprite(cl.art,-side*pulse*28,-17,100,side<0,false,.28*pulse);
          silk(-side*48,-31,side*(49+69*pulse),-47,-19*sign,14,c,pulse);
          glint(side*68,-30,49*pulse,c);
        }
        if(!simple) {
          for(let j=0;j<4;j++){
            const t=still ? .55:frac(clock+j*.25);
            shard(sign*(28+12*t),16-t*87,7,-1,c,sin(pi*t));
          }
        }
        ctx.restore();
      }
      if(paint.cross&&!still){
        const k=clip((clock-paint.cross.start)/.64);
        if(k===1){paint.cross=null;return;}
        const {x,y}=paint.cross;
        for(const d of [-1,1]){
          const r=out(k*2)*210;
          const c=d===1?cyan:violet;
          silk(x-r,y-d*r*.57,x+r,y+d*r*.57,0,19,c,1-k);
          spiritBlade(x+r,y+d*r*.57,d*.52,86,c,1-k);
        }
      }
    }

    // 6 • Gold mooring links propagate to living targets, the deck's paired
    // batteries animate alongside the twelve actual volleys, then the keel fires.
    function goldChain(x,y,u,v,progress,alpha) {
      const length=hypot(u-x,v-y);
      if(length<1||alpha<.02)return;
      place(x,y,atan2(v-y,u-x),1,1,alpha);
      const n=min(simple?10:25,Math.ceil(length/17));
      const dx=length/n;
      const dip=sin(progress*pi)*17;
      for(let k=0;k<n*progress;k++){
        const z=(k+.5)/n;
        const cy=dip*sin(pi*z);
        const ry=k%2===0?4.3:1.6;
        ellipse(z*length,cy,dx*.58,ry,null,ink,3.7);
        ellipse(z*length,cy,dx*.58,ry,null,k%2===0?gold:ivory,1.7);
      }
      glint(progress*length,0,24,gold,.8,pi/2);
      ctx.restore();
    }
    function warship(ws) {
      const t=ws.t;
      const inK=still?1:out(t/.35);
      const outK=clip((ws.dur-t)/.37);
      const tx=ws.targetX, ty=ws.targetY-12;
      const x=still?width*.74:ws.shipX, y=still?height*.19:ws.shipY+7;
      const deck=min(1.06,width/1340);
      const mx=x+36*deck,my=y+67*deck;
      const opacity=danger ? .63:.92;
      const lock=still?1:out(t/.36);
      const charge=smooth((t-.64)/.88);
      for(const enemy of ws.chains){
        if(!enemy||enemy.hp<=0)continue;
        goldChain(x,y+45,enemy.x,enemy.y-8,lock,outK*opacity*.83);
      }
      if(!still){
        const period=ws.dur/15;
        for(let i=max(0,ws.discipleVolleys-3);i<ws.discipleVolleys;i++){
          const k=clip((t-(i+1)*period)/.43);
          if(k>=1)continue;
          const u=tx+cos(i*2.4)*107;
          const v=ty+sin(i*2.4)*54;
          const sx=x+(i%2?1:-1)*84;
          const sy=y+35;
          const c=i%2?cyan:gold;
          const fly=smooth(k);
          const px=lerp(sx,u,fly);
          const py=lerp(sy,v,fly)-sin(pi*fly)*78;
          silk(sx,sy,px,py,-22,8,c,(1-k)*opacity);
          spiritBlade(px,py,atan2(v-sy-cos(pi*fly)*179,u-sx),86,c,opacity);
        }
      }
      if(!ws.cannonFired&&charge>.03) {
        // Lens apertures on both flanks feed the keel crystal before ignition.
        for(const d of [-1,1]){
          const sx=mx+98*d*deck, sy=my-24*deck;
          const k=still?.8:charge;
          silk(sx,sy,mx,my,-19*d,7,cyan,k*opacity);
          glint(sx,sy,21*k,ivory,opacity);
          if(!still&&!simple){
            const f=frac(t*2.7);
            glint(lerp(sx,mx,f),lerp(sy,my,f)-76*d*f*(1-f),14*k,ivory);
          }
        }
        stroke(mx,my,tx,ty,'rgba(118,244,233,.52)',1.4);
        glint(tx,ty,charge*44,cyan,.72);
      }
      if(ws.cannonFired){
        const f=clip((t-1.55)/.91);
        const a=1-f;
        const dist=hypot(tx-mx,ty-my);
        if(dist>1&&a>.02){
          place(mx,my,atan2(ty-my,tx-mx),1,1,a*opacity);
          const half=still?13:16+31*a;
          const g=gradient(0,-half,0,half,'rgba(76,229,255,0)',cyan,ivory,cyan,'rgba(76,229,255,0)');
          ctx.fillStyle=g;ctx.fillRect(0,-half,dist,half*2);
          stroke(0,0,dist,0,'#ffffff',5);
          for(const d of [-1,1])silk(0,0,dist,0,d*half*.74,5,gold,.81);
          ctx.restore();
          glint(tx,ty,156*a,ivory,.91,.19);
          for(let i=0;i<(simple?4:12);i++){
            const dir=i*tau/(simple?4:12);
            const r=still?54:out(f)*174;
            const u=tx+cos(dir)*r,v=ty+sin(dir)*r*.54;
            silk(tx,ty,u,v,-20,7,gold,a*.77);
            shard(u,v-18,14,dir,cyan,a);
          }
        }
      }
      place(x,y,0,deck,deck,opacity*inK*outK);
      // Far-facing sails stretch on bronze ribs, the trailing streamers bend in the wind.
      for(let i=0;i<3;i++){
        const px=-54+i*46;
        place(px,-3,0,.72+i*.078,1);
        const h=30+i*5;
        silk(0,-43,-148,-h-15*sin(clock*4+i),sin(clock*3+i)*11,8,i%2?gold:cyan,.72);
        shape('M-5 -8L-5 -91Q-45 -78 -46 -24Z','#e9cc84',ink,1.8);
        shape('M-5 -70L-31 -63M-5 -55L-38 -51M-5 -40L-43 -36',null,'#86602c',1.3);
        stroke(-4,-98,-4,-8,ink,3);
        ctx.restore();
      }
      drawSprite('warship_lingxiao_ark',0,0,288,false,false,1);
      shape('M-91 33L-65 48 4 62 72 56 125 17Q70 50 7 43Z','#123747',gold,2);
      for(let i=0;i<12;i++){
        const px=-72+i*13;
        const py=43+sin(i/11*pi)*9;
        ellipse(px,py,3.8,4.5,i<ws.discipleVolleys?cyan:ink,gold,1.17);
      }
      place(36,67,0,1,1);
      shape('M-21 -14L0 16 21 -14 9 -8 0 -20 -9 -8Z','#266278',gold,2.2);
      glint(0,0,13+charge*42,cyan,outK);
      ctx.restore();ctx.restore();
    }

    function field(w,h,time,reduced,degradation) {
      width=w;height=h;
      still=reduced;
      simple=still||degradation>0||arena.enemies.length>10;
      danger=arena.enemies.some(e=>e.state==='windup');
      if(paint.epoch!==arena.stageEpoch||paint.game!==game||paint.reduced!==still){
        paint={game,epoch:arena.stageEpoch,reduced:still};
        previousTime=time;
        clock=0;
      }
      if(!still&&!arena.paused&&!photoMode.active){
        clock+=min(.05,max(0,time-previousTime));
      }
      previousTime=time;
      if(!game)return;
      manuscript(arena.shanheDomain);
      if(arena.domain)domain(arena.domain);
      if(arena.qimenArray?.active)qimen(arena.qimenArray);
      formation(SWORD_STANCES[arena.stanceIdx].id);
      ultimate();
      if(arena.warshipStrike?.active)warship(arena.warshipStrike);
    }
    return { field, flight, giant, bolt, lightning, thunderOrb, mount, astral, clones };
  })();

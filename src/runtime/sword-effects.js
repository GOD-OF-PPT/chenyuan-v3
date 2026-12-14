  // All event coordinates are world coordinates. The simulation owns damage,
  // stun, targeting and cooldowns. This layer owns only short-lived paint.
  const bladeShow = (() => {
    const TAU = Math.PI*2, ice="#68f9eb", sun="#ffd580", glaze="#fff9d1", ember="#ff7742";
    const clip=v=>Math.max(0,Math.min(1,v)), ease=t=>1-(1-clip(t))**3;
    const events=[], names=["斜月","双龙","剑轮","青莲落星"], stage=["壹","贰","叁","肆"];
    const life={walk:.48,swing:.33,aspect:.67,volley:.5,burst:.51,hit:.22,break:.59,
      hurt:.43,leap:.42,land:.55,dash:.32,blink:.36,slow:1.14,parry:.57,finish:.57};
    let epoch=-1, time=0, lastSwing=null, lastSeal=null, lastSound=-1, recent=new WeakMap();
    const keyed=Object.create(null);
    function reset() {
      events.length=0;epoch=arena.stageEpoch;lastSwing=lastSeal=null;
      recent=new WeakMap();lastSound=-1;
      for(const k of Object.keys(keyed)) {delete keyed[k].node.dataset.struck;delete keyed[k];}
      const strip=document.getElementById("blade-cue");
      if(strip)strip.hidden=true;
    }
    function step(dt) {
      if(epoch!==arena.stageEpoch)reset();
      if(arena.paused || cutscene.active) return;
      time+=dt;
      for(let i=events.length-1;i>=0;i--) {
        const e=events[i];
        e.t=(time-e.born)/e.life;
        if(e.t>=1) events.splice(i,1);
      }
    }
    function pulse(act) {
      const id={swordBlink:"blink",pet:"pet",tagSwitch:"tag"}[act] || act;
      const b=document.getElementById("orb-"+id);
      if(!b)return;
      b.dataset.struck="1";
      keyed[id]={node:b,until:time+.145};
    }
    function emit(kind,data={}) {
      if(epoch!==arena.stageEpoch) reset();
      const p=arena.player;
      const e={...data,kind,t:0,born:time,life:life[kind]||.38};
      e.angle=Number.isFinite(data.angle)?data.angle:(p.facing<0?Math.PI:0);
      e.x=Number.isFinite(data.x)?data.x:p.x;
      e.y=Number.isFinite(data.y)?data.y:p.y;
      e.step=Math.max(0,Math.min(3,Math.floor(data.step||0)));
      e.reach=Math.max(50,Math.min(305,Number(data.reach)||126));
      e.col=(/^#[0-9a-f]{6}$/i.test(data.color)?data.color:null) || (e.air?"#80ccff":e.heavy||e.step===3?sun:arena.stageElement==="thunder"?"#c39cff":ice);
      if (kind==="swing") {
        e.life=Math.max(.24,Math.min(.59,(data.duration||.22)*(e.heavy?1.42:1.19)));
        if(e.step===3)e.life=Math.max(e.life,.43);
        e.link=Math.max(.05,(p.comboWindow||0)-BLADE_RESPONSE.respite);
        e.follow=!!(e.heavy && !p.comboWindow);
        lastSwing=e;
      }
      if (["aspect","parry","slow","break","finish","volley","land","blink"].includes(kind) || (kind==="swing" && e.follow)) {
        const high=["parry","slow","finish"].includes(kind);
        if(high || !lastSeal || time-lastSeal.born>.36 || lastSeal.kind==="break")lastSeal=e;
      }
      if (kind==="dash"||kind==="blink") {
        e.endX=Number.isFinite(data.endX)?data.endX:p.x;
        e.endY=Number.isFinite(data.endY)?data.endY:p.y;
      }
      if (events.length>=48) {
        const small=events.findIndex(item=>item.kind==="hit");
        events.splice(Math.max(small,0),1);
      }
      events.push(e);
      return e;
    }
    function hit(target,angle,damage,crit,heavy,execute) {
      const previous=recent.get(target);
      if(previous && time-previous.born<.065 && !execute) {
        previous.force=Math.min(1.6,previous.force+.14);
        return;
      }
      const r=Math.max(8,Math.min(40,(target.r||30)*.45));
      const col=execute?"#ff5536":crit?sun:heavy?"#fff4cc":ice;
      const force=execute?1.6:heavy?1.19:crit?.98:.72;
      const e=emit(execute?"finish":"hit",{x:target.x-Math.cos(angle)*r,y:target.y-9-(target.airborneZ||0)-Math.sin(angle)*r*.61,angle,force,col,damage});
      e.col=col;
      recent.set(target,e);
      if (!isReducedMotionActive() && (execute||heavy) && !arena.bladeClash && !arena.titanClimbCine) {
        const impulse=execute?7:3.1;
        arena.camKickX=Math.max(-9,Math.min(9,(arena.camKickX||0)+Math.cos(angle)*impulse));
        arena.camKickY=Math.max(-6,Math.min(6,(arena.camKickY||0)+Math.sin(angle)*impulse*.54));
      }
      if(time-lastSound>.083 && !heavy && !crit && lastSwing && time-lastSwing.born<.115) {
        lastSound=time; Sound.swordContact(target.x,!!(target.wardHp||target.frontShieldHp||target.isDummy),lastSwing.step);
      }
    }
    // Flat ink underpainting, coloured wash, a sharp core and fine split hairs.
    function fill(points,col) {
      ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
      for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
      ctx.closePath();ctx.fill();
    }
    function line(x,y,x2,y2,c,w=1) {
      ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    }
    function glint(x,y,r,col,alpha=1) {
      if(r<.2)return;
      ctx.save();ctx.globalCompositeOperation="lighter";ctx.globalAlpha*=alpha;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,"#fffdfa");g.addColorStop(.15,col);g.addColorStop(.52,col+"45");g.addColorStop(1,col+"00");
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
    }
    function spear(length,w,col,heel=0) {
      if(length<=1)return;
      fill([[heel-4,0],[length*.38,-w],[length,0],[length*.19,w*.58]],col);
      fill([[heel,0],[length*.33,-w*.35],[length,0],[length*.24,w*.22]],"#ffffed");
    }
    function taper(trace,lo,hi,width,col,alpha=1,dry=0) {
      if (hi-lo<.002 || width<=.02 || alpha<=0) return;
      const points=[], edges=[];
      const samples=Math.ceil((hi-lo)*26)+4;
      for(let i=0;i<=samples;i++){
        const f=i/samples, u=lo+f*(hi-lo);
        const [x,y]=trace(u), [x2,y2]=trace(u+.002);
        const a=Math.atan2(y2-y,x2-x);
        const v=width*Math.sin(Math.PI*f)**.68*(.56+.65*f)*(1+dry*Math.sin(i*3.42));
        points.push([x-Math.sin(a)*v,y+Math.cos(a)*v]);
        edges.push([x+Math.sin(a)*v,y-Math.cos(a)*v]);
      }
      ctx.save();ctx.globalAlpha*=clip(alpha);
      fill(points.concat(edges.reverse()),col);ctx.restore();
    }
    function ribbon(trace,t,col,w=13,rm=false,detail=true) {
      const head=rm?.95:ease(.11+1.55*t);
      const tail=rm?0:clip(t*1.27-.27)**1.8;
      const fade=clip(1.4-t*1.46);
      const point=trace(head);
      taper(trace,tail,head,w*1.2,"#052a40",.59*fade,.19);
      if(detail) {
        ctx.save();ctx.globalCompositeOperation="lighter";
        taper(trace,tail,head,w*1.75,col,.11*fade,.07);
        ctx.restore();
      }
      taper(trace,tail,head,w*.77,col,.79*fade,.12);
      taper(trace,tail+.007,head,w*.28,"#fdfff3",fade);
      if(detail) {
        for(let i=0;i<3;i++){
          const a=i===1?-1:1,ratio=(1+i*.35)*a;
          const edge=u=>{
            const v=trace(u),q=trace(u+.002),theta=Math.atan2(q[1]-v[1],q[0]-v[0]);
            const offset=w*ratio*Math.sin(u*Math.PI+.2);
            return [v[0]-Math.sin(theta)*offset,v[1]+Math.cos(theta)*offset];
          };
          taper(edge,tail+.024*i,head-.02*i,1.3-i*.22,i===1?glaze:col,fade*.88,.35);
        }
        glint(point[0],point[1],w*2.1,col,.72*fade);
      }
    }
    function leaf(x,y,angle,size,col) {
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(5,-5,14,0);ctx.quadraticCurveTo(6,4,0,0);ctx.fillStyle=col;ctx.fill();
      line(0,0,11,0,"#ffffffac",.65);ctx.restore();
    }
    function spray(x,y,angle,t,col,power,count,rm) {
      if(rm)return;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      for(let i=0;i<count;i++) {
        const seed=Math.sin(64.19*i+2.3), theta=seed*1.13+(i%4===0?Math.PI:0);
        const dist=(10+((i*29)%83))*power*ease(t);
        const dx=Math.cos(theta)*dist,dy=Math.sin(theta)*dist*.73+32*t*t;
        const tip=(1-t)*(4+(i*17)%28)*power;
        line(dx,dy,dx-Math.cos(theta)*tip,dy-Math.sin(theta)*tip*.76,i%3?col:"#fffefa",.6+(i%4)*.59);
      }
      ctx.restore();
    }
    function bloom(x,y,t,col,r,rm) {
      ctx.save();ctx.translate(x,y);ctx.scale(1,.52);ctx.rotate(.32);
      for(let i=0;i<8;i++) {
        ctx.rotate(Math.PI/4); const v=r*(i%2?.83:1)*(rm?.9:ease(t*1.6));
        ctx.save();ctx.globalAlpha*=.44*(1-t);
        fill([[10,0],[v*.48,-v*.17],[v*.8,-v*.12],[v,0],[v*.64,v*.18]],i%2?col:"#d1ffe8");
        ctx.restore();
        ctx.beginPath();ctx.moveTo(6,0);ctx.bezierCurveTo(v*.5,-v*.25,v*.83,-v*.22,v,0);
        ctx.quadraticCurveTo(v*.63,v*.36,6,0);ctx.lineWidth=1.8;ctx.strokeStyle=i%2?col:glaze;ctx.stroke();
      }
      ctx.restore();
    }
    function wave(e,t,rm,detail) {
      const r=e.reach, col=e.col,step=e.step;
      const sx=e.x,sy=e.y-6;
      const ac=Math.cos(e.angle),as=Math.sin(e.angle);
      const point=(f,l,h=0)=>[sx+ac*f-as*l,sy+(as*f+ac*l)*.71-h];
      const spin=(u,k=0)=>point(r*Math.cos(u),r*Math.sin(u),k);
      const trail=(fn,size,tint=col,delay=0)=>{
        if(t>=delay)ribbon(fn,(t-delay)/(1-delay),tint,size,rm,detail);
      };
      // Early cuts face the aimed target. The final arc closes behind the player.
      if(e.move==="诛邪" || e.move==="裂穹") {
        trail(u=>point(u*r,0,0),22,ember);
        trail(u=>point(u*r,0,20-40*u),11,glaze,.09);
        return;
      }
      if (e.follow && !e.air) {
        if(step===0) {
          trail(u=>point(14+r*u,Math.sin(u*Math.PI)*26,125*u*u-20),20);
          trail(u=>point(r*u,-28*Math.sin(u*3.1),105*u*u-20),8,ice,.1);
        } else if(step===1) {
          for(let i=-1;i<=1;i++)trail(u=>point(u*r,i*(1-u)*43,12*i),i?7:18,i?ice:sun,.09*Math.abs(i));
        } else if(step===2) {
          trail(u=>spin(u*5.6-1.9,18*Math.cos(u*5.6)),17);
          trail(u=>spin(2.3-u*5.4,-22*Math.sin(u*6.2)),9,ice,.08);
        } else {
          const c=[e.endX,e.endY];
          trail(u=>[c[0]+(u-1)*ac*74,c[1]-216*(1-u)**2+20*u],25);
          if(t>.14)bloom(c[0],c[1]+23,(t-.14)/.86,ice,r*.81,rm);
        }
        return;
      }
      if(e.weapon==="spear" && e.shape==="thrust") {
        trail(u=>point(u*r,13*Math.sin(u*3.14),10*u),step===3?18:10);
        for(const side of [-1,1])trail(u=>point(u*r,side*24*(1-u),-5),5,glaze,.09);
      } else if(e.weapon==="chakram") {
        for (let s of [-1,1])trail(u=>point(r*(.55+.49*Math.sin(5.5*u)),r*s*(.38-.41*Math.cos(5.5*u))),10,s===1?ice:sun,s===1?0:.07);
      } else if(e.air) {
        trail(u=>spin((step%2?-1:1)*(-1.84+u*(step===2?5.8:3.25)),(u-.4)*60),15);
        trail(u=>spin(-1.2+u*2.7,63*u-46),6,"#cdeeff",.11);
      } else if(step===0) {
        trail(u=>spin((2*u-1)*(e.arc||1.02),32*u-16),e.heavy?19:12);
      } else if(step===1) {
        trail(u=>spin((1-2*u)*(e.arc||.82),30-72*u),e.heavy?20:13);
        trail(u=>spin(1.09-u*2.46,74*u-38),8,glaze,.13);
      } else if(step===2) {
        trail(u=>spin(-1.82+u*5.97,21*Math.sin(u*6)),14);
        trail(u=>spin(-2.59+u*4.62,-18),5,glaze,.055);
      } else {
        const pos=[e.endX,e.endY];
        bloom(pos[0],pos[1]+13,t,ice,e.width||96,rm);
        trail(u=>point(24+u*r,26-59*u,120*(1-u)*(1-u)-26),21);
        trail(u=>spin(-2.1+u*4.34,5),9,ice,.12);
      }
      if(detail&&!rm)for(let i=0;i<6;i++) {
        const u=i*.16;
        if(t*2<u)continue;
        const v=spin(-1.54+u*2.9,14+i%3*4);
        leaf(v[0]+(12-i*4)*t,v[1]+t*t*56-27*t,i+6*t,.5+i%3*.24,i%3?col:glaze);
      }
    }

    function six(e,t,rm,detail) {
      const key=e.variant, a=e.angle, x=e.x,y=e.y;
      if(key.startsWith("chakram")) {
        const heavy=key.endsWith("xuanzhong"),cx=x+Math.cos(a)*125,cy=y+Math.sin(a)*78;
        ctx.save();ctx.translate(cx,cy);ctx.scale(1,.68);
        for(let i=0;i<(heavy?7:4);i++){
          ctx.rotate(TAU/(heavy?7:4));
          const trace=u=>{
            const v=(heavy?105:154)*(1-u*.82),theta=2.9*u+(rm?0:t*2);
            return [v*Math.cos(theta),v*Math.sin(theta)];
          };
          ribbon(trace,t,heavy?ember:i%2?sun:ice,heavy?14:9,rm,false);
        }
        ctx.restore();return;
      }
      if(key==="sword_xuanzhong"||key==="spear_xuanzhong"){
        const up=key==="spear_xuanzhong",cx=x+Math.cos(a)*99,cy=y+Math.sin(a)*62;
        const trace=u=>[cx+(up?-1:1)*(u-1)*91*Math.cos(a),cy+24-(up?u:1-u)**2*253];
        ribbon(trace,t,sun,28,rm,detail);
        if(detail) {
          const px=trace(ease(t*1.54));
          glint(px[0],px[1],69,ember,.39);
        }
        for(let i=-3;i<=3;i++) {
          const v=i*.74, d=(85+(i*i)%4*18)*ease(t*2);
          const u=Math.cos(v+a),s=Math.sin(v+a);
          line(cx,cy+22,cx+d*.37*u-5,cy+22+d*.23*s,sun,4*(1-t));
          line(cx+d*.37*u-5,cy+22+d*.23*s,cx+d*u,cy+22+d*.64*s,ember,2*(1-t));
          if(detail)leaf(cx+d*u,cy+22+d*.64*s-Math.sin(t*Math.PI)*54,v+t*8,.72*(1-t),sun);
        }
        return;
      }
      const fan=key==="spear_qinglian",n=fan?4:3;
      for(let i=-n;i<=n;i++) {
        const q=clip(t*1.47-Math.abs(i)*.075);
        if(q<=0 || q>=1) continue;
        const theta=a+i*(fan?.111:.075), v=fan?252:292;
        const curve=u=>{
          const d=v*u;
          const curl=(fan?4:Math.sin(u*3.5+i*.61)*36)*(1-u)+i*10*(1-u);
          return [x+Math.cos(theta)*d-Math.sin(theta)*curl,y+Math.sin(theta)*d+Math.cos(theta)*curl];
        };
        ribbon(curve,q,i%2?sun:ice,fan?8:7,rm,detail && i===0);
        const at=curve(ease(q*1.5));
        ctx.save();ctx.translate(at[0],at[1]);ctx.rotate(theta);spear(33,4,i%2?sun:ice,-15);ctx.restore();
      }
    }
    function display(e,t,rm,detail) {
      const x=e.x,y=e.y,a=e.angle,col=e.col;
      if(e.kind==="swing") {wave(e,t,rm,detail);return;}
      if(e.kind==="aspect"){six(e,t,rm,detail);return;}
      if(e.kind==="hit" || e.kind==="finish" || e.kind==="break"){
        const full=e.kind!=="hit";
        const f=(e.force||1.42)*(full?1.68:1);
        const blade=full?sun:col;
        const length=f*(20+ease(t*2)*32);
        ctx.save();ctx.translate(x,y);ctx.rotate(a-.66);
        ctx.globalCompositeOperation="lighter";
        for(let i=0;i<4;i++) {
          ctx.rotate(Math.PI*.5);
          spear(length*(i%2?.43:1),f*(1-t)*4,blade,-8);
        }
        ctx.restore();
        glint(x,y,f*(34-18*t),blade,.6);
        spray(x,y,a,t,blade,f,detail?(full?19:8):4,rm);
        if(full) {
          for(let i=0;i<6;i++) {
            const v=i*TAU/6, d=(34+ease(t)*58);
            ctx.save();ctx.translate(x+d*Math.cos(v),y+d*Math.sin(v)*.7);ctx.rotate(v+t*2);
            fill([[0,-6],[22,0],[4,7],[-7,3]],"#272d30");line(0,-6,22,0,glaze,1.9);ctx.restore();
          }
        }
        return;
      }
      if (e.kind==="volley") {
        const reach=Math.min(458,Number(e.range)||duelControl.volleyRange), m=duelControl.spread;
        for(let i=-3;i<=3;i++) {
          const d=reach*(rm?.75:ease(t*1.32)),ang=a+m*i/3;
          ctx.save();ctx.translate(x,y);ctx.rotate(ang);
          ctx.globalAlpha*=1-.18*Math.abs(i);
          spear(d,6+(i===0?4:0),i%2?ice:glaze,Math.min(d*1.05,t*t*reach));
          if(detail)glint(d,0,17,ice,.43);
          ctx.restore();
        }
        return;
      }
      if(e.kind==="burst") {
        const n=Math.max(1,Math.min(6,e.marks||1)), r=48+n*9;
        ctx.translate(x,y);
        const impact=clip((t-.18)*1.26);
        for(let i=0;i<n;i++) {
          const angle=i*TAU/n+.45;
          const d=rm?42:r*(1-ease(t*4))+8;
          ctx.save();ctx.rotate(angle);
          ctx.translate(d,0);
          ctx.rotate(Math.PI);
          spear(38*(1-impact),5,ice,-15);
          ctx.restore();
          if(impact>0){
            const v=angle+.31, distal=22+r*ease(impact);
            line(Math.cos(v)*10,Math.sin(v)*10,Math.cos(v)*distal,Math.sin(v)*distal,glaze,3*(1-impact));
          }
        }
        glint(0,0,(26+n*8)*(1-.4*t),n===6?sun:ice,.9);
        if(n>=4)bloom(0,8,t,ice,r,rm);
        return;
      }
      if(e.kind==="dash"||e.kind==="blink"||e.kind==="slow"||e.kind==="parry") {
        const parry=e.kind==="parry", slow=e.kind==="slow";
        if(parry || slow) {
          const tint=parry?sun:"#bbadff";
          ctx.save();ctx.translate(x,y);
          for(let i=0;i<(detail?16:8);i++){
            const th=i*(detail?Math.PI/8:Math.PI/4)+.17;
            const d=32+ease(t*2)*(i%3?62:87);
            ctx.save();ctx.rotate(th);ctx.translate(d,0);
            if(slow){
              ctx.rotate(-t*.88);
              fill([[0,0],[5,-7],[22,-13],[6,3]],i%2?"#c5edff":"#9392ec");
            }else spear((i%2?16:48)*(1-t),3.2,glaze);
            ctx.restore();
          }
          if(parry){
            ctx.rotate(-.22);spear(211,5,sun,-211);
            ctx.rotate(-1.07);spear(119,4,glaze,-112);
          }
          glint(0,0,64,tint,.76);ctx.restore();
          return;
        }
        if(e.kind==="dash" && !rm && t<.6){e.endX=arena.player.x;e.endY=arena.player.y-(arena.player.z||0);}
        const len=Math.hypot(e.endX-x,e.endY-y);
        if(len<10)return;
        const dir=Math.atan2(e.endY-y,e.endX-x);
        ctx.translate(x,y);ctx.rotate(dir);
        for(const s of [-1,1]) {
          ribbon(u=>[len*u,s*(6+Math.sin(Math.PI*u)*19)],.32+t*.59,s<0?ice:glaze,e.kind==="blink"?9:5,rm,false);
          if(!rm && detail)for(let i=0;i<6;i++)leaf(len*i/8, s*(12+i*1.8+32*t),s*.35+.17*i,.52+i%3*.31,i%2?ice:glaze);
        }
        return;
      }
      if (e.kind==="leap"||e.kind==="land"||e.kind==="walk") {
        const small=e.kind==="walk",land=e.kind==="land";
        if (!small) {
          bloom(x,y+15,t,land?sun:ice,land?155:71,rm);
          if(detail)spray(x,y,-1.58,t,land?sun:ice,land?1.45:.8,11,rm);
        } else {
          ctx.translate(x,y);ctx.scale(1,.56);ctx.rotate(Math.PI*.25);
          ctx.strokeStyle=glaze;ctx.lineWidth=2;const r=17-12*ease(t);
          ctx.strokeRect(-r,-r,2*r,2*r);
        }
        return;
      }
      if(e.kind==="hurt"){
        const grad=ctx.createRadialGradient(x,y,14,x,y,65);
        grad.addColorStop(0,"#e3473200");grad.addColorStop(.6,"#e3473295");grad.addColorStop(1,"#e3473200");
        ctx.fillStyle=grad;ctx.fillRect(x-66,y-66,132,132);spray(x,y,-.6,t,"#ff7857",.71,8,rm);
      }
    }
    function ground(rm) {
      if (!game || photoMode.active || cutscene.active || arena.cloudFlight?.active) return;
      const p=arena.player, focus=duelControl.subject;
      if (focus && focus.hp>0 && !arena.tribulation && !duelControl.charging && (!arena.sanctumMode||duelControl.locked||arena.dojoEngageTimer>0)) {
        const r=(focus.r||26)+12;
        const marks=Math.max(0,Math.min(6,focus.swordMarks||0));
        const col=marks===6?sun:duelControl.locked?glaze:ice;
        ctx.save();ctx.translate(focus.x,focus.y+19);ctx.scale(1,.54);
        for (let i=0;i<4;i++){
          ctx.rotate(Math.PI*.5);
          ctx.strokeStyle="#05202c";ctx.lineWidth=5;
          ctx.beginPath();ctx.arc(0,0,r,-.43,.43);ctx.stroke();
          ctx.strokeStyle=col;ctx.lineWidth=duelControl.locked?3:1.6;ctx.stroke();
          if(duelControl.locked)fill([[r-7,0],[r+4,-7],[r+4,7]],glaze);
        }
        ctx.restore();
      }
      if(!duelControl.charging)return;
      const q=duelControl.charge, angle=Math.atan2(pointer.y-p.y,pointer.x-p.x);
      const m=duelControl.spread,r=duelControl.volleyRange,c=q>=1?sun:ice;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);
      const g=ctx.createLinearGradient(0,0,r,0);
      g.addColorStop(0,c+"65");g.addColorStop(1,c+"0e");
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-m,m);ctx.closePath();ctx.fill();
      ctx.strokeStyle=c;ctx.lineWidth=1.45;ctx.stroke();
      for(let j=-2;j<=2;j++) {
        ctx.save();ctx.rotate(j*m/3);ctx.globalAlpha=.38+q*.44;
        line(48,0,r-12,0,c,.85);
        if(q>=1)spear(178+Math.cos(j)*44,5,c,71);
        ctx.restore();
      }
      ctx.restore();
      for(const enemy of arena.enemies){
        const dx=enemy.x-p.x,dy=enemy.y-p.y,da=Math.atan2(dy,dx)-angle;
        if(enemy.hp<=0 || dx*dx+dy*dy>=r*r || Math.abs(Math.atan2(Math.sin(da),Math.cos(da)))>=m)continue;
        ctx.save();ctx.translate(enemy.x,enemy.y+18);ctx.strokeStyle=c;ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(0,0,(enemy.r||26)+9,(enemy.r||26)*.63,0,0,TAU);ctx.stroke();ctx.restore();
      }
    }
    function front(rm,quality,danger) {
      if (!game || cutscene.active) return;
      const simple=quality>0 || rm || danger;
      for(const e of events){
        if (e.t>=1 || (quality>1 && e.kind==="hit" && e.force<1)) continue;
        ctx.save();
        const t=rm?.37:clip(e.t);
        ctx.globalAlpha=clip((1-e.t)*2.05)*(danger?.69:1)*(e.contact===false?.58:1);
        display(e,t,rm,!simple);
        ctx.restore();
      }
      if (photoMode.active || arena.bladeClash || arena.cloudFlight?.active) return;
      const p=arena.player;
      // Small footwork indicators follow the actor even with the HUD at the edge.
      const q=duelControl.charge, mode=duelControl.secondaryMode();
      const combo=p.comboWindow>0 && !p.plunging;
      if(combo || q || mode==="plunge"){
        ctx.save();ctx.translate(p.x,p.y+47);
        const air=mode==="plunge", n=air?3:4;
        if(q>0){
          line(-34,0,34,0,"#021b24dd",6);
          line(-34,0,-34+q*68,0,q>=1?glaze:ice,3);
        } else {
          const v=air?p.airComboStep:p.comboStep+1;
          for(let i=0;i<n;i++){
            const x=15*(i-(n-1)/2);
            const points=[[x-7,2],[x-2,-3],[x+7,-3],[x+2,2]];
            fill(points,"#041923");ctx.lineWidth=2;ctx.strokeStyle="#00111fcc";ctx.stroke();
            fill(points,i<v?(mode==="follow"?sun:ice):"#667a82");
          }
        }
        ctx.restore();
      }
    }
    function sync() {
      if (!game) return;
      for(const [id,record] of Object.entries(keyed)) if(record.until<=time){
        delete record.node.dataset.struck;delete keyed[id];
      }
      const strip=document.getElementById("blade-cue");
      if(!strip)return;
      const p=arena.player,q=duelControl.charge,mode=duelControl.secondaryMode();
      const foe=duelControl.subject;
      const source=lastSwing && time-lastSwing.born<1.05 ? lastSwing:null;
      const chain=p.comboWindow>0 && source && !source.air;
      const primed=mode==="follow";
      const execute=(mode==="burst"||primed) && (primed||p.recallCd<=0) && bladeExecutionReady(foe,p);
      const queued=arena.inputBuffer[0];
      const count=arena.enemies.reduce((sum,e)=>sum+(e.hp>0?(e.swordMarks||0):0),0);
      const badge=lastSeal&&time-lastSeal.born<.74?lastSeal:null;
      const active= !arena.paused && !cutscene.active && !arena.tribulation && !arena.bladeClash &&
          !arena.titanDualClash && !arena.titanClimbCine && !arena.cloudFlight?.active &&
          !arena.clearSettle?.active && !drawerOpen && !photoMode.active &&
          (execute || duelControl.notice || badge || chain || q>0 || mode==="plunge" || queued ||
            (foe && foe.hp>0 && count>=3 && (!arena.sanctumMode || arena.dojoEngageTimer>0)));
      if(!active){strip.hidden=true;return;}
      strip.hidden=false;
      let head="",action="",fraction=0, tone="jade";
      if(q>0){
        head=q>=1?"万剑穿云":"聚剑";
        action=q>=1?("松开右键齐射"+(game.mp>=10?" · 剑元 −10":"")):"按住右键瞄准";
        fraction=q;tone=q>=1?"gold":"jade";
      } else if(execute) {
        head="破势 · 诛邪";action="右键处决";fraction=clip((foe.timer||0)/1.5);tone="red";
      } else if(mode==="plunge") {
        head="凌霄 · "+(p.airComboStep||0)+" / 3";action="右键坠劈";fraction=clip((p.z||0)/97);
      } else if (primed) {
        head=chain?stage[p.comboStep]+" · "+(source.move||names[p.comboStep]):"乘势";
        const left=Math.max(0,p.comboWindow-BLADE_RESPONSE.respite);
        action="右键 "+getBladeFollowupName()+"  "+left.toFixed(1)+"s";
        fraction=clip(left/Math.max(.13,source?.link||.52));tone="gold";
      } else if(badge) {
        const text={parry:"识破",slow:"太虚凝时",volley:"万剑穿云",land:"陨星坠",blink:"缩地",break:"破势",finish:"一剑诛邪"};
        head=text[badge.kind]||badge.move||"切手";
        action=badge.kind==="parry"?"左键追击":badge.kind==="slow"?"攻其破绽":count && p.recallCd<=0?"右键爆印 ×"+count:"左键续招";
        fraction=clip(1-(time-badge.born)/.74);
        tone=badge.kind==="finish"?"red":"jade";
      } else if(count>0){
        head="剑印 ×"+count;action=p.recallCd>0?"回剑 "+p.recallCd.toFixed(1)+"s":"右键爆印";fraction=clip((foe?.swordMarks||0)/6);
      } else {
        head=chain?(source.move||"剑舞"):"剑诀";
        action=chain?"左键续招":"右键回锋";
        fraction=clip(p.comboWindow/.25);
      }
      if(duelControl.notice){action=duelControl.notice;tone="red";}
      else if(queued)action=({slash:"出剑",recall:"右键",dash:"一闪",jump:"跃起",soul:"魂印",ult:"剑域",swordBlink:"缩地"})[queued.act] || "蓄势";
      const sig=[head,action,tone].join("|");
      if(strip.dataset.sig!==sig) {
        strip.dataset.sig=sig;
        strip.dataset.tone=tone;
        document.getElementById("blade-move").textContent=head;
        document.getElementById("blade-next").textContent=action;
      }
      strip.style.setProperty("--link",fraction.toFixed(3));
    }
    function hasCurrentSwing() {
      return !!(lastSwing && time-lastSwing.born<.115);
    }
    return {step,emit,pulse,reset,hit,ground,front,sync,hasCurrentSwing,
      get aim(){ return hasCurrentSwing() ? lastSwing.angle : null; }};
  })();

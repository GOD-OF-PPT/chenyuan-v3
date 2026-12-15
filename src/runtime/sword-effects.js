  // A sword stroke is drawn from measured reach and the plane of its cut.
  // Effects are ephemeral. No display callback can change a hit or grant a benefit.
  const bladeShow=(()=>{
    const {tau,sin,cos,hypot,atan2,clamp,lift,hue,tint,place,plate,glow,line,silk,curve,shard,sabre,spray,glyph,seal}=pigment;
    const timings={swing:.32,hit:.25,burst:.65,volley:.57,aspect:.86,parry:.59,slow:1.4,
      dash:.32,blink:.39,land:.66,leap:.43,finish:.82,break:.57,hurt:.31,walk:.41};
    const pool=[],lit=new Map();
    let epoch=-1,clock=0,recent=new WeakMap(),current=null,praise=null,soundAt=-1;
    const pulse=(id)=>{
      const node=document.getElementById("orb-"+(id==="swordBlink"?"blink":id));
      if(node){node.dataset.struck="1";lit.set(node,clock+.13);}
    };
    function reset(){
      epoch=arena.stageEpoch;pool.length=0;current=praise=null;
      for(const node of lit.keys())delete node.dataset.struck;
      lit.clear();recent=new WeakMap();
      const strip=document.getElementById("blade-cue");if(strip)strip.hidden=true;
    }
    function emit(kind,payload={}){
      if(epoch!==arena.stageEpoch)reset();
      const p=arena.player;
      const e={x:p.x,y:p.y,angle:0,step:0,...payload,kind,start:clock,t:0,len:timings[kind]||.4};
      e.k=payload.k||(payload.air?"iris":payload.heavy?"ivory":arena.stageElement==="thunder"?"iris":"azure");
      if(kind==="swing" || kind==="aspect"){
        e.follow=kind==="aspect" || (e.heavy&&!p.comboWindow);
        if(kind==="swing")e.len=e.follow?.52:e.step===3?.48:Math.max(.29,Math.min(.45,(e.duration||.2)*1.45));
        e.window=Math.max(.15,p.comboWindow-BLADE_RESPONSE.respite);
        current=e;
      }
      if(["parry","break","slow","finish","volley","aspect","land"].includes(kind)||e.follow) {
        if(!praise||clock-praise.start>.31||["parry","slow","finish"].includes(kind))praise=e;
      }
      if(pool.length>=38)pool.splice(Math.max(0,pool.findIndex(x=>x.kind==="hit")),1);
      pool.push(e);return e;
    }
    function step(dt){
      if(arena.stageEpoch!==epoch)reset();
      if(arena.paused||cutscene.active)return;
      clock+=dt;
      for(const [node,until] of lit)if(until<=clock){delete node.dataset.struck;lit.delete(node);}
      for(let i=pool.length-1;i>=0;i--){
        const e=pool[i];e.t=(clock-e.start)/e.len;
        if(e.t>=1)pool.splice(i,1);
      }
    }
    function hit(target,a,dmg,crit,heavy,execute) {
      const old=recent.get(target);
      if(!execute&&old&&clock-old.start<.078){old.count=Math.min(4,old.count+1);return;}
      const dir=Number.isFinite(a)?a:0;
      const contact=emit(execute?"finish":"hit",{x:target.x-cos(dir)*(target.r||26)*.32,
        y:target.y-11-(target.airborneZ||0),angle:dir,count:1,crit,heavy,damage:dmg,
        k:execute?"blood":crit?"ivory":heavy?"iris":"azure"});
      recent.set(target,contact);
      if(current && !heavy && !crit && clock-current.start<.16 && clock-soundAt>.082){
        soundAt=clock;
        Sound.swordContact(target.x,!!(target.wardHp||target.frontShieldHp||target.isDummy),current.step);
      }
    }
    function ground(still){
      if(!game||photoMode.active||cutscene.active||arena.cloudFlight?.active)return;
      rainSpirits.floor();
      const p=arena.player;
      if(duelControl.charging){
        if(duelControl.spiritAimed)return;
        const angle=atan2(pointer.y-p.y,pointer.x-p.x),r=duelControl.volleyRange,m=duelControl.spread;
        const c=duelControl.charge>=1?"ivory":"azure";
        place(p.x,p.y,angle);
        const g=ctx.createLinearGradient(0,0,r,0);g.addColorStop(0,"#b8fff542");g.addColorStop(1,hue[c]+"0f");
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-m,m);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=hue[c];ctx.lineWidth=1.6;ctx.stroke();
        for(let j=-2;j<=2;j++) {
          const a=j*m/2.5;
          silk(40*cos(a),40*sin(a),r*cos(a),r*sin(a),14,c,.43,true);
          sabre(116*cos(a),116*sin(a),a,44+duelControl.charge*24,c);
        }
        ctx.restore();return;
      }
      const foe=duelControl.subject;
      if(!foe||foe.hp<=0||(arena.sanctumMode&&!arena.dojoEngageTimer&&!swordRoom.active))return;
      const r=(foe.r||23)+13, n=Math.min(6,foe.swordMarks||0);
      const tag=bladeExecutionReady(foe,p)?"blood":n===6?"ivory":"azure";
      place(foe.x,foe.y+24);
      ctx.scale(1,.52);
      for(let j=0;j<3;j++){
        const a=j*tau/3+(still?0:clock*.51);
        ctx.beginPath();ctx.arc(0,0,r,a-.61,a+.61);ctx.lineWidth=5;
        ctx.strokeStyle="#041522b0";ctx.stroke();
        ctx.strokeStyle=hue[tag];ctx.lineWidth=duelControl.locked?3:1.5;ctx.stroke();
        shard((r+5)*cos(a),(r+5)*sin(a),a,9,tag);
      }
      ctx.restore();
    }
    function streak(path,t,w,k,low,still){
      if(t<0||t>=1)return;
      const a=still?0:clamp((t-.32)/.68)**1.65;
      const b=still?1:lift(.14+1.8*t);
      const opacity=still?.68:clamp(1.46-1.44*t);
      const parts=low?10:21;
      if(!low)curve(path,a,b,w*1.96,"ink",.91*opacity,parts);
      curve(path,a,b,w,k,opacity,parts);
      if(!low)curve(path,a,b,w*.26,"ivory",.86*opacity,parts,true);
      const pos=path(b);
      glow(pos[0],pos[1],w*.9,k,.9*opacity,.53);
    }
    function slash(e,t,simple,still){
      const {x,y,angle:a,step:s,k}=e;
      const r=e.reach||145, ux=cos(a),uy=sin(a);
      const to=(d,l=0,z=0)=>[x+ux*d-uy*l,y+.71*(uy*d+ux*l)-z-13];
      const arc=(u,start,end,radius=r,z=0)=>to(radius*cos(start+u*(end-start)),radius*sin(start+u*(end-start)),z);
      const trace=(fn,w,col,delay=0)=>streak(fn,(t-delay)/(1-delay),w,col,simple,still);
      const ex=e.endX??x+ux*r*.6,ey=(e.endY??y+uy*r*.55)-6;
      if(e.move==="诛邪"||e.move==="裂穹") {
        trace(u=>to(-26+u*r*1.6,4,9),109,e.move==="诛邪"?"blood":"ivory");
        if(!simple)for(const sign of [-1,1])trace(u=>to(10+u*r,sign*50*sin(u*3.14),sign*40*cos(u*4)),28,"ivory",.1);
      } else if(e.air){
        const n=s===2?5.7:3.86,dir=s%2?-1:1;
        trace(u=>arc(u,-2*dir,(n-2)*dir,r,(u-.54)*112),81,"iris");
        trace(u=>arc(u,-1.8*dir,(n-2)*dir,r*.73,26-(u-.4)*95),39,"azure",.08);
      } else if(e.follow&&e.move!=="回锋"){
        if(s===0){
          trace(u=>to(18+u*r,36*sin(3.14*u),-38+160*u*u),91,"azure");
          trace(u=>to(40+u*r*.65,-49*sin(3.14*u),-13+194*u*u),52,"ivory",.06);
          if(!simple)spray(ex,ey,t,-1.57,123,14,"ivory");
        }else if(s===1){
          for(const j of [-1,0,1])trace(u=>to(r*u,37*j*(1-u),sin(u*3.14)*j*13),j?21:72,j?"ivory":"azure",.052*Math.abs(j));
          glow(ex,ey,127,"azure",1-t,.29,a);
        }else if(s===2){
          for(const j of [0,1,2])trace(u=>arc(u,2.09*j,2.09*j+4.4,r*(1-u*.87),-24+34*u),61,j===1?"ivory":"azure");
        }else{
          trace(u=>[ex-35*ux*(1-u),ey-315*(1-u)**2+24*u],119,"ivory");
          if(t>.17){seal(ex,ey+22,120*lift((t-.17)*4),.25,"ivory",1-t);spray(ex,ey,t,-1.5,144,simple?7:24,"blood");}
        }
      }else if(e.shape==="thrust"){
        trace(u=>to(r*u,0,0),63,k);
        if(!simple)for(let j=-1;j<=1;j+=2)trace(u=>to(r*u,j*27*sin(u*6.28),j*17),21,"ivory",.055);
      }else if(e.weapon==="chakram"){
        for(let j=0;j<2;j++){
          const angle=j*Math.PI;
          trace(u=>[ex+cos(angle+4.5*u)*(e.width||72),ey+sin(angle+4.5*u)*(e.width||72)*.66],54,j?"iris":"ivory");
        }
      }else if(s===0){
        trace(u=>arc(u,-1.18,1.13,r,30*u-17),e.heavy?102:72,k);
      }else if(s===1){
        trace(u=>arc(u,1.22,-1.17,r,57*u-31),72,k);
        trace(u=>arc(u,.96,-1.12,.9*r,35-u*86),54,"ivory",.14);
      }else if(s===2){
        trace(u=>arc(u,-2.1,3.82,r,22*sin(3.14*u)),74,k);
        trace(u=>arc(u,-3.21,2.15,.75*r,-26),46,"ivory",.08);
      }else{
        trace(u=>[ex-ux*(1-u)*76,ey-192*(1-u)**1.2+31*u],111,"ivory");
        for(let j=0;j<3;j++)trace(u=>[ex+cos(u*2.8+j*2.09)*(e.width||96)*lift(u),ey+sin(u*2.8+j*2.09)*57],51,j?"azure":"ivory",.1);
        if(e.contact&&!simple)plate("splash_ink",ex,ey+29,253,126,a*.08,.49*(1-t));
      }
    }
    function aspect(e,t,simple,still){
      const a=e.angle,ux=cos(a),uy=sin(a),heavy=e.variant.endsWith("xuanzhong");
      const x=e.x,y=e.y;
      if(e.variant.startsWith("chakram")){
        const X=x+ux*125,Y=y+uy*78;
        for(let i=0;i<(heavy?6:4);i++) {
          const base=tau*i/(heavy?6:4);
          streak(u=>[X+cos(base+u*4.7)*(145-107*u),Y+sin(base+u*4.7)*(93-68*u)],t,heavy?75:55,heavy?"blood":i%2?"iris":"ivory",true,still);
        }
        return;
      }
      const spear=e.variant.startsWith("spear");
      if(heavy) {
        const X=x+ux*100,Y=y+uy*63;
        seal(X,Y+14,181*lift(t*4),0,spear?"blood":"ivory",.77*(1-t));
        const v=spear?1-lift(t*1.6):lift(t*2.8);
        sabre(X,Y-226+v*212,spear?-1.52:1.62,302,"ivory",clamp(1.61-t*2));
        if(!still)spray(X,Y,t,-1.48,166,24,spear?"blood":"ivory");
        glow(X,Y,145,"blood",clamp(1.3-t*2));
      } else {
        const arms=spear?4:3;
        for(let i=-arms;i<=arms;i++){
          const u=clamp((t-Math.abs(i)*.053)*1.82),ang=a+i*(spear?.11:.075);
          if(u<=0||u>=1)continue;
          const d=(spear?242:339)*lift(u*1.6);
          const X=x+cos(ang)*d,Y=y+sin(ang)*d*(spear?.64:1);
          silk(x-sin(ang)*14*i,y+cos(ang)*14*i,X,Y,33,i%2?"ivory":"azure",1-u,true);
          sabre(X,Y,ang,spear?94:77,i%2?"ivory":"azure",1-u*u);
        }
        if(spear)plate("spirit_crane",x+ux*111,y+uy*79-50,263,161,0,.56*(1-t),"screen",ux<0);
        else plate("spirit_dragon",x+ux*135,y+uy*84-39,259,170,0,.66*(1-t),"screen",ux<0);
      }
    }

    function effect(e,t,low,still){
      const {x,y,k,angle:a}=e;
      const fade=clamp((1-e.t)*1.8);
      if(e.kind==="swing")return slash(e,t,low,still);
      if(e.kind==="aspect")return aspect(e,t,low,still);
      if(e.kind==="volley"){
        const n=Math.max(3,Math.min(9,e.count||5));
        for(let i=0;i<n;i++){
          const d=a+(2*i/(n-1)-1)*e.arc,r=lift(t*1.72)*e.reach;
          const endX=x+cos(d)*r,endY=y+sin(d)*r;
          const b=clamp(1.54*t-.49);
          silk(x+cos(d)*r*b,y+sin(d)*r*b,endX,endY,49,e.powered?"ivory":"azure",fade,true);
          sabre(endX,endY,d,76,e.powered?"ivory":"azure",fade);
        }
        return;
      }
      if(e.kind==="burst"){
        const n=Math.max(1,Math.min(6,e.marks)),col=n>=5?"blood":"azure";
        const distance=116-85*lift(t*4);
        for(let i=0;i<n;i++){
          const b=i*tau/n+.2;
          sabre(x+cos(b)*distance,y+sin(b)*distance,b+Math.PI,90,col,clamp((.61-t)*3));
        }
        const q=clamp((t-.23)*2.8);
        if(q>0){
          glow(x,y,(60+n*12)*q,col,fade);
          if(!still)spray(x,y,q,a,n*21,low?4:14,"ivory");
          silk(x-74*q,y+33*q,x+95*q,y-55*q,49,"ivory",fade,true);
        }
        return;
      }
      if(["hit","finish","break","hurt"].includes(e.kind)) {
        const big=e.kind==="break"||e.kind==="finish", hurt=e.kind==="hurt";
        const r=big?135:hurt?63:(e.crit?75:41)+(e.count||1)*6;
        const color=big?"ivory":hurt?"blood":k;
        const angle=a+(e.count%2?-.54:.68);
        if(big||hurt)plate("splash_ink",x,y,r*2.5,r*2.4,a,.73*fade);
        glow(x,y,r,color,fade);
        if(!still)spray(x,y,t,a,r,low?4:big?20:9,color);
        for(const b of [angle,angle+1.41]) {
          const d=(b===angle?1.63:.75)*r*(still?.74:lift(t*4+.19));
          silk(x-d*cos(b),y-d*sin(b),x+d*cos(b),y+d*sin(b),big?49:23,color,fade,true);
        }
        if(big&&t<.78)glyph(x+38,y-45,e.kind==="finish"?"斩":"破",49,color,fade);
        return;
      }
      if(e.kind==="parry"||e.kind==="slow"){
        const gold=e.kind==="parry",col=gold?"ivory":"iris";
        const r=52+lift(t*2)*119;
        if(gold) {
          silk(x-r,y+22,x+r,y-22,62,"ivory",fade,true);
          silk(x-29,y-r,x+29,y+r,32,"ivory",fade,true);
          glow(x,y,121,"ivory",fade);
        }
        for(let j=0;j<(low?8:18);j++){
          const v=tau*j/(low?8:18),dx=r*cos(v),dy=r*sin(v);
          if(gold)shard(x+dx,y+dy*.66,v,22*fade,col);
          else{
            place(x+dx,y+dy*.72,v+t*.59,fade);
            ctx.fillStyle=j%2?"#7796fdad":"#b4f7ffcc";
            ctx.beginPath();ctx.moveTo(17,-7);ctx.lineTo(-10,4);ctx.lineTo(-1,15);ctx.closePath();ctx.fill();
            line(-10,4,17,-7,1.2,"#fff");ctx.restore();
          }
        }
        return;
      }
      if(e.kind==="dash"||e.kind==="blink"){
        const bx=e.endX??arena.player.x,by=e.endY??arena.player.y;
        const v=lift(t*1.45), off=e.kind==="blink"?30:15;
        for(let n=-1;n<=1;n++){
          const r=n*off;
          const c=n===0?"azure":e.kind==="dash"?"ivory":"iris";
          silk(x-sin(a)*r,y+cos(a)*r-9,x+(bx-x)*v,y+(by-y)*v,36+11*Math.abs(n),c,fade*.82,true);
        }
        return;
      }
      if(e.kind==="walk"){shard(x,y,Math.PI/2,16,"ivory",fade);return;}
      const land=e.kind==="land";
      seal(x,y+20,lift(t*2.5)*(land?172:83),t*.21,land?"ivory":"azure",fade);
      if(!still)spray(x,y,t,-1.56,land?142:55,12,land?"blood":"azure");
    }
    function front(still,quality,danger){
      if(!game||cutscene.active)return;
      const simple=!!(quality>0||danger||still||pool.length>12);
      pigment.companion(still,simple,danger);
      for(const e of pool){
        if(e.t>1 || (quality>1 && e.kind==="hit"&&!e.crit))continue;
        ctx.save();
        ctx.globalAlpha=(e.contact===false?.49:1)*(danger?.6:1)*(still?.65:1);
        effect(e,still?.41:e.t,simple,still);
        ctx.restore();
      }
      if(photoMode.active||arena.cloudFlight?.active||arena.bladeClash)return;
      const p=arena.player;
      const held=duelControl.heldSeconds;
      if(held>.075){
        const f=clamp(held/rainSpirits.threshold),s=duelControl.spiritAimed;
        line(p.x-46,p.y+49,p.x+46,p.y+49,6,"#051321");
        line(p.x-46,p.y+49,p.x-46+92*f,p.y+49,3,s?"ivory":"azure");
        shard(p.x-46+92*.25/rainSpirits.threshold,p.y+49,Math.PI/2,6,"ivory");
      }else if(p.comboWindow>0){
        const armed=duelControl.secondaryMode()==="follow";
        for(let j=0;j<4;j++)shard(p.x-22.5+j*15,p.y+50,-1.07,10,j<=p.comboStep?(armed?"ivory":"azure"):"#495968",j<=p.comboStep?1:.36);
      }
    }
    function sync(){
      const box=document.getElementById("blade-cue");if(!box||!game)return;
      const p=arena.player,foe=duelControl.subject;
      const secondary=duelControl.secondaryMode(),cut=secondary==="follow";
      const marked=arena.enemies.reduce((s,e)=>s+(e.hp>0?e.swordMarks||0:0),0);
      const title=document.getElementById("blade-move"),hint=document.getElementById("blade-next");
      let name="",next="",ink="jade",amount=1;
      if(duelControl.charging){
        const empowered=duelControl.spiritAimed;
        name=empowered?(rainSpirits.form()==="crane"?"青鸾引风":"赤鲤回潮"):"万剑齐射";
        next=empowered?"松开唤灵":duelControl.charge>=1?(rainSpirits.ready()?"松开齐射 · 续蓄唤灵":"松开齐射"):"按住右键瞄准";
        amount=clamp(duelControl.heldSeconds/(rainSpirits.ready()?rainSpirits.threshold:.25));
        if(empowered)ink="gold";
      }else if(rainSpirits.windowLeft()>0){
        name=rainSpirits.form()==="carp"?"锦鳞护身":"回风追击";
        next="再按 0";ink="gold";amount=rainSpirits.windowLeft();
      }else if(secondary==="plunge"){name="凌霄 "+(p.airComboStep||0)+"/3";next="右键坠劈";amount=clamp(p.z/90);}
      else if(bladeExecutionReady(foe,p)&&(cut||p.recallCd<=0)){name="剑印已成";next="右键处决";ink="red";}
      else if(cut){
        name=(current && clock-current.start<.86?current.move:"剑势")||"剑舞";
        next="右键  "+getBladeFollowupName();ink="gold";
        amount=clamp((p.comboWindow-BLADE_RESPONSE.respite)/(current?.window||.52));
      }else if(praise&&clock-praise.start<.75){
        name=({parry:"识破",slow:"凝时",break:"破势",finish:"诛邪",volley:"穿云",land:"陨星"})[praise.kind]||praise.move||"切手";
        next=marked>0&&p.recallCd<=0?"右键爆印 ×"+marked:"左键追击";
        amount=1-(clock-praise.start)/.75;
      }else if(marked&&(!arena.sanctumMode||arena.dojoEngageTimer>0)){
        name="剑印 ×"+marked;next=p.recallCd>0?"回剑 "+p.recallCd.toFixed(1)+" s":"右键爆印";
        amount=clamp((foe?.swordMarks||0)/6);
      }
      if(duelControl.notice){name=name||"剑诀";next=duelControl.notice;ink="red";}
      const busy=arena.paused||arena.bladeClash||arena.tribulation||arena.titanDualClash||arena.titanClimbCine||arena.cloudFlight?.active||arena.clearSettle?.active||photoMode.active;
      box.hidden=!name||!!busy;
      if(!box.hidden){
        if(title.textContent!==name)title.textContent=name;
        if(hint.textContent!==next)hint.textContent=next;
        if(box.dataset.tone!==ink)box.dataset.tone=ink;
        box.style.setProperty("--link",amount.toFixed(3));
      }
    }
    function projectile(pr){
      const a=Number.isFinite(pr.ang)?pr.ang:Math.atan2(pr.vy,pr.vx);
      const k=pr.kind==="twin_x"?"ivory":tint(pr.color);
      if(pr.kind==="crescent"||pr.kind==="twin_x"){
        place(pr.x,pr.y,a);
        const r=Math.max(28,pr.r);
        curve(u=>[sin(u*Math.PI)*r*.48-13,(u-.5)*r*1.42],0,1,39,k,.91,9);
        silk(-r*1.3,0,r*.44,0,23,k,.72,true);
        ctx.restore();
      }else{
        place(pr.x,pr.y,a);
        silk(-84,0,7,0,29,k,.87,true);shard(0,0,0,20,k);
        ctx.restore();
      }
    }
    return {emit,step,reset,ground,front,hit,pulse,sync,projectile,
      get aim(){return current&&clock-current.start<.145?current.angle:null;}};
  })();


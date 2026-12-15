  // Spirit painting. Large forms belong behind actors and floor warnings.
  const artsEffects=(()=>{
    const {tau,sin,cos,atan2,hypot,clamp,lift,tint,place,plate,glow,line,silk,curve,shard,sabre,spray,glyph,seal}=pigment;
    let still=false, low=false, clock=0, danger=false, w=0,h=0, state={};
    const shape=(x,y,r,s=.62)=>{
      ctx.beginPath();ctx.ellipse(x,y,r,r*s,0,0,tau);
    };
    function bolt(x,y,t,col){
      const k=tint(col||"iris"),f=clamp(1-t);
      if(f<=0)return;
      silk(x,y-h,x,y+20,116*f,k,f*.65,true);
      lightning(x-25,y-h,x,y,k,t,1);
      if(!low)lightning(x+200,y-h*.6,x,y,k,t,.45);
      glow(x,y,109*f,k,f);
    }
    function lightning(x1,y1,x2,y2,col,t,alpha=1){
      const key=tint(col),dx=x2-x1,dy=y2-y1,d=hypot(dx,dy);
      if(d<1)return;
      const f=clamp(1-t)*alpha,seed=still?0:Math.floor(clock*23);
      const n=Math.min(22,Math.max(4,Math.floor(d/22)));
      let x=x1,y=y1;
      for(let i=1;i<=n;i++){
        const u=i/n,bend=sin(i*12.173+seed*5.719+x1*.2)*Math.min(30,d*.19)*sin(Math.PI*u);
        const nx=x1+u*dx-bend*dy/d,ny=y1+u*dy+bend*dx/d;
        line(x,y,nx,ny,low?4:8,key,f*.21);
        line(x,y,nx,ny,3.4,key,f*.86);
        line(x,y,nx,ny,1.5,"#fffcf5",f);
        if(!low&&i%4===0)line(x,y,nx+dy/d*38,ny-dx/d*38,1.2,key,f*.8);
        x=nx;y=ny;
      }
    }
    function thunderOrb(v){
      const beat=still?.5:clamp(1-v.tickCd/.55);
      const y=v.y-25+4*sin(clock*4);
      plate("splash_ink",v.x,y,93,92,clock*.71,.89);
      glow(v.x,y,48+25*beat,"iris",1);
      for(let i=0;i<3;i++){
        const a=clock*1.22+tau*i/3;
        shard(v.x+cos(a)*33,y+sin(a)*33,a+1.2,13,"iris");
      }
    }
    function domain(d){
      const x=d.x,y=d.y,r=d.r;
      const u=still?1:lift((d.maxLife-d.life)/.48),f=clamp(d.life*2)*u;
      const key=d.relicId||"frost_sword";
      const k=({frost_sword:"azure",soul_lamp:"blood",cloud_mirror:"iris",jade_seal:"ivory"})[key]||"azure";
      const beat=still?.5:clamp(1-d.tickCd/.52);
      const a=clock*.22;
      if(!u||r<=0)return;
      place(x,y,0,f);
      if(key==="cloud_mirror"){
        ctx.save();shape(0,0,r*u);ctx.clip();
        plate("still_home",0,0,r*2,r*1.26,0,.68,"screen",true);
        for(let i=0;i<7;i++){
          const v=sin(i+clock*1.3);
          silk(-r,v*r*.52,r,v*r*.52+cos(i+clock)*33,17,"azure",.48,true);
        }
        ctx.restore();
        for(let j=0;j<2;j++){
          const phase=a*3+Math.PI*j;
          curve(q=>[cos(phase+q*2.82)*r*u,sin(phase+q*2.82)*r*.62*u],0,1,63,j?"azure":k,.94,low?10:22,true);
        }
      }else if(key==="jade_seal"){
        plate("splash_ink",0,0,r*2.25*u,r*1.43*u,0,.47);
        seal(0,0,r*u,a*.27,"ivory",.8);
        for(let i=0;i<4;i++){
          const ang=tau*i/4+.785,xx=cos(ang)*r*.82,yy=sin(ang)*r*.48;
          const elevation=still?0:145*(1-u);
          silk(xx,yy,xx,yy-138,39,k,.6+beat*.3,true);
          plate("world_prop_ward_pylon",xx,yy-38-elevation,76,96,0,.99);
          glyph(xx,yy-86-elevation,"镇",18,"ivory");
          glow(xx,yy,62,k,.65,.5);
        }
      }else if(key==="soul_lamp"){
        shape(0,0,r*u);
        ctx.fillStyle="#3c102481";ctx.fill();
        for(let j=0;j<2;j++)curve(q=>{
          const v=a*2+q*4.8+j*Math.PI;
          return[cos(v)*r*u,sin(v)*r*u*.62];
        },0,1,48,j?"blood":"ivory",.87,20,true);
        for(let i=0;i<8;i++){
          const v=a+tau*i/8,xx=cos(v)*r*.8,yy=sin(v)*r*.49;
          const flame=68+sin(clock*6+i)*20;
          plate("relic_soul_lamp",xx,yy-29,56,68,0,.82);
          silk(xx+cos(i)*12,yy-flame,xx,yy-11,43,"blood",.85,true);
          glow(xx,yy-26,51,k,.93);
        }
      }else{
        seal(0,0,r*u,-a*.55,k,.82);
        for(let i=0;i<(low?6:11);i++){
          const v=i*tau/(low?6:11),xx=r*.91*cos(v),yy=r*.91*sin(v)*.61;
          const fall=still?1:lift((d.maxLife-d.life)-i*.025);
          const bladeY=yy-46-(1-fall)*164;
          sabre(xx,bladeY,Math.PI/2+cos(v)*.18,102,k);
          if(!low)silk(xx,bladeY-76,xx,yy,34,k,.39+beat*.24,true);
          glow(xx,yy,43,k,.65,.45);
        }
      }
      for(const e of arena.enemies)if(hypot(e.x-x,(e.y-y)/.62)<r)glow(e.x-x,e.y-y,75,k,beat*.46,.58);
      ctx.restore();
    }
    function qimen(q){
      const t=still?1:lift((q.maxLife-q.life)/.44);
      const c=({sheng:"azure",jing_fire:"blood",jing_thunder:"iris",si:"ivory"})[q.gate.id]||tint(q.gate.color);
      const r=q.r*t;
      const fade=clamp(q.life*2)*t;
      if(r<2)return;
      place(q.x,q.y,0,fade);
      seal(0,0,r,clock*.12,c,.78);
      for(let i=0;i<8;i++){
        const a=tau*i/8-clock*.12,xx=r*.86*cos(a),yy=r*.48*sin(a);
        glyph(xx,yy,BAGUA_GLYPHS[i],23,c);
        if(!low)shard(xx,yy-18,a,7,c);
      }
      const name=(q.gate.name||q.gate.label||"阵").slice(0,1);
      glyph(0,-22,name,55,c,.81);
      ctx.restore();
    }
    function giant(gs){
      const x=gs.x,y=gs.y-gs.z;
      const u=clamp(gs.slamAlpha||0);
      const flash=gs.state==="slam"?1:.48;
      plate("gilt_astrolabe",x,y-115,123,123,clock*.44,.53,"lighter");
      glow(x,y-48,125,"ivory",flash,.61,Math.PI/2);
      sabre(x,y-56,Math.PI/2,203,"ivory",1);
      for(const j of [-1,1])silk(x+j*37,y-184,x+j*13,y+20,30,"ivory",.57,true);
      if(u){
        seal(x,gs.y+14,124,0,"ivory",u*.84);
        spray(x,gs.y,1-u,-1.57,133,low?6:20,"ivory");
      }
    }
    function flight(sw,col,isRing,alpha,scale){
      const k=tint(col);
      const path=sw.trail, start=path?.[0],end=path?.[path.length-1];
      if(!start||!end)return;
      const a=atan2(sw.y-start.y,sw.x-start.x);
      if(sw.state!=="orbit"){
        silk(start.x,start.y,end.x,end.y,36*scale,k,alpha*.86,true);
        glow(sw.x,sw.y,27*scale,k,.85*alpha);
        if(!low&&sw.state==="strike")shard(sw.x+cos(a)*9,sw.y+sin(a)*9,a,20,k,alpha);
      }else if(isRing)shard(sw.x,sw.y,a,24,"ivory",.94*alpha);
    }
    function manuscript(sd){
      const step=still?1:lift((sd.maxLife-sd.life)/.47)*clamp(sd.life/.34);
      const count=sd.mantras.length;
      const x=w*.5,y=h*.44;
      plate("still_valley",w/2,h/2,w*step,h,0,(danger?.32:.6)*step);
      place(x,y,0,step);
      for(let j=-1;j<=1;j+=2){
        const dx=w*.478*j*step;
        line(dx,-h*.49,dx,h*.56,8,"#2e1d11",.8);
        line(dx-3,-h*.49,dx-3,h*.56,2,"ivory");
      }
      const text="临兵斗者皆阵列在前";
      for(let n=0;n<9;n++){
        const cx=(n-4)*w*.071,cy=-h*.183+Math.cos(n*.79)*h*.036;
        const active=count>n;
        if(active)plate("splash_ink",cx,cy,93,87,n,.8);
        glyph(cx,cy,text[n],active?42:31,active?"ivory":"#f5f3da",active?1:.55);
        if(count===n+1)glow(cx,cy,31,"blood",.56);
      }
      ctx.restore();
    }
    function ark(s) {
      const f=clamp(s.t/.32)*clamp((s.dur-s.t)/.3);
      const x=still?w*.45:s.shipX,y=still?h*.2:s.shipY;
      const endX=s.targetX,endY=s.targetY;
      const sz=Math.min(428,w*.34),firing=s.cannonFired||s.t>1.7;
      for(const e of s.chains||[]){
        if(e.hp<=0)continue;
        const dx=e.x-x,dy=e.y-y;
        const count=Math.min(36,Math.round(hypot(dx,dy)/12));
        for(let i=0;i<count;i++){
          const u=i/count;
          place(x+dx*u,y+dy*u+sin(u*Math.PI)*38,atan2(dy+cos(u*Math.PI)*95,dx),.76*f);
          ctx.strokeStyle="#ffde96";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,8,i%2?3:1.5,0,0,tau);ctx.stroke();ctx.restore();
        }
      }
      const color=firing?"ivory":"azure";
      if(firing){
        const angle=atan2(endY-y,endX-x);
        const n=low?1:5;
        for(let i=0;i<n;i++) {
          const offset=i===0?0:cos(i*2.46+clock*17)*39;
          silk(x,y,endX+cos(angle+1.57)*offset,endY+sin(angle+1.57)*offset,i===0?176:64,i%2===0?"ivory":"azure",f,true);
        }
        seal(endX,endY,196,clock*.29,color,f);
        glow(endX,endY,211,color,f);
      }else if(s.t>.47){
        const t=(s.t*3)%1;
        for(let i=-4;i<=4;i++){
          const u=still?.66:(t+(i+4)/9)%1;
          sabre(x+(endX-x)*u+i*22,y+(endY-y)*u,atan2(endY-y,endX-x),88,"azure",f);
        }
      }
      plate("warship_lingxiao_ark",x,y,sz,sz*.61,0,f);
      glow(x,y+31,(firing?132:54),color,.9*f);
    }

    function ultimate(){
      const left=arena.ultCineTimer||0;
      if(left<=0 || arena.titanClimbCine){state.ult=null;return;}
      if(!state.ult||left>state.ult.left+.01){
        const banner=document.getElementById("style-ult-cutin");
        const dual=banner?.classList.contains("dual-bond");
        state.ult={duration:dual?1.65:1.55,type:dual?banner.dataset.partner:detectPrimaryBuildArchetype(game),left};
      }
      state.ult.left=left;
      const v=still?.55:clamp(1-left/state.ult.duration);
      const col=state.ult.type==="thunder"?"iris":state.ult.type==="companion"?"azure":"ivory";
      const fx=arena.player.x,fy=arena.player.y;
      const fade=clamp(4*v)*clamp(5*(1-v));
      const radius=Math.min(w*.37,h*.58);
      plate("splash_ink",fx,fy,radius*2.5,radius*1.3,.31,fade*.65);
      // Partners have different attack planes. Their effects read the same
      // spell timer as the seal and portraits, even during a hit pause.
      if(state.ult.type==="shen"){
        seal(fx,fy,radius*lift(v*3),v*.68,"azure",fade,.68);
        for(let i=0;i<(low?6:12);i++){
          const a=i*tau/(low?6:12)+v*.48;
          const r=radius*(i%2?.72:.96)*lift(v*3);
          curve(t=>{
            const u=Math.sin(Math.PI*t)*r;
            const l=Math.sin(t*tau)*r*.22;
            return [fx+u*cos(a)+l*sin(a),fy+(u*sin(a)-l*cos(a))*.57-u*.29];
          },0,1,55,i%2?"azure":"ivory",fade*.93,17,true);
        }
        plate("spirit_carp",fx,fy-92,radius*1.08,radius*.74,v*.67,fade,"screen");
        return;
      }
      if(state.ult.type==="pei"||state.ult.type==="yan"){
        const mirror=state.ult.type==="yan";
        const n=mirror?8:4;
        for(let i=0;i<n;i++){
          const theta=tau*i/n+.55+(mirror?v*.62:0);
          const u=lift((v-.025*i)*2.7),reach=radius*(1.19-u);
          const x=fx+cos(theta)*reach,y=fy+sin(theta)*reach*.67;
          const k=mirror?"iris":i%2?"blood":"ivory";
          if(mirror)plate("actor_yan",x,y-63,106,155,0,fade*.62,"screen",x>fx);
          silk(fx+cos(theta)*radius*1.4,fy+sin(theta)*radius*.94,x,y,mirror?84:128,k,fade,true);
          sabre(x,y,theta+Math.PI,mirror?128:247,k,fade);
        }
        glow(fx,fy,radius*.72,mirror?"iris":"ivory",fade*lift((v-.3)*5));
        if(v>.4&&!still)spray(fx,fy,(v-.4)/.6,-1.57,radius,low?8:26,mirror?"iris":"blood");
        return;
      }
      if(state.ult.type==="thunder"||state.ult.type==="lu"){
        for(let i=0;i<7;i++){
          const t=(v*3.42+i*.22)%1;
          const target=arena.enemies[i%Math.max(1,arena.enemies.length)];
          const px=target?target.x:fx+sin(i*3.52)*radius,py=target?target.y:fy+cos(i*8.95)*radius*.5;
          const temple=state.ult.type==="lu";
          bolt(px,py,t,temple?"ivory":"iris");
          if(temple)sabre(px,py-294*(1-lift(t)),Math.PI*.5,116,"ivory",fade);
        }
      }else{
        for(let j=0;j<3;j++){
          const a=j*tau/3+v*2.9;
          const path=u=>[fx+radius*sin(a+u*3.9),fy+radius*cos(a+u*3.9)*.46-74];
          curve(path,0,1,87,j%2?"ivory":col,fade*.9,25,true);
        }
        const n=low?10:19;
        for(let i=0;i<n;i++){
          const u=still?.1:lift((v-.31-i*.009)*2.26);
          const th=(i/n)*tau+v*.58;
          const x=fx+(radius*.74*(1-u))*cos(th),y=fy+radius*.44*sin(th)*(1-u)-84*(1-u);
          sabre(x,y,th+Math.PI,136*(1-u)+19,col,fade);
        }
      }
      if(v>.26&&state.ult.type!=="lu") {
        const ratio=clamp((v-.26)*1.51);
        const xx=still?fx:-w*.22+w*1.49*ratio,yy=fy-123*sin(Math.PI*ratio);
        plate(state.ult.type==="companion"?"spirit_crane":"spirit_dragon",xx,yy,540,334,-.11,fade*.86,"screen");
      }
    }
    function mount(p,m,z){
      const flying=m.mountId==="qingluan";
      const key=flying?"spirit_crane":m.mountId==="baize"?"mount_white":"mount_ink_qilin";
      const dir=p.facing||1;
      const y=p.y-z-12+sin(clock*7)*3.5;
      silk(p.x-dir*176,y-49,p.x,y+2,57,flying?"azure":"ivory",.72,true);
      plate(key,p.x,y,203,flying?113:131,0,1,flying?"screen":"source-over",dir<0);
    }
    function clones(p,sq,z){
      const f=clamp(sq.life/.42)*clamp((sq.maxLife-sq.life)*4);
      sq.clones.forEach((cl,i)=>{
        const color=i?"iris":"azure";
        const x=p.x+(cl.x-p.x)*f,y=p.y+(cl.y-p.y)*f-z;
        glow(x,y,75,color,.33);
        silk(x,y,p.x,p.y-z,23,color,.5,true);
        place(x,y,0,f*.7);
        ctx.globalCompositeOperation="screen";
        if(i)ctx.filter="hue-rotate(60deg)";
        actorMotion.companion("actor_player_battle",0,29,cl.facing<0,137,clock,cl.lungeT>0?.4:0);
        ctx.restore();
        for(let j=0;j<3;j++)shard(x-17+j*15,y-94+sin(clock*3+j)*5,Math.PI/2,10,color,f);
      });
    }
    function astral(p,af,z){
      const v=still?1:lift((af.maxLife-af.life)/.51), f=clamp(af.life*1.72);
      const dir=p.facing||1, x=p.x-dir*46, y=p.y-z, size=Math.min(526,h*.61)*v;
      const dark=af.mode==="demonic",color=dark?"blood":"ivory";
      glow(x,y-size*.46,size*.66,color,.64*f);
      plate("gilt_astrolabe",x,y-size*.58,size*.88,size*.88,clock*.23,.65*f,"lighter");
      const key=dark?"avatar_asura_demon":"avatar_taiqing_immortal";
      plate(key,x,y-size*.43,size*.78,size,0,f*.86,"source-over",dir<0);
      for(let i=-3;i<=3;i++){
        const a=-Math.PI/2+i*.42;
        sabre(x+cos(a)*size*.51,y-size*.38+sin(a)*size*.46,a,size*.35,color,f*.86);
      }
      if(af.title)glyph(x-dir*size*.33,y-size*.52,dark?"煞":"道",52,color,f);
    }
    function field(width,height,now,reduced,degrade){
      w=width;h=height;danger=arena.enemies.some(e=>e.state==="windup");
      still=reduced;low=degrade>0||still||danger||arena.enemies.length>9;
      if(state.stage!==arena.stageEpoch)state={stage:arena.stageEpoch};
      clock=still?0:now;
      if(!game)return;
      ctx.save();
      ctx.globalAlpha=danger?.51:.95;
      if(arena.shanheDomain?.active)manuscript(arena.shanheDomain);
      if(arena.domain)domain(arena.domain);
      if(arena.qimenArray?.active)qimen(arena.qimenArray);
      if(SWORD_STANCES[arena.stanceIdx].id==="ring"){
        const p=arena.player;
        for(let j=0;j<3;j++) {
          const a=tau*j/3+clock*2.36;
          curve(u=>[p.x+cos(a+1.6*u)*81,p.y+sin(a+1.6*u)*52],0,1,23,"azure",.75,11,true);
        }
      }
      ultimate();
      if(arena.warshipStrike?.active)ark(arena.warshipStrike);
      ctx.restore();
    }
    return {field,flight,giant,bolt,lightning,thunderOrb,mount,astral,clones};
  })();

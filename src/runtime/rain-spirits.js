  // Rain jade. Damage is swept through the flight segment on simulation ticks;
  // all rendering consumes that same segment or the pool's real center.
  const rainSpirits=(()=>{
    const threshold=.58, cooldown=8.4, full=Math.PI*2;
    const clamp01=n=>Math.max(0,Math.min(1,n));
    const kinds={
      crane:{label:"青鸾引风",icon:"spirit_crane",tone:"#74fff8",range:520,reach:100},
      carp:{label:"赤鲤回潮",icon:"spirit_carp",tone:"#ff9c53",range:370,reach:165}
    };
    let spell=null, recovery=0, stage=-1, oldState="";
    const active=()=> !!(game && (game.raincrest || game.openingChoice || sandboxMode) &&
      !arena.towerArrival && !arena.cloudFlight?.active && !arena.tribulation &&
      !arena.titanDualClash && !arena.titanClimbCine && !arena.defeatPending && !arena.ravineGlide);
    const form=()=>game?.raincrest==="carp"?"carp":"crane";
    function ready(){return active() && recovery<=0 && !spell;}
    function reset(){
      spell=null;recovery=0;stage=arena.stageEpoch;oldState="";
    }
    function destination(auto=false){
      const p=arena.player,k=form(),def=kinds[k];
      const enemies=arena.enemies.filter(e=>e.hp>0);
      const nearest=auto?enemies.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]:null;
      const target=auto ? (swordRoom.rainy?arena.enemies[0]:duelControl.subject?.hp>0?duelControl.subject:nearest):null;
      const dx=(target?.x??pointer.x)-p.x,dy=(target?.y??pointer.y)-p.y;
      const angle=Math.hypot(dx,dy)<3 ? (p.facing<0?Math.PI:0) : Math.atan2(dy,dx);
      const distance=k==="crane" ? def.range: Math.min(def.range,Math.hypot(dx,dy));
      return {k,angle,distance,x:p.x,y:p.y,tx:p.x+distance*Math.cos(angle),ty:p.y+distance*Math.sin(angle),r:def.reach};
    }
    // A successful first contact arms one optional return. The player decides
    // where to receive the returning bird by moving before the second input.
    function windowLeft(){
      if(!spell||spell.reply||!spell.hits.size||stage!==arena.stageEpoch)return 0;
      const start=spell.k==="crane"?.34:.42;
      return spell.age<start?0:clamp01(1-(spell.age-start)/.72);
    }
    function answer(){
      const s=spell,p=arena.player;
      const end=travel(s,s.age);
      const dx=s.k==="crane"?s.x+end*Math.cos(s.angle):s.tx;
      const dy=s.k==="crane"?s.y+end*Math.sin(s.angle):s.ty;
      s.reply={x:dx,y:dy,tx:p.x,ty:p.y,t:0,scored:new Set()};
      s.duration=Math.max(s.duration,s.age+.66);
      if(s.k==="carp"){
        const cap=getCombatStats(game).maxHp;
        p.shieldHp=Math.max(p.shieldHp||0,Math.ceil(cap*.17));
        addFloat("锦鳞护身",p.x,p.y-87,"#ffcd83",18,true);
        updateHud();
      }else{
        addFloat("回风",p.x,p.y-92,"#92fff1",18,true);
      }
      Sound.bianzhong(s.k==="crane"?1318.51:659.26,.084);
      Sound.jadeVoice(s.k,dx,p.x,true);
      return true;
    }
    function returning(s,dt){
      const q=s.reply;
      if(!q)return;
      const last=clamp01(q.t/.44);
      q.t+=dt;
      if(last>=1||s.k!=="crane")return;
      const dx=q.tx-q.x,dy=q.ty-q.y,dist=Math.max(1,Math.hypot(dx,dy));
      for(const e of [...arena.enemies]){
        if(spell!==s)return;
        if(e.hp<=0||q.scored.has(e))continue;
        const u=Math.min(clamp01(q.t/.44),Math.max(last,((e.x-q.x)*dx+(e.y-q.y)*dy)/(dist*dist)));
        if(Math.hypot(e.x-q.x-dx*u,e.y-q.y-dy*u)>65+(e.r||16))continue;
        q.scored.add(e);
        beamHit(s,e,1.27,19,5,Math.atan2(dy,dx));
      }
    }
    function cast(auto=false) {
      if(!game||game.hp<=0||arena.paused||drawerOpen||cutscene.active||photoMode.active||arena.bladeClash||isWelcomeScreenVisible()||
          !active()||arena.clearSettle?.active)return false;
      if(windowLeft()>0)return answer();
      if(!ready()){
        duelControl.speak("灵契调息 "+recovery.toFixed(1)+" 秒");
        return false;
      }
      if(arena.player.meditating)toggleMeditation(false);
      const d=destination(auto);
      const p=arena.player;
      const stat=getCombatStats(game);
      spell={...d,age:0,hits:new Set(),echo:new Set(),power:stat.atk,once:false,next:.28,orbs:0,duration:d.k==="crane"?1.12:1.65};
      stage=arena.stageEpoch;recovery=cooldown;
      p.facing=Math.cos(d.angle)>=0?1:-1;
      p.invuln=Math.max(p.invuln||0,.18);
      p.slashCd=Math.max(p.slashCd,.24);
      if(isSanctumDojoActive())arena.dojoEngageTimer=6;
      setPlayerAnimState("heavy",.36);
      pointer.moveTarget=null;arena.inputBuffer.length=0;
      Sound.triggerDucking(260,.55,2200);
      Sound.jadeVoice(d.k,p.x,d.tx);
      Sound.bianzhong(d.k==="crane"?987.77:493.88,.061);
      return true;
    }
    function cycle() {
      if (!game || arena.paused || !active())return;
      if (!arena.sanctumMode && !sandboxMode) {duelControl.speak("返回洞府后可换契");return;}
      game.raincrest=form()==="crane"?"carp":"crane";
      if (!sandboxMode)saveGame();
      if (swordRoom.active){reset();swordRoom.syncBar();}
      oldState="";
      Sound.pluck(493.88,.18,.07,"sine");
      showToast("已换契 · "+kinds[form()].label);
    }
    function sync(){
      const box=document.getElementById("crest-dock");
      if(!box)return;
      const visible=active()&&!isWelcomeScreenVisible()&&!cutscene.active&&!photoMode.active&&!drawerOpen&&!arena.bladeClash;
      box.hidden=!visible;
      if(!visible)return;
      const id=form(), spec=kinds[id], cd=Math.max(0,recovery),reply=windowLeft(),state=[id,reply,cd.toFixed(1),arena.sanctumMode,sandboxMode,duelControl.spiritAimed].join("/");
      if(state===oldState)return;
      oldState=state;
      box.classList.toggle("answer-now",reply>0);
      box.style.setProperty("--frost",reply>0?"#ffdb79":spec.tone);
      box.style.setProperty("--answer",String(reply*360)+"deg");
      box.style.setProperty("--phase",Math.round(reply?0:cd*360/cooldown)+"deg");
      const icon=document.getElementById("crest-icon");
      if(icon.dataset.kind!==id){icon.dataset.kind=id;icon.src=ART[spec.icon];}
      document.getElementById("crest-title").textContent=reply?(id==="crane"?"回风追击":"锦鳞护身"):spec.label;
      document.getElementById("crest-status").textContent=reply?"再按 0":cd>0?cd.toFixed(1)+" 秒":duelControl.spiritAimed?"松手唤灵":"长按右键";
      document.getElementById("crest-cycle").hidden=!arena.sanctumMode&&!sandboxMode;
      box.classList.toggle("crest-lit",duelControl.spiritAimed);
    }
    function beamHit(s, enemy, scale, post, impulse, direction){
      if(enemy.hp<=0)return;
      if(enemy.destructible){damageBattleProp(enemy,s.power*scale,s.k==="crane"?"wind":"ice");return;}
      enemy.swordMarks=Math.min(6,(enemy.swordMarks||0)+1);
      const previous=arena.currentDmgBucket;
      arena.currentDmgBucket="flying_swords";
      try{damageEnemy(enemy,Math.max(1,Math.round(s.power*scale)),false,post,direction,impulse,true);}
      finally{arena.currentDmgBucket=previous;}
    }
    const travel=(s,t)=>s.distance*clamp01((t-.19)/.49);
    function tick(dt){
      if(stage!==arena.stageEpoch)reset();
      if(!game||arena.paused||cutscene.active||arena.bladeClash||arena.hitStop>.005)return;
      recovery=Math.max(0,recovery-dt);
      if(!spell)return;
      if(!active()||game.hp<=0||arena.clearSettle?.active){spell=null;return;}
      const s=spell;
      const previous=s.age;s.age+=dt;
      if(s.age>=s.duration){spell=null;return;}
      returning(s,dt);
      if(spell!==s)return;
      if(s.k==="crane"){
        if(s.age<.19 || previous>.91)return;
        const lo=travel(s,previous),hi=travel(s,s.age);
        const ux=Math.cos(s.angle),uy=Math.sin(s.angle);
        if(!s.once){s.once=true;Sound.skyLeapWhoosh();Sound.slash(true,1);}
        for(const e of [...arena.enemies,...arena.props.filter(q=>q.destructible)]){
          if(spell!==s)return;
          if(e.hp<=0)continue;
          const dx=e.x-s.x,dy=e.y-s.y,wing=Math.abs(dx*uy-dy*ux),along=dx*ux+dy*uy;
          if(wing>s.r+(e.r||0))continue;
          const span=e.r||18;
          if(previous<.68 && !s.hits.has(e) && along>=lo-span && along<=hi+span){
            s.hits.add(e);
            beamHit(s,e,1.62,23,4,s.angle);
          }
          const u=travel(s,previous-.21),v=travel(s,s.age-.21);
          if(spell===s && s.age>=.4 && s.hits.has(e) && !s.echo.has(e) && along>=u-span && along<=v+span) {
            s.echo.add(e);beamHit(s,e,.91,15,13,s.angle);
          }
        }
        if (hi>=s.distance && lo<s.distance)Sound.pluck(1318.51,.31,.038,"sine");
      }else{
        if(s.age>=s.next && s.orbs<4){
          s.next+=.226;s.orbs++;
          Sound.pluck([392,493.88,587.33,783.99][s.orbs-1],.28,.05);
          for(const e of [...arena.enemies]){
            if(spell!==s)return;
            const dx=s.tx-e.x,dy=s.ty-e.y,d=Math.hypot(dx,dy/.71);
            if(e.hp<=0 || d>s.r+(e.r||18))continue;
            s.hits.add(e);
            beamHit(s,e,.33,6,e.isBoss||(e.isDummy&&!e.sparTrack)?0:Math.min(17,d*.12),Math.atan2(dy,dx));
          }
        }
        if(s.age>=1.17 && !s.once){
          s.once=true;
          Sound.shieldBreakSub();Sound.gourdSipChime();
          let contact=false;
          for(const e of [...arena.enemies,...arena.props.filter(q=>q.destructible)]){
            if(spell!==s)return;
            if(e.hp<=0||Math.hypot(e.x-s.tx,(e.y-s.ty)/.71)>s.r+(e.r||18))continue;
            beamHit(s,e,1.08,22,2,Math.atan2(e.y-s.ty,e.x-s.tx));
            if(!e.destructible)contact=true;
          }
          if(contact&&game&&stage===arena.stageEpoch){
            const cap=getCombatStats(game).maxHp;
            const before=game.hp;
            game.hp=Math.min(cap,before+Math.round(cap*.09));
            if(game.hp>before)addFloat("回潮 +"+(game.hp-before),arena.player.x,arena.player.y-63,"#aaffe3",16);
            updateHud();
          }
        }
      }
    }
    function target(s,preview){
      const c=kinds[s.k].tone;
      ctx.save();
      ctx.strokeStyle=c;ctx.lineWidth=1.8;
      if(s.k==="carp"){
        ctx.translate(s.tx,s.ty);ctx.scale(1,.71);
        ctx.beginPath();ctx.arc(0,0,s.r,0,full);
        ctx.fillStyle=preview?"#ff873529":"#ff541a29";ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.arc(0,0,s.r-6,0,full);ctx.setLineDash([14,9]);ctx.stroke();
      }else{
        ctx.translate(s.x,s.y);ctx.rotate(s.angle);
        const brush=ctx.createLinearGradient(0,0,s.distance,0);
        brush.addColorStop(0,"#2accca04");brush.addColorStop(.54,"#3ebbaa40");brush.addColorStop(1,"#d2ffeb1c");
        ctx.fillStyle=brush;ctx.fillRect(0,-s.r,s.distance,2*s.r);
        ctx.beginPath();ctx.moveTo(0,-s.r);ctx.lineTo(s.distance,-s.r);ctx.lineTo(s.distance,s.r);ctx.lineTo(0,s.r);ctx.stroke();
        for(let i=1;i<6;i++) {
          const x=i*s.distance/6;
          ctx.beginPath();ctx.moveTo(x-8,-12);ctx.lineTo(x+5,0);ctx.lineTo(x-8,12);ctx.stroke();
        }
      }
      ctx.restore();
    }
    function floor(){
      const reply=windowLeft();
      if(reply>0&&!photoMode.active){
        const p=arena.player;
        pigment.place(p.x,p.y+32);
        ctx.scale(1,.52);
        ctx.lineWidth=4;ctx.strokeStyle="#ffe38f";
        ctx.beginPath();ctx.arc(0,0,47,-Math.PI*.5,-Math.PI*.5+full*reply);ctx.stroke();
        pigment.shard(47*Math.sin(full*reply),-47*Math.cos(full*reply),0,12,"ivory");
        ctx.restore();
      }
      if(duelControl.spiritAimed&&ready()&&!photoMode.active){target(destination(),true);return;}
      if(spell && stage===arena.stageEpoch && (spell.k==="carp"?spell.age<1.17:spell.age<.4)){
        ctx.save();ctx.globalAlpha=.55;target(spell,false);ctx.restore();
      }
    }
    return {tick,cast,ready,reset,cycle,form,threshold,sync,floor,windowLeft,get current(){return spell;}};
  })();

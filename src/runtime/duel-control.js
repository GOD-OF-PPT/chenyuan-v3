  // One owner for held inputs, player aim and the short action queue.
  // None of the references here are saved or restored with a character.
  const duelControl = (() => {
    const chargeSec = .25;
    const volleyRange = 450, spread = .38;
    const left = { mouse:false, key:false };
    let pendingRight = false, age = 0, lastEpoch = -1, lock = null, matrix = null;
    let resetDelay = 0, heldLock = false, hintTarget = null, wheelX=0, wheelY=0;
    let notice = "", noticeFor = 0;
    const safeToPlay = () => game && !arena.paused && !cutscene.active && !photoMode.active &&
      !drawerOpen && !isWelcomeScreenVisible() && !arena.defeatPending && !arena.clearSettle?.active &&
      !arena.titanClimbCine && !arena.ravineGlide && game.hp > 0;
    function clearHeld() {
      left.mouse = left.key = false;
      pendingRight = false;
      pointer.down = pointer.worldActive = false;
      pointer.holdTime = age = 0;
      resetDelay = 0;
      if (arena.inputBuffer) arena.inputBuffer.length = 0;
      notice = ""; noticeFor = 0;
    }
    function forget() {
      clearHeld();
      lock = hintTarget = null;
      heldLock = false;
      matrix = null;
      arena.softLockTarget = null;
      pointer.moveTarget = null;
      lastEpoch = arena.stageEpoch;
    }
    function inRange(t,x,y,r) {
      return t && t.hp > 0 && Math.hypot(t.x-x,t.y-y) <= r && (arena.enemies.includes(t) || (t.destructible && arena.props.includes(t)));
    }
    function cycle(direction) {
      if (!safeToPlay() || !direction || arena.bladeClash || arena.cloudFlight?.active) return;
      const p = arena.player;
      const targets = arena.enemies.concat(arena.props.filter(t=>t.kind==='ward_pylon' && t.destructible))
        .filter(t=>inRange(t,p.x,p.y,490))
        .sort((a,b)=>a.x-b.x || a.y-b.y);
      if (!targets.length) return;
      const idx = targets.indexOf(heldLock ? lock : hintTarget);
      const next = idx < 0 ? (direction>0?0:targets.length-1) : (idx+Math.sign(direction)+targets.length)%targets.length;
      lock = hintTarget = targets[next]; heldLock = true;
      wheelX=pointer.x;wheelY=pointer.y;
      arena.softLockTarget = lock;
    }
    function onPointer(ev) {
      const inv = matrix;
      const mx = ev.clientX, my = ev.clientY;
      if (!Number.isFinite(mx) || !Number.isFinite(my)) return;
      pointer.x = inv ? inv.a*mx + inv.c*my + inv.e : mx;
      pointer.y = inv ? inv.b*mx + inv.d*my + inv.f : my;
      if (heldLock && ev.type==="pointermove" && Math.hypot(wheelX-pointer.x,wheelY-pointer.y)>10) {
        const over = overSubject(pointer.x,pointer.y);
        if (over && over !== lock) {
          heldLock = false;
          lock = null;
        }
      }
    }
    function overSubject(x,y) {
      let subject = null, score = Infinity;
      const consider = t => {
        if (t.hp <= 0) return;
        const r = Math.max(28, t.r || 26);
        const d = Math.hypot(t.x-x,(t.y-(t.airborneZ||0)-(t.isBoss?53:28)-y)*.62);
        if (d < r + 17 && d < score) { score = d; subject = t; }
      };
      for (const t of arena.enemies) consider(t);
      for (const t of arena.props) if (t.destructible) consider(t);
      return subject;
    }
    function aim(x,y,a,reach=255,allowProps=true) {
      if (heldLock && !inRange(lock,arena.player.x,arena.player.y,500)) { heldLock = false; lock = null; }
      if (heldLock && inRange(lock,x,y,reach)) return lock;
      const hovered = GamepadSystem.inputMode === "pad" ? null : overSubject(pointer.x,pointer.y);
      if (inRange(hovered,x,y,reach)) return hovered;
      const cone = GamepadSystem.inputMode === "pad" ? 1.50 : 1.03;
      let best = null, score = Infinity;
      const consider = (t,prop) => {
        if (t.hp<=0) return;
        const dx=t.x-x, dy=t.y-y, d=Math.hypot(dx,dy);
        if (d>reach) return;
        const angle = Math.atan2(dy,dx)-a;
        const off=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
        if (off > cone && (d > 78 || prop)) return;
        const prio = t.state==="stun" ? 37 : t.kind==="ward_pylon" ? 24 : t.isBoss ? 12 : 0;
        const rank = d*.53 + off*86 + (prop ? 35 : 0) - prio - (t===hintTarget ? 8:0);
        if (rank<score) {score=rank;best=t;}
      };
      arena.enemies.forEach(e=>consider(e,false));
      if (allowProps) arena.props.forEach(t=>{if(t.destructible)consider(t,true);});
      return best;
    }
    function secondaryMode() {
      const p=arena.player;
      if (arena.bladeClash) return "clash";
      if (arena.cloudFlight?.active) return "reflect";
      if ((p.z||0)>14 && !p.plunging) return "plunge";
      if (arena.astralForm?.active && p.comboWindow<=.15) return "astral";
      if (arena.mountState?.active && p.comboWindow<=.2) return "vault";
      return p.comboWindow>BLADE_RESPONSE.respite && (arena.morphCd||0)<=0 ? "follow" : "burst";
    }
    function speak(msg,time=.65) { notice=msg; noticeFor=time; }
    function stopCharge() {
      pendingRight=false;
      pointer.holdTime=age=0;
    }
    function interrupt(act) {
      if (["jump","dash","swordBlink","soul","tagSwitch","meditate","posture","finisher","ult"].includes(act)) {
        stopCharge();
        arena.inputBuffer.length=0;
        resetDelay = act==="dash" ? .17 : .1;
      } else if (act==="recall") {
        arena.inputBuffer = arena.inputBuffer.filter(i=>i.act!=="slash" && i.act!=="recall");
        resetDelay=.19;
      }
    }
    function pressRight() {
      if (!safeToPlay() || pendingRight) return;
      pointer.moveTarget=null;
      const p=arena.player;
      const grab=arena.enemies.some(e=>e.hp>0 && e.grabWindup && e.state==="windup" &&
        Math.hypot(e.x-p.x,e.y-p.y)<=e.r+155);
      if (secondaryMode()!=="burst" || left.key || left.mouse || grab || bladeExecutionReady(hintTarget,p)) {
        triggerMappedAction("recall");
        return;
      }
      pendingRight=true;
      age=0;
      arena.inputBuffer=arena.inputBuffer.filter(i=>i.act!=="slash");
    }
    function releaseRight() {
      if (!pendingRight) return;
      const elapsed=age;
      stopCharge();
      if (!safeToPlay() || arena.bladeClash || arena.player.plunging) return;
      if (elapsed < chargeSec) {triggerMappedAction("recall");return;}
      if (arena.cloudFlight?.active || arena.mountState?.active || arena.astralForm?.active) return;
      if(elapsed>=rainSpirits.threshold && rainSpirits.ready() && rainSpirits.cast(false)){
        resetDelay=.23;
        return;
      }
      // The release is aimed manually. It never fires a stale combo when a key was cancelled.
      releaseChargedSwordVolley();
      arena.player.slashCd=Math.max(arena.player.slashCd,.16);
      resetDelay=.18;
    }
    function pressLeft(keyboard) {
      if (!safeToPlay()) return;
      if (arena.bladeClash) { pumpBladeClashInput();return; }
      stopCharge();
      if (keyboard) left.key=true;
      else {left.mouse=true;pointer.down=true;pointer.worldActive=true;}
      pointer.moveTarget=null;
      triggerMappedAction("slash");
    }
    function releaseLeft(keyboard) {
      if (keyboard) left.key=false;
      else {left.mouse=false;pointer.down=pointer.worldActive=false;}
    }
    function blockReason(act) {
      const p=arena.player;
      const cooldown={slash:p.slashCd,dash:p.dashCd,recall:p.recallCd,ult:p.ultCd,swordBlink:p.blinkCd,jump:p.jumpCd,
        soul:arena.soulCd,ally:p.allyCd,pet:arena.petUltCd,tagSwitch:arena.tagSwitchCd}[act];
      if (act==="finisher" && (arena.swordIntent||0)<100) return "剑意 "+Math.floor(arena.swordIntent||0)+" / 100";
      if (act==="jump" && p.z>18) return "空中右键 · 坠劈";
      return cooldown>.22 ? "调息 "+cooldown.toFixed(1)+" 秒" : "";
    }
    function queue(act) {
      const reason=blockReason(act);
      if (reason && !["slash","dash"].includes(act)) { speak(reason); return; }
      if (act==="dash" && arena.player.dashCd>.19) {speak(reason||"一闪调息中",.4);return;}
      const tempo = act==="slash" ? .21 : act==="recall" ? .19 : .17;
      const next={act,ttl:tempo,epoch:arena.stageEpoch,mode:act==="recall"?secondaryMode():null};
      // Only one pending strike; a dodge or defensive cancel always gets first refusal.
      arena.inputBuffer=arena.inputBuffer.filter(it=>it.act!==act && !(act==="slash" && it.act==="recall"));
      if (act==="dash" || act==="jump") arena.inputBuffer.unshift(next);
      else arena.inputBuffer.push(next);
      arena.inputBuffer.length=Math.min(2,arena.inputBuffer.length);
    }
    function flush(dt) {
      const list=arena.inputBuffer;
      for (let i=0;i<list.length;) {
        const it=list[i];
        if (it.epoch!==arena.stageEpoch || (it.mode && it.mode!==secondaryMode())) {list.splice(i,1);continue;}
        if (canExecuteActionImmediately(it.act)) {
          list.splice(i,1);
          executeActionImmediate(it.act,true);
          return;
        }
        it.ttl-=dt;
        if (it.ttl<=0) list.splice(i,1);
        else i++;
      }
    }
    function step(dt) {
      if (lastEpoch!==arena.stageEpoch) forget();
      if (!safeToPlay() || arena.bladeClash) {
        if (left.mouse||left.key||pendingRight||arena.inputBuffer.length) clearHeld();
        return;
      }
      const p=arena.player;
      noticeFor=Math.max(0,noticeFor-dt);
      resetDelay=Math.max(0,resetDelay-dt);
      if (pendingRight) {
        const before=age;
        pointer.holdTime=age=Math.min(2,age+dt);
        if(before<rainSpirits.threshold && age>=rainSpirits.threshold && rainSpirits.ready()) Sound.bianzhong(659.25,.068);
        if (before < chargeSec && age >= chargeSec) Sound.pluck(988,.16,.044,"sine");
      }
      const toward=Math.atan2(pointer.y-p.y,pointer.x-p.x);
      hintTarget=heldLock && inRange(lock,p.x,p.y,490) ? lock : aim(p.x,p.y,toward,255,!arena.sanctumMode);
      if (!(left.key||left.mouse) || p.meditating || p.plunging || pendingRight || resetDelay>0 ||
          arena.inputBuffer.length || !canExecuteActionImmediately("slash")) return;
      if (a11ySettings.autoComboAssist && secondaryMode()==="follow" && p.comboStep===2 && !p.z) {
        triggerMappedAction("recall");
      } else executeActionImmediate("slash",false);
    }
    return {
      aim, onPointer, cycle, step, interrupt, queue, flush, forget, clearHeld,
      pressLeft, releaseLeft, pressRight, releaseRight, secondaryMode, speak,
      get notice(){return noticeFor>0?notice:"";},
      get locked(){return heldLock;},
      get subject(){return hintTarget;},
      get charging(){return pendingRight && age>.08;},
      get charge(){return pendingRight?Math.min(1,age/chargeSec):0;},
      get chargeSec(){return chargeSec;},
      get spiritAimed(){return pendingRight && age>=rainSpirits.threshold && rainSpirits.ready();},
      get heldSeconds(){return pendingRight ? age : 0;},
      get spread(){return spread;},
      get volleyRange(){return volleyRange;},
      camera(m){matrix = m && typeof m.inverse==="function" ? m.inverse() : null;}
    };
  })();

  // The title practice room is a throwaway sandbox, never an alternate save.
  const swordRoom=(()=>{
    let mode="",counter="gold_parry",relic="frost_sword";
    const modes={
      jade:"按 0 朝指针唤灵，金环出现再按 0 追招。点击下方灵契可立即试放。",
      cuts:"左键按一至四次接右键，依次是挑月、穿云、归潮、落星。停手后按住右键，扇面亮金再松开。",
      counter:"金芒近身时按空格迎击。切换下方招式，练习闪避、跃起和拼刀。",
      aspects:"1 / 2 / 3 换兵器，反引号换姿态。左键起手，在金线耗尽前按右键。",
      arts:"选一种法宝按 E 展开剑域。按 X 施展奥义，4 化三清，5 展画，6 唤仙舟，O 化身。"
    };
    const responses={
      gold_parry:["金反","金芒将尽时按空格迎击，成功后立即用左键追斩。"],
      red_peril:["红闪","红色杀招临身时按空格闪开，趁凝时追击。"],
      low_sweep:["青跃","等青色地波靠近时跳起，左键追击，右键坠劈。"],
      blade_clash:["擒拼","迎着擒投按右键截击，出现压制条后连按左键。"]
    };
    const item=(id,title)=>`<button type="button" data-spar-choice="${id}">${title}</button>`;
    function syncBar() {
      const room=document.getElementById("blade-room");
      room.dataset.mode=mode;
      for(const tab of room.querySelectorAll("[data-room-mode]")) tab.setAttribute("aria-pressed",String(tab.dataset.roomMode===mode));
      const hint=document.getElementById("spar-hint");
      hint.textContent=mode==="counter"?responses[counter][1]:modes[mode];
      const pick=document.getElementById("spar-choices");
      if(mode==="jade") pick.innerHTML=item("crane","青鸾引风")+item("carp","赤鲤回潮")+item("recite","重温初遇");
      else if(mode==="counter") pick.innerHTML=Object.entries(responses).map(([id,v])=>item(id,v[0])).join("");
      else if(mode==="arts") pick.innerHTML=Object.values(RELICS).map(v=>item(v.id,v.name)).join("");
      else if(mode==="aspects") pick.innerHTML=[["sword","飞剑"],["spear","龙枪"],["chakram","剑轮"],["posture","切换姿态"]].map(x=>item(...x)).join("");
      else pick.innerHTML="";
      for (const b of pick.querySelectorAll("button")) {
        b.setAttribute("aria-pressed",String(b.dataset.sparChoice===(mode==="jade"?rainSpirits.form():mode==="arts"?relic:mode==="counter"?counter:game.weaponForm)));
      }
    }
    function prepare(next) {
      if(!sandboxMode || !game || !hasOwn(modes,next)) return;
      game.raincrest=game.raincrest||"crane";
      document.getElementById("arcana-vault-wrap").classList.remove("open");
      mode=next;
      const base=mode==="jade"||mode==="cuts"||mode==="counter";
      arena.playableCharId="player";
      arena.stanceIdx=0;
      arena.stageIdx=0;
      game.realm=base?"qi":"spirit";
      game.weaponForm="sword";
      game.loadout.relic=relic;
      game.aids.shen=!base;
      game.bonusSwords=base?0:2;
      game.tutorialDismissed=true;
      game.openingChoice="help";
      game.seenCutscenes.opening_scroll=true;
      game.seenCutscenes.prologue_rescue=true;
      clearCinematicClashOverlays();
      resetRuntimeCombatOverrides();
      arena.dojoMode=mode==="counter"?counter:"static";
      enterSanctumHub({skipSave:true});
      transitionStageScene(mode==="jade"?"arena_wilderness":"arena_practice",null,{instant:true});
      arena.props=[];
      game.pet=base?{id:null,level:0,skills:{tier3:null,tier5:null}}:{id:"sword_spirit",level:4,skills:{tier3:"fury_fang",tier5:null}};
      arena.nearbyProp=null;
      arena.enemies=[];
      setDojoMode(arena.dojoMode);
      arena.swordIntent=arena.astralEnergy=arena.bondSynergy=100;
      const p=arena.player;
      const st=getCombatStats(game); game.hp=st.maxHp; game.mp=st.maxMp;
      Object.assign(p,{x:canvas.width*.45,y:canvas.height*.54,comboStep:0,comboWindow:0,
        dashTimer:0,dashCd:0,slashCd:0,recallCd:0,ultCd:0,allyCd:0,blinkCd:0,jumpCd:0,
        invuln:0,shieldHp:0,vx:0,vy:0,facing:1});
      for(const key of ["morphCd","switchMorphCd","ultCineTimer","soulCd","astralCd","astralBombCd","petUltCd",
                         "sanqingCd","shanheCd","warshipCd","mountCd","qimenCd","tagSwitchCd"])arena[key]=0;
      if(mode==="counter")p.x=canvas.width*.54-89;
      if(mode==="jade" && arena.enemies[0]?.isDummy){
        p.x=canvas.width*.395;
        const dummy=arena.enemies[0];
        arena.enemies=[[.537,.54],[.625,.453],[.65,.616]].map(([x,y],i)=>({
          ...dummy,uid:"spar_illusion_"+i,art:"enemy_wolf",name:"雾狼幻影",r:26,
          x:x*canvas.width,y:y*canvas.height,sparTrack:{x,y},facing:-1
        }));
      }
      pointer.x=canvas.width*.54;pointer.y=p.y;
      duelControl.forget();
      bladeShow.reset();
      rainSpirits.reset();
      syncBar();
      updateHud();
      focusBattlefield();
    }
    function enter(){
      document.getElementById("welcome-screen").style.display="none";
      document.getElementById("title-custom-drawer").classList.remove("open");
      document.getElementById("btn-toggle-origin").setAttribute("aria-expanded","false");
      document.getElementById("blade-room").hidden=false;
      document.body.classList.add("sparring");
      game.ownedRelics=Object.keys(RELICS);
      game.relicStars=Object.fromEntries(game.ownedRelics.map(id=>[id,3]));
      game.equippedSoul="thunder_lord";
      game.unlockedSouls=["thunder_lord"];
      prepare("jade");
    }
    function leave(){
      document.body.classList.remove("sparring");
      document.getElementById("blade-room").hidden=true;
      document.getElementById("arcana-vault-wrap").classList.remove("open");
      clearTransientInputs();bladeShow.reset();
      arena.dojoMode="static";
      arena.dojoSession=null;
      mode="";counter="gold_parry";relic="frost_sword";
    }
    function allowKey(code) {
      if(code==="Digit0")return true;
      if(["KeyM","KeyT","KeyN","KeyL","Digit7","Digit8","Digit9","BracketLeft","BracketRight","Backslash",keybinds.hub.kb,keybinds.meditate.kb].includes(code))return false;
      if(mode==="jade"||mode==="cuts"||mode==="counter")return [keybinds.slash.kb,keybinds.recall.kb,keybinds.dash.kb,keybinds.jump.kb,"ShiftLeft","ShiftRight",
          "KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(code);
      return true;
    }
    function click(t){
      if(t.id==="spar-reset" || t.dataset.roomMode) {
        prepare(t.dataset.roomMode||mode); return true;
      }
      if(!t.dataset.sparChoice)return false;
      const id=t.dataset.sparChoice;
      if(mode==="jade"){
        rainSpirits.reset();duelControl.clearHeld();
        if(id==="recite")playCustomDialogueLines(theatre.script("opening_scroll",game),()=>{syncBar();focusBattlefield();},"opening_scroll");
        else if(id==="crane"||id==="carp"){
          game.raincrest=id;
          syncBar();focusBattlefield();
          rainSpirits.cast(true);
        }
        return true;
      }
      if(mode==="counter" && hasOwn(responses,id)) {counter=id;prepare(mode);}
      if(mode==="arts" && hasOwn(RELICS,id)) {relic=id;prepare(mode);triggerMappedAction("ult");}
      if(mode==="aspects"){
        if(id==="posture")triggerMappedAction("posture");
        else if(["sword","spear","chakram"].includes(id))cycleWeaponArsenalForm(id);
        syncBar();focusBattlefield();
      }
      return true;
    }
    return {enter,leave,allowKey,click,syncBar,
      get active(){return !!mode && sandboxMode;},
      get rainy(){return mode==="jade"&&sandboxMode;},
      get basic(){return mode==="jade"||mode==="cuts"||mode==="counter";}};
  })();


  // Moon theatre. Scene selection, player decisions, text playback and the
  // transcript are separate from progression and the arena's pause tokens.
  const theatre = (() => {
    const $ = id => document.getElementById(id);
    const words = {
      lu_intro: ["山门这半截石梯是我年轻时亲手砌的。你爬了这么远，只想问一个问题的话，想问什么？",
        "懂得等风的人，才有余力看天。等一场灵潮，你就知道我为什么住在这里了。",
        "锁妖塔？好，老夫替你出这趟盘缠。记得抬头看看塔顶，那里有个缺口，是我留下的。"],
      shen_return: ["火候正好，你来替我看一会儿炉子？我只剩一张空凳，特意没让别人坐。",
        "上回给你的那丸丹，苦不苦？这次我往里添了一小撮桂花。",
        "这种草只长在山阴。你为了我，绕去了那么远的地方啊。"],
      pei_meet: ["往上就一条栈道。我是裴照。带我一程，还是咱们比一比谁走得快？",
        "那就说好。遇到剑尖朝着你的，归我。剑尖朝着我的，你别光看。","来！先说清楚，掉进潭里的人，明天请喝酒。"],
      yan_stone: ["凡人的名字在雨里待不了几年。趁我手还稳，你想留在这碑上的，是哪几个字？",
        "破庙，山雨。好。别处的仙人爱写年号，还是这四个字有滋味。","这一笔别太重。往后你要是想添上别人的名字，还得留点地方。"],
      pei_echo: ["我数到三，你从左边进。等一下……你手上拿的那瓶，是灵露还是酒？",
        "算你有良心。喏，你护住我的背，我替你取了三株月华莲。","两株？巧了，我也是。这次算平手。"],
      lu_teach: ["下面那些孩子等了你一早上。你打算教他们哪一剑？",
        "你把灵玉都分出去了。多年以后，或许还会有人记得这一堂课。","好。起剑收剑，三句话讲完。剩下的日子，够他们自己去悟。"],
      shen_pact: ["山里闹了疫病，药庐今晚要往三十六户人家送药。你能留下来帮我吗？",
        "这几瓶正好够。等你上天门那天，我也会在山脚下替你守着。","有这笔钱就能让船家连夜送药。你把手给我，我先给你系一根平安线。"],
      yan_mirror: ["镜子里那个人，连一头狼都怕。他若开口求你，肯认他做自己么？",
        "那就好。往后的雷劫，他也会陪你走完。"],
      pei_pact: ["天门那么大，容得下两道剑痕吧？我打算把我的留在你旁边。",
        "砂留在这。等你抬手，我就知道何时出剑。","好酒！我若先醉了，就劳你把我的剑也带上。"],
      lu_farewell: ["山门的石阶又缺了一角。老夫想，等你回来了，咱们一起补上。",
        "药在包袱最里头。别光顾着赶路，夜里记得歇脚。"],
      yan_gate: ["笔在这里。最后一行，我不替你写。",
        "别急着回答。等你过了那道门，想怎么写，就怎么写。"]
    };
    // What the protagonist actually says. Keep numeric costs in the rule table.
    const replies={
      lu_intro:["为何偏偏挑今天上山？","能否借我一盏灯？我想夜探锁妖塔。"],
      shen_return:["我看火，你坐下。那炉药还要多久？","山阴的草，你闻闻，是不是这一味？"],
      pei_meet:["一起走。盘缠我出，你来带路。","比一场。谁先上山，谁先挑剑。"],
      yan_stone:["就写破庙、山雨。","请刻下我的道号。"],
      pei_echo:["是灵露。你歇一歇，我替你看着。","一人一边，看谁采到的莲花多。"],
      lu_teach:["先把灵玉分给他们。今天人人都能练。","教他们怎样收剑，三句话就够了。"],
      shen_pact:["这两颗回春丹你拿去，咱们分头送。","我出船钱，药材从下游运来。"],
      yan_mirror:["是我。那天我的手一直在抖。"],
      pei_pact:["把砂撒在这里，待我抬手。","那就喝一杯。酒醒之前，我们都别走。"],
      lu_farewell:["一言为定。最后一阶，等我来砌。"],
      yan_gate:["好。等我回来，再向你借一回笔。"]
    };
    const crestKey = () => (typeof combatIntent !== "undefined" && typeof combatIntent.primaryBindingOnly === "function"
      ? combatIntent.primaryBindingOnly("spiritCrest")
      : "") || "0";
    const bonds = {
      crane:{title:"唤醒青鸾",line:"我去引风。等风掀开它们的眼睛，你就往石阶上走。",note:()=>`穿阵击退群敌，命中再按 ${crestKey()} 召回追击`},
      carp:{title:"放出赤鲤",line:"借我一捧雨水。我要让这石坪，变成一条河。",note:()=>`聚敌回血，命中再按 ${crestKey()} 结成护盾`}
    };
    const cost = {
      help:{title:"和她同行",note:"沈清禾入队 · 获青莲药师袍，气血 +34，减伤 +4"},
      trade:{title:"接过旧剑",note:"常驻飞剑 +1 · 获惊鸿青霜剑，剑攻 +10，暴击 +4%"}
    };
    const script=(key,g)=>{
      const shen=(text,add={})=>({speaker:"沈清禾",role:"悬壶医修",art:"char_shen",text,...add});
      const hero=(text,add={})=>({speaker:"顾长青",role:"山行客",art:"char_player",text,...add});
      if(key==="opening_scroll")return [
        shen("别动。你若再往前走一步，那盏灯就会照见你。",{scene:"lantern",aside:"青岚山脚，子夜。三道爪痕一直拖到门内。"}),
        hero("你脚边的狼，怎么系着药庐的铃铛？",{aside:"檐下传来三声脆响。剑匣里的残玉，跟着亮了。"}),
        shen("是我养大的。天门碎了以后，它们就不认人了。你匣里那两枚玉符……还能唤醒哪一枚？",
          {decision:"bond",choices:Object.entries(bonds).map(([id,v])=>({id,label:v.title,detail:typeof v.note==="function"?v.note():v.note}))})
      ];
      if(key==="prologue_rescue")return [
        shen((g.firstCrest||g.raincrest)==="carp"?"水退了。你看，铃铛还在。一条鱼竟能把整座山的雨都唤来。":"它们跟着那只青鸟往林子里去了。多谢你，没叫它们再撞上剑锋。"),
        hero("给我看看你的伤。……这片金屑和铃铛上沾的是同一种东西。"),
        shen("我叫沈清禾。山里还有一头狼王，我认得去它巢穴的路。要是你习惯独行，就把我师父的剑带上吧。",
          {decision:"gift",choices:Object.entries(cost).map(([id,v])=>({id,label:v.title,detail:v.note}))})
      ];
      return null;
    };
    const backdrops=["scene_opening","still_mountain","arena_secret","still_valley","arena_terrace"];
    const chapters=["山雨初鸣","洞府开炉","寒潭镜心","古冢剑魄","法则共鸣","九霄天门"];
    const artName={char_shen:"shen",char_player:"player",char_pei:"pei",char_lu:"lu",char_yan:"yan",
      actor_shen:"shen",actor_lu:"lu",actor_pei:"pei",actor_yan:"yan",actor_player_battle:"player"};
    const memory=[];
    let run=null, timer=null, finishing=null, auto=false, logOpen=false, lineSerial=0;
    function cancelText(){
      if(timer!==null) clearTimeout(timer);
      timer=null;finishing=null;
    }
    function reset(){
      cancelText();auto=false;logOpen=false;run=null;
      memory.length=0;
      const bar=$("story-dialogue-bar");
      if(bar){bar.classList.remove("has-log","has-lines","is-choosing");bar.removeAttribute("data-stage");}
    }
    function begin(lines,scene){
      const previous=cutscene.active && run;
      cancelText();
      if(!previous) {memory.length=0;auto=false;}
      run={lines,scene,issued:false,epoch:arena.stageEpoch,header:null};
      logOpen=false;
    }
    function stamp(speaker,text) {
      if(memory.length>49)memory.shift();
      memory.push({speaker,text});
    }
    function replay(on) {
      const panel=$("theatre-archive");
      logOpen=!!on;
      if (on)auto=false;
      $("story-dialogue-bar").classList.toggle("has-log",logOpen);
      panel.hidden=!on;
      $("chronicle").setAttribute("aria-expanded",String(on));
      if(on) {
        if(finishing)finishing();
        panel.innerHTML=memory.map(v=>`<article><strong>${escapeHtml(v.speaker)}</strong><p>${escapeHtml(v.text)}</p></article>`).join("");
        panel.scrollTop=panel.scrollHeight;
        $("chronicle").focus({preventScroll:true});
      }
      $("auto-lines").setAttribute("aria-pressed",String(auto));
    }
    function page(){
      return cutscene.lines[cutscene.idx];
    }
    function toggleAuto() {
      if(logOpen || !page() || page().choices?.length) return;
      auto=!auto;$("auto-lines").setAttribute("aria-pressed",String(auto));
      if(!finishing) schedule();
    }
    function schedule() {
      clearTimeout(timer);timer=null;
      if(auto&&!logOpen&&cutscene.active&&!page()?.choices?.length) {
        const token=lineSerial;
        const delay=Math.max(1850,Math.min(5100,780+Array.from(page().text).length*66));
        timer=setTimeout(function resume(){
          if(token!==lineSerial || !auto || !run || logOpen || !cutscene.active || page()?.choices?.length)return;
          if(document.hidden || $("modal-backdrop").classList.contains("open")){timer=setTimeout(resume,300);return;}
          advanceCutscene(false);
        },delay);
      }
    }
    function render(line) {
      if(!run)begin(cutscene.lines,"");
      cancelText();
      const serial=++lineSerial;
      const bar=$("story-dialogue-bar"), chooser=$("dlg-choices-box"),next=$("btn-dlg-next"),skip=$("btn-dlg-skip");
      const who=line.speaker==="顾长青" ? game.name : line.speaker;
      const key=run.scene||"";
      const subject=artName[line.art];
      const chapter=Math.max(0,Math.min(5,arena.stageIdx>=4?(game.realm==="nascent"?4:5):arena.stageIdx||0));
      const boss=key.startsWith("boss_pre");
      const intro=key==="opening_scroll"||key==="prologue_rescue";
      const warm=subject==="shen" && (key==="answer" || (key==="prologue_rescue"&&!line.decision));
      const art=warm?"portrait_shen_warm":subject?"portrait_"+subject:line.art;
      const places={sect:"still_mountain",cave:"still_home",secret:"arena_secret",terrace:"still_valley"};
      const loc=line.storyId && STORIES.find(st=>st.id===line.storyId)?.location;
      const landscape=line.scene==="lantern"?"still_shen":intro?"scene_opening":
        places[loc] || (arena.sanctumMode?"still_home":backdrops[arena.stageIdx]||"scene_opening");
      const img=$("dlg-portrait-img");
      const photo=$("theatre-photo");
      const choosing=!!line.choices?.length;
      const title=run.header || (intro?"山雨初鸣":line.storyId?STORIES.find(s=>s.id===line.storyId)?.name:arena.sanctumMode?"听雨小叙":chapters[chapter]);
      run.header=title;
      bar.dataset.stage=line.scene==="lantern"?"still":subject?"person":"monster";
      bar.dataset.story=subject||"foe";
      bar.classList.add("open");
      bar.classList.toggle("is-choosing",choosing);
      if(photo.dataset.art!==landscape) {
        photo.src=ART[landscape]||ART.scene_opening;photo.dataset.art=landscape;
      }
      if(img.dataset.art!==art || bar.dataset.stage==="still"){
        img.src=ART[art]||ART[line.art]||ART.char_player;
        img.dataset.art=art;
        if(!isReducedMotionActive() && img.animate)img.animate([{opacity:0,transform:"translateX(28px)"},{opacity:1,transform:"translateX(0px)"}],{duration:365,easing:"cubic-bezier(.18,.63,.32,1)"});
      }
      img.alt=who||"";
      $("story-place").textContent=title;
      $("theatre-number").textContent=intro?"序":boss?"迎战":arena.sanctumMode?"故人":"卷"+["一","二","三","四","五","六"][chapter];
      $("dlg-speaker-name").textContent=who;
      $("dlg-role-seal").textContent=line.role;
      $("dlg-note").textContent=line.aside||"";
      $("dlg-note").hidden=!line.aside;
      $("theatre-step").textContent=String(cutscene.idx+1).padStart(2,"0")+"  /  "+String(cutscene.lines.length).padStart(2,"0");
      $("theatre-position").style.setProperty("--read",String((cutscene.idx+1)/cutscene.lines.length));
      const txt=$("dlg-text-content");
      const glyphs=Array.from(String(line.text||""));
      txt.setAttribute("aria-label",line.text||"");
      txt.textContent="";
      stamp(who,line.text);
      run.issued=false;
      if(choosing)auto=false;
      replay(false);
      next.hidden=choosing;
      skip.hidden=choosing && !!line.decision;
      skip.textContent=choosing?"稍后再谈":"跳过";
      $("auto-lines").hidden=choosing;
      const action=line.finalBtnLabel?.replace(/\s*[▸›]+\s*$/u,"") || (cutscene.idx+1<cutscene.lines.length?"继续":boss?"迎战":"收卷");
      next.querySelector("b").textContent=action;
      chooser.replaceChildren();
      chooser.hidden=!choosing;
      chooser.style.display=choosing?"grid":"none";
      if(choosing) {
        captureHeldKeysInto(cutscene.heldKeysUntilRelease);
        cutscene.inputGuardUntil=performance.now()+DIALOGUE_INPUT_GUARD_MS;
        for(const [i,opt] of line.choices.entries()){
          const btn=document.createElement("button");
          btn.type="button";btn.dataset.theatreAnswer=String(i);
          const stampKey=line.decision==="bond"?"spirit_"+opt.id:line.decision==="gift"?(opt.id==="help"?"char_shen":"relic_frost_sword"):null;
          btn.disabled=!line.decision&&!canAffordStoryOpt(game,opt);
          btn.innerHTML=`<i>${["壹","贰","叁","肆"][i] || i+1}</i><span><b>${escapeHtml(replies[line.storyId]?.[i]||opt.label)}</b><small>${escapeHtml(opt.detail||"")}${btn.disabled?" · 物资不足":""}</small></span><em>›</em>`;
          if(stampKey && ART[stampKey]){
            const token=document.createElement("img");
            token.src=ART[stampKey];token.alt="";token.draggable=false;
            btn.dataset.seal=opt.id;btn.insertBefore(token,btn.querySelector("span"));
          }
          chooser.append(btn);
        }
      }
      const stage=$("theatre-copy");
      stage.scrollTop=0;
      const read=()=>{
        if(serial!==lineSerial)return;
        clearTimeout(timer);
        txt.textContent=glyphs.join("");
        txt.classList.remove("speaking");finishing=null;
        schedule();
      };
      if(isReducedMotionActive()||choosing||line.instant)read();
      else {
        let i=0;finishing=read;txt.classList.add("speaking");
        function speak(){
          if(serial!==lineSerial||!finishing)return;
          if(i>=glyphs.length)return read();
          const g=glyphs[i++];
          txt.textContent=glyphs.slice(0,i).join("");
          timer=setTimeout(speak,/[，！？。……]/.test(g)?120:28);
        }
        speak();
      }
      const focus=choosing ? chooser.querySelector("button:not(:disabled)") || skip : next;
      focus.focus({preventScroll:true});
      Sound.dialogueCue(subject);
    }

    function choose(index, fromClick = false){
      const line=page(), opt=line?.choices?.[index];
      if(!run||run.epoch!==arena.stageEpoch || run.issued || !cutscene.active || !opt || logOpen || (!fromClick && isCutsceneInputGuarded()))return;
      if(!line.decision && !canAffordStoryOpt(game,opt))return;
      run.issued=true;
      stamp(game.name,replies[line.storyId]?.[index]||opt.label);
      if(!line.decision) {
        if(!resolveStoryChoice(line.storyId,opt.id,true))run.issued=false;
        return;
      }
      const hero={speaker:"顾长青",art:"char_player",role:"山行客"};
      if(line.decision==="bond"){
        game.raincrest=opt.id;
        game.firstCrest=opt.id;
        game.seenCutscenes.opening_scroll=true;
        if(Array.isArray(game.journal))game.journal.unshift("破庙初见 · "+opt.label);
        if(!sandboxMode)saveGame();
        updateHud();
        const ck=crestKey();
        cutscene.lines=[...cutscene.lines,{...hero,text:bonds[opt.id].line,aside:`按 ${ck} 唤灵，或长按右键至第二声再松开。金环亮起时再按 ${ck} 追招。`,finalBtnLabel:"破门入雨"}];
      }else if(line.decision==="gift"){
        run.gift=opt.id;
        cutscene.lines=[...cutscene.lines,{speaker:"沈清禾",art:"char_shen",role:"悬壶医修",
          text:opt.id==="help"?"走慢些，我跟得上。若有危险，唤我一声。":"拿稳了。要是找不到归路，就朝山间灯火多的地方走。",
          aside:opt.id==="help"?"已择青莲灵契 · 下一战可按 R 唤沈清禾":"已择惊鸿剑诀 · 额外一柄飞剑",finalBtnLabel:"动身"}];
      }
      cutscene.inputGuardUntil=performance.now()+300;
      advanceCutscene(false);
    }
    function progress(skip){
      if(!run||!cutscene.active||logOpen||isCutsceneInputGuarded())return;
      const l=page();
      if(!skip&&finishing){finishing();return;}
      if(l?.choices?.length && (l.decision||!skip))return;
      if(skip){
        const required=cutscene.lines.findIndex((l,i)=>i>cutscene.idx&&l.decision);
        if(required>=0) {
          cutscene.idx=required;
          renderCutsceneStep();
          return;
        }
      }
      cutscene.inputGuardUntil=performance.now()+210;
      advanceCutscene(skip);
    }
    function click(el){
      if(!cutscene.active||!el||$("modal-backdrop").classList.contains("open"))return false;
      const box=el.closest("#story-dialogue-bar");
      if(!box)return false;
      const b=el.closest("button");
      if(b?.id==="chronicle")replay(!logOpen);
      else if(logOpen){ if(!el.closest("#theatre-archive"))replay(false); }
      else if(b?.id==="auto-lines")toggleAuto();
      else if(b?.id==="btn-dlg-skip")progress(true);
      else if(b?.dataset.theatreAnswer!==undefined)choose(Number(b.dataset.theatreAnswer), true);
      else if(!b||b.id==="btn-dlg-next")progress(false);
      return true;
    }
    function key(ev) {
      if(!cutscene.active)return;
      const code=ev.code;
      const active=document.activeElement;
      if(code==="Tab"){
        if(logOpen){ev.preventDefault();$("chronicle").focus();return;}
        trapFocusInContainer(ev,$("story-dialogue-bar"));return;
      }
      if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyR","KeyA","KeyE","Space","Escape","Enter","NumpadEnter","Digit1","Digit2","Digit3","Digit4"].includes(code))return;
      ev.preventDefault();
      if(ev.repeat || cutscene.heldKeysUntilRelease.has(code))return;
      if(code==="KeyR"){replay(!logOpen);return;}
      if(logOpen){
        if(["Escape","Enter","NumpadEnter"].includes(code))replay(false);
        else if(code==="ArrowUp"||code==="ArrowDown")$("theatre-archive").scrollBy(0,code==="ArrowDown"?84:-84);
        return;
      }
      if(code==="KeyA"){toggleAuto();return;}
      if(code==="Escape"){
        if(isCutsceneInputGuarded(code,ev.repeat))return;
        cutscene.heldKeysUntilRelease.add(code);
        progress(true);
        return;
      }
      if(isCutsceneInputGuarded(code,ev.repeat))return;
      if(/^Digit[1-4]$/.test(code)){choose(Number(code.slice(-1))-1, false);return;}
      if(code.startsWith("Arrow")&&page()?.choices){
        const opts=Array.from($("dlg-choices-box").querySelectorAll("button:not(:disabled)"));
        if(!opts.length)return;
        const dir=["ArrowUp","ArrowLeft"].includes(code)?-1:1;
        opts[(opts.indexOf(active)+dir+opts.length)%opts.length].focus();return;
      }
      if(["Enter","NumpadEnter","KeyE","Space"].includes(code)){
        cutscene.heldKeysUntilRelease.add(code);
        if(active?.closest?.("#story-dialogue-bar") && active.tagName==="BUTTON")click(active);
        else progress(false);
      }
    }
    function finish(){
      const data=run;
      reset();
      return data?.gift;
    }
    return {script,words,begin,render,finish,click,key,reset};
  })();

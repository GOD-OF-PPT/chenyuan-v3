// Deterministic browser simulation. The first context injects threats and damage.
// The six-volume run starts fresh and uses action inputs and accelerated simulation ticks.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createTestEnv, loadChromium, resolveExecutablePath} from './e2e/lib/harness.mjs';

const src=process.argv[2]||'web/public/playable-v3.html';
const url=/^https?:/.test(src)?src:pathToFileURL(path.resolve(src)).href;
const browser=await (await loadChromium()).launch({headless:true,executablePath:resolveExecutablePath()});
let env,page;
const tick=ms=>page.clock.fastForward(ms);
const capture=async name=>{
  if(process.env.CY_CAMPAIGN_SHOTS)await page.screenshot({
    path:path.join(process.env.CY_CAMPAIGN_SHOTS,name+'.jpg'),quality:92
  });
};
async function click(sel) {
  const item=page.locator(sel).first();
  assert.ok(await item.count(),'Missing control '+sel);
  await item.dispatchEvent('click');
}
async function dialogue() {
  if(!await page.locator('#story-dialogue-bar.open').count())return;
  await tick(450);
  await click('#btn-dlg-skip');
  await tick(450);
  assert.equal(await page.locator('#story-dialogue-bar.open').count(),0,'Dialogue must release input');
}
async function modal() {
  for(let i=0;i<40;i++){
    const choice=await page.evaluate(()=>{
      if(!document.querySelector('#modal-backdrop.open'))return '';
      return ['#btn-overflow-smelt-new','[data-soul-choice="keep"]','[data-destiny-fruit]','[data-draft-id]','[data-action="confirm-volume-recap"]','[data-modal-close]']
        .find(q=>document.querySelector('#modal-content '+q))||'unhandled';
    });
    if(!choice){
      await tick(520);
      if(!await page.locator('#modal-backdrop.open').count())return;
      continue;
    }
    if(choice==='unhandled')throw Error('Unexpected modal');
    await tick(430);
    await click('#modal-content '+choice);
  }
  throw Error('Repeated modal');
}
async function probe() {
  const result=await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__;
    const {game,arena}=d.getState(),p=arena.player,e=arena.enemies[0];
    arena.runBoons.push('sword_echo');
    arena.slashEchoCounter=2;
    d.fireManualSlash();
    const echo=arena.projectiles.filter(pr=>pr.kind==='wave');
    d.stepArena(1/60);
    const distinctPiercing=echo.length===3 && new Set(echo.map(pr=>pr.pierced)).size===3 &&
      echo.every(pr=>pr.pierce && pr.pierced instanceof Set);
    arena.projectiles=[];
    const checks=[];
    for(const [type,t] of [['gold',.8],['gold',.2],['red',.18],['low',.15],['grab',.14]]) {
      Object.assign(e,{state:'windup',timer:t,perilous:type==='red',lowSweepWindup:type==='low',grabWindup:type==='grab',x:p.x+80,y:p.y,hp:1000});
      p.dashCd=0;
      const old=d.getEncounterTelemetry();
      d.triggerDashParry();
      const after=d.getEncounterTelemetry();
      checks.push([after.parryCount-old.parryCount,after.dodgeCount-old.dodgeCount]);
    }
    const {maxHp}=d.getCombatStats(game);
    for(let i=0;i<6 && !arena.defeatPending;i++){
      p.invuln=0;
      d.hurtPlayer(maxHp*20,{sourceName:'妖狼',moveName:'疾冲扑咬',isHeavy:true});
    }
    return {checks,distinctPiercing,defeat:!!arena.defeatPending,review:!!document.querySelector('#defeat-review-panel')};
  });
  assert.deepEqual(result.checks,[[0,0],[1,0],[0,1],[0,0],[0,0]]);
  assert.equal(result.distinctPiercing,true);
  assert.ok(result.defeat && result.review);
  await tick(450);
  await capture('defeat');
  await click('[data-defeat-act="retreat-sanctum"]');
  assert.ok(await page.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().arena.sanctumMode));
  const idle=await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__;
    for(let i=0;i<240;i++)d.stepArena(1/60);
    return d.getDojoTrainingState().hits;
  });
  assert.equal(idle,0,"An idle home visit must not start a duel");
  env.assertZeroRuntimeErrors();
  await env.cleanup();
}
async function fight(stage) {
  return page.evaluate(stage=>{
    const d=window.__CHENYUAN_DEBUG__;
    const {arena,game}=d.getState(),p=arena.player;
    const move=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:code}));
    const press=code=>{move(code,true);move(code,false);};
    const st=d.getCombatStats(game);
    const boss=arena.enemies.find(e=>e.isBoss);
    const input=(dx,dy)=>{
      move('KeyD',dx>30);move('KeyA',dx<-30);move('KeyW',dy<-26);move('KeyS',dy>26);
    };
    d.focusBattlefield();
    let i=0;
    for(;i<60*160;i++) {
      const range=e=>Math.hypot(e.x-p.x,e.y-p.y);
      const target=arena.enemies.filter(e=>!e.isTreasure && !e.isDummy && e.hp>0).sort((a,b)=>range(a)-range(b))[0];
      if(!target || arena.paused || arena.defeatPending)break;
      if(i%12===0) {
        const ward=arena.props.find(pr=>pr.destructible && pr.hp>0 && /ward|pylon/.test(pr.id));
        const focus=ward || target;
        input(focus.x-p.x,focus.y-p.y);
        if(arena.bladeClash)press('Space');
        else if(arena.enemies.some(e=>e.state==='windup' && e.timer<.22 && !e.lowSweepWindup && !e.grabWindup) && !p.dashCd)d.triggerDashParry();
        else if(arena.groundSweeps.some(s=>!s.vaulted && Math.abs(range(s)-s.r)<48))press('KeyZ');
        else if(!(i%72) && !arena.morphCd && p.comboWindow>.25)d.recallAndDetonateSwords();
        else if(!p.slashCd)d.fireManualSlash();
        if(game.hp < st.maxHp*.55 && !(i%48))d.useQuickHealingPill();
        if(!(i%120) && stage>0) {
          if(!p.allyCd)d.summonAllyCoop();
          if(!p.ultCd)press('KeyE');
          if(!arena.soulCd && stage>=2)press('KeyC');
          if(stage>=4 && !arena.sanqingCd)press('Digit4');
          if(stage===5 && !arena.warshipCd)press('Digit6');
        }
        if(arena.swordIntent>=100 && !(i%72))press('KeyX');
      }
      d.stepArena(1/60);
    }
    input(0,0);
    for(let k=0;k<65 && !arena.paused && !arena.defeatPending;k++)d.stepArena(1/60);
    return {boss:boss?.name,prelude:!!boss?.vanguard,life:boss?.maxHp,attack:st.atk,seq:boss?.atkSeq||0,time:+(i/60).toFixed(1),hp:game.hp,xp:game.xp,defeat:!!arena.defeatPending,
      remaining:arena.enemies.filter(e=>!e.isTreasure && e.hp>0).map(e=>[e.name,e.hp,e.state]),modal:d.getActiveModalKind()};
  },stage);
}
async function cultivate(){
  await page.evaluate(()=>window.__CHENYUAN_DEBUG__.enterSanctumHub());
  await modal(); await tick(500);
  if(await page.evaluate(()=>{const {game,realmSpec}=window.__CHENYUAN_DEBUG__.getState();return game.xp<realmSpec.xpCap;})){
    await page.keyboard.press('KeyB');
    const info=await page.evaluate(()=>{
      const d=window.__CHENYUAN_DEBUG__,{game,arena,realmSpec}=d.getState();
      let i=0;
      for(;game.xp<realmSpec.xpCap && arena.player.meditating && i<12000;i++)d.stepArena(1/60);
      return {full:game.xp>=realmSpec.xpCap,sec:+(i/60).toFixed(1)};
    });
    assert.ok(info.full,'Meditation must fill the current realm');
    console.log('  洞府吐纳',info.sec,'s');
  }
  await page.keyboard.press('KeyB'); await tick(450);
  await capture('tribulation');
  const mode=await page.evaluate(()=>document.querySelector('#modal-content [data-trib-start]')?.dataset.tribStart);
  assert.ok(mode,'Readable tribulation controls');
  await click('[data-trib-start="'+mode+'"]');
  return page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__,{game,arena}=d.getState();
    if(!arena.tribulation)throw Error('Tribulation did not begin');
    for(let i=0;arena.tribulation && !arena.defeatPending && i<850;i++){
      if(!arena.player.dashCd && arena.tribulation.strikes.some(s=>s.t>.61 && !s.parried && !s.hit))d.triggerDashParry();
      d.stepArena(1/60);
    }
    return {realm:game.realm,grade:arena.lastTribulationSummary?.qualityLabel,hp:game.hp,parries:arena.lastTribulationSummary?.parryCount,
      defeat:!!arena.defeatPending,trialCompleted:game.trialCompleted,sealed:d.getBreakthroughBossGate(game)?.locked};
  });
}
async function nextFloor(floor){
  await tick(560); await modal();
  const route=await page.evaluate(floor=>{
    const d=window.__CHENYUAN_DEBUG__,{arena}=d.getState();
    const ids=d.getSelectableNextNodeIds(), options=ids.map(id=>arena.dungeonMap.nodes[id]);
    const distinct=options.length<2 || options[0].climate!==options[1].climate;
    const spring=arena.props.find(pr=>pr.kind==='immortal_spring');
    if(spring)d.interactWithProp(spring);
    const boon=arena.props.find(pr=>pr.kind==='boon_stele');
    if(boon)d.interactWithProp(boon);
    return {distinct,id:ids[floor===1?1:0],boon:!!boon};
  },floor);
  assert.ok(route.id && route.distinct,JSON.stringify(route));
  if(route.boon){await tick(450);await click('[data-pick-run-boon]');}
  await page.evaluate(()=>window.__CHENYUAN_DEBUG__.openDungeonMapModal());
  await tick(450);
  if(floor===0)await capture('route');
  await click('[data-dungeon-node="'+route.id+'"]');
  await dialogue();
}
async function fresh(){
  env=await createTestEnv(browser,url,{reducedMotion:'reduce'});
  page=await env.openPage('campaign');
  await page.clock.install({time:new Date('2026-01-02T09:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-02T09:00:01Z'));
  await page.addInitScript(()=>{
    let seed=8761;
    Math.random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  });
  await page.goto(url);
  await tick(640);
  await click('#btn-start-new');
  await dialogue();
}
try {
  await fresh();
  await probe();
  await fresh();
  const prologue=await fight(-1);
  console.log('破庙',prologue);
  assert.equal(prologue.remaining.length,0);
  await dialogue();
  await tick(520);
  const pedestal=await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__,{arena,game}=d.getState();
    const pr=arena.props.find(pr=>pr.kind==='pedestal' && pr.choice==='help');
    if(pr)d.interactWithProp(pr);
    return game.openingChoice;
  });
  assert.equal(pedestal,'help');
  const realms=['mortal','qi','foundation','golden','nascent','spirit','ascended'];
  for(let i=0;i<6;i++){
    await modal();
    const gate=await page.evaluate(()=>{
      const d=window.__CHENYUAN_DEBUG__;
      return d.getBreakthroughBossGate(d.getState().game);
    });
    assert.ok(gate.locked,'Gate opened too early at '+i);
    assert.equal(gate.stageIdx,Math.min(4,i));
    const stories=await page.evaluate(()=>{
      const d=window.__CHENYUAN_DEBUG__,{game}=d.getState();
      const outcomes=[];
      for(const story of d.getAvailableCompanionStories(game)){
        const opt=story.options.find(o=>!o.cost && !o.stonesCost) || story.options.find(o=>o.stonesCost);
        if(!opt)throw Error(story.id);
        outcomes.push([d.resolveStoryChoice(story.id,opt.id),d.resolveStoryChoice(story.id,opt.id)]);
      }
      return {outcomes,total:Object.keys(game.choices).length};
    });
    assert.ok(stories.outcomes.every(([first,twice])=>first && !twice));
    assert.equal(stories.total,[0,1,4,6,8,11][i]);
    const departed=await page.evaluate(idx=>{
      const d=window.__CHENYUAN_DEBUG__,{arena}=d.getState();
      const door=arena.props.find(pr=>pr.kind==='portal' && !pr.toTower && pr.nextIdx===idx);
      if(!door)throw Error('No onward portal at stage '+idx);
      d.interactWithProp(door);
      return arena.stageIdx===idx && !!arena.dungeonMap;
    },gate.stageIdx);
    assert.equal(departed,true);
    await dialogue();
    console.log('第'+(i+1)+'卷',gate.bossName);
    for(let floor=0;floor<5;floor++){
      const data=await fight(i);
      console.log('  '+(floor+1)+'层',data.time,'s',data.hp,'hp',data.xp,'xp',data.boss||'',data.life||'',data.attack,data.seq);
      if(data.remaining.length || data.defeat)throw Error(JSON.stringify(data));
      if(floor===4){
        assert.ok(data.boss);
        assert.ok(data.seq>0,'A guardian needs a readable attack');
        assert.equal(data.prelude,i===4);
        await dialogue();
        await capture('recap-'+(i+1));
        await modal();
      } else await nextFloor(floor);
    }
    const status=await page.evaluate(()=>{
      const d=window.__CHENYUAN_DEBUG__,{game}=d.getState();
      return {gate:d.getBreakthroughBossGate(game),stars:d.getTotalStageStars(game),vanguard:game.vanguardStars,trialCompleted:game.trialCompleted};
    });
    assert.equal(status.gate.locked,false);
    if(i===4)assert.ok(status.vanguard>0 && !status.trialCompleted && status.stars<=12);
    if(i===5)assert.ok(status.trialCompleted && status.stars>=5);
    const next=await cultivate();
    console.log('  渡劫',next);
    assert.equal(next.realm,realms[i+1]);
    if(i===4)assert.equal(next.sealed,true);
    env.assertZeroRuntimeErrors();
  }
  await tick(650);
  assert.equal(await page.locator('[data-choose-ending]').count(),3);
  await capture('endings');
  const save=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
  for(const ending of ['sword_sovereign','carefree_sage']){
    const branch=await createTestEnv(browser,url,{reducedMotion:'reduce'});
    try{
      const instance=await branch.openPage(ending);
      await branch.continueSavedGame(instance,save,{dismissOnboarding:false});
      await instance.evaluate(()=>window.__CHENYUAN_DEBUG__.openEndingModal());
      await instance.waitForTimeout(520);
      await instance.click('[data-choose-ending="'+ending+'"]');
      const entry=await instance.evaluate(()=>window.__CHENYUAN_DEBUG__.getMetaState().hallOfLives[0]);
      assert.equal(entry.endingId,ending);
      assert.match(entry.grade,/^[SABC]$/);
      branch.assertZeroRuntimeErrors();
    } finally {await branch.cleanup();}
  }
  await click('[data-choose-ending="mortal_guardian"]');
  const final=await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__,{game}=d.getState();
    return {life:game.lifeRecorded,id:game.ending,hall:d.getMetaState().hallOfLives.length,stars:d.getTotalStageStars(game)};
  });
  assert.ok(final.life && final.hall===1 && final.id==='mortal_guardian');
  await page.reload();
  await tick(600);
  await click('#btn-continue-save');
  assert.equal(await page.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().game.ending),final.id);
  env.assertZeroRuntimeErrors();
  console.log('六卷模拟完成',final);
} catch(err) {
  console.error(await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__,s=d?.getState();
    return {state:s?.game?.realm,pause:d?.getPauseTokens(),modal:d?.getActiveModalKind(),
      msg:document.querySelector('#modal-backdrop.open')?.innerText.slice(0,180),
      dlg:document.querySelector('#story-dialogue-bar.open')?.innerText.slice(0,140)};
  }).catch(()=>null),env.runtimeErrors.slice(0,2));
  throw err;
} finally {await env.cleanup();await browser.close();}


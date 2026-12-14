/**
 * Chromium integration tests. One new, disposable profile per scenario. A
 * fixture unlocks endgame content. The game handles input, awards, return
 * transitions and saving. See docs/试炼验收.md for the accelerated steps.
 */
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {chromium} from "playwright-core";

const file = process.env.TRIALS_HTML || "web/public/playable-v3.html";
const dir = process.env.TRIALS_OUT || "output/trials-v3";
fs.mkdirSync(dir,{recursive:true});
// Freeze the tested bytes so that a simultaneous developer rebuild cannot mix
// two different versions in a single report. The game is a self-contained HTML.
const bytes = fs.readFileSync(file);
const sha256 = createHash("sha256").update(bytes).digest("hex");
const snapshot = path.join(dir,"trial-"+process.pid+"-"+sha256.slice(0,12)+".html");
fs.writeFileSync(snapshot,bytes,{flag:"wx"});
const url = pathToFileURL(path.resolve(snapshot)).href;
const report = {file,sha256,results:[]};
const browser = await chromium.launch();
const seedPage = await browser.newPage();
await seedPage.goto(url);
const fixture = await seedPage.evaluate(() => {
  const api=window.__CHENYUAN_DEBUG__;
  const game=api.createFreshGame("青岚试剑","sword_bone");
  Object.assign(game,{
    realm:"spirit", openingChoice:"help", stones:1400, bonusStarPts:34,
    aids:{shen:true}, bondTiers:{shen:1}, tutorialDismissed:true,
    seenCutscenes:{opening_scroll:true,prologue_rescue:true,enter_sect:true,enter_secret:true,enter_sword_mound:true,enter_terrace:true},
    defeatedStageBosses:{0:true,1:true,2:true,3:true}
  });
  return {key:api.persistence.STORAGE_KEY, raw:JSON.stringify({game,stageIdx:3,stanceIdx:0,towerMode:false,sanctumMode:true})};
});
await seedPage.close();

async function state(p) {
  return p.evaluate(() => {
    const api=window.__CHENYUAN_DEBUG__, {game:g,arena:a}=api.getState();
    const pick = h => h && ({
      realm:h.realm, stones:h.stones, hp:h.hp, xp:h.xp, wins:h.wins, retreats:h.retreats || 0,
      stars:h.bonusStarPts, lit:h.litStars?.length || 0, curios:h.spireCurios, spire:h.bestSpireFloor||0,
      title:h.titleUnlocked, rush:h.rushBestGrade, tower:h.towerBest, floor:h.towerFloor,
      cloud:h.cloudSeaCleared, guard:h.sectDefenseCleared, inventory:h.inventory,
      expedition:h.expeditions?.assignments, gear:h.gearBag?.map(x=>x.uid), bosses:h.defeatedStageBosses,
      attack:h.atkFlatBonus, months:h.elapsedMonths, goals:h.goalStats, achievements:h.achievements, seals:h.unlockedSouls,
    });
    const raw=localStorage.getItem(api.persistence.STORAGE_KEY);
    return {
      hub:a.sanctumMode, paused:a.paused, practice:api.isPracticeModeActive(),
      modes:[a.towerMode && "tower",a.bossRush?.active && "rush",a.celestialSpire?.active && "spire",
        a.sectDefense?.active && "guard",a.cloudFlight?.active && "sky",a.customSeedRun?.active && "workshop"].filter(Boolean),
      modal:document.querySelector("#modal-backdrop.open #modal-content")?.innerText.slice(0,170) || "",
      enemies:a.enemies.filter(e=>!e.isDummy && !e.isTreasure).map(e=>e.id),
      tokens:api.telemetry.getPauseTokens().map(t=>t.owner),
      runtime:pick(g), disk:pick(JSON.parse(raw||"{}").game), health:g.hp,
      guardGrade:g.sectDefenseBestGrade,cloudGrade:g.cloudSeaBestGrade,
      wave:a.sectDefense?.wave, depth:a.celestialSpire?.floor, bout:a.bossRush?.bout,
      score:{rush:api.getMetaState().bestRushGrade,spire:api.getMetaState().bestSpireFloor,cloud:api.getMetaState().cloudSeaClears}
    };
  });
}
const click=(p,selector)=>p.locator(selector).first().click();
const key=(p,k)=>p.keyboard.press(k);
const shot=async(p,name)=>p.screenshot({path:path.join(dir,name+".jpg"),quality:85});
const checkActive=async(p,mode,practice=false)=>{
  const s=await state(p);
  assert.deepEqual(s.modes,[mode],"unexpected mode "+JSON.stringify(s));
  assert.equal(s.practice,practice);
  assert.equal(s.paused,false);
  assert.ok(s.enemies.length>0);
  return s;
};
const checkHub=async(p)=>{
  await p.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().arena.sanctumMode);
  // Formal clears may enqueue new soul choices. Retain the current seal.
  for(let i=0;i<8;i++) {
    const keep=p.locator('#modal-backdrop.open [data-soul-choice="keep"]').first();
    if(!await keep.isVisible()) break;
    await keep.click();
    await p.waitForTimeout(120);
  }
  const s=await state(p);
  assert.equal(s.hub,true);
  assert.equal(s.practice,false);
  assert.deepEqual(s.tokens,[]);
  assert.deepEqual(s.modes,[]);
  assert.deepEqual(s.enemies,[]);
  assert.ok(s.health>0);
  return s;
};
function sameProgress(s,before) {
  for (const key of ["runtime","disk","score"]) assert.deepEqual(s[key],before[key],"practice leaked "+key+" "+JSON.stringify([s[key],before[key]]));
}
async function enter(p,mode) {
  if (mode==="tower") {
    await key(p,"m");
    await click(p,'[data-map-node="tower"]');
    await click(p,'[data-map-enter="tower"]');
  } else if (mode==="rush" || mode==="workshop") {
    await click(p,"#btn-pavilion-menu");
    await click(p,"#btn-boss-rush");
    if (mode==="workshop") await click(p,'#modal-backdrop [data-action="open-workshop"]');
  } else if (mode==="guard" || mode==="sky") {
    await key(p,"m");
    await click(p,mode==="guard"?'#modal-backdrop [data-action="start-sect-defense"]':'#modal-backdrop [data-action="start-cloud-sea"]');
  } else await key(p, {stars:"n",expedition:"8",spire:"l"}[mode]);
}
async function clearWave(p) {
  // Route through the real damage and death handlers. This is a time shortcut,
  // not a claim about unassisted fight difficulty.
  const result=await p.evaluate(()=>{
    const api=window.__CHENYUAN_DEBUG__, {arena:a}=api.getState();
    const start=a.enemies.filter(e=>!e.isDummy && !e.isTreasure);
    for (const e of start) {
      for(let i=0; i<8 && a.enemies.includes(e); i++)
        api.damageEnemy(e,e.maxHp*100,true,10000,0,0,true);
    }
    return {count:start.length,left:start.filter(e=>a.enemies.includes(e)).map(e=>[e.id,e.hp])};
  });
  assert.ok(result.count,"expected active hostiles");
  assert.deepEqual(result.left,[]);
  return result.count;
}
async function retreat(p) {
  await p.evaluate(()=>{
    const api=window.__CHENYUAN_DEBUG__, {game,arena}=api.getState();
    Object.assign(arena.player,{invuln:0,shieldHp:0});
    game.hp=1;
    api.hurtPlayer(5000,{sourceName:"试炼",moveName:"验收致命一击",isHeavy:true});
  });
  await click(p,'[data-defeat-act="retreat-sanctum"]');
  return checkHub(p);
}
const cases=[];
const test=(name,fn)=>cases.push({name,fn});


test("tower",async(p,log)=>{
  await enter(p,"tower");
  const s=await checkActive(p,"tower");
  await shot(p,"tower");
  log.units=await clearWave(p);
  const first=await state(p);
  assert.equal(first.runtime.tower,s.runtime.floor);
  assert.equal(first.runtime.floor,s.runtime.floor+1);
  await p.evaluate(()=>{
    const api=window.__CHENYUAN_DEBUG__, {arena:a}=api.getState();
    const gate=a.props.find(v=>v.kind==="tower_next");
    api.interactWithProp(gate);
  });
  await checkActive(p,"tower");
  const after=await retreat(p);
  assert.equal(after.disk.tower,first.runtime.tower);
});
test("guard",async(p,log)=>{
  await enter(p,"guard");
  const start=await checkActive(p,"guard");
  await shot(p,"guard");
  log.waves=[];
  for(let i=1;i<=3;i++) {
    await p.waitForFunction(n=>{
      const a=window.__CHENYUAN_DEBUG__.getState().arena;
      return a.sectDefense?.wave===n && a.enemies.some(e=>!e.isTreasure) && !a.waveTransitioning;
    },i);
    log.waves.push(await clearWave(p));
  }
  await p.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().game.sectDefenseCleared);
  log.grade=(await state(p)).guardGrade;
  await click(p,'#modal-backdrop [data-modal-close]');
  const after=await checkHub(p);
  assert.equal(after.disk.guard,true);
  assert.ok(after.runtime.stones>=start.runtime.stones+320);
});
test("guard-loss",async(p)=>{
  await enter(p,"guard");
  await checkActive(p,"guard");
  await p.evaluate(()=>{
    const a=window.__CHENYUAN_DEBUG__.getState().arena;
    const d=a.sectDefense;
    d.coreHp=0.001;
    Object.assign(a.enemies[0],{x:d.coreX,y:d.coreY});
  });
  await click(p,'#modal-backdrop [data-modal-close]');
  const after=await checkHub(p);
  assert.ok(!after.disk.guard && !after.runtime.guard);
});
test("sky",async(p,log)=>{
  await enter(p,"sky");
  const before=await checkActive(p,"sky");
  await key(p,"Space");
  await shot(p,"sky");
  await p.evaluate(()=>{
    const {arena:a}=window.__CHENYUAN_DEBUG__.getState();
    a.projectiles.push({x:a.player.x+50,y:a.player.y,vx:-1,vy:0,life:1,r:4,kind:"orb",friendly:false,dmg:1});
  });
  await p.mouse.click(852,408,{button:"right"});
  log.deflected=await p.evaluate(()=>{
    const c=window.__CHENYUAN_DEBUG__.getState().arena.cloudFlight;
    return [c.barrelRolls,c.deflectedCount];
  });
  assert.ok(log.deflected.every(n=>n>=1));
  await clearWave(p);
  await p.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().arena.cloudFlight?.bossSpawned);
  await clearWave(p);
  await p.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().game.cloudSeaCleared);
  const after=await state(p);
  log.grade=after.cloudGrade;
  assert.equal(after.disk.cloud,true);
  assert.ok(after.runtime.stones>=before.runtime.stones+180);
  assert.deepEqual(after.modes,[]);
  await key(p,"h");
  await checkHub(p);
});
test("stars",async(p,log)=>{
  await enter(p,"stars");
  const stars=p.locator("#modal-backdrop [data-light-star]");
  assert.equal(await stars.count(),28);
  await shot(p,"stars");
  for(let i=0;i<28;i++) await stars.nth(i).click();
  const s=await state(p);
  log.stars=s.runtime.lit;
  assert.equal(s.runtime.lit,28);
  await stars.first().click();
  assert.equal((await state(p)).runtime.lit,28);
  await key(p,"Escape");
  const hub=await checkHub(p);
  assert.equal(hub.disk.lit,28);
});
test("expedition",async(p,log)=>{
  await enter(p,"expedition");
  const first=p.locator('[data-exp-node="qinglan_vein"]');
  assert.equal(await p.locator("[data-exp-node]").count(),5);
  assert.ok(await p.locator("#btn-claim-expedition").isDisabled());
  assert.ok(await first.locator('[value="yan"]').isDisabled());
  await first.selectOption("shen");
  await shot(p,"expedition");
  assert.ok(await p.locator('[data-exp-node="qingyun_peak"] [value="shen"]').isDisabled());
  await key(p,"Escape");
  await checkHub(p);
  await enter(p,"tower");
  await checkActive(p,"tower");
  await p.evaluate(()=>{window.__CHENYUAN_DEBUG__.getState().game.expeditions.tickTimer=0.01;});
  await p.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().game.expeditions.bankedStones>0);
  await key(p,"h");
  const before=await checkHub(p);
  await enter(p,"expedition");
  await click(p,"#btn-claim-expedition");
  assert.ok(await p.locator("#btn-claim-expedition").isDisabled());
  await key(p,"Escape");
  const after=await checkHub(p);
  log.gain=after.runtime.stones-before.runtime.stones;
  assert.ok(log.gain>0);
  assert.equal(after.disk.expedition.qinglan_vein,"shen");
  assert.equal(after.disk.stones,after.runtime.stones);
});


for (const skip of [false,true]) {
  test(skip?"spire-practice":"spire",async(p,log)=>{
    const before=await state(p);
    await enter(p,"spire");
    const start=skip?9:1;
    await click(p,'#modal-backdrop [data-start-spire="'+start+'"]');
    await checkActive(p,"spire",skip);
    log.floors=[];
    for(let floor=start;floor<=9;floor++){
      const a=await state(p);
      assert.equal(a.depth,floor);
      log.floors.push(await clearWave(p));
      if(!skip) {
        const draft=p.locator("#modal-backdrop [data-pick-curio]");
        await draft.first().waitFor();
        if(floor===1) await shot(p,"spire");
        await draft.first().click();
      }
    }
    await click(p,'#modal-backdrop [data-action="enter-sanctum"]');
    const after=await checkHub(p);
    if (skip) sameProgress(after,before);
    else {
      assert.equal(after.runtime.spire,9);
      assert.equal(after.disk.spire,9);
      assert.equal(after.score.spire,9);
      assert.ok(Object.values(after.runtime.curios).length>0);
      assert.ok(Object.values(after.runtime.curios).every(n=>n>0 && n<=3));
    }
  });
  test(skip?"rush-practice":"rush",async(p,log)=>{
    const before=await state(p);
    await enter(p,"rush");
    const start=skip?7:1;
    await click(p,'#modal-backdrop [data-start-rush="'+start+'"]');
    await checkActive(p,"rush",skip);
    log.bouts=[];
    for(let i=start;i<=7;i++){
      await p.waitForFunction(bout=>{
        const {arena:a}=window.__CHENYUAN_DEBUG__.getState();
        return a.bossRush?.bout===bout && !a.waveTransitioning && a.enemies.some(e=>!e.isTreasure);
      },i);
      log.bouts.push((await state(p)).enemies);
      if(i===7) {
        await shot(p,skip?"titan-practice":"titan");
        const broken=await p.evaluate(()=>{
          const api=window.__CHENYUAN_DEBUG__, a=api.getState().arena;
          const e=a.enemies.find(e=>e.isTitan);
          for(const id of ["left_claw","right_halberd"]) {
            a.lockedTitanPart=id;
            api.damageEnemy(e,e.maxHp*100,true,10000,0,0,true);
          }
          return e.titanCollapsed && e.hp>0;
        });
        assert.ok(broken,"titan body gate");
        // This button pulses continuously, so click its actual centre.
        const button=p.locator("#titan-climb-btn");
        await button.waitFor();
        const rect=await button.boundingBox();
        await p.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
        await p.waitForFunction(()=>{
          const a=window.__CHENYUAN_DEBUG__.getState().arena;
          return a.enemies.some(e=>e.isTitan && e.climbExecuted && e.titanParts.brow_eye.broken);
        });
      }
      await clearWave(p);
    }
    await click(p,'#modal-backdrop [data-action="return-hub-after-rush"]');
    const after=await checkHub(p);
    if (skip) sameProgress(after,before);
    else {
      log.grade=after.runtime.rush;
      assert.ok(["S","A","B","C"].includes(log.grade));
      assert.equal(after.disk.rush,log.grade);
      assert.equal(after.score.rush,log.grade);
    }
  });
}
for(const outcome of ["win","loss","leave","replay","bad-seed"]) {
  test("workshop-"+outcome,async(p,log)=>{
    const before=await state(p);
    await enter(p,"workshop");
    const seed=await p.evaluate(()=>window.__CHENYUAN_DEBUG__.encodeWorkshopSeed({boss1:5,boss2:1,hazards:2,affixes:1,curioIdx:2}));
    const invalid=seed.slice(0,-2)+(seed.endsWith("FF")?"00":"FF");
    log.seed=outcome==="bad-seed"?invalid:seed;
    await p.fill("#inp-workshop-seed",log.seed);
    if (outcome==="bad-seed") {
      await click(p,"#btn-import-seed");
      assert.ok(!((await state(p)).practice));
      assert.equal(await p.inputValue("#inp-workshop-seed"),invalid);
    }
    await click(p,"#btn-launch-workshop");
    if (outcome==="bad-seed") {
      const rejected=await state(p);
      assert.equal(rejected.practice,false,"invalid CY22 seed launched an encounter");
      assert.deepEqual(rejected.modes,[]);
      assert.match(await p.innerText("#ws-seed-status"),/校验|无效|有误/);
      sameProgress(rejected,before);
      return;
    }
    const active=await checkActive(p,"workshop",true);
    assert.deepEqual(active.enemies,["serpent","sky_roc"]);
    assert.ok(Object.values(active.runtime.curios).includes(2));
    assert.deepEqual(active.disk,before.disk);
    await p.evaluate(()=>{
      const api=window.__CHENYUAN_DEBUG__;
      api.getState().game.stones+=1000;
      api.saveGame();
    });
    assert.deepEqual((await state(p)).disk,before.disk);
    if(outcome==="loss") {
      sameProgress(await retreat(p),before);
      return;
    }
    if(outcome==="replay"){
      await clearWave(p);
      await click(p,"#btn-ws-victory-replay");
      const replay=await checkActive(p,"workshop",true);
      assert.deepEqual(replay.enemies,active.enemies);
      assert.deepEqual(replay.runtime.curios,active.runtime.curios);
      await key(p,"h");
    } else if(outcome==="win") {
      await shot(p,"workshop");
      await clearWave(p);
      await click(p,"#btn-ws-victory-sanctum");
    } else await key(p,"h");
    sameProgress(await checkHub(p),before);
  });
}
for (const mode of ["spire","rush"]) {
  test(mode+"-practice-loss",async(p)=>{
    const before=await state(p);
    await enter(p,mode);
    const jump=mode==="rush"?7:9;
    await click(p,'#modal-backdrop [data-start-'+mode+'="'+jump+'"]');
    await checkActive(p,mode,true);
    sameProgress(await retreat(p),before);
  });
  test(mode+"-queued-return",async(p)=>{
    await enter(p,mode);
    await click(p,'#modal-backdrop [data-start-'+mode+'="1"]');
    await checkActive(p,mode);
    await clearWave(p);
    await key(p,"h");
    await checkHub(p);
    await p.waitForTimeout(910);
    await checkHub(p);
  });
}
for (const mode of ["spire","rush","sky"]) {
  test(mode+"-loss",async(p)=>{
    await enter(p,mode);
    if(mode!=="sky") await click(p,'#modal-backdrop [data-start-'+mode+'="1"]');
    const before=await checkActive(p,mode);
    const after=await retreat(p);
    assert.equal(after.runtime.retreats,before.runtime.retreats+1);
    assert.equal(after.disk.retreats,after.runtime.retreats);
    assert.equal(after.runtime.spire,0);
    assert.ok(!after.runtime.cloud && !after.runtime.rush);
  });
}

async function run({name,fn}) {
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[], row={name,status:"fail",errors};
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(3800);
  try {
    await p.addInitScript(({key,raw})=>localStorage.setItem(key,raw),fixture);
    await p.goto(url);
    await click(p,"#btn-continue-save");
    await checkHub(p);
    await fn(p,row);
    assert.deepEqual(errors,[]);
    row.status="pass";
  } catch(e) {
    row.message=e.message.slice(0,950);
    row.at=e.stack.split("\n").filter(s=>s.includes("trials-v3")).slice(0,2);
    row.state=await state(p).catch(()=>null);
    await shot(p,name+"-failed").catch(()=>{});
    process.exitCode=1;
  } finally {
    await p.close();
    report.results.push(row);
    fs.writeFileSync(path.join(dir,"results.json"), JSON.stringify(report,null,2));
    console.log(name,row.status,row.message?.slice(0,180)||"");
  }
}
try {
  const chosen=process.argv.slice(2);
  const queue=cases.filter(c=>!chosen.length || chosen.includes(c.name));
  assert.ok(queue.length,"No matching trial");
  const work=async()=>{while(queue.length) await run(queue.shift());};
  await Promise.all([work(),work()]);
} finally {
  await browser.close();
  fs.unlinkSync(snapshot);
}

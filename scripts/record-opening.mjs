// Record a single take using only player controls. Read state to aim and wait for transitions.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='output/reel';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch();
const viewport={width:1440,height:900};
const ctx=await browser.newContext({viewport,recordVideo:{dir,size:viewport}});
const p=await ctx.newPage();
const errors=[];
p.on("pageerror",e=>errors.push(e.message));
p.setDefaultTimeout(6500);
const pause=ms=>p.waitForTimeout(ms);
const key=k=>p.keyboard.press(k);
const shot=label=>p.screenshot({path:dir+'/'+label+'.jpg',quality:96});
const props=()=>p.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().arena.props.map(({x,y,kind,choice})=>({x,y,kind,choice})));
async function readLines(ms) {
  while(await p.isVisible('#story-dialogue-bar')){
    await pause(ms);
    await key('Enter');
  }
}
try {
  await p.goto(pathToFileURL('web/public/playable-v3.html').href);
  await pause(1800);
  await p.click('#btn-start-new');
  await p.mouse.move(751,424);
  await readLines(1600);
  await pause(410);
  const until=Date.now()+14000;
  for(let n=0;Date.now()<until;n++) {
    const target=await p.evaluate(()=>{
      const {arena:a}=window.__CHENYUAN_DEBUG__.getState();
      const distance=e=>Math.hypot(e.x-a.player.x,e.y-a.player.y);
      const e=a.enemies.filter(e=>e.hp>0).sort((x,y)=>distance(x)-distance(y))[0];
      return e && {x:e.x,y:e.y,warning:e.timer<.26&&e.state==='windup'};
    });
    if (!target)break;
    if(target.warning)await key('Space');
    await p.mouse.move(target.x,target.y);
    await p.mouse.click(target.x,target.y,{button:n%5===3?'right':'left'});
    if(n===3)await shot('sword');
    await pause(230);
  }
  await p.waitForSelector('#story-dialogue-bar.open');
  await pause(500);await shot('rescued');await readLines(1400);
  await pause(1100);
  console.log(await props());
  const lotus=(await props()).find(q=>q.choice==='help');
  assert.ok(lotus);
  await shot('choice');
  await p.mouse.click(lotus.x,lotus.y);
  await pause(1100);
  await readLines(1150);
  assert.equal(await p.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().game.openingChoice),'help');
  await key('h');
  await pause(1900);
  await shot('sanctum');
  await key('m');
  await pause(1700);
  await shot('map');
  await key('Escape');
  await pause(800);
  assert.ok(await p.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().arena.sanctumMode));
  assert.deepEqual(errors,[]);
  console.log('Opening rescue, explicit lotus choice and return verified.');
} finally {
  await ctx.close();
  const video=await p.video().path();
  fs.writeFileSync(dir+'/last.txt',video);
  console.log(video);
  await browser.close();
}

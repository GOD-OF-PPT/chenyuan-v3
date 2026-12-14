// Real browser events and a separate, controlled refresh-rate comparison.
import {loadChromium,resolveExecutablePath} from './e2e/lib/harness.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const browser=await (await loadChromium()).launch({executablePath:resolveExecutablePath(),headless:true});
const url=pathToFileURL(path.resolve('web/public/playable-v3.html')).href;
const notes={ chromium:browser.version(), refresh:[], viewport:[], errors:[], requests:[] };
const dest='output/desktop';
fs.mkdirSync(dest,{recursive:true});
async function pageFor(width=1440,height=900) {
  const page=await browser.newPage({viewport:{width,height}});
  page.setDefaultTimeout(5000);
  page.on('pageerror', e=>notes.errors.push(e.message));
  page.on('request', r=>{if(/^https?:/.test(r.url())) notes.requests.push(r.url())});
  return page;
}
async function atRate(hz) {
  const p=await pageFor();
  await p.addInitScript(()=>{
    const queue=[];
    window.requestAnimationFrame=fn=>queue.push(fn);
    let now;
    window.runFrames=(count,hz)=>{
      if (now===undefined) now=performance.now()+100;
      for(let i=0;i<count;i++) {
        now+=1000/hz;
        queue.splice(0).forEach(fn=>fn(now));
      }
      return window.__CHENYUAN_DEBUG__.getState().arena.player.x;
    };
  });
  await p.goto(url);
  // Dispatch only DOM controls in this test, Playwright waits for RAF for hit testing.
  const press=sel=>p.locator(sel).dispatchEvent('click');
  const step=n=>p.evaluate(([n,hz])=>window.runFrames(n,hz),[n,hz]);
  await step(1);
  await press('#btn-start-new');
  await p.waitForTimeout(450);
  await press('#btn-dlg-skip');
  await p.keyboard.press('h');
  assert.equal(await p.evaluate(()=>window.__CHENYUAN_DEBUG__.getState().arena.sanctumMode),true);
  const x=await step(1);
  await p.keyboard.down('a');
  const walked=await step(hz/2);
  await p.keyboard.up('a');
  await p.mouse.move(80,450);
  await p.keyboard.press('Space');
  const dashed=await step(hz/2);
  assert.ok(x-walked>60,'Movement expected');
  assert.ok(walked-dashed>50,'Dash expected');
  notes.refresh.push({hz,walk:Math.round((x-walked)*10)/10,dash:Math.round((walked-dashed)*10)/10});
  await p.close();
}
const hasOverlap=(a,b)=>a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height;
async function desktop(width,height) {
  const p=await pageFor(width,height);
  const shot=async name=>p.screenshot({path:dest+'/'+width+'-'+name+'.jpg',quality:94});
  const click=selector=>p.locator(selector).first().click();
  const focused=()=>p.evaluate(()=>document.activeElement?.id);
  await p.goto(url);
  await p.waitForFunction(()=>document.getElementById('title-lettering').naturalWidth>0);
  await p.waitForTimeout(320);
  await shot('title');
  await click('#title-help');await p.waitForSelector('.field-guide');
  await p.keyboard.press('Escape');
  assert.equal(await focused(),'title-help');
  await click('#title-mute');assert.equal(await p.getAttribute('#title-mute','aria-pressed'),'false');
  await click('#title-mute');
  await click('#btn-toggle-origin');
  await p.fill('#player-name-input','青灯客');
  await click('#accept-origin');
  await click('#btn-start-new');
  await p.waitForSelector('#story-dialogue-bar.open');
  const actor=await p.textContent('#dlg-speaker-name');
  await p.waitForTimeout(430);
  await p.keyboard.press('Space');
  await p.keyboard.press('e');
  assert.equal(await p.textContent('#dlg-speaker-name'),actor);
  await shot('rain');
  await p.keyboard.press('Enter');
  assert.equal(await p.textContent('#dlg-speaker-name'),'青灯客');
  await p.waitForTimeout(440);await click('#btn-dlg-skip');
  assert.equal(await focused(),'visual-stage');
  await p.mouse.move(width*.47,height*.53);
  await p.waitForTimeout(380);
  await shot('combat');
  await p.mouse.down();
  await p.waitForTimeout(515);await shot('strike');
  await p.mouse.up();
  await p.mouse.click(width*.47,height*.53,{button:'right'});
  await p.keyboard.press('Escape');
  await p.waitForSelector('.field-guide');
  const hp=()=>p.textContent('#hud-hp-txt');
  const prior=await hp();
  await p.waitForTimeout(720);assert.equal(await hp(),prior);
  await p.keyboard.press('Escape');
  await p.keyboard.press('h');
  await p.waitForFunction(()=>document.getElementById('stage-title').textContent.includes('洞府'));
  await p.waitForTimeout(780);
  await shot('sanctum');
  const b=sel=>p.locator(sel).boundingBox();
  const coach=await b('#onboarding-coach-bar');
  const dock=await b('#action-skill-dock');
  if(coach&&dock)assert.equal(hasOverlap(coach,dock),false,'Tutorial obscures combat');
  await click('#nav-btn-cultivate');
  await p.waitForSelector('#jade-panel.drawer-open');
  assert.equal(hasOverlap(await b('#btn-pavilion-menu'),await b('#jade-panel')),false,'Drawer intercepts pavilion');
  await click('#btn-pavilion-menu');
  await p.waitForSelector('#pavilion-popover.open');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  await p.keyboard.press('m');
  await p.waitForSelector('#modal-backdrop.open');
  await p.waitForTimeout(460);
  await shot('map');
  await p.keyboard.press('Escape');
  await p.reload();
  await click('#btn-start-new');
  await p.waitForSelector('#replace-current-save');
  await p.keyboard.press('Escape');
  await click('#btn-continue-save');
  assert.equal(await p.textContent('#hud-name'),'青灯客');
  notes.viewport.push({width,height,verified:'title, guide, sound, naming, story, mouse, pause, hub, drawer, map, cancel overwrite, resume'});
  await p.close();
}
try {
  for(const hz of [30,60,120])await atRate(hz);
  assert.ok(notes.refresh.every(r=>r.walk===notes.refresh[0].walk && r.dash===notes.refresh[0].dash));
  for(const [w,h] of [[1440,900],[1280,720],[1024,640]])await desktop(w,h);
  assert.deepEqual(notes.errors,[]);
  assert.deepEqual(notes.requests,[]);
} finally {
  fs.writeFileSync(dest+'/report.json',JSON.stringify(notes,null,2));
  console.log(notes);
  await browser.close();
}

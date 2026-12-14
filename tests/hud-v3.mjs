import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
// Construct the most crowded eligible character. Do not publish this as natural progression.
fs.mkdirSync('output/desktop',{recursive:true});
const browser = await chromium.launch();
const errors=[];
try {
 for(const [width,height] of [[1440,900],[1280,720],[1024,640],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL('web/public/playable-v3.html').href);
  await page.click('#btn-start-new');
  await page.click('#btn-dlg-skip');
  await page.evaluate(()=>{
    const d=window.__CHENYUAN_DEBUG__, {game:g}=d.getState();
    g.realm='spirit';g.xp=999999;
    g.seenCutscenes=Object.fromEntries(Object.keys(d.CHAPTER_CUTSCENES).map(k=>[k,true]));
    g.openingChoice='help';
    for (const k of ['shen','lu','yan','pei']) { g.aids[k]=true; g.bondTiers[k]=3; }
    d.initArenaStage(4);
    d.updateHud();
  });
  await page.waitForTimeout(460);
  const checks=await page.evaluate(()=>{
    const list=Array.from(document.querySelectorAll('#action-skill-dock button,#btn-toggle-arcana,#posture-switch-badge,#karma-hud-pill,#tag-team-hud-pill')).filter(b=>b.offsetWidth);
    const issues=[];
    for(const [i,b] of list.entries()){
      const a=b.getBoundingClientRect();
      if(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)issues.push(b.id+' outside');
      for(const other of list.slice(i+1)){
        const rect=other.getBoundingClientRect();
        if(a.left<rect.right&&a.right>rect.left&&a.top<rect.bottom&&a.bottom>rect.top)issues.push(b.id+' x '+other.id);
      }
    }
    return {count:list.length,issues};
  });
  console.log(width,checks);
  await page.screenshot({path:'output/desktop/'+width+'-late.jpg',quality:90});
  assert.ok(checks.count>=17);
  assert.deepEqual(checks.issues,[]);
  await page.close();
 }
 assert.deepEqual(errors,[]);
} finally { await browser.close() }

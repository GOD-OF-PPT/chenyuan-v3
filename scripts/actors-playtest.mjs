/** Play via normal controls in an isolated browser. Read simulation only to time the captures. */
import {chromium} from "playwright-core";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const file = process.argv[2] || "web/public/playable-v3.html";
const out = process.argv[3] || "output/actors-test";
const sha256 = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
fs.mkdirSync(out,{recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors = [];
  page.on("pageerror", e=>errors.push(e.message));
  page.setDefaultTimeout(4500);
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(()=>window.__CHENYUAN_DEBUG__?.getArtDecodeSummary().failed.length===0);
  const snapshot = async name => page.screenshot({path:path.join(out,name+".jpg"),quality:93});
  await page.click("#btn-start-new");
  await page.waitForTimeout(500);
  for (let i=0; i<10 && await page.isVisible("#story-dialogue-bar"); i++) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(490);
  }
  await page.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().arena.props.some(p=>p.id==="shen_rescue"));
  await snapshot("01-rescue");
  await page.evaluate(()=>{
    window.motionStates = [];
    function watch() {
      const {arena} = window.__CHENYUAN_DEBUG__.getState();
      const p=arena.player;
      if (p.animState !== window.motionStates.at(-1)?.state)
        window.motionStates.push({state:p.animState,x:Math.round(p.x),y:Math.round(p.y),time:Math.round(performance.now())});
      window.motionReq=requestAnimationFrame(watch);
    }
    watch();
  });
  await page.keyboard.down("a");
  await page.waitForFunction(()=>window.motionStates.some(s=>s.state==="run"));
  await page.waitForTimeout(140);
  await page.keyboard.up("a");
  await page.mouse.move(805,480);
  await page.mouse.down();
  await page.waitForFunction(()=>window.motionStates.some(s=>s.state==="light1"));
  await snapshot("02-strike");
  await page.waitForTimeout(350);
  await page.mouse.up();
  await page.keyboard.press("Space");
  await page.waitForFunction(()=>window.motionStates.some(s=>s.state==="dodge"));
  await snapshot("03-dodge");
  await page.waitForTimeout(310);
  await page.keyboard.press("h");
  await page.waitForFunction(()=>window.__CHENYUAN_DEBUG__.getState().arena.sanctumMode);
  await page.waitForTimeout(550);
  await snapshot("04-hub");
  const { motion,actors,hub } = await page.evaluate(()=>{
    cancelAnimationFrame(window.motionReq);
    const api=window.__CHENYUAN_DEBUG__;
    return {
      motion:window.motionStates,
      actors:api.getArtDecodeSummary().decoded.filter(k=>/^(actor_|char_|avatar_|enemy_|boss_zhulong|clone_|weapon_|v3_actor_)/.test(k.key)),
      hub:api.getState().arena.props.filter(p=>p.kind==="companion_npc").map(p=>({art:p.art,lotus:Boolean(p.onLotus)}))
    };
  });
  const report={file,sha256,motion,actors,hub,errors};
  fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));
  assert.ok(actors.length>=30);
  assert.equal(hub.length,4);
  assert.ok(hub.every(c=>!c.lotus));
  assert.deepEqual(errors,[]);
  console.log(sha256, motion.map(s=>s.state), actors.length, hub.map(c=>c.art));
} finally {
  await browser.close();
}

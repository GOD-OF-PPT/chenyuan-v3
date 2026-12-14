/**
 * Draw the game's rig poses in an isolated Chromium page. The test-only
 * access point exists in memory only. No application files or user saves change.
 */
import fs from "node:fs";
import path from "node:path";
import {chromium} from "playwright-core";
import assert from "node:assert/strict";

const input = process.argv[2] || "web/public/playable-v3.html";
const out = process.argv[3] || "output/actors-preview.png";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const source = fs.readFileSync(input,"utf8");
  const artDir = "src/assets/actors";
  for (const name of fs.readdirSync(artDir).filter(n=>n.endsWith(".webp"))) {
    const data = fs.readFileSync(path.join(artDir,name));
    assert.ok(source.includes(data.toString("base64")), "缺少新绘角色 " + name);
    const old = path.join("src/assets/runtime", name);
    if (fs.existsSync(old)) assert.ok(!source.includes(fs.readFileSync(old,"base64")), "残存旧图 " + name);
  }
  const html = source.replace("window.__CHENYUAN_DEBUG__ = {",
    "window.__POSE__ = {actorMotion, ctx}; window.__CHENYUAN_DEBUG__ = {");
  await page.route("http://test.invalid/", route => route.fulfill({contentType:"text/html", body:html}));
  await page.goto("http://test.invalid/");
  await page.waitForFunction(() => window.__CHENYUAN_DEBUG__?.getArtDecodeSummary?.().failed.length === 0);
  await page.click("#btn-start-new");
  await page.waitForFunction(() => window.__CHENYUAN_DEBUG__.getState().game);
  const data = await page.evaluate(() => {
    const {actorMotion:rig,ctx} = window.__POSE__;
    const {game} = window.__CHENYUAN_DEBUG__.getState();
    ctx.canvas.width = 1500; ctx.canvas.height = 3150;
    ctx.fillStyle = "#203a3e";
    ctx.fillRect(0,0,1500,3150);
    function pose(i,j,title,draw,scale=1.38) {
      ctx.save();
      ctx.translate(i*250+117, j*225+185);
      ctx.fillStyle="#e6d4a8"; ctx.font="bold 16px KaiTi, serif";
      ctx.textAlign="center"; ctx.fillText(title,0,26);
      ctx.fillStyle="#688281"; ctx.fillRect(-90,0,180,1);
      ctx.scale(scale,scale);
      const before = ctx.getTransform().toString();
      draw();
      if(ctx.getTransform().toString() !== before) throw Error("Unpaired canvas restore: "+title);
      ctx.restore();
    }
    ["idle","run","run","dodge","hit","knockdown","light1","light2","light3","light4","heavy","plunge"].forEach((animState,i) => {
      game.weaponForm = ["sword","spear","chakram"][i%3];
      const player = {animState, x:0, y:0, animT:0.1, animDur:0.34, z:i===11?36:0, plunging:i===11, bob: i === 2 ? 3.5 : 1.2, facing:1};
      const label = ["顾长青 · 站定","疾行 · 右步","疾行 · 左步","瞬身","受击","力竭","一式 · 斜月","二式 · 贯刺","三式 · 剑轮","四式 · 落星","重击","坠地"][i];
      pose(i%6,Math.floor(i/6),label,()=>rig.hero(player,"actor_player_battle",0,1.1,false,"jade",false));
    });
    ["actor_shen","actor_shen","actor_lu","actor_yan","actor_pei","actor_pei"].forEach((name,i) =>
      pose(i,2,["沈清禾 · 受困","沈清禾 · 解围","陆玄松","砚尘","裴照","裴照 · 迎击"][i],
        ()=>rig.companion(name,0,0,false,109,1.1,i===5?1:0,0,0,false,false,i===0)));
    const names = ["雾隐狼王","守山石卫","寒潭玄蛇","古境剑傀","天门道影","照影心魇","往昔心魔","云台守灵","金甲雷鹏","九霄雷劫"];
    ["enemy_wolf","enemy_warden","enemy_serpent","enemy_puppet","enemy_trial_gate",
     "enemy_shadow","enemy_trial_heart","enemy_sentinel","enemy_roc_sky_general","enemy_trial_thunder"].forEach((art,j) => {
      ["chase","windup","lunge","stun","windup","recover"].forEach((state,i) =>
        pose(i,j+3,names[j]+" · "+["趋近","起手","出招","破势","反向起手","收招"][i],
          ()=>rig.enemy({x:0,y:0,facing:i>3?1:-1,art,state,timer:i===5?0.24:0.03,curWindupTotal:0.9},0,112,i<=3,1.1)));
    });
    ["太古烛龙","起手","伏爪","落戟","双臂已破","伏地"].forEach((label,i) => {
      const titanParts={left_claw:{broken:i===2||i>=4},right_halberd:{broken:i>=3}};
      pose(i,13,label,()=>rig.titan({x:0,titanParts,titanCollapsed:i===5,state:i===1?"windup":"chase",timer:0.1},-192,1.1),0.47);
    });
    return ctx.canvas.toDataURL("image/png");
  });
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,Buffer.from(data.split(",")[1],"base64"));
  assert.deepEqual(errors,[]);
  console.log(out);
} finally {
  await browser.close();
}

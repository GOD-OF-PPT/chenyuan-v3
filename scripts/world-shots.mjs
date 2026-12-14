// Visual QA. The first bout uses pointer input. Later captures and the timing
// probes use the debug facade in a throwaway browser context, not a playthrough.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { loadChromium, resolveExecutablePath, createTestEnv } from '../tests/e2e/lib/harness.mjs';

const browser = await (await loadChromium()).launch({ executablePath: resolveExecutablePath(), headless: true });
const outDir = process.argv[3] || 'output/world';
const target = process.argv[2] || 'web/public/playable-v3.html';
const base = /^https?:/.test(target) ? target : pathToFileURL(path.resolve(target)).href;
const env = await createTestEnv(browser, base);
const page = await env.openPage();
fs.mkdirSync(outDir, { recursive: true });
const report = {
  browser: browser.version(),
  viewport: [1440, 900],
  source: base.startsWith('file:') ? 'file' : 'http',
  captures: [],
  shapes: [],
  photos: {},
};
if (report.source === 'file')
  report.buildSha256 = createHash('sha256').update(fs.readFileSync(target)).digest('hex');
async function save(name, delay = 0) {
  if (delay) await page.waitForTimeout(delay);
  await page.screenshot({ path: path.join(outDir, name + '.jpg'), quality: 92 });
  report.captures.push(name);
  env.assertZeroRuntimeErrors();
}
try {
  await env.gotoWelcome(page);
  await page.click('#btn-start-new');
  await page.waitForFunction(() => window.__CHENYUAN_DEBUG__?.getState().game);
  await save('enter', 440);
  await env.dismissOpeningIfAny(page);
  await page.waitForSelector('#btn-sanctum-hub', { state: 'visible' });
  await save('wolves', 680);
  await page.mouse.move(712, 483);
  await page.mouse.down();
  await save('fight', 760);
  await page.mouse.up();
  report.opening = await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__,
      s = d.getState();
    return {
      started: !!s.game,
      stage: s.arena.stageIdx,
      decoded: d.getArtDecodeSummary().decodedCount,
      failed: d.getArtDecodeSummary().failed,
      performance: d.getPerfStats(),
    };
  });
  assert.equal(report.opening.started, true);
  assert.deepEqual(report.opening.failed, []);
  await page.evaluate(() => window.__CHENYUAN_DEBUG__.enterSanctumHub({ skipSave: true }));
  await save('hub', 2700);
  await page.mouse.move(728, 224);
  await save('hub-merchant', 350);
  await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__,
      { game } = d.getState();
    game.seenCutscenes = Object.fromEntries(Object.keys(d.CHAPTER_CUTSCENES).map((k) => [k, true]));
    game.openingChoice = 'rescue';
    d.setPerfDegradeOverride(0);
  });
  const realms = ['mortal', 'qi', 'foundation', 'golden', 'nascent', 'spirit'];
  for (let i = 0; i < realms.length; i++) {
    await page.evaluate(
      ({ idx, realm }) => {
        const d = window.__CHENYUAN_DEBUG__;
        d.getState().game.realm = realm;
        d.initArenaStage(Math.min(4, idx));
      },
      { idx: i, realm: realms[i] },
    );
    await save('vol' + (i + 1), 710);
  }
  await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__;
    d.startCloudSeaAerialStage();
  });
  await save('sky', 820);
  await page.evaluate(() => window.__CHENYUAN_DEBUG__.startBossRushGauntlet(1));
  await save('tomb', 740);
  await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__,
      { arena } = d.getState();
    d.closeModal();
    d.initArenaStage(0);
    arena.paused = true;
    arena.enemies = [];
    arena.props = [];
    arena.floats = [];
    arena.waterPools = [];
    arena.player.x = 635;
    arena.player.y = 486;
    d.spawnSingleEnemy('wolf', 808, 455, 1, true);
    d.spawnSingleEnemy('warden', 910, 578, 1, true);
    d.spawnSingleEnemy('puppet', 464, 548, 1, true);
    d.spawnSingleEnemy('serpent', 587, 339, 1, true);
  });
  await page.waitForTimeout(2600);
  report.shapes = await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__,
      { arena } = d.getState();
    arena.paused = true;
    arena.enemies.forEach((e, i) => {
      Object.assign(e, {
        state: 'windup',
        curWindupTotal: 1.1,
        timer: [0.23, 0.42, 0.51, 0.6][i],
        aimX: arena.player.x,
        aimY: arena.player.y,
        perilous: i === 3,
        lowSweepWindup: i === 1,
        grabWindup: i === 2,
      });
    });
    d.q6.renderArenaCanvas();
    const specs = arena.enemies.map((e) => d.getEnemyAttackSpec(e));
    const enemy = arena.enemies[2];
    const as = (id, isBoss, attackType) =>
      d.getEnemyAttackSpec({ ...enemy, id, isBoss, attackType, grabWindup: false, perilous: true });
    return [
      ...specs,
      as('puppet', true, 'charge'),
      as('puppet', false, 'slam'),
      as('trial_gate', true, 'charge'),
      as('wolf', true, 'charge'),
    ];
  });
  assert.deepEqual(
    report.shapes.map((s) => s.kind),
    ['charge', 'sweep', 'grab', 'frost_barrage', 'cross_crescent', 'perilous_slam', 'sky_bolt', 'blood_claw'],
  );
  assert.equal(report.shapes[1].r, 310);
  assert.ok(report.shapes[5].r > 0 && report.shapes[5].ellY > 0);
  assert.equal(report.shapes[6].r, 76);
  await save('warnings');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  report.reduced = await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__;
    d.setPerfDegradeOverride(2);
    d.q6.renderArenaCanvas();
    return d.getVisualLayersState();
  });
  assert.equal(report.reduced.reducedMotion, true);
  assert.equal(report.reduced.bgParallaxX, 0);
  assert.equal(report.reduced.fgOffsetY, 0);
  await save('warnings-low');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__;
    d.setPerfDegradeOverride(0);
    d.togglePhotoMode(true);
    Object.assign(d.getState().photoMode, { zoom: 1.26, panX: -115, panY: 64, showStamp: true, uiHidden: true });
    document.body.classList.add('photo-ui-hidden');
  });
  for (const filter of ['none', 'ink', 'thunder', 'ember']) {
    const data = await page.evaluate((filter) => {
      const d = window.__CHENYUAN_DEBUG__;
      d.getState().photoMode.filter = filter;
      return d.exportPhotoModePng();
    }, filter);
    const png = Buffer.from(data.split(',')[1], 'base64');
    assert.equal(png.readUInt32BE(16), 1440);
    assert.equal(png.readUInt32BE(20), 900);
    report.photos[filter] = png.length;
    fs.writeFileSync(path.join(outDir, 'photo-' + filter + '.png'), png);
    if (filter === 'ink') await save('photo-preview', 280);
  }
  assert.equal(new Set(Object.values(report.photos)).size, 4);
  report.captured = await page.evaluate(() =>
    window.__CHENYUAN_DEBUG__.captureBattleHighlightFrame('问道', '复盘', 123, 17),
  );
  assert.equal(report.captured, true);
  const oldEpoch = await page.evaluate(() => {
    const d = window.__CHENYUAN_DEBUG__;
    d.togglePhotoMode(false);
    d.enterSanctumHub({ skipSave: true });
    return d.getState().arena.stageEpoch;
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(() => document.querySelector('#fx-canvas').width === 1280);
  report.resized = await page.evaluate(() => {
    const a = window.__CHENYUAN_DEBUG__.getState().arena;
    const m = a.props.find((q) => q.id === 'hub_merchant');
    return { sameRoom: a.sanctumMode, epoch: a.stageEpoch, merchant: [m.x, m.y] };
  });
  assert.equal(report.resized.epoch, oldEpoch);
  assert.ok(Math.abs(report.resized.merchant[0] - 640) < 0.01 && Math.abs(report.resized.merchant[1] - 180) < 0.01);
  await save('hub-720p', 840);
  env.assertZeroRuntimeErrors();
  report.runtimeErrors = env.runtimeErrors;
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log('World checks passed', report.captures, report.photos);
} finally {
  if (env.runtimeErrors.length) console.error(env.runtimeErrors);
  await browser.close();
}

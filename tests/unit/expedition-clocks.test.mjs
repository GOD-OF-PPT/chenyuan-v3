import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceExpeditionClocks } from '../../src/rules/economy-rules.mjs';

test('Support strikes every 5.5s without advancing the 8.5s economy clock',()=>{
  const aid=[], resources=[], ex={tickTimer:8.5};
  for (let i=1;i<=1530;i++) {
    const {collect,support}=advanceExpeditionClocks(ex,1/60);
    if (support) aid.push(i/60);
    if (collect) resources.push(i/60);
  }
  assert.deepEqual(aid,[5.5,11,16.5,22]);
  assert.deepEqual(resources,[8.5,17,25.5]);
});
test('Legacy delays pay exactly once when due, reloading never resets aid',()=>{
  const ex={tickTimer:0};
  assert.deepEqual(advanceExpeditionClocks(ex,1/60),{collect:true,support:true});
  const copy=JSON.parse(JSON.stringify(ex));
  assert.deepEqual(advanceExpeditionClocks(copy,1/60),{collect:false,support:false});
  assert.ok(copy.aidTimer < 5.5 && copy.tickTimer>8);
});

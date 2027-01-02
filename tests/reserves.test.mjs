import test from 'node:test';
import assert from 'node:assert/strict';
import {createAttributes} from '../modules/reserves.js';

test('permanent ratings and current amounts are owned by each actor',()=>{
  const player=createAttributes({life:250,power:80});
  const npc=createAttributes();
  assert.equal(player.reserves.get('life'),250);
  assert.equal(player.reserves.percent('power'),100);
  player.reserves.set('life',125);
  player.reserves.set('power',20);
  assert.equal(player.reserves.percent('life'),50);
  assert.equal(player.reserves.percent('power'),25);
  assert.equal(player.get('power'),80);
  for(const key of ['strength','defense']){
    player.set(key,130);
    player.reserves.set(key,10);
    assert.equal(player.reserves.get(key),undefined);
    assert.equal(player.get(key),130);
    assert.equal(npc.get(key),100);
  }
  assert.equal(npc.reserves.get('power'),100);
  assert.equal(npc.reserves.percent('life'),100);
});

test('capacity changes preserve absolute amounts up to the new maximum',()=>{
  const a=createAttributes();
  const events=[];
  const off=a.subscribe((...args)=>events.push(args));
  assert.equal(events.length,4);
  a.set('life',200);
  assert.deepEqual(events.at(-1),['life',200,50]);
  a.set('life',40);
  assert.equal(a.reserves.get('life'),40);
  for(const invalid of [null,undefined,NaN,Infinity,'30']){
    a.set('life',invalid);
    a.reserves.set('life',invalid);
  }
  a.set('life',0);
  a.reserves.set('life',1000);
  assert.equal(events.length,6);
  off();
  a.reserves.set('life',-1);
  assert.equal(a.reserves.percent('life'),0);
  assert.equal(events.length,6);
});

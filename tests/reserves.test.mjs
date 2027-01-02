import test from 'node:test';
import assert from 'node:assert/strict';
import {createReserves} from '../modules/reserves.js';

test('temporary reserves initialize in HUD order and are independent per actor',()=>{
  const events=[];
  const a=createReserves((key,value)=>events.push([key,value]));
  const b=createReserves();
  assert.deepEqual(events,[['life',100],['strength',100],['defense',100],['power',100]]);
  a.set('strength',37.5);
  assert.equal(a.get('strength'),37.5);
  assert.equal(b.get('strength'),100);
  assert.equal(a.get('life'),100);
  assert.deepEqual(events.at(-1),['strength',37.5]);
});

test('only changed, valid percentages cause a HUD update',()=>{
  const changes=[];
  const reserves=createReserves((key,value)=>changes.push([key,value]));
  changes.length=0;
  reserves.set('defense',100);
  reserves.set('power',-1);
  reserves.set('power',0);
  reserves.set('power',120);
  for(const invalid of [null,undefined,NaN,Infinity,'30'])reserves.set('life',invalid);
  reserves.set('permanent',40);
  assert.equal(reserves.get('permanent'),undefined);
  assert.deepEqual(changes,[['power',0],['power',100]]);
});

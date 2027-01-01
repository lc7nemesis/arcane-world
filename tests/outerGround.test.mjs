import test from 'node:test';
import assert from 'node:assert/strict';
import {forestEnd} from '../modules/forestLayout.js';
import {clayPixels,dryness,dryStart,mapEnd} from '../modules/outerGround.js';

test('full grass and dry edges are independent of the spatial noise',()=>{
  assert.equal(mapEnd,515);
  assert.equal(dryStart-forestEnd,50);
  assert.equal(mapEnd-dryStart,50);
  for(const noise of [()=>0,()=>.5,()=>1]){
    for(let z=forestEnd;z<=dryStart;z++)assert.equal(dryness(19,z,noise),0);
    assert.equal(dryness(19,mapEnd,noise),1);
    let last=0;
    for(let z=dryStart;z<=mapEnd;z++){
      const amount=dryness(19,z,noise);
      assert.ok(amount>=last && amount<=1);
      last=amount;
    }
  }
  assert.notEqual(dryness(0,490,()=>0),dryness(0,490,()=>1));
});

test('crack pattern is reproducible with varied depths and activation thresholds',()=>{
  function make(){
    let state=31515;
    return clayPixels(128,()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  }
  const pixels=make();
  assert.deepEqual(pixels,make());
  const thresholds=new Set();
  let depth=0;
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i]>0)thresholds.add(pixels[i+1]);
    depth=Math.max(depth,pixels[i]);
  }
  assert.ok(thresholds.size>100);
  assert.ok(depth>240);
});

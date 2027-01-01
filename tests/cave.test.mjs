import test from 'node:test';
import assert from 'node:assert/strict';
import {cavePassage,caveDarkness} from '../modules/passage.js';

function simulate(){
  const frames=[],events=[];
  const cave=cavePassage({
    schedule:fn=>frames.push(fn),
    *load(region){events.push('load'+region);yield;yield;},
    activate(region){
      assert.equal(cave.darkness,1);
      assert.equal(cave.pending,false);
      events.push('show'+region);
    },
    release:region=>events.push('drop'+region),
    failed:error=>{throw error;}
  });
  return {cave,events,step:z=>cave.update(z,1/30),
    flush(){while(frames.length)frames.shift()();}};
}

test('blackout is symmetric and smooth on both approaches',()=>{
  let prev=0;
  for(let i=0;i<=75;i++){
    const value=caveDarkness(200+i/10);
    assert.equal(value,caveDarkness(215-i/10));
    assert.ok(value>=prev&&value-prev<.026);
    prev=value;
  }
  assert.equal(caveDarkness(200),0);
  assert.equal(caveDarkness(206),1);
});

test('preload, reverse at midpoint, exit and return without duplicate jobs',()=>{
  const {cave,events,step,flush}=simulate();
  step(160);
  assert.ok(cave.pending);
  flush();
  for(const z of [202,206,208,207,208,215,260,235])step(z);
  assert.ok(cave.pending);
  flush();
  step(207);step(80);
  assert.deepEqual(events,['load1','show1','show0','show1','drop0','load0','show0','drop1']);
});

test('late completion holds blackout while position continues; cancellation closes stale work',()=>{
  const {cave,events,step,flush}=simulate();
  step(160);step(70);flush();
  assert.deepEqual(events,['drop1']);
  for(let z=160;z<=218;z++)step(z);
  assert.equal(cave.region,0);
  assert.equal(cave.darkness,1);
  flush();step(219);
  assert.equal(cave.region,1);
  step(220);
  assert.ok(cave.darkness>0&&cave.darkness<1);
  for(let z=221;z<=235;z++)step(z);
  assert.equal(cave.darkness,0);
});

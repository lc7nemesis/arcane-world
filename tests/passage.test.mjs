import test from 'node:test';
import assert from 'node:assert/strict';
import {nearBank,farBank,worldEnd,insidePlain,plainWidth,mist,deckY,plainY,railX,hitsAnchor,passage} from '../modules/passage.js';
import {spawnZ,station,radius,hitsSentinel} from '../modules/sentinel.js';

function simulation(fail=false,initialRegion=1){
  const queue=[],events=[];
  const controller=passage({initialRegion,
    schedule:fn=>queue.push(fn),
    *load(id){
      events.push('load'+id);
      try{
        yield;
        if(fail){fail=false;throw Error('load failed');}
        yield;
      }finally{events.push('close'+id);}
    },
    release:id=>events.push('release'+id),
    failed:e=>events.push(e.message)
  });
  return {controller,events,queue,at:z=>controller.update(0,0,z),
    drain(){while(queue.length)queue.shift()();}};
}

test('continuous deck, visible mist and level bank connections',()=>{
  assert.equal(nearBank,515);
  assert.equal(worldEnd-farBank,50);
  const level=.37;
  assert.equal(deckY(level,nearBank),level);
  assert.equal(deckY(level,farBank),plainY(level,0,farBank));
  assert.equal(mist(nearBank),0);
  assert.equal(mist(farBank),0);
  assert.equal(mist((nearBank+farBank)/2),1);
  for(let z=nearBank;z<farBank;z+=.25){
    assert.ok(Math.abs(deckY(level,z)-deckY(level,z+.25))<.05);
    assert.equal(hitsAnchor(0,z,.34),false);
  }
  for(const s of [-1,1])for(const z of [nearBank,farBank]){
    assert.ok(hitsAnchor(s*3.38,z,.34));
  }
});

test('load only inside the volume and gate both directions until ready',()=>{
  const {controller:c,events,queue,at,drain}=simulation();
  c.update(railX+1,0,540);
  c.update(0,5,540);
  at(520);
  assert.equal(queue.length,0);
  for(let i=0;i<50;i++)at(540);
  assert.equal(queue.length,1);
  assert.equal(c.permits(563),false);
  drain();
  assert.ok(c.permits(563));
  at(614);
  assert.equal(c.region,1);
  at(615);
  assert.equal(c.region,2);
  at(585);
  assert.equal(c.permits(567),false);
  drain();
  assert.ok(c.permits(567));
  at(515);
  assert.equal(c.region,1);
  assert.deepEqual(events,['load2','close2','release1','load1','close1','release2']);
});

test('reversing during or after staging disposes only the destination',()=>{
  const {controller:c,events,queue,at,drain}=simulation();
  at(542);queue.shift()();
  at(515);at(542);
  drain();
  at(515);
  assert.equal(c.region,1);
  assert.equal(c.pending,false);
  assert.deepEqual(events,['load2','close2','release2','load2','close2','release2']);
});

test('a failed load leaves the source usable and allows retry from its bank',()=>{
  const {controller:c,events,at,drain}=simulation(true);
  at(540);drain();
  assert.equal(c.permits(563),false);
  assert.ok(c.permits(515));
  assert.deepEqual(events,['load2','close2','release2','load failed']);
  at(515);at(540);drain();at(615);
  assert.equal(c.region,2);
});

test('village spawn lies five metres before the pedestal on the paved approach',()=>{
  assert.equal(station-radius-spawnZ,5);
  assert.ok(insidePlain(0,spawnZ,.34));
  assert.ok(!hitsSentinel(0,spawnZ,.34));
  assert.equal(plainWidth,100);
  for(const x of [-50,0,50]){
    assert.equal(plainY(2,x,farBank),deckY(2,farBank));
    for(const z of [farBank,farBank+25,farBank+50]){
      assert.ok(insidePlain(x,z));
      assert.ok(Math.abs(plainY(2,x,z)-2)<=.48);
    }
  }
  for(const side of [-1,1]){
    assert.ok(!insidePlain(side*50.01,farBank));
    assert.ok(!insidePlain(side*49.7,farBank+10,.34));
    assert.ok(insidePlain(side*49.6,farBank+10,.34));
  }
  assert.ok(!insidePlain(0,farBank-.01));
  assert.ok(!insidePlain(0,worldEnd+.01));
  assert.ok(!insidePlain(0,worldEnd-.3,.34));
});

test('a village start defers the forest until the return crossing, then streams both ways',()=>{
  const {controller,events,queue,at,drain}=simulation(false,2);
  at(spawnZ);at(farBank);
  assert.equal(controller.region,2);
  assert.ok(controller.permits(spawnZ));
  assert.equal(queue.length,0);
  at(farBank-1);assert.equal(queue.length,1);
  at(farBank-24);at(farBank-25);
  assert.equal(queue.length,1);
  drain();at(nearBank);
  assert.equal(controller.region,1);
  at(nearBank+24);drain();at(farBank);
  assert.equal(controller.region,2);
  assert.deepEqual(events,['load1','close1','release2','load2','close2','release1']);
});

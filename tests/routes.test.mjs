import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoutes,gate,lane,rim,routeY,split,outer,inner,routes} from '../modules/routes.js';
import {gatewayData} from '../modules/gateways.js';
import {station} from '../modules/sentinel.js';
import {plainY} from '../modules/passage.js';

function simulation(){
  const queue=[],events=[],destinations=new Map();
  const roads=createRoutes({destinations,schedule:f=>queue.push(f),failed:e=>events.push(e.message)});
  function provide(id){
    const bank={
      *load(){events.push('load'+id);yield;},
      activate(on){events.push((on?'enter':'leave')+id);},
      release(){events.push('release'+id);},
      ground:()=>routeY(1),contains:()=>true
    };
    destinations.set(id,()=>bank);
    return bank;
  }
  return {roads,events,provide,step:()=>queue.shift()()};
}

test('the two arch openings clear the road and all mesh faces are finite',()=>{
  const {positions,indices}=gatewayData();
  assert.ok(positions.every(Number.isFinite));
  assert.ok(indices.every(i=>i>=0&&3*i<positions.length));
  for(let i=0;i<positions.length;i+=3){
    if(positions[i+1]<4.4)assert.ok(Math.abs(positions[i+2])>=3);
  }
  assert.equal(Math.min(...positions.filter((_,i)=>i%3===1)),-.04);
});

for(const {id,side} of routes){
  const z=station+side*lane;
  test('walk both ways to gate '+id+' with no destination installed',()=>{
    const {roads}=simulation();
    for(const direction of [1,-1])for(let i=0;i<=390;i++){
      const d=direction===1?i/10:39-i/10;
      const offset=d<split?3.25*d/split:(outer(d)+inner(d))/2;
      const x=rim-d,line=station+side*offset;
      roads.update(x,line);
      assert.ok(roads.contains(x,line,.6));
      assert.equal(roads.ground(1,x,line),plainY(1,rim,station));
      assert.equal(roads.region,3);
      if(d>=36)assert.equal(roads.fog(x,line),1);
      if(d<=gate)assert.equal(roads.fog(x,line),0);
    }
    assert.ok(!roads.contains(rim-gate,z+2.8,.34));
    assert.ok(!roads.contains(rim-gate,station,.34));
    assert.ok(!roads.contains(rim-40,z));
  });
  test('route '+id+' waits for all resources and returns without duplicate streaming',()=>{
    const {roads,events,provide,step}=simulation();
    const bank=provide(id);
    provide(id===4?5:4);
    const move=d=>roads.update(rim-d,z);
    move(gate);move(30);step();
    for(const key of ['geometryReady','texturesReady','collidersReady']){
      move(39);step();
      assert.equal(roads.fog(rim-39,z),1);
      assert.ok(!roads.contains(rim-40,z));
      bank[key]=true;
    }
    step();
    assert.ok(roads.contains(rim-40,z));
    move(41);move(43);
    assert.equal(roads.region,id);
    assert.equal(roads.fog(rim-41,z),1);
    move(55);
    assert.equal(roads.fog(rim-55,z),0);
    assert.equal(roads.ground(1,rim-55,z),routeY(1));
    move(40);move(39);
    assert.equal(roads.region,3);
    assert.equal(roads.fog(rim-39,z),1);
    move(21);move(18);
    assert.deepEqual(events,['load'+id,'enter'+id,'leave'+id,'release'+id]);
  });
}
test('reversal cancels staging and failed builds can retry after retreat',()=>{
  const {roads,step,provide,events}=simulation();
  provide(4);const other=provide(5);
  roads.update(rim-gate,station-lane);step();
  roads.update(rim,station);step();
  other.load=function*(){throw Error('offline');};
  roads.update(rim-gate,station+lane);step();
  roads.update(rim-39,station+lane);
  assert.ok(!roads.contains(rim-40,station+lane));
  roads.update(rim,station);
  provide(5);
  roads.update(rim-gate,station+lane);step();
  assert.deepEqual(events,['load4','release4','release5','offline','load5']);
});

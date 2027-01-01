import test from 'node:test';
import assert from 'node:assert/strict';
import {ruinLayout,hitsRuins} from '../modules/plainRuins.js';
import {farBank,worldEnd,plainWidth} from '../modules/passage.js';
import {station,hitsSentinel} from '../modules/sentinel.js';

function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

test('repeatable dense ruins retain corridors and pavement clearance',()=>{
  const sites=ruinLayout(rng);
  assert.deepEqual(sites,ruinLayout(rng));
  assert.equal(sites.length,34);
  assert.deepEqual(new Set(sites.map(p=>p.kind)),new Set(['wall','pillar','footing']));
  for(const [i,p] of sites.entries()){
    assert.ok(Math.abs(p.x)+p.reach<plainWidth/2);
    assert.ok(Math.abs(p.z-station)>5+p.reach&&p.z-p.reach>farBank&&p.z+p.reach<worldEnd);
    for(const q of sites.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=p.reach+q.reach+1.2);
  }
});

test('oriented collision proxies clear both paths and let the camera pass overhead',()=>{
  const sites=ruinLayout(rng);
  for(const p of sites){
    p.top=3;
    assert.ok(hitsRuins(sites,p.x,p.z,.34));
    assert.ok(!hitsRuins(sites,p.x,p.z,.23,4));
    const d=p.depth+.4;
    assert.ok(!hitsRuins(sites,p.x-p.s*d,p.z+p.c*d,.34));
  }
  for(let x=-50;x<=50;x++)for(let z=farBank;z<=station+5;z++){
    if(Math.abs(x)<=5||z>=station-5)assert.ok(!hitsRuins(sites,x,z,.34));
  }
});

test('walkable half-metre samples connect to the bridge around the monument and ruins',()=>{
  const sites=ruinLayout(rng),open=new Set();
  const stride=plainWidth*2+1;
  for(let j=1;j<2*(worldEnd-farBank);j++)for(let i=1;i<stride-1;i++){
    const x=(i-plainWidth)/2,z=farBank+j/2;
    if(!hitsSentinel(x,z,.34)&&!hitsRuins(sites,x,z,.34))open.add(j*stride+i);
  }
  const queue=[stride+plainWidth];
  assert.ok(open.delete(queue[0]));
  for(const k of queue)for(const d of [-1,1,-stride,stride]){
    if(open.delete(k+d))queue.push(k+d);
  }
  assert.equal(open.size,0);
});

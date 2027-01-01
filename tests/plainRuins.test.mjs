import test from 'node:test';
import assert from 'node:assert/strict';
import {ruinLayout,hitsRuins} from '../modules/plainRuins.js';
import {farBank,worldEnd,plainWidth} from '../modules/passage.js';
import {station} from '../modules/sentinel.js';

function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

test('repeatable low density ruins leave six metres for debris and a rear reserve',()=>{
  const sites=ruinLayout(rng);
  assert.deepEqual(sites,ruinLayout(rng));
  assert.equal(sites.length,12);
  assert.deepEqual(new Set(sites.map(p=>p.kind)),new Set(['wall','pillar','footing']));
  for(const [i,p] of sites.entries()){
    assert.ok(Math.abs(p.x)>11&&Math.abs(p.x)+6<plainWidth/2);
    assert.ok(Math.abs(p.z-station)>11&&p.z-6>farBank&&p.z+6<worldEnd-40);
    for(const q of sites.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=14);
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
  for(let x=-75;x<=75;x++)for(let z=farBank;z<=station+5;z++){
    if(Math.abs(x)<=5||z>=station-5)assert.ok(!hitsRuins(sites,x,z,.34));
  }
});

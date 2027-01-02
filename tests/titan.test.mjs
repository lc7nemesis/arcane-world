import test from 'node:test';
import assert from 'node:assert/strict';
import {titan} from '../modules/titan.js';
import {profileFor,slide,bodyGap} from '../modules/tactics.js';
import {createBodyTarget} from '../modules/melee.js';
import {equipTrainingPartner} from '../modules/training.js';

test('titan uses its own measured sword bands and normal loadout',()=>{
  const action=equipTrainingPartner({rig:{anatomy:titan},player:{rotation:{y:0}},
    worldItem(){},animate(){},receive(){}});
  assert.equal(action.wielded,true);
  assert.equal(action.shieldHeld,true);
  const profile=profileFor(action);
  assert.equal(profile,titan.ranges.colossal);
  assert.ok(profile[3][1]<profile[0][1]);
  assert.ok(profile[0][1]>profileFor({wielded:true,item:'colossal'})[0][1]);
});

test('titan clearance applies equally in either direction',()=>{
  const gap=bodyGap+titan.clearance-.34;
  for(const sign of [-1,1]){
    const d={x:sign*2,z:0};
    slide({x:0,z:0},{x:sign*2,z:0},d,gap);
    assert.ok(Math.abs(2-Math.abs(d.x)-gap)<1e-6);
  }
});

test('titan regions retain bone anchors with distinct anatomical radii',()=>{
  const T={Vector3:class {}};
  const pair=()=>[{},{}];
  const rig={player:{getObjectByName:()=>({})},head:{},hips:{},arms:pair(),
    elbows:pair(),legs:pair(),knees:pair(),feet:pair()};
  const human=createBodyTarget(T,rig).regions;
  const giant=createBodyTarget(T,{...rig,anatomy:titan,size:1.31}).regions;
  assert.equal(giant.length,human.length);
  for(const [i,box] of giant.entries()){
    assert.equal(box.label,human[i].label);
    assert.ok(box.r>human[i].r);
  }
  assert.ok(giant[4].r/human[4].r>giant[0].r/human[0].r);
});

test('titan stature scales world distances without rescaling local joints',()=>{
  assert.equal(titan.stature,3.5);
  assert.equal(titan.skinColor,0x45484d);
  assert.equal(titan.shoulder,.374);
  assert.equal(titan.hip,.149);
  assert.ok(Math.abs(titan.clearance-.595)<1e-9);
  const reference=[[1.88,2.43,2.8,3.8],[1.25,3.8],[1.05,3.65],
    [1.45,2.28,2.75],[1.15,3.65],[1.05,3.55]];
  for(const [i,band] of reference.entries()){
    for(const [j,metres] of band.entries()){
      assert.ok(Math.abs(titan.ranges.colossal[i][j]-metres*7/6)<1e-9);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {ethereal,createDrift,glide} from '../modules/ethereal.js';
import {createInnatePowers} from '../modules/innate.js';
import {createActions} from '../modules/actions.js';
import {createDefense} from '../modules/defense.js';
import {selectOpponent,createMelee} from '../modules/melee.js';
import {selectTarget} from '../modules/lockOn.js';
import {equipment} from '../modules/equipment.js';

test('ethereal actions reject equipment, physical techniques and imbalance',()=>{
  const a=createActions([{item:'sword'},{item:'shield'}],ethereal);
  const body={position:{x:0,z:0},rotation:{y:0}};
  const enemy={position:{x:0,z:1}};
  const defense=createDefense(body,a,{active:false});
  assert.equal(a.item,null);
  assert.equal(a.leftItem,null);
  for(const item of equipment.keys())assert.equal(a.acquire(item),false);
  for(const key of [null,'L1','L2','R1','R2']){
    assert.equal(a.attack(key),false);
    assert.equal(defense.manual.press(key),false);
  }
  a.receiveImpact({outcome:'direct',region:'Cabeça',intensity:2});
  assert.equal(a.staggered,false);
  assert.equal(a.jump(),false);
  defense.update(.25,0,enemy,{mode:'attack'});
  assert.equal(defense.canIntercept(enemy),false);
  assert.equal(a.block,0);
});

test('physical aim and lock ignore a closer incorporeal target',()=>{
  const origin={x:0,y:0,z:0},action={mode:'attack'};
  const ghost={incorporeal:true,position:{...origin,z:.7},action};
  const solid={position:{...origin,x:.12,z:1},action};
  for(const candidates of [[ghost],[ghost,solid]]){
    assert.equal(selectTarget(origin,0,action,candidates,8),candidates[1]??null);
    assert.equal(selectOpponent(origin,0,0,candidates),candidates[1]??null);
  }
});

test('incorporeal regions are excluded before all physical sweep tests',()=>{
  class Vector3{
    copy(){return this;}
    set(){return this;}
    applyMatrix4(){return this;}
  }
  const rig={elbows:[{},{}],feet:[{},{}]};
  const resolve=createMelee({Vector3},rig);
  const targets=new Set([{incorporeal:true,get regions(){assert.fail('physical probe');}}]);
  for(const wielded of [true,false]){
    const samples=[{from:new Vector3(),to:new Vector3(),bone:{}}];
    for(const progress of [0,.5,.7])
      resolve({mode:'attack',strike:0,sequence:Number(wielded),progress,wielded},targets,assert.fail,samples);
  }
});

test('levitation has a bounded idle oscillation and eased directional lean',()=>{
  const drift=createDrift();
  for(let i=0;i<180;i++){
    const pose=drift(1/30,0,0,0,0);
    assert.ok(Math.abs(pose.lift-.30)<=.01801);
    assert.ok(pose.pulse>.94&&pose.pulse<1.06);
  }
  const pose=drift(1/30,.1,.1,0,.12);
  assert.ok(pose.pitch>0&&pose.roll<0&&pose.lift>.24);
  for(let i=0;i<60;i++)drift(1/30,0,0,0,.12);
  assert.ok(Math.abs(pose.pitch)+Math.abs(pose.roll)<1e-6);
});

test('gliding follows relief without crossing gaps, cliffs or solid walls',()=>{
  const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}}};
  const ground=x=>x*.2;
  assert.ok(glide(actor,1,0,ground,()=>true,.48));
  assert.equal(actor.position.y,.2);
  for(const height of [-Infinity,1.5,-1.5]){
    assert.equal(glide(actor,3,0,x=>x>1&&x<1.4?height:0,()=>true,.48),false);
    assert.equal(actor.position.x,1);
  }
  glide(actor,5,0,ground,x=>x<2,.48);
  assert.ok(actor.position.x<2);
});

test('innate capabilities start empty and are independent of rings and other actors',()=>{
  const a=createInnatePowers(),b=createInnatePowers(),rings=new Set([1]);
  assert.equal(a.size,0);
  a.register('test',{});
  rings.clear();
  assert.equal(a.size,1);
  assert.equal(b.size,0);
});

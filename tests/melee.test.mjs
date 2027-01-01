import test from 'node:test';
import assert from 'node:assert/strict';
import {createAim,createMelee,selectOpponent,contactTime} from '../modules/melee.js';

const point=(x,z=0,y=0)=>({x,y,z});
const origin=point(0);
const target=(x,z)=>({position:point(x,z)});

test('assist prefers alignment within the strike reach and ignores targets behind',()=>{
  const straight=target(.05,1.13),near=target(.5,.7),back=target(0,-.7);
  const all=new Set([back,near,straight]);
  assert.equal(selectOpponent(origin,0,0,all),straight);
  assert.equal(selectOpponent(origin,Math.PI/4,0,all),near);
  assert.equal(selectOpponent(origin,0,0,[back]),null);
  const distant=target(0,1.31);
  assert.equal(selectOpponent(origin,0,1,[distant]),null);
  assert.equal(selectOpponent(origin,0,2,[distant]),distant);
});

test('temporary correction winds up, releases and does not change position or follow a target',()=>{
  const aim=createAim(),t=target(.5,.9),all=new Set([t]);
  aim.request(origin,0,0,all);
  const at=progress=>aim.facing(origin,0,{mode:'attack',strike:0,sequence:1,progress},all);
  assert.equal(at(0),0);
  assert.ok(at(.17)>0&&at(.17)<at(.35));
  t.position.x=-.5;
  assert.equal(at(.5),Math.atan2(.5,.9));
  assert.equal(at(1),0);
  assert.deepEqual(origin,point(0));
});

test('continuous contact clips both ends of the window and handles relative motion',()=>{
  const a=point(-2),b=point(2);
  assert.equal(contactTime(a,b,origin,origin,.5,0,1),.375);
  assert.equal(contactTime(a,b,origin,origin,.5,0,.3),Infinity);
  assert.equal(contactTime(a,b,origin,origin,.5,.7,1),Infinity);
  assert.equal(contactTime(a,b,b,a,.5,0,1),.4375);
  assert.equal(contactTime(a,a,b,b,.5,0,1),Infinity);
});

test('a sweep reports the first anatomical contact once per opponent per strike',()=>{
  class Vector3{
    set(x,y,z){Object.assign(this,{x,y,z});return this;}
    copy(p){return this.set(p.x,p.y,p.z);}
    applyMatrix4(p){return this.copy(p);}
  }
  const limb={matrixWorld:point(0)};
  const resolve=createMelee({Vector3},{feet:[limb,limb],elbows:[limb,limb]});
  const region=(label,x)=>({from:point(x),to:point(x),r:.1,label});
  const regions=[region('Tronco',.3),region('Braço',-.1)];
  const targets=new Set([{regions},{regions}]),hits=[];
  const report=(target,strike,label)=>hits.push(label);
  for(let sequence=1;sequence<=4;sequence++){
    const state={mode:'attack',strike:sequence-1,sequence};
    for(const [progress,x] of [[.32,-1],[.51,1],[.58,-1],[.78,1]]){
      limb.matrixWorld=point(x);
      resolve({...state,progress},targets,report);
    }
    assert.equal(hits.length,sequence*2);
  }
  assert.ok(hits.every(label=>label==='Braço'));
});

import {alternative} from '../modules/alternatives.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {equipment,ATTACK,unarmed} from '../modules/equipment.js';
import {createMelee} from '../modules/melee.js';

class Vector3 {
  set(x,y,z){Object.assign(this,{x,y,z});return this;}
  copy(v){return this.set(v.x,v.y,v.z);}
  applyMatrix4(m){this.x+=m.x;return this;}
}
const T={Vector3};
const point=(x,y,z)=>new Vector3().set(x,y,z);

// Translate the real edge profiles across a moving anatomical volume.
// One large volume deliberately intersects every prong, edge or blade.
const offensive=[...equipment].filter(([,e])=>e.category===ATTACK);
assert.equal(offensive.length,6);
for(const [item,{style}] of [[null,{style:unarmed}],...offensive]){
  for(const key of [null,'L1','L2','R1','R2']){
    const motion=alternative(item,key),strike=motion.kick?2:0;
    test(`${item??'unarmed'} ${key??'ATK'} clips the sweep and reports one relative contact`,()=>{
      const bone={matrixWorld:{x:0}},pair=[bone,bone];
      const solve=createMelee(T,{feet:pair,elbows:pair});
      const samples=style.surfaces?.(T,bone);
      const received=[],events=[];
      const box={label:'Tronco',from:point(0,0,0),to:point(.1,0,0),r:2};
      const targets=new Set([{regions:[box],reaction:{receive:e=>received.push(e)}}]);
      const state={item,motion,style,wielded:!!item,mode:'attack',sequence:1,strike};
      const [open,close]=motion.active;
      function frame(progress,x){
        state.progress=progress;
        bone.matrixWorld.x=x;
        solve(state,targets,(_,i,label,event)=>events.push(event),samples);
      }
      frame(.01,0);
      frame(open,-4);
      assert.equal(events.length,0);
      frame(open+.1,4);
      frame(close,-4);
      assert.equal(events.length,1);
      assert.deepEqual(events,received);
      const e=events[0];
      assert.equal(e.type,!item?'contusão':!key&&!['axe','scythe'].includes(item)?'perfuração':'corte');
      assert.equal(e.region,box.label);
      assert.ok(e.point.x<0&&Number.isFinite(e.point.y+e.point.z));
      assert.ok(Math.abs(e.speed-7.9/(.1*motion.duration))<1e-6);
      assert.equal(e.direction.x,1);
      assert.ok(e.intensity>0&&e.intensity<=1.45);
      state.sequence++;
      frame(close,-4);
      frame(.99,4);
      assert.equal(events.length,1);
    });
  }
}

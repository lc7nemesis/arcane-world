import test from 'node:test';
import assert from 'node:assert/strict';
import {bestials,beastTail,shareBestialIndices} from '../modules/bestial.js';
import {createActions} from '../modules/actions.js';
import {bestialRanges,profileFor} from '../modules/tactics.js';
import {equipment,ATTACK} from '../modules/equipment.js';

test('independent lineage dimensions and shared equipment rules',()=>{
  assert.deepEqual(bestials.map(a=>a.stature),[2.1,2.2,2.3,1.8]);
  assert.equal(new Set(bestials.map(a=>a.shoulder)).size,4);
  assert.ok(bestials[3].upper>Math.max(...bestials.slice(0,3).map(a=>a.upper)));
  for(const lineage of bestials){
    for(const [item,gear] of equipment){
      const action=createActions([{item}],lineage);
      assert.ok(action.holding(gear.category));
      for(const key of [null,'L1','L2','R1','R2']){
        const a=createActions([{item}],lineage);
        assert.ok(a.attack(key));
        assert.equal(a.wielded,gear.category===ATTACK);
      }
    }
  }
});

test('arm length adjusts punches and weapon bands independently of kicks',()=>{
  const human=profileFor(createActions());
  const long=bestialRanges(1,.429),short=bestialRanges(1,.32);
  assert.ok(long.unarmed[1][1]>human[1][1]);
  assert.equal(long.unarmed[4][1],short.unarmed[4][1]);
  assert.ok(long.sword[1][1]>short.sword[1][1]);
  assert.equal(human[1][1],1.46);
});

test('each tail has a moving chain with a fixed total length',()=>{
  for(const lineage of bestials){
    const chain=[];
    const joint=(parent,x,y,z)=>{
      const node={parent,z,rotation:{set(x,y){node.pitch=x;node.yaw=y;}}};
      chain.push(node);
      return node;
    };
    const form=()=>({geometry:{rotateX(){}},userData:{}});
    const animate=beastTail(lineage,{},joint,form,x=>x,()=>{});
    animate(.1,0);
    const old=chain.map(n=>n.yaw);
    animate(.1,4);
    assert.ok(chain.length>=8);
    assert.ok(Math.abs(chain[1].z*chain.length+lineage.tail)<1e-9);
    for(let i=1;i<chain.length;i++){
      assert.equal(chain[i].parent,chain[i-1]);
      assert.notEqual(old[i],chain[i].yaw);
      assert.ok(Number.isFinite(chain[i].pitch));
    }
  }
});

test('index sharing requires identical triangles',()=>{
  const actor=indices=>({geometry:{index:{count:indices.length,array:new Uint16Array(indices)},
    setIndex(value){this.index=value;}},traverse(run){run(this);}});
  const a=actor([0,1,2]),b=actor([0,1,2]),c=actor([2,1,0]);
  shareBestialIndices([a,b,c]);
  assert.equal(a.geometry.index,b.geometry.index);
  assert.notEqual(a.geometry.index,c.geometry.index);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {alternative} from '../modules/alternatives.js';
import {ATTACK,equipment} from '../modules/equipment.js';

const weapons=[null,...Array.from(equipment).filter(([,d])=>d.category===ATTACK).map(([id])=>id)];
const keys=[null,'L1','R1','L2','R2'];
for(const item of weapons){
  for(const key of keys){
    test(`${item??'unarmed'} ${key} has an independent motion, timing and active interval`,()=>{
      const a=createActions(),p={y:0};
      const step=()=>a.update(1/30,p,0);
      if(item){
        assert.ok(a.acquire(item));
        assert.ok(a.toggleGrip());
        for(let n=0;n<60;n++)step();
      }
      assert.ok(a.attack(key));
      const v=alternative(item,key);
      assert.equal(a.motion,v);
      assert.equal(v.key,key);
      assert.equal(a.duration,v.duration);
      assert.ok(v.active[0]>0&&v.active[0]<v.active[1]&&v.active[1]<1);
      assert.equal(v.kick,!item&&(key==='R1'||key==='R2'));
      const side=a.strike,reverse=a.reverse;
      let active=0;
      for(let i=0;i<60&&a.mode==='attack';i++){
        const t=a.progress;
        step();
        if(a.impact){
          assert.ok(t<v.active[1]&&a.progress>=v.active[0]);
          active++;
        }
      }
      assert.ok(active>0);
      assert.equal(a.mode,'ready');
      assert.equal(a.variant,null);
      assert.ok(a.attack(key));
      if(!item)assert.equal(a.strike,side^1);
      else if(key==='R1')assert.notEqual(a.reverse,reverse);
      else if(!key)assert.equal(a.strike,1);
      assert.equal(a.wielded,!!item);
    });
  }
}

test('buffer snapshots one modifier, preserving the next normal strike',()=>{
  const a=createActions(),p={y:0};
  assert.equal(a.attack('L1+R2'),false);
  assert.ok(a.attack());
  a.update(.31,p,0);
  assert.ok(a.attack('L2'));
  assert.equal(a.attack('R1'),false);
  a.update(.14,p,0);
  assert.equal(a.variant.key,'L2');
  a.update(a.duration-.12,p,0);
  assert.ok(a.attack());
  a.update(.15,p,0);
  assert.equal(a.variant,null);
  assert.equal(a.strike,0);
});

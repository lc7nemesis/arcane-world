import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';

for(const fps of [20,30,60]){
  const tick=(a,seconds=1)=>{
    const p={y:0};
    for(let i=0;i<Math.round(fps*seconds);i++)a.update(1/fps,p,0);
  };
  test('independent acquisition and both manual grips at '+fps+' Hz',()=>{
    for(const order of [['shield','sword'],['sword','shield']]){
      const a=createActions();
      assert.equal(a.toggleShield(),false);
      for(const item of order){
        assert.ok(a.acquire(item));
        assert.equal(a.acquire(item),false);
      }
      for(const [command,sword,shield] of [
        ['toggleShield',false,true],['toggleGrip',true,true],
        ['toggleShield',true,false],['toggleGrip',false,false]
      ]){
        assert.ok(a[command]());
        assert.equal(a.attack(),false);
        assert.equal(a.jump(),false);
        assert.equal(a.toggleShield(),false);
        assert.equal(a.toggleGrip(),false);
        tick(a,1.2);
        assert.equal(a.wielded,sword);
        assert.equal(a.shieldHeld,shield);
        assert.equal(a.guard,0);
        assert.equal(a.mode,'ready');
      }
    }
  });

  test('shield combos, jump and idle preserve both grips at '+fps+' Hz',()=>{
    for(const sword of [false,true]){
      const a=createActions();
      a.acquire('shield');
      a.toggleShield();tick(a);
      if(sword){
        a.acquire('sword');
        a.toggleGrip();tick(a);
      }
      const order=[],sequence=sword?[0,1,2,3,0]:[0,2,3,0];
      a.attack();
      while(a.mode==='attack' && a.sequence<=sequence.length){
        if(order.length<a.sequence)order.push(a.strike);
        assert.equal(a.toggleShield(),false);
        if(a.progress>.8 && a.sequence<sequence.length)a.attack();
        a.update(1/fps,{y:0},0);
      }
      assert.deepEqual(order,sequence);
      assert.equal(a.guard,1);
      assert.ok(a.jump());
      tick(a,6);
      assert.equal(a.guard,0);
      assert.equal(a.wielded,sword);
      assert.equal(a.shieldHeld,true);
      assert.equal(a.shieldCarry,1);
      assert.equal(a.carry,Number(sword));
    }
  });
}

test('stored shield preserves unarmed combo and can be acquired by another actor independently',()=>{
  const a=createActions(),b=createActions();
  a.acquire('shield');
  for(const strike of [0,1,2,3]){
    a.attack();
    assert.equal(a.strike,strike);
    a.update(.65,{y:0},0);
  }
  assert.equal(a.shieldCarry,0);
  assert.equal(b.leftItem,null);
  assert.equal(b.acquire('shield'),true);
});

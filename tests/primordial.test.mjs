import test from 'node:test';
import assert from 'node:assert/strict';
import {primordial} from '../modules/primordial.js';
import {equipment} from '../modules/equipment.js';
import {createActions} from '../modules/actions.js';
import {createDefense} from '../modules/defense.js';
import {createExchange} from '../modules/exchange.js';
import {equipTrainingPartner} from '../modules/training.js';
import {profileFor} from '../modules/tactics.js';

test('mineral anatomy excludes all conventional gear at spawn and in the world',()=>{
  const gear=Array.from(equipment.keys(),item=>({item,model:{}}));
  const action=createActions(gear,primordial);
  const exchange=createExchange({},action,assert.fail,assert.fail);
  for(const entry of gear){
    assert.equal(exchange.offer(entry),null);
    assert.equal(action.acquire(entry.item,entry.model),false);
    assert.equal(action.possession(equipment.get(entry.item).category),null);
  }
  assert.equal(action.toggleGrip(),false);
  assert.equal(action.toggleShield(),false);
  assert.equal(action.item,null);
  assert.equal(action.leftItem,null);
  assert.equal(createActions().acquire('sword'),true);
});

function partner(){
  const player={rotation:{y:0},position:{x:0,y:0,z:0}};
  const action=equipTrainingPartner({rig:{anatomy:primordial},player,
    worldItem:assert.fail,receive:assert.fail,animate(){}});
  return {action,player};
}

test('unarmed training partner retains five attacks with standard durations',()=>{
  for(const key of [null,'L1','L2','R1','R2']){
    const {action}=partner(),human=createActions();
    assert.equal(profileFor(action),primordial.ranges.unarmed);
    assert.ok(action.attack(key)&&human.attack(key));
    assert.equal(action.duration,human.duration);
    assert.equal(action.motion.key,key);
    assert.equal(action.wielded,false);
  }
});

test('primordial uses body guard, evasions and a two-hand shove',()=>{
  for(const key of [null,'L1','L2','R1','R2']){
    const {action,player}=partner();
    const defense=createDefense(player,action,{active:false});
    assert.equal(defense.kind,'arms');
    assert.ok(defense.manual.press(key));
    assert.equal(action.manual,key??'guard');
    if(key==='R2')assert.ok(action.shove);
    assert.equal(action.shieldHeld,false);
  }
});

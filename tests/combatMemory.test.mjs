import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombatMemory} from '../modules/combatMemory.js';
import {createSelector} from '../modules/tactics.js';
import {createActions} from '../modules/actions.js';

const floor={y:0};
function perform(memory,action,key=null){
  assert.ok(action.attack(key));
  memory.observe(action);
  memory.observe(action);
  action.update(2,floor,0);
}

test('ten executed actions wrap independently per fighter',()=>{
  const a=createCombatMemory(),b=createCombatMemory(),actor=createActions();
  perform(a,actor);
  assert.equal(a.length,1);
  const penalty=a.attackCost(actor,0);
  a.defended(1);
  assert.equal(a.attackCost(actor,0),penalty);
  for(let i=0;i<8;i++)a.defended(0);
  assert.equal(a.length,10);
  assert.ok(a.attackCost(actor,0)>0);
  a.defended(2);
  assert.equal(a.attackCost(actor,0),0);
  assert.equal(a.length,10);
  assert.equal(b.length,0);
  assert.equal(b.defenseCost(0),0);
});

test('opposite limbs, heights and reversed arcs still count as repeats',()=>{
  for(const [gear,key,index] of [[[],null,0],[[],'R1',3],[[{item:'sword'}],null,0],[[{item:'axe'}],'R1',3]]){
    const a=createActions(gear),history=createCombatMemory();
    perform(history,a,key);
    const first=history.attackCost(a,index);
    perform(history,a,key);
    assert.ok(history.attackCost(a,index)>first);
  }
});

test('recent families carry a cost across distinct commands and fade after a switch',()=>{
  const a=createActions(),history=createCombatMemory();
  perform(history,a);
  const one=history.attackCost(a,2);
  perform(history,a,'L1');
  assert.ok(history.attackCost(a,2)>one);
  assert.equal(history.attackCost(a,3),0);
  perform(history,a,'R1');
  assert.ok(history.attackCost(a,2)<one);
  const sword=createActions([{item:'sword'}]);
  perform(history,sword,'L1');
  assert.ok(history.attackCost(sword,2)>history.attackCost(sword,3));
});

test('a buffered strike counts only if it starts',()=>{
  for(const interrupt of [true,false]){
    const a=createActions(),history=createCombatMemory();
    a.attack();
    a.update(.27,floor,0);
    history.observe(a);
    assert.ok(a.attack('R1'));
    history.observe(a);
    assert.equal(history.length,1);
    if(interrupt)a.receiveImpact({outcome:'direct',region:'Tronco',intensity:1.4});
    a.update(.15,floor,0);
    history.observe(a);
    assert.equal(history.length,interrupt?1:2);
  }
});

test('a narrow opening rejects slow strikes and the sole viable attack remains repeatable',()=>{
  const a=createActions(),select=createSelector();
  assert.equal(select(a,{},1.05,0,0,.1),false);
  for(let i=0;i<20;i++){
    assert.ok(select(a,{},1.51,0,0));
    assert.equal(a.motion.key,'R1');
    a.update(2,floor,0);
  }
  assert.ok(select(a,{},1.03,0,0));
  assert.equal(a.motion.kick,false);
});

test('sustained close pressure varies punches and kicks without skipping openings',()=>{
  const a=createActions(),select=createSelector(),commands=new Set();
  let previous,same=0,family=0;
  for(let i=0;i<200;i++){
    assert.ok(select(a,{},1.06,0,0));
    const m=a.motion;
    commands.add(m.index);
    if(previous?.index===m.index)same++;
    if(previous?.kick===m.kick)family++;
    previous=m;
    a.update(2,floor,0);
  }
  assert.equal(commands.size,5);
  assert.ok(same<10&&family<90);
});

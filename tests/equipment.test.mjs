import assert from 'node:assert/strict';
import test from 'node:test';
import {createActions} from '../modules/actions.js';
import {oneHand,unarmed} from '../modules/equipment.js';

test('equipment is per actor and changes only between actions',()=>{
  const a=createActions(),b=createActions();
  assert.equal(a.equip('unknown'),false);
  assert.ok(a.equip('sword'));
  assert.equal(a.style,oneHand);
  assert.equal(b.style,unarmed);
  assert.ok(a.jump());
  assert.equal(a.equip(null),false);
  const p={y:0};
  for(let i=0;i<40;i++)a.update(1/30,p,0);
  assert.ok(a.attack());
  assert.equal(a.equip(null),false);
  for(let i=0;i<30;i++)a.update(1/30,p,0);
  assert.ok(a.equip(null));
  assert.equal(a.style,unarmed);
  assert.ok(a.attack());
  assert.equal(a.strike,0);
});

for(const fps of [20,30,60])test('sword combo, active intervals and guard timeout at '+fps+' Hz',()=>{
  const a=createActions(),p={y:0},order=[];
  a.equip('sword');
  a.attack();
  let buffered=0;
  const [start,end]=oneHand.active;
  for(let i=0;i<fps*5 && a.mode==='attack';i++){
    const previous=a.progress;
    a.update(1/fps,p,0);
    if(a.impact){
      assert.ok(a.progress>=start && previous<end);
      if(order.at(-1)!==a.strike)order.push(a.strike);
    }
    if(a.progress>.78 && buffered<a.sequence && buffered<4){
      assert.ok(a.attack());
      assert.equal(a.attack(),false);
      buffered++;
    }
  }
  assert.deepEqual(order,[0,1,2,3,0]);
  assert.equal(a.guard,1);
  for(let i=0;i<fps*4;i++)a.update(1/fps,p,0);
  assert.equal(a.guard,1);
  for(let i=0;i<fps;i++)a.update(1/fps,p,0);
  assert.equal(a.guard,0);
  assert.equal(a.item,'sword');
});

test('ascending cut rejects early taps and accepts the next tap inside the buffer',()=>{
  const actor=createActions(),p={y:0};
  actor.equip('sword');
  for(const duration of oneHand.duration.slice(0,3)){
    actor.attack();
    actor.update(duration,p,0);
  }
  actor.attack();
  assert.equal(actor.strike,3);
  actor.update(.44,p,0);
  assert.equal(actor.attack(),false);
  actor.update(.04,p,0);
  assert.equal(actor.attack(),true);
  actor.update(.22,p,0);
  assert.equal(actor.strike,0);
});

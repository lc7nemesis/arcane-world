import assert from 'node:assert/strict';
import test from 'node:test';
import {createActions} from '../modules/actions.js';
import {oneHand,unarmed} from '../modules/equipment.js';

test('equipment is per actor and changes only between actions',()=>{
  const a=createActions(),b=createActions();
  assert.equal(a.acquire('unknown'),false);
  assert.ok(a.acquire('sword'));
  assert.equal(a.style,unarmed);
  assert.equal(a.acquire('sword'),false);
  assert.equal(b.toggleGrip(),false);
  assert.equal(b.item,null);
  assert.equal(b.style,unarmed);
  assert.ok(a.jump());
  assert.equal(a.remove('sword'),false);
  const p={y:0};
  for(let i=0;i<40;i++)a.update(1/30,p,0);
  assert.ok(a.attack());
  assert.equal(a.remove('sword'),false);
  for(let i=0;i<50;i++)a.update(1/30,p,0);
  assert.ok(a.remove('sword'));
  assert.equal(a.style,unarmed);
  assert.ok(a.attack());
  assert.equal(a.strike,1);
});

for(const fps of [20,30,60])test('sword combo, active intervals and guard timeout at '+fps+' Hz',()=>{
  const a=createActions(),p={y:0},order=[];
  a.acquire('sword');
  a.toggleGrip();
  a.update(oneHand.storage.draw,p,0);
  a.attack();
  let buffered=0;
  const [start,end]=oneHand.active;
  for(let i=0;i<fps*5 && a.mode!=='ready';i++){
    const previous=a.progress;
    a.update(1/fps,p,0);
    if(a.impact){
      assert.ok(a.progress>=start && previous<end);
      if(order.at(-1)!==a.strike)order.push(a.strike);
    }
    if(a.mode==='attack' && a.progress>.78 && buffered<a.sequence && buffered<4){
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
  assert.equal(a.style,oneHand);
  assert.equal(a.mode,'ready');
  assert.equal(a.carry,1);
  assert.equal(a.item,'sword');
});

test('ascending cut rejects early taps and accepts the next tap inside the buffer',()=>{
  const actor=createActions(),p={y:0};
  actor.acquire('sword');
  actor.toggleGrip();
  actor.update(oneHand.storage.draw,p,0);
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

test('stored sword allows the entire unarmed sequence without drawing',()=>{
  const a=createActions(),p={y:0};
  a.acquire('sword');
  for(let i=0;i<4;i++){
    assert.ok(a.attack());
    assert.equal(a.mode,'attack');
    assert.equal(a.strike,i);
    assert.equal(a.toggleGrip(),false);
    a.update(unarmed.duration[i],p,0);
    assert.equal(a.carry,0);
    assert.equal(a.style,unarmed);
  }
  assert.equal(a.item,'sword');
});

test('manual transfers neither attack nor engage guard',()=>{
  const a=createActions(),p={y:0};
  a.acquire('sword');
  for(const mode of ['draw','sheathe']){
    assert.ok(a.toggleGrip());
    assert.equal(a.mode,mode);
    a.update(.4,p,0);
    assert.equal(a.toggleGrip(),false);
    assert.equal(a.attack(),false);
    assert.equal(a.remove('sword'),false);
    assert.equal(a.jump(),false);
    assert.equal(a.impact,false);
    a.update(oneHand.storage[mode]-.4,p,0);
    assert.equal(a.wielded,mode==='draw');
    assert.equal(a.style,a.wielded?oneHand:unarmed);
    assert.equal(a.mode,'ready');
    assert.equal(a.guard,0);
    assert.equal(a.sequence,0);
  }
  assert.ok(a.attack());
  assert.equal(a.strike,0);
});

test('handling preserves the original combat timeout and grip through jumps',()=>{
  const a=createActions(),p={y:0};
  a.acquire('sword');
  a.attack();
  const tick=n=>{for(let i=0;i<n;i++)a.update(1/30,p,0);};
  tick(20);
  assert.ok(a.toggleGrip());
  tick(120);
  assert.equal(a.guard,1);
  assert.ok(a.jump());
  tick(20);
  assert.equal(a.mode,'air');
  tick(32);
  assert.equal(a.guard,0);
  assert.equal(a.mode,'ready');
  assert.equal(a.carry,1);
  assert.equal(a.style,oneHand);
  assert.ok(a.remove('sword'));
  assert.equal(a.item,null);
  assert.equal(a.style,unarmed);
  assert.equal(a.carry,0);
});

test('axe stays stored for bare strikes and cycles four heavier cuts only after drawing',()=>{
  const actor=createActions(),p={y:0};
  assert.ok(actor.acquire('axe'));
  assert.ok(actor.attack());
  assert.equal(actor.style,unarmed);
  actor.update(1,p,0);
  assert.equal(actor.carry,0);
  assert.ok(actor.toggleGrip());
  actor.update(1.2,p,0);
  assert.equal(actor.style.id,'warAxe');
  for(const i of [0,1,2,3,0]){
    assert.ok(actor.attack());
    assert.equal(actor.strike,i);
    assert.ok(actor.style.duration[i]>oneHand.duration[i]);
    actor.update(1,p,0);
  }
  actor.update(6,p,0);
  assert.equal(actor.guard,0);
  assert.equal(actor.wielded,true);
});

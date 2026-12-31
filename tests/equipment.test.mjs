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
  for(let i=0;i<50;i++)a.update(1/30,p,0);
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
  assert.equal(a.mode,'sheathe');
  for(let i=0;i<fps;i++)a.update(1/fps,p,0);
  assert.equal(a.mode,'ready');
  assert.equal(a.carry,0);
  assert.equal(a.item,'sword');
});

test('ascending cut rejects early taps and accepts the next tap inside the buffer',()=>{
  const actor=createActions(),p={y:0};
  actor.equip('sword');
  for(const duration of oneHand.duration.slice(0,3)){
    actor.attack();
    if(actor.mode==='draw')actor.update(oneHand.storage.draw,p,0);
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

test('stored sword waits for draw, reverses stowing and retains the next cut',()=>{
  const a=createActions(),p={y:0};
  a.equip('sword');
  assert.equal(a.carry,0);
  a.attack();
  a.update(.4,p,0);
  assert.equal(a.mode,'draw');
  assert.equal(a.sequence,0);
  assert.equal(a.attack(),false);
  assert.equal(a.jump(),false);
  assert.equal(a.impact,false);
  a.update(oneHand.storage.draw-.4,p,0);
  assert.equal(a.strike,0);
  assert.equal(a.mode,'attack');
  for(let i=0;i<165;i++)a.update(1/30,p,0);
  assert.equal(a.mode,'sheathe');
  const before=a.carry;
  assert.ok(before>0 && before<1);
  assert.ok(a.attack());
  assert.equal(a.carry,before);
  for(let i=0;i<18;i++)a.update(1/30,p,0);
  assert.equal(a.mode,'attack');
  assert.equal(a.strike,1);
});

test('guard expiry in flight defers storage until after landing',()=>{
  const a=createActions(),p={y:0};
  a.equip('sword');
  a.attack();
  a.update(oneHand.storage.draw,p,0);
  for(let i=0;i<140;i++)a.update(1/30,p,0);
  assert.ok(a.jump());
  for(let i=0;i<20;i++)a.update(1/30,p,0);
  assert.equal(a.mode,'air');
  assert.equal(a.carry,1);
  for(let i=0;i<16;i++)a.update(1/30,p,0);
  assert.equal(a.mode,'sheathe');
});

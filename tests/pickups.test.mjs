import test from 'node:test';
import assert from 'node:assert/strict';
import {createPickups} from '../modules/pickups.js';
import {createActions} from '../modules/actions.js';
import {unarmed,oneHand} from '../modules/equipment.js';

test('proximity is passive and stale interactions cannot collect a distant item',()=>{
  const world=createPickups(),p={x:0,y:0,z:0};
  const item=world.add('sword',{}, {x:1,y:0,z:0},1.5);
  assert.equal(world.nearest(p),item);
  p.z=3;
  assert.equal(world.nearest(p),null);
  assert.equal(world.take(item,p,()=>assert.fail()),false);
  p.z=0;
  assert.equal(world.nearest(p),item);
});

test('only one actor receives the original object and a rejected transfer leaves it available',()=>{
  const world=createPickups(),p={x:0,y:0,z:0};
  const model={};
  const sword=world.add('sword',model,p,2);
  const a=createActions(),b=createActions();
  a.jump();
  assert.equal(world.take(sword,p,a.acquire),false);
  assert.ok(world.take(sword,p,(id,object)=>{
    assert.equal(object,model);
    return b.acquire(id);
  }));
  assert.equal(world.nearest(p),null);
  assert.equal(world.take(sword,p,()=>assert.fail()),false);
  assert.equal(b.style,unarmed);
  assert.equal(b.carry,0);
  b.attack();
  assert.equal(b.mode,'attack');
  b.update(.5,p,0);
  assert.equal(b.carry,0);
  b.toggleGrip();
  b.update(1,p,0);
  assert.equal(b.style,oneHand);
});

test('the closest reachable object is selected in three dimensions',()=>{
  const world=createPickups(),p={x:0,y:0,z:0};
  world.add('a',{}, {x:0,y:4,z:0},2);
  const far=world.add('b',{}, {x:0,y:0,z:1},2);
  const close=world.add('c',{}, {x:0,y:.3,z:0},2);
  assert.equal(world.nearest(p),close);
  assert.ok(world.take(close,p,()=>true));
  assert.equal(world.nearest(p),far);
});

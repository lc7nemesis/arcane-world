import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {createTraining} from '../modules/training.js';
import {createDefense} from '../modules/defense.js';
import {bodyGap,slide,profileFor,createSelector,zone} from '../modules/tactics.js';

function duel(item,z){
  const action=createActions(item?[{item}]:[]);
  const player={position:{x:0,y:0,z:0},rotation:{y:0}};
  const enemy={position:{x:0,y:0,z},action:createActions()};
  const reaction={active:false,restore(){},advance(){}};
  const defense=createDefense(player,action,reaction);
  const train=createTraining({player,animate(){}},{action,reaction,defense});
  const move=({position:p},x,z)=>{p.x=x;p.z=z;return true;};
  const gap=()=>Math.hypot(player.position.x,player.position.z-enemy.position.z);
  return {action,enemy,player,gap,move,step:(tryStep=move)=>train(1/30,enemy,tryStep)};
}

for(const item of [null,'axe','sword','twinblade','colossal','scythe','trident']){
  test((item??'bare')+' closes to its preferred band, attacks and escapes crowding',()=>{
    const far=duel(item,5),near=duel(item,bodyGap);
    const profile=profileFor(far.action);
    const [a,b,c,d]=profile[0];
    assert.deepEqual([bodyGap,a,b,c+.01,d+.1].map(r=>zone(profile,r)),
      ['crowded','short','ideal','fringe','outside']);
    for(const f of [far,near]){
      for(let i=0;i<90&&!f.action.sequence;i++){
        const before=f.gap();
        f.step();
        assert.ok(Math.abs(before-f.gap())<=3.71/30);
        assert.ok(f.gap()>=bodyGap-1e-6);
      }
      assert.equal(f.action.sequence,1);
      if(f===far)assert.equal(zone(profile,f.gap()),'ideal');
      else assert.ok(f.gap()>a);
      const [min,max]=profile[f.action.motion.index+1];
      assert.ok(f.gap()>=min&&f.gap()<=max);
    }
  });
}

test('stowed weapon has no tactical effect and long thrusts have a dead zone',()=>{
  const action=createActions(),select=createSelector();
  action.acquire('trident');
  assert.equal(profileFor(action),profileFor(createActions()));
  action.toggleGrip();
  action.update(2,{y:0},0);
  assert.ok(!select(action,{},.95,0,0));
  assert.ok(select(action,{},1.25,0,0));
  assert.equal(action.motion.key,'R1');
});

test('blocked approach probes both sides without crossing the barrier',()=>{
  const f=duel('axe',4);
  f.step((actor,x,z)=>x>0&&z===0&&f.move(actor,x,z));
  assert.ok(f.player.position.x>0);
  assert.equal(f.action.sequence,0);
});

test('swept separation retains lateral freedom and never pushes a stationary actor',()=>{
  const p={x:0,z:0},q={x:0,z:bodyGap},d={x:.12,z:.31};
  slide(p,q,d);
  assert.ok(Math.abs(d.z)<1e-8&&d.x===.12);
  const rush={x:0,z:3};
  slide(p,{x:0,z:1},rush);
  assert.ok(Math.abs(rush.z-(1-bodyGap))<1e-8);
  assert.deepEqual(p,{x:0,z:0});
});

test('strong direct impacts stop both attacks after the shared sweep and clear the buffer',()=>{
  const fighters=[createActions(),createActions()];
  for(const a of fighters){
    a.attack();
    a.update(.22,{y:0},0);
    assert.ok(a.attack('L1'));
    a.receiveImpact({region:'Tronco',outcome:'direct',intensity:1.3});
    assert.equal(a.mode,'attack');
    assert.ok(a.impact);
  }
  for(const a of fighters){
    a.update(.04,{y:0},0);
    assert.equal(a.mode,'recover');
    assert.ok(!a.impact&&!a.attack()&&!a.jump());
    a.update(.65,{y:0},0);
    assert.equal(a.mode,'ready');
    assert.equal(a.sequence,1);
    assert.ok(a.attack());
  }
});

test('a light contact or intercepted hit cannot cancel a swing',()=>{
  const a=createActions();
  a.attack('R2');
  a.receiveImpact({region:'Braço esquerdo',outcome:'direct',intensity:.85});
  a.receiveImpact({region:'Tronco',outcome:'block',intensity:1.25});
  a.update(.3,{y:0},0);
  assert.equal(a.mode,'attack');
  assert.ok(a.impact);
});

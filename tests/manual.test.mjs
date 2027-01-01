import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {createDefense,capacity} from '../modules/defense.js';
import {createTraining} from '../modules/training.js';

const actor=z=>({position:{x:0,y:0,z},rotation:{y:0}});
function setup(items=[]){
  const player=actor(0),enemy=actor(1);
  const action=createActions(items.map(item=>({item,model:{}})));
  const reaction={active:false,restore(){},advance(){}};
  const defense=createDefense(player,action,reaction);
  const tick=dt=>defense.update(dt,0,enemy,{mode:'attack',strike:0});
  return {defense,manual:defense.manual,enemy,player,action,tick,reaction};
}

for(const fps of [20,30,60]){
  test('manual displacement and recovery at '+fps+' Hz',()=>{
    const {manual,action,player,enemy,tick,defense}=setup();
    const p=player.position;
    for(const key of ['L1','L1','L2','R1','R1']){
      const clamp=p.z<0;
      assert.ok(manual.press(key));
      manual.release();
      let peak=0;
      for(let i=0;i<fps;i++){
        manual.move(1/fps,(_,x,z)=>{
          assert.ok(Math.hypot(x-p.x,z-p.z)<=.07001);
          if(clamp)return false;
          p.x=x;p.z=z;return true;
        });
        tick(1/fps);
        peak=Math.max(peak,action.evasion);
        if(action.manual){
          assert.ok(!defense.canIntercept(enemy));
          assert.ok(!action.jump()&&!action.attack()&&!manual.press());
        }
      }
      assert.equal(peak,1);
      assert.equal(action.evasion,0);
      if(key==='L1')assert.ok(Math.abs(p.x)<1e-6||Math.abs(p.x+1.04)<1e-6);
    }
    assert.ok(Math.abs(p.x)<1e-6&&Math.abs(p.z+1.32)<1e-6);
  });
}

for(const item of [null,'shield','greatShield','bracer']){
  for(const armed of [false,true]){
    const gear=[item,armed?'colossal':null].filter(Boolean);
    test('closed guard, break and independent repulsion with '+(gear.join(' + ')||'arms'),()=>{
      const {manual,tick,defense,action,enemy,reaction}=setup(gear);
      const costs=[];
      action.defenseHooks={spend:(...args)=>costs.push(args)};
      assert.ok(manual.press());
      for(let i=0;i<60;i++)defense.update(1/30,2);
      assert.ok(defense.canIntercept(enemy));
      assert.equal(action.closed,1);
      assert.deepEqual(costs,[]);
      const intensity=capacity[defense.kind]+.02;
      const event={intensity};
      defense.intercept(event);
      assert.equal(event.outcome,'block');
      assert.deepEqual(costs,[['absorb',intensity]]);
      reaction.active=true;
      tick(.2);
      assert.equal(action.block,1);
      reaction.active=false;
      manual.release();
      assert.ok(!action.attack());
      defense.update(.25,0);
      assert.ok(!defense.canIntercept(enemy));
      assert.ok(manual.press('R2'));
      assert.deepEqual(costs[1],['repulsion','high']);
      tick(.24);
      assert.ok(!defense.canIntercept(enemy));
      assert.ok(action.drive>0&&!action.attack());
      assert.ok(!manual.press('L1'));
      tick(.7);
      assert.equal(action.sequence,0);
      assert.equal(action.wielded,armed);
      assert.equal(action.shove,null);
      assert.ok(manual.press());
      tick(.2);
      defense.intercept({intensity:1.45});
      assert.ok(defense.broken&&!action.manual);
      tick(.95);
      assert.equal(action.sequence,0);
    });
  }
}

test('repulsion never queues an offensive attack even after contact',()=>{
  for(const direct of [true,false]){
    const {manual,action,defense,enemy,tick}=setup();
    assert.ok(!manual.press('L1+R1'));
    manual.press('R2');
    tick(.12);
    if(direct)manual.contact({outcome:'direct'});
    tick(.18);
    assert.ok(!defense.canIntercept(enemy)&&!action.attack());
    tick(.46);
    assert.equal(action.sequence,0);
    assert.ok(action.attack());
  }
});

test('training uses every defense against repeated threats under the same action clock',()=>{
  const {player,action,enemy,defense,reaction}=setup(['colossal','shield']);
  const train=createTraining({player,animate(){}},{action,defense,reaction});
  const other=createActions(),opponent={actor:enemy,position:enemy.position,action:other};
  const seen=new Set();
  for(let i=0;i<5;i++){
    other.attack();
    other.update(.06,enemy.position,0);
    for(let j=0;j<30;j++){
      train(1/30,opponent,()=>false);
      if(action.manual)seen.add(action.manual);
    }
    other.update(1,enemy.position,0);
  }
  assert.deepEqual(seen,new Set(['guard','L1','L2','R1','R2']));
});

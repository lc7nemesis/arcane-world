import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {createDefense,capacity} from '../modules/defense.js';
import {createMelee} from '../modules/melee.js';

const actor=z=>({position:{x:0,y:0,z},rotation:{y:0}});
const attack={mode:'attack',strike:0};
function setup(kind='arms'){
  const facing=actor(0),enemy=actor(1),action=createActions(),reaction={active:false};
  const defense=createDefense(facing,action,reaction);
  if(kind!=='arms'){
    action.acquire(kind);
    assert.equal(defense.kind,'arms');
    action.toggleShield();
    for(let i=0;i<45;i++)action.update(1/30,facing.position,0);
  }
  const step=(dt=.033,speed=0)=>defense.update(dt,speed,enemy,attack);
  return {action,enemy,defense,reaction,step};
}

for(const kind of Object.keys(capacity)){
  test(kind+' respects readiness, threshold and temporary vulnerability',()=>{
    const {action,defense,enemy,step}=setup(kind);
    step(.02);
    assert.equal(defense.canIntercept(enemy),false);
    step(.1,2.8);
    assert.equal(defense.canIntercept(enemy),true);
    const event={intensity:capacity[kind]};
    defense.intercept(event);
    assert.equal(event.outcome,'block');
    defense.intercept({...event,intensity:capacity[kind]+.01});
    assert.ok(defense.broken);
    assert.equal(action.attack(),false);
    assert.equal(action.jump(),false);
    step(.75);
    assert.equal(defense.canIntercept(enemy),false);
    step(.2);
    assert.ok(defense.canIntercept(enemy));
    assert.ok(action.attack());
    assert.equal(defense.canIntercept(enemy),false);
  });
}

test('rear, sides, sprint, stagger and airborne states cannot defend',()=>{
  const {action,enemy,defense,reaction,step}=setup();
  step(.15);
  enemy.position.z=-1;
  assert.equal(defense.canIntercept(enemy),false);
  enemy.position.x=1;enemy.position.z=0;
  assert.equal(defense.canIntercept(enemy),false);
  enemy.position.x=0;enemy.position.z=1;
  step(.03,6);
  assert.equal(defense.canIntercept(enemy),false);
  reaction.active=true;
  step(.12);
  assert.equal(defense.canIntercept(enemy),false);
  reaction.active=false;
  action.jump();
  step(.2);
  assert.equal(defense.canIntercept(enemy),false);
});

test('continuous sweep resolves the first physical surface once, rejecting outgoing strikes',()=>{
  class Vector3 {
    set(x,y,z){Object.assign(this,{x,y,z});return this;}
    copy(v){return this.set(v.x,v.y,v.z);}
    applyMatrix4(m){return this.copy(m);}
  }
  const {defense,enemy,step}=setup('greatShield');
  step(.14);
  const bone={matrixWorld:{}},pair=[bone,bone];
  const resolve=createMelee({Vector3},{player:enemy,feet:pair,elbows:pair});
  const point=z=>({x:0,y:0,z});
  const box=z=>({label:'Tronco',r:.1,from:point(z),to:point(z)});
  const target={defense,guards:[box(.45)],guardCount:1,facing:point(1),regions:[box(0)]};
  const targets=new Set([target]);
  const results=[];
  let sequence=0;
  function sweep(start,end){
    sequence++;
    for(const progress of [.35,.49,.55]){
      bone.matrixWorld=point(progress===.35?start:end);
      resolve({...attack,sequence,progress},targets,(_,i,label,event)=>results.push(event.outcome));
    }
  }
  sweep(1,-1);
  sweep(.22,1);
  target.guards[0]=box(-.4);
  sweep(1,-1);
  target.guards[0]=box(.45);
  enemy.position.z=-1;
  sweep(1,-1);
  assert.deepEqual(results,['block','direct','direct']);
});

for(const fps of [20,30,60]){
  test('training alternates preparation, attacks and recovery at '+fps+' Hz',async()=>{
    const {createTraining}=await import('../modules/training.js');
    const player=actor(0),action=createActions();
    const reaction={active:false,restore(){},advance(){}};
    const defense=createDefense(player,action,reaction);
    const train=createTraining({player,animate(){}},{action,reaction,defense});
    const enemy=actor(5);
    const opponent={actor:enemy,position:enemy.position,action:createActions()};
    function advance(seconds){
      for(let i=0;i<seconds*fps;i++)train(1/fps,opponent,()=>false);
    }
    advance(2);
    assert.equal(action.sequence,0);
    enemy.position.z=1;
    opponent.action.attack();
    advance(.3);
    assert.ok(defense.canIntercept(enemy));
    advance(1.4);
    assert.equal(action.mode,'attack');
    assert.equal(defense.canIntercept(enemy),false);
    advance(.7);
    assert.ok(defense.canIntercept(enemy));
    advance(1.4);
    assert.equal(action.sequence,2);
  });
}

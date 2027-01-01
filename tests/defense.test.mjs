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
    const step=()=>train(1/fps,opponent,(unit,x,z)=>{
      unit.position.x=x;
      unit.position.z=z;
      return true;
    });
    for(let i=0;i<2*fps&&enemy.position.z-player.position.z>1.12;i++){
      if(enemy.position.z-player.position.z<1.5)opponent.action.attack();
      step();
    }
    assert.ok(player.position.z>=3.88);
    // A fresh swing holds the guard only through the dangerous phase.
    opponent.action=createActions();
    opponent.action.attack();
    for(let i=0;i<Math.ceil(.15*fps);i++){
      step();
      opponent.action.update(1/fps,enemy.position,0);
    }
    assert.ok(defense.canIntercept(enemy));
    assert.equal(action.sequence,0);
    opponent.action.update(.16,enemy.position,0);
    step();
    // Let the closed guard lower before the first swing.
    for(let i=0;i<Math.ceil(.14*fps)&&action.closed>0;i++)step();
    if(!action.sequence)step();
    assert.equal(action.mode,'attack');
    assert.equal(defense.canIntercept(enemy),false);
    const seen=new Set();
    for(let strike=1;strike<=8;strike++){
      assert.equal(action.sequence,strike);
      assert.equal(Boolean(action.variant),strike%2===0);
      if(action.variant)seen.add(action.variant.key);
      const duration=action.duration;
      let frames=0;
      while(action.sequence===strike&&frames<fps*2){
        opponent.action.update(1/fps,enemy.position,0);
        step();
        frames++;
      }
      assert.ok(frames/fps>=duration-1e-8);
      assert.ok(frames/fps<=duration+1/fps+1e-8);
    }
    assert.equal(seen.size,4);
  });
}

test('training respects reactions, guard breaks and denied movement',async()=>{
  const {createTraining}=await import('../modules/training.js');
  const player=actor(0),enemy=actor(3),action=createActions();
  const opponent={actor:enemy,position:enemy.position,action:createActions()};
  const reaction={active:false,restore(){},advance(){}};
  const defense=createDefense(player,action,reaction);
  const train=createTraining({player,animate(){}},{action,reaction,defense});
  const step=()=>train(1/30,opponent,()=>false);
  for(let i=0;i<60;i++)step();
  assert.equal(player.position.z,0);
  enemy.position.z=1;
  reaction.active=true;
  step();
  assert.equal(action.sequence,0);
  reaction.active=false;
  defense.intercept({intensity:1.4});
  for(let i=0;i<26;i++)step();
  assert.equal(action.sequence,0);
  step();
  step();
  assert.equal(action.sequence,1);
});

test('repulsion needs frontal contact and counts overlapping palms only once',()=>{
  const point=z=>({x:0,y:0,z});
  const palm={from:point(.2),to:point(1.1),r:.09};
  const pair=[{},{}];
  const rig={player:actor(0),feet:pair,elbows:pair,
    push:{samples:[palm,palm],count:2,forward:point(1)}};
  const solve=createMelee({Vector3:class {}},rig);
  const {action,defense:{manual}}=setup('shield');
  const box=z=>({label:'Tronco',from:point(z),to:point(z),r:.16});
  const other=createActions();
  const target={position:point(1),action:other,regions:[box(.8)]};
  const targets=new Set([target]);
  function sweep(strength,resistance){
    const events=[];
    action.defenseHooks={strength:()=>strength};
    other.defenseHooks={resistance:()=>resistance};
    assert.ok(manual.press('R2'));
    for(const t of [.15,.38,.5,.68]){
      action.shoveTime=t;
      solve(action,targets,(_,i,label,e)=>events.push(e));
    }
    manual.update(1);
    assert.equal(action.sequence,0);
    return events;
  }
  other.attack();
  const hits=sweep(1,1);
  assert.equal(hits.length,1);
  const event=hits[0];
  assert.equal(event.technique,'repulsion');
  assert.equal(event.item,'shield');
  assert.equal(event.lifeImpact,'low');
  other.update(.03,target.position,0);
  assert.equal(other.mode,'recover');
  assert.ok(event.displacement>1);
  assert.ok(sweep(.8,1)[0].displacement<event.displacement);
  assert.equal(sweep(1,4)[0].displacement,0);
  target.position.z=-1;
  assert.equal(sweep(1,1).length,0);
  target.position.z=3;
  target.regions=[box(3)];
  assert.equal(sweep(1,1).length,0);
});

test('only follow-up contacts within the existing break window amplify and interrupt',()=>{
  class Vector3 {
    set(x,y,z){Object.assign(this,{x,y,z});return this;}
    copy(v){return this.set(v.x,v.y,v.z);}
    applyMatrix4(m){return this.copy(m);}
  }
  const {action,enemy,defense}=setup();
  const bone={matrixWorld:{}},pair=[bone,bone];
  const resolve=createMelee({Vector3},{player:enemy,feet:pair,elbows:pair});
  const point=z=>({x:0,y:0,z});
  const box={label:'Tronco',bone:{name:'abdomen'},r:.1,from:point(0),to:point(0)};
  const targets=new Set([{regions:[box],action,defense}]);
  const events=[];
  function swing(sequence){
    for(const progress of [.35,.48]){
      bone.matrixWorld=point(progress===.35?.22:.18);
      resolve({...attack,sequence,progress},targets,(_,i,label,e)=>events.push(e));
    }
  }
  defense.intercept({intensity:1.45});
  for(let n=0;n<4;n++){
    defense.update(.2,0);
    action.update(.2,enemy.position,0);
    swing(n);
    assert.equal(events[n].guardBroken,true);
    assert.equal(events[n].bone,'abdomen');
    assert.equal(events[n].region,'Tronco');
  }
  defense.update(.09,0);
  assert.equal(defense.broken,false);
  swing(4);
  assert.equal(events[4].guardBroken,undefined);
  action.update(.8,enemy.position,0);
  assert.ok(action.attack());
  action.update(.22,enemy.position,0);
  assert.ok(action.attack('L1'));
  action.receiveImpact(events[0]);
  action.update(.04,enemy.position,0);
  assert.equal(action.mode,'recover');
  action.update(.8,enemy.position,0);
  assert.equal(action.sequence,1);
  assert.ok(action.attack());
});

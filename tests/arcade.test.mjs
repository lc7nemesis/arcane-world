import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {classifyImpact,advanceStrike,phase,phaseTime} from '../modules/arcade.js';
import {createReaction} from '../modules/reaction.js';
import {createAttributes} from '../modules/reserves.js';

test('the strike clock is monotone and reversible throughout the sweep',()=>{
  for(let i=1;i<=500;i++){
    const t=i/500;
    assert.ok(phase(t)>phase(t-.002));
    assert.ok(Math.abs(phaseTime(phase(t))-t)<1e-8);
  }
});

for(const fps of [20,30,60,120]){
  test('confirmed hit shortens recovery only after the active sweep at '+fps+' Hz',()=>{
    const a=createActions([{item:'colossal'}]),p={y:0};
    a.attack('R2');
    const length=a.duration,end=a.motion.active[1];
    let time=0,queued=false,last=0;
    while(a.sequence===1&&time<2){
      last=a.progress;
      a.update(1/fps,p,0);
      time+=1/fps;
      if(a.impact)a.confirmed=true;
      if(!queued&&a.canChain){
        queued=a.attack('L1');
        assert.equal(a.attack(),false);
      }
    }
    assert.ok(last>=end&&time<length);
    assert.equal(a.sequence,2);
    assert.ok(a.chain&&!a.impact);
    assert.equal(a.motion.key,'L1');
  });
  test('momentum integrates in physical units and obeys barriers at '+fps+' Hz',()=>{
    const action=createActions(),actor={position:{y:0,z:0,x:0},rotation:{y:0}};
    action.attack();
    const step=(a,x,z)=>{a.position.z=z;return true;};
    while(action.mode==='attack'){
      action.update(1/fps,actor.position,0);
      advanceStrike(actor,action,step);
    }
    assert.ok(Math.abs(actor.position.z-.125)<1e-6);
    action.momentum=.25;
    advanceStrike(actor,action,()=>false);
    assert.ok(Math.abs(actor.position.z-.125)<1e-6);
  });
}

test('hitstop affects only the two participating clocks and cannot stack',()=>{
  const a=createActions(),b=createActions(),c=createActions();
  for(const actor of [a,b]){actor.freeze(.052);actor.freeze(.035);}
  assert.equal(a.localTime(.03),0);
  assert.equal(b.localTime(.03),0);
  assert.equal(c.localTime(.03),.03);
  assert.ok(Math.abs(a.localTime(.03)-.008)<1e-8);
});

test('impact scaling respects guard, attributes and the non-offensive shove',()=>{
  const actor={attributes:createAttributes()},event={modifier:'L2',intensity:1.2,direction:{y:.7}};
  for(const outcome of ['block','break','direct']){
    event.outcome=outcome;
    classifyImpact(event,actor,actor);
    assert.equal(event.fall,outcome==='direct'?'launch':null);
  }
  const defender={attributes:createAttributes({defense:300})};
  classifyImpact(event,actor,defender);
  assert.equal(event.fall,null);
  event.modifier='R2';event.guardBroken=true;
  classifyImpact(event,actor,actor);
  assert.equal(event.fall,'down');
  event.technique='repulsion';
  classifyImpact(event,actor,actor);
  assert.equal(event.fall,null);
  assert.equal(actor.attributes.reserves.get('life'),100);
});

test('launch lands once, releases stagger and restores pelvis under repeated contacts',()=>{
  const node=()=>({position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0}});
  const pair=()=>[node(),node()];
  const player={...node(),parent:node(),getObjectByName:node};
  const rig={player,hips:node(),arms:pair(),elbows:pair(),legs:pair(),knees:pair(),feet:pair(),head:node()};
  const reaction=createReaction(rig),action=createActions();
  let landings=0,peak=0;
  for(let i=0;i<42;i++){
    if(i<28&&i%5===0){
      const e={modifier:'L2',intensity:1.3,region:'Tronco',type:'contusão',direction:{x:0,y:.6,z:.8},outcome:'direct'};
      classifyImpact(e,action,action);action.receiveImpact(e);reaction.receive(e);
    }
    reaction.restore();action.update(1/30,player.position,0);
    reaction.advance(1/30,()=>false);
    peak=Math.max(peak,rig.hips.position.y);
    if(reaction.takeLanding())landings++;
  }
  assert.ok(peak>.45);
  assert.equal(landings,1);
  assert.equal(rig.hips.position.y,0);
  assert.equal(rig.hips.rotation.x,0);
  assert.equal(reaction.active,false);
  assert.ok(action.attack());
});

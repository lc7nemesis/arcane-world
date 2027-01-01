import test from 'node:test';
import assert from 'node:assert/strict';
import {createReaction} from '../modules/reaction.js';

function setup(){
  const node=()=>({rotation:{x:0,y:0,z:0},position:{x:0,y:0,z:0}});
  const pair=()=>[node(),node()];
  const bones={lumbar:node(),abdomen:node(),thorax:node(),neck:node()};
  const player={...node(),parent:node(),getObjectByName:name=>bones[name]};
  const rig={player,hips:node(),head:node(),arms:pair(),elbows:pair(),legs:pair(),knees:pair(),feet:pair()};
  const reaction=createReaction(rig);
  function step(dt,move){
    reaction.restore();
    reaction.advance(dt,move);
  }
  return {rig,bones,reaction,step};
}

test('regional response follows sweep direction and recovers the base pose',()=>{
  for(const sign of [-1,1]){
    const {rig,bones,reaction,step}=setup();
    rig.head.rotation.y=.17;
    reaction.hit(0,'Cabeça',sign,0,0);
    step(.09);
    assert.ok((rig.head.rotation.y-.17)*sign>0&&bones.neck.rotation.y*sign>0);
    assert.ok(bones.thorax.rotation.z*sign<0);
    step(.5);
    assert.equal(rig.head.rotation.y,.17);
    assert.equal(bones.neck.rotation.y,0);
    assert.equal(reaction.active,false);
    reaction.hit(1,'Braço esquerdo',0,0,sign);
    step(.09);
    assert.ok(rig.elbows[1].rotation.x<0);
    assert.equal(rig.elbows[0].rotation.x,0);
    reaction.hit(3,'Perna direita',0,0,sign);
    step(.118);
    assert.ok(rig.knees[0].rotation.x>rig.knees[1].rotation.x);
    assert.equal(rig.elbows[1].rotation.x,0);
    assert.ok(rig.hips.position.y<0);
  }
});

test('recoil respects map axes, collision rejection and frame rate',()=>{
  for(const hz of [20,30,60]){
    for(const strike of [0,2]){
      const {rig,reaction,step}=setup();
      rig.player.parent.rotation.y=Math.PI/2;
      reaction.hit(strike,'Tronco',1,0,0);
      const move=(actor,x,z)=>{
        actor.position.x=x;
        actor.position.z=z;
        return true;
      };
      for(let i=0;i<hz;i++)step(1/hz,move);
      assert.ok(Math.abs(rig.player.position.z-(strike?.094:.052))<1e-8);
      assert.ok(Math.abs(rig.player.position.x)<1e-8);
      reaction.hit(strike,'Tronco',0,0,1);
      step(.02,()=>false);
      step(.04,move);
      assert.ok(Math.abs(rig.player.position.x)<1e-8);
    }
  }
});

test('successive impulses blend without stacking or altering subsequent animation',()=>{
  const {rig,reaction,step}=setup();
  for(let i=0;i<100;i++){
    reaction.hit(2,'Perna esquerda',0,0,1);
    step(.04);
    assert.ok(rig.knees[1].rotation.x<.52);
  }
  reaction.restore();
  rig.knees[1].rotation.x=.28;
  reaction.advance(.03);
  step(.6);
  assert.equal(rig.knees[1].rotation.x,.28);
});

test('equal-speed cuts twist, thrusts push and stronger impacts flex further',()=>{
  function peak(type,intensity){
    const {rig,bones,reaction,step}=setup();
    reaction.receive({type,intensity,region:'Tronco',strike:0,direction:{x:.6,y:0,z:.8}});
    step(.1,(actor,x,z)=>{actor.position.z=z;return true;});
    return {twist:bones.thorax.rotation.y,push:rig.player.position.z,bend:rig.knees[0].rotation.x};
  }
  const cut=peak('corte',1),thrust=peak('perfuração',1);
  assert.ok(cut.twist>thrust.twist);
  assert.ok(thrust.push>cut.push);
  assert.ok(peak('contusão',1.3).bend>peak('contusão',.8).bend);
});

test('block absorbs less motion than a break and both poses recover',()=>{
  function measure(outcome,intensity){
    const {reaction,step,rig}=setup();
    reaction.receive({outcome,intensity,defender:'shield',region:'Braço esquerdo',
      type:'contusão',direction:{x:0,y:0,z:-1},strike:1});
    step(.12);
    const drop=-rig.hips.position.y;
    step(.25);
    assert.equal(reaction.active,outcome==='break');
    step(.6);
    assert.equal(reaction.active,false);
    assert.equal(rig.hips.position.y,0);
    assert.equal(rig.knees[1].rotation.x,0);
    return drop;
  }
  assert.ok(measure('block',.7)<measure('block',1.1));
  assert.ok(measure('block',1.1)<measure('break',1.3));
});

test('repulsion moves along the attack in short collision-checked steps',()=>{
  for(const fps of [20,30,60]){
    for(const limit of [.56,3]){
      const {rig,reaction,step}=setup();
      rig.player.parent.rotation.y=Math.PI/2;
      reaction.receive({outcome:'direct',technique:'repulsion',displacement:1.6,
        strike:0,region:'Tronco',direction:{x:1,y:0,z:0},type:'contusão',intensity:1.25});
      for(let i=0;i<fps;i++)step(1/fps,({position:p},x,z)=>{
        assert.ok(z>=p.z&&z-p.z<=.065001);
        assert.ok(Math.abs(x)<1e-6);
        if(z>limit)return false;
        p.z=z;
        return true;
      });
      const stop=Math.min(limit,1.6);
      assert.ok(rig.player.position.z<=stop+1e-6&&rig.player.position.z>stop-.066);
      assert.equal(reaction.active,false);
    }
  }
});

function exposed(overrides={}){
  return {outcome:'direct',guardBroken:true,region:'Tronco',bone:'thorax',strike:0,
    direction:{x:.6,y:0,z:-.8},type:'contusão',intensity:1.2,...overrides};
}

test('exposed head and chest recoil together while the abdomen folds forward',()=>{
  const peak=event=>{
    const s=setup();
    s.reaction.receive(event);
    s.step(.14);
    return s;
  };
  const head=peak(exposed({region:'Cabeça'}));
  const chest=peak(exposed()),belly=peak(exposed({bone:'abdomen'}));
  assert.ok(head.bones.neck.rotation.x<-.16&&head.rig.head.rotation.z<-.1);
  assert.ok(head.bones.thorax.rotation.x<0);
  assert.ok(chest.bones.thorax.rotation.x<-.13&&chest.bones.thorax.rotation.y>.1);
  assert.ok(belly.bones.abdomen.rotation.x>.25);
  const cut=peak(exposed({type:'corte'})),thrust=peak(exposed({type:'perfuração'}));
  assert.ok(cut.bones.thorax.rotation.y>chest.bones.thorax.rotation.y);
  assert.ok(thrust.bones.thorax.rotation.x<chest.bones.thorax.rotation.x);
  assert.ok(chest.rig.knees[0].rotation.x>thrust.rig.knees[0].rotation.x);
});

test('limb recoil is localized and the supporting leg catches the weight after contact',()=>{
  for(const i of [0,1]){
    const {rig,reaction,step}=setup();
    reaction.receive(exposed({region:i?'Braço esquerdo':'Braço direito'}));
    step(.13);
    assert.ok(rig.arms[i].rotation.x>3*rig.arms[1-i].rotation.x);
    assert.ok(rig.elbows[i].rotation.x>rig.elbows[1-i].rotation.x);
    reaction.receive(exposed({region:i?'Perna esquerda':'Perna direita'}));
    step(.12);
    const bend=rig.knees[i].rotation.x;
    step(.08);
    assert.ok(rig.knees[i].rotation.x>bend&&bend>rig.knees[1-i].rotation.x);
    assert.ok(rig.hips.position.y<-.12);
    step(.6);
    assert.equal(rig.knees[i].rotation.x,0);
  }
});

for(const fps of [20,30,60]){
  test('exposed recoil follows the map axis, respects walls and restores moving poses at '+fps+' Hz',()=>{
    function simulate(event,limit=2){
      const {rig,reaction,step}=setup();
      rig.player.parent.rotation.y=Math.PI/2;
      reaction.receive(event);
      for(let i=0;i<fps;i++){
        reaction.restore();
        rig.player.rotation.y=i*.017;
        rig.head.rotation.x=.12*Math.sin(i);
        step(1/fps,(actor,x,z)=>{
          if(z>limit)return false;
          Object.assign(actor.position,{x,z});
          return true;
        });
      }
      assert.equal(reaction.active,false);
      assert.equal(rig.head.rotation.x,.12*Math.sin(fps-1));
      return rig.player.position.z;
    }
    const e=exposed({direction:{x:1,y:0,z:0}});
    const full=simulate(e);
    assert.ok(Math.abs(full-.33)<1e-7);
    assert.ok(full>4*simulate({...e,guardBroken:false}));
    assert.ok(Math.abs(full/2-simulate({...e,intensity:.6}))<1e-7);
    assert.ok(simulate(e,.14)<=.14);
    for(const outcome of ['break','block']){
      assert.equal(simulate({...e,outcome}),simulate({...e,outcome,guardBroken:false}));
    }
  });
}

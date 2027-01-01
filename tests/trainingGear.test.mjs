import test from 'node:test';
import assert from 'node:assert/strict';
import {createActions} from '../modules/actions.js';
import {createTraining,equipTrainingPartner} from '../modules/training.js';
import {createDefense} from '../modules/defense.js';
import {ATTACK,DEFENSE,equipment} from '../modules/equipment.js';
import {strikeReach} from '../modules/melee.js';

function setup(){
  const player={position:{x:0,y:0,z:0},rotation:{y:0}};
  const models=new Map();
  const actor={player,worldItem:item=>({item}),receive:(key,model)=>models.set(key,model),animate(){}};
  const action=equipTrainingPartner(actor);
  const reaction={active:false,restore(){},advance(){}};
  const defense=createDefense(player,action,reaction);
  const train=createTraining(actor,{action,reaction,defense});
  return {player,models,action,defense,train};
}

test('independent initial grips use the standard shield and break recovery',()=>{
  const {models,action,defense}=setup();
  assert.equal(action.mode,'ready');
  assert.equal(action.possession(ATTACK).model,models.get('colossal'));
  assert.equal(action.possession(DEFENSE).model,models.get('shield'));
  assert.equal(action.style,equipment.get('colossal').style);
  assert.equal(action.carry,1);
  assert.equal(action.shieldCarry,1);
  assert.equal(defense.kind,'shield');
  const light={intensity:1},heavy={intensity:1.4};
  defense.intercept(light);
  assert.equal(light.outcome,'block');
  defense.intercept(heavy);
  assert.equal(heavy.outcome,'break');
  assert.ok(!action.attack());
  defense.update(.9,0);
  assert.ok(action.attack());
  assert.ok(action.wielded&&action.shieldHeld);
  const hero=createActions();
  assert.equal(hero.item,null);
  assert.equal(hero.leftItem,null);
});

for(const fps of [20,30,60]){
  test('eight successive colossal attacks use player timing at '+fps+' Hz',()=>{
    const {player,action,train}=setup();
    const opponent={position:{x:0,y:0,z:5},action:createActions([{item:'shield'}])};
    const step=()=>train(1/fps,opponent,(actor,x,z)=>{
      actor.position.x=x;actor.position.z=z;return true;
    });
    for(let i=0;i<fps*2&&!action.sequence;i++)step();
    const distance=5-player.position.z;
    assert.ok(distance>1.5&&distance<strikeReach(0,'colossal'));
    const seen=new Set();
    for(let i=1;i<=8;i++){
      assert.equal(action.sequence,i);
      assert.equal(!!action.variant,i%2===0);
      assert.ok(action.wielded&&action.shieldHeld);
      seen.add(action.variant?.key??action.strike);
      const duration=action.duration;
      let frames=0;
      while(action.sequence===i&&frames<fps*2){step();frames++;}
      assert.ok(frames/fps>=duration-1e-8&&frames/fps<=duration+1/fps+1e-8);
    }
    assert.deepEqual(seen,new Set([0,1,2,'L1','L2','R1','R2']));
  });
}

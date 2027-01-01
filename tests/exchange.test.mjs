import test from 'node:test';
import assert from 'node:assert/strict';
import {ATTACK,DEFENSE,equipment} from '../modules/equipment.js';
import {createActions} from '../modules/actions.js';
import {createPickups} from '../modules/pickups.js';
import {createExchange} from '../modules/exchange.js';

const position={x:0,y:0,z:0};
function setup(){
  const world=createPickups();
  const actor=createActions();
  const transfers=[];
  const exchange=createExchange(world,actor,
    (item,model)=>transfers.push(['receive',model]),
    previous=>transfers.push(['place',previous.model]));
  const add=item=>world.add(item,{},position,1);
  const request=entry=>exchange.request(exchange.offer(entry),position);
  return {world,actor,exchange,transfers,add,request};
}

for(const [item,category,other,otherCategory] of [
  ['sword',ATTACK,'shield',DEFENSE], ['shield',DEFENSE,'sword',ATTACK]
]){
  test(category+' swaps physical instances after stowing only the selected category',()=>{
    const {world,actor,exchange,transfers,add,request}=setup();
    const first=add(item);
    assert.equal(exchange.offer(first).command,'ADQUIRIR');
    assert.ok(request(first));
    assert.ok(request(add(other)));
    const untouched=actor.possession(otherCategory);
    actor.toggleGrip();actor.update(1.2,{y:0},0);
    actor.toggleShield();actor.update(1.2,{y:0},0);
    const second=add(item);
    assert.equal(exchange.offer(second).command,'TROCAR');
    assert.ok(request(second));
    assert.equal(request(second),false);
    assert.equal(exchange.update(position),null);
    assert.equal(world.nearest(position),second);
    assert.equal(actor.possession(category).model,first.model);
    actor.update(1.2,{y:0},0);
    assert.equal(exchange.update(position),true);
    assert.equal(actor.holding(category),false);
    assert.equal(actor.holding(otherCategory),true);
    assert.equal(actor.possession(otherCategory),untouched);
    assert.equal(actor.possession(category).model,second.model);
    assert.equal(world.nearest(position).model,first.model);
    assert.deepEqual(transfers.slice(-2),[['place',first.model],['receive',second.model]]);
    assert.equal(request(second),false);
    for(let i=0;i<10;i++){
      const current=world.nearest(position);
      const previous=actor.possession(category);
      assert.ok(request(current));
      assert.equal(exchange.waiting,false);
      assert.equal(actor.possession(category).model,current.model);
      assert.equal(world.nearest(position).model,previous.model);
    }
  });
}

test('another actor can win a pickup during stowing without duplicating either object',()=>{
  const {world,actor,exchange,add,request}=setup();
  const a=add('sword');
  request(a);
  actor.toggleGrip();actor.update(1,{y:0},0);
  const b=add('sword');
  request(b);
  const npc=createActions();
  const second=createExchange(world,npc,()=>{},()=>{});
  assert.ok(second.request(second.offer(b),position));
  actor.update(1.2,{y:0},0);
  assert.equal(exchange.update(position),false);
  assert.equal(actor.possession(ATTACK).model,a.model);
  assert.equal(npc.possession(ATTACK).model,b.model);
  assert.equal(world.nearest(position),null);
});

test('leaving reach cancels the pending swap even if the actor returns',()=>{
  const {world,actor,exchange,add,request}=setup();
  const a=add('shield');
  request(a);actor.toggleShield();actor.update(1,{y:0},0);
  const b=add('shield');
  request(b);
  assert.equal(exchange.update({x:0,y:0,z:2}),false);
  actor.update(1.2,{y:0},0);
  assert.equal(exchange.update(position),null);
  assert.equal(world.nearest(position),b);
  assert.equal(actor.possession(DEFENSE).model,a.model);
});

test('different models in the same category share one ownership limit',()=>{
  equipment.set('variant',{...equipment.get('sword'),label:'variante'});
  try{
    const {actor,exchange,world,add,request}=setup();
    request(add('sword'));
    const other=add('variant');
    assert.equal(actor.acquire('variant'),false);
    assert.equal(exchange.offer(other).command,'TROCAR');
    assert.ok(request(other));
    assert.equal(actor.item,'variant');
    assert.equal(world.nearest(position).item,'sword');
    assert.equal(actor.wielded,false);
  }finally{equipment.delete('variant');}
});

test('axe replaces a drawn sword without releasing the shield, then swaps back',()=>{
  const {add,request,actor,exchange,world}=setup();
  const sword=add('sword'),shield=add('shield'),axe=add('axe');
  assert.equal(exchange.offer(axe).command,'ADQUIRIR');
  assert.ok(request(sword));
  assert.ok(request(shield));
  actor.toggleShield();
  actor.update(1.2,position,0);
  let incoming=axe;
  for(const outgoing of [sword,axe]){
    assert.ok(actor.toggleGrip());
    actor.update(1.2,position,0);
    assert.equal(exchange.offer(incoming).command,'TROCAR');
    assert.ok(request(incoming));
    assert.equal(actor.mode,'sheathe');
    actor.update(1.2,position,0);
    assert.ok(exchange.update(position));
    assert.equal(actor.possession(ATTACK).model,incoming.model);
    assert.equal(actor.wielded,false);
    assert.equal(actor.shieldHeld,true);
    assert.equal(actor.possession(DEFENSE).model,shield.model);
    incoming=world.nearest(position);
    assert.equal(incoming.model,outgoing.model);
  }
});

test('colossal sword uses the offensive slot and remains stored until manually drawn',()=>{
  const {actor,add,request,exchange,world}=setup();
  const blade=add('colossal');
  assert.equal(exchange.offer(blade).command,'ADQUIRIR');
  assert.ok(request(blade));
  assert.ok(request(add('shield')));
  const defense=actor.possession(DEFENSE);
  assert.equal(actor.possession(ATTACK).model,blade.model);
  assert.equal(actor.acquire('axe'),false);
  assert.ok(actor.attack());
  assert.equal(actor.style.id,'unarmed');
  actor.update(1,position,0);
  assert.equal(actor.carry,0);
  assert.ok(actor.toggleShield());
  actor.update(1,position,0);
  assert.ok(actor.toggleGrip());
  actor.update(1.2,position,0);
  assert.equal(actor.style.id,'colossal');
  for(const i of [0,1,2,0,1]){
    assert.ok(actor.attack());
    assert.equal(actor.strike,i);
    actor.update(1,position,0);
  }
  const axe=add('axe');
  assert.equal(exchange.offer(axe).command,'TROCAR');
  assert.ok(request(axe));
  assert.equal(actor.mode,'sheathe');
  actor.update(1.3,position,0);
  assert.ok(exchange.update(position));
  assert.equal(world.nearest(position).model,blade.model);
  assert.equal(actor.item,'axe');
  assert.equal(actor.carry,0);
  assert.equal(actor.shieldHeld,true);
  assert.equal(actor.possession(DEFENSE),defense);
});

test('twinblade stays on the back for bare strikes and varies thrust height under manual control',()=>{
  const {actor,exchange,request,add,world}=setup();
  const twin=add('twinblade');
  assert.equal(exchange.offer(twin).command,'ADQUIRIR');
  assert.ok(request(twin));
  assert.ok(request(add('shield')));
  assert.ok(actor.attack());
  assert.equal(actor.style.id,'unarmed');
  actor.update(1,position,0);
  assert.equal(actor.carry,0);
  assert.ok(actor.toggleShield());
  actor.update(1,position,0);
  assert.ok(actor.toggleGrip());
  actor.update(.5,position,0);
  assert.equal(actor.attack(),false);
  actor.update(.6,position,0);
  assert.equal(actor.style.id,'twinblade');
  assert.ok(actor.attack());
  const order=[];
  for(let frame=0;frame<180 && actor.mode==='attack';frame++){
    if(actor.impact && order.at(-1)!==actor.sequence){
      order.push(actor.sequence);
      assert.equal(actor.strike,(order.length-1)%3);
    }
    if(actor.progress>.87 && order.length<5)actor.attack();
    actor.update(1/30,position,0);
  }
  assert.equal(order.length,5);
  actor.update(6,position,0);
  assert.equal(actor.wielded,true);
  const sword=add('colossal');
  assert.equal(exchange.offer(sword).command,'TROCAR');
  assert.ok(request(sword));
  assert.equal(actor.mode,'sheathe');
  actor.update(1.2,position,0);
  assert.ok(exchange.update(position));
  assert.equal(world.nearest(position).model,twin.model);
  assert.equal(actor.item,'colossal');
  assert.equal(actor.wielded,false);
  assert.equal(actor.shieldHeld,true);
});

for(const item of ['scythe','trident'])for(const held of [false,true]){
  test(item+' draw, combo and exchange preserve shield held='+held,()=>{
    const {actor,exchange,request,add,world}=setup();
    const weapon=add(item);
    assert.equal(exchange.offer(weapon).command,'ADQUIRIR');
    assert.ok(request(weapon));
    assert.ok(request(add('shield')));
    const defense=actor.possession(DEFENSE);
    if(held){
      assert.ok(actor.toggleShield());
      actor.update(1,position,0);
    }
    assert.ok(actor.attack());
    assert.equal(actor.style.id,'unarmed');
    actor.update(1,position,0);
    assert.equal(actor.carry,0);
    assert.ok(actor.toggleGrip());
    actor.update(1.2,position,0);
    assert.equal(actor.style.id,item);
    for(const index of [0,1,2,0,1]){
      assert.ok(actor.attack());
      assert.equal(actor.strike,index);
      actor.update(actor.duration,position,0);
    }
    actor.update(6,position,0);
    assert.equal(actor.wielded,true);
    const axe=add('axe');
    assert.equal(exchange.offer(axe).command,'TROCAR');
    assert.ok(request(axe));
    assert.equal(actor.mode,'sheathe');
    actor.update(1.3,position,0);
    assert.ok(exchange.update(position));
    assert.equal(world.nearest(position).model,weapon.model);
    assert.equal(actor.item,'axe');
    assert.equal(actor.carry,0);
    assert.equal(actor.shieldHeld,held);
    assert.equal(actor.possession(DEFENSE),defense);
  });
}

for(const weapon of ['sword','axe','colossal','twinblade','scythe','trident']){
  test('great shield exchanges preserve the drawn '+weapon,()=>{
    const {actor,exchange,request,add,world}=setup();
    const board=add('greatShield');
    assert.equal(exchange.offer(board).command,'ADQUIRIR');
    assert.ok(request(board));
    assert.ok(request(add(weapon)));
    assert.equal(actor.acquire('shield'),false);
    assert.equal(actor.shieldHeld,false);
    actor.toggleGrip();
    actor.update(1.4,position,0);
    const offensive=actor.possession(ATTACK);
    actor.toggleShield();
    actor.update(1.3,position,0);
    for(const strike of [0,1,2,0]){
      assert.ok(actor.attack());
      assert.equal(actor.strike,strike);
      actor.update(1.4,position,0);
    }
    actor.update(6,position,0);
    assert.equal(actor.shieldHeld,true);
    let incoming=add('shield');
    for(const old of [board,incoming]){
      assert.equal(exchange.offer(incoming).command,'TROCAR');
      assert.ok(request(incoming));
      assert.equal(actor.mode,'shield');
      actor.update(.3,position,0);
      assert.equal(exchange.update(position),null);
      assert.equal(actor.possession(DEFENSE).model,old.model);
      actor.update(1,position,0);
      assert.ok(exchange.update(position));
      assert.equal(actor.possession(DEFENSE).model,incoming.model);
      assert.equal(actor.shieldHeld,false);
      assert.equal(actor.possession(ATTACK),offensive);
      assert.equal(actor.wielded,true);
      incoming=world.nearest(position);
      assert.equal(incoming.model,old.model);
      actor.toggleShield();
      actor.update(1.3,position,0);
    }
  });
}

test('great shield leaves the right fist and both kicks available',()=>{
  const {actor,request,add}=setup();
  assert.ok(request(add('greatShield')));
  assert.ok(actor.toggleShield());
  actor.update(1.2,position,0);
  for(const [key,index] of [[null,0],['R1',2],['R2',3],['L2',0]]){
    assert.ok(actor.attack(key));
    assert.equal(actor.strike,index);
    actor.update(1,position,0);
  }
  assert.ok(actor.jump());
  assert.equal(actor.toggleShield(),false);
  assert.equal(actor.shieldHeld,true);
});

for(const weapon of ['sword','axe','colossal','twinblade','scythe','trident']){
  test('bracer replaces either shield without changing '+weapon,()=>{
    const {actor,add,exchange,request,world}=setup();
    assert.ok(request(add(weapon)));
    const offensive=actor.possession(ATTACK);
    assert.ok(actor.toggleGrip());
    actor.update(1.4,position,0);
    const light=add('shield');
    assert.ok(request(light));
    for(const item of ['bracer','greatShield','bracer']){
      const previous=actor.possession(DEFENSE);
      assert.ok(actor.toggleShield());
      actor.update(1.3,position,0);
      const incoming=world.nearest(position) ?? add(item);
      assert.equal(incoming.item,item);
      assert.equal(exchange.offer(incoming).command,'TROCAR');
      assert.ok(request(incoming));
      assert.equal(actor.mode,'shield');
      actor.update(1.3,position,0);
      assert.ok(exchange.update(position));
      assert.equal(actor.leftItem,item);
      assert.equal(actor.shieldHeld,false);
      assert.equal(actor.possession(ATTACK),offensive);
      assert.equal(actor.wielded,true);
      assert.equal(world.nearest(position).model,previous.model);
      if(previous.item==='shield')world.take(world.nearest(position),position,()=>true);
    }
    assert.ok(actor.toggleShield());
    actor.update(1,position,0);
    for(const index of [0,1,2,0,1]){
      assert.ok(actor.attack());
      assert.equal(actor.strike,index);
      actor.update(1.4,position,0);
    }
    actor.update(6,position,0);
    assert.equal(actor.shieldHeld,true);
    assert.equal(actor.wielded,true);
  });
}

test('bracer leaves both punches and kicks available, worn or stored',()=>{
  const {actor,add,request,exchange}=setup();
  const bracer=add('bracer');
  assert.equal(exchange.offer(bracer).command,'ADQUIRIR');
  assert.ok(request(bracer));
  for(const worn of [false,true,false]){
    if(actor.shieldHeld!==worn){
      assert.ok(actor.toggleShield());
      assert.equal(actor.jump(),false);
      actor.update(1,position,0);
    }
    for(const index of [0,1,2,3]){
      assert.ok(actor.attack(index>=2?'R1':null));
      assert.equal(actor.strike,index);
      actor.update(1,position,0);
      assert.equal(actor.shieldHeld,worn);
    }
  }
});

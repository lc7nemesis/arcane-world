import {createActions} from './actions.js';
import {strikeReach} from './melee.js';
import {createMotor} from './locomotion.js';

export function equipTrainingPartner(actor){
  const gear=['colossal','shield'].map(item=>({item,model:actor.worldItem(item,actor.player)}));
  const action=createActions(gear);
  for(const {item,model} of gear)actor.receive(item,model);
  actor.animate(1/30,0,0,actor.player.rotation.y,action);
  return action;
}

// Keep pursuit local to the training encounter.
export const trainingRange=8;

function incoming(action,distance){
  if(action.mode!=='attack'||distance>(action.wielded?3.15:1.75))return false;
  const active=action.motion?.active;
  return action.progress<(active?active[1]:action.strike<2?.59:.64);
}

export function createTraining(actor,target){
  const {player}=actor,action=target.action;
  const motor=createMotor();
  const options=['R1','R2','L2','L1'];
  const manual=target.defense.manual;
  let watched=null,sequence=-1,decision=0,response=null;
  function defend(other,distance){
    if(!incoming(other,distance)){
      manual.release();
      return;
    }
    if(watched!==other||sequence!==other.sequence){
      manual.release();
      if(watched!==other)decision=0;
      watched=other;
      sequence=other.sequence;
      // Mix tactics against repeated attacks, favour ducking under high arcs.
      const high=other.motion?.key===(other.wielded?'R1':'R2')||
        (!other.wielded&&other.motion?.key==='L1');
      const choice=decision++%5;
      response=choice===0?null:choice===1?(high?'L2':'L1'):
        choice===2?'R2':choice===3?'R1':high?'L1':'L2';
    }
    if(response===undefined||action.manual)return;
    const until=(other.motion.active[0]-other.progress)*other.duration;
    if(response==='R2'&&until>.105)return;
    if(manual.press(response))response=undefined;
  }
  let alternate=false,remaining=options.length,last=null;

  function attack(other,distance){
    let key=null;
    if(alternate){
      // Use openings for a heavy blow, a quick reply after a swing,
      // and a rising strike in close quarters. Avoid repeating a variant.
      const preferred=other.staggered||other.shieldHeld?'R2':
        other.mode==='attack'?'R1':distance<.92?'L2':null;
      // Draw from the unused variants so a permanent shield cannot starve
      // the other moves. Refill only after all four have been used.
      if(!remaining)remaining=options.length;
      const pick=options.indexOf(preferred);
      const index=pick>=0&&pick<remaining&&preferred!==last?pick:
        options[0]===last&&remaining>1?1:0;
      key=options[index];
      options[index]=options[--remaining];
      options[remaining]=key;
    }
    if(action.attack(key)){
      if(key)last=key;
      alternate=!alternate;
    }
  }

  return function train(dt,opponent,tryStep){
    const p=player.position,q=opponent.position;
    const dx=q.x-p.x,dz=q.z-p.z,distance=Math.hypot(dx,dz);
    const oldX=p.x,oldZ=p.z;
    target.reaction.restore();
    action.update(dt,p,p.y);
    if(action.mode==='ready'&&!target.reaction.active&&!action.staggered)
      defend(opponent.action,distance);
    manual.move(dt,tryStep);
    const ready=(!action.manual||action.manual==='guard')&&action.mode==='ready'&&!target.reaction.active&&!action.staggered;
    let moving=false;
    if(distance<=trainingRange&&distance>0){
      action.engage();
      if(ready){
        const delta=Math.atan2(dx,dz)-player.rotation.y;
        const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
        player.rotation.y+=Math.max(-dt*2.4,Math.min(dt*2.4,turn));
        if(Math.abs(turn)<.35){
          const other=opponent.action;
          const shield=other.shieldHeld&&other.leftItem!=='bracer';
          // Approach inside the aim envelope. Only the swept blade can confirm a hit.
          const spacing=action.wielded
            ? strikeReach(action.nextStrike,action.item)*(shield?.83:.75)
            : shield?1.32:1.06;
          if(distance>spacing+.06){
            const speed=Math.min(3.7,Math.sqrt(24*(distance-spacing)));
            const step=motor.advance(dt,speed*dx/distance,speed*dz/distance);
            moving=tryStep(player,p.x+step.x,p.z+step.z);
          }
          const remaining=Math.hypot(q.x-p.x,q.z-p.z);
          // Stay available to the shared guard solver until the threat passes.
          // Only the normal action clock can release the next strike.
          if(remaining<=spacing+.06&&!incoming(other,remaining))attack(other,remaining);
        }
      }
    }
    if(!moving)motor.reset();
    const x=p.x-oldX,z=p.z-oldZ;
    target.defense.update(dt,Math.hypot(x,z)/dt,opponent.actor,opponent.action);
    actor.animate(dt,x,z,player.rotation.y,action);
    target.reaction.advance(dt,tryStep);
  };
}

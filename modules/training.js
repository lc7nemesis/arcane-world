import {createMotor} from './locomotion.js';

// Keep pursuit local to the training encounter.
export const trainingRange=8;

function incoming(action,distance){
  if(action.mode!=='attack'||distance>(action.wielded?3.15:1.75))return false;
  const active=action.variant?.active??action.style.active;
  return action.progress<(active?active[1]:action.strike<2?.59:.64);
}

export function createTraining(actor,target){
  const {player}=actor,action=target.action;
  const motor=createMotor();
  const options=['R1','R2','L2','L1'];
  let alternate=false,index=0,last=null;

  function attack(other,distance){
    let key=null;
    if(alternate){
      // Use openings for a heavy blow, a quick reply after a swing,
      // and a rising strike in close quarters. Avoid repeating a variant.
      const preferred=other.staggered||other.shieldHeld?'L1':
        other.mode==='attack'?'R1':distance<.92?'R2':null;
      if(preferred&&preferred!==last)key=preferred;
      else{
        if(options[index]===last)index=(index+1)%options.length;
        key=options[index];
        index=(index+1)%options.length;
      }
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
    const ready=action.mode==='ready'&&!target.reaction.active&&!action.staggered;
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
          const spacing=shield?1.32:1.06;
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

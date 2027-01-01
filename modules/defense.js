import {createManual} from './manual.js';
import {createBodyTarget} from './melee.js';
import {createReaction} from './reaction.js';

// Temporary physical thresholds, on the same scale as melee impact intensity.
export const capacity={arms:1.10,bracer:1.14,shield:1.25,greatShield:1.39};
const smooth=t=>t*t*(3-2*t);

export function inFront(actor,attacker){
  const dx=attacker.position.x-actor.position.x,dz=attacker.position.z-actor.position.z;
  const distance=Math.hypot(dx,dz),yaw=actor.rotation.y;
  return distance>0 && dx*Math.sin(yaw)+dz*Math.cos(yaw)>.43*distance;
}

export function createDefense(actor,action,reaction){
  const manual=createManual(actor,action,reaction);
  let lift=0,eligible=false,broken=0;
  action.block=action.guardSide=0;
  return {
    manual,
    get broken(){return broken>0;},
    get kind(){return action.shieldHeld?action.leftItem:'arms';},
    update(dt,speed,enemy,attack){
      broken=Math.max(0,broken-dt);
      action.staggered=broken>0;
      manual.update(dt);
      eligible=(!action.manual||manual.guarding) && action.mode==='ready' && !broken && !reaction.active && speed<=4.5;
      const threat=eligible && attack?.mode==='attack' && inFront(actor,enemy)
        && Math.hypot(actor.position.x-enemy.position.x,actor.position.z-enemy.position.z)
          <=(attack.wielded?3.15:1.75);
      if(eligible&&manual.guarding&&!threat)action.guardSide*=Math.max(0,1-12*dt);
      if(threat){
        action.engage();
        // Meet a hook on the incoming side. Straight thrusts stay centred.
        const lateral=attack.motion?.key==='L1'||attack.motion?.key==='L2'||attack.motion?.key==='R1';
        const side=attack.wielded?(lateral?(attack.reverse?-1:1):0):
          (attack.motion?.key==='L1'||attack.motion?.key==='R2'?(attack.strike%2?-1:1):0);
        action.guardSide+=(side-action.guardSide)*Math.min(1,dt*15);
      }
      lift=eligible&&(threat||manual.guarding)?Math.min(1,lift+dt/.105):Math.max(0,lift-dt/.19);
      if(action.mode!=='ready')lift=0;
      action.block=smooth(lift);
    },
    canIntercept(attacker){
      return eligible && action.mode==='ready' && !reaction.active && !broken &&
        action.block>=.48 && inFront(actor,attacker);
    },
    intercept(event){
      const kind=this.kind;
      event.defender=kind;
      if(event.intensity>capacity[kind]){
        event.outcome='break';
        broken=.88;
        action.staggered=true;
      }else event.outcome='block';
      manual.contact(event);
    }
  };
}

// Local samples move with the forearms or the actual held shield. Keep both
// ends of each sweep, including the frame in which the guard finishes rising.
export function createCombatant(T,actor,action){
  const {rig,player}=actor;
  const target=createBodyTarget(T,rig);
  const reaction=createReaction(rig),defense=createDefense(player,action,reaction);
  const probes=[];
  function add(x,y,z,r,side){
    const i=count++;
    let box=probes[i];
    if(!box)box=probes[i]={from:new T.Vector3(),to:new T.Vector3()};
    box.label=side===0?'Braço direito':'Braço esquerdo';
    box.r=r;
    box.from.copy(box.to);
    box.to.set(x,y,z).applyMatrix4(side===null?shield.matrixWorld:rig.elbows[side].matrixWorld);
    if(reset)box.from.copy(box.to);
  }
  let count=0,reset=true,shield,lastKind;
  const sampleBody=target.sample;
  target.actor=player;
  target.action=action;
  target.reaction=reaction;
  target.defense=defense;
  target.guards=probes;
  target.facing=new T.Vector3();
  target.sample=()=>{
    sampleBody();
    target.facing.set(0,0,1).transformDirection(player.matrixWorld);
    count=0;
    if(!action.block||action.mode!=='ready'){
      target.guardCount=0;
      lastKind=null;
      return;
    }
    const kind=defense.kind;
    reset=lastKind!==kind;
    lastKind=kind;
    if(kind==='arms'||kind==='bracer'){
      const leftOnly=action.wielded||kind==='bracer';
      for(let side=leftOnly?1:0;side<2;side++){
        for(let i=0;i<4;i++)add(0,-.06-.085*i,0,kind==='arms'?.099:.121,side);
      }
    }else{
      shield=actor.heldShield();
      if(shield){
        if(kind==='shield'){
          for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
            if(i*i+j*j<=5)add(.099,i*.088,j*.088,.066,null);
          }
        }else{
          const surface=actor.defenseSurface(action);
          for(let i=-6;i<=6;i++){
            const y=i*.097,width=surface.widthAt(y);
            for(let j=-3;j<=3;j++){
              const z=j*.108;
              if(Math.abs(z)<width)add(surface.curve(z),y,z,.081,null);
            }
          }
        }
      }
    }
    target.guardCount=count;
  };
  return target;
}

// Run after equipment IK, before contact sampling. Rigid gear follows its
// parent bone. The shield poses use their existing grip solvers instead.
export function poseDefense(rig,action){
  const amount=action.block;
  if(!amount||action.mode!=='ready')return;
  const bracer=action.shieldHeld&&action.leftItem==='bracer';
  if(action.shieldHeld&&!bracer)return;
  for(let i=action.wielded||bracer?1:0;i<2;i++){
    const arm=rig.arms[i].rotation,fore=rig.elbows[i].rotation;
    const side=i?1:-1;
    arm.x+=(-1.42-arm.x)*amount;
    arm.y+=(-side*(bracer?.45:.27)+.37*action.guardSide-arm.y)*amount;
    arm.z+=(side*.10-arm.z)*amount;
    fore.x+=((bracer?-1.16:-1.39)-fore.x)*amount;
    fore.y+=(side*.12-fore.y)*amount;
  }
}

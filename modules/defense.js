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
      eligible=!action.incorporeal && (!action.manual||manual.guarding) && action.mode==='ready' && !broken && !reaction.active && speed<=4.5;
      const threat=eligible && (attack?.mode==='attack'||attack?.shove) && inFront(actor,enemy)
        && Math.hypot(actor.position.x-enemy.position.x,actor.position.z-enemy.position.z)
          <=(attack.wielded?(attack.ranges?.[attack.item]?.[0][3]??3.15):1.75);
      if(eligible&&manual.guarding&&!threat)action.guardSide*=Math.max(0,1-12*dt);
      if(threat){
        action.engage();
        // Meet a hook on the incoming side. Straight thrusts stay centred.
        const lateral=attack.motion?.key==='L1'||attack.motion?.key==='L2'||attack.motion?.key==='R1';
        const side=attack.wielded?(lateral?(attack.reverse?-1:1):0):
          (attack.motion?.key==='L1'||attack.motion?.key==='R2'?(attack.strike%2?-1:1):0);
        action.guardSide+=(side-action.guardSide)*Math.min(1,dt*15);
      }
      lift=threat||manual.guarding?Math.min(1,lift+dt/.105):Math.max(0,lift-dt/.19);
      if(action.mode!=='ready'||action.shove)lift=0;
      action.block=smooth(lift);
    },
    canIntercept(attacker){
      return eligible && action.mode==='ready' && !reaction.active && !broken &&
        action.block>=.48 && inFront(actor,attacker);
    },
    intercept(event){
      const kind=this.kind;
      event.defender=kind;
      const closed=manual.guarding?action.closed:0;
      if(event.intensity>Math.min(1.44,capacity[kind]*(1+.15*closed))){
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
  action.attributes=actor.attributes;
  const target=createBodyTarget(T,rig);
  if(target.incorporeal){
    target.actor=player;
    target.action=action;
    target.rings=actor.rings;
    target.innate=actor.innate;
    return target;
  }
  const reaction=createReaction(rig),defense=createDefense(player,action,reaction);
  const probes=[];
  const push=rig.push={samples:probes,count:0,forward:null};
  function add(x,y,z,r,side,weapon){
    const i=count++;
    let box=probes[i];
    if(!box)box=probes[i]={from:new T.Vector3(),to:new T.Vector3()};
    box.label=side===0?'Braço direito':'Braço esquerdo';
    const mineral=rig.anatomy?.species==='primordial';
    box.r=r*(rig.size??1)*(side===null||weapon?1:mineral?.86:rig.anatomy?.species==='bestial'?rig.anatomy.width:rig.anatomy?1.3:1);
    if(mineral)y*=1.04;
    box.from.copy(box.to);
    box.to.set(x,y,z).applyMatrix4(weapon?weapon.matrixWorld:side===null?shield.matrixWorld:rig.elbows[side].matrixWorld);
    if(reset)box.from.copy(box.to);
  }
  let count=0,reset=true,shield,lastKind;
  const sampleBody=target.sample;
  target.actor=player;
  target.action=action;
  target.weaponSamples=actor.weaponSamples;
  target.reaction=reaction;
  target.defense=defense;
  target.guards=probes;
  push.forward=target.facing=new T.Vector3();
  target.sample=()=>{
    sampleBody();
    target.facing.set(0,0,1).transformDirection(player.matrixWorld);
    count=0;
    push.count=0;
    if((!action.shove&&!action.block)||action.mode!=='ready'){
      target.guardCount=0;
      lastKind=null;
      return;
    }
    const kind=defense.kind;
    const shape=action.shove||(action.closed?(action.wielded&&!action.shieldHeld?action.item:action):kind);
    reset=lastKind!==shape;
    lastKind=shape;
    if(kind==='arms'||kind==='bracer'){
      const leftOnly=action.wielded||kind==='bracer';
      for(let side=leftOnly?1:0;side<2;side++){
        if(action.shove&&kind==='arms')add(0,-.32,0,.094,side);
        else for(let i=0;i<4;i++)add(0,-.06-.085*i,0,kind==='arms'?.099:.121,side);
        if(action.closed&&!action.shove)add(0,-.36,0,.091,side);
      }
      if(action.closed&&action.wielded&&!action.shieldHeld&&!action.shove){
        // Independent sweep history, shared blade geometry.
        for(const sample of actor.weaponSamples())
          add(0,sample.y,sample.z,sample.r,0,sample.bone);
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
    if(action.shove)push.count=count;
    target.guardCount=action.shove?0:count;
  };
  return target;
}

// Aim relative to the actor rather than inheriting the full crouch and
// shoulder twist. Preserve equipment sockets and the automatic guard pose.
export function createDefensePose(T,rig,wrist){
  const parent=new T.Quaternion(),goal=new T.Quaternion(),angles=new T.Euler();
  function aim(i,amount,yaw,pitch,bend,roll){
    const arm=rig.arms[i];
    parent.identity();
    for(let node=arm.parent;node!==rig.player;node=node.parent)parent.premultiply(node.quaternion);
    goal.setFromEuler(angles.set(pitch,yaw,0,'YXZ')).premultiply(parent.invert());
    arm.quaternion.slerp(goal,amount);
    rig.elbows[i].quaternion.slerp(goal.setFromEuler(angles.set(-bend,roll,0)),amount);
  }
  return function poseDefense(action){
    if(action.mode!=='ready')return;
    const plate=action.shieldHeld&&action.leftItem==='bracer';
    const board=action.shieldHeld&&!plate;
    const {closed,drive,block,guardSide}=action;
    for(let i=0;i<2;i++){
      const arm=rig.arms[i].rotation,fore=rig.elbows[i].rotation;
      const side=i?1:-1;
      if(!i&&action.wielded){
        // Keep long shafts and the rear blade outside the left arm's path.
        const long=action.item==='trident'||action.item==='scythe'||action.item==='twinblade';
        if(closed&&!action.shieldHeld){
          aim(0,closed,long?-.12:.22,-.94,1.03,long?.29:.43);
          wrist.rotation.x*=1-closed;
        }
        arm.z-=.21*drive;
        continue;
      }
      if(i&&board)continue; // shield IK owns this arm
      if(action.shove){
        if(!i&&action.shieldHeld){
          arm.x+=.69*drive;
          arm.z-=.38*drive;
          fore.x-=.25*drive;
        }else{
          const extension=drive/Math.max(.001,action.evasion);
          if(plate)aim(i,action.evasion,-.42,-.93-.51*extension,1.8-.84*extension,.23);
          else aim(i,action.evasion,-side*.27,-.74-.63*extension,1.77-1.57*extension,side*.16);
        }
        continue;
      }
      if(!action.shieldHeld||plate&&i){
        arm.x+=(-1.42-arm.x)*block;
        arm.y+=(-side*(plate?.45:.27)+.37*guardSide-arm.y)*block;
        arm.z+=(side*.10-arm.z)*block;
        fore.x+=((plate?-1.16:-1.39)-fore.x)*block;
        fore.y+=(side*.12-fore.y)*block;
      }
      if(closed){
        if(plate&&i)aim(i,closed,-.58+.14*guardSide,-1.27,1.51,.36);
        else aim(i,closed,-side*.4+.17*guardSide,-1.17,1.84,side*.15);
      }
    }
  };
}

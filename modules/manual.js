import {bodyGap} from './tactics.js';
// Times in seconds. Travel is the integral of a smooth velocity pulse.
const lengths={L1:.57,L2:.65,R1:.56};
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Tunable motion envelopes. Resources and character attributes are optional
// actor hooks, so no pool or cooldown is owned by the animation clock.
const pushes={
  hands:{duration:.64,step:.22,force:1.12},
  freeArm:{duration:.61,step:.19,force:1.02},
  bracer:{duration:.67,step:.26,force:1.18},
  shield:{duration:.71,step:.29,force:1.25},
  greatShield:{duration:.82,step:.46,force:1.36}
};
const thrust=t=>ease((t-.2)/.31);
const travel=t=>ease((t-.055)/.33);

export function createManual(actor,action,reaction){
  let time=0,side=1,heading=0,closed=0;
  action.closed=action.shoveTime=action.drive=action.shoveId=0;
  action.shove=null;
  action.manual=null;
  action.evasion=action.leanSide=0;
  function clear(){
    action.manual=null;
    action.shove=null;
    action.evasion=action.leanSide=action.drive=0;
  }
  return {
    press(key=null){
      if(action.manual||action.mode!=='ready'||action.staggered||reaction.active||
         (key!==null&&key!=='R2'&&!Object.prototype.hasOwnProperty.call(lengths,key)))return false;
      action.engage();
      action.manual=key??'guard';
      time=0;
      if(key==='R2'){
        const kind=action.shieldHeld?action.leftItem:action.wielded?'freeArm':'hands';
        action.shove=pushes[kind];
        action.shoveId++;
        action.shoveTime=0;
        action.defenseHooks?.spend?.('repulsion','high');
      }
      heading=actor.rotation.y;
      if(key==='L1')action.leanSide=side=-side;
      return true;
    },
    release(){if(action.manual==='guard')clear();},
    move(dt,tryStep,opponent){
      const key=action.manual;
      if(reaction.active)return;
      const push=action.shove;
      if(!push&&key!=='L1'&&key!=='R1')return;
      const distance=push?push.step*(thrust((time+dt)/push.duration)-thrust(time/push.duration)):
        (key==='L1'?1.04:1.32)*(travel(time+dt)-travel(time));
      const s=Math.sin(heading),c=Math.cos(heading);
      const x=push?s:key==='L1'?side*c:-s,z=push?c:key==='L1'?-side*s:-c;
      // Sweep in short increments even at the frame-time cap.
      for(let remaining=distance;remaining>0;remaining-=.07){
        const step=Math.min(.07,remaining),p=actor.position;
        if(push&&opponent&&Math.hypot(p.x+step*x-opponent.x,p.z+step*z-opponent.z)<bodyGap)break;
        if(!tryStep(actor,p.x+step*x,p.z+step*z))break;
      }
    },
    update(dt){
      const key=action.manual;
      closed=key==='guard'?Math.min(1,closed+dt/.13):Math.max(0,closed-dt/.14);
      action.closed=ease(closed);
      if(!key)return;
      action.engage();
      time+=dt;
      if(key==='guard')return;
      if(action.shove){
        const t=action.shoveTime=time/action.shove.duration;
        if(t>=1){clear();return;}
        action.evasion=ease(t/.2)*(1-ease((t-.59)/.41));
        action.drive=thrust(t)*(1-ease((t-.52)/.34));
        return;
      }
      if(time>=lengths[key]){clear();return;}
      action.evasion=ease(time/(key==='L2'?.17:.135))*
        (1-ease((time-lengths[key]+.25)/.25));
    },
    get guarding(){return action.manual==='guard';},
    contact(event){
      if(event.outcome==='break'){
        clear();
        closed=action.closed=0;
      }
    }
  };
}

// Applied before leg IK and spine distribution. Body samples follow the bones.
export function prepareDefense({hips,chest,head},action){
  const k=action.manual,a=action.evasion,block=action.block;
  const compact=action.closed,drive=action.drive;
  if(compact||action.shove){
    const board=action.shieldHeld&&action.leftItem==='greatShield';
    const load=action.shove?a-drive:0;
    const sink=compact*(board?.112:.071)+load*.139+.046*drive;
    hips.position.y-=sink;
    chest.position.y-=sink;
    hips.position.z-=.058*compact+.095*load-.112*drive;
    chest.rotation.x+=.135*compact+.26*load+.38*drive;
    const twist=(action.shieldHeld||action.wielded) ? .19*load-.32*drive : 0;
    hips.rotation.y+=twist*.66;
    chest.rotation.y+=twist;
    head.rotation.y-=twist*.7;
    head.rotation.x+=.093*compact-.23*drive-.13*load;
    if(action.shove||!k)return;
  }
  const low=k==='L2',back=k==='R1',side=action.leanSide*a;
  const drop=.018*block+a*(low?.34:back?.115:.085);
  hips.position.y-=drop;
  chest.position.y-=drop;
  hips.position.x+=.088*side;
  hips.position.z+=a*(low?-.115:back?-.082:.034);
  hips.rotation.y+=.21*side+.08*block;
  chest.rotation.x+=.035*block+a*(low?.78:back?-.22:.21);
  chest.rotation.z-=.28*side;
  chest.rotation.y-=.31*side+.13*block;
  head.rotation.x-=a*(low?.49:back?-.12:.10);
  head.rotation.z+=.16*side;
}

// The support arm balances the step. Held equipment keeps its grip solver.
export function balanceArms({arms,elbows},action){
  const a=action.evasion,side=action.leanSide;
  if(action.shove)return;
  for(let i=0;i<2;i++){
    if(i===0?action.wielded:action.shieldHeld&&action.leftItem!=='bracer')continue;
    const sign=i?1:-1;
    arms[i].rotation.x+=.24*sign*side*a;
    arms[i].rotation.z+=sign*.22*a;
    elbows[i].rotation.x-=.16*a;
  }
}

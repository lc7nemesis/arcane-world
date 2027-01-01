// Times in seconds. Travel is the integral of a smooth velocity pulse.
const lengths={L1:.57,L2:.65,R1:.56,R2:.74};
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const travel=t=>ease((t-.055)/.33);

export function createManual(actor,action,reaction){
  let time=0,side=1,heading=0,reply=0,recoil=0,spent=false;
  action.manual=null;
  action.evasion=action.leanSide=0;
  function clear(){
    action.manual=null;
    action.evasion=action.leanSide=reply=0;
  }
  return {
    press(key=null){
      if(action.manual||action.mode!=='ready'||action.staggered||reaction.active||
         (key!==null&&!Object.prototype.hasOwnProperty.call(lengths,key)))return false;
      action.engage();
      action.manual=key??'guard';
      time=0;
      spent=false;
      heading=actor.rotation.y;
      if(key==='L1')action.leanSide=side=-side;
      return true;
    },
    release(){if(action.manual==='guard')clear();},
    move(dt,tryStep){
      const key=action.manual;
      if(reaction.active||!(key==='L1'||key==='R1'))return;
      const distance=(key==='L1'?1.04:1.32)*(travel(time+dt)-travel(time));
      const s=Math.sin(heading),c=Math.cos(heading);
      const x=key==='L1'?side*c:-s,z=key==='L1'?-side*s:-c;
      // Sweep in short increments even at the frame-time cap.
      for(let remaining=distance;remaining>0;remaining-=.07){
        const step=Math.min(.07,remaining),p=actor.position;
        if(!tryStep(actor,p.x+step*x,p.z+step*z))break;
      }
    },
    update(dt){
      const key=action.manual;
      if(!key)return;
      action.engage();
      time+=dt;
      if(key==='guard')return;
      if(reply){
        action.evasion=recoil*ease((reply-time)/.26);
        if(time>=reply&&!reaction.active){
          clear();
          action.attack();
        }else if(time>reply+.12)clear();
        return;
      }
      if(time>=lengths[key]){clear();return;}
      action.evasion=ease(time/(key==='L2'?.17:.135))*
        (1-ease((time-lengths[key]+.25)/.25));
    },
    get guarding(){
      return action.manual==='guard'||(action.manual==='R2'&&!spent&&time<=.265);
    },
    contact(event){
      if(event.outcome==='break'){clear();return;}
      if(action.manual!=='R2')return;
      spent=true;
      // Only a physical interception can commit a normal attack.
      if(event.outcome==='block'&&time>=.055&&time<=.265){
        reply=time+.26;
        recoil=action.evasion;
      }else reply=0;
    }
  };
}

// Applied before leg IK and spine distribution. Body samples follow the bones.
export function prepareDefense({hips,chest,head},action){
  const k=action.manual,a=action.evasion,block=action.block;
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
  const opening=action.manual==='R2'?(1-action.block)*a:0;
  for(let i=0;i<2;i++){
    if(i===0?action.wielded:action.shieldHeld&&action.leftItem!=='bracer')continue;
    const sign=i?1:-1;
    arms[i].rotation.x+=.38*opening+.24*sign*side*a;
    arms[i].rotation.z+=sign*(.22*a+.12*opening);
    elbows[i].rotation.x+=.32*opening-.16*a;
  }
}

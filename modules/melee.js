import {classifyImpact} from './arcade.js';
// Input and facing are in the actor's logical map space. Only the actual
// contacts below use world-space matrices from the finished animation.
const punches={reach:1.24,open:.35,close:.59,radius:.09};
const kicks={reach:1.39,open:.36,close:.64,radius:.115};
const profile=strike=>strike<2?punches:kicks;
// Assistance range and impulse tuning never determine whether a hit lands.
const weapons={
  sword:{reach:2.12,weight:.92},axe:{reach:1.99,weight:1.19},
  colossal:{reach:2.6,weight:1.24},twinblade:{reach:2.07,weight:1.03},
  scythe:{reach:2.26,weight:1.14},trident:{reach:2.64,weight:1.08}
};
export const strikeReach=(strike,item)=>weapons[item]?.reach??profile(strike).reach;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

export function selectOpponent(origin,heading,strike,targets,item){
  const fx=Math.sin(heading),fz=Math.cos(heading);
  let best=null,alignment=.34,nearest=Infinity;
  for(const target of targets){
    if(target.incorporeal)continue;
    const p=target.position,dx=p.x-origin.x,dz=p.z-origin.z;
    const distance=Math.hypot(dx,dz);
    if(!distance||distance>strikeReach(strike,item)||Math.abs(p.y-origin.y)>.6)continue;
    const dot=(dx*fx+dz*fz)/distance;
    if(dot>alignment||(dot===alignment&&distance<nearest)){
      best=target;alignment=dot;nearest=distance;
    }
  }
  return best;
}

// Sample once per accepted input. Buffered strikes take over only when
// their own sequence starts. Aim never writes to movement or camera yaw.
export function createAim(){
  let pending=null,sequence=-1,turn=0;
  return {
    request(origin,heading,strike,targets,item){
      pending=selectOpponent(origin,heading,strike,targets,item);
    },
    facing(origin,yaw,action,targets){
      if(action.mode!=='attack')return yaw;
      if(sequence!==action.sequence){
        sequence=action.sequence;
        turn=0;
        if(pending&&targets.has(pending)){
          const dx=pending.position.x-origin.x,dz=pending.position.z-origin.z;
          if(Math.hypot(dx,dz)<=strikeReach(action.strike,action.wielded&&action.item)){
            const delta=Math.atan2(dx,dz)-yaw;
            turn=Math.atan2(Math.sin(delta),Math.cos(delta));
          }
        }
        pending=null;
      }
      const t=action.progress;
      const wind=action.motion?.active[0]??.35;
      return yaw+turn*smooth(t/wind)*smooth((1-t)/.32);
    }
  };
}

// Earliest contact of two moving spheres over the active part of a frame.
// Relative motion reduces this to a segment against a stationary sphere.
export function contactTime(a,b,c,d,r,lo,hi){
  const x=a.x-c.x,y=a.y-c.y,z=a.z-c.z;
  const u=b.x-d.x-x,v=b.y-d.y-y,w=b.z-d.z-z;
  const speed=u*u+v*v+w*w;
  const dot=x*u+y*v+z*w;
  const gap=x*x+y*y+z*z-r*r;
  if((speed*lo+2*dot)*lo+gap<=0)return lo;
  const disc=dot*dot-speed*gap;
  if(!speed||disc<0)return Infinity;
  const entry=(-dot-Math.sqrt(disc))/speed;
  return entry>=lo&&entry<=hi?entry:Infinity;
}

// Overlapping spheres follow individual bones instead of a single body box.
// Call sample after updating world matrices, once per pose for moving actors.
export function createBodyTarget(T,rig){
  const regions=[];
  function add(bone,label,y,r,z=0){
    if(rig.anatomy?.incorporeal){
      r*=rig.size*(bone===rig.head?.88:.75);
    }else if(rig.anatomy?.species==='bestial'){
      r*=rig.size*(bone===rig.head?1.08:rig.anatomy.width);
      if(rig.arms.includes(bone))y*=rig.anatomy.upper/.32;
    }else if(rig.anatomy?.species==='primordial'){
      const width=bone===rig.head?.91:label==='Tronco'?.8:label.startsWith('Braço')?.83:.87;
      r*=rig.size*width;
      if(rig.arms.includes(bone))y*=.353/.32;
      if(rig.elbows.includes(bone))y*=1.04;
    }else if(rig.anatomy){
      const width=bone===rig.head?1.1:label==='Tronco'?1.23:label.startsWith('Braço')?1.31:1.2;
      r*=rig.size*width;
    }
    regions.push({bone,label,y,r,z,from:new T.Vector3(),to:new T.Vector3()});
  }
  add(rig.head,'Cabeça',.005,.15,.025);
  if(rig.anatomy?.kind==='wolf')add(rig.head,'Cabeça',-.055,.068,.239);
  add(rig.hips,'Tronco',.025,.185);
  add(rig.player.getObjectByName('abdomen'),'Tronco',0,.177);
  add(rig.player.getObjectByName('thorax'),'Tronco',.065,.213);
  for(let i=0;i<2;i++){
    const arm=i?'Braço esquerdo':'Braço direito',leg=i?'Perna esquerda':'Perna direita';
    for(const y of [0,-.15,-.29])add(rig.arms[i],arm,y,.105);
    for(const y of [-.09,-.22,-.32])add(rig.elbows[i],arm,y,.088);
    for(const y of [-.09,-.27,-.44])add(rig.legs[i],leg,y,.125);
    for(const y of [-.1,-.25,-.39])add(rig.knees[i],leg,y,.098);
    add(rig.feet[i],leg,-.05,.109,.09);
  }
  let first=true;
  return {incorporeal:rig.anatomy?.incorporeal===true,position:rig.player.position,regions,sample(){
    for(const box of regions){
      box.from.copy(box.to);
      box.to.set(0,box.y,box.z).applyMatrix4(box.bone.matrixWorld);
      if(first)box.from.copy(box.to);
    }
    first=false;
  }};
}

// All vectors in the contact record are in world space. Only confirmed
// contacts allocate a record, which the recipient can retain independently.
function impact(action,sample,box,time,seconds){
  const a=sample.from,b=sample.to,c=box.from,d=box.to;
  const x=b.x-a.x-(d.x-c.x),y=b.y-a.y-(d.y-c.y),z=b.z-a.z-(d.z-c.z);
  const distance=Math.hypot(x,y,z),speed=distance/seconds;
  const nx=a.x-c.x+x*time,ny=a.y-c.y+y*time,nz=a.z-c.z+z*time;
  const normal=Math.hypot(nx,ny,nz)||1;
  const point={
    x:c.x+(d.x-c.x)*time+nx/normal*box.r,
    y:c.y+(d.y-c.y)*time+ny/normal*box.r,
    z:c.z+(d.z-c.z)*time+nz/normal*box.r
  };
  const direction=distance>1e-7?{x:x/distance,y:y/distance,z:z/distance}
    :{x:-nx/normal,y:-ny/normal,z:-nz/normal};
  const item=action.wielded?action.item:null;
  const type=action.motion?.type??(!item?'contusão':'corte');
  const weight=(item?weapons[item].weight:!action.motion&&action.strike>=2?1.27:1)*(action.motion?.impulse??1);
  const intensity=Math.min(1.45,weight*(.63+.61*speed/(speed+6)));
  return {item,kick:action.motion?.kick,modifier:action.motion?.key??null,strike:action.strike,sequence:action.sequence,surface:sample.id,
    region:box.label,point,direction,speed,type,intensity};
}

export function createMelee(T,rig){
  const hit=new Set();
  const scale=rig.size??1;
  const beast=rig.anatomy?.species==='bestial';
  const mineral=rig.anatomy?.species==='primordial';
  const limbs=Array.from({length:4},(_,i)=>{
    const kick=i>=2;
    return [{bone:(kick?rig.feet:rig.elbows)[i%2],y:kick?-.05:mineral?-.335:-.32,z:kick?.12:0,
      r:profile(i).radius*(beast?rig.anatomy.width:mineral?.88:rig.anatomy?(kick?1.15:1.3):1),id:i,from:new T.Vector3(),to:new T.Vector3()}];
  });
  let sequence=-1,previous=0;
  return function resolve(action,targets,report,weaponSamples){
    const {strike,shove}=action;
    const t=shove?action.shoveTime:action.progress;
    const samples=shove?rig.push.samples:action.wielded?weaponSamples:limbs[strike];
    if((!shove&&action.mode!=='attack')||!samples){sequence=-1;return;}
    const count=shove?rig.push.count:samples.length;
    const window=action.motion?.active;
    const open=shove ? .21 : window?.[0]??profile(strike).open;
    const close=shove ? .54 : window?.[1]??profile(strike).close;
    const serial=shove?-1-action.shoveId:action.sequence;
    if(sequence!==serial){
      sequence=serial;hit.clear();previous=t;
    }
    if(previous>=close)return;
    if(!shove)for(const s of samples){
      s.from.copy(s.to);
      s.to.set(0,s.y,s.z).applyMatrix4(s.bone.matrixWorld);
    }
    if(t>=open&&t>previous){
      const lo=Math.max(0,(open-previous)/(t-previous));
      const hi=Math.min(1,(close-previous)/(t-previous));
      const seconds=(!shove&&action.frameSeconds)||(t-previous)*(shove?.duration??action.motion?.duration??(strike<2?.43:.59));
      for(const target of targets){
        if(target.incorporeal||hit.has(target))continue;
        let earliest=Infinity,source,region;
        if(shove){
          const p=rig.player.position,q=target.position;
          const x=q.x-p.x,z=q.z-p.z,yaw=rig.player.rotation.y;
          if(x*Math.sin(yaw)+z*Math.cos(yaw)<=.45*Math.hypot(x,z))continue;
        }
        for(let j=0;j<count;j++){
          const s=samples[j];
          for(const box of target.regions){
            const time=contactTime(s.from,s.to,box.from,box.to,s.r*(shove?1:scale)+box.r,lo,hi);
            if(time<earliest){earliest=time;source=s;region=box;}
          }
        }
        // The same relative sweep decides which surface was reached first.
        // A raised guard cannot intercept a trajectory exiting from behind.
        let intercepted=false;
        if(target.defense?.canIntercept(rig.player)){
          const facing=target.facing;
          for(let j=0;j<count;j++){
            const s=samples[j];
            for(let i=0;i<target.guardCount;i++){
              const box=target.guards[i];
              const time=contactTime(s.from,s.to,box.from,box.to,s.r*(shove?1:scale)+box.r,lo,hi);
              if(time===Infinity||time>earliest)continue;
              const x=s.to.x-s.from.x-(box.to.x-box.from.x);
              const z=s.to.z-s.from.z-(box.to.z-box.from.z);
              if(x*facing.x+z*facing.z>.35*Math.hypot(x,z))continue;
              earliest=time;source=s;region=box;intercepted=true;
            }
          }
        }
        if(region){
          hit.add(target);
          const event=impact(action,source,region,earliest,seconds);
          if(shove){
            const strength=action.defenseHooks?.strength?.()??1;
            const resistance=target.action?.defenseHooks?.resistance?.()??1;
            const force=shove.force*Math.max(0,strength)/Math.max(.1,resistance);
            event.intensity=Math.min(1.45,force*(.87+.18*Math.min(1,event.speed/3)));
            event.item=action.shieldHeld?action.leftItem:null;
            event.type='contusão';
            event.modifier='R2';
            event.surface=event.item??'palm';
            event.technique='repulsion';
            event.lifeImpact='low';
            event.sequence=action.shoveId;
            event.strike=0;
            Object.assign(event.direction,rig.push.forward);
          }
          event.outcome='direct';
          if(intercepted)target.defense.intercept(event);
          else if(target.defense?.broken){
            // Preserve the HUD region and distinguish the actual torso bone.
            event.guardBroken=true;
            event.bone=region.bone?.name;
          }
          if(shove){
            const brace=event.outcome==='block'?(target.action.closed?1.34:1.04):.41;
            event.displacement=Math.max(0,event.intensity-brace)*1.85;
          }
          if(!intercepted)target.defense?.manual?.contact(event);
          classifyImpact(event,action,target.action);
          if(!shove&&event.outcome!=='block')action.confirmed=true;
          action.freeze?.(event.stop);
          target.action?.freeze?.(event.stop);
          target.action?.receiveImpact?.(event);
          target.reaction?.receive(event);
          report(target,event.strike,event.region,event);
        }
      }
    }
    previous=t;
  };
}

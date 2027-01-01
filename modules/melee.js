// Input and facing are in the actor's logical map space. Only the actual
// contacts below use world-space matrices from the finished animation.
const punches={reach:1.24,open:.35,close:.59,radius:.09};
const kicks={reach:1.39,open:.36,close:.64,radius:.115};
const profile=strike=>strike<2?punches:kicks;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

export function selectOpponent(origin,heading,strike,targets){
  const fx=Math.sin(heading),fz=Math.cos(heading);
  let best=null,alignment=.34,nearest=Infinity;
  for(const target of targets){
    const p=target.position,dx=p.x-origin.x,dz=p.z-origin.z;
    const distance=Math.hypot(dx,dz);
    if(!distance||distance>profile(strike).reach||Math.abs(p.y-origin.y)>.6)continue;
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
    request(origin,heading,strike,targets){
      pending=selectOpponent(origin,heading,strike,targets);
    },
    facing(origin,yaw,action,targets){
      if(action.mode!=='attack'||action.wielded)return yaw;
      if(sequence!==action.sequence){
        sequence=action.sequence;
        turn=0;
        if(pending&&targets.has(pending)){
          const dx=pending.position.x-origin.x,dz=pending.position.z-origin.z;
          if(Math.hypot(dx,dz)<=profile(action.strike).reach){
            const delta=Math.atan2(dx,dz)-yaw;
            turn=Math.atan2(Math.sin(delta),Math.cos(delta));
          }
        }
        pending=null;
      }
      const t=action.progress;
      return yaw+turn*smooth(t/.35)*smooth((1-t)/.32);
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
    regions.push({bone,label,y,r,z,from:new T.Vector3(),to:new T.Vector3()});
  }
  add(rig.head,'Cabeça',.005,.15,.025);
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
  return {position:rig.player.position,regions,sample(){
    for(const box of regions){
      box.from.copy(box.to);
      box.to.set(0,box.y,box.z).applyMatrix4(box.bone.matrixWorld);
      if(first)box.from.copy(box.to);
    }
    first=false;
  }};
}

export function createMelee(T,rig){
  const from=new T.Vector3(),to=new T.Vector3(),hit=new Set();
  let sequence=-1,previous=0;
  return function resolve(action,targets,report){
    if(action.mode!=='attack'||action.wielded||!targets.size){sequence=-1;return;}
    const {strike,progress:t}=action;
    const kick=strike>=2,limb=(kick?rig.feet:rig.elbows)[strike%2];
    const {open,close,radius}=profile(strike);
    to.set(0,kick?-.05:-.32,kick?.12:0).applyMatrix4(limb.matrixWorld);
    if(sequence!==action.sequence){
      sequence=action.sequence;hit.clear();previous=t;
    }
    if(previous<close&&t>=open&&t>previous){
      const lo=Math.max(0,(open-previous)/(t-previous));
      const hi=Math.min(1,(close-previous)/(t-previous));
      for(const target of targets){
        if(hit.has(target))continue;
        let earliest=Infinity,region;
        for(const box of target.regions){
          const time=contactTime(from,to,box.from,box.to,radius+box.r,lo,hi);
          if(time<earliest){earliest=time;region=box.label;}
        }
        if(region){hit.add(target);report(target,strike,region,to.x-from.x,to.y-from.y,to.z-from.z);}
      }
    }
    from.copy(to);previous=t;
  };
}

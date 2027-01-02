const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const engaged=a=>a.mode==='attack'||a.guard>0;

// Select once per encounter. Retaining a valid opponent prevents a closer
// bystander crossing the line of sight from stealing the lock.
export function selectTarget(origin,yaw,action,targets,range){
  let best=null,score=-Infinity;
  for(const t of targets){
    if(t.incorporeal)continue;
    if(!engaged(action)&&!engaged(t.action))continue;
    const dx=t.position.x-origin.x,dz=t.position.z-origin.z;
    const r=Math.hypot(dx,dz);
    if(!r||r>range)continue;
    const rank=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r-r/range;
    if(rank>score){score=rank;best=t;}
  }
  return best;
}

export function createLockOn(range){
  let target=null,bearing=0,radius=0,previous=0;
  let blend=0,viewYaw=0,span=0,travel=0;
  return {
    get target(){return target;},
    get blend(){return blend;},
    get span(){return span;},
    begin(p,yaw,action,targets,motor){
      travel=0;
      const old=target;
      if(target&&(!targets.has(target)||(!engaged(action)&&!engaged(target.action))||
        Math.hypot(target.position.x-p.x,target.position.z-p.z)>range+.5))target=null;
      if(!target)target=selectTarget(p,yaw,action,targets,range);
      if(!target)return yaw;
      const dx=target.position.x-p.x,dz=target.position.z-p.z;
      bearing=Math.atan2(dx,dz);
      radius=Math.hypot(dx,dz);
      // Transport momentum around the orbit instead of braking on each turn.
      if(target===old)motor.rotate(wrap(bearing-previous));
      previous=bearing;
      return bearing;
    },
    curve(step){
      if(!target||radius<.01)return;
      const s=Math.sin(bearing),c=Math.cos(bearing);
      const radial=step.x*s+step.z*c;
      const arc=(step.z*s-step.x*c)/radius;
      const r=radius-radial;
      step.x=radius*s-r*Math.sin(bearing+arc);
      step.z=radius*c-r*Math.cos(bearing+arc);
    },
    face(p,yaw,dt){
      if(!target)return yaw;
      const a=Math.atan2(target.position.x-p.x,target.position.z-p.z);
      const delta=wrap(a-yaw);
      // Follow orbital travel without a persistent lag. Ease acquisition
      // and corrections caused by a moving opponent along the short arc.
      travel=wrap(a-bearing);
      const correction=wrap(delta-travel)*(1-Math.exp(-dt*15));
      return yaw+travel+Math.max(-6*dt,Math.min(6*dt,correction));
    },
    camera(p,yaw,dt){
      if(!target&&!blend)return yaw;
      if(!blend)viewYaw=yaw;
      blend+=((target?1:0)-blend)*(1-Math.exp(-dt*8));
      if(!target&&blend<.001){blend=0;return yaw;}
      if(target){
        const q=target.position;
        span+=(Math.hypot(q.x-p.x,q.z-p.z)-span)*(1-Math.exp(-dt*7));
      }
      // Follow fast close-range strafing without wrapping through the target.
      viewYaw+=travel*.72;
      const turn=wrap(yaw-viewYaw)*(1-Math.exp(-dt*14));
      viewYaw+=Math.max(-7*dt,Math.min(7*dt,turn));
      return yaw+blend*(wrap(viewYaw-yaw)+.32/(1+.16*span));
    }
  };
}

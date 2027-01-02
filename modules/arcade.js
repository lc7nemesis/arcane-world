// Monotone clock with slower loading and faster passage through contact.
// Invert the clock to schedule a cancel only after the active interval.
export function phase(t){
  return t<=0?0:t>=1?1:t-.048*Math.sin(2*Math.PI*t);
}
export function phaseTime(p){
  let t=p;
  for(let i=0;i<4;i++)t-=(phase(t)-p)/(1-.096*Math.PI*Math.cos(2*Math.PI*t));
  return t;
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export const thrust=t=>smooth((t-.17)/.39);

export function advanceStrike(actor,action,step,opponent,separation=.82){
  let left=action.momentum;
  action.momentum=0;
  if(!left||!step)return;
  const p=actor.position,s=Math.sin(actor.rotation.y),c=Math.cos(actor.rotation.y);
  while(left>0){
    const d=Math.min(.045,left),x=p.x+d*s,z=p.z+d*c;
    if(opponent&&Math.hypot(x-opponent.x,z-opponent.z)<separation)break;
    if(!step(actor,x,z))break;
    left-=d;
  }
}

// Presentation and balance only. Never spend reserves or apply damage.
export function classifyImpact(event,source,target){
  const strength=source.attributes?.get('strength')??100;
  const stability=target?.attributes?.get('defense')??100;
  const gain=Math.max(.7,Math.min(1.35,Math.sqrt(strength/stability)));
  const force=event.intensity*gain*(event.guardBroken?1.22:1);
  event.force=Math.min(1.75,force);
  const direct=event.outcome==='direct'&&!event.technique;
  const rising=event.modifier==='L2'&&event.direction.y>.12;
  const heavy=event.modifier==='R2'||event.guardBroken;
  event.fall=direct&&force>=1.02&&rising?'launch':
    direct&&heavy&&force>=1.22?'down':null;
  event.stop=Math.min(.074,(event.outcome==='block'?.018:event.fall?.051:.034)*force);
}

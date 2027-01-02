import {phaseTime} from './arcade.js';
import {createCombatMemory} from './combatMemory.js';
import {alternative} from './alternatives.js';

// Centre distances in metres, calibrated with swept contacts on the live rig.
// Boundaries: crowded, short, ideal, fringe, outside. The intervals below
// describe useful blade/limb travel. An optional third value includes
// contacts with a raised shield in front of the torso.
const profiles={
  unarmed:[[.90,1,1.12,1.53],[.82,1.46],[.9,1.2],[.82,1.48],[.82,1.53],[.82,1.12]],
  axe:[[1.23,1.5,1.68,2.3],[1.1,2.3],[1.5,2.2],[1.4,2.15,2.3],[1.5,2.24],[1.2,2.2]],
  sword:[[1.29,1.64,1.9,2.45],[.9,2.45],[.82,2.2],[1.1,2,2.3],[.82,2.22],[.82,2.3]],
  twinblade:[[1.35,1.79,2.02,2.43],[1.1,2.43],[.82,1.7],[.82,1.4,1.85],[.82,2],[.82,2.2]],
  colossal:[[1.5,1.92,2.23,2.95],[.9,2.95],[.82,2.6],[1,1.9,2.4],[.82,2.7],[.82,2.76]],
  scythe:[[1.79,2.14,2.38,2.7],[1.7,2.7],[1.6,2.55],[1.8,2.6],[1.3,2.4],[1.4,2.63]],
  trident:[[1.94,2.38,2.7,3.15],[1.7,3.15],[2,2.84],[1.8,3],[1.1,2.9],[1.6,2.94]]
};
// Convert calibrated reach from the human rig. Contact still requires
// an actual sweep, including when an opponent moves inside the minimum.
export function bestialRanges(size,upper){
  const bands={};
  for(const [style,rows] of Object.entries(profiles)){
    bands[style]=rows.map((row,i)=>{
      const kick=style==='unarmed' && i>=4;
      const extension=kick?0:(upper-.32)*1.15*size;
      return row.map(distance=>.2+(distance-.2)*size+extension);
    });
  }
  return bands;
}

const keys=[null,'L1','L2','R1','R2'];
export function profileFor(action){
  const style=action.wielded?action.item:'unarmed';
  return action.ranges?.[style]??profiles[style];
}
export function zone(profile,distance){
  const b=profile[0];
  return distance<b[0]?'crowded':distance<b[1]?'short':
    distance<=b[2]?'ideal':distance<=b[3]?'fringe':'outside';
}

export function createSelector(memory=createCombatMemory()){
  return function strike(action,other,distance,turn,radial,deadline=Infinity){
    memory.observe(action);
    const profile=profileFor(action);
    const recovering=other.mode==='recover'||(other.mode==='attack'&&
      other.motion&&other.progress>other.motion.active[1]);
    const guarding=other.manual==='guard'||other.block>.45;
    const opening=other.staggered||recovering;
    const ducking=other.manual==='L2';
    const remaining=recovering&&other.mode==='attack'?(1-phaseTime(other.progress))*other.duration:0;
    let best=-Infinity,pick=-1;
    for(let i=0;i<5;i++){
      const [near,far,shieldReach]=profile[i+1];
      const reach=other.shieldHeld&&other.leftItem!=='bracer'&&shieldReach?shieldReach:far;
      if(distance<near||distance>reach)continue;
      const lateral=action.wielded?i===3:i===1||i===4;
      if(Math.abs(turn)>(lateral?.43:.27))continue;
      const motion=alternative(action.wielded?action.item:null,keys[i]);
      const startup=motion.duration*motion.active[0];
      if(deadline!==Infinity&&phaseTime(motion.active[0])*motion.duration+.04>deadline)continue;
      const margin=Math.min(distance-near,reach-distance);
      let score=Math.min(.4,margin)*1.6-startup*1.25;
      if(i===0)score+=1.45;
      if(!guarding&&!opening)score-=motion.duration*.42;
      if(lateral)score+=Math.abs(turn)*3;
      if(guarding||other.shieldHeld)score+=i===4?.67:i===3?.21:0;
      if(ducking){
        if(i===1&&action.wielded)score+=.96;
        if(i===4&&!action.wielded)score-=.92;
        if(i===2)score+=.6;
      }
      if(opening){
        // Favour a fast punish on a closing window and a heavy one if
        // there is time. These bonuses compete with, never bypass, memory.
        score+=other.staggered||remaining>startup+.07?motion.impulse*.87:-startup*3;
      }
      if(other.manual==='L1'&&lateral)score+=.86;
      score-=memory.attackCost(action,i);
      // Estimate movement until the active phase, with a bounded lead
      // so a sudden reversal never postpones every available attack.
      if(Math.abs(radial)>.35){
        const lead=Math.max(-.65,Math.min(.65,radial*motion.duration*motion.active[0]));
        const predicted=distance+lead;
        score-=4*Math.max(0,near-predicted,predicted-reach);
        score-=motion.duration*.35;
      }
      if(score>best){best=score;pick=i;}
    }
    if(pick<0||!action.attack(keys[pick]))return false;
    memory.observe(action);
    return true;
  };
}

// A swept circle stops inward travel at first contact but retains the
// tangential component. Never move a stationary actor to enforce spacing.
export const bodyGap=.82;
export function slide(p,q,d,separation=bodyGap){
  const x=p.x-q.x,z=p.z-q.z,v=x*d.x+z*d.z;
  if(v>=0)return;
  const speed=d.x*d.x+d.z*d.z;
  const gap=Math.max(0,x*x+z*z-separation*separation);
  const disc=v*v-speed*gap;
  if(disc<=0)return;
  const t=gap/(Math.sqrt(disc)-v);
  if(t>=1)return;
  const nx=x+t*d.x,nz=z+t*d.z;
  const normal=(1-t)*(nx*d.x+nz*d.z)/(nx*nx+nz*nz);
  d.x-=normal*nx;
  d.z-=normal*nz;
}

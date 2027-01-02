import {createCombatMemory} from './combatMemory.js';
import {advanceStrike,phaseTime} from './arcade.js';
import {createActions} from './actions.js';
import {profileFor,zone,createSelector,slide} from './tactics.js';
import {createMotor} from './locomotion.js';

export function equipTrainingPartner(actor){
  const anatomy=actor.rig?.anatomy;
  const gear=anatomy?.conventionalGear===false?[]:['colossal','shield'].map(item=>({item,model:actor.worldItem(item,actor.player)}));
  const action=createActions(gear,anatomy);
  for(const {item,model} of gear)actor.receive(item,model);
  actor.animate(1/30,0,0,actor.player.rotation.y,action);
  return action;
}

// Keep pursuit local to the training encounter.
export const trainingRange=8;

function incoming(action,distance){
  if(action.mode!=='attack')return false;
  const band=profileFor(action)[1+(action.motion?.index??0)];
  if(distance>band[1]+.16||distance<band[0]-.2)return false;
  const active=action.motion?.active;
  return action.progress<(active?active[1]:action.strike<2?.59:.64);
}

export function createTraining(actor,target){
  const {player}=actor,action=target.action;
  const motor=createMotor();
  const memory=createCombatMemory();
  const attack=createSelector(memory);
  const options=[null,'L1','L2','R1','R2'];
  let opening=false,retreat=0,flank=1,lastX,lastZ;
  const manual=target.defense.manual;
  let pushed=false,watched=null,sequence=-1,responded=false,response=-1;
  function heading(dx,dz,dt=0){
    const delta=Math.atan2(dx,dz)-player.rotation.y;
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    const turn=Math.max(-dt*4.6,Math.min(dt*4.6,angle));
    if(dt)player.rotation.y+=turn;
    return angle-turn;
  }
  function defend(other,distance,aligned){
    const crowded=zone(profileFor(action),distance)==='crowded';
    const emergency=aligned&&distance<=1.33&&(crowded||distance<.94);
    // Try once per crowding episode. A miss must not loop into more pushes.
    if(distance>1.55)pushed=false;
    if(emergency&&!pushed&&!action.manual&&(!incoming(other,distance)||responded)){
      if(manual.press('R2')){memory.defended(4);pushed=true;return;}
    }
    if(!incoming(other,distance)){
      manual.release();
      return;
    }
    if(watched!==other||sequence!==other.sequence){
      manual.release();
      const fresh=watched!==other;
      if(fresh)responded=false;
      watched=other;
      sequence=other.sequence;
      // Mix tactics against repeated attacks, favour ducking under high arcs.
      const high=other.motion?.key===(other.wielded?'R1':'R2')||
        (!other.wielded&&other.motion?.key==='L1');

      let best=-Infinity,choice=0;
      for(let i=0;i<options.length;i++){
        let score=fresh?0:-memory.defenseCost(i)*.63;
        if(i===0)score+=.45;
        if(i===1&&!high)score+=.24;
        if(i===2&&high)score+=.8;
        if(i===3&&crowded)score+=.38;
        if(i===4&&(!emergency||pushed))continue;
        if(i===4&&emergency)score+=.31;
        if(score>best){best=score;choice=i;}
      }
      response=choice;
    }
    if(response<0||action.manual)return;
    if(response===4&&!emergency)return;
    if(manual.press(options[response])){
      memory.defended(response);
      responded=true;
      if(response===4)pushed=true;
      response=-1;
    }
  }
  return function train(dt,opponent,tryStep){
    dt=action.localTime(dt);
    if(!dt||action.incorporeal||opponent.incorporeal)return;
    const p=player.position,q=opponent.position;
    const dx=q.x-p.x,dz=q.z-p.z,distance=Math.hypot(dx,dz);
    const oldX=p.x,oldZ=p.z;
    const radial=lastX===undefined||!distance||!dt?0:
      ((q.x-lastX)*dx+(q.z-lastZ)*dz)/(distance*dt);
    lastX=q.x;lastZ=q.z;
    target.reaction.restore();
    action.aimHeight(opponent.action);
    action.update(dt,p,p.y);
    memory.observe(action);
    if(manual.guarding&&(!incoming(opponent.action,distance)||action.staggered))manual.release();
    // Track only during preparation, at the normal turn rate. Commit
    // the heading before the active sweep, even for a queued strike.
    if(action.mode==='attack'&&action.progress<action.motion.active[0]-.08){
      heading(dx,dz,dt);
    }
    if(opponent.regions){
      advanceStrike(player,action,tryStep,q,target.separation);
      if(action.canChain&&!action.staggered&&!incoming(opponent.action,distance)&&
          (action.confirmed||opponent.action.staggered||radial>.2||
           (distance<=profileFor(action)[0][2]&&
             (opponent.action.mode==='recover'||opponent.action.manual==='guard'||
              opponent.action.mode==='attack')))){
        attack(action,opponent.action,distance,heading(dx,dz),radial);
      }
    }
    if(action.mode==='ready'&&!target.reaction.active&&!action.staggered){
      const aligned=dx*Math.sin(player.rotation.y)+dz*Math.cos(player.rotation.y)>.87*distance;
      // Take the initiative against a long wind-up only if the opening
      // is wide enough to land before the incoming sweep.
      const other=opponent.action;
      if(aligned&&!action.manual&&incoming(other,distance)&&other.motion){
        const available=(phaseTime(other.motion.active[0])-phaseTime(other.progress))*other.duration;
        if(available>.17)attack(action,other,distance,heading(dx,dz),radial,available);
      }
      if(action.mode==='ready')defend(other,distance,aligned);
    }
    manual.move(dt,tryStep,q);
    // A cosmetic flinch can overlap a response, just as for the player.
    const unstable=target.reaction.falling??target.reaction.active;
    const ready=(!action.manual||action.manual==='guard')&&action.mode==='ready'&&!unstable&&!action.staggered;
    let moving=p.x!==oldX||p.z!==oldZ;
    if(distance<=trainingRange&&distance>0){
      action.engage();
      if(ready){
        const turn=heading(dx,dz,dt);
        if(Math.abs(turn)<.48){
          const other=opponent.action,profile=profileFor(action);
          const [,near,far]=profile[0],ideal=(near+far)*.5;
          const band=zone(profile,distance);
          const threat=incoming(other,distance)&&!target.reaction.active;
          const opportunity=other.staggered||other.manual||radial>.35||
            (other.mode==='attack'&&!threat);
          if(band==='ideal'||distance>far){opening=false;retreat=0;}
          if(band==='crowded'&&retreat<1.25)opening=true;
          if(target.reaction.active&&distance>=profile[1][0])opening=false;
          const backing=opening&&retreat<1.25&&!action.manual;
          const press=distance>ideal+.05;
          const intercept=opportunity&&distance<=profile[0][3]&&!threat;
          const ux=dx/distance,uz=dz/distance;
          const reposition=(press&&!intercept)||backing;
          if(reposition){
            const error=ideal-distance;
            const speed=Math.min(action.manual?2.25:backing?2.85:3.7,Math.sqrt(22*Math.abs(error)));
            const forward=backing?-speed:speed;
            const side=backing?flank*1.18:threat?flank*1.25:0;
            const step=motor.advance(dt,forward*ux-side*uz,forward*uz+side*ux);
            slide(p,q,step,target.separation);
            moving=!!(step.x||step.z)&&tryStep(player,p.x+step.x,p.z+step.z);
            if(backing)retreat+=Math.hypot(p.x-oldX,p.z-oldZ);
          }
          const gap=Math.hypot(q.x-p.x,q.z-p.z);
          const blocked=reposition&&!moving;
          if(!threat&&!action.manual&&(!moving||gap<=ideal+.05)&&
              (!opening||gap>=near||blocked||retreat>=1.25)){
            if(attack(action,other,gap,turn,radial))opening=false;
          }
          // Probe tangents at a wall or when pinned inside the blade's dead zone.
          if(!moving&&action.mode==='ready'&&!action.manual&&
             (blocked||(!threat&&gap<near))){
            motor.reset();
            for(let i=0;i<2&&!moving;i++){
              moving=tryStep(player,p.x-flank*uz*dt*2,p.z+flank*ux*dt*2);
              if(!moving)flank=-flank;
            }
          }
        }
      }
    }
    if(!moving||action.mode==='attack')motor.reset();
    const x=p.x-oldX,z=p.z-oldZ;
    target.defense.update(dt,Math.hypot(x,z)/dt,opponent.actor,opponent.action);
    actor.animate(dt,x,z,player.rotation.y,action);
    target.reaction.advance(dt,tryStep);
  };
}

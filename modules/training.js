// Local sparring only. No navigation or pursuit outside the practice area.
export function createTraining(actor,target){
  const {player}=actor,action=target.action;
  const cycle=[null,'R1',null,'L1',null,'R2',null,'L2'];
  let wait=1.55,index=0;
  return function train(dt,opponent,tryStep){
    const p=player.position,q=opponent.position;
    const dx=q.x-p.x,dz=q.z-p.z,distance=Math.hypot(dx,dz);
    const oldX=p.x,oldZ=p.z;
    target.reaction.restore();
    action.update(dt,p,p.y);
    const ready=action.mode==='ready'&&!target.reaction.active;
    if(distance<=3.2){
      action.engage();
      if(ready){
        const delta=Math.atan2(dx,dz)-player.rotation.y;
        const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
        player.rotation.y+=Math.max(-dt*2.4,Math.min(dt*2.4,turn));
        if(Math.abs(turn)<.35){
          const shield=opponent.action.shieldHeld&&opponent.action.leftItem!=='bracer';
          const spacing=shield?1.37:1.13;
          if(Math.abs(distance-spacing)>.015 && opponent.action.mode!=='attack'){
            const step=Math.max(-dt*.87,Math.min(distance-spacing,dt*1.18))/distance;
            tryStep(player,p.x+step*dx,p.z+step*dz);
          }
          if(distance<=spacing+.08){
            wait-=dt;
            if(wait<=0&&action.attack(cycle[index])){
              index=(index+1)%cycle.length;
              wait=1.65;
            }
          }
        }
      }
    }else wait=1.55;
    const x=p.x-oldX,z=p.z-oldZ;
    target.defense.update(dt,Math.hypot(x,z)/dt,opponent.actor,opponent.action);
    actor.animate(dt,x,z,player.rotation.y,action);
    target.reaction.advance(dt,tryStep);
  };
}

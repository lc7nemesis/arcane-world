import { createShield, lightShield } from './shield.js';
import { backSword } from './storage.js';
import { createSword, createBladeSweep, createSwordPose } from './sword.js';

// Items supply geometry. Styles supply motion, timing and contact policy.
// The action clock, pose solver and hit history are private to each actor.
export const unarmed = { id:'unarmed', duration:[.43,.43,.59,.59] };
export const oneHand = {
  id:'oneHand', storage:backSword, duration:[.64,.62,.73,.69], active:[.33,.64],
  pose:createSwordPose, detector:createBladeSweep
};
export const equipment = new Map([
  ['sword', {slot:'right',style:oneHand, model:createSword}],
  ['shield', {slot:'left',style:lightShield, model:createShield}]
]);

export function createLoadout(T,rig,wrist,mat,mesh,bake){
  const cache=new Map();
  let current=null;
  return (item,existing)=>{
    if(current?.item===item)return current;
    if(current){
      current.model.visible=false;
      current.storage.mount.visible=false;
    }
    current=null;
    if(!item)return null;
    if(existing || !cache.has(item)){
      const {model:build,style}=equipment.get(item);
      const model=existing ?? build(T,wrist,mat,mesh);
      if(existing){
        wrist.add(model);
        model.position.copy(model.userData.grip.position);
        model.quaternion.copy(model.userData.grip.rotation);
        model.scale.setScalar(1);
      }else bake(model);
      cache.set(item,{
        item,model,style,storage:style.storage.create(T,rig,wrist,model,mat,mesh,bake),pose:style.pose(T,rig,wrist),detect:style.detector(T,model)
      });
    }
    current=cache.get(item);
    current.model.visible=true;
    current.storage.mount.visible=true;
    return current;
  };
}

import { createSword, createBladeSweep, createSwordPose } from './sword.js';

// Items supply geometry. Styles supply motion, timing and contact policy.
// The action clock, pose solver and hit history are private to each actor.
export const unarmed = { id:'unarmed', duration:[.43,.43,.59,.59] };
export const oneHand = {
  id:'oneHand', duration:[.64,.62,.73,.69], active:[.33,.64],
  pose:createSwordPose, detector:createBladeSweep
};
export const equipment = new Map([
  ['sword', {style:oneHand, model:createSword}]
]);

export function createLoadout(T,rig,wrist,mat,mesh,bake){
  const cache=new Map();
  let current=null;
  return item=>{
    if(current?.item===item)return current;
    if(current)current.model.visible=false;
    current=null;
    if(!item)return null;
    if(!cache.has(item)){
      const {model:build,style}=equipment.get(item);
      const model=build(T,wrist,mat,mesh);
      bake(model);
      cache.set(item,{
        item,model,pose:style.pose(T,rig,wrist),detect:style.detector(T,model)
      });
    }
    current=cache.get(item);
    current.model.visible=true;
    return current;
  };
}

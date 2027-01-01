import { bracer } from './bracer.js';
import { greatShield } from './greatshield.js';
import { trident } from './trident.js';
import { scythe } from './scythe.js';
import { twinblade } from './twinblade.js';
import { colossal } from './colossal.js';
import { createAxe, warAxe } from './axe.js';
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
export const ATTACK='ATAQUE', DEFENSE='DEFESA';
export const equipment = new Map([
  ['axe', {category:ATTACK,label:'machado',icon:'M3 21 19 5M9 3Q15 4 21 10L17 15Q14 9 6 9Z',style:warAxe,model:createAxe}],
  ['colossal', {category:ATTACK,...colossal}],
  ['twinblade', {category:ATTACK,...twinblade}],
  ['scythe', {category:ATTACK,...scythe}],
  ['trident', {category:ATTACK,...trident}],
  ['sword', {category:ATTACK,label:'espada',style:oneHand, model:createSword}],
  ['bracer', {category:DEFENSE,...bracer}],
  ['greatShield', {category:DEFENSE,...greatShield}],
  ['shield', {category:DEFENSE,label:'escudo',style:lightShield, model:createShield}]
]);

export function createLoadout(T,rig,wrist,mat,mesh,bake){
  let current=null;
  return (item,existing)=>{
    if(current?.item===item && !existing)return current;
    if(current){
      // An exchanged model already belongs to the world. Only retire its
      // character-specific rig, never its geometry or shared materials.
      if(!existing)current.model.removeFromParent();
      const mount=current.storage.mount;
      mount.removeFromParent();
      for(const part of mount.children)if(part.isMesh)part.geometry.dispose();
      current=null;
    }
    if(!item)return null;
    const {model:build,style}=equipment.get(item);
    const model=existing ?? build(T,wrist,mat,mesh);
    if(existing){
      wrist.add(model);
      model.position.copy(model.userData.grip.position);
      model.quaternion.copy(model.userData.grip.rotation);
      model.scale.setScalar(1);
    }else bake(model);
    current={
      item,model,style,storage:style.storage.create(T,rig,wrist,model,mat,mesh,bake),
      pose:style.pose(T,rig,wrist),detect:style.detector(T,model)
    };
    return current;
  };
}

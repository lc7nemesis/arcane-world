import { createShieldRig } from './shield.js';
import { DEFENSE, createLoadout, equipment } from './equipment.js';
import { bakeJoint, createHuman } from './human.js';
import { createSpine } from './spine.js';
import { createHitDetector, poseAction } from './actions.js';
import { createGait } from './gait.js';

export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
  const {player,hips,head,legs,knees,feet,arms,elbows,cape,wrist,joints,finishes,sleeve,sleeveCount}=
    createHuman(THREE,scene,mat,mesh,surface,skin,boots,appearance);
  // Pose target for gait, guard and actions. The spine resolves it per joint.
  const chest=new THREE.Object3D();
  player.scale.setScalar(1.15);
  const rig={player,hips,chest,head,legs,knees,feet,arms,elbows,cape};
  function worldItem(item,parent){
    const model=equipment.get(item).model(THREE,parent,mat,mesh);
    bakeJoint(THREE,model,finishes);
    return model;
  }
  const select=createLoadout(THREE,rig,wrist,mat,mesh,model=>bakeJoint(THREE,model,finishes));
  let equipped=null,shield=null;
  function fitShield(item,existing){
    shield?.detach();
    const model=existing ?? worldItem(item,hips);
    shield=createShieldRig(THREE,rig,model,mat,mesh,node=>bakeJoint(THREE,node,finishes),equipment.get(item).style);
    shield.item=item;
    rig.shieldBrace=equipment.get(item).style.brace;
  }
  const articulate=createSpine(THREE,rig);
  const gait=createGait(THREE,rig);
  const detect=createHitDetector(THREE,elbows,feet);
  function animate(dt,dx,dz,yaw,action){
    if(dt<=0)return;
    equipped=select(action?.item);
    if(action?.leftItem && shield?.item!==action.leftItem)fitShield(action.leftItem);
    if(shield){
      if(action?.leftItem)shield.show();
      else shield.hide();
      elbows[1].rotation.set(0,0,0);
    }
    const handling=action?.mode==='draw'||action?.mode==='sheathe';
    const armed=!!equipped && (handling || action.carry===1);
    if(wrist.visible!==armed){
      wrist.visible=armed;
      sleeve.setDrawRange(0,armed?sleeveCount:Infinity);
    }
    elbows[0].rotation.set(0,0,0);
    // Blend from the bare stance to the carried stance without engaging guard.
    const swordPose=armed && (!handling || equipped.style.storage.armedPose(action.carry));
    rig.style=swordPose ? equipped.pose : null;
    wrist.rotation.set(0,0,0);
    gait(dt,dx,dz,yaw,action);
    if(handling)equipped.storage.prepare(action.carry);
    if(!handling && action && action.mode!=='shield' && action.mode!=='ready' && !(armed && action.mode==='attack'))poseAction(rig,action);
    articulate(dt,dx,dz,yaw,action);
    if(rig.style)rig.style.finish();
    if(equipped)equipped.storage.place(action.carry,handling);
    if(action?.leftItem)shield.animate(dt,action);
  }
  animate(1/30,0,0,0);
  function resolve(action,targets,onHit){
    if(equipped && action.wielded)equipped.detect(action,targets,onHit);
    else if(action.impact && targets.size)detect(action.strike,targets,onHit);
  }
  function receive(item,model){
    if(equipment.get(item).category===DEFENSE)return fitShield(item,model);
    equipped=select(item,model);
    equipped.storage.place(0,false);
  }
  const defenseSurface=action=>action.shieldHeld && action.mode!=='shield' ? shield?.surface() : null;
  return {player,legs,arms,cape,joints,animate,detect,resolve,worldItem,receive,defenseSurface};
}

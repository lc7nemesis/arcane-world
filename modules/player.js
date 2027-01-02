import {spawnAppearance} from './wardrobe.js';
import {skinField} from './anatomy.js';
import {createEthereal} from './ethereal.js';
import {bestialRanges} from './tactics.js';
import {createPrimordial,primordial} from './primordial.js';
import {createAttributes} from './reserves.js';
import {balanceArms} from './manual.js';
import {createDefensePose} from './defense.js';
import {createAlternativePose} from './alternatives.js';
import { createShieldRig } from './shield.js';
import { DEFENSE, createLoadout, equipment } from './equipment.js';
import { bakeJoint, createHuman } from './human.js';
import { createSpine } from './spine.js';
import { createMelee } from './melee.js';
import { poseAction } from './actions.js';
import { createGait } from './gait.js';

export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
  if(appearance.species==='ethereal')return createEthereal(THREE,scene,mesh,batchArticulatedActor);
  appearance=spawnAppearance(appearance);
  const beast=appearance.species==='bestial';
  if(beast&&(appearance.wardrobe||appearance.cape)){
    const {wardrobe,cape,...lineage}=appearance;
    appearance=lineage;
  }
  const mineral=appearance.species==='primordial';
  const {player,hips,head,legs,knees,feet,arms,elbows,cape,wrist,joints,finishes,sleeve,sleeveCount,setVitalLoss,tail,fingers,wardrobe,setCapeLOD}=
    mineral?createPrimordial(THREE,scene,mat,mesh):createHuman(THREE,scene,mat,mesh,surface,skin,boots,appearance);
  // Pose target for gait, guard and actions. The spine resolves it per joint.
  const chest=new THREE.Object3D();
  const giant=appearance.species==='titan';
  if(!giant&&!mineral&&!beast)player.scale.setScalar(1.15);
  const rig={anatomy:mineral?primordial:giant||beast?appearance:null,size:player.scale.x/1.15,player,hips,chest,head,legs,knees,feet,arms,elbows,cape,sleeve};
  if(beast){
    rig.tailRoot=tail.root;
    rig.anatomy={...appearance,ranges:bestialRanges(rig.size,appearance.upper)};
    player.userData.anatomy=rig.anatomy;
  }
  function worldItem(item,parent){
    if(mineral||(beast&&!equipment.has(item)))return null;
    const model=equipment.get(item).model(THREE,parent,mat,mesh);
    bakeJoint(THREE,model,finishes);
    return model;
  }
  const select=mineral?null:createLoadout(THREE,rig,wrist,mat,mesh,model=>bakeJoint(THREE,model,finishes));
  let equipped=null,shield=null;
  function fitShield(item,existing){
    shield?.detach();
    const model=existing ?? worldItem(item,hips);
    shield=createShieldRig(THREE,rig,model,mat,mesh,node=>bakeJoint(THREE,node,finishes),equipment.get(item).style);
    shield.item=item;
    rig.shieldBrace=equipment.get(item).style.brace;
  }
  const articulate=createSpine(THREE,rig);
  batchArticulatedActor(THREE,player,sleeve,rig);
  rig.alternate=createAlternativePose(THREE,rig,wrist);
  const poseDefense=createDefensePose(THREE,rig,wrist);
  const gait=createGait(THREE,rig);
  const detect=createMelee(THREE,rig);
  // Cache the interrupted pose once, before the procedural solvers reset it.
  const recoveryBones=[hips,wrist,...joints,...['lumbar','abdomen','thorax','neck',
    'leftClavicle','rightClavicle'].map(name=>player.getObjectByName(name))];
  const previous=recoveryBones.map(node=>node.quaternion.clone());
  const pelvis=hips.position.clone();
  let recovering=false,lastStrike=0;
  function animate(dt,dx,dz,yaw,action){
    if(dt<=0)return;
    const recover=action?.mode==='recover';
    const chained=action?.mode==='attack'&&action.chain;
    if((recover&&!recovering)||(chained&&lastStrike!==action.sequence)){
      pelvis.copy(hips.position);
      for(let i=0;i<previous.length;i++)previous[i].copy(recoveryBones[i].quaternion);
    }
    if(action)lastStrike=action.sequence;
    recovering=recover;
    equipped=mineral?null:select(action?.item);
    if(!mineral && action?.leftItem && shield?.item!==action.leftItem)fitShield(action.leftItem);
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
    if(!recover && !handling && action && (!action.motion||action.motion.kick) && action.mode!=='shield' && action.mode!=='ready' && !(armed && action.mode==='attack'))poseAction(rig,action);
    // Guide high cuts down to human height without changing their timing.
    const drive=giant && action?.mode==='attack'?Math.sin(Math.PI*action.progress)**2:0;
    if(giant){
      const guard=action?.guard||0;
      chest.rotation.x+=.045*guard+.17*drive;
    }
    articulate(dt,dx,dz,yaw,action);
    if(rig.style)rig.style.finish();
    if(action?.motion&&!action.motion.kick)rig.alternate.finish();
    if(armed && drive)arms[0].rotateX((action.item==='colossal' && action.motion?.key==='L2' ? appearance.risingCutPitch : .21)*drive);
    if(equipped)equipped.storage.place(action.carry,handling);
    if(action?.evasion)balanceArms(rig,action);
    if(shield && action?.leftItem)shield.animate(dt,action);
    if(action?.block||action?.shove||action?.closed)poseDefense(action);
    if(tail){
      tail(dt,Math.hypot(dx,dz)/dt);
      for(const finger of fingers){
        const {knuckle,digit,s,i}=finger;
        const held=s<0?armed:action?.shieldHeld;
        const curl=held?1:Math.max(action?.guard||0,action?.block||0);
        knuckle.rotation.z=-s*(.18+.38*curl+.02*i);
        digit.rotation.z=-s*(.42+1.22*curl);
        if(s<0){
          knuckle.position.set(s*.03,-.06,.045-i*.029).applyQuaternion(wrist.quaternion).add(wrist.position);
          knuckle.quaternion.premultiply(wrist.quaternion);
        }
      }
    }
    if(giant||beast)hips.position.y-=player.userData.soleOffset;
    if(recover||(chained&&action.progress<.23)){
      const weight=1-THREE.MathUtils.smoothstep(action.progress,0,recover?.86:.23);
      hips.position.lerp(pelvis,weight);
      for(let i=0;i<previous.length;i++)recoveryBones[i].quaternion.slerp(previous[i],weight);
    }
  }
  animate(1/30,0,0,0);
  function resolve(action,targets,onHit){
    detect(action,targets,onHit,equipped?.samples);
  }
  function receive(item,model){
    if(mineral||(beast&&!equipment.has(item)))return false;
    if(equipment.get(item).category===DEFENSE)return fitShield(item,model);
    equipped=select(item,model);
    equipped.storage.place(0,false);
  }
  const defenseSurface=action=>action.shieldHeld && action.mode!=='shield' ? shield?.surface() : null;
  const attributes=createAttributes();
  if(setVitalLoss)attributes.subscribe((key,value,percent)=>{
    if(key==='life')setVitalLoss(1-percent/100);
  });
  let distant=false;
  function updateWardrobeLOD(distance){
    if(!wardrobe&&!beast)return;
    const far=distance>(distant?13:16);
    if(far===distant)return;
    distant=far;
    setCapeLOD?.(far);
    player.traverse(node=>{
      const g=node.geometry;
      if(g?.userData.farCount!==undefined)g.setDrawRange(0,far?g.userData.farCount:Infinity);
    });
  }
  return {...(beast?{rings:new Set()}:{}),wardrobe,updateWardrobeLOD,attributes,setVitalLoss,weaponSamples:()=>equipped?.samples,player,rig,legs,arms,cape,joints,animate,resolve,worldItem,receive,defenseSurface,heldShield:()=>shield?.model};
}

// Keep hard attachments rigid and blend soft anatomy within each material batch.
export function batchArticulatedActor(T,root,sleeve,rig){
  const fields=rig?skinField(rig):new Map();
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(),groups=new Map();
  root.traverseVisible(node=>{
    // The right sleeve switches its draw range when the articulated fist takes over.
    if(!node.isMesh||node.isSkinnedMesh||node.userData.cloak||node.geometry===sleeve)return;
    const material=node.material;
    if(!groups.has(material))groups.set(material,[]);
    groups.get(material).push(node);
  });
  for(const [material,parts] of groups){
    if(parts.length<2&&!fields.has(parts[0].parent))continue;
    const g=new T.BufferGeometry(),indices=[],details=[];
    const count=parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
    for(const name of ['position','normal','color','uv']){
      const attr=parts[0].geometry.attributes[name];
      if(attr)g.setAttribute(name,new T.BufferAttribute(
        new attr.array.constructor(count*attr.itemSize),attr.itemSize,attr.normalized));
    }
    const bones=[...new Set(parts.map(part=>part.parent))];
    const joints=new Uint16Array(count*4),weights=new Float32Array(count*4);
    function boneIndex(bone){
      const index=bones.indexOf(bone);
      return index<0?bones.push(bone)-1:index;
    }
    let offset=0;
    for(const part of parts){
      const source=part.geometry;
      const field=material.metalness>.3?null:fields.get(part.parent);
      const joint=bones.indexOf(part.parent);
      const pos=source.attributes.position;
      for(let k=0;k<pos.count;k++){
        const base=4*(offset+k);
        const blend=field?.(pos.getY(k));
        const weight=blend?.[1]??0;
        joints[base]=blend?.[2]?boneIndex(blend[2]):joint;
        weights[base]=1-weight;
        if(weight>0){
          joints[base+1]=boneIndex(blend[0]);
          weights[base+1]=weight;
        }
      }
      source.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld));
      for(const [name,attr] of Object.entries(g.attributes)){
        attr.array.set(source.attributes[name].array,offset*attr.itemSize);
      }
      const far=source.userData.farCount??source.index.count;
      for(let k=0;k<source.index.count;k++){
        (k<far?indices:details).push(source.index.array[k]+offset);
      }
      offset+=source.attributes.position.count;
      part.removeFromParent();
      source.dispose();
    }
    if(details.length)g.userData.farCount=indices.length;
    g.setIndex(details.length?indices.concat(details):indices);
    g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    const batch=new T.SkinnedMesh(g,material);
    batch.bind(new T.Skeleton(bones),root.matrixWorld);
    // Conservative local bound covers kicks and extended arms without
    // evaluating the skin on the CPU during frustum tests.
    batch.boundingSphere=new T.Sphere(new T.Vector3(0,1.12,0),1.68);
    batch.castShadow=batch.receiveShadow=true;
    root.add(batch);
  }
}

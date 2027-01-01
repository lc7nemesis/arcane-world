import { kickExtension } from './actions.js';
import { guardInfluence } from './guard.js';

// Bind heights in the original, unscaled character coordinates.
const levels = [.99, 1.105, 1.245, 1.38, 1.635];
const names = ['pelvis', 'lumbar', 'abdomen', 'thorax', 'neck'];

// The doublet, baldric and collar share one continuous weight field. Each
// vertex follows at most two adjacent bones, including across material seams.
function bindClothing(T, mesh, skeleton) {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const indices = new Uint16Array(pos.count*4);
  const weights = new Float32Array(pos.count*4);
  for (let i=0; i<pos.count; i++) {
    const y = pos.getY(i);
    const u = T.MathUtils.smoothstep(y,1.105,1.21)
      + T.MathUtils.smoothstep(y,1.21,1.35)
      + T.MathUtils.smoothstep(y,1.35,1.49)
      + T.MathUtils.smoothstep(y,1.65,1.745);
    const lo = Math.min(3,Math.floor(u));
    indices[i*4] = lo;
    indices[i*4+1] = lo+1;
    weights[i*4] = 1-(u-lo);
    weights[i*4+1] = u-lo;
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  const skin = new T.SkinnedMesh(g,mesh.material);
  skin.bind(skeleton,new T.Matrix4());
  skin.castShadow = mesh.castShadow;
  skin.receiveShadow = mesh.receiveShadow;
  // A fixed conservative bound avoids re-skinning vertices for culling.
  skin.boundingSphere = new T.Sphere(new T.Vector3(0,1.31,0),.92);
  return skin;
}

export function createSpine(T,rig) {
  const {player,hips,chest,head,arms,cape} = rig;
  const bones=[hips];
  hips.name=names[0];
  for(let i=1;i<levels.length;i++){
    const bone=new T.Bone();
    bone.name=names[i];
    bone.position.y=levels[i]-levels[i-1];
    bones[i-1].add(bone);
    bones.push(bone);
  }
  const [,lumbar,abdomen,thorax,neck]=bones;
  const skeleton=new T.Skeleton(bones,levels.map(y=>new T.Matrix4().makeTranslation(0,-y,0)));
  for(const part of [...player.children]){
    if(part.isMesh && part!==cape){
      player.remove(part);
      player.add(bindClothing(T,part,skeleton));
    }
  }
  head.position.y-=levels[4];
  neck.add(head);
  cape.position.y-=levels[3];
  thorax.add(cape);
  const shoulders=arms.map((arm,i)=>{
    const pivot=new T.Group();
    pivot.name=i?'leftClavicle':'rightClavicle';
    pivot.position.set((i?1:-1)*.098,.104,0);
    thorax.add(pivot);
    arm.position.y-=levels[3];
    arm.position.sub(pivot.position);
    pivot.add(arm);
    return pivot;
  });

  // The existing gait and strike solvers supply a target in player space.
  // Distribute the relative turn, with independent curvature between targets.
  const delta=new T.Quaternion(), middle=new T.Quaternion(), top=new T.Quaternion();
  const bend=new T.Euler();
  // Sample the authored hook in pelvis space, without updating the scene.
  // Re-aim the bent arm after the shoulder moves, retaining its elbow plane.
  const target=new T.Vector3(), direction=new T.Vector3();
  const correction=new T.Quaternion(), inverse=new T.Quaternion();
  const chain=arms.map((arm,i)=>[arm,shoulders[i],thorax,abdomen,lumbar]);
  function hookTarget(i){
    target.set(0,-.32,0).applyQuaternion(rig.elbows[i].quaternion)
      .add(rig.elbows[i].position);
    for(const joint of chain[i])target.applyQuaternion(joint.quaternion).add(joint.position);
  }
  function aimHook(i){
    const path=chain[i];
    for(let k=path.length-1;k>=0;k--){
      const joint=path[k];
      target.sub(joint.position).applyQuaternion(inverse.copy(joint.quaternion).invert());
    }
    const elbow=rig.elbows[i];
    const angle=-2*Math.acos(Math.min(Math.cos(.12),target.length()/.64));
    elbow.rotation.x=angle;
    direction.set(0,-.32,0).applyQuaternion(elbow.quaternion).add(elbow.position).normalize();
    arms[i].quaternion.multiply(correction.setFromUnitVectors(direction,target.normalize()));
  }

  // Apply cumulative rotations in character axes. The pelvis already turns
  // under the kicking leg, so a local roll alone would drift into forward flexion.
  const base=new T.Quaternion(), adjusted=new T.Quaternion(), parent=new T.Quaternion();
  function curve(joint,x,y,z){
    base.multiply(joint.quaternion);
    adjusted.setFromEuler(bend.set(x,y,z,'XYZ')).multiply(base);
    joint.quaternion.copy(parent).invert().multiply(adjusted);
    parent.copy(adjusted);
  }
  let clock=0, lastYaw=0, lean=0, previousX=0, previousZ=0;
  return function articulate(dt,dx,dz,yaw,action){
    clock+=dt;
    const speed=Math.hypot(dx,dz)/dt;
    const moving=Math.min(1,speed/7);
    const c=Math.cos(yaw), s=Math.sin(yaw);
    const x=(dx*c-dz*s)/(dt*7), z=(dx*s+dz*c)/(dt*7);
    const turning=Math.sin(yaw-lastYaw)*moving;
    const change=x-previousX+turning;
    const surge=z-previousZ;
    lastYaw=yaw; previousX=x; previousZ=z;
    lean=T.MathUtils.clamp(lean*Math.exp(-dt*9)+change*.115,-.135,.135);
    const guard=guardInfluence(action);
    const sway=guard*Math.sin(clock*3.45+.27*Math.sin(clock*1.37));
    const rock=guard*Math.sin(clock*3.45+.94);

    const attack=!rig.style && action?.mode==='attack' && !action.variant;
    const swing=rig.strideTwist;
    const side=attack ? (action.strike%2?1:-1) : 0;
    const t=attack?action.progress:0;
    const pulse=Math.sin(Math.PI*t)**2;
    const punch=attack && action.strike<2;
    const force=(punch?1:-1)*pulse;
    const twist=side*pulse*Math.sin((t-.38)*Math.PI*2);

    chest.rotation.x+=.047*rock+.018*rig.strideBounce+.04*force;
    chest.rotation.y+=.077*sway+.061*swing;
    chest.rotation.z+=.049*sway-lean+.024*swing;
    delta.copy(hips.quaternion).invert().multiply(chest.quaternion);
    const flex=.041*rock+.052*force+.022*surge;
    const lateral=.031*sway-.037*swing+.044*twist-.38*lean;
    lumbar.quaternion.identity().slerp(delta,.24);
    lumbar.quaternion.multiply(middle.setFromEuler(bend.set(flex,.075*twist,lateral)));
    middle.identity().slerp(delta,.62);
    middle.multiply(top.setFromEuler(bend.set(.55*flex,-.046*twist,.42*lateral)));
    abdomen.quaternion.copy(lumbar.quaternion).invert().multiply(middle);
    thorax.quaternion.copy(middle).invert().multiply(delta);
    // Retain the breathing displacement of the original chest target.
    lumbar.position.y=levels[1]-levels[0]+chest.position.y-hips.position.y-.14;

    // Let the clavicle cross neutral near full reach, then follow through.
    const shoulderBeat=punch ? pulse*Math.sin((t-.48)*Math.PI*2) : pulse;
    const reach=(punch ? .15 : -.086)*side*shoulderBeat;
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      shoulders[i].rotation.set(0,-reach-.055*swing+.056*sway,
        sign*(.032*rock+.028*swing*sign+(side===sign ? .105 : .025)*shoulderBeat));
    }
    head.rotation.x-=.037*rock+.028*force;
    head.rotation.y-=.056*sway+.032*swing;
    head.rotation.z+=.65*lean-.038*sway;
    if(attack && t>0 && t<1){
      const i=action.strike%2;
      if(punch)hookTarget(i);
      const extension=punch ? 0 : kickExtension(t);
      const sweep=side*pulse*Math.sin((t-.36)*Math.PI*2);
      const pitch=punch ? .155*pulse : -.19*extension-.05*pulse;
      const yawOffset=punch ? -.29*sweep : -.11*sweep;
      const roll=punch ? .145*sweep : side*(.32*extension+.085*pulse);
      base.copy(hips.quaternion);
      parent.copy(base);
      curve(lumbar,pitch*.43,yawOffset*.55,roll*.41);
      curve(abdomen,pitch*.78,yawOffset*.84,roll*.76);
      curve(thorax,pitch,yawOffset,roll);
      head.rotation.x-=pitch*.51;
      head.rotation.y-=yawOffset*.54;
      head.rotation.z-=roll*.48;
      if(punch)aimHook(i);
      else {
        shoulders[i].rotation.z+=side*.14*extension;
        shoulders[1-i].rotation.y+=side*.16*extension;
      }
    }
    neck.quaternion.identity().slerp(head.quaternion,.43);
    head.quaternion.premultiply(top.copy(neck.quaternion).invert());
  };
}

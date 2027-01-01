import { sculpt } from './sculpt.js';
import { guardInfluence } from './guard.js';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const centre=-.144;
const radius=y=>.073+.135*(y+.11);
const depth=y=>radius(y)+.006+.018*Math.exp(-((y/.051)**2));

// A hollow, open-backed plate. Local Y follows the forearm from wrist to
// elbow. The deeper front arc clears the raised trim on the existing sleeve.
function model(T,parent,mat,mesh){
  const root=new T.Group();
  root.name='bracer';
  parent.add(root);
  const steel=mat(0x8496a8),iron=mat(0x405167),brass=mat(0xc59858);
  steel.metalness=iron.metalness=brass.metalness=.58;
  const leather=mat(0x572f20);
  const {strand}=sculpt(T,mesh);
  function plate(lo,hi,offset,finish){
    const vertices=[],indices=[],segments=18;
    const profile=[[lo,0],[lo,.009],[lo+.006,.014],[hi-.006,.012],[hi,.008],[hi,0]];
    for(let i=0;i<=segments;i++){
      const angle=-1.98+3.96*i/segments;
      for(const [y,r] of profile){
        vertices.push((radius(y)+offset+r)*Math.cos(angle),y,(depth(y)+offset+r)*Math.sin(angle));
      }
      if(!i)continue;
      const base=i*profile.length;
      for(let j=0;j<profile.length;j++){
        const a=base+j,b=base+(j+1)%profile.length;
        indices.push(a-6,b-6,a,b-6,b,a);
      }
    }
    const last=segments*profile.length;
    for(let i=1;i<profile.length-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(geo,finish,root,0,0,0);
  }
  plate(-.107,-.037,0,steel);
  plate(-.048,.024,.005,iron);
  plate(.013,.074,.008,steel);
  plate(.064,.109,.012,iron);
  for(const y of [-.093,.076]){
    const band=new T.TorusGeometry(1,.008,6,20);
    const pos=band.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getY(i),pos.getX(i));
      const dr=Math.hypot(pos.getX(i),pos.getY(i))-1;
      pos.setXYZ(i,(radius(y)+.014+dr)*Math.cos(a),y+1.22*pos.getZ(i),
        -(depth(y)+.014+dr)*Math.sin(a));
    }
    band.computeVertexNormals();
    mesh(band,leather,root,0,0,0);
    for(const side of [-1,1]){
      mesh(new T.BoxGeometry(.038,.025,.012),brass,root,0,y,side*(depth(y)+.022));
      mesh(new T.SphereGeometry(.007,7,4),iron,root,0,y,side*(depth(y)+.029));
    }
  }
  for(const y of [-.101,-.042,.019,.071,.102]){
    const points=[];
    for(let i=-6;i<=6;i++){
      const a=i*.31,r=.015+.012*ease((y+.1)/.18);
      points.push([(radius(y)+r)*Math.cos(a),y,(depth(y)+r)*Math.sin(a),.0036]);
    }
    strand(root,brass,points,5);
  }
  for(const side of [-1,1]){
    strand(root,brass,[[.092,-.074,0,.004],[.103,-.009,.036*side,.006],
      [.121,.057,0,.004]],6);
  }
  return root;
}

function mount(T,rig,hanger,dock,mat,mesh){
  rig.hips.add(hanger);
  hanger.name='bracerLoop';
  dock.name='bracerDock';
  dock.position.set(.226,.064,.126);
  dock.rotation.x=-.39;
  const hide=mat(0x573221),trim=mat(0xbe9256);
  trim.metalness=.56;
  const {strand}=sculpt(T,mesh);
  for(const side of [-1,1]){
    strand(hanger,hide,[[.16,.138,.074+side*.034,.021],
      [.16,.116,.119+side*.038,.019],[.157,.048,.125+side*.04,.014]],6);
    mesh(new T.SphereGeometry(.009,7,4),trim,hanger,.172,.113,.124+side*.04);
  }
}

// Follow the left forearm, leaving its fist, fingers and attack rotations
// intact. Only the draw and the settled guard redirect the arm.
function motion(T,rig,dock,model,target,foreQ,solve,attach){
  const arm=rig.arms[1],fore=rig.elbows[1];
  const q=new T.Quaternion(),angles=new T.Euler(),axis=new T.Vector3();
  const rest=new T.Vector3(0,centre,0),identity=new T.Quaternion();
  return (action,time)=>{
    const t=action.shieldCarry;
    if(t<=.34)attach(dock,false);
    const guard=guardInfluence(action)*ease((t-.71)/.29);
    if(guard){
      const sway=Math.sin(time*3.45),step=rig.strideTwist;
      arm.quaternion.slerp(q.setFromEuler(angles.set(-.86+.058*sway+.095*step,-.42,.26)),guard);
      fore.quaternion.slerp(q.setFromEuler(angles.set(-1.91-.062*sway,.43,-.09)),guard);
    }
    if(t===1 && !action.wielded && action.item){
      const jump=action.mode==='push' ? ease(action.progress)
        : action.mode==='land' ? 1-ease(action.progress) : action.mode==='air' ? 1 : 0;
      arm.rotation.z+=.39*jump;
      arm.rotation.x-=.32*jump;
    }
    if(t===1 && action.wielded && action.mode==='attack'){
      // The free forearm counterbalances the weapon outside its return arc.
      const phase=action.progress;
      const tuck=ease(phase/.268)*(1-ease((phase-.74)/.26));
      const sweep=Math.sin(Math.PI*phase);
      foreQ.identity();
      for(let joint=arm.parent;joint!==rig.player;joint=joint.parent)foreQ.premultiply(joint.quaternion);
      const low=action.item==='trident' && action.motion?.key==='R1';
      angles.set(low ? .57 : .64+.5*sweep,-.21,low ? .38 : .82+.16*sweep);
      q.setFromEuler(angles).premultiply(foreQ.invert());
      arm.quaternion.slerp(q,tuck);
      fore.quaternion.slerp(q.setFromEuler(angles.set(-1.23+.54*sweep,.32,0)),tuck);
    }
    if(t>0 && t<1){
      const reach=ease(t/.35)*(1-ease((t-.56)/.44));
      const lift=ease((t-.47)/.35);
      const arc=Math.sin(Math.PI*t);
      arm.quaternion.slerp(q.setFromEuler(angles.set(-.24-.56*lift,-.35,-.044+.32*lift)),reach);
      fore.quaternion.slerp(q.setFromEuler(angles.set(-.53-.97*lift,.1*arc,0)),reach);
    }
    if(t<=.34)return;
    attach(fore,true);
    model.position.copy(rest);
    model.quaternion.identity();
    if(t>=.55)return;
    // Express the belt socket in the forearm frame at handoff, including
    // every spine joint. Reverse the same path when returning to the belt.
    foreQ.identity();
    target.set(0,0,0);
    for(let joint=fore;joint!==rig.hips;joint=joint.parent){
      target.applyQuaternion(joint.quaternion).add(joint.position);
      foreQ.premultiply(joint.quaternion);
    }
    foreQ.invert();
    const slide=ease((t-.34)/.21);
    axis.subVectors(dock.position,target).applyQuaternion(foreQ);
    model.position.lerpVectors(axis,rest,slide);
    model.quaternion.copy(foreQ).multiply(dock.quaternion).slerp(identity,slide);
  };
}

function surface(T,model){
  const data={center:new T.Vector3(),normal:new T.Vector3(),radius:0};
  return ()=>{
    model.updateWorldMatrix(true,false);
    data.center.set(.076,0,0).applyMatrix4(model.matrixWorld);
    data.normal.set(1,0,0).transformDirection(model.matrixWorld);
    data.radius=.171*model.matrixWorld.getMaxScaleOnAxis();
    return data;
  };
}

export const bracer={
  label:'bracelete de defesa medieval',model,
  style:{draw:.91,store:.97,mount,motion,surface}
};

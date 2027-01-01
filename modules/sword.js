import { sculpt } from './sculpt.js';

// Grip origin inside the closed fingers. Local +Z follows the sharpened edge.
const heel=.132, tip=1.005;
export function createSword(T,wrist,mat,mesh,profile){
  const root=new T.Group();
  root.name=profile?.id ?? 'sword';
  wrist.add(root);
  root.position.set(.004,-.073,.005);
  root.rotation.x=.34;
  root.userData.grip={position:root.position.clone(),rotation:root.quaternion.clone()};
  const steel=mat(0xb3c9d8), gold=mat(0xe6b868), iron=mat(0x46566b);
  steel.metalness=gold.metalness=iron.metalness=.6;
  const leather=mat(0x492a22), wrap=mat(0x945433);
  const {form,strand}=sculpt(T,mesh);
  const lathe=(m,profile,n=12)=>{
    const part=form(root,m,profile.map(([z,r])=>[z,r,r,0]),n);
    part.rotation.x=Math.PI/2;
  };
  lathe(leather,[[-.11,.022],[-.04,.019],[.065,.02],[.101,.024]]);
  // A continuous raised leather winding, with the centre under the fingers.
  const winding=[];
  for(let i=0;i<=48;i++){
    const a=i*Math.PI/3;
    winding.push([.021*Math.cos(a),.021*Math.sin(a),-.102+i*.004]);
  }
  const spiral=new T.CatmullRomCurve3(winding.map(([x,y,z])=>new T.Vector3(x,y,z)));
  mesh(new T.TubeGeometry(spiral,48,.0025,4,false),wrap,root,0,0,0);
  lathe(iron,[[-.175,.009],[-.16,.037],[-.139,.043],[-.113,.03],[-.1,.023]]);
  lathe(gold,[[-.152,.042],[-.143,.045],[-.135,.043]]);
  lathe(gold,[[-.112,.027],[-.098,.028]]);
  lathe(gold,[[.085,.024],[.096,.036],[.124,.039],[heel,.033]]);
  if(profile)profile.guard(root,iron,gold,lathe,strand);
  else for(const s of [-1,1]){
    strand(root,iron,[[0,0,.11,.026],[s*.071,0,.108,.018],[s*.128,0,.126,.013],[s*.15,0,.152,.006]],8);
    strand(root,gold,[[s*.024,0,.122,.008],[s*.089,0,.126,.006],[s*.147,0,.154,.01],[s*.153,0,.161,.001]]);
  }
  const rings=profile?.rings ?? [[heel,.039,.01],[.235,.038,.009],[.77,.027,.006],[.91,.02,.005],[tip,.0003,.0002]];
  forgeBlade(T,root,mesh,steel,rings);
  // Align the cutting edges with the flexion plane of the grip.
  for(const part of root.children){
    part.updateMatrix();
    part.geometry.applyMatrix4(part.matrix).rotateZ(Math.PI/2);
    part.position.set(0,0,0);
    part.rotation.set(0,0,0);
  }
  return root;
}

export function forgeBlade(T,root,mesh,steel,rings){
  // Flat bevels border a recessed fuller on both faces.
  const vertices=[],colors=[],indices=[];
  const cross=[[-1,0,1.45],[-.73,.78,1.1],[-.26,1,.85],[-.15,.63,.47],
    [.15,.63,.47],[.26,1,.85],[.73,.78,1.1],[1,0,1.45]];
  for(const side of [-1,1])for(let i=1;i<cross.length;i++){
    const start=vertices.length/3;
    for(const [z,w,h] of rings){
      for(const [x,y,shade] of [cross[i-1],cross[i]]){
        vertices.push(side*x*w,side*y*h,z);
        colors.push(steel.color.r*shade,steel.color.g*shade,steel.color.b*shade);
      }
      const k=vertices.length/3-2;
      if(k>start)indices.push(k-2,k,k-1,k-1,k,k+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return mesh(geo,steel,root,0,0,0);
}

// Overlapping cross sections of the edge, allocated only at equip time.
// The shared melee solver sweeps each sample in relative world space.
export function bladeSamples(T,weapon,startZ=heel,endZ=tip,edgeY=0,r=.035,endY=edgeY,id=0){
  const count=Math.ceil(Math.hypot(endZ-startZ,endY-edgeY)/.06);
  const samples=[];
  for(let i=0;i<=count;i++){
    const t=i/count;
    samples.push({bone:weapon,y:edgeY+(endY-edgeY)*t,z:startZ+(endZ-startZ)*t,r,id,
      from:new T.Vector3(),to:new T.Vector3()});
  }
  return samples;
}

const mix=(a,b,t)=>a+(b-a)*t;

// Drive the pelvis before foot IK, then aim the sword arm relative to the
// animated clavicle. Angles describe the forearm in character space.
export function createSwordPose(T,rig,wrist){
  const {player,hips,chest,arms,elbows}=rig;
  const frame=new T.Quaternion(),orientation=new T.Quaternion(),angles=new T.Euler();
  let yaw,elevation,bend,roll,flex,guard,step,air;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      guard=g;
      step=rig.strideTwist;
      const pulse=Math.sin(time*3.45+.7);
      const shift=g*(.03*idle*sway-.014*transfer);
      const dip=g*(.067-.008*breath+.012*pulse);
      hips.position.x+=shift;
      hips.position.y-=dip;
      hips.rotation.y+=.23*g;
      chest.position.y-=dip;
      chest.rotation.y+=.31*g;
      chest.rotation.x+=g*(.106+.042*pulse);
      chest.rotation.z+=.053*g*sway;
      air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      yaw=mix(-.32-.14*run-.24*air,.29+.05*sway,g);
      elevation=mix(-1.02+.17*step-.07*run+.32*air,-.24+.05*pulse-.09*step,g);
      bend=mix(.47+.29*run+.12*step,1.16+.09*sway,g);
      roll=mix(-.66-.09*run,-.27,g);
      flex=mix(.56,.12,g);
    },
    finish(){
      const arm=arms[0],elbow=elbows[0];
      frame.identity();
      for(let joint=arm.parent;joint!==player;joint=joint.parent)frame.premultiply(joint.quaternion);
      orientation.setFromEuler(angles.set(bend-Math.PI/2-elevation,yaw,0,'YXZ'));
      arm.quaternion.copy(frame.invert()).multiply(orientation);
      elbow.rotation.set(-bend,roll,0,'XYZ');
      wrist.rotation.x=flex;
      const off=arms[1].rotation;
      off.x=mix(off.x,-.57+.12*step,guard);
      off.z+=.24*guard+.22*air;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.53,guard);
    }
  };
}

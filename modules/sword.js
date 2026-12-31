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

// Sweep the blade between successive samples, clipping to the active interval.
// World transforms are sampled after the road/interior frame has been resolved.
export function createBladeSweep(T,weapon,startZ=heel,endZ=tip,edgeY=0,halfWidth=.035,endY=edgeY){
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),d=a.clone();
  const p=a.clone(),q=a.clone(),r=a.clone(),s=a.clone(),nearest=a.clone();
  const triangle=new T.Triangle(),seen=new Set();
  let sequence=-1,last=0;
  function touches(x,y,z,center,radius){
    triangle.set(x,y,z).closestPointToPoint(center,nearest);
    return nearest.distanceToSquared(center)<=radius*radius;
  }
  return (action,targets,onHit)=>{
    if(action.mode!=='attack'){seen.clear();return;}
    if(sequence!==action.sequence){
      sequence=action.sequence;
      last=0;
      seen.clear();
    }
    if(!targets.size){last=0;return;}
    weapon.updateWorldMatrix(true,false);
    c.set(0,edgeY,startZ).applyMatrix4(weapon.matrixWorld);
    d.set(0,endY,endZ).applyMatrix4(weapon.matrixWorld);
    const t=action.progress;
    if(!last){a.copy(c);b.copy(d);}
    const [open,close]=action.style.active;
    if(t>=open && last<close && t>last){
      const start=Math.max(0,(open-last)/(t-last)),end=Math.min(1,(close-last)/(t-last));
      p.lerpVectors(a,c,start);q.lerpVectors(b,d,start);
      r.lerpVectors(a,c,end);s.lerpVectors(b,d,end);
      for(const target of targets){
        if(seen.has(target))continue;
        const {center,radius}=target.bounds;
        const width=radius+halfWidth;
        if(touches(p,q,s,center,width)||touches(p,s,r,center,width)){
          seen.add(target);
          onHit(target,action.strike);
        }
      }
    }
    a.copy(c);b.copy(d);last=t;
  };
}

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;

// Drive the pelvis before foot IK, then aim the sword arm relative to the
// animated clavicle. Angles describe the forearm in character space.
export function createSwordPose(T,rig,wrist){
  const {player,hips,chest,arms,elbows,cape}=rig;
  const frame=new T.Quaternion(),orientation=new T.Quaternion(),angles=new T.Euler();
  let yaw,elevation,bend,roll,flex,load,travel,weight,guard,step,air;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      guard=g;
      const attack=action.mode==='attack';
      const t=attack?action.progress:0;
      const diagonal=action.strike>=2;
      const side=action.strike%2 ? -1 : 1;
      const lift=diagonal ? side : 0;
      load=ease(t/.29)*(1-ease((t-.69)/.31));
      const drive=ease((t-.22)/.4);
      const cut=ease((t-.285)/.385);
      travel=(2*drive-1)*load*side;
      weight=Math.sin(Math.PI*t)**2;
      step=rig.strideTwist;
      const pulse=Math.sin(time*3.45+.7);
      const shift=g*(.03*idle*sway-.014*transfer)+(.071*travel-.028*weight)*(.38+.62*idle);
      const dip=g*(.067-.008*breath+.012*pulse)+.074*load+.028*weight;
      hips.position.x+=shift;
      hips.position.z+=idle*(.095*weight-.028*load);
      hips.position.y-=dip;
      hips.rotation.y+=.23*g+.56*travel;
      chest.position.y-=dip;
      chest.rotation.y+=.31*g+.96*side*load*(2*ease((t-.25)/.43)-1);
      chest.rotation.x+=g*(.106+.042*pulse)+.13*load+.245*weight+.21*lift*travel*side;
      chest.rotation.z+=.053*g*sway+.22*travel-.13*lift*weight;
      air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      yaw=mix(-.32-.14*run-.24*air,.29+.05*sway,g);
      elevation=mix(-1.02+.17*step-.07*run+.32*air,-.24+.05*pulse-.09*step,g);
      bend=mix(.47+.29*run+.12*step,1.16+.09*sway,g);
      roll=mix(-.66-.09*run,-.27,g);
      flex=mix(.56,.12,g);
      // The hand overtakes the hips, followed by the edge. Brake at the
      // far side with a bending elbow before folding back into guard.
      yaw=mix(yaw,side*(-1.22+2.52*cut),load);
      elevation=mix(elevation,.035+.085*cut+lift*(.74-1.39*cut)+(lift<0 ? .47*(1-cut) : 0),load);
      bend=mix(bend,1.04-.78*Math.sin(Math.PI*cut)+.11*cut,load);
      roll=mix(roll,-side*(Math.PI/2-.68*lift),load);
      flex=mix(flex,.47+.34*weight,load);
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
      off.x=mix(off.x,-.57+.12*step,guard)+.76*travel-.18*weight;
      off.z+=.24*guard+.65*load+.22*air;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.53,guard)-.48*load-.46*weight;
      cape.rotation.z-=.13*travel;
    }
  };
}

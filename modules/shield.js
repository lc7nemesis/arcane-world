import { sculpt } from './sculpt.js';
import { guardInfluence } from './guard.js';

const radius=.247, face=.109;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export const lightShield={draw:.65,store:.76};

// +X points out of the shield, +Z runs along the grip through the fingers.
export function createShield(T,parent,mat,mesh){
  const root=new T.Group();
  root.name='shield';
  parent.add(root);
  const steel=mat(0x637788),iron=mat(0x364454),bronze=mat(0xd8a858);
  const hide=mat(0x633921),wood=mat(0x80442a);
  steel.metalness=iron.metalness=bronze.metalness=.65;
  const {form,strand}=sculpt(T,mesh);
  function disc(m,profile,n=32){
    const part=form(root,m,profile.map(([x,r])=>[x,r,r,0]),n);
    part.rotation.z=-Math.PI/2;
  }
  disc(wood,[[.077,.227],[.106,.227]]);
  disc(iron,[[.071,.23],[.077,radius],[.087,radius]]);
  // A circular plank face with grain and seams baked into vertex colours.
  const pos=[],colors=[],indices=[];
  for(let i=0;i<64;i++){
    const z0=(i-32)*.0072,z1=z0+.0072;
    const grain=.72+.17*Math.sin(i*81)+.11*Math.cos(i*3.27)+.09*Math.sin(Math.floor(i/8)*5);
    for(let row=0;row<=5;row++){
      for(const z of [z0,z1]){
        const y=Math.sqrt(Math.max(0,.231**2-z*z))*(row/2.5-1);
        const seam=i%8===0;
        const value=seam?.28:grain+.12*Math.sin(row*1.7+i*.67);
        pos.push(face+(seam?0:.0015),y,z);
        colors.push(.42*value,.175*value,.068*value);
        const k=pos.length/3-1;
        if(row && z===z1)indices.push(k-3,k-1,k-2,k-2,k-1,k);
      }
    }
  }
  const panel=new T.BufferGeometry();
  panel.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  panel.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  panel.setIndex(indices);
  panel.computeVertexNormals();
  mesh(panel,wood,root,0,0,0);
  function ring(m,x,r,w){
    mesh(new T.TorusGeometry(r,w,6,36),m,root,x,0,0).rotation.y=Math.PI/2;
  }
  ring(steel,.102,.23,.019);
  ring(bronze,.116,.216,.004);
  disc(iron,[[.109,.101],[.122,.098],[.126,.085]],24);
  ring(bronze,.124,.086,.005);
  disc(steel,[[.122,.078],[.145,.071],[.166,.051],[.176,.024],[.178,.004]],24);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    mesh(new T.SphereGeometry(.007,6,4),bronze,root,.12,.23*Math.sin(a),.23*Math.cos(a));
  }
  strand(root,iron,[[.086,0,-.108,.016],[.008,0,-.087,.014],[0,0,0,.014],[.008,0,.087,.014],[.086,0,.108,.016]],8);
  mesh(new T.CylinderGeometry(.019,.019,.146,10),hide,root,0,0,0).rotation.x=Math.PI/2;
  return root;
}

// Expose the moving face for future directional queries, without resolving hits.
export function shieldSurface(T,model){
  const center=new T.Vector3(),normal=new T.Vector3();
  const surface={center,normal,radius};
  return ()=>{
    model.updateWorldMatrix(true,false);
    center.set(face,0,0).applyMatrix4(model.matrixWorld);
    normal.set(1,0,0).transformDirection(model.matrixWorld);
    surface.radius=radius*model.matrixWorld.getMaxScaleOnAxis();
    return surface;
  };
}

// The belt carries an articulated hanger. The arm solver runs after the
// original attack layers, and only controls the left arm during handling/use.
export function createShieldRig(T,rig,model,mat,mesh,bake,style=lightShield){
  const {hips,arms,elbows,player}=rig,arm=arms[1],fore=elbows[1];
  const hanger=new T.Group();
  const dock=new T.Group();
  if(style.mount)style.mount(T,rig,hanger,dock,mat,mesh);
  else {
    hanger.name='leftBelt';
    hips.add(hanger);
    const leather=mat(0x63341f),brass=mat(0xc39853);
    brass.metalness=.55;
    const {strand}=sculpt(T,mesh);
    for(const s of [-1,1]){
      strand(hanger,leather,[[.203,.145,s*.052,.024],[.27,.126,-.08+s*.077,.025],
        [.327,.068,-.145+s*.073,.022],[.35,.023,-.15+s*.075,.013]],8);
      mesh(new T.SphereGeometry(.016,8,5),brass,hanger,.333,.071,-.145+s*.073);
    }
    dock.name='shieldDock';
    dock.position.set(.35,.02,-.15);
  }
  bake(hanger);
  hanger.add(dock);
  const surface=(style.surface ?? shieldSurface)(T,model);
  const shoulder=new T.Vector3(),target=shoulder.clone(),axis=shoulder.clone();
  const pole=axis.clone(),lower=axis.clone(),x=axis.clone(),y=axis.clone(),z=axis.clone();
  const parentQ=new T.Quaternion(),upperQ=parentQ.clone(),foreQ=parentQ.clone();
  const dockQ=parentQ.clone(),rotation=parentQ.clone(),identity=parentQ.clone();
  const previous=new T.Quaternion();
  const basis=new T.Matrix4();
  const grip=.327, upperLength=-fore.position.y;
  let time=0;
  function solve(amount,front,dt){
    // Transform the shoulder into character coordinates without scene traversal.
    parentQ.identity();
    shoulder.copy(arm.position);
    for(let node=arm.parent;node!==player;node=node.parent){
      shoulder.applyQuaternion(node.quaternion).add(node.position);
      parentQ.premultiply(node.quaternion);
    }
    axis.subVectors(target,shoulder);
    const distance=Math.min(upperLength+grip-.002,Math.max(.08,axis.length()));
    axis.normalize();
    const along=(upperLength**2-grip**2+distance**2)/(2*distance);
    pole.set(.72,-1,-.48);
    pole.addScaledVector(axis,-axis.dot(pole)).normalize();
    const height=Math.sqrt(Math.max(0,upperLength**2-along**2));
    y.copy(axis).multiplyScalar(-along).addScaledVector(pole,-height).normalize();
    lower.copy(axis).multiplyScalar(distance-along).addScaledVector(pole,-height).normalize();
    x.crossVectors(y,lower).normalize();
    z.crossVectors(x,y);
    upperQ.setFromRotationMatrix(basis.makeBasis(x,y,z));
    y.copy(lower).negate();
    x.set(1-front*.88,0,front);
    z.crossVectors(x,y).normalize();
    x.crossVectors(y,z);
    foreQ.setFromRotationMatrix(basis.makeBasis(x,y,z));
    // Limit roll around the forearm when its axis crosses the guard normal.
    // Only twist about local Y so the grip remains at the solved point.
    if(amount===1 && front>0){
      rotation.copy(foreQ).invert().multiply(previous);
      const twist=2*Math.atan2(rotation.y*Math.sign(rotation.w),Math.abs(rotation.w));
      const excess=Math.max(0,Math.abs(twist)-dt*9);
      foreQ.multiply(rotation.setFromAxisAngle(axis.set(0,1,0),Math.sign(twist)*excess));
    }
    previous.copy(foreQ);
    rotation.copy(parentQ).invert().multiply(upperQ);
    arm.quaternion.slerp(rotation,amount);
    rotation.copy(upperQ).invert().multiply(foreQ);
    fore.quaternion.slerp(rotation,amount);
  }
  function attach(parent,inHand){
    if(model.parent===parent)return;
    parent.add(model);
    model.scale.setScalar(1);
    model.position.set(0,inHand?-grip:0,0);
    model.quaternion.identity();
  }
  attach(dock,false);
  const motion=style.motion?.(T,rig,dock,model,target,foreQ,solve,attach);
  return {
    surface,model,
    detach(){
      hanger.removeFromParent();
      for(const part of hanger.children)if(part.isMesh)part.geometry.dispose();
    },
    hide(){hanger.visible=false;model.visible=false;},
    show(){hanger.visible=true;model.visible=true;},
    animate(dt,action){
      time+=dt;
      if(motion)return motion(action,time,dt);
      const t=action.shieldCarry,draw=ease((t-.38)/.62);
      const step=rig.strideTwist;
      const attack=action.mode==='attack';
      const force=attack?Math.sin(Math.PI*action.progress)**2:0;
      // Let the belt swivel instead of swinging the disc through the thigh.
      hanger.rotation.y=-.64*hips.rotation.y+.065*step;
      for(const part of hanger.children)if(part.isMesh)part.scale.x=1-.32*draw;
      dock.rotation.z=.035*step-.06*force;
      dockQ.copy(hips.quaternion).multiply(hanger.quaternion).multiply(dock.quaternion);
      if(t<=0){attach(dock,false);return;}
      const g=guardInfluence(action);
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      const sway=Math.sin(time*3.45+.45);
      target.copy(dock.position).applyQuaternion(hanger.quaternion)
        .applyQuaternion(hips.quaternion).add(hips.position);
      const cross=action.wielded ? .32 : .38;
      const lift=Math.sin(Math.PI*draw);
      const brace=attack && action.wielded && action.reverse ? Math.sin(Math.PI*Math.min(1,action.progress/.42))**2 : 0;
      const ready=attack || action.mode==='draw' || action.mode==='sheathe' ? action.guard : g;
      const block=action.block||0;
      const gx=.42+(.205*(action.guardSide||0)-.225)*block-.18*ready+cross*force+.14*lift+.085*air+.08*brace;
      const tuck=attack && action.wielded ? action.style.shieldTuck?.(action,action.progress) ?? 0 : 0;
      const gy=hips.position.y+.128*block-.32*tuck+.078+.43*ready+.025*sway*ready+.035*step+.10*air;
      const gz=.295-.016*block-.13*tuck+.17*ready-.15*force+.042*step-.07*brace;
      target.lerp(axis.set(gx,gy,gz),draw);
      const compact=action.closed||0,drive=action.drive||0;
      target.x+=.038*compact-.16*drive;
      target.y+=.045*compact-.064*drive;
      target.z-=.064*compact+.088*(action.shove?action.evasion:0)-.37*drive;
      const reach=ease(t/.36);
      solve(reach,draw*(.27+.73*ready-.58*force),dt);
      if(t<.37)attach(dock,false);
      else {
        attach(fore,true);
        // Match the hanger at handoff, then roll the grip into the palm.
        model.quaternion.copy(foreQ).invert().multiply(dockQ).slerp(identity,draw);
      }
    }
  };
}

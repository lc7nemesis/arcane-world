import { sculpt } from './sculpt.js';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const grasp=.36, clear=.73;

export const backSword={
  draw:.84, sheathe:1.04,
  guard:t=>1-ease(t/.18)+ease((t-clear)/(1-clear)),
  armedPose:t=>t>clear,
  create:createBackMount
};

// Build a local joint frame with -Y along the limb and +Z in its bend plane.
function frame(T,along,towards){
  const y=along.clone().normalize().negate();
  const x=y.clone().cross(towards).normalize();
  const z=x.clone().cross(y);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}

function makeSheath(T,mount,mat,mesh,bake){
  const {form,strand}=sculpt(T,mesh);
  const hide=mat(0x553125),seam=mat(0x9e6339),brass=mat(0xc99854);
  brass.metalness=.55;
  // The channel opens outwards so a long blade can pivot out over the shoulder.
  function channel(m,z0,z1,width,depth){
    const outline=new T.Shape();
    outline.moveTo(-width,depth);
    for(const [x,y] of [[.55,1],[1,.72],[1,-.72],[.55,-1],[-1,-1],
      [-1,-.8],[.46,-.8],[.6,-.6],[.6,.65],[.39,.8],[-1,.91]]){
      outline.lineTo(x*width,y*depth);
    }
    outline.closePath();
    const shell=new T.ExtrudeGeometry(outline,{depth:z1-z0,bevelEnabled:false});
    // bakeJoint consumes indexed faces, retaining the hard leather edges.
    const indices=[];
    for(let i=0;i<shell.attributes.position.count;i++)indices.push(i);
    shell.setIndex(indices);
    mesh(shell,m,mount,0,0,z0);
  }
  channel(hide,.145,.955,.032,.059);
  channel(brass,.141,.166,.036,.063);
  channel(brass,.91,.935,.033,.06);
  const cap=form(mount,brass,[[1.01,.03,.051,0],[1.038,.023,.035,0],[1.063,.008,.009,0]],10);
  cap.rotation.x=Math.PI/2;
  channel(hide,.954,1.012,.031,.055);
  for(const side of [-1,1]){
    strand(mount,seam,[[side*.012,-.058,.16,.004],[side*.012,-.058,.55,.004],[side*.012,-.058,.913,.004]]);
  }
  for(const z of [.285,.524]){
    channel(hide,z-.038,z+.038,.041,.065);
    channel(brass,z-.025,z-.017,.042,.066);
    const tie=mesh(new T.BoxGeometry(.083,.14,.06),hide,mount,0,.127,z);
    tie.rotation.z=.16;
  }
  bake(mount);
}

export function createBackMount(T,rig,wrist,model,mat,mesh,bake,profile){

  const {arms,elbows,hips,chest,head}=rig;
  const upper=arms[0], fore=elbows[0], shoulder=upper.parent;
  const thorax=shoulder.parent;
  const mount=new T.Group();
  mount.name=profile?.name ?? 'backScabbard';
  thorax.add(mount);
  const identity=new T.Quaternion();
  const grip=model.position.clone(), gripRotation=model.quaternion.clone();
  // Key directions are relative to the thorax, independent of heading and gait.
  function pose(a,b,c){
    const arm=new T.Vector3(...a).normalize(), lower=new T.Vector3(...b).normalize();
    const edge=new T.Vector3(...c).normalize();
    const u=frame(T,arm,lower), f=frame(T,lower,edge);
    return {upper:u,fore:u.clone().invert().multiply(f),
      wrist:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.asin(lower.dot(edge))-model.rotation.x)};
  }
  const reach=profile ? pose(...profile.reach) : pose([-.59,.39,.7],[.42,.83,-.36],[.6,-.24,-.76]);
  const hold=profile ? pose(...profile.hold) : pose([-.49,.865,-.09],[.45,-.17,-.876],[.58,-.815,0]);
  const lift=profile ? pose(...profile.lift) : pose([-.54,.835,-.08],[.13,.32,-.94],[.12,-.99,.05]);
  const wide=profile ? pose(...profile.wide) : pose([-.9,.36,.24],[-.36,.77,.52],[-.96,.03,.28]);

  // Forward kinematics at grasp defines the socket itself. No world-space
  // reparenting error, even on a moving actor or under the scaled road frame.
  mount.position.copy(grip).applyQuaternion(hold.wrist).add(wrist.position)
    .applyQuaternion(hold.fore).add(fore.position).applyQuaternion(hold.upper)
    .add(upper.position).add(shoulder.position);
  mount.quaternion.copy(hold.upper).multiply(hold.fore).multiply(hold.wrist).multiply(gripRotation);
  (profile?.support ?? makeSheath)(T,mount,mat,mesh,bake);
  const twist=new T.Quaternion(),shaft=new T.Vector3(0,0,1);

  function interpolate(from,to,f){
    upper.quaternion.slerpQuaternions(from.upper,to.upper,f);
    fore.quaternion.slerpQuaternions(from.fore,to.fore,f);
    wrist.quaternion.slerpQuaternions(from.wrist,to.wrist,f);
  }
  function blendTo(key,f){
    upper.quaternion.slerp(key.upper,f);
    fore.quaternion.slerp(key.fore,f);
    wrist.quaternion.slerp(key.wrist,f);
  }
  return {
    mount,
    prepare(t){
      const pull=(profile?.effort ?? 1)*ease(t/.35)*(1-ease((t-.48)/.52));
      hips.rotation.y-=.17*pull;
      chest.rotation.y-=.44*pull;
      chest.rotation.z+=.16*pull;
      chest.rotation.x+=.11*pull;
      head.rotation.y+=.31*pull;
      head.rotation.z-=.09*pull;
    },
    place(t,handling){
      const parent=t>=grasp?wrist:mount;
      if(model.parent!==parent){
        parent.add(model);
        if(parent===wrist){
          model.position.copy(grip);
          model.quaternion.copy(gripRotation);
        }else{
          model.position.set(0,0,0);
          model.quaternion.identity();
        }
      }
      if(profile){
        // Roll the blade flat against the back on both sides of the handoff.
        const roll=profile.roll*(1-ease((t-grasp)/.37));
        model.quaternion.copy(parent===wrist?gripRotation:identity)
          .multiply(twist.setFromAxisAngle(shaft,roll));
      }
      if(!handling)return;
      const raise=ease(t/.2)*(1-ease((t-clear)/(1-clear)));
      shoulder.quaternion.slerp(identity,raise);
      arms[1].rotation.z+=.27*raise;
      elbows[1].rotation.x-=.36*raise;
      if(t<.18)blendTo(reach,ease(t/.18));
      else if(t<grasp)interpolate(reach,hold,ease((t-.18)/(grasp-.18)));
      else if(t<.53)interpolate(hold,lift,ease((t-grasp)/(.53-grasp)));
      else if(t<clear)interpolate(lift,wide,ease((t-.53)/(clear-.53)));
      else blendTo(wide,1-ease((t-clear)/(1-clear)));
    }
  };
}

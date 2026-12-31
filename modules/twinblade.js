import { forgeBlade, createBladeSweep } from './sword.js';
import { sculpt } from './sculpt.js';
import { backSword, createBackMount } from './storage.js';

const heel=.174,tip=.95;
function model(T,parent,mat,mesh){
  const root=new T.Group();
  root.name='twinblade';
  parent.add(root);
  root.position.set(.004,-.073,.005);
  root.rotation.x=.34;
  root.userData.grip={position:root.position.clone(),rotation:root.quaternion.clone()};
  const {form,strand}=sculpt(T,mesh);
  const iron=mat(0x344359),steel=mat(0xb3c7d9),gold=mat(0xd39a50);
  iron.metalness=steel.metalness=gold.metalness=.62;
  const shaft=(m,profile)=>form(root,m,profile.map(([z,r])=>[z,r,r,0]),12).rotation.x=Math.PI/2;
  shaft(mat(0x42231c),[[-.15,.025],[0,.021],[.15,.025]]);
  const cord=[];
  for(let k=0;k<=60;k++){
    const angle=k*Math.PI/3,r=.022+.003*Math.abs(k/30-1);
    cord.push([r*Math.cos(angle),r*Math.sin(angle),-.13+k*.26/60,.0026]);
  }
  strand(root,mat(0x996344),cord,4);
  const sections=[[heel,.065,.021],[.244,.096,.024],[.32,.079,.02],
    [.64,.089,.017],[.77,.078,.015],[tip,.0004,.0003]];
  for(const end of [-1,1]){
    const blade=forgeBlade(T,root,mesh,steel,sections);
    blade.rotation.z=Math.PI/2;
    if(end<0)blade.rotation.x=Math.PI;
    shaft(iron,[[.124,.027],[.151,.044],[.175,.042],[.208,.028]]
      .map(([z,r])=>[end*z,r]).sort((a,b)=>a[0]-b[0]));
    shaft(gold,[[end*.148-.008,.044],[end*.148+.008,.045]]);
    for(const side of [-1,1]){
      strand(root,iron,[[0,0,end*.16,.032],[0,side*.081,end*.181,.023],
        [0,side*.121,end*.256,.004]],8);
      strand(root,gold,[[0,side*.033,end*.146,.009],[0,side*.09,end*.17,.008],
        [0,side*.121,end*.246,.003]],6);
      strand(root,gold,[[side*.029,0,end*.188,.009],[side*.015,0,end*.256,.007],
        [side*.012,0,end*.46,.001]],6);
    }
  }
  return root;
}

function saddle(T,mount,mat,mesh,bake){
  const hide=mat(0x512e24),brass=mat(0xc99750);
  brass.metalness=.56;
  // Separate open clips leave room for the fingers at the centre.
  mesh(new T.BoxGeometry(.084,.12,.29),hide,mount,0,.103,0);
  for(const z of [-.106,.106]){
    for(const [m,r] of [[hide,.012],[brass,.005]]){
      const clip=mesh(new T.TorusGeometry(m===hide ? .035 : .045,r,6,16,Math.PI*1.2),m,mount,0,0,z);
      clip.rotation.z=-.1*Math.PI;
    }
  }
  bake(mount);
}

// Upper arm, forearm and positive blade in thorax space. The hand stays
// behind the waist until both tips have cleared the back laterally.
const dock={
  name:'twinDock',support:saddle,roll:0,effort:.36,
  reach:[[-.64,-.74,-.19],[.06,-.45,-.89],[.28,.94,-.2]],
  hold:[[-.39,-.9,-.16],[.71,.18,-.68],[.48,.875,0]],
  lift:[[-.72,-.67,-.24],[-.22,-.1,-.97],[.16,.98,-.1]],
  wide:[[-.9,-.4,-.13],[-.94,-.23,.24],[-.1,.88,.46]]
};
function detector(T,weapon){
  const first=createBladeSweep(T,weapon,heel,tip,0,.085);
  const second=createBladeSweep(T,weapon,-heel,-tip,0,.085);
  let report;
  const positive=(target,strike)=>report(target,strike,1);
  const negative=(target,strike)=>report(target,strike,-1);
  return (action,targets,onHit)=>{
    report=onHit;
    first(action,targets,positive);
    second(action,targets,negative);
    report=null;
  };
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const wave=(u,spin,sign)=>spin ? -Math.cos(Math.PI*2*u) : sign*(2*u-1);
const mix=(a,b,t)=>a+(b-a)*t;
export const twinblade={
  label:'lâmina dupla colossal', model,
  icon:'M9 15 15 9 M6 12 12 18 M12 6 18 12 M8 14 3 18 2 22 6 21 10 16 M14 8 18 3 22 2 21 6 16 10',
  style:{
    id:'twinblade',duration:[.78,.79,1.29,.94],active:[.24,.78],
    storage:{...backSword,draw:1.04,sheathe:1.13,create:(...args)=>createBackMount(...args,dock)},
    detector,pose:createPose,
    shieldTuck:(index,t)=>ease(t/(index===1 ? .14 : .21))*(1-ease((t-.77)/.23))
  }
};

function createPose(T,rig,wrist){
  const {arms,elbows,player,hips,chest}=rig;
  const parent=new T.Quaternion(),angles=new T.Euler();
  let yaw,pitch,bend,roll,flex,guard,load,twist;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      const step=rig.strideTwist;
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      const pulse=Math.sin(time*3.45);
      guard=g;
      yaw=mix(-1.15-.1*run,-.68+.06*sway-.13*(action.shieldCarry||0),g);
      pitch=mix(-.25+.13*step+.24*air,.01+.054*pulse-.08*step,g);
      bend=mix(.58+.18*run+.1*step,.75+.07*sway,g);
      roll=mix(.83+.1*step,.47+.08*sway,g);
      flex=-.29+.063*step;
      const t=action.mode==='attack'?action.progress:0;
      const spin=action.strike===2,diagonal=action.strike===3;
      const sign=action.strike===1?-1:1;
      load=ease(t/.234)*(1-ease((t-.755)/.245));
      // The grip follows a circle around the shoulder. Opposite ends lead
      // on the outward and return passes. Roll is applied to the forearm.
      const phase=ease((t-.226)/.534);
      const drive=wave(phase,spin,sign);
      const pivot=load*wave(ease((t-.132)/.54),spin,sign);
      twist=load*wave(ease((t-.177)/.54),spin,sign);
      const extension=1-drive*drive;
      const rise=diagonal?drive:spin?Math.sin(2*Math.PI*phase):0;
      const dip=g*(.078+.011*pulse-.009*breath)+load*(.081+.042*extension-.044*rise);
      hips.position.y-=dip;
      chest.position.y-=dip;
      hips.position.x+=idle*(.084*pivot+.026*g*sway)-.017*g*transfer;
      hips.position.z+=idle*load*(.116*extension-.025);
      hips.rotation.y+=.28*g+.63*pivot;
      chest.rotation.y+=.34*g+1.07*twist;
      chest.rotation.x+=g*(.144+.032*pulse)+load*(.16+.19*extension-.17*rise);
      chest.rotation.z+=.052*g*sway+.23*twist-.14*rise*load;
      const reverse=action.strike===1;
      const brace=reverse ? 1-ease((t-.24)/.22) : 0;
      yaw=mix(yaw,-.18+1.19*drive-.22*brace,load);
      pitch=mix(pitch,.14+.1*extension+.37*rise+.36*brace,load);
      bend=mix(bend,.66-.42*extension+.08*rise,load);
      const plane=spin ? 1.44+.73*Math.cos(2*Math.PI*phase)
        : diagonal ? .88+.36*drive : 1.51-.09*drive;
      roll=mix(roll,plane,load);
      flex=mix(flex,-.34+.21*sign*(2*ease((t-.34)/.38)-1),load);
    },
    finish(){
      const arm=arms[0];
      parent.identity();
      for(let joint=arm.parent;joint!==player;joint=joint.parent)parent.premultiply(joint.quaternion);
      arm.quaternion.setFromEuler(angles.set(bend-Math.PI/2-pitch,yaw,0,'YXZ')).premultiply(parent.invert());
      elbows[0].rotation.set(-bend,roll,0,'XYZ');
      wrist.rotation.x=flex;
      const free=arms[1].rotation;
      free.x=mix(free.x,-.57,guard)+.73*twist-.19*load;
      free.z+=.31*guard+.77*load;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.48,guard)-.83*load;
    }
  };
}

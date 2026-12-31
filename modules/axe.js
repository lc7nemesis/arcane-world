import { sculpt } from './sculpt.js';
import { backSword, createBackMount } from './storage.js';
import { createBladeSweep } from './sword.js';

const edgeStart=.425, edgeEnd=.885;
export function createAxe(T,parent,mat,mesh){
  const root=new T.Group();
  root.name='axe';
  parent.add(root);
  root.position.set(.004,-.073,.005);
  root.rotation.x=.34;
  root.userData.grip={position:root.position.clone(),rotation:root.quaternion.clone()};
  const steel=mat(0x425267),rim=mat(0xc2d4dd),bronze=mat(0xc28a45);
  steel.metalness=rim.metalness=bronze.metalness=.64;
  const hide=mat(0x40201b),wood=mat(0x90512d),cord=mat(0x995d38);
  const {form,strand}=sculpt(T,mesh);
  function shaft(material,...rings){
    form(root,material,rings.map(([z,r])=>[z,r,r,0]),12).rotation.x=Math.PI/2;
  }
  shaft(wood,[-.15,.023],[.17,.024],[.38,.028],[.62,.034],[.82,.031]);
  shaft(hide,[-.14,.026],[0,.024],[.16,.028]);
  const wrap=[];
  for(let i=0;i<=72;i++){
    const a=i*Math.PI/4;
    wrap.push([.026*Math.cos(a),.026*Math.sin(a),-.137+.004*i,.003]);
  }
  strand(root,cord,wrap,5);
  shaft(steel,[-.178,.018],[-.165,.036],[-.14,.033],[-.13,.026]);
  shaft(steel,[.51,.032],[.61,.043],[.64,.055],[.76,.054],[.79,.04],[.825,.034]);
  for(const z of [-.145,.152,.525,.602,.784]) {
    const r=z>.58?.046:z>.5?.036:.03;
    shaft(bronze,[z,r],[z+.012,r]);
  }
  // Forged cheeks flare into a bearded crescent. The grind has its own
  // normals and both faces share the same curved cutting line.
  const curve=(v,u)=>{v.y+=.042*u*u;};
  form(root,steel,[[-.243,.012,.213,.66],[-.206,.022,.174,.672],
    [-.147,.031,.107,.693],[-.08,.036,.075,.706],[0,.044,.08,.7],
    [.075,.034,.06,.697],[.117,.043,.069,.696]],24,(v,x,u)=>curve(v,u));
  form(root,rim,[[-.275,.002,(edgeEnd-edgeStart)/2,.655],[-.242,.013,.213,.66]],
    24,(v,x,u)=>curve(v,u));
  form(root,rim,[[.115,.044,.069,.696],[.13,.04,.064,.696]],12);
  for(const side of [-1,1]){
    strand(root,bronze,[[side*.041,-.042,.7,.005],[side*.032,-.13,.686,.006],
      [side*.021,-.205,.66,.002]],6);
    for(const z of [.665,.733]){
      mesh(new T.SphereGeometry(.013,8,5),bronze,root,side*.052,0,z);
    }
  }
  return root;
}

function support(T,mount,mat,mesh,bake){
  const leather=mat(0x573123),brass=mat(0xb88344);
  brass.metalness=.56;
  mesh(new T.BoxGeometry(.09,.032,.37),leather,mount,0,.095,.375);
  for(const z of [.26,.49]){
    mesh(new T.BoxGeometry(.077,.098,.064),leather,mount,0,.088,z);
    // Split saddles leave the outside open for a lateral extraction.
    for(const [m,r] of [[leather,.016],[brass,.007]]){
      const band=mesh(new T.TorusGeometry(.044,r,6,16,Math.PI*1.38),m,mount,0,0,z);
      band.rotation.z=-.6;
      if(m===brass)band.scale.set(1.26,1.26,1);
    }
  }
  bake(mount);
}

const harness={
  name:'axeHarness',support,roll:-1.22,effort:1.19,
  reach:[[-.73,.31,.61],[.5,.8,-.33],[.53,-.36,-.76]],
  hold:[[-.49,.865,-.09],[.61,-.35,-.71],[.58,-.815,0]],
  lift:[[-.79,.66,-.16],[.18,.56,-.91],[-.26,-.91,-.16]],
  wide:[[-.94,.19,.28],[-.51,.64,.59],[-.82,.35,.47]]
};
export const warAxe={
  id:'warAxe',duration:[.77,.73,.89,.83],active:[.37,.665],
  storage:{...backSword,draw:.97,sheathe:1.12,
    create:(...args)=>createBackMount(...args,harness)},
  pose:createAxePose,
  detector:(T,model)=>createBladeSweep(T,model,edgeStart,edgeEnd,-.255)
};

// Arm bearings and elevations in actor space. Pelvis leads the shoulders,
// then the hand changes direction while the heavy head is still trailing.
const cuts=[
  {from:-1.23,to:1.45,high:.18,low:.04,roll:-1.54,turn:1,drop:0},
  {from:1.08,to:-1.46,high:.06,low:.23,roll:1.51,turn:-1,drop:0},
  {from:-.37,to:.18,high:1.21,low:-.59,roll:0,turn:.44,drop:1},
  {from:-1.06,to:1.19,high:.89,low:-.47,roll:-.81,turn:1,drop:.78}
];
const mix=(a,b,f)=>a+(b-a)*f;
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

function createAxePose(T,rig,wrist){
  const {arms,elbows,hips,chest,player}=rig;
  const frame=new T.Quaternion(),angles=new T.Euler();
  let yaw,pitch,bend,roll,flex,guard,load,twist,drive;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      const t=action.mode==='attack'?action.progress:0;
      const cut=cuts[action.strike] ?? cuts[0];
      const step=rig.strideTwist,pulse=Math.sin(3.45*time+.8);
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      const shield=action.shieldCarry || 0;
      guard=g;
      load=ease(t/.32)*(1-ease((t-.69)/.31));
      const swing=ease((t-.315)/.39);
      const reach=Math.sin(Math.PI*swing);
      const pivot=load*cut.turn*(2*ease((t-.21)/.38)-1);
      twist=load*cut.turn*(2*ease((t-.263)/.405)-1);
      drive=load*ease((t-.32)/.29);
      const sink=g*(.082+.012*pulse-.009*breath)+.07*load+.065*drive;
      hips.position.y-=sink;
      chest.position.y-=sink;
      hips.position.x+=(.4+.6*idle)*(.086*pivot-.032*load)+g*(.023*sway-.017*transfer);
      hips.position.z+=idle*(.142*drive-.049*load);
      hips.rotation.y+=.26*g+.61*pivot;
      chest.rotation.y+=.37*g+1.04*twist;
      chest.rotation.x+=g*(.165+.034*pulse)+.12*load+.23*drive+cut.drop*(.53*drive-.24*load);
      chest.rotation.z+=.061*g*sway+.24*twist-.12*cut.drop*load;

      yaw=mix(-.49-.15*run,-.13-.19*shield+.06*sway,g);
      pitch=mix(-.77+.14*step+.27*air,-.09+.05*pulse-.064*step,g);
      bend=mix(.64+.29*run+.14*step,1.29+.085*sway,g);
      roll=mix(-.56,-.39,g);
      flex=mix(.65,.21,g);
      yaw=mix(yaw,mix(cut.from,cut.to,swing),load);
      pitch=mix(pitch,mix(cut.high,cut.low,swing)+.11*reach,load);
      bend=mix(bend,1.14-.88*reach-.31*swing,load);
      roll=mix(roll,cut.roll,load);
      flex=mix(flex,.31+.68*ease((t-.405)/.25)-.23*ease((t-.68)/.18),load);
    },
    finish(){
      const arm=arms[0];
      frame.identity();
      for(let joint=arm.parent;joint!==player;joint=joint.parent)frame.premultiply(joint.quaternion);
      arm.quaternion.setFromEuler(angles.set(bend-Math.PI/2-pitch,yaw,0,'YXZ')).premultiply(frame.invert());
      elbows[0].rotation.set(-bend,roll,0,'XYZ');
      wrist.rotation.x=flex;
      const free=arms[1].rotation;
      free.x=mix(free.x,-.64,guard)+.81*twist-.32*load;
      free.z+=.32*guard+.72*load+.16*drive;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.38,guard)-.78*load;
    }
  };
}

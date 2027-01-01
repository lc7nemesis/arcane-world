import { sculpt } from './sculpt.js';
import { forgeBlade, createBladeSweep } from './sword.js';
import { createBackMount, backSword } from './storage.js';

// Local dimensions relative to the centre of the leather grip.
// Each point uses the same blade limits for forging and swept contacts.
const butt=-.985;
const points=[
  {id:'centre',y:0,heel:.91,tip:1.475,width:.085},
  {id:'left',y:-.211,heel:.88,tip:1.314,width:.068},
  {id:'right',y:.211,heel:.88,tip:1.314,width:.068}
];

function model(T,parent,mat,mesh){
  const root=new T.Group();
  parent.add(root);
  root.name='trident';
  root.position.set(.004,-.073,.005);
  root.rotation.x=.34;
  root.userData.grip={position:root.position.clone(),rotation:root.quaternion.clone()};
  const {form,strand}=sculpt(T,mesh);
  const steel=mat(0x738499),iron=mat(0x334155),brass=mat(0xc59754);
  steel.metalness=iron.metalness=brass.metalness=.63;
  const shaft=(material,rings)=>form(root,material,rings.map(([z,r])=>[z,r,r,0]),12).rotation.x=Math.PI/2;
  shaft(mat(0x613521),[[-.91,.033],[-.55,.028],[0,.024],[.52,.03],[.81,.038]]);
  shaft(iron,[[butt,.009],[-.936,.047],[-.892,.043],[-.772,.031]]);
  shaft(mat(0x38211a),[[-.25,.03],[0,.025],[.25,.03]]);
  const wrap=[];
  for(let i=0;i<=84;i++){
    const a=i*Math.PI/3,r=.026+.005*Math.abs(i/42-1);
    wrap.push([r*Math.cos(a),r*Math.sin(a),-.231+i*.0055,.003]);
  }
  strand(root,mat(0x996043),wrap,4);
  shaft(iron,[[.574,.033],[.69,.045],[.767,.065],[.856,.057],[.971,.044]]);
  for(const [z,r] of [[-.91,.047],[-.255,.033],[.233,.033],[.61,.039],[.745,.065],[.877,.058]]){
    shaft(brass,[[z,r],[z+.021,r]]);
  }
  for(const side of [-1,1]){
    strand(root,iron,[[0,0,.77,.052],[0,.113*side,.812,.04],
      [0,.194*side,.827,.039],[0,.211*side,.925,.033]],10);
    strand(root,brass,[[0,.026*side,.727,.012],[0,.136*side,.78,.01],
      [0,.217*side,.799,.009],[0,.241*side,.892,.006]],6);
  }
  for(const {y,heel,tip,width} of points){
    const length=tip-heel;
    const blade=forgeBlade(T,root,mesh,steel,[
      [heel,width*.54,.024],[heel+.135*length,width,.027],
      [heel+.29*length,width*.8,.022],[heel+.53*length,width*.88,.019],
      [heel+.77*length,width*.55,.014],[tip,.0004,.0003]
    ]);
    blade.rotation.z=Math.PI/2;
    blade.position.y=y;
    for(const face of [-1,1]){
      strand(root,brass,[[face*.024,y,heel,.011],[face*.017,y,heel+.1,.006],
        [face*.012,y,heel+length*.52,.001]],6);
    }
  }
  return root;
}

function cradle(T,mount,mat,mesh,bake){
  const hide=mat(0x543125),trim=mat(0xbd8e49);
  trim.metalness=.55;
  mesh(new T.BoxGeometry(.096,.046,.52),hide,mount,0,.082,0);
  for(const z of [-.201,.201]){
    mesh(new T.BoxGeometry(.085,.16,.08),hide,mount,0,.129,z);
    for(const [m,r,t] of [[hide,.045,.016],[trim,.06,.006]]){
      const clip=mesh(new T.TorusGeometry(r,t,6,16,Math.PI*1.32),m,mount,0,0,z);
      clip.rotation.z=-.16*Math.PI;
    }
  }
  bake(mount);
}
const rack={
  name:'tridentRack',support:cradle,roll:2.23,effort:.41,
  reach:[[-.68,-.71,-.17],[.17,-.27,-.95],[-.37,.91,-.18]],
  hold:[[-.32,-.9,-.29],[.77,.19,-.65],[-.405,.914,.022]],
  lift:[[-.82,-.51,-.26],[-.21,.09,-.97],[-.63,.76,-.15]],
  wide:[[-.95,-.21,-.19],[-.64,-.09,.76],[-.34,.83,.44]]
};

// Each tine keeps its own previous endpoints. A shared per-attack set
// coalesces simultaneous and consecutive hits on the same actor.
function detector(T,weapon){
  const seen=new Set();
  let sequence,report;
  const probes=points.map(({id,y,heel,tip,width})=>{
    const sweep=createBladeSweep(T,weapon,heel,tip,y,width*.79);
    function contact(target,strike){
      if(seen.has(target))return;
      seen.add(target);
      report(target,strike,id);
    }
    return (action,targets)=>sweep(action,targets,contact);
  });
  return (action,targets,onHit)=>{
    if(action.sequence!==sequence || action.mode!=='attack'){
      seen.clear();
      sequence=action.sequence;
    }
    if(action.mode!=='attack')return;
    report=onHit;
    for(const probe of probes)probe(action,targets);
    report=null;
  };
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
export const trident={
  label:'tridente colossal',model,
  icon:'M12 22V2M9 6l3-4 3 4M4 5v5q0 5 8 5t8-5V5M2 8l2-3 2 3M18 8l2-3 2 3',
  style:{
    id:'trident',reach:points[0].tip,duration:[.79,.86,.99,1.07],active:[.35,.693],
    storage:{...backSword,draw:1.08,sheathe:1.21,create:(...args)=>createBackMount(...args,rack)},
    detector,pose:createPose,
    shieldTuck:(i,t)=>ease(t/.235)*(1-ease((t-.72)/.28))*(i===2 ? 1 : .64)
  }
};

function createPose(T,rig,wrist){
  const {arms,elbows,hips,chest,player}=rig;
  const frame=new T.Quaternion(),angles=new T.Euler();
  let yaw,pitch,bend,roll,flex,g,load,turn,drive;
  return {
    prepare(action,guard,idle,sway,breath,transfer,run,time){
      g=guard;
      const step=rig.strideTwist,pulse=Math.sin(time*3.45+.47);
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      yaw=mix(-1.06-.14*run,-.72-.06*(action.shieldCarry||0)+.043*sway,g);
      pitch=mix(-.21+.09*step+.26*air,-.055+.036*pulse-.05*step,g);
      bend=mix(.62+.16*run+.11*step,.96+.074*sway,g);
      roll=mix(.92+.09*step,1.43+.044*sway,g);
      flex=mix(.59+.07*step,.54,g);
      const t=action.mode==='attack'?action.progress:0;
      const high=action.strike===1,sweep=action.strike===2,deep=action.strike===3;
      // Load on the rear foot, push through the pelvis, then release the
      // elbow. The long shaft decelerates after the shoulders start braking.
      const wind=deep ? .35 : .289;
      load=ease(t/wind)*(1-ease((t-.701)/.299));
      const pivot=load*ease((t-wind+.108)/.31);
      drive=load*ease((t-wind+.062)/.319);
      const extension=ease((t-wind)/.314)*(1-ease((t-.65)/.31));
      turn=(sweep ? 1.95 : 1.24)*drive-(sweep ? .98 : .57)*load;
      const sink=g*(.078+.012*pulse-.009*breath)+load*(high ? .147 : .078)
        +drive*(deep ? .08 : high ? -.105 : .02);
      hips.position.y-=sink;
      chest.position.y-=sink;
      hips.position.z+=idle*((deep ? .263 : .153)*pivot-.07*load);
      hips.position.x+=g*(.025*sway-.016*transfer)+(.52+.48*idle)*(.099*pivot-.055*load);
      hips.rotation.y+=.26*g+(sweep ? .63 : .45)*(2*pivot-load);
      chest.rotation.y+=.36*g+turn;
      chest.rotation.x+=g*(.139+.035*pulse)+.076*load+drive*(deep ? .48 : high ? -.162 : .218);
      chest.rotation.z+=.055*g*sway+.16*turn-.084*drive;
      if(!load)return;
      if(sweep){
        const arc=ease((t-.29)/.419);
        // Retract the shoulder before pronating back to the forward guard.
        const returnArm=ease((t-.677)/.174);
        yaw=mix(yaw,-1.28+2.38*arc-1.59*returnArm,load);
        pitch=mix(pitch,.22+.33*arc+.112*Math.sin(Math.PI*arc),load);
        bend=mix(bend,.87-.58*Math.sin(Math.PI*arc),load);
        roll=mix(roll,-1.19-.68*arc,ease(t/.287)*(1-ease((t-.764)/.236)));
        flex=mix(flex,-.17+.183*arc,load);
      }else{
        yaw=mix(yaw,-.93,load)+extension*(deep ? .695 : .69);
        pitch=mix(pitch,high ? -.41 : -.103,load)+extension*(high ? .82 : deep ? .068 : .152);
        bend=mix(bend,deep ? 1.63 : 1.37,load)-extension*(deep ? 1.48 : 1.16);
        roll=mix(roll,high ? 1.81 : 1.43,load)-extension*(high ? .53 : -.08);
        flex=mix(flex,.482,load)+.28*extension;
      }
    },
    finish(){
      const arm=arms[0];
      frame.identity();
      for(let node=arm.parent;node!==player;node=node.parent)frame.premultiply(node.quaternion);
      arm.quaternion.setFromEuler(angles.set(bend-Math.PI/2-pitch,yaw,0,'YXZ')).premultiply(frame.invert());
      elbows[0].rotation.set(-bend,roll,0,'XYZ');
      wrist.rotation.x=flex;
      const free=arms[1].rotation;
      free.x=mix(free.x,-.57,g)+.75*turn-.2*load;
      free.z+=.31*g+.62*load+.18*drive;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.42,g)-.78*load;
    }
  };
}

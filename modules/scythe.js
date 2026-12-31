import { sculpt } from './sculpt.js';
import { createBackMount, backSword } from './storage.js';
import { createBladeSweep } from './sword.js';

// Distance from socket, inner cutting edge, spine and half-thickness.
// Both the bevels and contact segments follow this single profile.
const sections=[
  [0,.868,1.096,.045],[.095,.849,1.132,.042],[.205,.86,1.155,.038],
  [.33,.858,1.154,.034],[.455,.832,1.123,.031],[.57,.783,1.064,.027],
  [.68,.711,.972,.023],[.774,.619,.853,.018],[.855,.512,.693,.012],
  [.925,.348,.48,.006],[.954,.232,.233,.0004]
];

function forge(T,root,mesh,metal){
  const points=[],colors=[],indices=[];
  // Section runs from the keen edge, through the hollow, over the spine
  // and back down the reverse cheek. Duplicate ridges for hard normals.
  const facets=[[0,0,3.6],[.16,.62,2.5],[.21,.76,1.1],[.57,1,.84],
    [.68,.72,.42],[.79,1,.92],[.95,.91,1.14],[1,0,1.9]];
  for(const face of [-1,1])for(let j=1;j<facets.length;j++){
    for(let i=0;i<sections.length;i++){
      const [d,edge,back,r]=sections[i],k=points.length/3;
      for(let m=j-1;m<=j;m++){
        const [u,x,shade]=facets[m];
        points.push(face*r*x,-d,edge+u*(back-edge));
        colors.push(metal.color.r*shade,metal.color.g*shade,metal.color.b*shade);
      }
      if(i)indices.push(...(face>0?[k-2,k-1,k,k,k-1,k+1]:[k-2,k,k-1,k,k+1,k-1]));
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(geo,metal,root,0,0,0);
}

function model(T,parent,mat,mesh){
  const root=new T.Group();
  parent.add(root);
  root.name='scythe';
  root.position.set(.004,-.073,.005);
  root.rotation.x=.34;
  root.userData.grip={position:root.position.clone(),rotation:root.quaternion.clone()};
  const {form,strand}=sculpt(T,mesh);
  const steel=mat(0x536479),iron=mat(0x303b50),bronze=mat(0xc28c4b);
  steel.metalness=iron.metalness=bronze.metalness=.64;
  const shaft=(m,rings)=>form(root,m,rings.map(([z,r])=>[z,r,r,0]),12).rotation.x=Math.PI/2;
  shaft(mat(0x603521),[[-.815,.03],[-.54,.025],[0,.022],[.48,.026],[.89,.035]]);
  shaft(mat(0x351f1b),[[-.235,.029],[0,.024],[.235,.029]]);
  const cord=[];
  for(let i=0;i<=80;i++){
    const a=i*Math.PI/3,r=.025+.005*Math.abs(i/40-1);
    cord.push([r*Math.cos(a),r*Math.sin(a),-.224+.0056*i,.003]);
  }
  strand(root,mat(0x975937),cord,4);
  shaft(iron,[[-.865,.007],[-.82,.043],[-.784,.038],[-.7,.028]]);
  shaft(iron,[[.656,.031],[.79,.044],[.865,.059],[1.09,.058],[1.135,.012]]);
  for(const [z,r] of [[-.8,.043],[-.24,.032],[.22,.032],[.68,.036],[.845,.058],[1.07,.062]]){
    shaft(bronze,[[z,r],[z+.018,r]]);
  }
  forge(T,root,mesh,steel);
  for(const side of [-1,1]){
    strand(root,bronze,sections.slice(0,8).map(([d,e,b,r],i)=>
      [side*r*.79,-d,e+.68*(b-e),.006-i*.0006]),6);
    for(const z of [.916,1.015])mesh(new T.SphereGeometry(.014,8,5),bronze,root,.057*side,0,z);
  }
  return root;
}

function support(T,mount,mat,mesh,bake){
  const hide=mat(0x49251b),trim=mat(0xb07b43);
  trim.metalness=.53;
  mesh(new T.BoxGeometry(.098,.05,.48),hide,mount,0,.076,0);
  for(const z of [-.188,.188]){
    mesh(new T.BoxGeometry(.076,.148,.074),hide,mount,0,.124,z);
    for(const [material,r,t] of [[hide,.044,.015],[trim,.058,.006]]){
      const jaw=mesh(new T.TorusGeometry(r,t,6,16,Math.PI*1.32),material,mount,0,0,z);
      jaw.rotation.z=-.16*Math.PI;
    }
  }
  bake(mount);
}
const harness={
  name:'scytheRack',support,roll:2.24,effort:.45,
  reach:[[-.69,-.7,-.15],[.13,-.31,-.95],[-.31,.93,-.2]],
  hold:[[-.34,-.89,-.28],[.76,.14,-.65],[-.46,.89,-.025]],
  lift:[[-.8,-.52,-.29],[-.12,.02,-.99],[-.58,.81,-.08]],
  wide:[[-.96,-.25,-.1],[-.72,-.22,.58],[-.13,.94,.31]]
};

function detector(T,weapon){
  const sweeps=sections.slice(1).map(([d,z],i)=>{
    const [previous,start]=sections[i];
    return createBladeSweep(T,weapon,start,z,-previous,.034,-d);
  });
  const seen=new Set();
  let sequence,notify;
  function contact(target,strike){
    if(seen.has(target))return;
    seen.add(target);
    notify(target,strike);
  }
  return (action,targets,onHit)=>{
    if(sequence!==action.sequence || action.mode!=='attack'){
      seen.clear();
      sequence=action.sequence;
    }
    if(action.mode!=='attack')return;
    notify=onHit;
    for(const sweep of sweeps)sweep(action,targets,contact);
    notify=null;
  };
}

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
export const scythe={
  label:'foice de guerra colossal',model,
  icon:'M4 22 15 4M11 3Q21 3 22 16Q18 9 10 8Z',
  style:{
    id:'scythe',duration:[.91,.88,1.12,.98],active:[.322,.758],
    storage:{...backSword,draw:1.09,sheathe:1.19,create:(...args)=>createBackMount(...args,harness)},
    pose:createPose,detector,
    shieldTuck:(i,t)=>ease(t/.166)*(1-ease((t-.79)/.21))
  }
};

// Authored bearings, elevation, elbow bend, roll and wrist flexion at
// windup, interception and braking. The hook passes the hand during braking.
const hooks=[
  [[-1.38,.23,.95,-1.08,-.17],[.22,.32,.28,-1.79,-.24],[.98,.49,.69,-1.81,-.16]],
  [[.94,.46,1.02,1.24,-.09],[-.31,.16,.29,1.48,.26],[-1.57,.12,.68,1.18,.45]],
  [[-1.07,1.02,1.13,-.42,-.14],[-.36,.37,.32,-.68,.18],[.46,-.29,.28,-.49,.32]],
  [[-1.45,-.32,.66,-.91,.34],[-.48,.09,.27,-1.06,.16],[.78,.85,1.02,-.74,-.13]]
];

function createPose(T,rig,wrist){
  const {arms,elbows,player,chest,hips}=rig;
  const local=new T.Quaternion(),angles=new T.Euler(),pose=new Float64Array(5);
  let guard,load,twist,pull;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      guard=g;
      const step=rig.strideTwist,rock=Math.sin(time*3.45+.43);
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      pose[0]=mix(-1.12-.09*run,-.71-.13*(action.shieldCarry||0)+.065*sway,g);
      pose[1]=mix(-.18+.095*step+.24*air,.04+.044*rock-.07*step,g);
      pose[2]=mix(.67+.13*step+.17*run,.91+.08*sway,g);
      pose[3]=mix(-.51+.1*step,-.36+.09*sway,g);
      pose[4]=mix(.08+.073*step,-.08,g);
      const i=action.strike,t=action.mode==='attack'?action.progress:0;
      const down=i===2,up=i===3,side=i===1?-1:1;
      load=ease(t/.287)*(1-ease((t-.753)/.247));
      pull=down?load*ease((t-.566)/.193):0;
      const pivot=side*load*(2*ease((t-.19)/.411)-1);
      twist=side*load*(2*ease((t-.247)/.417)-1)-.48*pull;
      const cast=load*ease((t-.278)/.325);
      const bow=down ? .32*cast-.19*load : up ? .23*load-.53*cast : 0;
      const sink=g*(.083+.014*rock-.01*breath)+.084*load+.038*cast+.16*bow-.05*pull;
      hips.position.y-=sink;
      chest.position.y-=sink;
      hips.position.x+=g*(.032*sway-.018*transfer)+(.47+.53*idle)*(.092*pivot-.048*pull);
      hips.position.z+=idle*(.161*cast-.063*load-.167*pull);
      hips.rotation.y+=.28*g+.65*pivot-.37*pull;
      chest.rotation.y+=.38*g+1.09*twist;
      chest.rotation.x+=g*(.15+.043*rock)+.134*load+.205*cast+bow-.39*pull;
      chest.rotation.z+=.059*g*sway+.257*twist-.14*pull;
      if(!load)return;
      const [start,through,stop]=hooks[i];
      for(let j=0;j<5;j++){
        const u=ease((t-.282-(j>=3 ? .052 : 0))/(down ? .294 : .403));
        const middle=2*through[j]-.5*(start[j]+stop[j]);
        pose[j]=mix(pose[j],mix(mix(start[j],middle,u),mix(middle,stop[j],u),u),load);
      }
      // Reel the curved edge back with the elbow and pelvis together.
      pose[0]-=.72*pull;
      pose[1]+=.41*pull;
      pose[2]+=1.02*pull;
      pose[4]-=.46*pull;
    },
    finish(){
      const arm=arms[0];
      local.identity();
      for(let node=arm.parent;node!==player;node=node.parent)local.premultiply(node.quaternion);
      arm.quaternion.setFromEuler(angles.set(pose[2]-Math.PI/2-pose[1],pose[0],0,'YXZ')).premultiply(local.invert());
      elbows[0].rotation.set(-pose[2],pose[3],0,'XYZ');
      wrist.rotation.x=pose[4];
      const free=arms[1].rotation;
      free.x=mix(free.x,-.61,guard)+.76*twist-.34*load+.44*pull;
      free.z+=.33*guard+.8*load;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.39,guard)-.81*load;
    }
  };
}

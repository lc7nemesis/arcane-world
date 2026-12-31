import { createSword, createBladeSweep } from './sword.js';
import { backSword, createBackMount } from './storage.js';

const heel=.132,tip=1.465;
const profile={
  id:'colossal',
  // 1.64 from pommel to point, with a broad ricasso and a long taper.
  rings:[[heel,.077,.02],[.224,.103,.022],[.29,.091,.019],
    [.36,.096,.018],[1.08,.077,.014],[1.31,.052,.011],[tip,.0004,.0002]],
  guard(root,iron,gold,lathe,strand){
    lathe(iron,[[.103,.041],[.143,.056],[.182,.036]],8);
    lathe(gold,[[.143,.057],[.154,.052]],8);
    for(const sign of [-1,1]){
      strand(root,iron,[[0,0,.122,.039],[sign*.105,0,.12,.031],
        [sign*.193,0,.15,.023],[sign*.237,0,.205,.004]],8);
      strand(root,gold,[[sign*.036,0,.101,.012],[sign*.13,0,.098,.009],
        [sign*.206,0,.138,.012],[sign*.24,0,.205,.002]],6);
      // Raised central ridge on both faces of the forte.
      strand(root,gold,[[0,sign*.038,.16,.016],[0,sign*.014,.235,.009],
        [0,sign*.011,.49,.001]],6);
    }
  }
};

function support(T,mount,mat,mesh,bake){
  const hide=mat(0x4b2820),trim=mat(0xba8749);
  trim.metalness=.55;
  const panel=(m,x,y,z,w,h,d)=>mesh(new T.BoxGeometry(w,h,d),m,mount,x,y,z);
  // Open-backed cradle. The blade lifts clear without sliding its entire
  // length through a closed scabbard.
  panel(hide,0,.057,.504,.2,.042,.64);
  for(const z of [.29,.68]){
    panel(hide,0,.148,z,.106,.16,.082);
    for(const sign of [-1,1]){
      panel(hide,sign*.108,.017,z,.024,.109,.094);
      panel(trim,sign*.108,.017,z,.028,.113,.019);
    }
    panel(trim,0,.03,z,.204,.012,.019);
  }
  bake(mount);
}
const cradle={
  name:'colossalCradle',roll:Math.PI/2,effort:.58,support,
  reach:[[-.71,.48,.58],[.52,.76,-.39],[.54,-.3,-.78]],
  hold:[[-.56,.82,-.09],[.47,-.19,-.86],[.43,-.9,-.05]],
  lift:[[-.73,.68,-.18],[.06,.45,-.91],[-.47,-.83,-.3]],
  wide:[[-.93,.32,.19],[-.48,.78,.42],[-.89,.44,.14]]
};

export const colossal={
  label:'espada colossal',
  model:(T,parent,mat,mesh)=>createSword(T,parent,mat,mesh,profile),
  style:{
    id:profile.id,duration:[.86,.81,.96,.91],active:[.355,.69],
    storage:{...backSword,draw:1.06,sheathe:1.17,create:(...args)=>createBackMount(...args,cradle)},
    shieldTuck(index,t){
      if(index===1)return smooth(t/.18)*(1-smooth((t-.35)/.18));
      if(index===3)return .52*smooth(t/.34)*(1-smooth((t-.47)/.22));
      return 0;
    },
    detector:(T,model)=>createBladeSweep(T,model,heel,tip,0,.095),
    pose:createColossalPose
  }
};

// Actor-space windup, crossing and follow-through. Each key specifies
// bearing, elevation, elbow bend, forearm roll and wrist flexion.
const arcs=[
  [[-1.53,.26,1.02,-1.24,.4],[.02,.05,.26,-1.55,.97],[1.52,-.03,.76,-1.64,1.32]],
  [[1.16,.54,1.13,1.32,.55],[-.08,.13,.31,1.58,1.04],[-1.64,.32,.82,1.36,1.29]],
  [[-.29,1.28,1.21,-.19,.28],[-.03,.32,.34,0,.76],[.12,-.475,.48,.09,1.15]],
  [[-1.38,-.42,.63,-.92,1.18],[-.12,.18,.31,-1.09,1.03],[1.15,1.04,1.08,-.68,.72]]
];
const mix=(a,b,f)=>a+(b-a)*f;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function createColossalPose(T,rig,wrist){
  const {arms,elbows,hips,chest,player}=rig;
  const frame=new T.Quaternion(),angles=new T.Euler(),pose=new Float64Array(5);
  let guard,weight,turn,step;
  return {
    prepare(action,g,idle,sway,breath,transfer,run,time){
      guard=g;
      step=rig.strideTwist;
      const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
      const shield=action.shieldCarry || 0;
      const pulse=Math.sin(time*3.45+.35);
      // Keep the point outside the right knee at speed and above the road.
      pose[0]=mix(-.53-.2*run-.15*air,-.17-.22*shield+.045*sway,g);
      pose[1]=mix(-.68+.13*step+.24*air,-.19+.052*pulse-.06*step,g);
      pose[2]=mix(.58+.32*run+.15*step,1.24+.09*sway,g);
      pose[3]=mix(-.61,-.26,g);
      pose[4]=mix(.61,.29,g);

      const t=action.mode==='attack'?action.progress:0;
      const index=action.strike;
      const side=index===1?-1:index===2 ? .39 : 1;
      const down=index===2,up=index===3;
      weight=smooth(t/.31)*(1-smooth((t-.699)/.301));
      const hipsLead=weight*(2*smooth((t-.21)/.402)-1);
      turn=side*weight*(2*smooth((t-.27)/.408)-1);
      const thrust=weight*smooth((t-.302)/.283);
      const lift=up?thrust:down?weight-thrust:0;
      const dip=g*(.079+.011*pulse-.008*breath)+weight*(up ? .143 : .074)+
        (down ? .082 : .029)*thrust-.107*lift;
      hips.position.y-=dip;
      chest.position.y-=dip;
      hips.position.x+=(.36+.64*idle)*(.094*side*hipsLead-.031*weight)+g*(.028*sway-.019*transfer);
      hips.position.z+=idle*(.15*thrust-.059*weight);
      hips.rotation.y+=.31*g+.66*side*hipsLead;
      chest.rotation.y+=.41*g+1.09*turn;
      chest.rotation.x+=g*(.162+.032*pulse)+weight*(up ? .35 : .12)+(down ? .46 : .21)*thrust-.63*lift;
      chest.rotation.z+=.046*g*sway+.23*turn+(up ? .12 : -.07)*weight;
      if(!weight)return;
      // Quadratic through the crossing key, with delayed wrist release.
      const [a,b,c]=arcs[index];
      for(let i=0;i<5;i++){
        const u=smooth((t-.309-(i===4 ? .052 : 0))/.381);
        const mid=2*b[i]-.5*(a[i]+c[i]);
        pose[i]=mix(pose[i],mix(mix(a[i],mid,u),mix(mid,c[i],u),u),weight);
      }
    },
    finish(){
      const arm=arms[0];
      frame.identity();
      for(let node=arm.parent;node!==player;node=node.parent)frame.premultiply(node.quaternion);
      arm.quaternion.setFromEuler(angles.set(pose[2]-Math.PI/2-pose[1],pose[0],0,'YXZ')).premultiply(frame.invert());
      elbows[0].rotation.set(-pose[2],pose[3],0,'XYZ');
      wrist.rotation.x=pose[4];
      const free=arms[1].rotation;
      free.x=mix(free.x,-.69+.1*step,guard)+.86*turn-.28*weight;
      free.z+=.28*guard+.84*weight;
      elbows[1].rotation.x=mix(elbows[1].rotation.x,-1.41,guard)-.91*weight;
    }
  };
}

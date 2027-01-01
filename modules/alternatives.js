// Each row defines seconds, active interval and three arm poses (load,
// crossing, follow-through). Angles in player space: azimuth, elevation,
// elbow bend, forearm roll and wrist flexion. Local -X is the right hand.
const keys=['L1','R1','L2','R2'];
const paths={
  unarmed:[
    [.71,.38,.65,[-.91,.66,1.48,-.6,0],[.12,.02,.27,-.88,0],[.64,-.48,.76,-1,0]],
    [.32,.25,.53,[-.27,.14,1.65,-.21,0],[.20,.08,.16,-.64,0],[.32,.1,.62,-.81,0]],
    [.94,.39,.75,[-1.04,-.3,1.23,-.9,0],[.45,.09,.22,-1.3,0],[1.24,.34,.77,-1,0]],
    [.58,.32,.62,[-.39,-.86,1.32,.17,0],[.19,.05,.57,.26,0],[.46,1.03,1.46,.39,0]]
  ],
  sword:[
    [.87,.4,.68,[-.94,1.15,1.12,-.58,.21],[.04,.13,.25,-.76,.74],[.96,-.41,.61,-.96,1.14]],
    [.44,.24,.56,[-.54,.15,1.24,-1,.31],[.08,-.09,.16,-1.51,.85],[.49,-.04,.53,-1.68,.93]],
    [1.01,.36,.73,[-1.4,.52,.89,-1.27,.44],[.38,.02,.19,-1.53,.87],[1.23,-.17,.56,-1.71,1.03]],
    [.74,.33,.67,[-.85,-.67,.82,-.68,.95],[.07,.01,.26,-.67,.88],[.84,.99,1.03,-.46,.44]]
  ],
  axe:[
    [1.03,.41,.7,[-.64,1.32,1.36,-.23,.24],[-.08,.22,.31,-.35,.82],[.58,-.56,.34,-.41,1.22]],
    [.54,.26,.55,[-.97,.38,.95,-1.09,.37],[.02,.09,.33,-1.33,.91],[.68,-.04,.96,-1.45,.68]],
    [1.12,.39,.76,[-1.45,.12,1.22,-1.64,.25],[.31,.25,.25,-1.58,.91],[1.2,.45,.94,-1.27,1.18]],
    [.82,.34,.68,[-1.19,-.45,1,-1.12,.94],[-.15,.18,.28,-1.04,1.09],[.54,1.09,.84,-.82,.72]]
  ],
  colossal:[
    [1.16,.43,.72,[-1.16,1.13,1.33,-.69,.36],[.08,.24,.29,-.8,.93],[1.08,-.31,.57,-.95,1.22]],
    [.63,.28,.57,[-.76,.47,1.17,-1.4,.42],[.05,.14,.31,-1.64,.9],[.8,.02,.69,-1.52,1.13]],
    [1.26,.4,.78,[-1.55,.41,1.16,-1.32,.53],[.29,.16,.25,-1.54,1.02],[1.45,-.08,.88,-1.68,1.29]],
    [.99,.36,.69,[-.69,-.49,.9,-.36,1.13],[-.09,.11,.21,-.4,1.01],[.34,1.18,.93,-.21,.6]]
  ],
  twinblade:[
    [1.02,.4,.69,[-1.21,.86,.85,.65,-.46],[-.12,.21,.26,1.04,-.23],[.65,-.3,.61,1.35,-.05]],
    [.48,.23,.54,[-.94,-.16,.84,1.24,-.49],[-.11,.16,.23,1.66,-.28],[.52,.28,.57,1.85,-.18]],
    [1.14,.31,.77,[-1.34,.38,.75,1.83,-.54],[.24,.23,.24,1.34,-.26],[1.04,.51,.68,.86,-.11]],
    [.87,.31,.66,[-1.17,-.38,.72,.72,-.47],[-.25,.14,.28,.92,-.25],[.69,.91,.72,1.43,-.13]]
  ],
  scythe:[
    [1.21,.42,.75,[-1.21,1.04,1.04,-.74,-.2],[-.32,.41,.23,-1.09,.14],[.62,-.22,1.15,-1.36,-.18]],
    [.66,.26,.58,[-1.12,.48,.87,-1.27,-.12],[-.15,.29,.32,-1.62,.05],[.36,.12,1.07,-1.83,-.19]],
    [1.28,.36,.78,[-1.51,.19,.93,-1.28,-.19],[.14,.34,.31,-1.71,.07],[1.03,.52,.89,-1.89,-.18]],
    [1.04,.36,.71,[-1.24,-.36,.99,-.89,.18],[.2,-.07,.27,-1.09,.19],[.79,.95,1.14,-1.18,-.26]]
  ],
  trident:[
    [1.14,.42,.71,[-.82,.98,1.27,-.49,-.19],[-.17,.25,.24,-.67,.08],[.43,-.31,.52,-.78,.26]],
    [.51,.25,.56,[-.65,-.09,1.48,1.29,.47],[-.21,.03,.14,1.54,.77],[-.16,.06,.77,1.61,.58]],
    [1.18,.38,.75,[-1.43,.32,.91,-1.28,-.18],[.26,.37,.22,-1.59,-.04],[1.16,.17,.71,-1.79,.13]],
    [.93,.35,.67,[-.74,-.49,1.17,1.57,.46],[-.22,.07,.19,1.38,.72],[.16,.81,.64,1.09,.51]]
  ]
};
for(const [item,rows] of Object.entries(paths)){
  paths[item]=rows.map(([duration,open,close,start,mid,end],index)=>({
    key:keys[index],index,duration,active:[open,close],start,mid,end,
    impulse:[1.33,.72,1.14,1.06][index],
    type:item==='unarmed'?'contusão':item==='trident'&&(index===1||index===3)?'perfuração':'corte'
  }));
}
export function alternative(item,key){
  return paths[item||'unarmed']?.[keys.indexOf(key)];
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function createAlternativePose(T,rig,wrist){
  const {hips,chest,head,arms,elbows,player}=rig;
  const parent=new T.Quaternion(),goal=new T.Quaternion(),angles=new T.Euler();
  const pose=new Float64Array(5);
  let load,drive,turn,spin;
  return {
    // Transfer weight before the gait solver places the feet.
    prepare(action,idle){
      const {index,active,start,mid,end,impulse}=action.variant;
      const t=action.progress,heavy=index===0,quick=index===1,rising=index===3;
      const begin=active[0]-.09,stop=active[1]+.045;
      load=ease(t/begin)*(1-ease((t-stop)/(1-stop)));
      const u=ease((t-begin)/(stop-begin));
      drive=4*u*(1-u)*load;
      turn=load*(2*ease((t-begin+.064)/(stop-begin))-1);
      spin=index===2?ease((t-.16)/.51):0;
      const dip=load*(rising?.145*(1-u):heavy?.066+.062*u:quick?.036:.085);
      const shift=idle*impulse*(.063*turn-.026*drive);
      hips.position.x+=shift;
      hips.position.z+=idle*impulse*(.135*drive-.039*load);
      hips.position.y-=dip;
      chest.position.y-=dip;
      hips.rotation.y+=turn*(quick?.31:.56);
      chest.rotation.y+=load*(2*ease((t-begin+.028)/(stop-begin))-1)*(quick?.6:.99);
      chest.rotation.x+=load*(rising?.38-.56*u:heavy?-.14+.64*u:.15)+drive*.16;
      chest.rotation.z+=.17*turn-.09*drive;
      head.rotation.y-=.51*turn;
      head.rotation.x-=chest.rotation.x*.41*load;
      // The hand leads the edge. A quadratic through the impact key keeps
      // velocity continuous, with delayed forearm and wrist rotation.
      for(let i=0;i<5;i++){
        const v=i<3?u:ease((t-begin-.024)/(stop-begin));
        pose[i]=start[i]*(1-v)*(1-2*v)+4*v*(1-v)*mid[i]+end[i]*v*(2*v-1);
      }
    },
    finish(){
      const arm=arms[0],bend=Math.max(.14,pose[2]);
      parent.identity();
      for(let node=arm.parent;node!==player;node=node.parent)parent.premultiply(node.quaternion);
      goal.setFromEuler(angles.set(bend-Math.PI/2-pose[1],pose[0],0,'YXZ')).premultiply(parent.invert());
      arm.quaternion.slerp(goal,load);
      elbows[0].quaternion.slerp(goal.setFromEuler(angles.set(-bend,pose[3],0,'XYZ')),load);
      wrist.rotation.x+=(pose[4]-wrist.rotation.x)*load;
      arms[1].rotation.x+=.69*turn-.27*drive;
      arms[1].rotation.z+=.56*load;
      elbows[1].rotation.x-=.81*load;
    },
    pivot(){
      // Rotate the articulated skeleton only, after shield and grip solving.
      if(spin)hips.rotation.y+=2*Math.PI*spin;
    }
  };
}

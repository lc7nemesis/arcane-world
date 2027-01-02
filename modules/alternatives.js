// Each profile contains the five commands in ATK, L1, L2, R1, R2 order.
// Arm keys are [azimuth, elevation, elbow bend, roll, wrist flexion].
// The quadratic passes through the impact pose without stopping there.
const heights=[0,-.145,.126];
const keys=[null,'L1','L2','R1','R2'];
const profiles={
  unarmed:[
    [.43,[-.35,.05,1.68,-.34,0],[.14,.07,.15,-.65,0],[.19,.09,.84,-.65,0]],
    [.54,[-1.47,.65,1.33,1.12,0],[.09,.93,.9,1.32,0],[.98,.86,1.18,1.48,0]],
    [.58,[-.39,-.86,1.32,.17,0],[.19,.22,.78,.26,0],[.46,1.05,1.46,.39,0]],
    [.62],[.79]
  ],
  sword:[
    [.62,[-.44,.04,1.3,0,.84],[.09,.03,.16,0,1.23],[.14,.08,.61,.12,1.1]],
    [.82,[-1.12,1.06,1.12,-.58,.21],[.04,.13,.25,-.76,.74],[1.1,-.42,.61,-.96,1.14]],
    [.74,[-.85,-.67,.82,-.68,.95],[.07,.01,.26,-.67,.88],[.84,.99,1.03,-.46,.44]],
    [.66,[-1.35,.14,.89,-1.27,.44],[.06,.08,.19,-1.53,.87],[1.23,.04,.56,-1.71,1.03]],
    [.91,[-.19,1.26,1.14,0,.49],[.07,.12,.22,0,.93],[.12,-.59,.58,0,1.19]]
  ],
  axe:[
    [.78,[-.42,.57,1.23,-.11,.29],[.05,.25,.24,-.07,.94],[.18,-.14,.55,-.03,1.14]],
    [.91,[-1.23,1.07,1.26,-.64,.24],[-.08,.22,.31,-.85,.82],[.94,-.56,.34,-.91,1.22]],
    [.82,[-1.19,-.45,1,-1.12,.94],[-.15,.18,.28,-1.04,1.09],[.54,1.09,.84,-.82,.72]],
    [.81,[-1.45,.12,1.22,-1.64,.25],[.02,.17,.25,-1.58,.91],[1.2,.16,.94,-1.27,1.18]],
    [1.04,[-.28,1.38,1.36,0,.24],[.06,.22,.31,0,.82],[.13,-.62,.34,0,1.22]]
  ],
  colossal:[
    [.89,[-.53,.18,1.39,-.11,.73],[.08,.06,.19,0,1.27],[.16,.01,.57,.04,1.18]],
    [1.06,[-1.16,1.13,1.33,-.69,.36],[.08,.24,.29,-.8,.93],[1.08,-.31,.57,-.95,1.22]],
    [.99,[-1.17,-.47,.9,-.76,1.13],[-.09,.11,.21,-.83,1.01],[.94,1.13,.93,-.68,.6]],
    [.93,[-1.55,.18,1.16,-1.32,.53],[.09,.16,.25,-1.54,1.02],[1.45,.12,.88,-1.68,1.29]],
    [1.18,[-.23,1.37,1.29,0,.34],[.04,.24,.26,0,.91],[.11,-.49,.43,0,1.21]]
  ],
  twinblade:[
    [.76,[-1.12,.14,.92,1.39,-.27],[-.55,.09,.21,1.31,.57],[-.49,.21,.55,1.63,.23]],
    [.97,[-1.21,.86,.85,.65,-.46],[-.12,.21,.26,1.04,-.23],[.65,-.3,.61,1.35,-.05]],
    [.87,[-1.17,-.38,.72,.72,-.47],[-.25,.14,.28,.92,-.25],[.69,.91,.72,1.43,-.13]],
    [.81,[-1.34,.17,.75,1.83,-.54],[-.21,.16,.24,1.44,-.26],[1.04,.19,.68,1.38,-.11]],
    [1.02,[-.61,1.08,.89,.31,-.32],[-.21,.23,.32,.42,.14],[-.04,-.59,.68,.45,.37]]
  ],
  scythe:[
    [.92,[-.93,.67,1.1,-.87,-.18],[-.26,.32,.21,-1.18,.09],[.17,-.05,1.21,-1.4,-.26]],
    [1.13,[-1.21,1.04,1.04,-.74,-.2],[-.32,.41,.23,-1.09,.14],[.62,-.22,1.15,-1.36,-.18]],
    [1.04,[-1.24,-.36,.99,-.89,.18],[.2,-.07,.27,-1.09,.19],[.79,.95,1.14,-1.18,-.26]],
    [.95,[-1.51,.2,.93,-1.28,-.19],[.14,.25,.31,-1.71,.07],[1.03,.22,.89,-1.89,-.18]],
    [1.19,[-.38,1.21,1.15,-.18,-.11],[.02,.12,.23,-.26,.38],[.16,-.56,.88,-.28,.68]]
  ],
  trident:[
    [.79,[-.93,-.12,1.37,1.43,.48],[-.24,.05,.21,1.51,.94],[-.22,.08,.61,1.53,.68]],
    [1.08,[-1.16,.98,1.27,-.48,.78],[.07,.13,.24,-.32,1.08],[.89,-.31,.52,-.61,1.22]],
    [.94,[-1.11,-.51,1.04,-.52,1.18],[.08,.04,.29,-.39,1.12],[.8,.97,.86,-.38,.91]],
    [.98,[-1.43,.25,.91,-1.28,-.18],[.06,.24,.22,-1.59,-.04],[1.16,.21,.71,-1.79,.13]],
    [1.14,[-.37,1.24,1.28,0,.1],[.04,.26,.24,0,.72],[.1,-.41,.51,0,1.04]]
  ]
};
const windows=[[.33,.61],[.36,.69],[.32,.67],[.3,.69],[.41,.71]];
for(const [item,rows] of Object.entries(profiles)){
  const bare=item==='unarmed';
  profiles[item]=rows.map(([duration,start,mid,end],index)=>({
    key:keys[index],index,duration:duration*(bare?.89:index===4?.89:.85),start,mid,end,
    active:bare?[[.35,.59],[.32,.64],[.31,.65],[.35,.62],[.33,.65]][index]:windows[index],
    kick:bare&&index>=3,
    impulse:(bare?[1,1.15,1.18,1.24,1.35]:[1,1.14,1.09,.97,1.4])[index],
    type:bare?'contusão':index===0&&item!=='axe'&&item!=='scythe'?'perfuração':'corte'
  }));
}
export function alternative(item,key){
  return profiles[item||'unarmed']?.[keys.indexOf(key)];
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function createAlternativePose(T,rig,wrist){
  const {hips,chest,head,arms,elbows,player}=rig;
  const parent=new T.Quaternion(),goal=new T.Quaternion(),angles=new T.Euler();
  const pose=new Float64Array(5);
  let load,drive,turn,hand,mirror;
  return {
    prepare(action,idle){
      const {index,active,start,mid,end,impulse}=action.motion;
      hand=action.wielded?0:action.strike;
      mirror=hand||action.reverse?-1:1;
      const t=action.progress,heavy=index===4,front=index===0,rising=index===2;
      const begin=active[0]-.09,stop=active[1]+.045;
      load=ease(t/begin)*(1-ease((t-stop)/(1-stop)));
      const u=ease((t-begin)/(stop-begin));
      const variation=action.flair??0;
      const wind=load*(1-u),carry=load*u;
      drive=4*u*(1-u)*load;
      const pivot=front||heavy?2*ease((t-begin+.06)/(.5*(stop-begin)))-1:
        2*ease((t-begin+.064)/(stop-begin))-1;
      turn=mirror*load*pivot*(1+.19*(1-drive)+variation);
      const dip=load*(rising?.154*(1-u):heavy?.055+.088*u:front?.052:.092);
      hips.position.x+=idle*impulse*(.063*turn-.026*drive*mirror);
      hips.position.z+=idle*impulse*((front?.213:.156)*drive-.053*wind);
      hips.position.y-=dip;
      chest.position.y-=dip;
      hips.rotation.y+=turn*(heavy?.19:front?.32:.56);
      chest.rotation.y+=turn*(heavy?.31:front?.58:.93);
      chest.rotation.x+=load*(rising?.39-.59*u:heavy?-.18+.69*u:.12)+drive*(front?.24:.15);
      chest.rotation.x+=.115*carry-.108*wind;
      chest.rotation.z+=.18*turn-.074*drive*mirror;
      head.rotation.y-=.55*turn;
      head.rotation.x-=chest.rotation.x*.41*load;
      // Delay roll and wrist rotation until the shoulder has started the arc.
      for(let i=0;i<5;i++){
        const v=i<3?u:ease((t-begin-.024)/(stop-begin));
        pose[i]=start[i]*(1-v)*(1-2*v)+4*v*(1-v)*mid[i]+end[i]*v*(2*v-1);
      }
      // Open the backswing and carry the edge past the target. Keep the
      // calibrated midpoint and the weapon's local grip unchanged.
      pose[0]=(pose[0]+(.125+variation)*(2*u-1)*(1-drive))*mirror;
      pose[1]+=(variation+.045)*(1-drive)*(rising?1:-1);
      pose[3]*=mirror;
      if(action.lowerAim)pose[1]-=action.lowerAim*(action.wielded?(rising?.27:0):front?.18:.53);
      if(front&&action.wielded)pose[1]+=heights[action.strike];
    },
    finish(){
      const arm=arms[hand],bend=Math.max(.14,pose[2]);
      parent.identity();
      for(let node=arm.parent;node!==player;node=node.parent)parent.premultiply(node.quaternion);
      goal.setFromEuler(angles.set(bend-Math.PI/2-pose[1],pose[0],0,'YXZ')).premultiply(parent.invert());
      arm.quaternion.slerp(goal,load);
      elbows[hand].quaternion.slerp(goal.setFromEuler(angles.set(-bend,pose[3],0,'XYZ')),load);
      wrist.rotation.x+=(pose[4]-wrist.rotation.x)*load;
      arms[1-hand].rotation.x+=.69*turn*mirror-.27*drive;
      arms[1-hand].rotation.z+=.56*load*mirror;
      elbows[1-hand].rotation.x-=.81*load;
    }
  };
}

import { sculpt } from './sculpt.js';
import { guardInfluence } from './guard.js';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const curve=z=>.145-.43*z*z;
// Height and half-width of the curved wooden core in grip space.
const outline=[[-.69,.012],[-.594,.142],[-.442,.256],[-.26,.332],
  [-.07,.375],[.17,.396],[.49,.396],[.572,.362],[.61,.235],[.628,.012]];
const widthAt=y=>{
  for(let i=1;i<outline.length;i++){
    const [top,w]=outline[i], [bottom,v]=outline[i-1];
    if(y<=top)return v+(w-v)*(y-bottom)/(top-bottom);
  }
  return 0;
};

function model(T,parent,mat,mesh){
  const root=new T.Group();
  root.name='greatShield';
  parent.add(root);
  const {strand,form}=sculpt(T,mesh);
  const steel=mat(0x8798a9),iron=mat(0x3b495b),brass=mat(0xc19454);
  steel.metalness=iron.metalness=brass.metalness=.62;
  const leather=mat(0x522c20);
  // Each stave has a solid back and bevelled seams. Trim it against the
  // outline instead of scaling the wood grain towards the lower point.
  for(let n=-4;n<=4;n++){
    const wood=mat([0x754326,0x905532,0x7d492a,0x995f36][(n+4)%4]);
    const left=(n-.5)*.088+.0009,right=(n+.5)*.088-.0009;
    const rows=[];
    const cuts=[...outline.map(([y])=>y)];
    for(const edge of [Math.abs(left),Math.abs(right)]){
      for(let i=1;i<outline.length;i++){
        const [a,v]=outline[i-1],[b,w]=outline[i];
        if((edge-v)*(edge-w)<0)cuts.push(a+(b-a)*(edge-v)/(w-v));
      }
    }
    for(const y of [...new Set(cuts)].sort((a,b)=>a-b)){
      const w=widthAt(y),a=Math.max(-w,left),b=Math.min(w,right);
      if(b<a-.00001)continue;
      rows.push([y,.044,Math.max(.0001,(b-a)/2),(a+b)/2]);
    }
    form(root,wood,rows,12,(p,u,v)=>{
      p.x=curve(p.z)-.022+.022*Math.sign(u)*Math.min(1,Math.abs(u)*2.1);
    });
  }
  const stud=(x,y,z,r=.012)=>mesh(new T.SphereGeometry(r,7,4),brass,root,x,y,z);
  for(const sign of [-1,1]){
    strand(root,steel,outline.map(([y,w])=>[curve(w)-.02,y,sign*w,.033]),10);
    strand(root,iron,outline.map(([y,w])=>[curve(w)+.008,y,sign*w,.012]),6);
    for(const [y,w] of outline.slice(1,-1))stud(curve(w)+.019,y,sign*w);
    for(const y of [-.325,.372]){
      const band=[];
      for(let i=0;i<=8;i++){
        const z=sign*widthAt(y)*i/8;
        band.push([curve(z),y,z,.021]);
        if(i===3||i===7)stud(curve(z)+.021,y,z);
      }
      strand(root,iron,band,8);
    }
    strand(root,leather,[[.106,-.088,sign*.148,.022],[.013,-.084,sign*.155,.018],
      [-.026,.04,sign*.135,.019],[.101,.073,sign*.119,.025]],8);
  }
  strand(root,iron,[[.134,-.671,0,.015],[.145,-.31,0,.028],[.145,.39,0,.028],[.134,.61,0,.016]],8);
  const boss=form(root,steel,[[.134,.145,.145,0],[.161,.143,.143,0],
    [.17,.11,.11,0],[.211,.084,.084,0],[.235,.028,.028,0]],20);
  boss.rotation.z=-Math.PI/2;
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    stud(.165,.125*Math.sin(a),.125*Math.cos(a));
  }
  strand(root,iron,[[.116,0,-.107,.022],[0,0,-.082,.018],[0,0,.082,.018],[.116,0,.107,.022]],8);
  mesh(new T.CylinderGeometry(.022,.022,.156,12),leather,root,0,0,0).rotation.x=Math.PI/2;
  return root;
}

// Reuse the profile for future narrow-phase tests after the bounding sphere.
function surface(T,model){
  const data={center:new T.Vector3(),normal:new T.Vector3(),radius:0,
    worldToGrip:new T.Matrix4(),widthAt,curve};
  return ()=>{
    model.updateWorldMatrix(true,false);
    data.center.set(.13,-.03,0).applyMatrix4(model.matrixWorld);
    data.normal.set(1,0,0).transformDirection(model.matrixWorld);
    data.worldToGrip.copy(model.matrixWorld).invert();
    data.radius=.79*model.matrixWorld.getMaxScaleOnAxis();
    return data;
  };
}

function mount(T,rig,hanger,dock,mat,mesh){
  const thorax=rig.arms[1].parent.parent;
  thorax.add(hanger);
  hanger.name='shieldHarness';
  dock.name='backShieldDock';
  dock.position.set(.307,-.135,-.492);
  dock.rotation.y=1.31;
  const hide=mat(0x553423),bronze=mat(0xb68445);
  bronze.metalness=.52;
  const {strand}=sculpt(T,mesh);
  for(const sign of [-1,1]){
    const y=-.135+sign*.124;
    strand(hanger,hide,[[.125,y,-.105,.029],[.243,y,-.21,.028],
      [.298,y,-.397,.025],[.307,y,-.501,.02]],8);
    mesh(new T.BoxGeometry(.075,.035,.068),bronze,hanger,.302,y,-.462);
  }
}

function motion(T,rig,dock,model,target,foreQ,solve,attach){
  const {hips,player,elbows}=rig;
  const pose=new T.Quaternion(),angles=new T.Euler(),point=new T.Vector3();
  return (action,time,dt)=>{
    const t=action.shieldCarry;
    // Fold the empty brackets back against the doublet, leaving the
    // independent weapon socket and the handoff point untouched.
    const fold=1-.59*ease((t-.39)/.42);
    for(const part of dock.parent.children)if(part.isMesh)part.scale.z=fold;
    if(t<=0){attach(dock,false);return;}
    const draw=ease((t-.34)/.66),lift=Math.sin(Math.PI*draw);
    const attack=action.mode==='attack';
    // Leave the heavy board closer to guard during thrusts, bare strikes
    // and exploration. Long hooks and reverse swings need more room.
    const close=!action.wielded ||
      (action.item==='trident' && !action.motion?.key);

    const force=attack ? ease(action.progress/.26)*(1-ease((action.progress-.74)/.26)) : 0;
    const tuck=force*(close ? .36 : action.item==='sword' ? .78 : 1);
    const g=attack ? action.guard : guardInfluence(action);
    const air=action.mode==='air'?Math.sin(Math.PI*action.progress):0;
    const step=rig.strideTwist,rock=Math.sin(time*3.45+.5);
    target.copy(dock.position);
    pose.copy(dock.quaternion);
    for(let joint=dock.parent;joint!==player;joint=joint.parent){
      target.applyQuaternion(joint.quaternion).add(joint.position);
      pose.premultiply(joint.quaternion);
    }
    // Carry the rim out beyond the elbow before turning it towards the front.
    const block=action.block||0;
    const x=.45+(.12*(action.guardSide||0)-.29)*block-.107*g+.249*tuck+.073*air;
    const y=hips.position.y+.132+.164*g+.028*step+.014*rock+.1*air;
    const z=.293-.025*block+.217*g-.951*tuck+.052*step;
    target.lerp(point.set(x,y,z),draw);
    const compact=action.closed||0,drive=action.drive||0;
    target.x-=.038*compact+.20*drive;
    target.y+=.093*compact+.068*drive;
    target.z-=.049*compact+.065*(action.shove?action.evasion:0)-.29*drive;
    target.x+=.42*lift;
    target.y+=.108*lift;
    solve(ease(t/.33),draw*(.26+.52*g-.59*force),dt);
    if(t<.34){attach(dock,false);return;}
    attach(elbows[1],true);
    const facing=-.36-.91*g-.27*block+2.28*tuck-.25*drive;
    const held=angles.set(-.038+.043*step,facing,.075+.053*rock+.08*air,'YXZ');
    pose.slerp(model.quaternion.setFromEuler(held),draw);
    model.quaternion.copy(foreQ).invert().multiply(pose);
  };
}

function brace(rig,weight,idle,sway){
  const dip=.025*weight;
  rig.hips.position.y-=dip;
  rig.chest.position.y-=dip;
  rig.hips.position.x+=weight*idle*(.016+.009*sway);
  rig.chest.rotation.y-=.088*weight;
  rig.chest.rotation.z+=.061*weight;
}

export const greatShield={
  label:'escudo grande medieval',model,
  style:{draw:1.08,store:1.16,brace,mount,motion,surface}
};

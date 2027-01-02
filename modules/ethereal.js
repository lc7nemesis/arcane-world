import {fitContours} from './anatomy.js';
import {sculpt} from './sculpt.js';
import {createAttributes} from './reserves.js';
import {createInnatePowers} from './innate.js';

export const ethereal=Object.freeze({
  species:'ethereal',stature:1.90,hover:.30,clearance:.27,
  incorporeal:true,conventionalGear:false,supernatural:true
});

// One front-facing pass. Red and green encode anatomical contours, blue
// distinguishes the eyes. Lines move with the joints rather than the camera.
function energy(T){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:true,side:T.FrontSide,vertexColors:true,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),radiance:{value:1}},
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      varying vec4 flow;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        #include <fog_vertex>
        vec3 n=normalize(normalMatrix*objectNormal);
        float rim=1.0-abs(dot(n,normalize(-mvPosition.xyz)));
        flow=vec4(color,rim*rim);
      }`,
    fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform float radiance;
      varying vec4 flow;
      void main(){
        vec2 d=abs(flow.xy);
        vec2 aa=max(fwidth(flow.xy),vec2(.012));
        vec2 lines=1.0-smoothstep(vec2(.008),vec2(.038)+aa,d);
        float vein=max(lines.x,.68*lines.y);
        float haze=1.0-smoothstep(.01,.24,min(d.x,d.y));
        float eye=flow.z;
        float rim=flow.w;
        vec3 blue=vec3(.026,.20,.62)+vec3(.11,.34,.48)*haze;
        vec3 silver=vec3(.61,1.06,1.46)*(rim+1.38*vein);
        vec3 light=(blue+silver)*radiance;
        light=mix(light,vec3(2.8+2.0*radiance),eye);
        gl_FragColor=vec4(light,min(.94,.42+.27*rim+.26*vein+.12*haze+.5*eye));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// The logical root stays on the floor. Smooth only the visible offset;
// no upward velocity, ground effects, stamina or power changes.
export function createDrift(){
  let elapsed=0,lastY,lag=0;
  const pose={pitch:0,roll:0,lift:ethereal.hover,pulse:1};
  return (dt,dx,dz,yaw,floor)=>{
    if(!(dt>0))return pose;
    elapsed+=dt;
    const blend=1-Math.exp(-dt*9),c=Math.cos(yaw),s=Math.sin(yaw);
    const speed=Math.hypot(dx,dz);
    const factor=.17/Math.max(speed,dt*6);
    pose.pitch+=((dx*s+dz*c)*factor-pose.pitch)*blend;
    pose.roll+=((dz*s-dx*c)*factor-pose.roll)*blend;
    if(lastY!==undefined)lag=Math.max(-.055,Math.min(.055,lag+lastY-floor))*Math.exp(-dt*13);
    lastY=floor;
    pose.lift=ethereal.hover+lag+.018*Math.sin(elapsed*1.87);
    pose.pulse=1+.055*Math.sin(elapsed*2.33);
    return pose;
  };
}

// Accept horizontal travel only. Even a long requested step must have
// continuous support and fit through the world's collision proxies.
export function glide(actor,dx,dz,groundY,free,stepHeight){
  const distance=Math.hypot(dx,dz);
  if(!Number.isFinite(distance)||!distance)return false;
  const steps=Math.ceil(distance/.1),p=actor.position;
  const startX=p.x,startZ=p.z;
  for(let i=1;i<=steps;i++){
    const x=startX+dx*i/steps,z=startZ+dz*i/steps;
    const y=groundY(x,z);
    if(!Number.isFinite(y)||Math.abs(y-p.y)>stepHeight||!free(x,z,actor))break;
    p.set(x,y,z);
  }
  return p.x!==startX||p.z!==startZ;
}

export function createEthereal(T,scene,mesh,batch){
  const material=energy(T),{form,strand}=sculpt(T,mesh);
  function joint(parent,x,y,z=0,name=''){
    const bone=new T.Group();
    bone.name=name;
    bone.position.set(x,y,z);
    parent.add(bone);
    return bone;
  }
  const player=joint(scene,0,0),float=joint(player,0,0);
  player.userData.anatomy=ethereal;
  const hips=joint(float,0,.99,0,'pelvis');
  const lumbar=joint(hips,0,.115,0,'lumbar'),abdomen=joint(lumbar,0,.14,0,'abdomen');
  const thorax=joint(abdomen,0,.135,0,'thorax'),neck=joint(thorax,0,.255,0,'neck');
  const head=joint(neck,0,.205);
  const arms=[],elbows=[],legs=[],knees=[],feet=[];
  const rig={anatomy:ethereal,player,hips,head,arms,elbows,legs,knees,feet};
  // Bake signed distances to two luminous paths into the mesh once.
  function trace(part,paths){
    const g=part.geometry,p=g.attributes.position;
    const data=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)data.set(paths(p.getX(i),p.getY(i),p.getZ(i)),3*i);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    part.castShadow=part.receiveShadow=false;
    return part;
  }
  const axis=(offset=0)=> (x,y,z)=>{
    const h=y+offset;
    return [x*15+.33*Math.sin(12*h+6*z),x*16-.48*Math.cos(10*h-4*z),0];
  };
  const dim=()=>[.6,.6,0];
  // Seamless narrow torso, smooth pelvic arch and high tapered collar.
  trace(form(hips,material,[[-.113,.072,.064,0],[-.083,.142,.096,-.002],
    [-.017,.158,.108,-.006],[.051,.142,.104,0],[.12,.116,.089,0],
    [.18,.119,.092,0],[.25,.134,.098,0],[.32,.151,.107,0],
    [.395,.18,.117,0],[.46,.2,.123,.005],[.515,.206,.11,0],
    [.548,.205,.098,0],[.578,.175,.088,0],[.61,.103,.072,0],
    [.65,.066,.063,0],[.713,.061,.063,.001],[.77,.071,.065,0]],32),
    (x,y,z)=>[7*(Math.abs(x)-.012-.14*Math.sin(7*(y-.36))**2),
      7*(Math.abs(x)-.052-.062*Math.cos(12*y+z)),0]);
  trace(form(head,material,[[-.14,.025,.035,.041],[-.119,.057,.06,.035],
    [-.086,.077,.079,.022],[-.04,.093,.091,.012],[0,.105,.102,.003],
    [.035,.104,.104,-.001],[.076,.1,.103,-.007],[.117,.085,.089,-.009],
    [.146,.057,.061,-.012],[.16,.013,.015,-.011]],28,(p,u,v)=>{
      p.x*=1+.052*Math.exp(-1250*(p.y+.025)**2)-.063*Math.exp(-990*(p.y+.072)**2);
      if(v>0)p.z+=.017*Math.exp(-70*u*u-520*(p.y+.02)**2)-.008*Math.exp(-1300*(p.y-.014)**2);
    }),(x,y)=>[12*(Math.abs(x)-.008-3*y*y),12*(Math.abs(x)-.08+.033*Math.sin(24*y)),0]);
  for(const s of [-1,1]){
    const eye=trace(mesh(new T.SphereGeometry(1,12,6),material,head,s*.042,.014,.094),()=>[1,1,1]);
    eye.scale.set(.028,.009,.012);
    eye.rotation.set(0,s*.36,s*.19);
    const arm=joint(thorax,s*.211,.139),elbow=joint(arm,0,-.341);
    arms.push(arm);elbows.push(elbow);
    trace(form(arm,material,[[-.696,.023,.028,0],[-.659,.032,.042,0],
      [-.62,.026,.032,0],[-.56,.031,.043,0],[-.48,.039,.052,0],
      [-.418,.05,.059,0],[-.369,.045,.048,0],[-.341,.042,.043,0],
      [-.324,.043,.042,0],[-.24,.049,.057,0],[-.181,.055,.063,0],
      [-.099,.054,.061,0],[-.041,.069,.073,0],[.018,.072,.068,0],
      [.052,.053,.047,0,-s*.018],[.066,.017,.021,0,-s*.045]],16),axis());
    for(let i=0;i<4;i++){
      const z=(i-1.5)*.019;
      trace(strand(elbow,material,[[0,-.337,z,.011],[-s*.004,-.386,z*1.2,.009],
        [-s*.018,-.426+.006*Math.abs(i-1),z*1.32,.004]],5,5),dim);
    }
    trace(strand(elbow,material,[[-s*.012,-.301,.025,.012],[-s*.033,-.33,.043,.011],
      [-s*.038,-.366,.048,.004]],5),dim);
    const thigh=joint(hips,s*.091,0),shin=joint(thigh,0,-.476,.014),foot=joint(shin,0,-.406,-.014);
    legs.push(thigh);knees.push(shin);feet.push(foot);
    trace(form(thigh,material,[[-.908,.026,.036,0],[-.865,.031,.039,-.002],
      [-.76,.035,.048,-.003],[-.676,.049,.066,-.006],[-.606,.056,.068,-.002],
      [-.539,.046,.053,.009],[-.482,.049,.057,.018],[-.459,.049,.055,.012],
      [-.391,.054,.063,.006],[-.302,.069,.079,.008],[-.193,.078,.093,.003],
      [-.098,.083,.097,-.006],[-.032,.08,.1,-.008],[.041,.052,.052,0]],18),axis());
    trace(form(foot,material,[[-.108,.045,.097,.041],[-.09,.058,.117,.051],
      [-.063,.059,.11,.046],[-.035,.048,.084,.024],[.009,.032,.047,0],
      [.029,.026,.028,0]],14),axis(-.882));
  }
  // 2 model units from the soles to the crown, independent of hover.
  player.scale.setScalar(ethereal.stature/2);
  rig.size=player.scale.x/1.15;
  fitContours(ethereal,rig);
  batch(T,player,null,rig);
  player.traverse(o=>{o.castShadow=o.receiveShadow=false;});
  const attributes=createAttributes(),drift=createDrift();
  let power=1;
  attributes.subscribe((key,value,percent)=>{if(key==='power')power=percent/100;});
  function animate(dt,dx,dz,yaw){
    const pose=drift(dt,dx,dz,yaw,player.position.y);
    float.position.y=pose.lift/player.scale.y;
    hips.rotation.set(pose.pitch,.035*(pose.pulse-1),pose.roll);
    head.rotation.set(-pose.pitch*.52,0,-pose.roll*.56);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      arms[i].rotation.set(.06+pose.pitch*.55,0,side*(.24+pose.pulse*.032));
      elbows[i].rotation.x=-.18;
      legs[i].rotation.set(pose.pitch*.6,0,pose.roll*.45);
      knees[i].rotation.x=-Math.abs(pose.pitch)*.25;
    }
    material.uniforms.radiance.value=(.32+.68*power)*pose.pulse;
  }
  animate(0,0,0,0);
  return {player,rig,attributes,animate,legs,arms,rings:new Set(),innate:createInnatePowers(),
    worldItem:()=>null,receive:()=>false,resolve:()=>false};
}

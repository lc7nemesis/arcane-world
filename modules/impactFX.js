// Short world-space ribbons, radial bursts and airborne grit in a single
// bounded dynamic batch. No sprites, postprocessing or dynamic lights.
export function createImpactFX(T,scene,camera){
  const capacity=180,positions=new Float32Array(capacity*18),colors=new Float32Array(capacity*24);
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(positions,3),rgba=new T.BufferAttribute(colors,4);
  geometry.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',rgba.setUsage(T.DynamicDrawUsage));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,toneMapped:false
  }));
  mesh.material.forceSinglePass=true;
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const pool=Array.from({length:capacity},()=>({
    a:new T.Vector3(),b:new T.Vector3(),v:new T.Vector3(),color:new T.Color(),life:0
  }));
  const point=new T.Vector3(),normal=new T.Vector3(),right=new T.Vector3();
  let pending=false,cursor=0,shake=0,shakeX=0,shakeY=0,audio,noise,voice=0;
  const voices=[];
  function unlock(){
    if(!window.AudioContext)return;
    try{
      if(!audio){
        audio=new AudioContext();
        noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.26),audio.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        for(let i=0;i<5;i++){
          const src=audio.createBufferSource(),gain=audio.createGain(),filter=audio.createBiquadFilter();
          src.buffer=noise;src.loop=true;gain.gain.value=0;
          src.connect(filter).connect(gain).connect(audio.destination);
          src.start();voices.push({filter,gain:gain.gain});
        }
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{ /* Audio is optional on muted or restricted browsers. */ }
  }
  function sound(force,hz){
    if(!voices.length||audio.state!=='running')return;
    const t=audio.currentTime,{filter,gain}=voices[voice++%voices.length];
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.exponentialRampToValueAtTime(92,t+.11);
    gain.cancelScheduledValues(t);gain.setValueAtTime(.18*force,t);
    gain.exponentialRampToValueAtTime(.0001,t+.08+.066*force);
  }
  function spawn(a,b,color,width,time){
    pending=true;
    const p=pool[cursor++%capacity];
    p.a.copy(a);p.b.copy(b);p.color.setHex(color);
    p.ring=false;p.width=width;p.life=p.max=time;p.v.set(0,0,0);
    return p;
  }
  function burst(origin,direction,intensity,kind){
    const distance=camera.position.distanceTo(origin);
    if(distance>24)return;
    const k=intensity*(distance>12?.45:1);
    const block=kind==='block',ground=kind==='land';
    const shade=block?0x99ddff:ground?0xc1ac92:kind==='break'?0xff692b:0xffce75;
    sound(k,ground?380:block?4500:kind==='cut'?2600:920);
    if(k>.28){
      right.set(1,0,0).applyQuaternion(camera.quaternion);
      shake=Math.max(shake,k*.105);
      shakeX=direction.dot(right);shakeY=direction.y-.36;
    }
    const count=Math.ceil((ground?9:7)*k);
    for(let i=0;i<count;i++){
      const angle=i*2.4;
      const p=spawn(origin,origin,shade,ground?.056:.011,ground?.32:.12+.08*Math.random());
      p.v.set(Math.cos(angle),ground?.44:Math.sin(5*angle),Math.sin(angle))
        .addScaledVector(direction,ground?0:.58).multiplyScalar((1+Math.random())*k);
      p.b.addScaledVector(p.v,.054);
    }
    if(!ground){
      const flash=spawn(origin,origin,0xfff7dd,.046*k,.073);
      flash.b.y+=.17*k;flash.a.y-=.11*k;
    }
    if(k>1.05||ground){
      for(let i=0;i<14;i++){
        const p=spawn(origin,origin,shade,.017,.19);
        p.ring=true;
        p.a.y+=.034;p.b.y+=.034;
        p.v.set(Math.cos(i*Math.PI/7),0,Math.sin(i*Math.PI/7)).multiplyScalar(k*3.5);
      }
    }
  }
  function contact(event){
    normal.copy(event.direction);
    burst(event.point,normal,event.force*(event.outcome==='block'?.63:1),
      event.outcome==='direct'&&event.type==='corte'?'cut':event.outcome);
  }
  function trail(actor,action){
    if(actor.reaction.takeLanding()){
      actor.actor.getWorldPosition(point);
      burst(point,normal.set(0,-1,0),1.09,'land');
    }
    if(!action.impact||!action.wielded)return;
    if(actor.trailSequence===action.sequence&&actor.trailTime===action.progress)return;
    actor.trailSequence=action.sequence;
    actor.trailTime=action.progress;
    const samples=actor.weaponSamples?.();
    if(!samples)return;
    for(let i=0;i<samples.length;i++){
      const a=samples[i];
      if(samples[i+1]?.id===a.id||a.to.distanceToSquared(camera.position)>225)continue;
      const d=a.from.distanceToSquared(a.to);
      if(d>.0004&&d<16)spawn(a.from,a.to,0xc7e7fc,.04,.096);
    }
  }
  let count=0;
  function vertex(v,sign,p,alpha){
    const i=count++;
    pos.setXYZ(i,v.x+normal.x*sign,v.y+normal.y*sign,v.z+normal.z*sign);
    rgba.setXYZW(i,p.color.r,p.color.g,p.color.b,alpha);
  }
  function frame(dt){
    if(shake>0){
      camera.rotateX(.042*shake*Math.sin(100*shake)*shakeY);
      camera.rotateY(.044*shake*Math.sin(93*shake)*shakeX);
      shake=Math.max(0,shake-dt);
    }
    if(!mesh.visible&&!pending)return;
    pending=false;
    camera.getWorldDirection(normalScratch);count=0;
    for(const p of pool){
      if(p.life<=0)continue;
      const t=p.life/p.max;
      if(p.ring){
        const radius=.2*(1-t*t)+.024;
        point.copy(p.a).addScaledVector(p.v,radius);
        right.set(.901*p.v.x-.434*p.v.z,0,.434*p.v.x+.901*p.v.z)
          .multiplyScalar(radius).add(p.a);
        normal.copy(p.v).normalize().multiplyScalar(p.width*t);
      }else{
        point.copy(p.a);right.copy(p.b);
        normal.subVectors(p.b,p.a).cross(normalScratch).normalize().multiplyScalar(p.width*t);
        p.a.addScaledVector(p.v,dt);p.b.addScaledVector(p.v,dt);
      }
      const alpha=t*(p.width===.04?.42:.87);
      vertex(point,-1,p,alpha);vertex(point,1,p,alpha);vertex(right,1,p,alpha);
      vertex(point,-1,p,alpha);vertex(right,1,p,alpha);vertex(right,-1,p,alpha);
      p.life-=dt;
    }
    mesh.visible=count>0;
    if(count){geometry.setDrawRange(0,count);pos.needsUpdate=rgba.needsUpdate=true;}
  }
  const normalScratch=new T.Vector3();
  return {contact,frame,trail,unlock};
}

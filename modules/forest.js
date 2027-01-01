// Render assets only. Tree placement and collision volumes retain the original
// seed stream. The understorey has its own stream so it can't move a tree.
// The new leader adds ~2.5% to the crown envelope at the old stem height.
const heightScale=.731;
const tau=2*Math.PI;

export function plantClear(x,z,radius,world){
  const {center,forgeClear,forgeX,hutReserve,hutSites}=world;
  const path=center(z),library=center(425)+31;
  if(z<215+radius || z>615-radius || Math.abs(x-path)<4.6+radius ||
    forgeClear(x,z)<25+radius || Math.hypot(x-library,z-425)<24+radius ||
    (Math.abs(z-570)<4+radius && x>path && x<forgeX()) ||
    (Math.abs(z-425)<5+radius && x>path && x<library) ||
    hutReserve(x,z,radius))return false;
  for(const h of hutSites){
    if(Math.abs(z-h.z)<2+radius && (x-path)*h.side>0 && (x-h.x)*h.side<0)return false;
  }
  return true;
}

// Sample the actual rendered triangles (2 x 1 m), not the nonlinear height
// function in between vertices. No extra procedural terrain evaluations.
export function groundSampler(patches,z0,center){
  const axis=Array.from({length:26},(_,i)=>center(z0+i));
  return (x,z)=>{
    const j=Math.max(0,Math.min(24,Math.floor(z-z0))),v=z-z0-j;
    const col=(x-axis[j]-(axis[j+1]-axis[j])*v+160)/2;
    const i=Math.floor(col),u=col-i;
    const pos=patches[Math.floor(i/20)].geometry.attributes.position;
    const k=j*21+i%20;
    const b=pos.getY(k+1),c=pos.getY(k+21);
    return u+v<=1 ? (1-u-v)*pos.getY(k)+u*b+v*c :
      (u+v-1)*pos.getY(k+22)+(1-v)*b+(1-u)*c;
  };
}

// A continuous fluted bole, widening into buttresses at the ground.
// Branch sockets use the same centreline as the swept mesh.
function axisX(t){return .44*Math.sin(t*6.2)+.68*t*t;}
function axisZ(t){return .23*Math.sin(t*9.1)-.27*t;}
function trunk(T,far){
  const g=new T.CylinderGeometry(1,1,1,far?8:16,far?6:15);
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),t=p.getY(i)+.5,a=Math.atan2(z,x);
    const flute=.5+.5*Math.cos(a*6+t*3);
    const radius=(.955-.77*t+.52*flute*(1-t)**10)*(1+.06*Math.sin(5*a+3*t)+.04*Math.cos(3*a-6*t));
    p.setXYZ(i,x*radius+axisX(t),t,z*radius+axisZ(t));
    uv.setY(i,uv.getY(i)*2.5);
  }
  g.computeVertexNormals();
  return g;
}

function wood(T,far){
  const g=new T.CylinderGeometry(.635,1,1,far?5:8,far?1:3);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),t=p.getY(i)+.5,a=Math.atan2(z,x);
    const ridge=1+.067*Math.sin(a*5+2*t)+.045*Math.cos(3*a-t)+.078*(1-t)**5;
    p.setX(i,x*ridge+.132*Math.sin(Math.PI*t));
    p.setZ(i,z*ridge+.087*Math.sin(t*tau));
  }
  g.computeVertexNormals();
  return g;
}

// Folded opaque blades with a central midrib. No alpha texture or sorting.
function foliage(T,kind,far,r){
  const positions=[],colors=[],indices=[],uv=[];
  function point(x,y,z,v,u,t){
    positions.push(x,y,z);colors.push(v,v,.91*v);uv.push(u,t);
  }
  function blade(x,y,z,a,length,rise,width,value,arch=0){
    const k=positions.length/3,dx=Math.cos(a),dz=Math.sin(a);
    const mx=x+dx*length*.46,mz=z+dz*length*.46,my=y+rise*.46+arch;
    point(x,y,z,value*.56,.5,0);
    point(mx-dz*width,my,mz+dx*width,value*.87,0,.46);
    point(x+dx*length,y+rise,z+dz*length,value*1.13,.5,1);
    point(mx+dz*width,my,mz-dx*width,value,1,.46);
    if(far||(kind==='crown'&&width<.115)||kind==='shrub'||(kind==='fern'&&width<.05))indices.push(k,k+1,k+2,k+2,k+3,k);
    else{
      point(mx,my+width*.38,mz,value*1.04,.5,.46);
      indices.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4);
    }
  }
  if(kind==='crown'){
    // Overlapping lobes with uneven reach and drooping outer sprays.
    for(let l=0;l<6;l++){
      const a=l*2.4,d=l===0?0:.33+.27*r(),y=l===0?.38:r()*.54-.35;
      // Draw the same first seven leaves per lobe at both distances.
      for(let i=0;i<19;i++){
        const b=r()*tau,s=Math.sqrt(r())*.45;
        const x=d*Math.cos(a)+s*Math.cos(b),z=d*Math.sin(a)+s*Math.sin(b);
        const h=y+(r()-.4)*.48-.48*s*s;
        const w=(far ? .184:.101)*(.72+.62*r());
        const angle=b+.8*(r()-.5),length=w*(2.1+r()),rise=w*(r()*2-.9),tone=.85+.19*h+.17*r();
        if(!far||i<7)blade(x,h,z,angle,length,rise,w,tone,.024);
      }
    }
  }else if(kind==='grass'){
    for(let i=0;i<(far?4:9);i++){
      const a=i*2.4,d=.04+r()*.17,x=d*Math.cos(a),z=d*Math.sin(a);
      const w=(far ? .105:.051)*(.65+r()*.6),h=.24+r()*.36;
      const k=positions.length/3,dx=Math.cos(a),dz=Math.sin(a);
      point(x-dz*w,-.048,z+dx*w,.49,0,0);
      point(x+dz*w,-.048,z-dx*w,.55,1,0);
      if(!far){
        point(x+dx*h*.21,h*.56,z+dz*h*.21,.94,.3,.54);
        indices.push(k,k+1,k+2,k+2,k+1,k+3);
      }else indices.push(k,k+1,k+2);
      point(x+dx*h*.63,h,z+dz*h*.63,1.22,.5,1);
    }
  }else if(kind==='fern'){
    for(let i=0;i<6;i++){
      const a=i*2.4,len=.41+r()*.31;
      blade(0,-.03,0,a,len,.24,far ? .119:.031,.96,.18);
      if(!far)for(let j=1;j<=4;j++){
        const t=j*.18;
        for(const sign of [-1,1])blade(len*t*Math.cos(a),.24*t+.18*Math.min(t/.46,(1-t)/.54)-.03,
          len*t*Math.sin(a),a+sign*.98,.23-.13*t,.045,.051-.03*t,.81+.24*t,.022);
      }
    }
  }else{
    // A cushion of low overlapping leaves forms the shrub base. Flattened
    // variants tuck into the terrain as moss without a separate material.
    for(let j=0;j<(far?3:6);j++)blade(0,-.016,0,j*2.4,.49,.026,.184,.79,.129);
    for(let j=0;j<(far?1:3);j++)blade(0,-.035,0,j*2.09,.042,.69,.065,.65);
    for(let i=0;i<(far?6:16);i++){
      const a=i*2.4,h=i%5*.14;
      blade(0,h-.045,0,a,(.56-h*.57)*(.81+r()*.4),.12+.23*r(),far ? .21:.127,.79+h*.39,.1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function leafSurface(T,r){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d');
  c.fillStyle='#fbfff4';c.fillRect(0,0,64,64);
  for(let i=0;i<460;i++){
    c.fillStyle=r()<.5?'#666b5326':'#87956314';c.fillRect(r()*64,r()*64,1+r()*3,1);
  }
  c.strokeStyle='#86994b59';
  c.beginPath();c.moveTo(32,0);c.lineTo(32,64);
  for(let i=6;i<60;i+=8)for(const s of [-1,1]){
    c.moveTo(32,i);c.lineTo(32+30*s,i+12);
  }
  c.stroke();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.89,side:T.DoubleSide,vertexColors:true});
}

export function forestAssets(T,rng,bark,wind){
  const leaf=leafSurface(T,rng(21602)),ground=leaf.clone();
  ground.onBeforeCompile=shader=>{
    shader.uniforms.forestWind=wind;
    shader.vertexShader='uniform float forestWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin = instanceMatrix[3].xyz;
      transformed.x += .076*max(position.y,0.)*sin(forestWind*1.8+origin.z*.65+origin.x*.31);
    `);
  };
  const assets={};
  for(const kind of ['trunk','wood','crown','grass','fern','shrub']){
    const geometry=[false,true].map(far=>{
      const g=kind==='trunk'?trunk(T,far):kind==='wood'?wood(T,far):foliage(T,kind,far,rng(21602));
      g.userData.sharedForest=true;
      return g;
    });
    assets[kind]={geometry,material:kind==='wood'||kind==='trunk'?bark:kind==='crown'?leaf:ground};
  }
  // Reusable staging arrays, copied into each tile's own GPU instance buffers.
  assets.plants={};
  for(const kind of ['grass','fern','shrub'])assets.plants[kind]={
    transforms:new Float32Array(2048*16),colors:new Float32Array(2048*3),count:0
  };
  return assets;
}

// Swap shared buffers on the existing meshes. The bounds used for fog,
// visibility and shadows cover both resolutions and never need rebuilding.
export function forestDetail(mesh,distanceSq){
  const data=mesh.userData.forest;
  const far=distanceSq>(data.far?data.enter:data.exit);
  if(far!==data.far){
    data.far=far;
    mesh.geometry=data.geometry[Number(far)];
    mesh.count=far?data.reduced:data.full;
    return true;
  }
  return false;
}

export function plantTile(T,group,k,tile,world,assets,collide){
  const {rng,center,height,noise2,forgeClear,forgeX,hutReserve}=world;
  const seed=21500+k*4+tile,z0=k*100+15+tile*25;
  const r=rng(seed),trees=[];
  const stems=[],wood=[],twigs=[],crown=[],plants=assets.plants;
  for(const data of Object.values(plants))data.count=0;
  const o=new T.Object3D(),up=new T.Vector3(0,1,0),delta=new T.Vector3();
  const sample=groundSampler(group.children,z0,center);
  function place(list,color){
    o.updateMatrix();
    list.push({matrix:o.matrix.clone(),color});
  }
  function limb(list,a,b,w,color){
    delta.subVectors(b,a);
    o.position.lerpVectors(a,b,.5);
    o.scale.set(w,delta.length()*1.11,w);
    o.quaternion.setFromUnitVectors(up,delta.normalize());
    place(list,color);
  }
  for(let i=0;i<15;i++){
    const z=z0+2+r()*21,x=center(z)+(r()<.5?-1:1)*(8+r()*52);
    if(z<223||forgeClear(x,z)<25||(Math.abs(z-570)<4&&x>center(z)&&x<forgeX())||
      Math.hypot(x-center(425)-31,z-425)<24||(Math.abs(z-425)<5&&x>center(z)&&x<center(425)+31)||
      hutReserve(x,z,5)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<5)||noise2(x*.025,z*.025)<.28)continue;
    const y=height(x,z),original=8+r()*12,w=.38+r()*.58,h=original*heightScale;
    trees.push({x,z,w});
    collide(x,y,z,w,original);
    const tone=new T.Color().setHSL(.072+.04*noise2(x,z),.12,.74+.16*noise2(z,x));
    const a=new T.Vector3(x,y-.12,z);
    // Consume the original four bend samples for lean and silhouette variation.
    const yaw=tau*r(),lean=.9+r()*.2,reach=.9+r()*.2,twist=(r()-.5)*.44;
    o.position.copy(a);
    o.scale.set(w*lean,h*.937,w*reach);
    o.rotation.set(0,yaw,0);
    place(stems,tone);
    const stem=stems.at(-1).matrix;
    const socket=t=>new T.Vector3(axisX(t),t,axisZ(t)).applyMatrix4(stem);
    const leader=socket(1);
    // Crown the leader even when all six side branches start low.
    for(let j=0;j<2;j++){
      o.position.copy(leader);
      o.position.x+=h*(j-.5)*.108;
      o.position.y-=j*h*.072;
      o.rotation.set(.19-j*.43,i+j*2.3,.28-j*.59);
      o.scale.set(.201*h,.14*h,.188*h);
      place(crown,new T.Color().setHSL(.229+.043*noise2(x,z),.51,.36-j*.037));
    }
    for(let j=0;j<6;j++){
      const angle=j*1.047+r()*.5+twist,dx=Math.cos(angle),dz=Math.sin(angle);
      const rx=x+dx*w*2.5,rz=z+dz*w*2.5;
      const rootY=height(rx,rz);
      const mid=new T.Vector3(x+dx*w*1.2,(y+rootY)*.5+.15,z+dz*w*1.2);
      const root=new T.Vector3(rx,rootY-.12,rz);
      limb(wood,a.clone().add(new T.Vector3(0,.85,0)),mid,w*.41,tone);
      limb(wood,mid,root,w*.235,tone);
      const start=socket(.395+r()*.269);
      const elbow=start.clone().add(new T.Vector3(dx*h*.145,h*.13,dz*h*.145));
      const tip=elbow.clone().add(new T.Vector3(dx*h*.135,h*(.05+r()*.12),dz*h*.135));
      limb(wood,start,elbow,w*.36,tone);limb(wood,elbow,tip,w*.22,tone);
      for(let q=0;q<3;q++){
        const end=tip.clone().add(new T.Vector3((r()-.5)*h*.19,r()*h*.11,(r()-.5)*h*.19));
        limb(wood,elbow,end,w*.104,tone);
        for(const sign of [-1,1]){
          const twig=end.clone().add(new T.Vector3(-dz*h*.065*sign,-h*.035,dx*h*.065*sign));
          limb(twigs,end,twig,w*.045,tone);
        }
        o.position.copy(end);
        o.rotation.set((r()-.5)*1.1,r()*tau,(r()-.5)*1.1);
        o.scale.set(h*(.17+r()*.07),h*(.085+r()*.055),h*(.17+r()*.07));
        place(crown,new T.Color().setHSL(.22+r()*.075,.43+r()*.19,.25+r()*.15));
      }
    }
  }

  const scatter=rng(seed+71000);
  const tint=new T.Color();
  function patch(cx,cz,count,radius,shade){
    const hue=.201+.091*noise2(cx*.09,cz*.09);
    for(let i=0;i<count;i++){
      const a=scatter()*tau,d=radius*Math.sqrt(scatter());
      const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
      if(z<z0||z>=z0+25)continue;
      const v=scatter(),size=.65+scatter()*.81;
      const moss=shade&&v<.17,fern=v>.93,shrub=!moss&&!fern&&v>.89;
      const kind=fern?'fern':shrub||moss?'shrub':'grass';
      const width=size*(moss?1.13:shrub?1.03:.94);
      if(!plantClear(x,z,width*(kind==='grass' ? .46:.8),world))continue;
      tint.setHSL(hue+(scatter()-.5)*.035,.41+.19*scatter(),
        (.26+.145*scatter())*(moss ? .74:shade ? .89:1));
      o.position.set(x,sample(x,z)-.015,z);
      o.rotation.set(0,tau*scatter(),0);
      o.scale.set(width,size*(moss ? .105:shrub?1.21:.97),width);
      const data=plants[kind],index=data.count++;
      if(index*16===data.transforms.length){
        const transforms=new Float32Array(index*32),colors=new Float32Array(index*6);
        transforms.set(data.transforms);colors.set(data.colors);
        data.transforms=transforms;data.colors=colors;
      }
      o.updateMatrix();
      o.matrix.toArray(data.transforms,index*16);
      tint.toArray(data.colors,index*3);
    }
  }
  for(let i=0;i<280;i++){
    const z=z0+scatter()*25,x=center(z)+(scatter()<.5?-1:1)*(6+scatter()*59);
    const density=noise2(.082*x,.082*z);
    if(density>.21)patch(x,z,4+Math.floor(10*density),1.1+scatter()*2.5,density>.69);
  }
  for(const tree of trees)patch(tree.x,tree.z,38,tree.w+2.55,true);
  for(const side of [-1,1])for(let j=0;j<20;j++){
    const z=z0+scatter()*25;
    patch(center(z)+side*(5.2+scatter()*2.25),12,1.81,false);
  }
  // Stone shoulders of the forest portal and rubble around ruined huts.
  if(z0===215)for(const s of [-1,1])for(let j=0;j<9;j++)
    patch(center(217)+s*(6+j*1.6),216.6,13,1.4,true);
  for(const hut of world.hutSites)if(hut.ruin&&hut.z>z0-6&&hut.z<z0+31)
    for(const s of [-1,1])patch(hut.x,hut.z+s*(hut.w/2+2.6),32,2,true);

  function upload(kind,list,detail=[]){
    const count=list.count??list.length;
    if(!count)return;
    const {geometry,material}=assets[kind],tree=kind==='wood'||kind==='trunk'||kind==='crown';
    const full=count+detail.length;
    const m=new T.InstancedMesh(geometry[0],material,full);
    m.name=kind;
    if(!tree){
      m.instanceMatrix.array.set(list.transforms.subarray(0,full*16));
      m.instanceColor=new T.InstancedBufferAttribute(list.colors.slice(0,full*3),3);
    }else for(let i=0;i<full;i++){
      const item=i<list.length?list[i]:detail[i-list.length];
      m.setMatrixAt(i,item.matrix);m.setColorAt(i,item.color);
    }
    m.castShadow=tree;m.receiveShadow=true;
    m.geometry=geometry[1];m.computeBoundingBox();
    const box=m.boundingBox.clone();
    m.geometry=geometry[0];m.computeBoundingBox();m.boundingBox.union(box);
    m.boundingSphere=m.boundingBox.getBoundingSphere(new T.Sphere());
    const range=tree?11:8;
    m.userData.forest={geometry,full,reduced:count,far:false,
      enter:range**2,exit:(range+4)**2,limit:tree?73:61};
    group.add(m);
  }
  // Six submissions at most per 25 m tile, regardless of vegetation density.
  upload('trunk',stems);
  upload('wood',wood,twigs);
  upload('crown',crown);
  for(const kind of Object.keys(plants))upload(kind,plants[kind]);
}

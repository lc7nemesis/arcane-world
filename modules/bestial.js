// The skeleton uses model units. Stature and clearance are in world metres.
function lineage(kind,stature,shoulder,hip,width,upper,fur,light,tunicColor,tail,phase){
  return Object.freeze({species:'bestial',kind,stature,shoulder,hip,width,upper,fur,light,
    tunicColor,tail,phase,clearance:stature*.15*width,build:width,
    highKick:kind==='simian'?1.24:1.07});
}
export const bestials=Object.freeze([
  lineage('wolf',2.10,.279,.113,.97,.334,0x707781,0xe1ddd2,0x345773,.81,0),
  lineage('tiger',2.20,.302,.119,1.055,.337,0xe17a22,0xffe8c5,0x2b554e,1.02,1.8),
  lineage('lion',2.30,.322,.126,1.12,.344,0xd39848,0xffdc94,0x762832,.96,3.2),
  lineage('simian',1.80,.242,.097,.83,.429,0x71432d,0xc88e61,0x645032,1.19,4.9)
]);

const coats=new WeakMap();
export function furFinish(T){
  if(coats.has(T))return coats.get(T);
  // Stagger short streaks along the grain. Opaque, shared, mipmapped.
  const data=new Uint8Array(96*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<96;x++){
    const t=Math.floor((y+x%7)/6);
    const value=175+Math.floor(80*Math.abs(Math.sin(x*87.71+t*17.2)));
    const k=(y*96+x)*4;
    data[k]=data[k+1]=data[k+2]=value;data[k+3]=255;
  }
  const map=new T.DataTexture(data,96,128);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const finish=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.97});
  coats.set(T,finish);
  return finish;
}

export function beastHead(T,a,player,head,mat,mesh,form,strand,dye){
  const wolf=a.kind==='wolf',lion=a.kind==='lion',tiger=a.kind==='tiger',ape=a.kind==='simian';
  const fur=mat(a.fur),cream=mat(a.light),black=mat(0x211915),ear=mat(0x59372c);
  const nose=mat(ape?0x60392a:0x191921),iris=mat(wolf?0x90d6de:0xfbb544);
  const ivory=mat(0xffedca),mane=mat(0x633017),auburn=mat(0x994e1e);
  const coat=part=>{
    part.userData.fur=true;
    return dye(part,(x,y,z)=>.86+.14*Math.sin(45*x+19*z+9*y)+.08*Math.cos(y*63-z*31));
  };
  function oval(m,x,y,z,w,h,d,n=12){
    const o=mesh(new T.SphereGeometry(1,n,8),m,head,x,y,z);
    o.scale.set(w,h,d);
    return o;
  }
  const width=ape?.137:wolf?.148:lion?.183:.174;
  coat(form(player,fur,[[1.56,.123,.108,0],[1.65,width*.72,.102,0],
    [1.74,width*.7,.107,.007],[1.81,width*.81,.11,0]],14));
  const skull=form(head,fur,[[-.147,width*.47,.081,.035],[-.118,width*.74,.125,.021],
    [-.074,width*.94,.151,.012],[-.018,width,.158,.002],[.041,width,.157,-.005],
    [.09,width*.93,.144,-.014],[.137,width*.74,.116,-.021],
    [.165,width*.45,.072,-.021],[.177,.021,.022,-.019]],24,
    (p,u,v)=>{if(v<=0)return;
      const arch=Math.exp(-1200*(p.y+.033)**2);
      p.x*=1+(ape?.029:.061)*arch-.055*Math.exp(-900*(p.y-.082)**2);
      p.z+=v*(.014*arch-.024*Math.exp(-900*p.y*p.y)*Math.abs(u)
        +.012*Math.exp(-1500*(p.y-.055)**2));});
  coat(skull);
  if(lion){
    // Two swept layers around the ears, cheeks and neck.
    for(let i=0;i<30;i++){
      const angle=i*2.4,x=Math.cos(angle),y=Math.sin(angle);
      const z=i%2?.018:-.074;
      const length=.255+.033*Math.sin(7*angle);
      coat(strand(head,i%3?mane:auburn,[[x*.102,y*.104,z,.068],
        [x*.18,y*.165-.029,z-.014,.078],[x*.225,y*.215-.05,z-.065,.051],
        [x*length,y*length-.094,z-.139,.003]],8,7));
    }
    coat(oval(mane,0,-.149,.096,.131,.137,.089));
    // Swept temple locks frame the eyes without extending above the crown.
    for(const s of [-1,1])for(let k=0;k<4;k++){
      const x=.035+.031*k;
      coat(strand(head,k%2?mane:auburn,[[s*x,.108,.069,.032],
        [s*(x+.024),.148-k*.013,.052,.043],
        [s*(x+.075),.171-k*.024,-.027,.034],
        [s*(x+.098),.157-k*.039,-.115,.002]],6,5)).userData.trim=true;
    }
  }
  const tip=wolf?.326:ape?.184:lion?.244:.229;
  const jaw=lion?.121:ape?.074:.096;
  coat(oval(cream,0,-.117,tip*.63,jaw,.056,tip*.34));
  oval(black,0,-.092,tip*.72,jaw*.97,.028,tip*.27);
  if(!ape){
    coat(form(head,fur,[[-.076,.076,.102,tip-.114],[-.034,.083,.112,tip-.108],
      [.009,.059,.075,tip*.59],[.078,.038,.033,.116]],16));
  }else{
    coat(oval(cream,0,-.055,.116,.103,.088,.074));
    coat(oval(fur,0,.143,-.028,.111,.055,.107));
  }
  for(const s of [-1,1]){
    const line=(m,path,r=6)=>strand(head,m,path.map(([x,...p])=>[s*x,...p]),r);
    if(wolf){
      coat(form(head,fur,[[.076,.069,.062,-.022,s*.09],[.15,.064,.043,-.027,s*.103],
        [.205,.041,.026,-.04,s*.127],[.283,.004,.006,-.063,s*.151]],10));
      form(head,ear,[[.112,.039,.008,.032,s*.105],[.164,.037,.008,.016,s*.114],
        [.246,.002,.003,-.031,s*.144]],9);
    }else{
      const x=ape?.148:.149,y=ape?.006:.135;
      coat(oval(fur,s*x,y,-.025,.061,ape?.069:.062,.043));
      oval(ear,s*(x+.009),y,.006,.039,.047,.016);
      if(ape)oval(cream,s*.164,-.009,.022,.018,.025,.007);
    }
    if(!ape){
      for(let k=0;k<3;k++)coat(line(k===2?cream:fur,[
        [.09,.02-k*.036,.049,.055],[width*.88,-.01-k*.042,.053,.051],
        [width+.05-k*.012,-.059-k*.044,.015,.002]]));
      coat(oval(cream,s*.047,-.064,tip*.76,.061,.047,tip*.25));
      const root=tip-.017,fx=wolf?.061:lion?.079:.071;
      form(head,ivory,[[-.165,.001,.001,root-.012,s*fx],
        [-.132,.009,.01,root+.004,s*fx],[-.105,.014,.013,root+.005,s*fx],
        [-.076,.016,.016,root-.006,s*(fx+.006)]],8);
    }
    const ex=ape?.052:.068,ey=ape?.022:.016;
    if(ape)oval(cream,s*ex,.026,.124,.066,.058,.033);
    const socket=oval(black,s*ex,ey,.147,.042,ape?.035:.023,.017);
    socket.rotation.z=s*.22;
    oval(iris,s*ex,ey,.162,.021,ape?.023:.016,.009);
    oval(black,s*ex,ey,.17,ape?.014:.007,.014,.005);
    oval(ivory,s*ex-.006,ey+.008,.175,.004,.004,.003,6);
    coat(line(ape?fur:cream,[[.018,.044,.154,.009],[.061,.057,.156,.018],
      [.106,.069,.122,.012],[.135,.057,.078,.002]]));
    if(tiger){
      for(let k=0;k<3;k++){
        line(black,[[.016,.153-k*.028,.069+k*.023,.002],[.055,.127-k*.025,.093+k*.016,.011],
          [.115,.085-k*.026,.092,.006],[.157,.05-k*.029,.042,.002]]);
        line(black,[[.097,.016-k*.036,.128,.002],[.144,.006-k*.038,.102,.012],
          [.179,-.017-k*.038,.07,.003]]);
      }
    }
    if(!ape)for(let k=0;k<3;k++)oval(black,s*(.036+.015*k),-.071,tip-.004-k*.004,.003,.003,.003,6);
  }
  oval(nose,0,ape?-.028:-.035,tip,.052,ape?.022:.031,.024);
  for(const s of [-1,1])oval(black,s*.022,-.033,tip+.021,.01,.007,.004,8);
  if(ape)strand(head,black,[[-.059,-.086,.175,.002],[0,-.093,.193,.004],[.059,-.086,.175,.002]]);
}

// Adjust baked torso and limb cross-sections, leaving grip sockets rigid.
export function fitBeast(T,a,{player,waist,arms,elbows,legs,knees,feet,head}){
  const width=a.width;
  for(const node of [player,waist,...arms,...elbows,...legs,...knees,...feet]){
    for(const part of node.children){
      if(!part.isMesh)continue;
      const g=part.geometry,p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        const w=elbows.includes(node)?T.MathUtils.lerp(1,width,T.MathUtils.smoothstep(y,-.275,-.13)):width;
        const length=arms.includes(node)&&y<0?a.upper/.32:1;
        p.setXYZ(i,p.getX(i)*w,y*length,p.getZ(i)*(.5+.5*w));
      }
      g.computeVertexNormals();
    }
  }
  player.updateWorldMatrix(true,true);
  const crown=new T.Box3().setFromObject(head,true).max.y;
  const sole=new T.Box3().setFromObject(feet[0],true).min.y;
  player.userData.soleOffset=sole;
  player.scale.setScalar(a.stature/(crown-sole));
}

export function beastTail(a,hips,joint,form,mat,bake){
  const wolf=a.kind==='wolf',tiger=a.kind==='tiger',ape=a.kind==='simian';
  const links=[],count=ape?10:8,length=a.tail/count;
  const fur=mat(a.fur),dark=mat(a.kind==='lion'?0x552812:0x261d16),tip=mat(a.light);
  const radius=t=>wolf?.04+.066*Math.sin(Math.PI*t):
    ape?.03-.019*t:tiger?.043-.021*t:.036-.016*t;
  for(let i=0;i<count;i++){
    const bone=joint(i?links[i-1]:hips,0,i?0:.021,i?-length:-.13);
    const w=radius(i/count),v=radius((i+1)/count);
    const m=wolf&&i>=6?tip:a.kind==='tiger'&&i%2?dark:fur;
    const tuft=i===count-1&&a.kind==='lion';
    const part=form(bone,tuft?dark:m,[[-length-.011,i===count-1?.002:v,v*.78,0],
      [-length*.54,tuft?.067:v,tuft?.058:v,0],[.009,w,w,0]],10,(p,u,f,angle)=>{
        if(!wolf&&!tuft)return;
        const ridge=Math.cos(5*angle+i*.36)*(tuft?.007:.004);
        p.x+=ridge*u;p.z+=ridge*f;
      });
    part.geometry.rotateX(Math.PI/2);
    part.userData.fur=true;
    bake(bone);
    links.push(bone);
  }
  let time=a.phase;
  function animateTail(dt,speed){
    time+=dt*(ape?2.65:wolf?2.15:1.8);
    const run=Math.min(1,speed/5);
    for(let i=0;i<count;i++){
      const wave=time-i*.49;
      links[i].rotation.set((i===0?-.51+.26*run:i<4?-.12:ape?.35:.21)+.042*Math.sin(wave),
        (i===0?.5:.095)*Math.sin(wave)+.041*Math.cos(wave*.64),0);
    }
  }
  animateTail.root=links[0];
  return animateTail;
}

// Batches with the same topology (e.g. fitted tunics and belts) can use
// one GPU index buffer even though vertex positions and colours differ.
export function shareBestialIndices(actors){
  const pool=new Map();
  for(const actor of actors)actor.traverse(node=>{
    const g=node.geometry,index=g?.index;
    if(!index)return;
    const other=pool.get(index.count);
    if(!other){pool.set(index.count,index);return;}
    if(other.array.constructor!==index.array.constructor)return;
    for(let i=0;i<index.count;i++)if(other.array[i]!==index.array[i])return;
    g.setIndex(other);
  });
}

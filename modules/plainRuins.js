import {plainY,farBank} from './passage.js';
import {station} from './sentinel.js';

// Local coordinates relative to the bridge axis. Keep a six-metre envelope
// per site (including loose stones) and leave the rear of the plain vacant.
export function ruinLayout(rng){
  const random=rng(35179),sites=[];
  for(const side of [-1,1])for(const front of [true,false]){
    const count=front?2:4;
    for(let i=0;i<count;i++){
      for(let attempt=0;attempt<80;attempt++){
        const x=side*(14+random()*54);
        const z=front?farBank+6.3+random()*2:station+13+random()*19;
        if(sites.some(p=>Math.hypot(x-p.x,z-p.z)<14))continue;
        const angle=(random()-.5)*Math.PI;
        const kind=['wall','pillar','footing'][(sites.length+(side>0?1:0))%3];
        const half=kind==='pillar'?.93:2.25+random()*1.35;
        sites.push({kind,x,z,half,depth:kind==='pillar'?.93:.42+random()*.21,
          c:Math.cos(angle),s:Math.sin(angle)});
        break;
      }
    }
  }
  return sites;
}

export function hitsRuins(sites,x,z,pad,y=-Infinity){
  for(const p of sites){
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx)>5||Math.abs(dz)>5||y>p.top)continue;
    if(Math.abs(dx*p.c+dz*p.s)<p.half+pad&&
       Math.abs(dz*p.c-dx*p.s)<p.depth+pad)return true;
  }
  return false;
}

// Each quadrant is a single indexed mesh, culled independently. No changes
// to the shared mineral finish or to the monument's random sequence.
export function* buildRuins(T,parent,{axis,level,rng},material){
  const sites=ruinLayout(rng),random=rng(95861),chips=rng(815);
  parent.userData.ruins=sites;
  for(const side of [-1,1])for(const front of [true,false]){
    const positions=[],colors=[],uv=[],indices=[];
    function vertex(x,y,z,v){
      positions.push(axis+x,y,z);
      colors.push(v,v*.98,v*.92);
      uv.push(.33*x+.22*z,.35*y-.15*z+.09*x);
    }
    for(const site of sites){
      if(Math.sign(site.x)!==side||(site.z<station)!==front)continue;
      const {x,z,c,s,half,depth,kind}=site;
      const ground=plainY(level,x,z);
      site.top=ground;
      // Chipped corners, bevels and sloping fracture planes. The middle
      // sample on a long face can be driven inward to form an impact pit.
      function block(u,v,bottom,w,d,h,broken=false,round=false,loose=false){
        const cx=x+c*u-s*v,cz=z+s*u+c*v;
        const angle=loose?random()*Math.PI:0,ca=Math.cos(angle),sa=Math.sin(angle);
        const start=positions.length/3,n=loose?6:round?16:12;
        const rings=loose?2:4;
        const tone=.67+random()*.43,scar=Math.floor(random()*4)*3+1;
        const tilt=broken?(random()-.5)*.55:0;
        const bevel=loose?.27:.105;
        for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
          const a=i*2*Math.PI/n;
          let px=Math.sin(a),pz=-Math.cos(a);
          if(!round&&!loose){
            const b=i%3===1?0:(i%3===0?-.79:.79);
            const face=Math.floor(i/3);
            px=[b,1,-b,-1][face];pz=[-1,b,1,-b][face];
          }
          const dent=(i===scar||i===4&&broken)&&j===2&&!round;
          const r=(j===0||j===3?1-bevel:1)-random()*(loose?.26:.053)-(dent?.39:0);
          const dx=px*w*r*.5,dz=pz*d*r*.5;
          const lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
          const t=loose?j:j===0?0:j===1?.13:j===2?.83:1;
          const fracture=broken?tilt*px-.22*random():-.018*random();
          const y=bottom+h*t*(1+fracture);
          vertex(cx+c*lx-s*lz,y,cz+s*lx+c*lz,tone*(dent?.34:.76+.24*t));
          if(!loose)site.top=Math.max(site.top,y);
          const k=start+j*n+i,next=start+j*n+(i+1)%n;
          if(j)indices.push(k-n,k,next-n,next-n,k,next);
        }
        for(let i=1;i<n-1;i++){
          const top=start+(rings-1)*n;
          indices.push(start,start+i,start+i+1,top,top+i+1,top+i);
        }
      }
      if(kind==='pillar'){
        block(0,0,ground-.21,1.86,1.86,.55);
        block(0,0,ground+.32,1.68,1.68,.24,false,true);
        const drums=2+Math.floor(random()*5),h=.54+random()*.32;
        for(let j=0;j<drums;j++){
          const d=1.31-.047*j;
          block(0,0,ground+.55+j*h,d,d,h,j===drums-1,true);
        }
      }else{
        const h=.41+random()*.18;
        const rows=kind==='wall'?5+Math.floor(random()*4):2;
        let left=-half,right=half;
        const breach=chips()<.5?-1:1;
        for(let j=0;j<rows&&right-left>.55;j++){
          const count=Math.max(1,Math.round((right-left)/(1+random()*.55)));
          const w=(right-left)/count;
          for(let i=0;i<count;i++){
            const u=left+(i+.5)*w;
            const broken=j===rows-1||j>0&&(i===0||i===count-1||random()<.18);
            if(kind==='wall'&&j>0){
              // A diagonal collapse leaves a tall pier and a ragged low end.
              const maxRows=1+Math.floor((rows-1)*(1-breach*u/half)*.57);
              if(j>=maxRows)continue;
            }
            block(u,0,ground-.22+j*h,w-.016,depth*2,h+.015,broken);
          }
          left+=random()*.36;right-=random()*.32;
        }
      }
      for(let j=0;j<15;j++){
        const u=(random()-.5)*2*(half+.72),v=(random()<.5?-1:1)*(depth+random()*1.94);
        const size=.14+random()**2*.64;
        const y=plainY(level,x+c*u-s*v,z+s*u+c*v);
        block(u,v,y-.11*size,size,size*.69,size*.38,true,false,true);
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.name='Plain ruins';mesh.receiveShadow=true;
    parent.add(mesh);
    yield;
  }
}

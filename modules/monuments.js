import {sentinel} from './sentinel.js';
import {sculpt} from './sculpt.js';
import {portrait} from './portrait.js';

// The rendered centreline uses 220 intervals per 100 m strip, then 1 m
// forest rows. Project in world XZ after the bend and site relocation.
export function roadYaw(x,z,road){
  let best=Infinity,yaw=0;
  for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const u=a.x+dx*t-x,v=a.z+dz*t-z,d=u*u+v*v;
    if(d<best){best=d;yaw=Math.atan2(u,v);}
  }
  return yaw;
}

// Limit mineral contrast at portrait scale without changing the terrain texture.
const minerals=new WeakMap();
function patina(T,rock){
  if(!minerals.has(rock)){
    const tile=document.createElement('canvas');
    tile.width=tile.height=512;
    const ctx=tile.getContext('2d');
    ctx.fillStyle='#827c73';
    ctx.fillRect(0,0,512,512);
    ctx.globalAlpha=.42;
    ctx.drawImage(rock.image,0,0,512,512);
    const map=new T.CanvasTexture(tile);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;
    minerals.set(rock,map);
  }
  return minerals.get(rock);
}

export function carvings(T,mesh,rock,env){
  const {form,strand}=sculpt(T,mesh);
  const cache=new Map(),faces=new Map();
  const material=(color,roughness,metalness)=>new T.MeshStandardMaterial({
    color,roughness,metalness,map:patina(T,rock),bumpMap:rock,bumpScale:metalness ? .013 : .04,
    envMap:env,vertexColors:true
  });
  const stone=material(0xfff2db,.88,0),steel=material(0x96866c,.57,.52);
  const gilding=material(0xffbf56,.4,.72);
  gilding.color.multiplyScalar(4);
  // Collapse the static carvings by finish. Project the existing cracked
  // mineral surface in model space, including across the lathe seams.
  function bake(root){
    root.updateMatrixWorld(true);
    const groups=new Map(),p=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
    root.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material.metalness?o.material:stone;
      if(!groups.has(m))groups.set(m,{pos:[],norm:[],uv:[],rgb:[],idx:[]});
      const {pos,norm,uv,rgb,idx}=groups.get(m),offset=pos.length/3;
      const a=o.geometry.attributes;
      normal.getNormalMatrix(o.matrixWorld);
      for(let i=0;i<a.position.count;i++){
        p.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
        pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
        uv.push(.32*p.x+.21*p.z,.32*p.y-.13*p.z);
        const wear=.91+.065*Math.sin(12*p.x+7*p.z+3*p.y)+.055*Math.cos(24*p.y-6*p.z)
          +.07*n.y-.22*T.MathUtils.clamp(1-p.y,0,1);
        const c=wear*(o.userData.tone??1);
        rgb.push(c,c,c*(.97+.03*n.y));
      }
      if(o.geometry.index)for(const k of o.geometry.index.array)idx.push(offset+k);
      else for(let i=0;i<a.position.count;i++)idx.push(offset+i);
    });
    const result=new T.Group();
    for(const [m,b] of groups){
      const g=new T.BufferGeometry();
      for(const [name,data,size] of [['position',b.pos,3],['normal',b.norm,3],['uv',b.uv,2],['color',b.rgb,3]])
        g.setAttribute(name,new T.Float32BufferAttribute(data,size));
      g.setIndex(b.idx);g.computeBoundingSphere();
      mesh(g,m,result,0,0,0);
    }
    return result;
  }
  function model(key,build){
    if(!cache.has(key)){
      const group=new T.Group();
      build(group);
      cache.set(key,bake(group));
    }
    return cache.get(key).clone();
  }
  function levels(key,build){
    const lod=new T.LOD();
    lod.name=key;
    for(const far of [false,true]){
      const g=model(key+far,root=>build(root,far));
      g.visible=!far;
      lod.addLevel(g,far?19:0,.12);
    }
    return lod;
  }
  // Rounded rectangular sections keep pedestal footprints and collision boxes.
  function course(g,m,rows,round=false,steps=round?24:16){
    return form(g,m,rows.map(([y,w,d=w])=>[y,w,d,0]),steps,
      round?undefined:(p,u,v)=>{
        const r=Math.pow(u**12+v**12,-1/12);
        p.x*=r;p.z*=r;
      });
  }
  // Recessed below-grade footing closes the downhill gap on sloped sites.
  function base(kind){
    return model('base'+kind,g=>{
      if(kind==='guardian'){
        for(const angle of [0,Math.PI]){
          const panel=new T.Group();panel.rotation.y=angle;g.add(panel);
          inscription(panel);
        }
      }
      if(kind==='marker')course(g,stone,[[-.84,1.07],[-.03,1.07],[-.025,1.1],[.33,1.1],[.41,1.04],[.43,.98],[.53,.98],[.58,.84],[.64,.81],[.7,.85],[.76,.83],[.84,.69]]);
      else if(kind==='guardian')course(g,stone,[[-1.06,1.71,1.51],[-.26,1.71,1.51],[-.25,1.75,1.55],[.31,1.75,1.55],[.43,1.65,1.46],[.46,1.41,1.25],[.53,1.36,1.21],[.76,1.36,1.21],[.8,1.42,1.26],[.88,1.39,1.22],[.96,1.13,1],[1.02,1.18,1.05],[1.12,1.14,1.01]]);
      else {
        course(g,stone,[[0,1.05],[.12,1.05],[.17,.97],[.23,.93],[.54,.93],[.68,1.04],[.72,1.04]],true);
        course(g,gilding,[[.69,1.02],[.74,1.1],[.8,1.1],[.835,1.03]],true);
      }
    });
  }
  function badge(g,m,y,z,size){
    const ring=mesh(new T.TorusGeometry(size,.12*size,5,20),m,g,0,y,z);
    ring.userData.tone=.65;
    for(const s of [-1,1])strand(g,m,[[0,y+size,z,.022],[s*size*.6,y,z+.025,.038],[0,y-size,z,.022]],5,2);
  }
  function inscription(g){
    for(let j=-2;j<=2;j++){
      const x=j*.32;
      const glyph=points=>strand(g,stone,points.map(([u,y])=>[x+u,y,1.212,.017]),4,points.length-1).userData.tone=.46;
      glyph([[0,.573],[0,.728]]);
      if(j%2)glyph([[-.076,.7],[0,.61],[.076,.7]]);
      else glyph([[-.072,.637],[0,.728],[.072,.637]]);
    }
  }
  function marker(g,far){
    const rows=[[.81,.73],[.94,.73],[1.08,.63],[1.15,.69],[1.21,.65],[3.26,.51],[3.36,.63],[3.48,.63],[3.58,.55]];
    form(g,stone,rows.map(([y,w])=>[y,w,w,0]),far?12:40,(p,u,v,a)=>{
      if(!far&&p.y>=1.21&&p.y<=3.26){
        const r=1-.035*Math.cos(12*a);
        p.x*=r;p.z*=r;
      }
    });
    course(g,stone,[[3.53,.54],[3.69,.725],[3.83,.725],[3.88,.67],[3.92,.69],[4,.67],[4.05,.53],[4.875,.018]]);
    if(far)return;
    for(let j=0;j<4;j++){
      const panel=new T.Group();g.add(panel);panel.rotation.y=j*Math.PI/2;
      badge(panel,stone,2.61,.536,.233);
      if(j===0){
        // The taller central stave distinguishes the inscription on the road face.
        strand(panel,stone,[[0,1.32,.622,.025],[0,2.31,.563,.025]],5,1);
        for(const s of [-1,1])strand(panel,stone,[[s*.19,1.61,.58,.023],[s*.19,1.91,.553,.023],[s*.11,1.98,.566,.023]],5,2);
      }
      for(let i=0;i<3;i++){
        const y=2.17-i*.255,z=.574+i*.017;
        strand(panel,stone,[[-.15,y,z-.03,.032],[0,y-.11,z,.036],[.15,y,z-.03,.032]],5,2).userData.tone=.5;
      }
      for(const s of [-1,1])strand(panel,stone,[[s*.29,1.19,.57,.052],[s*.26,2.53,.49,.044],[s*.19,2.98,.5,.038],[0,3.23,.505,.045]],5,5);
    }
  }
  function face(g,m,warrior,beard,far){
    const head=new T.Group();g.add(head);
    head.position.set(0,warrior?4.58:3.46,.065);
    head.scale.setScalar(warrior?2.76:2.02);
    head.rotation.x=.085;
    if(far){
      form(head,m,[[-.15,.06,.07,.041],[-.05,.115,.118,.005],[.09,.129,.12,0],[.18,.07,.07,0]],10);
    }else{
      const key=warrior?'helmet':beard?'sage':'scribe';
      if(!faces.has(key)){
        const bust=new T.Group();
        portrait(T,new T.Group(),bust,{hairStyle:warrior?'bald':'swept',beardStyle:beard?'long':'none'},
          stone,color=>new T.MeshBasicMaterial({color}),form,strand,mesh);
        bust.traverse(o=>{if(o.isMesh){
          if(o.material.color.getHex()===0x201712)o.userData.tone=.38;
          o.material=m;
        }});
        faces.set(key,bust);
      }
      head.add(faces.get(key).clone());
    }
    if(warrior){
      form(g,steel,[[4.61,.411,.398,.04],[4.69,.453,.426,.04],[4.76,.43,.422,.04],
        [4.98,.34,.34,.025],[5.11,.19,.207,0],[5.15,.052,.105,0]],far?12:28);
      if(!far){
        strand(g,steel,[[0,4.47,.45,.048],[0,4.75,.47,.064],[0,5.03,.324,.063],[0,5.14,0,.038],[0,4.87,-.35,.04]],7,12);
        for(const s of [-1,1])form(g,steel,[[4.27,.058,.09,.145,s*.307],[4.52,.079,.213,.07,s*.338],[4.69,.086,.24,.045,s*.344]],10);
      }
    }
  }
  function relief(g,m,x,y,z,w,h,d,n=12){
    const o=mesh(new T.SphereGeometry(1,n,n/2),m,g,x,y,z);
    o.scale.set(w,h,d);return o;
  }
  function figure(g,far,id){
    const warrior=id<0,m=warrior?stone:gilding,role=id%3;
    const floor=warrior?1.1:.82,scale=warrior?1:.76;
    const body=new T.Group();g.add(body);body.position.y=floor;body.scale.setScalar(scale);
    // A single pleated surface narrows at the girdle, then opens over the shoulders.
    form(body,m,[[0,.91,.69,0],[.14,.92,.7,0],[.42,.86,.654,0],[1.07,.71,.54,0,.05],
      [1.62,.608,.467,0,.04],[1.95,.54,.411,0],[2.11,.53,.414,0],
      [2.35,.61,.463,.01],[2.61,.716,.506,.013],[2.82,.726,.446,0],
      [2.97,.48,.36,0],[3.06,.279,.262,.025],[3.38,.225,.23,.04]],far?16:56,(p,u,v,a)=>{
        const hem=Math.max(0,1-p.y/2);
        const ripple=far?0:(.022+.051*hem)*Math.cos(12*a+1.6*p.y+.71*Math.sin(3*a))+.014*Math.sin(7*a-p.y);
        p.x+=u*ripple;p.z+=v*ripple;
        p.y+=.044*Math.sin(2*a)*Math.min(1,p.y)*Math.min(1,3.38-p.y);
      });
    form(body,m,[[1.94,.578,.451,0],[1.98,.59,.472,0],[2.09,.58,.467,0],[2.125,.562,.447,0]],20).userData.tone=.65;
    if(!far){
      for(let i=0;i<3;i++)strand(body,m,[[-.61,2.85,.21,.068],[-.36,2.68-i*.1,.452,.05],
        [.07,2.62-i*.12,.504,.045],[.53,2.87,.3,.064]],6,9);
      badge(body,m,2.03,.46,.108);
    }
    face(g,m,warrior,id%2===0,far);
    for(const s of [-1,1]){
      const raised=role===1&&s===1;
      const x=warrior?s*.91:raised?.66:role===1?-.59:s*(role===0?.345:.247);
      const y=warrior?3.24:raised?3.12:role===2?2.36:2.24;
      const z=warrior?.414:raised?.49:role===1?.36:.515;
      const w=scale;
      const elbow=[s*.864*w,floor+2.01*w,.045,.212*w];
      if(!far){
        relief(g,m,s*.629*w,floor+2.688*w,0,.358*w,.314*w,.347*w);
        relief(g,m,elbow[0],elbow[1],elbow[2],.219*w,.224*w,.218*w,10);
      }
      strand(g,m,[[s*.31*w,floor+2.65*w,0,.245*w],[s*.73*w,floor+2.65*w,0,.308*w],
        elbow],far?7:14,far?3:7);
      strand(g,m,[elbow,[elbow[0]*.82+x*.18,(elbow[1]+y)/2,.291,.205*w],[x,y,z,.141*w]],far?7:14,far?3:7);
      relief(g,m,x,y,z,.157*w,.181*w,.135*w,far?8:12);
      if(!far){
        for(let j=0;j<4;j++){
          const h=y+(.099-j*.065)*w;
          strand(g,m,[[x+s*.125*w,h,z,.044*w],[x+s*.078*w,h,z+.124*w,.041*w],
            [x-s*.057*w,h-.018*w,z+.117*w,.033*w]],5,4);
        }
        strand(g,m,[[x-s*.115*w,y+.069*w,z,.063*w],[x-s*.106*w,y+.012*w,z+.128*w,.043*w]],6,2);
      }
    }
    if(warrior){
      const shield=new T.Group();shield.position.set(-.83,2.9,.624);g.add(shield);
      shield.scale.set(.8,1.35,1);
      relief(shield,steel,0,0,0,.65,.65,.148,far?10:20);
      relief(shield,stone,0,0,.154,.15,.11,.104);
      if(!far){
        mesh(new T.TorusGeometry(.604,.04,6,32),steel,shield,0,0,.052);
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          strand(shield,steel,[[0,0,.154,.036],[.35*Math.sin(a),.35*Math.cos(a),.128,.028],
            [.6*Math.sin(a),.6*Math.cos(a),.05,.023]],5,4);
        }
      }
      form(g,steel,[[1.08,.013,.012,.51,.91],[1.38,.079,.04,.51,.91],[2.91,.111,.046,.51,.91],
        [3.02,.061,.055,.51,.91],[3.52,.052,.05,.51,.91],[3.59,.088,.084,.51,.91],[3.67,.031,.033,.51,.91]],8);
      strand(g,steel,[[.615,2.97,.51,.059],[.91,3.056,.51,.074],[1.205,2.97,.51,.059]],7,6);
    }else if(role===0){
      for(const s of [-1,1]){
        const page=new T.Group();page.position.set(s*.176,2.28,.514);page.rotation.z=s*.18;g.add(page);
        course(page,m,[[-.07,.19,.235],[-.04,.19,.235],[.041,.173,.211],[.058,.161,.203]]);
      }
    }else if(role===1){
      form(g,m,[[.82,.073,.073,.546,.66],[.96,.045,.045,.546,.66],[3.35,.05,.05,.546,.66]],10);
      relief(g,m,.66,3.45,.546,.15,.211,.15);
    }else relief(g,m,0,2.38,.52,.243,.243,.243);
  }
  function monument(parent,kind,yaw,id=-1,instance){
    const pedestal=base(kind);
    if(instance){
      for(const o of pedestal.children)instance(o.geometry,o.material,parent.position.x,0,parent.position.z,1,1,1);
    }else parent.add(pedestal);
    const art=levels(id<0?kind:kind+id,kind==='marker'?marker:(g,far)=>figure(g,far,id));
    art.rotation.y=yaw-parent.rotation.y;
    parent.add(art);
  }
  function column(parent,x,z,h,yaw){
    const foot=model('foot',g=>course(g,stone,[[0,.675],[.19,.675],[.28,.6],[.36,.575],[.42,.625]]));
    foot.position.set(x,0,z);parent.add(foot);
    const shaft=levels('pillar'+h,(g,far)=>{
      const top=h+.36;
      form(g,stone,[[.35,.62,.62,0],[.45,.65,.65,0],[.56,.59,.59,0],
        [.62,.574,.574,0],[top-.19,.5,.5,0],[top-.09,.55,.55,0],[top,.581,.581,0]],far?12:48,
        (p,u,v,a)=>{
          if(!far&&p.y>=.62&&p.y<=top-.19){
            const d=.046*Math.cos(a*12);
            p.x+=u*d;p.z+=v*d;
          }
        });
      course(g,stone,[[top-.03,.54],[top+.09,.61],[top+.18,.61],[top+.24,.57]]);
      if(!far)badge(g,stone,top-.51,.543,.162);
    });
    shaft.position.set(x,0,z);shaft.rotation.y=yaw;parent.add(shaft);
  }
  // Keep the original blocks as logical collision proxies. Chip exposed
  // corners on visual copies only, then batch each ruin in site coordinates.
  function ruins(parent){
    const blocks=new T.Group();
    for(const o of parent.children){
      if(!o.visible||!o.isMesh)continue;
      o.visible=false;
      const copy=o.clone();
      copy.visible=true;
      copy.geometry=o.geometry.clone();
      const p=copy.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(x&&y&&z){
          const chip=.022+.018*Math.sin(31*x+7*y+13*z+copy.position.x);
          p.setXYZ(i,x-Math.sign(x)*chip,y-Math.sign(y)*chip,z-Math.sign(z)*chip);
        }
      }
      copy.geometry.computeVertexNormals();
      copy.userData.tone=.72+.14*Math.cos(19*o.position.x+7*o.position.y);
      blocks.add(copy);
    }
    parent.add(bake(blocks));
  }
  function lectern(parent){
    parent.add(model('lectern',g=>{
      course(g,gilding,[[0,1.9],[.14,1.9],[.23,1.83],[.28,1.69],[.36,1.65]],true,48);
      course(g,stone,[[.35,.8],[.46,.8],[.57,.722],[1.27,.722],[1.39,.8],[1.51,.8]],true,32);
      course(g,gilding,[[1.47,1.19,.81],[1.56,1.3,.9],[1.65,1.3,.9],[1.69,1.26,.86]]);
    }));
  }
  return {monument,column,ruins,lectern,
    sentinel:(parent,assets)=>sentinel(T,parent,assets,{form,strand,face,relief,stone,steel,bake})};
}

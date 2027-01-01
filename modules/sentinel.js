import {farBank,plainY} from './passage.js';

export const station=farBank+20, radius=4.65;
// Temporary start, measured from the bridge-facing lip of the pedestal.
export const spawnZ=station-radius-5;
export function hitsSentinel(dx,z,pad){
  const dz=z-station;
  return dx*dx+dz*dz<(radius+pad)**2;
}

// The paving uses the plain's own triangles. Keep the same positions,
// normals and collision surface all the way from the threshold to the plinth.
export function groupPaving(g){
  const land=[],path=[],idx=g.index.array,halfWidth=5;
  for(let i=0;i<idx.length;i+=6){
    // Use opposite corners to classify each whole cell exactly once.
    const a=idx[i],b=idx[i+4];
    const x=(g.attributes.uv.getX(a)+g.attributes.uv.getX(b))*4;
    const z=(g.attributes.position.getZ(a)+g.attributes.position.getZ(b))*.5;
    const dst=Math.abs(x)<halfWidth||Math.abs(z-station)<halfWidth?path:land;
    for(let j=0;j<6;j++)dst.push(idx[i+j]);
  }
  g.setIndex(land.concat(path));
  g.addGroup(0,land.length,0);
  g.addGroup(land.length,path.length,1);
}

export function pave(T,strip,rng){
  const g=strip.geometry;
  groupPaving(g);
  const random=rng(8726),c=document.createElement('canvas');
  c.width=c.height=512;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(512,512);
  for(let i=0;i<pixels.data.length;i+=4){
    const x=i/4%512,y=Math.floor(i/2048);
    const seam=Math.min(x%128,y%128);
    const v=148+random()*32+6*Math.sin(.05*x+Math.sin(y*.13))+7*Math.cos(y*.04+x*.028)
      +((x>>7)*7+(y>>7)*11)%16-(seam<2?48:0);
    pixels.data[i]=v;pixels.data[i+1]=v-5;pixels.data[i+2]=v-14;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  function fracture(x,y,a,n,w){
    ctx.beginPath();ctx.moveTo(x,y);
    for(let i=0;i<n;i++){
      a+=(random()-.5)*1.3;x+=Math.cos(a)*9;y+=Math.sin(a)*9;ctx.lineTo(x,y);
    }
    ctx.strokeStyle='#806e5977';ctx.lineWidth=w*3;ctx.stroke();
    ctx.strokeStyle='#342f29';ctx.lineWidth=w;ctx.stroke();
    if(w>1.2)for(const side of [-1,1])fracture(x,y,a+side*.65,Math.ceil(n*.55),w*.56);
  }
  for(let i=0;i<12;i++)fracture(random()*512,random()*512,random()*6.28,13,1+random()*2);
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const concrete=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,roughness:.94,vertexColors:true});
  strip.material=[strip.material,concrete];
  g.addEventListener('dispose',()=>{concrete.dispose();map.dispose();});
}

// Sculpt in the same portrait coordinates as the ancient roadside carvings.
export function* sentinel(T,parent,{axis,level,rng},{form,strand,face,relief,stone,steel,bake}){
  const random=rng(935),body=new T.Group(),base=new T.Group();
  const silver=steel.clone();
  silver.map=null;
  silver.color.set(0xbcc4c8).multiplyScalar(1.65);
  silver.metalness=.56;silver.roughness=.57;
  const band=(g,m,y,r,h)=>form(g,m,[[y,r,.999*r,0],[y+h,r,r,0]],48);
  const centerY=plainY(level,0,station);
  form(base,stone,[[-.6,radius,radius,0],[.22,radius,radius,0],[.39,4.48,4.48,0],
    [.48,4.15,4.15,0],[.67,3.95,3.95,0],[1.52,3.87,3.87,0],
    [1.68,4.17,4.17,0],[1.86,4.21,4.21,0],[2,4.08,4.08,0]],64,
    (p,u,v,a)=>{p.y+=.04*Math.sin(21*a)*Math.max(0,1-p.y/2);});
  band(base,silver,.66,3.965,.065);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    relief(base,stone,3.9*Math.sin(a),1.12,3.9*Math.cos(a),.105,.32,.105,8).userData.tone=.68;
  }
  // Low chips leave a clear central approach; larger fragments hug the footing.
  for(let i=0;i<65;i++){
    const a=random()*Math.PI*2,r=radius+.1+random()**2*3.6;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    if(z>0&&Math.abs(x)<2)continue;
    const size=(.05+random()*.35)/(r-radius+.65);
    const rock=new T.Mesh(new T.DodecahedronGeometry(1),stone);
    rock.scale.set(size,.55*size,1.25*size);
    rock.rotation.set(random(),a,random());
    rock.position.set(x,plainY(level,-x,station-z)-centerY,z);
    rock.userData.tone=.56+random()*.46;base.add(rock);
  }
  yield;
  face(body,stone,true,true,false);
  // Trim the nasal bar above the nose, leaving the carved profile exposed.
  for(const o of body.children)if(o.geometry?.type==='TubeGeometry'){
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++)if(a.getY(i)<4.72)a.setY(i,4.72+(a.getY(i)-4.72)*.55);
    o.geometry.computeVertexNormals();
  }
  // Fluted breastplate with a raised keel and a gouge across the ribs.
  const rows=[];
  for(let j=0;j<=28;j++){
    const t=j/28,y=3.05+t*.98;
    rows.push([y,.485+.205*Math.sin(t*2.35)-.2*t**9,.354+.12*Math.sin(t*2.84),0]);
  }
  form(body,stone,rows,52,(p,u,v)=>{
    const cut=Math.abs(p.y-3.56-.5*p.x+.018*Math.sin(p.x*39));
    const dent=Math.max(0,1-Math.hypot(p.x+.35,p.y-3.37)/.145);
    p.z+=v*(.056*Math.exp(-Math.abs(u)*9)+.014*Math.cos(u*20));
    if(v>0)p.z-=.115*dent+.115*Math.max(0,1-cut/.066);
  });
  form(body,stone,[[3.9,.37,.32,0],[4.08,.275,.26,0],[4.52,.24,.23,0]],24);
  form(body,stone,[[2.36,.76,.49,0],[2.71,.66,.46,0],[3.1,.49,.38,0]],52,
    (p,u,v,a)=>{const d=.043*Math.cos(16*a);p.x+=u*d;p.z+=v*d;p.y+=.04*Math.cos(a*5);});
  form(body,silver,[[2.98,.54,.42,0],[3.07,.535,.42,0]],28);
  // Draped mantle behind the staggered greaves.
  form(body,stone,[[1.55,.94,.165,-.64],[2.45,.78,.18,-.5],[3.88,.66,.18,-.22]],52,
    (p,u,v,a,k)=>{p.z+=.082*Math.sin(16*u+2*p.y);if(!k)p.y+=.13*Math.sin(9*a)+.21*u;}).userData.tone=.67;
  for(const s of [-1,1]){
    const x=.43*s,z=.16*s;
    form(body,stone,[[1.1,.234,.384,z+.12,x],[1.21,.24,.38,z+.12,x],[1.36,.176,.21,z,x],
      [1.54,.146,.166,z,x],[1.94,.218,.245,z,x*.92],[2.15,.185,.22,z,x*.9],
      [2.28,.216,.24,z+.04,x*.88],[2.72,.27,.26,0,x*.72]],22);
    relief(body,stone,x*.9,2.16,z+.18,.209,.225,.135);
    strand(body,silver,[[x,1.35,z+.214,.022],[x*.92,1.93,z+.25,.031],[x*.9,2.13,z+.314,.012]]);
    const elbow=[s*.84,3.21,.21,.191];
    relief(body,stone,s*.84,3.21,.21,.204,.21,.205,16);
    strand(body,stone,[[s*.48,3.79,0,.25],[s*.76,3.72,0,.261],elbow],16,10);
    const h=3.03+.105*s;
    strand(body,stone,[elbow,[s*.59,3.11,.519,.19],[s*.15,h,.746,.129]],16,10);
    // Bracer flanges follow the tapered forearm, with one band shorn away.
    for(let j=0;j<(s>0?3:2);j++){
      const t=.28+j*.18;
      const cuff=new T.Group();body.add(cuff);
      cuff.position.set(s*(.59-.44*t),3.11+(h-3.11)*t,.519+.227*t+.038);
      cuff.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-s*.44,h-3.11,.227).normalize());
      band(cuff,silver,-.018,.194-t*.055,.036);
    }
    relief(body,stone,s*.079,h,.76,.188,.126,.146);
    for(let j=0;j<4;j++)relief(body,stone,s*(.019+j*.045),h,.878,.034,.09,.049,8);
    // Torn lower edge and missing laminations on one pauldron.
    for(let i=0;i<(s<0?1:3);i++){
      const y=3.8-i*.133,cx=s*(.725+i*.043);
      form(body,stone,[[y-.09,.35,.36,0,cx],[y,.342,.352,0,cx],[y+.146,.267,.3,0,cx],
        [y+.233,.136,.154,0,cx],[y+.244,.04,.04,0,cx]],28,(p,u,v,a,k)=>{
        if(s<0&&k<3&&u<.21){p.x+=.11*(1-k/3);p.y+=(.132+.06*Math.cos(13*a))*(1-k/3);}
      });
      if(s>0)form(body,silver,[[y-.09,.355,.369,0,cx],[y-.05,.36,.37,0,cx]],28);
    }
    for(let i=0;i<3;i++){
      const y=3.68+i*.072;
      strand(body,silver,[[0,y-.13,.512,.019],[s*.22,y-.044,.462,.028],
        [s*.44,y+.02,.348,.021],[s*.57,y+.09,.233,.007]],6,8);
    }
  }
  yield;
  // Point-down longsword with a fractured quillon.
  form(body,stone,[[1.1,.025,.025,.78],[1.37,.125,.065,.78],[2.72,.152,.072,.78],
    [2.82,.102,.072,.78],[3.26,.071,.068,.78]],8);
  strand(body,silver,[[-.28,2.72,.78,.069],[0,2.804,.78,.088],[.38,2.73,.78,.052],[.48,2.62,.78,.02]]);
  relief(body,silver,0,3.294,.78,.108,.125,.103);
  const statue=bake(body),foot=bake(base);
  const weathered=stone.clone();
  // Branching mineral fissures on the carving only. Use the same tile for
  // albedo and recessed relief; the old monuments retain their original map.
  const tile=document.createElement('canvas');
  tile.width=tile.height=1024;
  const ctx=tile.getContext('2d');
  ctx.drawImage(stone.map.image,0,0,1024,1024);
  function split(x,y,a,len,w){
    ctx.beginPath();ctx.moveTo(x,y);
    for(let i=0;i<len;i++){
      const turn=a+random()*1.65-.825;
      x+=Math.cos(turn)*10;y+=Math.sin(turn)*10;
      ctx.lineTo(x,y);
    }
    ctx.lineWidth=w*2.7;ctx.strokeStyle='#3e332966';ctx.stroke();
    ctx.lineWidth=w;ctx.strokeStyle='#251f1b';ctx.stroke();
    if(w>1){
      split(x,y,a+.37,len*.8,w*.7);
      split(x,y,a-.78,len*.52,w*.47);
    }
  }
  for(let i=0;i<10;i++)split(random()*1024,random()*1024,random()*6.28,10,2+random()*3);
  const veins=new T.CanvasTexture(tile);
  veins.wrapS=veins.wrapT=T.RepeatWrapping;veins.colorSpace=T.SRGBColorSpace;
  weathered.map=weathered.bumpMap=veins;weathered.bumpScale=.11;
  for(const group of [statue,foot])for(const o of group.children)if(o.material===stone)o.material=weathered;
  for(const o of statue.children){
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      if(o.material===silver){
        const tarnish=.68+.24*Math.sin(29*x+13*y)*Math.cos(15*z-8*y);
        o.geometry.attributes.color.setXYZ(i,tarnish,tarnish,tarnish*.97);
      }
      if(o.material===weathered&&z>.24&&Math.abs(x)<.56&&y>3.22&&y<3.87){
        const cut=Math.abs(y-3.56-.5*x+.018*Math.sin(x*39));
        if(cut<.027)o.geometry.attributes.color.setXYZ(i,.24,.22,.19);
      }
      const wear=.006*Math.sin(72*x+13*y)*Math.cos(47*y-25*z);
      a.setXYZ(i,x+wear,y,z+wear);
    }
    o.geometry.computeBoundingSphere();
  }
  const bounds=new T.Box3().setFromObject(statue);
  const scale=15/(bounds.max.y-bounds.min.y);
  statue.scale.setScalar(scale);statue.position.y=2-bounds.min.y*scale;
  statue.name='Sentinel';
  const site=new T.Group();site.add(foot,statue);
  site.position.set(axis,centerY,station);site.rotation.y=Math.PI;
  foot.children[0].geometry.addEventListener('dispose',()=>{silver.dispose();weathered.dispose();veins.dispose();});
  parent.add(site);
  return weathered;
}

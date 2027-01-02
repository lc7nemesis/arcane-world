// Original intact sanctuary and ceremonial room from 4ad5527.
// Keep the local +Z doorway and the historical variant numbering.
import {templeEdge,templeBase} from './passage.js';
import {station} from './sentinel.js';

export const templeVariant=0;
export function atTemple(dx,z){
 return dx>=templeEdge-3 && dx<=templeEdge && Math.abs(z-station)<1.94;
}
export function templeSolid(dx,z,pad){
 const side=Math.abs(z-station);
 if(side>11.5+pad)return false;
 // The sealed portal opens a separately streamed room. Keep the aisle
 // between the two projecting columns accessible right up to the door.
 return (side<2.2+pad && dx>templeEdge-.14-pad) ||
   (Math.abs(dx-(templeEdge-.4))<.75+pad && Math.abs(side-3.1)<.75+pad) ||
   (dx>templeEdge-.405-pad && (Math.abs(side-5.2)<.625+pad||Math.abs(side-10)<.625+pad));
}
// The coarse backdrop is in world coordinates. Lower only high vertices
// of triangles crossing the foundation or its last 10 m of paving.
export function clearFoundation(backdrop,threshold,width=11.5,front=10,back=30){
 const {geometry,position}=backdrop,p=geometry.attributes.position,index=geometry.index.array;
 const ceiling=threshold.y-position.y-1;
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  // After the valley bend logical +X points along world -Z.
  if(Math.min(p.getX(a),p.getX(b),p.getX(c))>threshold.x+width||
     Math.max(p.getX(a),p.getX(b),p.getX(c))<threshold.x-width||
     Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>threshold.z+front||
     Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<threshold.z-back)continue;
  for(let n=i;n<i+3;n++){
   const k=index[n];
   if(p.getY(k)>ceiling)p.setY(k,ceiling);
  }
 }
 geometry.computeVertexNormals();
}

export function ancientTemple({THREE,rng,cinematicProbe,pbrSurface,surface,
 interiorFloorSteps,interiorFloor,floorSlab,interiorObstacles}){
 let metalTemplate,finishes;
function buildingMaterial(base,kind){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),r=rng(917+kind*73);g.scale(8,8);g.fillStyle=base;g.fillRect(0,0,128,128);
 if(kind===2||kind===4){for(let y=0;y<128;y+=16)for(let x=-32+(y/16%2)*16;x<128;x+=32){g.fillStyle='rgba(0,0,0,.48)';g.fillRect(x,y,32,16);g.fillStyle=base;g.fillRect(x+.65,y+.65,30.7,14.7);g.fillStyle='rgba(255,255,255,.15)';g.fillRect(x+1,y+1,30,.65);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x+1,y+14,30,.9);}}
 if(kind===0||kind===3){for(let x=0;x<128;x+=16){g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x,0,.7,128);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+.8,0,.45,128);}}
 for(let i=0;i<34000;i++){g.fillStyle=r()<.5?'rgba(0,0,0,.065)':'rgba(255,255,255,.065)';g.fillRect(r()*128,r()*128,kind===0||kind===3?.12+r()*.4:.2+r()*1.5,kind===0||kind===3?1+r()*14:.12+r()*.7);}
 for(let i=0;i<65;i++){let x=r()*128,y=r()*128;g.strokeStyle='rgba(25,19,15,.22)';g.lineWidth=.12+r()*.22;g.beginPath();g.moveTo(x,y);for(let j=0;j<4;j++){x+=(r()-.5)*(kind===0?1:4);y+=r()*3;g.lineTo(x,y);}g.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return new THREE.MeshStandardMaterial({map:t,roughness:kind===4?.72:.86});}
function polishMetal(m){if(m.metalness<.5)return m;m.normalMap=metalTemplate.normalMap;m.normalScale.set(.35,.35);m.roughnessMap=metalTemplate.roughnessMap;m.metalnessMap=metalTemplate.metalnessMap;m.roughness=Math.min(1,m.roughness/.31);m.metalness=1;m.needsUpdate=true;return m;}

 function* materials(){
  const templeSurfaceStore={userData:{}};
const templeMasonry=yield* interiorFloorSteps(templeSurfaceStore,true,256);templeMasonry.color.set(0xc5b99d);templeMasonry.bumpScale=.085;templeMasonry.roughness=.83;
const templeRoofStone=yield* interiorFloorSteps(templeSurfaceStore,false,256);templeRoofStone.color.set(0x879c8d);templeRoofStone.bumpScale=.09;
const templeDoorWood=buildingMaterial('#63432b',0);templeDoorWood.bumpScale=.09;
const celestialGold=new THREE.MeshStandardMaterial({color:0xd6ac51,metalness:.55,roughness:.38,emissive:0x51320a,emissiveIntensity:.18});
const celestialGems=[0x39c68a,0xd74755,0x5f9bea,0xe6b94e,0xb278df,0x75e1d8].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.32,roughness:.24,metalness:.25}));
if(cinematicProbe){for(const m of [celestialGold,...celestialGems]){m.envMap=cinematicProbe.texture;m.envMapIntensity=.65;m.needsUpdate=true;}}

  celestialGold.roughness=.32;celestialGold.metalness=.88;
const metalMicro=surface(631,'#bcbcbc','bark');
metalTemplate=pbrSurface(new THREE.MeshStandardMaterial({map:metalMicro}),.65,.31,.96);

  polishMetal(celestialGold);
  finishes={templeMasonry,templeRoofStone,templeDoorWood,celestialGold,celestialGems};
 }
 function release(){
  if(!finishes)return;
  const textures=new Set();
  const {templeMasonry,templeRoofStone,templeDoorWood,celestialGold,celestialGems}=finishes;
  for(const m of [templeMasonry,templeRoofStone,templeDoorWood,celestialGold,...celestialGems,metalTemplate]){
   for(const t of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap])if(t)textures.add(t);
   m.dispose();
  }
  for(const t of textures)t.dispose();
 }
 function* place(parent,{axis,level}){
  if(!finishes)yield* materials();
  const {templeMasonry,templeRoofStone,templeDoorWood,celestialGold,celestialGems}=finishes;
  const v=templeVariant,W=22+(v%3)*2,D=29+(v%2)*3,H=11+(v%3)*.65,door=4.4;
  const celestialIvory=templeMasonry,accent=templeRoofStone,buildWood=templeDoorWood;
  const urbanCylinder=new THREE.CylinderGeometry(.5,.5,1,12),urbanRing=new THREE.TorusGeometry(.5,.085,5,16);
  const crystalGeo=new THREE.OctahedronGeometry(.7),blockGeo=new THREE.BoxGeometry();
  const root=new THREE.Group(),batches=new Map();
  root.rotation.y=-Math.PI/2;
  root.position.set(axis+templeEdge+(D+1)/2,templeBase(level)-.02,station);
  parent.add(root);
  function instance(g,m,x,y,z,w,h,d){
   const key=g.uuid+m.uuid;
   if(!batches.has(key))batches.set(key,{g,m,matrices:[]});
   batches.get(key).matrices.push(new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
const templeBoxCache=new Map();
function templeBox(w,h,d){const key=[w,h,d].map(n=>Math.round(n*100)).join(',');if(templeBoxCache.has(key))return templeBoxCache.get(key);const g=new THREE.BoxGeometry(1,1,1),uv=g.attributes.uv;for(let face=0;face<6;face++){const a=face<2?d:w,b=face===2||face===3?d:h;for(let i=face*4;i<face*4+4;i++)uv.setXY(i,uv.getX(i)*a/6,uv.getY(i)*b/6);}templeBoxCache.set(key,g);return g;}

 const b=(x,z,w,d,y,hh,m=celestialIvory)=>instance(m.map?templeBox(w,hh,d):blockGeo,m,x,y+hh/2,z,w,hh,d);
 const gem=(x,z,y,size,i)=>instance(crystalGeo,celestialGems[((i%6)+6)%6],x,y,z,size,size*1.35,size);
 const col=(x,z)=>{b(x,z,1.45,1.45,0,.45,celestialGold,true);instance(urbanCylinder,templeMasonry,x,H*.47,z,1.05,H*.87,1.05);for(const y of [.65,H*.45,H-.65])b(x,z,1.22,1.22,y,.22,celestialGold);b(x,z,1.5,1.5,H-.45,.45,accent);};
 // Walkable floor at terrain level, solid walls with an unobstructed front doorway.
 b(0,0,W+1,D+1,-.22,.24,celestialIvory);
 for(const k of [-1,1]){for(const z of [-D*.38,-D*.13,D*.13,D*.38]){b(k*(W/2+.35),z,.65,1.15,0,H-.4,celestialIvory);b(k*(W/2+.35),z,.9,1.5,H-.65,.35,celestialGold);}for(const x of [k*(W/2-1),k*5.2]){b(x,D/2+.48,1.25,.85,0,H-.45,celestialIvory);b(x,D/2+.48,1.6,1.1,H-.7,.35,celestialGold);}}
 for(const k of [-1,1]){b(k*1.1,D/2+.33,1.85,.12,.55,3.65,buildWood);for(const y of [.6,2.3,4.1])b(k*1.1,D/2+.43,1.9,.12,y,.12,celestialGold);gem(k*1.1,D/2+.48,3.25,.28,v);}

 for(const k of [-1,1]){b(k*W/2,0,.65,D,0,H,celestialIvory,true);b(k*(W+door)/4,D/2,(W-door)/2,.75,0,H,celestialIvory,true);}
 b(0,-D/2,W,.75,0,H,celestialIvory,true);b(0,D/2,door,.75,4.8,H-4.8,celestialIvory);
 for(const y of [.25,3.7,H-.45]){for(const k of [-1,1]){b(k*W/2,0,.85,D,y,.18,celestialGold);b(k*(W+door)/4,D/2,(W-door)/2,.95,y,.18,celestialGold);}b(0,-D/2,W,.95,y,.18,celestialGold);}
 for(const k of [-1,1]){col(k*(door/2+.9),D/2+.9);for(const z of [-D*.32,0,D*.32])col(k*(W/2-1.4),z);
 for(let i=0;i<6;i++){const x=k*(3.8+i*(W/2-4.3)/5);b(x,D/2+.43,.68,.18,2.05,.95,celestialGold);gem(x,D/2+.63,2.52,.43,i+v);}
 }
 // Layered celestial crown and open clerestory roof, no extra dynamic lights.
 b(0,0,W+1.1,D+1.1,H,.36,accent);b(0,0,W+1.45,D+1.45,H+.36,.22,celestialGold);
 for(let i=0;i<4;i++){b(0,0,W*(.86-i*.18),D*(.86-i*.18),H+.58+i*.43,.43,i%2?accent:celestialIvory);}
 gem(0,0,H+3.1,1.05,v);instance(urbanRing,celestialGold,0,H+3.1,0,3.8,3.8,3.8);
 // Closed monumental portal; interiors are generated only upon entry.
 b(0,D/2,door,.55,0,4.8,buildWood,true);
 for(const k of [-1,1]){b(k*2.05,D/2+.32,.18,.14,0,4.8,celestialGold);b(k*.3,D/2+.34,.15,.2,1.9,.6,celestialGold);}
 for(const y of [.2,2.4,4.55])b(0,D/2+.32,door,.15,y,.18,celestialGold);

  for(const {g,m,matrices} of batches.values()){
   const part=new THREE.InstancedMesh(g,m,matrices.length);
   matrices.forEach((matrix,i)=>part.setMatrixAt(i,matrix));
   part.castShadow=part.receiveShadow=true;
   root.add(part);
  }
 }
const templeNames=['Origem','Tempo','Sangue','Guerra','Silêncio','Magia','Celestial','Luz','Vida','Eternidade'];
function buildTemple(v){
 const room=new THREE.Scene(),W=24+(v%3)*2,D=31+(v%2)*3,H=12+(v%3)*.65;
 room.userData={kind:'temple',v,halfW:W/2-.8,halfD:D/2-.8};interiorObstacles.length=0;
 const colors=[0x527a43,0xbda66b,0xa32136,0x963d29,0x9ba7b5,0x8050d5,0x435ba3,0xffd98b,0x39a86b,0xc58e47],c=colors[v];
 room.background=new THREE.Color(0x18151b);room.fog=new THREE.Fog(0x18151b,65,120);
 const M=(color,metalness=0,roughness=.7)=>polishMetal(new THREE.MeshStandardMaterial({color,metalness,roughness,envMap:metalness?cinematicProbe?.texture||null:null}));
 const gold=M(v===4?0xb8c6d4:0xd8aa4b,.84,.23),stone=M([0x77796b,0xb8a98b,0x3b3038,0x51403a,0x838995,0x625774,0x646b90,0xe4d6b7,0x536e53,0xb99865][v]),dark=M(0x29232b),accent=M(c,.25),glow=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.4});
 const floor=interiorFloor(room,[1,4,6,7,9].includes(v),256),wall=floor.clone();wall.color.copy(stone.color).lerp(new THREE.Color(0xffffff),.25);wall.bumpScale=.09;wall.roughness=.83;floor.color.copy(stone.color).lerp(new THREE.Color(0xffffff),.4);
 const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,20),ball=new THREE.SphereGeometry(1,28,20),cone=new THREE.ConeGeometry(.5,1,12),ring=new THREE.TorusGeometry(1,.045,8,48),gem=new THREE.OctahedronGeometry(1),batches=new Map(),o=new THREE.Object3D();
 function P(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){const k=g.uuid+m.uuid;let b=batches.get(k);if(!b)batches.set(k,b={g,m,matrices:[]});o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();b.matrices.push(o.matrix.clone());}
 const localBoxes=new Map();function wallBox(w,h,d){const key=[w,h,d].join(',');if(localBoxes.has(key))return localBoxes.get(key);const g=box.clone(),uv=g.attributes.uv;for(let f=0;f<6;f++)for(let i=f*4;i<f*4+4;i++)uv.setXY(i,uv.getX(i)*(f<2?d:w)/6,uv.getY(i)*(f===2||f===3?d:h)/6);localBoxes.set(key,g);return g;}
 const B=(m,x,y,z,w,h,d)=>P(m===wall?wallBox(w,h,d):box,m,x,y,z,w,h,d),C=(m,x,y,z,w,h)=>P(cyl,m,x,y,z,w,h,w),solid=(x,z,w,d)=>interiorObstacles.push([x,z,0,w/2,d/2]);
 floorSlab(room,floor,0,0,W,D);B(stone,0,-.25,0,W,.45,D);
 for(const k of [-1,1]){B(wall,k*W/2,H/2,0,.6,H,D);B(wall,0,H/2,k*D/2,W,H,.6);for(const y of [.35,H*.55,H-.35]){B(gold,k*(W/2-.4),y,0,.15,.13,D);B(gold,0,y,k*(D/2-.4),W,.13,.15);}for(const z of [-D*.32,0,D*.32]){const x=k*(W/2-1.8);C(stone,x,.25,z,1.7,.5);C(stone,x,H/2,z,1.05,H-.8);for(const y of [.6,H*.48,H-.6])C(gold,x,y,z,1.35,.22);C(gold,x,H-.25,z,1.7,.5);solid(x,z,1.7,1.7);B(accent,k*(W/2-.38),3,z,.18,3.4,2);P(gem,glow,k*(W/2-.65),4.1,z,.45,.8,.45);}}
 B(dark,0,H+.2,0,W+.5,.5,D+.5);for(let z=-D/2+2;z<D/2;z+=4){B(stone,0,H-.25,z,W,.45,.55);B(gold,0,H-.51,z,W,.08,.25);}
 for(const k of [-1,1]){B(gold,k*2.5,.018,0,.09,.025,D-2);B(gold,k*(W/2-1),.018,0,.07,.025,D-2);}
 for(const r of [2.2,3.2,4.3])P(ring,gold,0,.04,0,r,r,r,Math.PI/2);
 // Shared ceremonial altar and throne.
 B(stone,0,.45,0,3.1,.9,1.7);B(gold,0,.95,0,3.4,.18,2);solid(0,0,3.4,2);
 const tz=-D/2+3;B(stone,0,.25,tz,3.5,.5,2.6);B(accent,0,.9,tz,2.3,.8,1.7);B(gold,0,2.5,tz-.7,2.4,3.2,.45);for(const k of [-1,1])B(gold,k*1.1,1.4,tz,.35,.7,1.5);solid(0,tz,3.5,2.6);
 // Sculpted guardians with heads, faces, robes, arms and hands.
 const robe=new THREE.LatheGeometry([new THREE.Vector2(.65,0),new THREE.Vector2(.61,.18),new THREE.Vector2(.52,.55),new THREE.Vector2(.40,1.05),new THREE.Vector2(.32,1.65),new THREE.Vector2(.35,1.8)],32);
 for(const k of [-1,1]){const x=k*(W/2-3.2),z=-D*.23;C(stone,x,.35,z,2.5,.7);C(gold,x,.76,z,2.5,.14);
 const E=(u,y,d,a,b,c,rx=0,rz=0)=>P(ball,gold,x+u,y,z+d,a,b,c,rx,0,rz);
 P(robe,gold,x,.83,z,1.15,1.1,.85);E(0,2.95,0,.52,.67,.31);E(0,3.45,0,.16,.24,.16);E(0,3.8,0,.30,.39,.28);E(0,3.76,.17,.24,.28,.15);E(0,3.79,.31,.067,.11,.09);E(0,3.62,.25,.12,.04,.07);E(0,3.57,.19,.15,.10,.12);E(0,4.05,-.035,.31,.18,.28);
 for(const j of [-1,1]){E(j*.28,3.8,0,.06,.11,.08);E(j*.12,3.84,.24,.08,.035,.055);E(j*.12,3.91,.22,.10,.035,.06);E(j*.46,3.17,0,.23,.24,.26);E(j*.55,2.91,.01,.16,.38,.17,0,j*.20);E(j*.52,2.65,.25,.13,.31,.14,-.9,-j*.35);E(j*.40,2.51,.47,.11,.15,.10);for(let f=0;f<4;f++)E(j*.40+(f-1.5)*.045,2.43,.53,.025,.09,.035);E(j*.25,.94,.24,.19,.12,.32);}
 for(let j=0;j<12;j++){const a=j*Math.PI/6;E(Math.sin(a)*.51,1.65,Math.cos(a)*.35,.07,.72,.065,0,-.13*Math.sin(a));}
 if(v===3||v===2){B(gold,x,2.6,z+.55,.14,1.8,.12);B(gold,x,2.4,z+.55,.65,.12,.17);}else if(v%2===0){P(ball,accent,x,2.65,z+.58,.24,.24,.24);}else{B(gold,x,2.55,z+.55,.68,.13,.43);}
 solid(x,z,2.5,2.5);}
 // Unique monuments, each tied to its approved identity.
 for(const k of [-1,1]){const x=k*4.5,z=3.5;C(stone,x,.35,z,2.4,.7);solid(x,z,2.4,2.4);
 if(v===0||v===8){C(accent,x,2,z,.55,3);for(let j=0;j<7;j++){const a=j*2.4;P(cyl,accent,x+Math.sin(a)*.65,1.2+j*.32,z+Math.cos(a)*.65,.24,1.7,.24,.65,a,.65);P(ball,v===8?glow:accent,x+Math.sin(a)*.95,2.5+j*.16,z+Math.cos(a)*.95,.55,.35,.55);}}
 else if(v===1){for(const y of [1,3.7])C(gold,x,y,z,1.8,.18);P(cone,glow,x,1.8,z,1.2,1.5,1.2);P(cone,glow,x,3,z,1.2,1.5,1.2,Math.PI);for(const a of [-1,1])C(gold,x+a*.8,2.35,z,.12,2.7);}
 else if(v===3){B(gold,x,2.5,z,.42,3.4,.18);B(gold,x,1.4,z,1.7,.22,.35);P(gem,gold,x,4.25,z,.3,.6,.18);P(ball,accent,x,2.3,z+.35,.85,1.1,.22);}
 else if(v===6||v===7){P(ball,glow,x,2.5,z,.62,.62,.62);for(let j=0;j<3;j++)P(ring,gold,x,2.5,z,1.25,1.25,1.25,j*.8,j*.7);if(v===7)for(let j=0;j<12;j++){const a=j*Math.PI/6;P(cone,gold,x+Math.sin(a)*1.4,2.5+Math.cos(a)*1.4,z,.24,.65,.24,0,0,-a);}}
 else if(v===4){P(ball,gold,x,2.1,z,.7,1.2,.55);P(ball,dark,x,3.35,z,.38,.48,.35);B(gold,x,3.32,z+.34,.52,.07,.08);}
 else if(v===9){P(cone,gold,x,2.4,z,1.4,3.4,1.4);for(let j=0;j<6;j++)B(accent,x,1+j*.35,z+.5,.5,.08,.08);}
 else{for(let j=0;j<5;j++)P(gem,glow,x+Math.sin(j*2.4)*.65,1.5+j*.38,z+Math.cos(j*2.4)*.55,.42,.8,.42,0,j,.18);}}
 const doorMat=interiorFloor(room,false,256);doorMat.color.set(0x795339);B(doorMat,0,2.5,D/2-.42,4.4,5,.28);for(const k of [-1,1]){B(gold,k*2.3,2.5,D/2-.65,.24,5,.35);B(gold,k*.3,2.1,D/2-.65,.15,.55,.2);}B(gold,0,5.1,D/2-.65,4.8,.25,.35);
 for(const {g,m,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;room.add(mesh);}
 room.add(new THREE.HemisphereLight(0xffead0,0x69617b,1.65));const key=new THREE.DirectionalLight(0xffe2b5,1.7);key.position.set(4,9,6);room.add(key);const fill=new THREE.DirectionalLight(c,.75);fill.position.set(-4,6,-5);room.add(fill);return room;
}

 return {place,release,enter:()=>buildTemple(templeVariant),name:'Templo da '+templeNames[templeVariant]};
}

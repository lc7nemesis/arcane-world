// Arcane World V0.10 — Arquitetura ancestral
const loading = document.querySelector('#loading-screen');
async function start() {
const THREE = await import('three');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x46585b);
scene.fog = new THREE.Fog(0x46585b, 24, 78);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled = true;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector('#game-container').appendChild(renderer.domElement);
const camera = new THREE.OrthographicCamera();
function resize(){const a=innerWidth/innerHeight; const h=Math.max(9,9/a); camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.near=.1;camera.far=300;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
addEventListener('resize',resize);resize();
const ambient=new THREE.HemisphereLight(0xb2c9dc,0x40362e,1.25);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xffd5a0,2.6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.bias=-.0005;scene.add(sun,sun.target);
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});
// Locally generated, seamless painterly surface texture.
const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=512;
const tc=texCanvas.getContext('2d');tc.fillStyle='#d8d8d8';tc.fillRect(0,0,512,512);
const tr=rng(4451);for(let i=0;i<42000;i++){const x=tr()*512,y=tr()*512,v=130+Math.floor(tr()*125);tc.fillStyle=`rgba(${v},${v},${v},0.25)`;tc.fillRect(x,y,1+tr()*4,1+tr()*5);}
// Fine mineral grains and irregular organic patches, baked once.
for(let i=0;i<6500;i++){const x=tr()*512,y=tr()*512,rad=.5+tr()*2.8;tc.fillStyle=tr()<.5?'rgba(65,59,48,.18)':'rgba(248,240,218,.19)';tc.beginPath();tc.ellipse(x,y,rad,rad*.45,tr()*Math.PI,0,Math.PI*2);tc.fill();}
const groundTex=new THREE.CanvasTexture(texCanvas);groundTex.wrapS=groundTex.wrapT=THREE.RepeatWrapping;groundTex.repeat.set(16,16);groundTex.colorSpace=THREE.SRGBColorSpace;groundTex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const grass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:groundTex});
function river(z){return 19+12*Math.sin(z*.025)+5*Math.sin(z*.061);}
function road(x){return -12+9*Math.sin(x*.035);}
// Sites occupy the interior of a chunk, with a clear buffer around the river.
function architectureSite(cx,cz){
 const a=rng(Math.imul(cx,91873)^Math.imul(cz,31799)^7123);
 const fixed=cx===-1&&cz===0?0:cx===0&&cz===-1?1:cx===-1&&cz===-1?2:cx===1&&cz===0?3:-1;
 if(fixed<0&&a()>.36)return null;
 const x=cx*64+32,z=cz*64+32;
 if(Math.abs(x-river(z))<25||(fixed<0&&Math.abs(z-road(x))<19))return null;
 return {x,z,type:fixed>=0?fixed:Math.floor(a()*6)};
}
function naturalHeight(x,z){const d=Math.abs(x-river(z));const hills=1-Math.exp(-(x*x+z*z)/3200);const base=1.3*Math.sin(x*.045)*Math.cos(z*.038)+.55*Math.sin((x+z)*.11)+.35*Math.cos(z*.15)+hills*(19*Math.pow(Math.max(0,Math.sin(x*.021+z*.013)*Math.cos(z*.024)),3)+3*Math.sin(x*.028-z*.019));const blend=1-Math.exp(-Math.pow(d/5.8,4));return -2.2*(1-blend)+base*blend;}
const siteCache=new Map();
function getSite(cx,cz){const key=cx+','+cz;if(!siteCache.has(key))siteCache.set(key,architectureSite(cx,cz));return siteCache.get(key);}
function height(x,z){const h=naturalHeight(x,z),s=getSite(Math.floor(x/64),Math.floor(z/64));if(!s)return h;const d=Math.max(Math.abs(x-s.x),Math.abs(z-s.z));const t=1-THREE.MathUtils.smoothstep(d,13,23);return THREE.MathUtils.lerp(h,naturalHeight(s.x,s.z),t);}
function terrain(cx,cz){const g=new THREE.PlaneGeometry(64,64,64,64);g.rotateX(-Math.PI/2);const a=g.attributes.position, colors=[];const c=new THREE.Color();for(let i=0;i<a.count;i++){const x=cx*64+a.getX(i)+32,z=cz*64+a.getZ(i)+32; a.setY(i,height(x,z));const n=.5+.25*Math.sin(x*.13+Math.sin(z*.09))+.2*Math.cos(z*.19+x*.05);const biome=.5+.5*Math.sin(x*.009+z*.006)*Math.cos(z*.011);c.setHSL(.10+biome*.15+n*.035,.18+n*.13,.19+n*.13);const d=Math.abs(x-river(z));if(d<6)c.lerp(new THREE.Color(0x68665a),Math.max(0,1-Math.abs(d-4)/3));else if(Math.abs(z-road(x))<3)c.lerp(new THREE.Color(0x82715d),Math.min(1,(3-Math.abs(z-road(x)))*.8));else if(Math.sin(x*1.7+z*2.3)>.7)c.multiplyScalar(.86);const slope=Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1));if(d>6&&Math.abs(z-road(x))>3)c.lerp(new THREE.Color(0x777778),Math.min(.8,Math.max(0,slope-.45)));if(d>6&&Math.abs(z-road(x))>3){const patch=Math.sin(x*.39+Math.cos(z*.21)*2)*Math.cos(z*.31);c.lerp(new THREE.Color(0x65573e),Math.max(0,patch-.25)*.32);}colors.push(c.r,c.g,c.b);}g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
const bark=mat(0x493c36), leaves=[mat(0x34463c),mat(0x465747)], stone=mat(0x777c80), gold=mat(0xc9a55c), cloth=mat(0x55468c), skin=mat(0xd4ac85), boots=mat(0x343044);
const trunkGeo=new THREE.CylinderGeometry(.18,.32,2.8,6), leafGeo=new THREE.IcosahedronGeometry(1.65,1), rockGeo=new THREE.DodecahedronGeometry(1), groundGeo=new THREE.PlaneGeometry(64,64);
groundGeo.rotateX(-Math.PI/2);
function mesh(g,m,parent,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
// Procedural organic surfaces: shared geometry and textures.
function surface(seed,base,kind){const c=document.createElement('canvas');c.width=c.height=128;const t=c.getContext('2d'),r=rng(seed);t.fillStyle=base;t.fillRect(0,0,128,128);for(let i=0;i<2200;i++){const x=r()*128,y=r()*128,v=Math.floor(60+r()*170);t.fillStyle=`rgba(${v},${v},${v},${.08+r()*.25})`;t.fillRect(x,y,kind==='bark'?1+r()*2:2+r()*5,kind==='bark'?8+r()*35:1+r()*4);}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;return tex;}
bark.map=surface(19,'#b0a59a','bark');stone.map=surface(24,'#b9b9b9','rock');bark.bumpMap=bark.map;bark.bumpScale=.075;stone.bumpMap=stone.map;stone.bumpScale=.045;

function organic(g,seed,amount){const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);const k=1+amount*(Math.sin(x*7+y*4+seed)*Math.cos(z*5-y*3)+.4*Math.sin(z*13+x*8));a.setXYZ(i,x*k,y*k,z*k);}g.computeVertexNormals();return g;}
const canopy=organic(new THREE.IcosahedronGeometry(1.65,2),3,.10), crag=organic(new THREE.IcosahedronGeometry(1,1),7,.25);
for(const m of leaves){m.map=surface(98,'#a8b29a','rock');}
const moss=mat(0x4d6240), twig=mat(0x4b4036);
const fernGeo=new THREE.BufferGeometry(),fv=[];for(let j=0;j<7;j++){const a=j*2.399;for(let k=1;k<8;k++){const u=k/8,d=u*.85,y=Math.sin(u*2.4)*.48,w=.19*Math.sin(u*Math.PI);for(const sign of [-1,1]){const X=Math.cos(a),Z=Math.sin(a);fv.push(X*d,y,Z*d,X*(d+.12)-Z*w*sign,y+.035,Z*(d+.12)+X*w*sign,X*(d+.15),y+.02,Z*(d+.15));}}}fernGeo.setAttribute('position',new THREE.Float32BufferAttribute(fv,3));fernGeo.computeVertexNormals();const fernMat=new THREE.MeshStandardMaterial({color:0x496344,side:THREE.DoubleSide,roughness:1});
const player=new THREE.Group();scene.add(player);
const legs=[],arms=[];const leather=mat(0x30282b),trim=mat(0xa98b50),hood=mat(0x302b48),robe=mat(0x423653);robe.map=surface(77,'#bcb5b5','cloth');
mesh(new THREE.CylinderGeometry(.29,.43,.83,12),robe,player,0,1.19,0);
mesh(new THREE.CylinderGeometry(.38,.53,.65,12),robe,player,0,.73,0);
mesh(new THREE.CylinderGeometry(.41,.41,.105,12),leather,player,0,1.03,0);
mesh(new THREE.BoxGeometry(.18,.15,.09),trim,player,0,1.03,.42);
mesh(new THREE.SphereGeometry(.29,16,12),hood,player,0,1.84,-.035).scale.set(1.13,1.23,1.05);
mesh(new THREE.SphereGeometry(.205,12,10),skin,player,0,1.81,.17).scale.set(.82,1.13,.65);
mesh(new THREE.ConeGeometry(.34,.43,12),hood,player,0,2.12,-.07).rotation.x=-.25;
const cape=mesh(new THREE.CylinderGeometry(.31,.57,1.22,12,1,true,Math.PI/2,Math.PI),new THREE.MeshStandardMaterial({color:0x292638,side:THREE.DoubleSide,roughness:1}),player,0,.99,0);cape.rotation.y=Math.PI/2;
for(const side of [-1,1]){const leg=new THREE.Group();leg.position.set(side*.2,.65,0);player.add(leg);legs.push(leg);mesh(new THREE.CylinderGeometry(.115,.1,.48,8),leather,leg,0,-.22,0);mesh(new THREE.BoxGeometry(.23,.19,.36),boots,leg,0,-.53,.075);const arm=new THREE.Group();arm.position.set(side*.4,1.45,0);player.add(arm);arms.push(arm);mesh(new THREE.SphereGeometry(.23,12,8),trim,arm,0,0,0).scale.set(1.15,.65,1);mesh(new THREE.CylinderGeometry(.12,.095,.46,10),robe,arm,side*.055,-.26,0);mesh(new THREE.CylinderGeometry(.12,.11,.16,10),leather,arm,side*.055,-.48,0);mesh(new THREE.SphereGeometry(.095,10,8),skin,arm,side*.055,-.59,0);mesh(new THREE.SphereGeometry(.026,8,6),boots,player,side*.075,1.85,.285);}
const silver=mat(0x777d85);
for(const side of [-1,1]){mesh(new THREE.BoxGeometry(.045,.48,.045),trim,player,side*.15,1.36,.30).rotation.z=side*.18;mesh(new THREE.SphereGeometry(.034,8,6),skin,player,side*.045,1.77,.29);mesh(new THREE.BoxGeometry(.15,.07,.07),silver,arms[side===-1?0:1],side*.055,-.43,.075);}
mesh(new THREE.BoxGeometry(.07,.12,.08),skin,player,0,1.80,.30);
mesh(new THREE.OctahedronGeometry(.095),trim,player,0,1.46,.33);
player.scale.setScalar(1.15);
const waterMat=new THREE.ShaderMaterial({uniforms:{time:{value:0}, daylight:{value:1}},side:THREE.DoubleSide,vertexShader:`varying vec3 wp; void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`varying vec3 wp; uniform float time; uniform float daylight;
void main(){float center=19.+12.*sin(wp.z*.025)+5.*sin(wp.z*.061);float d=abs(wp.x-center);float t=time*.65;float a=sin(wp.x*2.4+wp.z*.7+t+sin(wp.z*.8-t)*1.3);float b=sin(wp.x*4.7-wp.z*1.1+t*.8+sin(wp.z*1.6)*.8);float wave=pow(max(0.,a*.65+b*.35),5.);float bank=smoothstep(2.4,3.7,d);vec3 c=mix(vec3(.018,.065,.085),vec3(.085,.18,.15),bank);c+=vec3(.12,.17,.17)*wave;
float ripple=sin(wp.z*8.0+wp.x*3.0-t*2.0+sin(wp.x*5.0+t));
float glint=pow(max(0.,ripple),12.)*pow(max(0.,a),3.);
c+=vec3(.09,.13,.15)*glint*daylight;float foam=smoothstep(3.35,3.65,d+sin(wp.z*2.8+t)*.12)*(.35+.65*pow(.5+.5*sin(wp.z*1.7-t),3.));c=mix(c,vec3(.38,.51,.48),foam*.65);gl_FragColor=vec4(c*mix(.32,1.,daylight),1.);
#include <colorspace_fragment>
}`});
const crystalMat=new THREE.MeshStandardMaterial({color:0x6ad9e8,emissive:0x1688b5,emissiveIntensity:.65,roughness:.25});
const crystalGeo=new THREE.OctahedronGeometry(.7), blockGeo=new THREE.BoxGeometry(1,1,1), bushGeo=new THREE.IcosahedronGeometry(.65,0);
const bushMat=mat(0x46533b), flowerMat=mat(0xb47b55), ruinMat=mat(0x62666d);ruinMat.map=stone.map;
const tuftGeo=new THREE.BufferGeometry();const tv=[];for(let i=0;i<5;i++){const a=i*2.4,x=Math.cos(a)*.12,z=Math.sin(a)*.12;tv.push(x-.045,0,z,x+.045,0,z,x*2,.38+(i%3)*.09,z*2);}tuftGeo.setAttribute('position',new THREE.Float32BufferAttribute(tv,3));tuftGeo.computeVertexNormals();const tuftMat=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:1});
const identity=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),branchGeo=new THREE.CylinderGeometry(.52,1,1,7),capGeo=new THREE.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI/2),mushStem=mat(0x9b8c77),mushCap=mat(0x75463b),glowMush=new THREE.MeshStandardMaterial({color:0x5b9d98,emissive:0x247e78,emissiveIntensity:.65});
const chunks=new Map(), SIZE=64, LIMIT=5000;
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
// Terrain-only foreground clipping for the distant orthographic camera.
// The virtual foreground plane is independent of the player's screen position.
const terrainClipDepth={value:80};
grass.onBeforeCompile=function(shader){
 shader.uniforms.arcTerrainClipDepth=terrainClipDepth;
 shader.fragmentShader='uniform float arcTerrainClipDepth;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  float arcMask=1.0-smoothstep(arcTerrainClipDepth-3.0,arcTerrainClipDepth+3.0,vViewPosition.z);
  float arcNoise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
  if(arcMask>arcNoise) discard;
 `);
};
grass.customProgramCacheKey=()=> 'arcane-terrain-foreground-v075';
function makeChunk(cx,cz){const group=new THREE.Group();group.position.set(cx*SIZE,0,cz*SIZE);scene.add(group);const r=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^9123);const floor=mesh(terrain(cx,cz),grass,group,32,0,32);floor.castShadow=false;const obstacles=[];const site=getSite(cx,cz);const inSite=(x,z)=>site&&Math.max(Math.abs(x-site.x),Math.abs(z-site.z))<13;r();
// Water ribbon uses world coordinates, so adjoining chunks align.
const verts=[],idx=[];for(let j=0;j<=64;j++){const z=cz*64+j, center=river(z)-cx*64;const l=Math.max(0,Math.min(64,center-3.7)), rr=Math.max(0,Math.min(64,center+3.7));verts.push(l,-.85,j,rr,-.85,j);if(j<64){const k=j*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}}
const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));wg.setIndex(idx);wg.computeVertexNormals();const water=mesh(wg,waterMat,group,0,0,0);water.castShadow=false;water.userData.ownedGeometry=true;
// Instanced vegetation keeps draw calls low on mobile.
const deco=new THREE.InstancedMesh(bushGeo,bushMat,100),flowers=new THREE.InstancedMesh(bushGeo,flowerMat,35);const dummy=new THREE.Object3D();let nb=0,nf=0;
for(let i=0;i<135;i++){const x=r()*64,z=r()*64,wx=cx*64+x,wz=cz*64+z;if(inSite(wx,wz)||Math.abs(wx-river(wz))<6||Math.abs(wz-road(wx))<3)continue;const flower=i%4===0;const obj=flower?flowers:deco;if(flower?nf>=35:nb>=100)continue;dummy.position.set(x,height(wx,wz)+.12,z);dummy.scale.set(flower?.17:.45,flower?.24:.35,flower?.17:.45);dummy.rotation.y=r()*6.28;dummy.updateMatrix();obj.setMatrixAt(flower?nf++:nb++,dummy.matrix);}
deco.count=nb;flowers.count=nf;group.add(deco,flowers);
// Batched grass tufts and wildflowers; shared geometry across chunks.
const gr=rng(Math.imul(cx,18313)^Math.imul(cz,99173)^321);const tufts=new THREE.InstancedMesh(tuftGeo,tuftMat,850);let nt=0;
for(let i=0;i<850;i++){const x=gr()*64,z=gr()*64,wx=cx*64+x,wz=cz*64+z;if(inSite(wx,wz)||Math.abs(wx-river(wz))<6||Math.abs(wz-road(wx))<3)continue;dummy.position.set(x,height(wx,wz),z);dummy.rotation.set(0,gr()*6.28,0);dummy.scale.setScalar(.55+gr()*.9);dummy.updateMatrix();tufts.setMatrixAt(nt,dummy.matrix);tufts.setColorAt(nt++,new THREE.Color().setHSL(.23+gr()*.12,.45,.25+gr()*.15));}tufts.count=nt;group.add(tufts);
// Deterministic landmarks, including one near the starting area.
if(!site&&((cx===0&&cz===0)||r()<.12)){const x=10+r()*7,z=9+r()*7,wx=cx*64+x,wz=cz*64+z;if(Math.abs(wx-river(wz))>6){const h=height(wx,wz);mesh(blockGeo,ruinMat,group,x,h+.25,z).scale.set(4,.5,4);for(const side of [-1,1]){mesh(blockGeo,ruinMat,group,x+side*1.6,h+1.4,z).scale.set(.65,2.8,.65);}mesh(crystalGeo,crystalMat,group,x,h+1.4,z);for(let j=0;j<4;j++){const a=j*Math.PI/2;const px=x+Math.cos(a)*1.7,pz=z+Math.sin(a)*1.7;mesh(blockGeo,stone,group,px,h+.45,pz).scale.set(.85,.25,.85);mesh(blockGeo,ruinMat,group,px,h+1.1,pz).scale.set(.48,1.2,.48);mesh(blockGeo,stone,group,px,h+1.8,pz).scale.set(.7,.2,.7);}mesh(blockGeo,gold,group,x,h+.65,z).scale.set(1.1,.16,1.1);for(const side of [-1,1]){for(let j=0;j<5;j++){const o=mesh(blockGeo,ruinMat,group,x+side*(1.6-j*.25),h+2.9+j*.22,z);o.scale.set(.52,.38,.65);o.rotation.z=side*.55;}mesh(new THREE.ConeGeometry(.43,.75,4),stone,group,x+side*1.6,h+3.1,z+1.7).userData.ownedGeometry=true;}for(const side of [-1,1]){for(let j=0;j<3;j++){mesh(blockGeo,stone,group,x+side*1.6,h+.45+j*.83,z).scale.set(.78,.13,.78);}mesh(blockGeo,gold,group,x+side*1.6,h+1.65,z+.34).scale.set(.12,.48,.035);}obstacles.push([wx,wz,2.1]);}}

const batches=new Map();
function instance(g,m,x,y,z,sx,sy,sz,rotation){const key=g.uuid+m.uuid;let batch=batches.get(key);if(!batch){batch={g,m,matrices:[]};batches.set(key,batch);}dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.copy(rotation||identity);dummy.updateMatrix();batch.matrices.push(dummy.matrix.clone());}
function limb(x,y,z,ex,ey,ez,radius){const v=new THREE.Vector3(ex-x,ey-y,ez-z);const q=new THREE.Quaternion().setFromUnitVectors(up,v.clone().normalize());instance(branchGeo,bark,(x+ex)/2,(y+ey)/2,(z+ez)/2,radius,v.length(),radius,q);}
for(let i=0;i<39;i++){const x=3+r()*58,z=3+r()*58,wx=cx*64+x,wz=cz*64+z,h=height(wx,wz);if(inSite(wx,wz)||(Math.abs(wz-3)<4&&Math.abs(wx-river(3))<8)||Math.hypot(wx,wz)<8||Math.abs(wx-river(wz))<6||Math.abs(wz-road(wx))<3||obstacles.some(o=>Math.hypot(wx-o[0],wz-o[1])<o[2]+1.4))continue;
if(r()<.76){const k=.8+r()*.85,dx=(r()-.5)*1.4,dz=(r()-.5)*1.4;limb(x,h,z,x+dx,h+2.8*k,z+dz,.38*k);limb(x+dx,h+2.8*k,z+dz,x+dx*.5,h+4.7*k,z+dz*.5,.22*k);const dead=r()<.19;for(let j=0;j<5;j++){const a=j*2.4+r()*.6,ux=Math.cos(a),uz=Math.sin(a);limb(x,h+.35,z,x+ux*k,h+.05,z+uz*k,.15*k);const yy=h+(2+j*.35)*k,ex=x+dx+ux*1.55*k,ez=z+dz+uz*1.55*k;limb(x+dx,yy,z+dz,ex,yy+1.1*k,ez,.16*k);limb(ex,yy+1.1*k,ez,ex+ux*.65*k,yy+1.9*k,ez+uz*.65*k,.075*k);if(!dead){instance(canopy,leaves[j%2],ex,yy+1.65*k,ez,k*.85,k*.64,k*.9);instance(canopy,leaves[(j+1)%2],ex+ux*.6*k,yy+2.05*k,ez+uz*.6*k,k*.52,k*.43,k*.56);}else{limb(ex,yy+1.1*k,ez,ex-uz*.6*k,yy+1.65*k,ez+ux*.6*k,.055*k);} }if(!dead)instance(canopy,leaves[0],x+dx*.5,h+4.8*k,z+dz*.5,k,k*.8,k);obstacles.push([wx,wz,.7*k]);}
else{const q=new THREE.Quaternion().setFromAxisAngle(up,r()*6.28);instance(crag,stone,x,h+.45,z,.7+r(),.5+r()*.65,.7+r(),q);instance(crag,moss,x,h+.72,z,.65,.28,.62,q);obstacles.push([wx,wz,1.1]);}}
for(let i=0;i<65;i++){const x=r()*64,z=r()*64,wx=cx*64+x,wz=cz*64+z,h=height(wx,wz);if(inSite(wx,wz)||Math.abs(wx-river(wz))<5||Math.abs(wz-road(wx))<3)continue;const k=.5+r();instance(branchGeo,mushStem,x,h+.13*k,z,.055*k,.26*k,.055*k);instance(capGeo,i%5===0?glowMush:mushCap,x,h+.28*k,z,.22*k,.12*k,.22*k);}
const fr=rng(Math.imul(cx,31337)^Math.imul(cz,17239)^531);for(let i=0;i<190;i++){const x=fr()*64,z=fr()*64,wx=cx*64+x,wz=cz*64+z;if(inSite(wx,wz)||Math.abs(wx-river(wz))<5||Math.abs(wz-road(wx))<3.5)continue;const k=.6+fr()*.8;instance(fernGeo,fernMat,x,height(wx,wz),z,k,k,k,new THREE.Quaternion().setFromAxisAngle(up,fr()*6.28));}
// Additional small ground details; no changes to existing population or collision.
const detailR=rng(Math.imul(cx,73471)^Math.imul(cz,15973)^822);
for(let i=0;i<95;i++){const x=detailR()*64,z=detailR()*64,wx=cx*64+x,wz=cz*64+z;if(Math.abs(wx-river(wz))<4.1)continue;const path=Math.abs(wz-road(wx))<2.8;const k=.07+detailR()*.17;const q=new THREE.Quaternion().setFromAxisAngle(up,detailR()*6.28);instance(crag,path?stone:moss,x,height(wx,wz)+k*.12,z,k*1.5,k*.45,k,q);}
// Shared batched architecture; wall collision rectangles leave real doorways.
if(site){
 const h=height(site.x,site.z), X=site.x-cx*64,Z=site.z-cz*64;
 const box=(x,z,w,d,y,hh,m=ruinMat,solid=false)=>{instance(blockGeo,m,X+x,h+y+hh/2,Z+z,w,hh,d);if(solid)obstacles.push([site.x+x,site.z+z,0,w/2,d/2]);};
 const wall=(x,z,w,d,hh=3)=>{box(x,z,w,d,0,hh,ruinMat,true);box(x,z,w+.12,d+.12,hh-.18,.2,stone);};
 const pillar=(x,z,hh=4)=>{wall(x,z,.85,.85,hh);box(x,z,1.15,1.15,0,.25,stone);box(x,z,1.15,1.15,hh,.22,stone);};
 const tower=(x,z)=>{wall(x-1.8,z,.6,4,6);wall(x+1.8,z,.6,4,6);wall(x,z-1.8,3.6,.6,6);wall(x-1.25,z+1.8,1.1,.6,6);wall(x+1.25,z+1.8,1.1,.6,6);box(x,z+1.8,1.4,.6,2.5,3.5);box(x,z,4.1,4.1,5.8,.25,stone);for(let i=-1;i<=1;i++){box(x+i*1.4,z-1.8,.7,.65,6,.75);box(x+i*1.4,z+1.8,.7,.65,6,.75);box(x-1.8,z+i*1.4,.65,.7,6,.75);box(x+1.8,z+i*1.4,.65,.7,6,.75);}};
 const house=(x,z)=>{wall(x-2.5,z,.45,5,2.8);wall(x+2.5,z,.45,5,2.8);wall(x,z-2.5,5,.45,2.8);wall(x-1.65,z+2.5,1.7,.45,2.8);wall(x+1.65,z+2.5,1.7,.45,2.8);box(x,z+2.5,1.6,.45,2.2,.6);for(const sign of [-1,1]){const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),sign*-.55);instance(blockGeo,bark,X+x+sign*1.4,h+3.55,Z+z,3.25,.22,5.6,q);} };
 switch(site.type){
 case 0: tower(-9,-9);tower(9,-9);tower(-9,9);tower(9,9);wall(0,-9,14,.8,4);wall(-9,0,.8,14,4);wall(9,0,.8,14,4);wall(-5.5,9,7,.8,4);wall(5.5,9,7,.8,4);for(let i=-6;i<=6;i+=2){box(i,-9,.8,.9,4,.8);box(-9,i,.9,.8,4,.8);box(9,i,.9,.8,4,.8);}break;
 case 1: for(const x of [-7,7])for(const z of [-7,3])house(x,z);for(const x of [-1,1])wall(x,-1,.5,2,1);wall(0,-2,2,.5,1);wall(0,0,2,.5,1);break;
 case 2: for(const x of [-5,5])for(const z of [-8,-4,0,4,8])pillar(x,z,4.5);wall(0,-8,9,.7,3);box(0,-5,3,2,0,1,stone,true);for(const x of [-5,5])box(x,0,1.2,17,4.7,.45,stone);break;
 case 3: tower(0,0);wall(-5,-4,5,.6,1.5);wall(5,-4,5,.6,1.5);break;
 case 4: for(let i=0;i<8;i++){const a=i*Math.PI/4;pillar(Math.cos(a)*7,Math.sin(a)*7,2+(i%3));}box(0,0,3,3,0,.5,stone,true);instance(crag,ruinMat,X,h+3,Z,1.1,3,1.1);break;
 case 5: wall(-7,0,.8,14,2.5);wall(7,0,.8,14,3);wall(0,-7,14,.8,2);for(let i=0;i<5;i++)pillar(-5+i*2.5,5,1.5+i%3);break;
 }
}

for(const batch of batches.values()){const o=new THREE.InstancedMesh(batch.g,batch.m,batch.matrices.length);batch.matrices.forEach((m,i)=>o.setMatrixAt(i,m));o.castShadow=batch.g!==capGeo&&batch.m!==mushStem&&batch.g!==fernGeo;o.receiveShadow=true;o.computeBoundingSphere();group.add(o);}
// Stone bridge at the deterministic river crossing near z=0.
if(cz===0&&cx===0){const z=3,x=river(z),y=.35;for(let j=-5;j<=5;j++){const o=mesh(blockGeo,ruinMat,group,x+j*.85,y,z);o.scale.set(.86,.35,3.4);for(const side of [-1,1]){mesh(blockGeo,stone,group,x+j*.85,y+.48,z+side*1.6).scale.set(.86,.65,.25);}}}
if(cz===0&&cx===0){const z=3,x=river(z);for(const side of [-1,1]){for(let j=-5;j<=5;j++){const xx=x+j*.85;mesh(blockGeo,stone,group,xx,.87,z+side*1.6).scale.set(.83,.16,.39);if(j%2===0){mesh(blockGeo,ruinMat,group,xx,.72,z+side*1.6).scale.set(.32,.72,.38);}}for(let j=-4;j<=4;j++){const a=Math.PI*j/10;const o=mesh(blockGeo,ruinMat,group,x+Math.sin(a)*3.8,-1.55+Math.cos(a)*1.55,z+side*1.35);o.scale.set(1.1,.48,.48);o.rotation.z=-a;}}for(const side of [-1,1]){mesh(blockGeo,stone,group,x+side*4.1,-.75,z).scale.set(.85,2,3.3);}}
// Remote ancient standing stones, batched by chunk and kept off paths.
const ar=rng(Math.imul(cx,9241)^Math.imul(cz,8117)^77);if(!site&&ar()<.18){const x=32,z=32,wx=cx*64+x,wz=cz*64+z;if(Math.abs(wx-river(wz))>12&&Math.abs(wz-road(wx))>10&&!obstacles.some(o=>Math.hypot(wx-o[0],wz-o[1])<6)){const h=height(wx,wz);for(let j=0;j<6;j++){const a=j*Math.PI/3,px=x+Math.cos(a)*3,pz=z+Math.sin(a)*3,py=height(cx*64+px,cz*64+pz);const o=mesh(crag,ruinMat,group,px,py+1.6,pz);o.scale.set(.65,2.1,.7);o.rotation.y=a;obstacles.push([cx*64+px,cz*64+pz,.8]);}mesh(crystalGeo,crystalMat,group,x,h+.9,z);obstacles.push([wx,wz,.8]);}}

return {group,obstacles};}
let lastChunk='';function updateChunks(){const cx=Math.floor(player.position.x/SIZE),cz=Math.floor(player.position.z/SIZE),key=cx+','+cz;if(key===lastChunk)return;lastChunk=key;const keep=new Set();for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){const k=x+','+z;keep.add(k);if(!chunks.has(k))chunks.set(k,makeChunk(x,z));}for(const [k,c] of chunks)if(!keep.has(k)){scene.remove(c.group);c.group.children[0].geometry.dispose();for(const o of c.group.children){if(o.userData.ownedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();}chunks.delete(k);}}
const keys=new Set();addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();joy.set(0,0);knob.style.transform='translate(-50%, -50%)';pid=null;});
const joystick=document.querySelector('#joystick'),knob=document.querySelector('#joystick-knob'),joy=new THREE.Vector2();let pid=null;
function moveJoy(e){const b=joystick.getBoundingClientRect(),radius=b.width*.32;joy.set((e.clientX-b.left-b.width/2)/radius,(e.clientY-b.top-b.height/2)/radius);if(joy.length()>1)joy.normalize();knob.style.transform=`translate(-50%, -50%) translate(${joy.x*radius}px,${joy.y*radius}px)`;}
joystick.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;joystick.setPointerCapture(pid);moveJoy(e);});joystick.addEventListener('pointermove',e=>{if(e.pointerId===pid)moveJoy(e);});function reset(e){if(e.pointerId!==pid)return;pid=null;joy.set(0,0);knob.style.transform='translate(-50%, -50%)';}for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,reset);
let target=null;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const p=new THREE.Vector3();const floors=Array.from(chunks.values(),c=>c.group.children[0]);const hits=ray.intersectObjects(floors,false);if(hits.length)target=hits[0].point;});
const map=document.querySelector('#minimap-canvas');map.width=160;map.height=160;const ctx=map.getContext('2d');function minimap(){ctx.fillStyle='#303c39';ctx.fillRect(0,0,160,160);ctx.strokeStyle='#658260';for(let i=0;i<=160;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,160);ctx.moveTo(0,i);ctx.lineTo(160,i);ctx.stroke();}ctx.fillStyle='#a1b184';for(const c of chunks.values())for(const [x,z] of c.obstacles){const px=80+(x-player.position.x)*.8,py=80+(z-player.position.z)*.8;ctx.fillRect(px,py,2,2);}ctx.fillStyle='#ffdc80';ctx.beginPath();ctx.arc(80,80,4,0,Math.PI*2);ctx.fill();ctx.font='10px Arial';ctx.fillText(`${Math.round(player.position.x)}, ${Math.round(player.position.z)}`,5,153);}
let timer;function notify(t){const el=document.querySelector('#notification');el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',2500);}document.querySelectorAll('.ability').forEach(b=>b.addEventListener('click',()=>notify('Poderes disponíveis em uma próxima versão.')));
function free(x,z){if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT)return false;for(const c of chunks.values())for(const [ox,oz,r,hw,hd] of c.obstacles)if(hw!==undefined?Math.abs(x-ox)<hw+.4&&Math.abs(z-oz)<hd+.4:Math.hypot(x-ox,z-oz)<r+.4)return false;return true;}
const clock=new THREE.Clock();const offset=new THREE.Vector3(23,19,23).multiplyScalar(3),right=new THREE.Vector3(1,0,-1).normalize(),down=new THREE.Vector3(1,0,1).normalize();let phase=0,lastMap=0;const dustGeo=new THREE.BufferGeometry(),dustPositions=new Float32Array(180*3),dustR=rng(873);for(let i=0;i<180;i++){dustPositions[i*3]=(dustR()-.5)*48;dustPositions[i*3+1]=dustR()*9;dustPositions[i*3+2]=(dustR()-.5)*48;}dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xc8d6c2,size:.065,transparent:true,opacity:.45,depthWrite:false}));scene.add(dust);updateChunks();
// Contextual camera: zoom only, preserving movement axes and terrain foreground clipping.
const cameraModes={explore:1,social:2.0,duel:1.65,battle:.85,legend:2.3};
let cameraMode='explore',dynamicCamera=true;
function setCameraMode(mode){if(Object.prototype.hasOwnProperty.call(cameraModes,mode))cameraMode=mode;}
const cameraPanel=document.createElement('div');
cameraPanel.style.cssText='position:fixed;top:115px;left:8px;z-index:1000;background:#17201ee8;color:#eee;padding:7px;border-radius:7px;font:12px Arial;max-width:155px;pointer-events:auto';
const cameraLabel=document.createElement('div');cameraLabel.textContent='Teste de câmera';cameraPanel.appendChild(cameraLabel);
const cameraSelect=document.createElement('select');cameraSelect.style.cssText='width:100%;margin:5px 0;color:#eee;background:#303c39;font-size:12px';
for(const [mode,label] of Object.entries({explore:'Exploração',social:'Interação social',duel:'Duelo',battle:'Combate coletivo',legend:'Evento lendário'})){const opt=document.createElement('option');opt.value=mode;opt.textContent=label;cameraSelect.appendChild(opt);}
cameraSelect.addEventListener('change',()=>setCameraMode(cameraSelect.value));cameraPanel.appendChild(cameraSelect);
const toggleLabel=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=true;toggle.addEventListener('change',()=>{dynamicCamera=toggle.checked;});toggleLabel.append(toggle,document.createTextNode(' Dinâmica'));cameraPanel.appendChild(toggleLabel);document.body.appendChild(cameraPanel);
function updateContextCamera(dt){const desired=dynamicCamera?cameraModes[cameraMode]:1;const next=THREE.MathUtils.lerp(camera.zoom,desired,1-Math.exp(-2.8*dt));if(Math.abs(next-camera.zoom)>0.00001){camera.zoom=Math.abs(next-desired)<.0001?desired:next;camera.updateProjectionMatrix();}}
// Ambient world: one 24-minute cycle, starting in the morning.
const windTime={value:0};
tuftMat.onBeforeCompile=shader=>{
 shader.uniforms.arcWind=windTime;
 shader.vertexShader='uniform float arcWind;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float breeze=sin(arcWind*1.7+instanceMatrix[3].x*.19+instanceMatrix[3].z*.13);
 transformed.x+=breeze*position.y*.22;
 transformed.z+=cos(arcWind*1.2+instanceMatrix[3].z*.2)*position.y*.12;`);
};
const dayColor=new THREE.Color(0x46585b),nightColor=new THREE.Color(0x111c30),twilightColor=new THREE.Color(0x80564a);
const daySun=new THREE.Color(0xffd5a0),nightSun=new THREE.Color(0x829ac9),warmSun=new THREE.Color(0xff9860);
let worldTime=0,daylight=1;
const skyGlow=new THREE.Color();
function updateAtmosphere(dt){
 worldTime+=dt;windTime.value=worldTime;
 const hour=(9+worldTime/60)%24;
 const elevation=Math.sin((hour-6)*Math.PI/12);
 daylight=THREE.MathUtils.smoothstep(elevation,-.15,.38);
 const twilight=Math.max(0,1-Math.abs(elevation)*4)*.65;
 skyGlow.copy(nightColor).lerp(dayColor,daylight).lerp(twilightColor,twilight);
 scene.background.copy(skyGlow);scene.fog.color.copy(skyGlow);
 ambient.intensity=.55+.7*daylight;
 sun.intensity=.35+2.25*daylight;
 sun.color.copy(nightSun).lerp(daySun,daylight).lerp(warmSun,twilight);
 waterMat.uniforms.daylight.value=daylight;
}
// Birds are lightweight ambient silhouettes, not simulated NPCs.
const birdMat=new THREE.MeshBasicMaterial({color:0x252b2d,side:THREE.DoubleSide});
const wingGeo=new THREE.BufferGeometry();
wingGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.12,.45,0,.02,.30,0,-.16,0,0,.12,.30,0,-.16,0,0,-.08],3));
const birdBody=new THREE.SphereGeometry(.09,6,4);
const birds=[];let nextBird=8+Math.random()*12;
function spawnBirds(){
 const a=Math.random()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),count=1+Math.floor(Math.random()*3);
 for(let i=0;i<count;i++){
  const root=new THREE.Group(),left=new THREE.Mesh(wingGeo,birdMat),rightWing=new THREE.Mesh(wingGeo,birdMat),body=new THREE.Mesh(birdBody,birdMat);
  left.scale.x=-1;body.scale.set(.7,.55,2);root.add(left,rightWing,body);
  const x=player.position.x-dx*27-dz*i*1.5,z=player.position.z-dz*27+dx*i*1.5;
  root.position.set(x,Math.max(player.position.y+5,height(x,z)+5)+i*.6,z);root.rotation.y=Math.atan2(dx,dz);scene.add(root);
  birds.push({root,left,rightWing,dx,dz,speed:4+Math.random()*1.5,age:0,phase:Math.random()*6.28,alt:5+Math.random()*2});
 }
}
function updateBirds(dt){
 nextBird-=dt;if(nextBird<=0){if(daylight>.55&&birds.length===0)spawnBirds();nextBird=30+Math.random()*150;}
 for(let i=birds.length-1;i>=0;i--){const b=birds[i];b.age+=dt;const p=b.root.position;p.x+=b.dx*b.speed*dt;p.z+=b.dz*b.speed*dt;
 const desired=Math.max(height(p.x,p.z)+b.alt,player.position.y+4);p.y=THREE.MathUtils.lerp(p.y,desired,1-Math.exp(-2*dt));
 const flap=Math.sin(b.age*2+b.phase)>.05?Math.sin(b.age*15+b.phase)*.7:.08;
 b.left.rotation.z=-flap;b.rightWing.rotation.z=flap;
 if(b.age>16||Math.hypot(p.x-player.position.x,p.z-player.position.z)>65){scene.remove(b.root);birds.splice(i,1);}
 }
}

function frame(){waterMat.uniforms.time.value=performance.now()*.001;const dt=Math.min(clock.getDelta(),.05);let x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);const dir=right.clone().multiplyScalar(x).addScaledVector(down,y);if(dir.lengthSq()>.001)target=null;else if(target){dir.subVectors(target,player.position);dir.y=0;if(dir.length()<.5){target=null;dir.set(0,0,0);}}const moving=dir.lengthSq()>.001;if(moving){dir.normalize();const dx=dir.x*7*dt,dz=dir.z*7*dt;if(free(player.position.x+dx,player.position.z))player.position.x+=dx;if(free(player.position.x,player.position.z+dz))player.position.z+=dz;player.rotation.y=Math.atan2(dir.x,dir.z);phase+=dt*11;}for(let i=0;i<2;i++){legs[i].rotation.x=moving?Math.sin(phase+i*Math.PI)*.55:0;arms[i].rotation.x=-legs[i].rotation.x*.7;}cape.rotation.x=moving?-.12+Math.sin(phase)*.045:Math.sin(performance.now()*.002)*.025;player.position.y=height(player.position.x,player.position.z);if(Math.abs(player.position.z-3)<1.5&&Math.abs(player.position.x-river(3))<4.7)player.position.y=Math.max(player.position.y,.525);updateChunks();updateContextCamera(dt);camera.position.copy(player.position).add(offset);camera.lookAt(player.position);terrainClipDepth.value=offset.length()-26/camera.zoom;sun.position.copy(player.position).add(new THREE.Vector3(-25,40,15));sun.target.position.copy(player.position);if(performance.now()-lastMap>100){minimap();lastMap=performance.now();}dust.position.copy(player.position);dust.rotation.y=performance.now()*.000025;const haze=.5+.5*Math.sin(player.position.x*.012+player.position.z*.009);const fogOffset=2*Math.hypot(23,19,23);scene.fog.near=22+8*haze+fogOffset;scene.fog.far=65+18*haze+fogOffset;updateAtmosphere(dt);updateBirds(dt);renderer.render(scene,camera);}
document.querySelector('#version').textContent='V0.10';frame();loading.classList.add('hidden');renderer.setAnimationLoop(frame);notify('Arcane World — Terras ancestrais');
}
start().catch(e=>{console.error(e);loading.querySelector('p').textContent='N\u00e3o foi poss\u00edvel iniciar: '+e.message;});

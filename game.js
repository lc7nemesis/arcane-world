// Arcane World V0.73 — oito biomas procedurais
import { createCamera, createCameraController } from "./modules/camera.js";
import { createPlayer } from "./modules/player.js";
import { createHUD } from "./modules/hud.js";
const loading = document.querySelector('#loading-screen');
const portrait = matchMedia('(orientation: portrait)');
async function start() {
if(portrait.matches) await new Promise(resolve=>{const ready=()=>{if(!portrait.matches){portrait.removeEventListener('change',ready);resolve();}};portrait.addEventListener('change',ready);ready();});
const THREE = await import('three');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x46585b);
scene.fog = new THREE.Fog(0x46585b, 24, 78);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled = true;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.06;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#game-container').appendChild(renderer.domElement);
const camera=createCamera(THREE,renderer);
const ambient=new THREE.HemisphereLight(0xb2c9dc,0x40362e,1.25);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xffd5a0,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.bias=-.00025;sun.shadow.normalBias=.025;scene.add(sun,sun.target);
// V0.67: baked procedural HDR reflection probe, no external assets or live captures.
let cinematicProbe=null;
try {
 const w=128,h=64,pixels=new Uint16Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h,sky=Math.max(0,1-v*2),horizon=Math.exp(-Math.pow((v-.48)*7,2));
  const dx=Math.min(Math.abs(u-.22),1-Math.abs(u-.22));
  const key=5*Math.exp(-Math.pow(dx*13,2)-Math.pow((v-.24)*11,2));
  const fill=1.4*Math.exp(-Math.pow((u-.72)*8,2)-Math.pow((v-.32)*8,2));
  const i=(y*w+x)*4;
  for(let c=0;c<3;c++)pixels[i+c]=THREE.DataUtils.toHalfFloat(.045+sky*[.27,.36,.48][c]+horizon*[.24,.18,.13][c]+key*[1,.76,.48][c]+fill*[.48,.68,1][c]);
  pixels[i+3]=THREE.DataUtils.toHalfFloat(1);
 }
 const source=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
 source.mapping=THREE.EquirectangularReflectionMapping;source.needsUpdate=true;
 const pmrem=new THREE.PMREMGenerator(renderer);
 try{cinematicProbe=pmrem.fromEquirectangular(source);}finally{source.dispose();pmrem.dispose();}
}catch(error){console.warn('Arcane: reflection probe unavailable',error);}
// V0.67: linear tangent-space normals and packed roughness/metalness.
function pbrSurface(m, strength=2, rough=.85, metal=0, owned=null, resolution=256){
 const src=m.map;if(!src?.image)return m;
 const n=Math.min(resolution,src.image.width),c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d');ctx.drawImage(src.image,0,0,n,n);const rgba=ctx.getImageData(0,0,n,n).data;
 const h=new Float32Array(n*n);for(let i=0;i<h.length;i++)h[i]=(rgba[i*4]*.2126+rgba[i*4+1]*.7152+rgba[i*4+2]*.0722)/255;
 const normal=new Uint8Array(n*n*4),orm=new Uint8Array(n*n*4);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,dx=(at(x+1,y)-at(x-1,y))*strength,dy=(at(x,y+1)-at(x,y-1))*strength,l=Math.hypot(dx,dy,1);normal[i]=Math.round(127.5*(1-dx/l));normal[i+1]=Math.round(127.5*(1+dy/l));normal[i+2]=Math.round(127.5*(1+1/l));normal[i+3]=255;orm[i]=255;orm[i+1]=Math.round(255*Math.max(.12,Math.min(1,rough+(0.5-at(x,y))*.24)));orm[i+2]=Math.round(255*metal);orm[i+3]=255;}
 function tex(data){const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.flipY=true;t.wrapS=src.wrapS;t.wrapT=src.wrapT;t.repeat.copy(src.repeat);t.offset.copy(src.offset);t.rotation=src.rotation;t.center.copy(src.center);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=src.anisotropy;t.needsUpdate=true;owned?.push(t);return t;}
 m.normalMap=tex(normal);m.normalScale.set(1,1);m.bumpMap=null;m.roughnessMap=tex(orm);m.roughness=1;if(metal>0){m.metalnessMap=m.roughnessMap;m.metalness=1;}m.needsUpdate=true;return m;
}

const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});
// Locally generated, seamless painterly surface texture.
const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=512;
const tc=texCanvas.getContext('2d');tc.fillStyle='#d8d8d8';tc.fillRect(0,0,512,512);
const tr=rng(4451);for(let i=0;i<42000;i++){const x=tr()*512,y=tr()*512,v=130+Math.floor(tr()*125);tc.fillStyle=`rgba(${v},${v},${v},0.25)`;tc.fillRect(x,y,1+tr()*4,1+tr()*5);}
// Fine mineral grains and irregular organic patches, baked once.
for(let i=0;i<6500;i++){const x=tr()*512,y=tr()*512,rad=.5+tr()*2.8;tc.fillStyle=tr()<.5?'rgba(65,59,48,.18)':'rgba(248,240,218,.19)';tc.beginPath();tc.ellipse(x,y,rad,rad*.45,tr()*Math.PI,0,Math.PI*2);tc.fill();}
// Fine organic debris baked into the existing ground texture.
const soilR=rng(27191);
for(let i=0;i<1800;i++){const x=soilR()*512,y=soilR()*512,a=soilR()*Math.PI*2,l=1+soilR()*4;tc.save();tc.translate(x,y);tc.rotate(a);tc.fillStyle=i%3===0?'rgba(72,57,39,.28)':'rgba(121,105,76,.22)';tc.beginPath();tc.ellipse(0,0,l,l*.28,0,0,Math.PI*2);tc.fill();tc.restore();}
const groundTex=new THREE.CanvasTexture(texCanvas);groundTex.wrapS=groundTex.wrapT=THREE.RepeatWrapping;groundTex.repeat.set(16,16);groundTex.colorSpace=THREE.SRGBColorSpace;groundTex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const grass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:groundTex,bumpMap:groundTex,bumpScale:.10});
function river(z){const far=THREE.MathUtils.smoothstep(Math.abs(z),100,390);return 19+12*Math.sin(z*.025)+5*Math.sin(z*.061)+far*(210*Math.sin(z*.0014)+85*Math.sin(z*.0031));}
// Tributaries run from alternating sides of the world to the main channel.
// World-coordinate distance field shared by terrain, vegetation and buildings.
// Normalized distance: all existing safety thresholds follow variable widths.
function abyssWidth(t,seed){const v=.5+.5*Math.sin(t*.0021+seed+1.1*Math.sin(t*.00083+seed));return 7+73*Math.pow(v,2.1);}
function mainWidth(z){const blend=THREE.MathUtils.smoothstep(Math.abs(z),100,420);return 15*(1-blend)+abyssWidth(z,1.7)*blend;}
function tributaryWidth(t,join,side){return abyssWidth(t,join*.013+side*2.3);}
let abyssIsland=null, forge=null, eclipseMoat=null;
function eclipseRadius(x,z){return Math.hypot(x-eclipseMoat.x,z-eclipseMoat.z);}
function islandRadius(x,z){const dx=x-abyssIsland.x,dz=z-abyssIsland.z,a=Math.atan2(dz,dx);return Math.hypot(dx,dz)-5*Math.sin(a*3)-3*Math.cos(a*5);}
function riverDistance(x,z){
 let d=Math.abs(x-river(z))*9/mainWidth(z);
 for(const side of [-1,1]){
  const offset=side<0?350:700,k0=Math.round((z-offset)/850);
  for(let k=k0-1;k<=k0+1;k++){
   const join=offset+k*850;if(Math.abs(join)>1380)continue;
   const origin=river(join),u=side*(x-origin);if(u < -12)continue;
   const t=Math.max(0,u),center=join+side*(105*Math.sin(t*.0017)+34*Math.sin(t*.006));
   d=Math.min(d,Math.abs(z-center)*9/tributaryWidth(t,join,side));
  }
 }
 if(abyssIsland&&Math.abs(x-abyssIsland.x)<170&&Math.abs(z-abyssIsland.z)<170)d=Math.min(d,Math.abs(islandRadius(x,z)-120)*6/18);
 if(eclipseMoat&&Math.abs(x-eclipseMoat.x)<55&&Math.abs(z-eclipseMoat.z)<55)d=Math.min(d,Math.abs(eclipseRadius(x,z)-40)*1.5);
 return d;
}
function road(x){const f=THREE.MathUtils.smoothstep(Math.abs(x),100,380);return -12+9*Math.sin(x*.035)*(1-f)+f*(85*Math.sin(x*.0041)+48*Math.sin(x*.009+1.2)+22*Math.sin(x*.017));}
// Secondary north/south routes connect to the main east/west road.
const roadAnchors=[-1080,1080];
function branchRoad(z,a){const t=z-road(a);return a+95*Math.sin(t*.002)+22*Math.sin(t*.009)+45*Math.sin(t*.0057)+18*Math.sin(t*.013);}
function originalRoadDistance(x,z){let d=Math.abs(z-road(x));for(const a of roadAnchors){if(Math.abs(x-a)>190)continue;d=Math.min(d,Math.abs(x-branchRoad(z,a))*1.22);}return d;}
// Sample crossings once, then index bridge decks by chunk.
const bridgeIndex=new Map();
// Each crossing follows the road curve, with a continuous deck profile.
function addBridge(point,start,end,foot=null){
 const p=point(start),q=point(end),y0=foot?.y0??naturalHeight(...p),y1=foot?.y1??naturalHeight(...q);
 const type=foot?foot.type:((Math.imul(Math.round((p[0]+q[0])*5),73856093)^Math.imul(Math.round((p[1]+q[1])*5),19349663))>>>0)%4;
 const width=foot?foot.width:roadProfile(...point((start+end)/2)).width*2;
 const n=Math.max(1,Math.ceil((end-start)/2));
 const nodes=[];for(let i=0;i<=n;i++){const t=i/n,[x,z]=point(start+(end-start)*t);const y=THREE.MathUtils.lerp(y0,y1,t);nodes.push({x,z,y});}
 for(let i=0;i<n;i++){const p=nodes[i],q=nodes[i+1],dx=q.x-p.x,dz=q.z-p.z,length=Math.hypot(dx,dz);if(length<.001)continue;
 const b={x:(p.x+q.x)/2,z:(p.z+q.z)/2,ux:dx/length,uz:dz/length,length,y:(p.y+q.y)/2,slope:(q.y-p.y)/length,type,width,foot:!!foot,first:i===0,last:i===n-1,number:i};
 const pad=width/2+4;for(let cx=Math.floor((Math.min(p.x,q.x)-pad)/64);cx<=Math.floor((Math.max(p.x,q.x)+pad)/64);cx++)for(let cz=Math.floor((Math.min(p.z,q.z)-pad)/64);cz<=Math.floor((Math.max(p.z,q.z)+pad)/64);cz++){const k=cx+','+cz;if(!bridgeIndex.has(k))bridgeIndex.set(k,[]);bridgeIndex.get(k).push(b);}
 }
}
function scanCrossings(point){let start=null;for(let t=-1499;t<=1499;t++){const wet=riverDistance(...point(t))<6.4;if(wet&&start===null)start=t;if(!wet&&start!==null){addBridge(point,Math.max(-1499,start-4),Math.min(1499,t+4));start=null;}}}
function bridgeSample(x,z,margin=0){let best=null,dist=Infinity;for(const b of bridgeIndex.get(Math.floor(x/64)+','+Math.floor(z/64))||[]){const dx=x-b.x,dz=z-b.z,u=dx*b.ux+dz*b.uz,v=-dx*b.uz+dz*b.ux;const over=Math.max(0,Math.abs(u)-b.length/2);if(over>margin+.12||Math.abs(v)>b.width/2+margin)continue;const d=Math.hypot(v,over);if(d<dist){dist=d;best={b,u,v,over,y:b.y+b.slope*Math.max(-b.length/2,Math.min(b.length/2,u))};}}return best;}
function bridgeHeight(x,z,h){const a=bridgeSample(x,z);return a?a.y:h;}

// Urban clusters: five capitals, twenty towns and fifty villages.
// Centers lie near existing routes; individual lots remain clear of water and roads.
const urbanCenters=[];
const ancientCenters=[];
const plannedSites=new Map();
function reserveLot(tx,tz,type,kind,variant=0,near=false){
 const candidates=[];const bx=Math.floor(tx/64),bz=Math.floor(tz/64);
 for(let dz=-5;dz<=5;dz++)for(let dx=-5;dx<=5;dx++){
 const cx=bx+dx,cz=bz+dz,x=cx*64+32,z=cz*64+32,k=cx+','+cz;
 if(Math.abs(x)>1400||Math.abs(z)>1400||plannedSites.has(k))continue;
 const d=originalRoadDistance(x,z);if(d<34||(near&&d>110))continue;
 candidates.push({x,z,k,d,score:Math.hypot(x-tx,z-tz)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const c of candidates){let clear=true;for(let dz=-30;dz<=30&&clear;dz+=5)for(let dx=-30;dx<=30;dx+=5)if(riverDistance(c.x+dx,c.z+dz)<12||originalRoadDistance(c.x+dx,c.z+dz)<4){clear=false;break;}
 if(!clear)continue;const site={x:c.x,z:c.z,type,kind,variant};plannedSites.set(c.k,site);return site;}
 return null;
}
for(const [a,z] of [[-1080,-1080],[-1080,1080],[1080,1080]]){
 const x=branchRoad(z,a)+ (a<0?100:-100);
 const home=reserveLot(x,z,1,1);if(!home)continue;
 home.layout=urbanCenters.length;
 urbanCenters.push({x:home.x,z:home.z,radius:220,kind:1,layout:home.layout});
 for(const [dx,dz,type] of [[0,-64,2],[-64,0,3],[64,0,3],[0,64,6]])reserveLot(home.x+dx,home.z+dz,type,1);
}
const villain=reserveLot(branchRoad(-1080,1080)-100,-1080,0,3);
if(villain)urbanCenters.push({x:villain.x,z:villain.z,radius:180,kind:3});
for(const [x,z] of [[-720,0],[-360,0],[360,0],[720,0],[-1080,-480],[-1080,480],[1080,-480],[1080,480]]){
 const r=reserveLot(x,z+85,5,undefined,ancientCenters.length%4,true);if(r)ancientCenters.push({x:r.x,z:r.z,radius:40});
}
function architectureSite(cx,cz){return plannedSites.get(cx+','+cz)||null;}
// V0.67: deterministic access network, indexed by chunk. Original lots remain fixed.
const accessIndex=new Map(), accessSegments=[];
function accessAt(x,z){let d=Infinity,width=0,urban=0;const list=accessIndex.get(Math.floor(x/64)+','+Math.floor(z/64));if(list)for(const e of list){const t=Math.max(0,Math.min(1,((x-e.x)*e.dx+(z-e.z)*e.dz)/e.l2));const q=Math.hypot(x-e.x-t*e.dx,z-e.z-t*e.dz);if(q-e.width<d-width){d=q;width=e.width;urban=e.urban;}}return {d,width,urban};}
function roadDistance(x,z){return Math.min(originalRoadDistance(x,z),accessAt(x,z).d);}
function addAccess(x,z,u,v,width,urban){const dx=u-x,dz=v-z,l2=dx*dx+dz*dz;if(l2<.01)return;const e={x,z,dx,dz,l2,width,urban};accessSegments.push(e);for(let i=Math.floor((Math.min(x,u)-5)/64);i<=Math.floor((Math.max(x,u)+5)/64);i++)for(let j=Math.floor((Math.min(z,v)-5)/64);j<=Math.floor((Math.max(z,v)+5)/64);j++){const k=i+','+j;if(!accessIndex.has(k))accessIndex.set(k,[]);accessIndex.get(k).push(e);}}
function dryAccess(x,z,u,v){const n=Math.ceil(Math.hypot(u-x,v-z)/2);for(let i=0;i<=n;i++){const t=n?i/n:0;if(riverDistance(x+(u-x)*t,z+(v-z)*t)<12)return false;}return true;}
function buildAccess(){
 // Multi-source search on lot boundaries; routes share trunks and never require new bridges.
 const N=47, offset=23, total=N*N, parent=new Int32Array(total).fill(-2), queue=new Int32Array(total), roots=new Map();let head=0,tail=0;
 const coord=id=>[(id%N-offset)*64,(Math.floor(id/N)-offset)*64];
 for(let id=0;id<total;id++){const [x,z]=coord(id);let u=x,v=road(x),d=Math.abs(v-z);for(const a of roadAnchors){if(Math.abs(x-a)>220)continue;const q=branchRoad(z,a);if(Math.abs(q-x)<d){u=q;v=z;d=Math.abs(q-x);}}if(d<=45&&dryAccess(x,z,u,v)){parent[id]=-1;queue[tail++]=id;roots.set(id,[u,v]);}}
 while(head<tail){const id=queue[head++],[x,z]=coord(id),i=id%N,j=Math.floor(id/N);for(const next of [i>0?id-1:-1,i<N-1?id+1:-1,j>0?id-N:-1,j<N-1?id+N:-1]){if(next<0||parent[next]!==-2)continue;const [u,v]=coord(next);if(urbanCenters.some(c=>c.kind===1&&Math.hypot((x+u)/2-c.x,(z+v)/2-c.z)<125)||!dryAccess(x,z,u,v))continue;parent[next]=id;queue[tail++]=next;}}
 const used=new Set();
 for(let cz=-23;cz<=22;cz++)for(let cx=-23;cx<=22;cx++){const s=getSite(cx,cz);if(!s||s.kind===1)continue;const city=s.type!==5;const ancient=ancientCenters.some(c=>Math.hypot(s.x-c.x,s.z-c.z)<c.radius);if(!city&&!ancient&&((Math.imul(cx,31)^Math.imul(cz,73))>>>0)%3!==0)continue;
 const x=s.x,z=s.z+32;const endZ=s.z+(s.type===0?26:s.type===1?18:s.type===2?22:s.type===3?8:s.type===4?20:23);if(!dryAccess(x,endZ,x,z))continue;
 const left=(cz+1+offset)*N+cx+offset,right=left+1;let id=-1;for(const k of [left,right]){if(parent[k]===-2)continue;const [u,v]=coord(k);if(dryAccess(x,z,u,v)){id=k;break;}}if(id<0)continue;
 const width=city?1.65:1.05,urban=city?.65:0;addAccess(x,endZ,x,z,width,urban);const [u,v]=coord(id);addAccess(x,z,u,v,width,urban);
 while(!used.has(id)){used.add(id);const [a,b]=coord(id),next=parent[id];if(next===-1){const [c,d]=roots.get(id);addAccess(a,b,c,d,1.5,.25);break;}const [c,d]=coord(next);addAccess(a,b,c,d,1.5,.25);id=next;}
 }
}
// Road profile shared by terrain and movement. Urban paving uses existing routes.
function roadProfile(x,z){const main=Math.abs(z-road(x));let d=main,primary=true;for(const a of roadAnchors){if(Math.abs(x-a)>190)continue;const v=Math.abs(x-branchRoad(z,a))*1.22;if(v<d){d=v;primary=false;}}const width=(primary?2.95:2.15)+.18*Math.sin(x*.16+z*.11);let urban=0;if(d<4.2){for(const c of urbanCenters){if(Math.abs(x-c.x)>c.radius+20||Math.abs(z-c.z)>c.radius+20)continue;urban=Math.max(urban,1-THREE.MathUtils.smoothstep(Math.hypot(x-c.x,z-c.z),c.radius-20,c.radius+20));}}const a=accessAt(x,z);if(a.d-a.width<d-width)return {d:a.d,width:a.width,urban:a.urban,primary:false};return {d,width,urban,primary};}
function roadCut(x,z,h,waterDistance){const r=roadProfile(x,z);if(r.d>r.width+1)return h;const smooth=THREE.MathUtils.smoothstep;const depth=THREE.MathUtils.lerp((r.primary?.275:.175)+.065*Math.sin(x*.09+z*.07),.075,r.urban);const cut=depth*(1-smooth(r.d,r.width*.65,r.width+1))*smooth(waterDistance,11,19);return h-cut;}
// Abyss terrain: preserve the old channel footprint and dry approaches.
const DRY_MIN=0;
// Continuous earthen banks, evaluated in world coordinates on both sides.
function naturalHeight(x,z){const d=riverDistance(x,z);const hills=1-Math.exp(-(x*x+z*z)/3200);const base=1.3*Math.sin(x*.045)*Math.cos(z*.038)+.55*Math.sin((x+z)*.11)+.35*Math.cos(z*.15)+hills*(19*Math.pow(Math.max(0,Math.sin(x*.021+z*.013)*Math.cos(z*.024)),3)+3*Math.sin(x*.028-z*.019));
 const smooth=THREE.MathUtils.smoothstep;
 const bridge=1-smooth(Math.abs(z-3),2,7);
 const crest=THREE.MathUtils.lerp(1.05+.23*Math.sin(z*.19)+.12*Math.cos(z*.43),.30,bridge);
 const depth=70+38*Math.sin(x*.0021+z*.0031)+12*Math.cos(z*.009-x*.004);
 const lip=4.45+.12*Math.sin(x*.67+z*.49);
 const channel=THREE.MathUtils.lerp(-depth,crest,smooth(d,1.5,lip));
 const dryBase=Math.max(DRY_MIN,base);
 const bank=THREE.MathUtils.lerp(channel,dryBase,smooth(d,6.4,11));
 if(abyssIsland&&Math.abs(x-abyssIsland.x)<170&&Math.abs(z-abyssIsland.z)<170){const r=islandRadius(x,z);if(r<120)return THREE.MathUtils.lerp(-120,abyssIsland.y+25+2*Math.sin(x*.035)*Math.cos(z*.031),smooth(120-r,8,22));if(r<151)return THREE.MathUtils.lerp(-120,roadCut(x,z,bank,d),smooth(r,128,151));}
 if(eclipseMoat){const r=eclipseRadius(x,z);if(r<49){const a=Math.abs(r-40),lip=3.7+.3*Math.sin(x*.8+z*.6);const land=THREE.MathUtils.lerp(eclipseMoat.y,Math.max(DRY_MIN,base),smooth(r,34,49));return THREE.MathUtils.lerp(eclipseMoat.y-60,land,smooth(a,.7,lip));}}
 return roadCut(x,z,bank,d);
}
scanCrossings(t=>[t,road(t)]);for(const a of roadAnchors)scanCrossings(t=>[branchRoad(t,a),t]);
const siteCache=new Map();
function getSite(cx,cz){const key=cx+','+cz;if(!siteCache.has(key))siteCache.set(key,architectureSite(cx,cz));return siteCache.get(key);}
buildAccess();
// Three distinct residential street graphs; one external connector per town.
const cityLayouts=[
 {entry:6, streets:[[6,30,6,-29],[-29,0,29,0],[-29,-15,29,-15],[-29,15,29,15]]},
 {entry:-6,streets:[[-6,30,-6,-29],[-6,-15,31,-15],[31,-15,31,15],[31,15,-31,15],[-31,15,-31,-15],[-29,0,29,0]]},
 {entry:18,streets:[[18,30,18,-29],[-18,-29,18,-29],[-18,-29,-18,15],[-18,15,18,15],[-18,0,18,0],[-29,-15,18,-15]]}
];
const cityGates=[];
for(const c of urbanCenters.filter(c=>c.kind===1)){
 const layout=cityLayouts[c.layout], x=c.x+layout.entry,z=c.z+30;
 const a=c.x<0?-1080:1080, side=branchRoad(z,a)<x?-1:1;
 // Approach bends before the arch so the road crosses its opening at right angles.
 let approach=null;
 for(const offset of [42,40,44,46,48,38,50,36,52]){
  const q=c.z+offset,bx=branchRoad(q,a);
  if(dryAccess(bx,q,x,q)&&dryAccess(x,q,x,z)){approach={q,bx};break;}
 }
 if(!approach)throw new Error('No dry city entrance '+c.layout);
 addAccess(approach.bx,approach.q,x,approach.q,2.8,.8);
 addAccess(x,approach.q,x,z,2.8,.8);
 for(const [u,v,w,t] of layout.streets)addAccess(c.x+u,c.z+v,c.x+w,c.z+t,1.25,.8);
 // Monument on the opposite side of the approach, beside the arch.
 const g={x,z,mx:x-side*11,mz:z+5,variant:c.layout};
 cityGates.push(g);
 // Connect civic lots from the residential network, without any additional external roads.
 const civic=[...plannedSites.values()].filter(s=>s.kind===1&&s.type!==1&&Math.hypot(s.x-c.x,s.z-c.z)<100);
 for(const s of civic){
  const dx=s.x-c.x,dz=s.z-c.z;
  if(dz<0&&dx===0){addAccess(c.x+layout.entry,c.z-29,c.x+layout.entry,c.z-32,1.25,.8);addAccess(c.x+layout.entry,c.z-32,s.x,c.z-32,1.25,.8);addAccess(s.x,c.z-32,s.x,s.z+23,1.25,.8);}
  else if(dx===0&&dz>0){/* Civic courtyard is reached on foot from the entrance plaza. */}
  else {const edge=c.x+Math.sign(dx)*31, lane=c.z+(dz>0?15:0), front=s.z+15;addAccess(edge,lane,edge,front,1.25,.8);addAccess(edge,front,s.x,front,1.25,.8);addAccess(s.x,front,s.x,s.z+8,1.25,.8);}
 }
}
function gatewayClear(x,z){return cityGates.some(g=>Math.abs(x-g.x)<8&&Math.abs(z-g.z)<4||Math.hypot(x-g.mx,z-g.mz)<7);}
const siteHeightCache=new WeakMap();
function siteHeight(s){if(!siteHeightCache.has(s))siteHeightCache.set(s,naturalHeight(s.x,s.z));return siteHeightCache.get(s);}
function baseHeight(x,z){const h=naturalHeight(x,z);if(forge&&Math.hypot(x-forge.x,z-forge.z)<76)return THREE.MathUtils.lerp(forge.y,h,THREE.MathUtils.smoothstep(Math.hypot(x-forge.x,z-forge.z),65,76));const s=getSite(Math.floor(x/64),Math.floor(z/64));if(!s)return h;const d=Math.max(Math.abs(x-s.x),Math.abs(z-s.z));const t=(1-THREE.MathUtils.smoothstep(d,26,32))*THREE.MathUtils.smoothstep(riverDistance(x,z),8,13);const flat=THREE.MathUtils.lerp(h,siteHeight(s),t);const a=accessAt(x,z);return flat-.10*t*(1-THREE.MathUtils.smoothstep(a.d,a.width*.6,a.width+.5));}
// Deterministic three-octave value noise, independent of placement RNG.
function terrainNoise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;const a=u*u*(3-2*u),b=v*v*(3-2*v);function hash(p,q){let n=Math.imul(p,374761393)+Math.imul(q,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/2147483648-1;}const l=hash(i,j),r=hash(i,j+1);return l+(hash(i+1,j)-l)*a+(r+(hash(i+1,j+1)-r)*a-l-(hash(i+1,j)-l)*a)*b;}
let fractalReady=false;
function fractalRelief(x,z){if(!fractalReady)return 0;const sm=THREE.MathUtils.smoothstep;const d=riverDistance(x,z);if(d<14||roadDistance(x,z)<8||trailAt(x,z)<2)return 0;if(forge&&Math.hypot(x-forge.x,z-forge.z)<80)return 0;if(abyssIsland&&Math.hypot(x-abyssIsland.x,z-abyssIsland.z)<170)return 0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const p=getSite(Math.floor(x/64)+i,Math.floor(z/64)+j);if(p&&Math.max(Math.abs(x-p.x),Math.abs(z-p.z))<38)return 0;}const mask=sm(d,14,24)*sm(roadDistance(x,z),8,15)*sm(trailAt(x,z),2,7);return mask*(.65*terrainNoise(x/32,z/32)+.30*terrainNoise(x/16,z/16)+.13*terrainNoise(x/8,z/8));}
function height(x,z){if(eclipseMoat&&eclipseRadius(x,z)<57){const r=eclipseRadius(x,z),h=naturalHeight(x,z),a=bridgeSample(x,z,2);if(a?.b.type===5){const w=1-THREE.MathUtils.smoothstep(Math.abs(a.v),6.5,8);return THREE.MathUtils.lerp(h,Math.min(h,a.y-.28),w*(1-THREE.MathUtils.smoothstep(a.over,0,2)));}if(r<49)return h;}const h=baseHeight(x,z)+fractalRelief(x,z);if(riverDistance(x,z)<6.4)return h;const a=bridgeSample(x,z,3);if(!a)return h;const w=(1-THREE.MathUtils.smoothstep(Math.abs(a.v),a.b.width/2,a.b.width/2+2))*(1-THREE.MathUtils.smoothstep(a.over,0,3));return THREE.MathUtils.lerp(h,a.y-.015,w);}
// Regional climate zones, warped boundaries; shared by terrain, plants and map.
const biomes=[
 {name:'Floresta ancestral',x:0,z:0,soil:0x485538,h:.27,trees:.86,grass:.85,size:1.18,fern:1,map:[65,91,49]},
 {name:'Grandes planícies',x:1320,z:1260,soil:0x7b8248,h:.23,trees:.12,grass:1,size:.85,fern:.18,map:[130,146,74]},
 {name:'Floresta outonal',x:-1320,z:1260,soil:0x795137,h:.09,trees:.79,grass:.52,size:1,fern:.45,map:[156,99,49]},
 {name:'Terras pantanosas',x:-1320,z:-1260,soil:0x414a39,h:.31,trees:.52,grass:.72,size:.8,fern:.95,map:[66,85,68]},
 {name:'Deserto',x:1320,z:-1260,soil:0x9a805b,h:.12,trees:0,grass:0,size:.65,fern:0,map:[168,140,89]},
 {name:'Floresta arcana',x:0,z:1470,soil:0x41465d,h:.62,trees:.75,grass:.8,size:1.1,fern:.8,map:[79,83,139]}
];
function originalBiomeAt(x,z){
 const wx=x+360*Math.sin(z*.0017)+170*Math.sin(x*.0031+z*.002),wz=z+340*Math.sin(x*.0015)+140*Math.cos(z*.003);
 let a=0,b=0,d1=Infinity,d2=Infinity;
 for(let i=0;i<6;i++){const p=biomes[i],d=Math.hypot(wx-p.x,wz-p.z)+(i===0?-330:0);if(d<d1){d2=d1;b=a;d1=d;a=i;}else if(d<d2){d2=d;b=i;}}
 return {a,b,t:.5*(1-THREE.MathUtils.smoothstep(d2-d1,0,390))};
}
biomes.push({...biomes[0],name:'Floresta Carmesim',soil:0x64302e,h:.99,map:[145,45,48]}, {...biomes[0],name:'Floresta Cinzenta',soil:0x55585c,h:0,map:[112,116,122]});
let regionalSplit=false;
function biomeAt(x,z){if(abyssIsland&&Math.abs(x-abyssIsland.x)<110&&Math.abs(z-abyssIsland.z)<110&&islandRadius(x,z)<102){const a=Math.sin(x*.075+Math.sin(z*.05))*Math.cos(z*.061)>0?6:5;return {a,b:a===6?5:6,t:.15};}const q=originalBiomeAt(x,z);if(!regionalSplit)return q;
 const u=x+180*Math.sin(z*.003)+90*Math.sin(x*.005+z*.004),id=u<-252?6:u>252?7:0;
 const blend=.5*(1-THREE.MathUtils.smoothstep(Math.abs(Math.abs(u)-252),0,108));
 if(q.a===0&&q.t<blend)return {a:id,b:id===0?(u<0?6:7):0,t:blend};
 return {a:q.a===0?id:q.a,b:q.b===0?id:q.b,t:q.t};}
function desertAt(x,z){return originalBiomeAt(x,z).a===4;}
// Hidden sanctuaries: fixed seeded selection, no road generation or map markers.
const secretTemples=[];
for(const biome of [0,5]){
 const candidates=[], random=rng(481927+biome*391);
 for(let cz=-22;cz<=21;cz++)for(let cx=-22;cx<=21;cx++){
  const x=cx*64+32,z=cz*64+32,k=cx+','+cz,q=biomeAt(x,z);
  if(q.a!==biome||q.t>.25||plannedSites.has(k)||Math.hypot(x,z)<220||roadDistance(x,z)<100||urbanCenters.some(c=>Math.hypot(x-c.x,z-c.z)<c.radius+100))continue;
  let clear=true;for(let dz=-28;dz<=28&&clear;dz+=4)for(let dx=-28;dx<=28;dx+=4){if(riverDistance(x+dx,z+dz)<14||roadDistance(x+dx,z+dz)<45){clear=false;break;}}
  if(clear)candidates.push({x,z,k,score:random()});
 }
 candidates.sort((a,b)=>a.score-b.score);
 let count=0;for(const c of candidates){if(secretTemples.some(t=>Math.hypot(t.x-c.x,t.z-c.z)<135))continue;
 const site={x:c.x,z:c.z,type:7,variant:secretTemples.length};plannedSites.set(c.k,site);siteCache.delete(c.k);secretTemples.push(site);if(++count===5)break;}
 if(count!==5)throw new Error('Celestial sanctuary placement incomplete: '+biome);
}
// Permanent ruined sanctuary at the former inspection lot; secret selection unchanged.
const ruinedSanctuaryEnabled=true;
if(ruinedSanctuaryEnabled){
 const x=-32,z=32,k='-1,0';
 if(plannedSites.has(k))throw new Error('Inspection sanctuary lot occupied');
 const site={x,z,type:7,variant:secretTemples[0].variant,inspection:true,ruined:true};
 plannedSites.set(k,site);siteCache.delete(k);
}
// Sacred library: select after secret temples so their positions never change.
const libraryCandidates=[];
for(let cz=-12;cz<=12;cz++)for(let cx=-12;cx<=12;cx++){
 const x=cx*64+32,z=cz*64+32,k=cx+','+cz;
 if(plannedSites.has(k)||biomeAt(x,z).a!==0||Math.hypot(x,z)<150||originalRoadDistance(x,z)<38||originalRoadDistance(x,z)>220)continue;
 let clear=true;for(let a=-28;a<=28&&clear;a+=4)for(let b=-28;b<=28;b+=4)if(riverDistance(x+a,z+b)<14||roadDistance(x+a,z+b)<5){clear=false;break;}
 if(!clear)continue;
 // Entrance faces south; connect by a dry dogleg outside the building.
 const ez=z+26,ex=x+26,rz=road(ex);
 if(rz<ez&&rz>z-30)continue;
 if(!dryAccess(x,ez,ex,ez)||!dryAccess(ex,ez,ex,rz))continue;
 if([...plannedSites.values()].some(t=>Math.abs(t.x-ex)<32&&t.z>=Math.min(ez,rz)-32&&t.z<=Math.max(ez,rz)+32))continue;
 libraryCandidates.push({x,z,k,ex,ez,rz,score:Math.hypot(x,z)});
}
libraryCandidates.sort((a,b)=>a.score-b.score);
const library=libraryCandidates[0];
if(!library)throw new Error('Sacred library placement unavailable');
plannedSites.set(library.k,{x:library.x,z:library.z,type:8});siteCache.delete(library.k);
addAccess(library.x,library.z+19,library.x,library.ez,2.6,.8);
addAccess(library.x,library.ez,library.ex,library.ez,2.6,.8);
addAccess(library.ex,library.ez,library.ex,library.rz,2.6,.8);
// Hidden forest discoveries, independent of existing site and road generation.
const forestDiscoveries=new Map();
const forestCounts=[20,8,12,15,6,8,10];
const forestCandidates=[], forestRandom=rng(440179);
for(let cz=-22;cz<=21;cz++)for(let cx=-22;cx<=21;cx++){
 const x=cx*64+32,z=cz*64+32,k=cx+','+cz,q=biomeAt(x,z);
 if(![0,2,5].includes(q.a)||q.t>.32||getSite(cx,cz)||Math.hypot(x,z)<120||urbanCenters.some(c=>Math.hypot(x-c.x,z-c.z)<c.radius+80))continue;
 let clear=true;const h=height(x,z);
 for(let dx=-16;dx<=16&&clear;dx+=4)for(let dz=-16;dz<=16;dz+=4){if(roadDistance(x+dx,z+dz)<12||riverDistance(x+dx,z+dz)<14||Math.abs(height(x+dx,z+dz)-h)>3){clear=false;break;}}
 if(clear)forestCandidates.push({x,z,k,score:forestRandom()});
}
forestCandidates.sort((a,b)=>a.score-b.score);
for(let kind=0;kind<forestCounts.length;kind++){
 let n=0;for(const c of forestCandidates){if(forestDiscoveries.has(c.k)||[...forestDiscoveries.values()].some(p=>Math.hypot(p.x-c.x,p.z-c.z)<90))continue;
 forestDiscoveries.set(c.k,{...c,kind});if(++n===forestCounts[kind])break;}
 if(n!==forestCounts[kind])console.warn('Forest discovery count',kind,n);
}
// Footpaths: independent of road and landmark placement.
const trailIndex=new Map(),trailSegments=[],footCrossings=[];
function trailAt(x,z){let d=Infinity;for(const e of trailIndex.get(Math.floor(x/64)+','+Math.floor(z/64))||[]){const t=Math.max(0,Math.min(1,((x-e.x)*e.dx+(z-e.z)*e.dz)/e.l2));d=Math.min(d,Math.hypot(x-e.x-t*e.dx,z-e.z-t*e.dz)-e.width);}return d;}
function trailLine(points,width){for(let i=1;i<points.length;i++){const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z,l2=dx*dx+dz*dz;if(l2<.001)continue;const e={x,z,dx,dz,l2,width};trailSegments.push(e);for(let a=Math.floor((Math.min(x,u)-3)/64);a<=Math.floor((Math.max(x,u)+3)/64);a++)for(let b=Math.floor((Math.min(z,v)-3)/64);b<=Math.floor((Math.max(z,v)+3)/64);b++){const k=a+','+b;if(!trailIndex.has(k))trailIndex.set(k,[]);trailIndex.get(k).push(e);}}}
function trailSafe(x,z){return Math.abs(x)<1420&&Math.abs(z)<1420&&!urbanCenters.some(c=>Math.hypot(x-c.x,z-c.z)<c.radius+35)&&!plannedSites.has(Math.floor(x/64)+','+Math.floor(z/64))&&!forestDiscoveries.has(Math.floor(x/64)+','+Math.floor(z/64));}
function dryTrail(points){return points.every(([x,z])=>trailSafe(x,z)&&riverDistance(x,z)>6.5);}
function approach(point,t,sign,phase){const pts=[];for(let i=0;i<=60;i++){const d=i*2,[x,z]=point(t+sign*d),[u,v]=point(t+sign*d+1);const bend=14*Math.sin(d*.045+phase)*Math.sin(Math.PI*d/120);pts.push([x-(v-z)*bend,z+(u-x)*bend]);}return pts;}
function buildFootpaths(){const random=rng(480071),candidates=[];for(let axis=0;axis<2;axis++)for(let fixed=-1350;fixed<=1350;fixed+=65){const point=t=>axis?[fixed,t]:[t,fixed];let start=null;for(let t=-1410;t<=1410;t+=2){const wet=riverDistance(...point(t))<6.4;if(wet&&start===null)start=t;if(!wet&&start!==null){const a=start-6,b=t+6;start=null;if(b-a<10||b-a>110)continue;const [x,z]=point((a+b)/2);if(originalRoadDistance(x,z)<100||accessAt(x,z).d<30)continue;const left=approach(point,a,-1,fixed),right=approach(point,b,1,fixed+2);if(!dryTrail(left)||!dryTrail(right))continue;let clear=true;for(let k=a;k<=b;k+=2){const [u,v]=point(k);if(!trailSafe(u,v)||bridgeSample(u,v,5)){clear=false;break;}}if(clear)candidates.push({point,a,b,x,z,left,right,score:random()});}}}candidates.sort((a,b)=>a.score-b.score);for(const c of candidates){if(footCrossings.length>=30)break;if(footCrossings.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<95))continue;const i=footCrossings.length,type=i<12?0:i<20?4:1,width=.95+random()*.8;addBridge(c.point,c.a,c.b,{type,width});trailLine(c.left,width*.5);trailLine(c.right,width*.5);const deck=[];for(let t=c.a;t<c.b;t+=2)deck.push(c.point(t));deck.push(c.point(c.b));trailLine(deck,width*.5);footCrossings.push(c);}
// Additional winding branches start at the crossing approaches.
let branches=0;for(let pass=0;pass<4&&branches<48;pass++)for(const c of footCrossings){if(branches>=48)break;const base=(pass%2?c.left:c.right)[25+pass*7];for(let attempt=0;attempt<12;attempt++){const a=random()*Math.PI*2,len=55+random()*90,pts=[];for(let j=0;j<=Math.ceil(len/2);j++){const d=Math.min(len,j*2),bend=10*Math.sin(d*.045)*Math.sin(Math.PI*d/len);pts.push([base[0]+Math.cos(a)*d-Math.sin(a)*bend,base[1]+Math.sin(a)*d+Math.cos(a)*bend]);}if(!dryTrail(pts))continue;trailLine(pts,.4+random()*.35);branches++;break;}}console.info('Footpaths',footCrossings.length,branches);}
buildFootpaths();

regionalSplit=true;
// V0.67: redistribute only secret sanctuaries after the existing world is planned.
// Preserve library, ruined sanctuary, forest discoveries and pedestrian network.
for(const t of secretTemples){const k=Math.floor(t.x/64)+','+Math.floor(t.z/64);plannedSites.delete(k);siteCache.delete(k);}
secretTemples.length=0;
const templeQuotas=[[0,2],[6,2],[7,1],[5,2],[1,1],[3,1],[4,1]];
for(const [biome,quota] of templeQuotas){
 const candidates=[],random=rng(481927+biome*391);
 for(let cz=-22;cz<=21;cz++)for(let cx=-22;cx<=21;cx++){
  const x=cx*64+32,z=cz*64+32,k=cx+','+cz,q=biomeAt(x,z);
  if(q.a!==biome||q.t>.25||plannedSites.has(k)||forestDiscoveries.has(k)||Math.hypot(x,z)<220||roadDistance(x,z)<100||urbanCenters.some(c=>Math.hypot(x-c.x,z-c.z)<c.radius+100))continue;
  let clear=true;
  for(let dz=-32;dz<=32&&clear;dz+=4)for(let dx=-32;dx<=32;dx+=4){const u=x+dx,v=z+dz;if(riverDistance(u,v)<14||roadDistance(u,v)<45||trailAt(u,v)<5||bridgeSample(u,v,2)||biomeAt(u,v).a!==biome){clear=false;break;}}
  if(clear)candidates.push({x,z,k,score:random()});
 }
 candidates.sort((a,b)=>a.score-b.score);
 let count=0;for(const c of candidates){if(secretTemples.some(t=>Math.hypot(t.x-c.x,t.z-c.z)<135))continue;
 const site={x:c.x,z:c.z,type:7,variant:secretTemples.length};plannedSites.set(c.k,site);siteCache.delete(c.k);secretTemples.push(site);if(++count===quota)break;}
 if(count!==quota)throw new Error('Celestial sanctuary placement incomplete: '+biome);
}
// Isolated plateau, selected after all existing sites and paths are fixed.
function placeAbyssIsland(){
 const candidates=[];const sites=[...plannedSites.values(),...forestDiscoveries.values()];
 for(let z=400;z<1250;z+=20)for(let x=-1200;x<-150;x+=20){
  const q=biomeAt(x,z);if(![5,6].includes(q.a)||![5,6].includes(q.b)||q.a===q.b)continue;
  if(sites.some(p=>Math.hypot(x-p.x,z-p.z)<170)||urbanCenters.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+170))continue;
  let clear=true;for(let dz=-160;dz<=160&&clear;dz+=10)for(let dx=-160;dx<=160;dx+=10){if(Math.hypot(dx,dz)>160)continue;const u=x+dx,v=z+dz;if(riverDistance(u,v)<13||roadDistance(u,v)<12||trailAt(u,v)<4||bridgeSample(u,v,3)){clear=false;break;}}
  if(clear)candidates.push({x,z,y:naturalHeight(x,z),score:Math.abs(q.t-.5)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const c of candidates){
  // Connect the single bridge to the nearest reachable existing footpath or road.
  const targets=trailSegments.map(e=>[e.x,e.z]);for(let x=c.x-600;x<=c.x+600;x+=20)targets.push([x,road(x)]);
  targets.sort((a,b)=>Math.hypot(a[0]-c.x,a[1]-c.z)-Math.hypot(b[0]-c.x,b[1]-c.z));
  for(const [x,z] of targets.slice(0,250)){const len=Math.hypot(x-c.x,z-c.z);if(len<160||len>750)continue;const ux=(x-c.x)/len,uz=(z-c.z)/len,point=t=>[c.x+ux*t,c.z+uz*t];let ok=true;for(let t=155;t<=len;t+=2){const [u,v]=point(t);if(riverDistance(u,v)<13||sites.some(p=>Math.hypot(u-p.x,v-p.z)<35)){ok=false;break;}}if(!ok)continue;
   abyssIsland=c;addBridge(point,88,157,{type:4,width:2.2});trailLine([point(65),point(88),point(157),[x,z]],.8);return;
  }
 }
 throw new Error('Island placement unavailable');
}
placeAbyssIsland();
function placeForge(){
 const sites=[...plannedSites.values(),...forestDiscoveries.values()];
 for(let z=850;z<1380;z+=20)for(let x=-1380;x<-650;x+=20){
 if(biomeAt(x,z).a!==2||sites.some(p=>Math.hypot(x-p.x,z-p.z)<115)||urbanCenters.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+100))continue;
 let ok=true;for(let a=-76;a<=76&&ok;a+=4)for(let b=-76;b<=76;b+=4){if(Math.hypot(a,b)>76)continue;if(biomeAt(x+a,z+b).a!==2||riverDistance(x+a,z+b)<14||roadDistance(x+a,z+b)<8||trailAt(x+a,z+b)<3){ok=false;break;}}if(!ok)continue;
 const targets=[];for(const anchor of roadAnchors)for(let t=z-400;t<=z+400;t+=10)targets.push([branchRoad(t,anchor),t]);targets.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z));
 for(const [u,v] of targets.slice(0,80)){if(Math.hypot(u-x,v-z)>500||v<z+66)continue; if(!dryAccess(x,z+65,u,v))continue;let clear=true;for(let t=0;t<=1;t+=.02){const a=x+(u-x)*t,b=z+65+(v-z-65)*t;if(sites.some(p=>Math.hypot(a-p.x,b-p.z)<38)){clear=false;break;}}if(!clear)continue;forge={x,z,y:naturalHeight(x,z)};addAccess(x,z+31,x,z+65,2.6,.8);addAccess(x,z+65,u,v,2.6,.8);return;}
 }
 console.warn('Forge placement unavailable');
}
placeForge();
if(villain){
 eclipseMoat={x:villain.x,z:villain.z,y:siteHeight(villain)};
 addAccess(villain.x,villain.z+27,villain.x,villain.z+55,6,.8);
 addBridge(t=>[villain.x,villain.z+t],27,55,{type:5,width:12,y0:eclipseMoat.y+.12,y1:naturalHeight(villain.x,villain.z+55)+.12});
}
fractalReady=true;

function biomeValue(q,k){return THREE.MathUtils.lerp(biomes[q.a][k],biomes[q.b][k],q.t);}
const biomeSoils=biomes.map(p=>new THREE.Color(p.soil));
// Ancient scars: continuous deterministic world-space fields, no extra terrain meshes.
function ancientGround(x,z){
 const f=Math.sin(x*.037+1.4*Math.sin(z*.023))*Math.cos(z*.043+Math.sin(x*.019));
 const g=Math.cos(x*.061+z*.027)*Math.sin(z*.048-x*.021);
 const a=THREE.MathUtils.smoothstep(f,.05,.48), b=THREE.MathUtils.smoothstep(g,.18,.60);
 return [a,b*(1-a)];
}
function terrain(cx,cz){const g=new THREE.PlaneGeometry(64,64,64,64);g.rotateX(-Math.PI/2);const a=g.attributes.position, colors=[],soilA=[],soilB=[],roadData=[],ancientData=[];const c=new THREE.Color();for(let i=0;i<a.count;i++){const x=cx*64+a.getX(i)+32,z=cz*64+a.getZ(i)+32; a.setY(i,height(x,z));const n=.5+.25*Math.sin(x*.13+Math.sin(z*.09))+.2*Math.cos(z*.19+x*.05);const q=biomeAt(x,z);c.copy(biomeSoils[q.a]).lerp(biomeSoils[q.b],q.t).multiplyScalar(.72+n*.48);const d=riverDistance(x,z);if(d<8){const earth=new THREE.Color(0x77716c).lerp(biomeSoils[q.a],.18);earth.multiplyScalar(.80+.20*Math.sin(z*.53+x*.91));c.lerp(earth,1-THREE.MathUtils.smoothstep(d,5.8,8));c.multiplyScalar(THREE.MathUtils.lerp(.055,1,THREE.MathUtils.smoothstep(a.getY(i),-45,-1)));}else if(roadDistance(x,z)<4.2){const r=roadProfile(x,z),blend=1-THREE.MathUtils.smoothstep(r.d,r.width-.45,r.width+.65);const dirt=new THREE.Color(0x82715d).lerp(biomeSoils[q.a],.18).lerp(new THREE.Color(0x85817a),r.urban);dirt.multiplyScalar(.94+.10*Math.sin(x*1.9+z*2.1)+.06*Math.cos(x*.31-z*.7));c.lerp(dirt,blend);}else if(Math.sin(x*1.7+z*2.3)>.7)c.multiplyScalar(.86);const slope=Math.hypot(height(x+1,z)-height(x-1,z),height(x,z+1)-height(x,z-1));if(d>6&&roadDistance(x,z)>3)c.lerp(new THREE.Color(0x777778),Math.min(.8,Math.max(0,slope-.45)));if(d>6&&roadDistance(x,z)>3){const patch=Math.sin(x*.39+Math.cos(z*.21)*2)*Math.cos(z*.31);c.lerp(new THREE.Color(0x65573e),Math.max(0,patch-.25)*.32);}if(d>8&&roadDistance(x,z)>3.8){const organic=.5+.5*Math.sin(x*.18+Math.sin(z*.11)*2.3)*Math.cos(z*.16);const damp=.5+.5*Math.cos(x*.071-z*.09+Math.sin(z*.23));c.lerp(new THREE.Color(0x554632),THREE.MathUtils.smoothstep(organic,.52,.92)*.28);c.multiplyScalar(1-.13*damp*organic);}const mask=THREE.MathUtils.smoothstep(d,8,11)*THREE.MathUtils.smoothstep(roadDistance(x,z),3.4,5);const weights=[0,0,0,0,0,0];weights[q.a>=6?4:q.a]+=(1-q.t)*mask;weights[q.b>=6?4:q.b]+=q.t*mask;soilA.push(...weights.slice(0,3));soilB.push(...weights.slice(3));const rp=roadProfile(x,z);roadData.push((1-THREE.MathUtils.smoothstep(rp.d,rp.width-.45,rp.width+.65))*THREE.MathUtils.smoothstep(d,8,11),rp.urban,rp.d);if(d>6.4){const tr=trailAt(x,z);if(tr<.65)c.lerp(new THREE.Color(q.a===4?0xa78b65:0x88745b),.85*(1-THREE.MathUtils.smoothstep(tr,-.35,.65)));}const ag=ancientGround(x,z);const site=getSite(cx,cz);const plaza=site?1-THREE.MathUtils.smoothstep(Math.max(Math.abs(x-site.x),Math.abs(z-site.z)),23,30):0;const safe=mask*(1-THREE.MathUtils.smoothstep(0.5-trailAt(x,z),0,1));ancientData.push(ag[0]*safe*(1-plaza),ag[1]*safe*(1-plaza),plaza*THREE.MathUtils.smoothstep(d,8,11));colors.push(c.r,c.g,c.b);}g.setAttribute('ancientData',new THREE.Float32BufferAttribute(ancientData,3));g.setAttribute('roadData',new THREE.Float32BufferAttribute(roadData,3));g.setAttribute('soilA',new THREE.Float32BufferAttribute(soilA,3));g.setAttribute('soilB',new THREE.Float32BufferAttribute(soilB,3));g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
const bark=mat(0x493c36), leaves=[mat(0x304b29),mat(0x405632)], stone=mat(0x777c80), gold=mat(0xc9a55c), cloth=mat(0x55468c), skin=mat(0xd4ac85), boots=mat(0x343044);
const trunkGeo=new THREE.CylinderGeometry(.18,.32,2.8,6), leafGeo=new THREE.IcosahedronGeometry(1.65,1), rockGeo=new THREE.DodecahedronGeometry(1), groundGeo=new THREE.PlaneGeometry(64,64);
groundGeo.rotateX(-Math.PI/2);
function mesh(g,m,parent,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
// Procedural organic surfaces: shared geometry and textures.
function surface(seed,base,kind){const c=document.createElement('canvas');c.width=c.height=512;const t=c.getContext('2d'),r=rng(seed);t.fillStyle=base;t.fillRect(0,0,512,512);for(let i=0;i<18000;i++){const x=r()*512,y=r()*512,v=Math.floor(35+r()*200);t.fillStyle=`rgba(${v},${v},${v},${.05+r()*.23})`;t.fillRect(x,y,kind==='bark'?1+r()*5:2+r()*10,kind==='bark'?12+r()*80:1+r()*8);}if(kind==='bark'){for(let i=0;i<110;i++){let x=r()*512;t.strokeStyle='rgba(35,24,16,.32)';t.lineWidth=1+r()*3;t.beginPath();t.moveTo(x,0);for(let y=0;y<=512;y+=16)t.lineTo(x+Math.sin(y*.045+i)*5,y);t.stroke();}}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;}
function masonry(){const c=document.createElement('canvas');c.width=c.height=512;const t=c.getContext('2d'),r=rng(718);t.fillStyle='#514b43';t.fillRect(0,0,512,512);for(let j=0;j<8;j++)for(let i=-1;i<5;i++){const x=i*128+(j%2)*64,y=j*64,v=110+Math.floor(r()*65);t.fillStyle=`rgb(${v},${v-5},${v-12})`;t.fillRect(x+3,y+3,122,58);t.fillStyle='rgba(255,255,255,.16)';t.fillRect(x+4,y+4,120,3);t.fillStyle='rgba(0,0,0,.22)';t.fillRect(x+4,y+57,120,4);}for(let i=0;i<14000;i++){const x=r()*512,y=r()*512;t.fillStyle=r()<.5?'rgba(30,25,20,.14)':'rgba(220,215,190,.13)';t.fillRect(x,y,1+r()*5,1+r()*4);}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;return tex;}

bark.map=surface(19,'#b0a59a','bark');stone.map=surface(24,'#b9b9b9','rock');bark.bumpMap=bark.map;bark.bumpScale=.075;stone.bumpMap=stone.map;stone.bumpScale=.045;pbrSurface(bark,2.8,.88);pbrSurface(stone,2.2,.85);

function organic(g,seed,amount){const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);const k=1+amount*(Math.sin(x*7+y*4+seed)*Math.cos(z*5-y*3)+.4*Math.sin(z*13+x*8));a.setXYZ(i,x*k,y*k,z*k);}g.computeVertexNormals();return g;}
const crag=organic(new THREE.IcosahedronGeometry(1,2),7,.25);
for(const m of leaves){m.map=surface(98,'#a8b29a','rock');m.bumpMap=m.map;m.bumpScale=.045;}
// Open foliage: actual pointed leaf surfaces, no solid spherical canopy.
const foliageGeo=[];
const foliageMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,roughness:.88});
for(let variant=0;variant<3;variant++){
 const rr=rng(8011+variant*719), pos=[], colors=[];
 const color=new THREE.Color();
 for(let spray=0;spray<9;spray++){
  const a=spray*2.399+rr()*.6, reach=.45+rr()*.85;
  const dir=new THREE.Vector3(Math.cos(a),-.48+rr()*.96,Math.sin(a)).normalize();
  const side=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
  for(let j=0;j<10;j++){
   const t=.22+j*.085, sign=j%2?1:-1;
   const center=dir.clone().multiplyScalar(reach*t).addScaledVector(side,sign*(.12+rr()*.16));
   center.y+=(rr()-.5)*.32;
   const axis=dir.clone().multiplyScalar(.45).addScaledVector(side,sign*.85).normalize();
   axis.y+=(rr()-.5)*.8;axis.normalize();
   const cross=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(.15,1,.25)).normalize();
   const len=.16+rr()*.18,w=len*(.28+rr()*.18);
   const base=center.clone().addScaledVector(axis,-len*.5),tip=center.clone().addScaledVector(axis,len*.5);
   const left=center.clone().addScaledVector(cross,w),right=center.clone().addScaledVector(cross,-w),mid=center.clone();mid.y+=len*.12;
   color.setHSL(.23+rr()*.075,.36+rr()*.18,.125+rr()*.115);
   for(const v of [base,left,mid,left,tip,mid,tip,right,mid,right,base,mid]){pos.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();foliageGeo.push(g);
}
const regionalFoliage=biomes.map((p,i)=>{const m=foliageMat.clone();if(i===2||i===5||i>=6){m.vertexColors=false;m.color.setHex(i===2?0x9b5427:i===5?0x455b99:i===6?0xa52b35:0x92979d);}else if(i===3)m.color.setHex(0x91a88c);return m;});
const moss=mat(0x465632), twig=mat(0x4b4036);
// V0.23.2: curved fern fronds with folded paired leaflets.
const fernGeo=new THREE.BufferGeometry(),fv=[],fc=[];
const fernColor=new THREE.Color();
function fernTri(a,b,c,h){fernColor.setHSL(h,.46,.21);for(const p of [a,b,c]){fv.push(...p);fc.push(fernColor.r,fernColor.g,fernColor.b);}}
for(let j=0;j<7;j++){const a=j*2.399,X=Math.cos(a),Z=Math.sin(a);const reach=.72+(j%3)*.12;
 const point=(t,w=0,lift=0)=>[X*reach*t-Z*w,.04+Math.sin(t*2.65)*(.35+j%3*.07)+lift,Z*reach*t+X*w];
 for(let k=0;k<9;k++){const t=k/9,u=(k+1)/9;fernTri(point(t,-.009),point(t,.009),point(u,.009),.25);fernTri(point(t,-.009),point(u,.009),point(u,-.009),.25);}
 for(let k=1;k<9;k++){const t=k/10,w=.20*Math.sin(Math.PI*t);for(const sign of [-1,1]){const base=point(t),tip=point(t+.13,sign*w),left=point(t+.025,sign*w*.48),right=point(t+.105,sign*w*.42),mid=point(t+.065,sign*w*.48,.026);fernTri(base,left,mid,.27);fernTri(left,tip,mid,.29);fernTri(tip,right,mid,.25);fernTri(right,base,mid,.26);}}
}fernGeo.setAttribute('position',new THREE.Float32BufferAttribute(fv,3));fernGeo.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));fernGeo.computeVertexNormals();const fernMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1});
const litterGeo=new THREE.BufferGeometry();litterGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.045,0,0,0,.018,.075,.045,0,0,-.045,0,0,.045,0,0,0,.012,-.085],3));litterGeo.computeVertexNormals();const litterMat=new THREE.MeshStandardMaterial({color:0x8b633d,side:THREE.DoubleSide,roughness:1});
const {player,legs,arms,cape}=createPlayer(THREE,scene,mat,mesh,surface,skin,boots);
// Compatibility with environment.js: daylight only, no water material or render target.
const daylightState={uniforms:{daylight:{value:1}}};
const crystalMat=new THREE.MeshStandardMaterial({color:0x6ad9e8,emissive:0x1688b5,emissiveIntensity:.65,roughness:.25});
const crystalGeo=new THREE.OctahedronGeometry(.7), blockGeo=new THREE.BoxGeometry(1,1,1), bushGeo=new THREE.IcosahedronGeometry(.65,0);
const bushMat=mat(0x3d5932), flowerMat=mat(0xb47b55), ruinMat=mat(0x62666d);ruinMat.map=masonry();ruinMat.bumpMap=ruinMat.map;ruinMat.bumpScale=.065;pbrSurface(ruinMat,3,.86);
const neutralBush=bushMat.clone(),neutralFlower=flowerMat.clone();neutralBush.color.setHex(0xffffff);neutralFlower.color.setHex(0xffffff);
const tuftGeo=new THREE.BufferGeometry(),tv=[];for(let i=0;i<7;i++){const a=i*2.399,X=Math.cos(a),Z=Math.sin(a),hh=.48+(i%4)*.16;const blade=(t,sign)=>{const d=.075+.48*t*t,w=.052*(1-t)*sign;return [X*d-Z*w,hh*t,Z*d+X*w];};for(let j=0;j<3;j++){const t=j/4,u=(j+1)/4;tv.push(...blade(t,-1),...blade(t,1),...blade(u,1),...blade(t,-1),...blade(u,1),...blade(u,-1));}tv.push(...blade(.75,-1),...blade(.75,1),...blade(1,0));}tuftGeo.setAttribute('position',new THREE.Float32BufferAttribute(tv,3));tuftGeo.computeVertexNormals();const tuftMat=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:1});
// Shared folded leaves and flower heads, built entirely from geometry.
function groundPlant(kind){const v=[],colors=[];const c=new THREE.Color();
 function tri(a,b,d,col){v.push(...a,...b,...d);c.setHex(col);for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);}
 for(let j=0;j<(kind===0?11:5);j++){const a=j*2.399,ux=Math.cos(a),uz=Math.sin(a),h=kind===0?.22+(j%4)*.09:.32+(j%3)*.08,L=kind===0?.38:.12;
 const root=[0,0,0],mid=[ux*L*.55,h*.85,uz*L*.55],tip=[ux*L,h*.55,uz*L],w=kind===0?.075:.035;
 const left=[mid[0]-uz*w,mid[1]-.035,mid[2]+ux*w],right=[mid[0]+uz*w,mid[1]-.035,mid[2]-ux*w];
 tri(root,left,mid,0x293e20);tri(root,mid,right,0x354f2b);tri(mid,left,tip,0x506b3b);tri(mid,tip,right,0x36532c);
 if(kind===1){const y=h+.08,x=ux*.08,z=uz*.08;tri([x-.012,0,z],[x+.012,0,z],[x,y,z],0x405b30);tri([x,0,z-.012],[x,0,z+.012],[x,y,z],0x405b30);for(let k=0;k<5;k++){const b=k*1.2566;tri([x,y,z],[x+Math.cos(b-.4)*.075,y+.025,z+Math.sin(b-.4)*.075],[x+Math.cos(b+.4)*.075,y+.025,z+Math.sin(b+.4)*.075],j%2?0xc7b76c:0xa88aa8);}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
const broadleafGeo=groundPlant(0),bloomGeo=groundPlant(1),groundPlantMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1});
const identity=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),branchGeo=new THREE.CylinderGeometry(.52,1,1,7),capGeo=new THREE.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI/2),mushStem=mat(0x9b8c77),mushCap=mat(0x75463b),glowMush=new THREE.MeshStandardMaterial({color:0x5b9d98,emissive:0x247e78,emissiveIntensity:.65});
const chunks=new Map(), SIZE=64, LIMIT=1500;
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
// Terrain-only foreground clipping for the distant orthographic camera.
// The virtual foreground plane is independent of the player's screen position.
const terrainClipDepth={value:80};
const islandMistTime={value:0};
grass.onBeforeCompile=function(shader){
 shader.uniforms.eclipseMistCenter={value:new THREE.Vector2(eclipseMoat?.x??99999,eclipseMoat?.z??99999)};shader.uniforms.islandMistTime=islandMistTime;shader.uniforms.islandMistCenter={value:new THREE.Vector2(abyssIsland.x,abyssIsland.z)};
 shader.uniforms.arcTerrainClipDepth=terrainClipDepth;
 shader.vertexShader='attribute vec3 ancientData; varying vec3 vAncient; attribute vec3 roadData; varying vec3 vRoadData; attribute vec3 soilA; attribute vec3 soilB; varying vec3 vSoilA; varying vec3 vSoilB; varying vec2 vSoilWorld; varying float vAbyssY;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vAncient=ancientData; vAbyssY=(modelMatrix*vec4(position,1.0)).y; vRoadData=roadData; vSoilA=soilA; vSoilB=soilB; vSoilWorld=(modelMatrix*vec4(position,1.0)).xz;`);
 shader.fragmentShader=`varying vec3 vAncient; uniform vec2 eclipseMistCenter; uniform float islandMistTime; uniform vec2 islandMistCenter; varying vec3 vRoadData; varying vec3 vSoilA; varying vec3 vSoilB; varying vec2 vSoilWorld; varying float vAbyssY;
 float soilHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 `+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec2 p=vSoilWorld;
 float moss=smoothstep(0.05,0.65,sin(p.x*2.7+sin(p.y*1.9))*cos(p.y*2.1));
 float meadow=0.5+0.5*sin(p.x*4.1+sin(p.y*3.0))*cos(p.y*4.5);
 vec2 leafP=p*5.0; vec2 leafCell=floor(leafP); vec2 leafUV=fract(leafP)-0.5;
 float ang=soilHash(leafCell)*6.283; vec2 leafRot=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*leafUV;
 float leaf=1.0-smoothstep(0.65,1.0,length(leafRot/vec2(0.39,0.13)));
 float mud=0.5+0.5*sin(p.x*3.0+sin(p.y*2.5))*sin(p.y*3.4);
 vec2 crackP=p*2.1+0.18*sin(p.yx*4.0); vec2 crackUV=abs(fract(crackP)-0.5);
 float crack=smoothstep(0.43,0.49,max(crackUV.x,crackUV.y));
 float sand=0.5+0.5*sin(p.x*14.0+p.y*5.0+sin(p.y*3.0));
 float mineral=step(0.86,soilHash(floor(p*7.0)))*(1.0-smoothstep(0.12,0.43,length(fract(p*7.0)-0.5)));
 vec3 delta=vSoilA.x*(vec3(-0.16,-0.10,-0.20)+moss*vec3(0.12,0.27,0.06))
 +vSoilA.y*(meadow-0.5)*vec3(0.19,0.25,0.12)
 +vSoilA.z*(leaf*vec3(0.48,0.19,-0.12)-vec3(0.08,0.09,0.08))
 +vSoilB.x*(mud*vec3(0.10,0.08,0.04)-vec3(0.25,0.22,0.19))
 +vSoilB.y*(vec3(0.14,0.10,0.04)+sand*0.09-crack*0.35)
 +vSoilB.z*(mineral*vec3(0.20,0.38,0.65)+vec3(-0.08,0.01,0.09));
 diffuseColor.rgb*=max(vec3(0.35),vec3(1.0)+delta);
 float grit=soilHash(floor(p*22.0));
 float rut=1.0-smoothstep(0.13,0.34,abs(vRoadData.z-0.85));
 vec2 tile=p*3.0; tile.x+=0.5*mod(floor(tile.y),2.0);
 vec2 cell=fract(tile); float joint=1.0-smoothstep(0.035,0.11,min(min(cell.x,1.0-cell.x),min(cell.y,1.0-cell.y)));
 vec3 dirtTone=vec3(0.88+0.24*grit-0.17*rut);
 vec3 paving=vec3(0.82+0.28*soilHash(floor(tile)))*(1.0-0.38*joint)+joint*vec3(0.015,0.055,0.012);
 diffuseColor.rgb*=mix(vec3(1.0),mix(dirtTone,paving,vRoadData.y),vRoadData.x);
 // Weathered slabs, radial impact scars and mineral fissures.
 vec2 ap=p*.075; vec2 ac=floor(ap); vec2 av=fract(ap)-.5;
 float ar=length(av*vec2(1.,1.35)); float ring=1.-smoothstep(.025,.075,abs(ar-.30+.025*sin(p.x*2.+p.y)));
 float fissure=1.-smoothstep(.012,.055,abs(sin(p.x*.83+p.y*.39+sin(p.y*.78)*1.4)));
 float ash=.72+.23*grit-.26*ring-.20*fissure;
 vec3 burned=vec3(.095,.065,.047)*ash+vec3(.035,.014,.007)*ring;
 vec3 rocky=vec3(.27,.25,.23)*(.75+.3*grit-.30*fissure);
 vec2 slab=p*.85;slab.x+=.5*mod(floor(slab.y),2.);vec2 sv=fract(slab);float seam=1.-smoothstep(.015,.045,min(min(sv.x,1.-sv.x),min(sv.y,1.-sv.y)));
 vec3 stoneFloor=vec3(.32,.29,.25)*(.75+.28*soilHash(floor(slab))-.40*seam+.10*grit);
 diffuseColor.rgb=mix(diffuseColor.rgb,burned,vAncient.x*.92);diffuseColor.rgb=mix(diffuseColor.rgb,rocky,vAncient.y*.9);diffuseColor.rgb=mix(diffuseColor.rgb,stoneFloor,vAncient.z*.92);
 float ir=length(p-islandMistCenter); float mist=smoothstep(95.0,110.0,ir)*(1.0-smoothstep(140.0,153.0,ir))*(1.0-smoothstep(-90.0,-8.0,vAbyssY));
 mist=max(mist,(1.0-smoothstep(2.0,5.0,abs(length(p-eclipseMistCenter)-40.0)))*(1.0-smoothstep(-35.0,-5.0,vAbyssY)));
 vec3 mistColor=mix(vec3(.38,.025,.075),vec3(.19,.035,.48),.5+.5*sin(p.x*.09+p.y*.07+islandMistTime*.3));
 diffuseColor.rgb=mix(diffuseColor.rgb,mistColor,mist*.9);
 `);

 shader.fragmentShader='uniform float arcTerrainClipDepth;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  float arcMask=1.0-smoothstep(arcTerrainClipDepth-3.0,arcTerrainClipDepth+3.0,vViewPosition.z);
  float arcNoise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
  if(arcMask>arcNoise) discard;
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
 float abyssHaze=1.0-smoothstep(-48.0,-2.0,vAbyssY);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(0.045,0.047,0.055),abyssHaze);`);
};
grass.customProgramCacheKey=()=> 'arcane-terrain-soils-v073';
// Continuous world-space density field: dense colonies and open clearings.
function vegetationPatch(x,z){const a=.5+.5*Math.sin(x*.095+2*Math.sin(z*.067))*Math.cos(z*.083+Math.sin(x*.041));const b=.5+.5*Math.sin(x*.31+z*.19)*Math.cos(z*.27-x*.13);return THREE.MathUtils.smoothstep(a*.76+b*.24,.23,.78);}
function vegetationPoint(random,i,centers){if(i%5===0)return [random()*64,random()*64];const c=centers[i%centers.length],a=random()*Math.PI*2,d=Math.pow(random(),1.7)*c[2];return [c[0]+Math.cos(a)*d,c[1]+Math.sin(a)*d];}
function vegetationCenters(random){return Array.from({length:34},()=>[random()*64,random()*64,1.5+random()*5]);}
function vegetationClear(x,z){const a=ancientGround(x,z);if(a[0]+a[1]>.48)return false;if(eclipseMoat&&Math.abs(x-eclipseMoat.x)<16&&z-eclipseMoat.z>27&&z-eclipseMoat.z<56)return false;if(trailAt(x,z)<.25)return false;if(desertAt(x,z))return false;if(riverDistance(x,z)<7||roadDistance(x,z)<4)return false;for(const b of bridgeIndex.get(Math.floor(x/64)+','+Math.floor(z/64))||[]){const dx=x-b.x,dz=z-b.z;if(Math.abs(dx*b.ux+dz*b.uz)<b.length/2+2&&Math.abs(-dx*b.uz+dz*b.ux)<4)return false;}return true;}
const regionalPlants=biomes.map((_,i)=>{const m=groundPlantMat.clone();m.color.setHex([0xffffff,0xdce9ad,0xd6a66e,0x91cbb0,0xd5b978,0x929fff,0xe04450,0xb9bdc2][i]);return m;});
const regionalFerns=biomes.map((_,i)=>{const m=fernMat.clone();m.color.copy(regionalPlants[i].color);return m;});
// V0.33.2: shared procedural architectural palette.
const archStone=[0x99948a,0xa39b84,0xa28a70,0x74847a,0xb6a082,0x85869e,0x99817e,0x92959a].map(c=>{const m=ruinMat.clone();m.color.setHex(c);return m;});
const archRoof=[0x554039,0x66503b,0x794735,0x414d46,0x806044,0x45465e,0x55343a,0x515358].map(c=>mat(c));
const archDark=mat(0x252b2b),archWood=mat(0x594334);
// Shared procedural material textures, generated once.
function buildingMaterial(base,kind){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),r=rng(917+kind*73);g.scale(8,8);g.fillStyle=base;g.fillRect(0,0,128,128);
 if(kind===2||kind===4){for(let y=0;y<128;y+=16)for(let x=-32+(y/16%2)*16;x<128;x+=32){g.fillStyle='rgba(0,0,0,.48)';g.fillRect(x,y,32,16);g.fillStyle=base;g.fillRect(x+.65,y+.65,30.7,14.7);g.fillStyle='rgba(255,255,255,.15)';g.fillRect(x+1,y+1,30,.65);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x+1,y+14,30,.9);}}
 if(kind===0||kind===3){for(let x=0;x<128;x+=16){g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x,0,.7,128);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+.8,0,.45,128);}}
 for(let i=0;i<34000;i++){g.fillStyle=r()<.5?'rgba(0,0,0,.065)':'rgba(255,255,255,.065)';g.fillRect(r()*128,r()*128,kind===0||kind===3?.12+r()*.4:.2+r()*1.5,kind===0||kind===3?1+r()*14:.12+r()*.7);}
 for(let i=0;i<65;i++){let x=r()*128,y=r()*128;g.strokeStyle='rgba(25,19,15,.22)';g.lineWidth=.12+r()*.22;g.beginPath();g.moveTo(x,y);for(let j=0;j<4;j++){x+=(r()-.5)*(kind===0?1:4);y+=r()*3;g.lineTo(x,y);}g.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return new THREE.MeshStandardMaterial({map:t,roughness:kind===4?.72:.86});}

const buildWood=buildingMaterial('#806044',0),buildPlaster=buildingMaterial('#c4b18c',1),buildBrick=buildingMaterial('#92583e',2),buildThatch=buildingMaterial('#9c814b',3),buildTile=buildingMaterial('#794637',4),buildSand=buildingMaterial('#b49a70',2),buildMetal=mat(0x6d6652);
for(const m of archRoof)m.map=buildTile.map;archWood.map=buildWood.map;archDark.map=buildPlaster.map;buildMetal.roughness=.42;buildMetal.metalness=.7;
const gableGeo=new THREE.BufferGeometry();gableGeo.setAttribute('position',new THREE.Float32BufferAttribute([-0.5,0,0, .5,0,0, 0,1,0, .5,0,0,-.5,0,0,0,1,0],3));gableGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1,1,0,0,0,.5,1],2));gableGeo.computeVertexNormals();
// Shared urban props; no per-chunk geometry or external assets.
const urbanCylinder=new THREE.CylinderGeometry(.5,.5,1,12),urbanRing=new THREE.TorusGeometry(.5,.085,5,16),urbanWheel=new THREE.TorusGeometry(.5,.075,5,12);
const urbanCloth=[0x82634a,0x6e3940,0x596b53,0x77718b,0xa28b60,0x414f70,0x71353c,0x77777d].map(c=>mat(c));
const lanternGlow=new THREE.MeshStandardMaterial({color:0xffbd64,emissive:0xff8b32,emissiveIntensity:1.1,roughness:.7});
const celestialGold=new THREE.MeshStandardMaterial({color:0xd6ac51,metalness:.55,roughness:.38,emissive:0x51320a,emissiveIntensity:.18});
const celestialIvory=buildingMaterial('#bcb49a',0), celestialGreen=mat(0x245b42),celestialRed=mat(0x842e38);
const templeSurfaceStore={userData:{}};
const templeMasonry=interiorFloor(templeSurfaceStore,true);templeMasonry.color.set(0xc5b99d);templeMasonry.bumpScale=.085;templeMasonry.roughness=.83;
const templeRoofStone=interiorFloor(templeSurfaceStore,false);templeRoofStone.color.set(0x879c8d);templeRoofStone.bumpScale=.09;
const templeDoorWood=buildingMaterial('#63432b',0);templeDoorWood.bumpScale=.09;
// UV repeat by physical dimensions, with a small shared geometry cache.
const templeBoxCache=new Map();
function templeBox(w,h,d){const key=[w,h,d].map(n=>Math.round(n*100)).join(',');if(templeBoxCache.has(key))return templeBoxCache.get(key);const g=new THREE.BoxGeometry(1,1,1),uv=g.attributes.uv;for(let face=0;face<6;face++){const a=face<2?d:w,b=face===2||face===3?d:h;for(let i=face*4;i<face*4+4;i++)uv.setXY(i,uv.getX(i)*a/6,uv.getY(i)*b/6);}templeBoxCache.set(key,g);return g;}
const celestialGems=[0x39c68a,0xd74755,0x5f9bea,0xe6b94e,0xb278df,0x75e1d8].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.32,roughness:.24,metalness:.25}));
const libraryDome=new THREE.SphereGeometry(1,32,12,0,Math.PI*2,0,Math.PI/2);
const libraryBookColors=[celestialRed,celestialGreen,cloth,celestialGold,boots];

const forgeStone=mat(0x39343a),forgeSilver=new THREE.MeshStandardMaterial({color:0xc5ced8,metalness:.55,roughness:.32}),forgeLava=new THREE.MeshStandardMaterial({color:0xff6820,emissive:0xff3100,emissiveIntensity:1.5});
// Limit reflection sampling to existing ornamental materials.
if(cinematicProbe){for(const m of [celestialGold,forgeSilver,...celestialGems]){m.envMap=cinematicProbe.texture;m.envMapIntensity=.65;m.needsUpdate=true;}}
celestialGold.roughness=.32;celestialGold.metalness=.88;forgeSilver.roughness=.29;forgeSilver.metalness=.92;
forgeLava.roughness=.72;
const metalMicro=surface(631,'#bcbcbc','bark');
const metalTemplate=pbrSurface(new THREE.MeshStandardMaterial({map:metalMicro}),.65,.31,.96);
function polishMetal(m){if(m.metalness<.5)return m;m.normalMap=metalTemplate.normalMap;m.normalScale.set(.35,.35);m.roughnessMap=metalTemplate.roughnessMap;m.metalnessMap=metalTemplate.metalnessMap;m.roughness=Math.min(1,m.roughness/.31);m.metalness=1;m.needsUpdate=true;return m;}
polishMetal(celestialGold);polishMetal(forgeSilver);


const forgeWall=new THREE.MeshStandardMaterial({color:0x777078,map:masonry(),roughness:.92});forgeWall.bumpMap=forgeWall.map;forgeWall.bumpScale=.07;pbrSurface(forgeWall,3,.87);
const forgeDisk=new THREE.CylinderGeometry(.5,.5,1,32),forgeFloorGeo=new THREE.CylinderGeometry(.5,.5,1,32),forgeBowl=new THREE.CylinderGeometry(.5,.32,1,32,1,true),forgeTri=new THREE.BufferGeometry();
forgeTri.setAttribute('position',new THREE.Float32BufferAttribute([-30,0,-30,30,0,-30,0,38,0,30,0,-30,30,0,30,0,38,0,-30,0,30,-30,0,-30,0,38,0,-30,0,30,-5,0,30,-5,8,23.684,-30,0,30,-5,8,23.684,0,38,0,5,0,30,30,0,30,5,8,23.684,30,0,30,0,38,0,5,8,23.684,-5,8,23.684,5,8,23.684,0,38,0],3));forgeTri.computeVertexNormals();
const forgeShell=new THREE.MeshStandardMaterial({color:0x51474a,roughness:.9,side:THREE.DoubleSide});

const eclipseStone=templeMasonry.clone();eclipseStone.color.set(0x353039);eclipseStone.roughness=.42;
const eclipseRed=new THREE.MeshStandardMaterial({color:0x8a2019,emissive:0x9b2010,emissiveIntensity:.7});
const guardianGeo=new THREE.SphereGeometry(.5,20,14);
const guardianStone=new THREE.MeshStandardMaterial({color:0x39343b,roughness:.83,metalness:.04,bumpMap:surface(817,'#777777','stone'),bumpScale:.085});
// Continuous sculpted profiles, with tapered anatomical cross sections.
function guardianLoft(rows){const v=[],uv=[],idx=[],n=32;for(let i=0;i<rows.length;i++){const [x,y,z,rx,rz]=rows[i];for(let j=0;j<=n;j++){const a=j*2*Math.PI/n,noise=1+.014*Math.sin(a*7+i*.8)+.009*Math.cos(a*11-i*.7);v.push(x+rx*Math.cos(a)*noise,y,z+rz*Math.sin(a)*noise);uv.push(j/n,i/(rows.length-1));}}for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+1;idx.push(a,a+n+1,b,b,a+n+1,b+n+1);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
const guardianTorso=guardianLoft([[0,4.8,0,.04,.04],[0,5.05,0,.9,.59],[0,5.55,0,1.08,.72],[0,6.05,0,.87,.65],[0,6.55,.03,.98,.72],[0,7.05,.04,1.36,.83],[0,7.5,.04,1.59,.92],[0,7.85,0,1.55,.76],[0,8.15,0,1.02,.55],[0,8.55,0,.48,.45],[0,8.85,0,.04,.04]]);
const guardianLimbs=[-1,1].map(pose=>[-1,1].map(k=>({leg:guardianLoft([[k*.83,1.9,.15,.03,.03],[k*.83,2.08,.24,.48,.72],[k*.88,2.45,0,.39,.42],[k*.99,3.05,-.13,.49,.49],[k*1.03,3.75,-.12,.37,.42],[k*.92,4.25,0,.55,.59],[k*.78,4.85,0,.65,.65],[k*.65,5.55,0,.52,.55],[k*.6,5.85,0,.03,.03]]),arm:guardianLoft([[k*2.35,4.35,.55+pose*k*.25,.04,.04],[k*2.35,4.65,.55+pose*k*.25,.34,.37],[k*2.31,5.1,.4+pose*k*.2,.29,.31],[k*2.25,5.65,.22,.43,.41],[k*2.1,6.25,.1,.34,.39],[k*1.9,6.8,0,.52,.5],[k*1.65,7.45,0,.65,.63],[k*1.4,7.95,0,.48,.49],[k*1.25,8.15,0,.04,.04]])})));
const guardianFang=guardianLoft([[0,0,0,.008,.008],[0,.12,0,.06,.055],[0,.28,-.025,.095,.08]]);
const guardianWingMat=guardianStone.clone();guardianWingMat.side=THREE.DoubleSide;
function guardianWing(k){const p=[[k*1.1,7.5,-.65],[k*2.2,9.1,-.9],[k*4.8,11.3,-1.4],[k*4.2,8.1,-1.7],[k*3.3,8.7,-1.45],[k*3.4,6.2,-1.6],[k*2.5,7.0,-1.2],[k*1.7,5.6,-.85]];const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7]);g.computeVertexNormals();return g;}
const guardianHorns=[-1,1].map(k=>guardianLoft([[k*.48,9.85,0,.36,.33],[k*.65,10.35,-.03,.29,.26],[k*.96,10.85,-.14,.19,.17],[k*1.16,11.3,-.34,.09,.08],[k*1.12,11.65,-.52,.01,.01]]));
const guardianWings=[guardianWing(-1),guardianWing(1)];
const eclipseRing=new THREE.TorusGeometry(1,.045,10,64),eclipseDisk=new THREE.CircleGeometry(1,64);
function makeChunk(cx,cz){const group=new THREE.Group();group.position.set(cx*SIZE,0,cz*SIZE);scene.add(group);const r=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^9123);const floor=mesh(terrain(cx,cz),grass,group,32,0,32);floor.castShadow=false;const obstacles=[];const site=getSite(cx,cz);const discovery=forestDiscoveries.get(cx+','+cz);const inSite=(x,z)=>(eclipseMoat&&Math.abs(x-eclipseMoat.x)<15&&z-eclipseMoat.z>25&&z-eclipseMoat.z<59)||(forge&&Math.hypot(x-forge.x,z-forge.z)<65)||trailAt(x,z)<.65||(discovery&&Math.hypot(x-discovery.x,z-discovery.z)<15)||gatewayClear(x,z)||(site&&Math.max(Math.abs(x-site.x),Math.abs(z-site.z))<27);r();
// V0.23.3: intersect the actual terrain triangles with the water level.
// The shoreline follows the rendered ground, not a fixed-width floating ribbon.
// Instanced vegetation keeps draw calls low on mobile.
const deco=new THREE.InstancedMesh(bushGeo,neutralBush,100),flowers=new THREE.InstancedMesh(bushGeo,neutralFlower,35);const dummy=new THREE.Object3D();let nb=0,nf=0;
for(let i=0;i<135;i++){const x=r()*64,z=r()*64,wx=cx*64+x,wz=cz*64+z;if(ancientGround(wx,wz).reduce((a,b)=>a+b,0)>.48||desertAt(wx,wz)||inSite(wx,wz)||riverDistance(wx,wz)<6||roadDistance(wx,wz)<3)continue;const flower=i%4===0;const obj=flower?flowers:deco;if(flower?nf>=35:nb>=100)continue;dummy.position.set(x,height(wx,wz)+.12,z);dummy.scale.set(flower?.17:.45,flower?.24:.35,flower?.17:.45);dummy.rotation.y=r()*6.28;dummy.updateMatrix();const idx=flower?nf++:nb++;obj.setMatrixAt(idx,dummy.matrix);const region=biomeAt(wx,wz).a;obj.setColorAt(idx,new THREE.Color(region===6?0x8e303c:region===7?0x85898d:region===5?0x7653ad:flower?0xb47b55:0x3d5932));}
deco.count=nb;flowers.count=nf;group.add(deco,flowers);
// Batched grass tufts and wildflowers; shared geometry across chunks.
const gr=rng(Math.imul(cx,18313)^Math.imul(cz,99173)^321),gc=vegetationCenters(gr);const tufts=new THREE.InstancedMesh(tuftGeo,tuftMat,2400);let nt=0;const grassColor=new THREE.Color();
for(let i=0;i<2400;i++){const [x,z]=vegetationPoint(gr,i,gc),wx=cx*64+x,wz=cz*64+z;if(x<0||x>=64||z<0||z>=64||inSite(wx,wz)||!vegetationClear(wx,wz))continue;const q=biomeAt(wx,wz),patch=vegetationPatch(wx,wz);if(gr()>(.10+.90*patch)*(.48+.52*biomeValue(q,'grass')))continue;dummy.position.set(x,height(wx,wz),z);dummy.rotation.set(0,gr()*6.28,0);const k=(.65+gr()*.9)*(q.a===4?.75:1);dummy.scale.set(k*(1.35+patch*.65),k*(.85+patch*.55),k*(1.35+patch*.65));dummy.updateMatrix();tufts.setMatrixAt(nt,dummy.matrix);tufts.setColorAt(nt++,grassColor.setHSL(q.a===6?.99:q.a===5?.72:biomeValue(q,'h')+(gr()-.5)*.06,q.a===7?.035:.40,.16+gr()*.11));}tufts.count=nt;group.add(tufts);
// Deterministic landmarks, including one near the starting area.
if(false){const x=10+r()*7,z=9+r()*7,wx=cx*64+x,wz=cz*64+z;if(riverDistance(wx,wz)>6){const h=height(wx,wz);mesh(blockGeo,ruinMat,group,x,h+.25,z).scale.set(4,.5,4);for(const side of [-1,1]){mesh(blockGeo,ruinMat,group,x+side*1.6,h+1.4,z).scale.set(.65,2.8,.65);}mesh(crystalGeo,crystalMat,group,x,h+1.4,z);for(let j=0;j<4;j++){const a=j*Math.PI/2;const px=x+Math.cos(a)*1.7,pz=z+Math.sin(a)*1.7;mesh(blockGeo,stone,group,px,h+.45,pz).scale.set(.85,.25,.85);mesh(blockGeo,ruinMat,group,px,h+1.1,pz).scale.set(.48,1.2,.48);mesh(blockGeo,stone,group,px,h+1.8,pz).scale.set(.7,.2,.7);}mesh(blockGeo,gold,group,x,h+.65,z).scale.set(1.1,.16,1.1);for(const side of [-1,1]){for(let j=0;j<5;j++){const o=mesh(blockGeo,ruinMat,group,x+side*(1.6-j*.25),h+2.9+j*.22,z);o.scale.set(.52,.38,.65);o.rotation.z=side*.55;}mesh(new THREE.ConeGeometry(.43,.75,4),stone,group,x+side*1.6,h+3.1,z+1.7).userData.ownedGeometry=true;}for(const side of [-1,1]){for(let j=0;j<3;j++){mesh(blockGeo,stone,group,x+side*1.6,h+.45+j*.83,z).scale.set(.78,.13,.78);}mesh(blockGeo,gold,group,x+side*1.6,h+1.65,z+.34).scale.set(.12,.48,.035);}obstacles.push([wx,wz,2.1]);}}

const batches=new Map();
function instance(g,m,x,y,z,sx,sy,sz,rotation){if(g===fernGeo||g===broadleafGeo||g===bloomGeo||g===litterGeo||g===capGeo||m===mushStem||m===moss||foliageGeo.includes(g)){if(desertAt(cx*64+x,cz*64+z)){if(m===moss)m=stone;else return;}}const key=g.uuid+m.uuid;let batch=batches.get(key);if(!batch){batch={g,m,matrices:[]};batches.set(key,batch);}dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.copy(rotation||identity);dummy.updateMatrix();batch.matrices.push(dummy.matrix.clone());}
// V0.67: eight structural archetypes, sharing the existing geometry/material batches.
const treeProfiles=[
 [1.06,1.20,1.25,1.15,.95,.12], // robust
 [1.42,.58,.72,.65,1.12,.10], // slender
 [1.00,.98,1.02,.92,.86,1.05], // twisted
 [1.12,1.18,.90,.85,1.38,.22], // weeping
 [1.08,1.10,1.05,.94,1.0,.18], // forked
 [.82,1.48,.94,1.28,.55,.12], // umbrella
 [1.12,1.04,.88,1.0,.90,.80], // asymmetric
 [1.23,1.18,1.45,1.10,1.02,.32] // primordial
];
const treeWeights=[
 [24,10,12,9,15,8,12,10], [12,12,8,5,12,38,10,3],
 [13,28,9,8,15,8,14,5], [9,6,25,27,12,5,12,4],
 [1,1,1,1,1,1,1,1], [12,25,13,13,9,5,13,10],
 [18,10,18,8,15,7,15,9], [13,14,24,8,12,7,15,7]
];
function treeNoise(x,z,salt){const n=Math.sin(x*12.9898+z*78.233+salt*37.719)*43758.5453;return n-Math.floor(n);}
function treeModel(x,z,region){let v=treeNoise(x,z,1)*100;const weights=treeWeights[region];for(let i=0;i<7;i++){v-=weights[i];if(v<0)return i;}return 7;}
let treeShape=null;
function treePoint(x,y,z){
 if(!treeShape)return [x,y,z];
 const {ox,oy,oz,k,p,angle,model}=treeShape;
 const t=Math.max(0,(y-oy)/k), w=THREE.MathUtils.smoothstep(t,.35,1.8);
 const bend=p[5]*k*(model===6?t*.48:model===2?Math.sin(t*1.12):Math.sin(t*.67))*w;
 const spread=1+(p[1]-1)*w;
 return [ox+(x-ox)*spread+Math.cos(angle)*bend,y+(y-oy)*(p[0]-1)*w,oz+(z-oz)*spread+Math.sin(angle)*bend];
}
function limb(x,y,z,ex,ey,ez,radius){if(treeShape){const root=Math.max(y,ey)-treeShape.oy<.6*treeShape.k;if(!root){[x,y,z]=treePoint(x,y,z);[ex,ey,ez]=treePoint(ex,ey,ez);radius*=treeShape.p[2];}}const v=new THREE.Vector3(ex-x,ey-y,ez-z);const q=new THREE.Quaternion().setFromUnitVectors(up,v.clone().normalize());instance(branchGeo,bark,(x+ex)/2,(y+ey)/2,(z+ez)/2,radius,v.length(),radius,q);}
// A separate deterministic stream preserves existing world placement.
function leafSpray(x,y,z,k,a,variant){
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.32*Math.sin(a*2.4+variant),a,.42*Math.cos(a+variant),"YXZ"));
 const zone=biomeAt(cx*64+x,cz*64+z);const id=(Math.sin(x*71+z*37)*.5+.5)<zone.t?zone.b:zone.a;const profile=treeShape?treeShape.p:[1,1,1,1,1,0];
 const region=treeShape?treeShape.id:id;
 [x,y,z]=treePoint(x,y,z);
 instance(foliageGeo[variant%3],regionalFoliage[region],x,y,z,k*profile[3]*1.18,k*profile[4]*1.35,k*profile[3]*1.18,q);
}
for(let i=0;i<39;i++){const x=3+r()*58,z=3+r()*58,wx=cx*64+x,wz=cz*64+z,h=height(wx,wz);if(ancientGround(wx,wz).reduce((a,b)=>a+b,0)>.48||inSite(wx,wz)||(Math.abs(wz-3)<4&&Math.abs(wx-river(3))<8)||Math.hypot(wx,wz)<8||riverDistance(wx,wz)<6||roadDistance(wx,wz)<3||obstacles.some(o=>Math.hypot(wx-o[0],wz-o[1])<o[2]+1.4))continue;
const zone=biomeAt(wx,wz);const treeRoll=r();const grove=(Math.sin(wx*.036+2*Math.sin(wz*.019))+Math.cos(wz*.041+1.6*Math.sin(wx*.023)))*.5;const groveDensity=grove>.55?.85:grove>.30?.28:.035;const wantsTree=!desertAt(wx,wz)&&treeRoll<biomeValue(zone,"trees");if(wantsTree&&treeNoise(wx,wz,70)>=groveDensity)continue;if(wantsTree){const k=(.8+r()*.85)*biomeValue(zone,"size"),dx=(r()-.5)*1.4,dz=(r()-.5)*1.4;const species=(Math.sin(wx*71+wz*37)*.5+.5)<zone.t?zone.b:zone.a;const model=treeModel(wx,wz,species),p=treeProfiles[model].slice();p[0]*=.88+.24*treeNoise(wx,wz,2);p[1]*=.88+.24*treeNoise(wx,wz,3);p[2]*=.90+.20*treeNoise(wx,wz,4);treeShape={ox:x,oy:h,oz:z,k,p,model,id:species,angle:treeNoise(wx,wz,5)*Math.PI*2};limb(x,h,z,x+dx,h+2.8*k,z+dz,.38*k);limb(x+dx,h+2.8*k,z+dz,x+dx*.5,h+4.7*k,z+dz*.5,.22*k);const dead=r()<.19;for(let j=0;j<5;j++){const a=j*2.4+r()*.6,ux=Math.cos(a),uz=Math.sin(a);{const reach=k*(model===7?1.85:1.15)*(1+.20*Math.sin(j*2.4)),rx=x+ux*reach,rz=z+uz*reach,rwx=cx*64+rx,rwz=cz*64+rz;if(roadDistance(rwx,rwz)>3.3&&riverDistance(rwx,rwz)>6&&!inSite(rwx,rwz)){const rh=height(rwx,rwz);limb(x,h+.30*k,z,rx,rh+.035*k,rz,.14*k);}else limb(x,h+.35,z,x+ux*k,h+.05,z+uz*k,.15*k);}const yy=h+(model===5?2.85+j*.16:1.65+j*.42)*k;
const fork=model===4&&j<2, reach=model===1?.95:model===5?1.9:1.55;
const ex=x+dx+ux*reach*k,ez=z+dz+uz*reach*k;
const by=fork?h+.35*k:yy, blend=Math.min(1,(by-h)/(2.8*k));
const elbow=yy+(model===3?.65:model===5?.30:.65+(j%2)*.35)*k;
limb(x+dx*blend,by,z+dz*blend,ex,elbow,ez,(fork?.25:.16)*k);
const tipY=elbow+(model===3?-.85:model===5?.10:j%2?-.35:.55)*k;
limb(ex,elbow,ez,ex+ux*.65*k,tipY,ez+uz*.65*k,.075*k);if(!dead){for(let n=0;n<3;n++){const angle=a+(n-1)*.83, tx=ex+Math.cos(angle)*(.55+n*.14)*k,tz=ez+Math.sin(angle)*(.55+n*.14)*k,ty=Math.max(h+1.75*k,elbow+(model===3?-.45-n*.34:model===5?-.35+n*.24:-.65+n*.58)*k);limb(ex,elbow,ez,tx,ty,tz,.038*k);leafSpray(tx,ty,tz,k*(.95+n*.09),angle,j+n);}}else{limb(ex,elbow,ez,ex-uz*.6*k,elbow+.55*k,ez+ux*.6*k,.055*k);} }if(!dead){for(let n=0;n<4;n++){const angle=n*2.399,tx=x+dx*.5+Math.cos(angle)*.65*k,tz=z+dz*.5+Math.sin(angle)*.65*k,ty=h+(4.9+n*.15)*k;limb(x+dx*.5,h+4.4*k,z+dz*.5,tx,ty,tz,.065*k);leafSpray(tx,ty,tz,k*.9,angle,n);}}treeShape=null;obstacles.push([wx,wz,.7*k]);}
else{if(r()<(zone.a===4?.12:.72))continue;const q=new THREE.Quaternion().setFromAxisAngle(up,r()*6.28);instance(crag,stone,x,h+.45,z,.7+r(),.5+r()*.65,.7+r(),q);if(!desertAt(wx,wz))instance(crag,moss,x,h+.72,z,.65,.28,.62,q);obstacles.push([wx,wz,1.1]);}}
for(let i=0;i<65;i++){const x=r()*64,z=r()*64,wx=cx*64+x,wz=cz*64+z,h=height(wx,wz);if(ancientGround(wx,wz).reduce((a,b)=>a+b,0)>.48||desertAt(wx,wz)||inSite(wx,wz)||riverDistance(wx,wz)<5||roadDistance(wx,wz)<3)continue;const k=.5+r();instance(branchGeo,mushStem,x,h+.13*k,z,.055*k,.26*k,.055*k);instance(capGeo,i%5===0?glowMush:mushCap,x,h+.28*k,z,.22*k,.12*k,.22*k);}
const fr=rng(Math.imul(cx,31337)^Math.imul(cz,17239)^531),fcenters=vegetationCenters(fr);for(let i=0;i<330;i++){const [x,z]=vegetationPoint(fr,i,fcenters),wx=cx*64+x,wz=cz*64+z;if(x<0||x>=64||z<0||z>=64||inSite(wx,wz)||!vegetationClear(wx,wz))continue;const q=biomeAt(wx,wz);if(fr()>(.08+.92*vegetationPatch(wx,wz))*(.22+.78*biomeValue(q,'fern')))continue;const k=.7+fr()*.95;instance(fernGeo,regionalFerns[fr()<q.t?q.b:q.a],x,height(wx,wz),z,k,k,k,new THREE.Quaternion().setFromAxisAngle(up,fr()*6.28));}
// Additional small ground details; no changes to existing population or collision.
const detailR=rng(Math.imul(cx,73471)^Math.imul(cz,15973)^822);
for(let i=0;i<95;i++){const x=detailR()*64,z=detailR()*64,wx=cx*64+x,wz=cz*64+z;if(inSite(wx,wz)||riverDistance(wx,wz)<4.1)continue;const path=roadDistance(wx,wz)<2.8;const k=.07+detailR()*.17;const q=new THREE.Quaternion().setFromAxisAngle(up,detailR()*6.28);instance(crag,path||desertAt(wx,wz)?stone:moss,x,height(wx,wz)+k*.12,z,k*1.5,k*.45,k,q);}
const roadR=rng(Math.imul(cx,82931)^Math.imul(cz,41927)^321);
for(let i=0;i<180;i++){const x=roadR()*64,z=roadR()*64,wx=cx*64+x,wz=cz*64+z;if(roadDistance(wx,wz)>3.6||riverDistance(wx,wz)<12||inSite(wx,wz))continue;const rp=roadProfile(wx,wz);if(rp.d>rp.width+.3||rp.urban>.7)continue;const k=.035+roadR()*.09;instance(crag,stone,x,height(wx,wz)+k*.12,z,k*1.5,k*.45,k,new THREE.Quaternion().setFromAxisAngle(up,roadR()*6.28));}
// Independent seed: existing trees, structures and obstacles remain unchanged.
const underR=rng(Math.imul(cx,61781)^Math.imul(cz,23917)^230);
const uc=vegetationCenters(underR);for(let i=0;i<1350;i++){const [x,z]=vegetationPoint(underR,i,uc),wx=cx*64+x,wz=cz*64+z;
 if(x<0||x>=64||z<0||z>=64||inSite(wx,wz)||!vegetationClear(wx,wz)||obstacles.some(o=>Math.hypot(wx-o[0],wz-o[1])<o[2]+.15))continue;
 const q=biomeAt(wx,wz),patch=vegetationPatch(wx,wz);if(underR()>(.08+.92*patch)*(.48+.52*biomeValue(q,'grass')))continue;
 const k=.7+underR()*1.15,id=underR()<q.t?q.b:q.a;instance(i%7===0?bloomGeo:broadleafGeo,regionalPlants[id],x,height(wx,wz),z,k*(1+.35*patch),k,k*(1+.35*patch),new THREE.Quaternion().setFromAxisAngle(up,underR()*6.283));}
// Scattered gravel and plants along the road shoulders, continuous across chunks.
for(let i=0;i<160;i++){const x=underR()*64,wx=cx*64+x,side=underR()<.5?-1:1,wz=road(wx)+side*(.35+underR()*3.5),z=wz-cz*64;
 if(z<0||z>=64||inSite(wx,wz)||riverDistance(wx,wz)<7)continue;
 const k=.035+underR()*.105,q=new THREE.Quaternion().setFromAxisAngle(up,underR()*6.283);
 if(!desertAt(wx,wz)&&roadDistance(wx,wz)>2.65&&i%3===0){const a=.35+underR()*.5;instance(broadleafGeo,groundPlantMat,x,height(wx,wz),z,a,a,a,q);}else instance(crag,stone,x,height(wx,wz)+k*.16,z,k*1.6,k*.4,k,q);}
const regionalRockR=rng(Math.imul(cx,94183)^Math.imul(cz,37337)^314);for(let i=0;i<85;i++){const x=regionalRockR()*64,z=regionalRockR()*64,wx=cx*64+x,wz=cz*64+z;if(inSite(wx,wz)||!vegetationClear(wx,wz))continue;const q=biomeAt(wx,wz),id=regionalRockR()<q.t?q.b:q.a;if(regionalRockR()>[.35,.22,.35,.28,.95,.45,.35,.35][id])continue;const k=.12+regionalRockR()*.27;instance(crag,id===0||id===3?moss:stone,x,height(wx,wz)+k*.15,z,k*1.3,k*.55,k,new THREE.Quaternion().setFromAxisAngle(up,regionalRockR()*6.28));}
// Forest litter and low moss patches, kept outside roads and sites.
const litterR=rng(Math.imul(cx,81233)^Math.imul(cz,92173)^232);
for(let i=0;i<240;i++){const x=litterR()*64,z=litterR()*64,wx=cx*64+x,wz=cz*64+z;if(ancientGround(wx,wz).reduce((a,b)=>a+b,0)>.48||desertAt(wx,wz)||inSite(wx,wz)||riverDistance(wx,wz)<6||roadDistance(wx,wz)<4)continue;const h=height(wx,wz),k=.7+litterR()*1.1,q=new THREE.Quaternion().setFromAxisAngle(up,litterR()*6.283);instance(litterGeo,litterMat,x,h+.035,z,k,k,k,q);if(i%9===0)instance(crag,moss,x,h+.025,z,k*.23,.055,k*.18,q);}
// Sparse fallen twigs, using the existing bark batch (no new material).
const twigR=rng(Math.imul(cx,21739)^Math.imul(cz,47111)^270);
for(let i=0;i<24;i++){const x=2+twigR()*60,z=2+twigR()*60,a=twigR()*6.283,l=.35+twigR()*.75,ex=x+Math.cos(a)*l,ez=z+Math.sin(a)*l,wx=cx*64+x,wz=cz*64+z,ewx=cx*64+ex,ewz=cz*64+ez;if(desertAt(wx,wz)||inSite(wx,wz)||inSite(ewx,ewz)||riverDistance(wx,wz)<7||riverDistance(ewx,ewz)<7||roadDistance(wx,wz)<4||roadDistance(ewx,ewz)<4)continue;limb(x,height(wx,wz)+.06,z,ex,height(ewx,ewz)+.045,ez,.035);}
// Shared batched architecture; closed residences use one footprint collider; accessible structures retain doorways.
if(site&&site===villain){
 const X=site.x-cx*64,Z=site.z-cz*64,h=siteHeight(site),R=25,N=40;
 const yaw=a=>new THREE.Quaternion().setFromAxisAngle(up,a);
 const B=(m,x,y,z,w,hh,d,a=0)=>instance(blockGeo,m,X+x,h+y,Z+z,w,hh,d,yaw(a));
 const C=(m,x,y,z,w,hh)=>instance(urbanCylinder,m,X+x,h+y,Z+z,w,hh,w);
 C(eclipseStone,0,-.35,0,54,.65);
 for(let i=0;i<N;i++){const a=i*2*Math.PI/N,x=Math.sin(a)*R,z=Math.cos(a)*R;
 B(eclipseStone,x,10,z,4.05,20,1.4,a);for(const y of [.5,6,19.5])B(celestialGold,x,y,z,4.1,.22,1.65,a);
 for(let j=-1;j<=1;j++)obstacles.push([site.x+x+Math.cos(a)*j*1.3,site.z+z-Math.sin(a)*j*1.3,1]);
 if(i%2===0&&i!==0){const px=Math.sin(a)*26,pz=Math.cos(a)*26;C(eclipseStone,px,10,pz,1.8,20);C(celestialGold,px,.4,pz,2.5,.8);C(celestialGold,px,19.6,pz,2.5,.8);obstacles.push([site.x+px,site.z+pz,1.2]);}}
 C(eclipseStone,0,20.5,0,52,1);C(celestialGold,0,21.1,0,49,.22);C(eclipseStone,0,23,0,42,3.6);C(celestialGold,0,25,0,40,.35);C(eclipseStone,0,27,0,30,3.5);
 B(eclipseStone,0,5,26,7,10,1.2);for(const k of [-1,1]){B(celestialGold,k*3.5,5,26.7,.35,10,.4);B(celestialGold,k*.18,5,26.7,.12,10,.3);C(eclipseStone,k*5,5,26,2,10);}
 B(celestialGold,0,10.2,26.6,7.5,.4,.5);instance(eclipseRing,celestialGold,X,h+14,Z+26.1,3.5,3.5,3.5);instance(eclipseDisk,eclipseRed,X,h+14,Z+26,3.1,3.1,1);
 for(const k of [-1,1]){C(eclipseStone,k*9,.5,24,3,1);C(celestialGold,k*9,1.15,24,2.2,.3);C(eclipseStone,k*9,3.3,24,1.3,4);C(celestialGold,k*9,5.6,24,1.7,.6);obstacles.push([site.x+k*9,site.z+24,1.5]);}
}else if(site&&site.type===8){
 const X=site.x-cx*64,Z=site.z-cz*64,h=siteHeight(site),R=17,H=10,N=24;
 const yaw=a=>new THREE.Quaternion().setFromAxisAngle(up,a);
 const b=(x,z,w,d,y,hh,m=celestialIvory,solid=false,a=0)=>{instance(blockGeo,m,X+x,h+y+hh/2,Z+z,w,hh,d,yaw(a));if(solid)obstacles.push([site.x+x,site.z+z,0,w/2,d/2]);};
 const cyl=(x,z,y,w,hh,m)=>instance(urbanCylinder,m,X+x,h+y,Z+z,w,hh,w);
 // Ground-level circular floor and a wide open entrance; no raised collision surface.
 cyl(0,0,-.14,35,.30,celestialIvory);
 for(let i=0;i<N;i++){
  const a=(i+.5)*Math.PI*2/N,x=Math.sin(a)*R,z=Math.cos(a)*R;
  if(z>0&&Math.abs(x)<4.5)continue;
  b(x,z,4.55,.8,0,H,celestialIvory,false,a);
  // Small axis-aligned colliders follow the curved wall without sealing the doorway.
  for(let j=-1;j<=1;j++)obstacles.push([site.x+x+Math.cos(a)*j*1.45,site.z+z-Math.sin(a)*j*1.45,.85]);
  for(const y of [.25,4.8,9.5])b(x,z,4.58,1.0,y,.22,celestialGold,false,a);
  const px=Math.sin(a)*15.4,pz=Math.cos(a)*15.4;
  if(i%2===0){cyl(px,pz,4.8,1.05,9.6,celestialIvory);cyl(px,pz,.25,1.5,.5,celestialGold);cyl(px,pz,9.55,1.55,.5,celestialGold);obstacles.push([site.x+px,site.z+pz,.72]);}

 }
 // Dome and golden ribs, all static and shared in instance batches.
 instance(libraryDome,celestialGold,X,h+H,Z,17.8,8.5,17.8);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;for(let j=0;j<7;j++){const t=(j+.5)*Math.PI/14,rr=17.85*Math.cos(t);instance(crystalGeo,celestialIvory,X+Math.sin(a)*rr,h+H+8.6*Math.sin(t),Z+Math.cos(a)*rr,.32,.5,.32);}}
 cyl(0,0,18.7,3.5,1.4,celestialIvory);instance(crystalGeo,celestialGems[0],X,h+21,Z,1.2,2.4,1.2);
 // Monumental portico, open central aisle and shallow decorative steps outside it.
 for(const k of [-1,1]){cyl(k*4.2,18,4.8,1.65,9.6,celestialIvory);cyl(k*4.2,18,.3,2.1,.6,celestialGold);cyl(k*4.2,18,9.6,2.1,.6,celestialGold);obstacles.push([site.x+k*4.2,site.z+18,1.05]);instance(crystalGeo,celestialGems[k===1?2:0],X+k*4.2,h+11,Z+18,.8,1.4,.8);}
 b(0,18,11,3,9.8,.7,celestialGold);b(0,18,9,2.6,10.5,.65,celestialIvory);
 for(let i=0;i<3;i++)b(0,19+i*1.2,10+i*.8,1.25,-.10,.13,celestialIvory);
 // Closed monumental portal: transition remains available from the exterior.
 b(0,17.15,7.0,.65,0,9.8,celestialIvory,true);
 for(const k of [-1,1]){
  b(k*1.72,17.65,3.38,.48,0,8.9,archWood);
  for(let j=0;j<6;j++)b(k*1.72+(j-2.5)*.53,17.92,.045,.08,.18,8.5,buildWood);
  for(const u of [-1.55,1.55])b(k*1.72+u,17.96,.16,.15,.1,8.7,celestialGold);
  for(const y of [.2,2.85,5.75,8.65])b(k*1.72,17.96,3.25,.15,y,.17,celestialGold);
  for(const y of [3.6,6.6]){instance(crystalGeo,celestialGold,X+k*1.72,h+y,Z+18.03,.85,1.35,.18);}
  b(k*.32,18.05,.19,.24,3.65,.75,celestialGold);
 }
 b(0,17.85,7.1,.8,8.95,.55,celestialGold);
 for(const k of [-1,1])b(k*3.55,17.85,.35,.85,0,9.4,celestialGold);
 // Garden within the reserved clearing, outside the hall.
 for(const k of [-1,1])for(const z of [-12,0,12,22]){const x=k*22;const gy=height(site.x+x,site.z+z);instance(urbanCylinder,celestialIvory,X+x,gy+.25,Z+z,3.2,.5,3.2);for(let i=0;i<6;i++){const a=i*Math.PI/3;instance(broadleafGeo,regionalPlants[0],X+x+Math.cos(a)*.8,gy+.5,Z+z+Math.sin(a)*.8,.8,.8,.8);}}
}else if(site&&site.type===7){
 const X=site.x-cx*64,Z=site.z-cz*64,h=height(site.x,site.z),v=site.variant;
 const W=(site.ruined?16:22)+(v%3)*2,D=(site.ruined?23:29)+(v%2)*3,H=(site.ruined?8:11)+(v%3)*.65,door=4.4,accent=v%2?celestialRed:celestialGreen;
 const b=(x,z,w,d,y,hh,m=celestialIvory,solid=false,q=identity)=>{if(!site.ruined){if(m===celestialIvory)m=templeMasonry;else if(m===buildWood)m=templeDoorWood;else if(m===accent)m=templeRoofStone;}instance(!site.ruined&&m.map?templeBox(w,hh,d):blockGeo,m,X+x,h+y+hh/2,Z+z,w,hh,d,q);if(solid)obstacles.push([site.x+x,site.z+z,0,w/2,d/2]);};
 const gem=(x,z,y,size,i)=>instance(crystalGeo,celestialGems[((i%6)+6)%6],X+x,h+y,Z+z,size,size*1.35,size);
 const col=(x,z)=>{b(x,z,1.45,1.45,0,.45,celestialGold,true);instance(urbanCylinder,site.ruined?celestialIvory:templeMasonry,X+x,h+H*.47,Z+z,1.05,H*.87,1.05);for(const y of [.65,H*.45,H-.65])b(x,z,1.22,1.22,y,.22,celestialGold);b(x,z,1.5,1.5,H-.45,.45,accent);};
 if(site.ruined){
 const r=rng(420137), tilt=(a)=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a);
 b(0,0,W+1,D+1,-.22,.24);
 // Broken walls retain the original footprint and surviving gold bands.
 for(const k of [-1,1]){
  for(let i=0;i<7;i++){const z=-D/2+(i+.5)*D/7,hh=(k===1&&i===3)?0:1.3+r()*5.8;if(hh<1)continue;b(k*W/2,z,.65,D/7-.13,0,hh,celestialIvory,true);b(k*W/2,z,.84,D/7-.15,.25,.18,celestialGold);if(hh>4)b(k*W/2,z,.84,D/7-.15,3.7,.18,celestialGold);}
  for(let i=0;i<3;i++){const w=(W-door)/6,x=k*(door/2+(i+.5)*w),hh=2.8+r()*4;b(x,D/2,w-.09,.75,0,hh,celestialIvory,true);b(x,D/2+.43,w-.12,.18,.25,.18,celestialGold);if(i!==1){b(x,D/2+.43,.68,.18,2.05,.95,celestialGold);gem(x,D/2+.63,2.52,.43,i+v+(k===1?3:0));}b(x,D/2+.49,.24,.04,hh*.55,.7,ruinMat,false,tilt(.3));}
  for(const z of [-D*.32,0,D*.32,D/2+.9]){const x=z>D/2?k*(door/2+.9):k*(W/2-1.4),hh=1.1+r()*4.5;b(x,z,1.45,1.45,0,.45,celestialGold,true);instance(urbanCylinder,celestialIvory,X+x,h+.45+hh/2,Z+z,1.05,hh,1.05);b(x,z,1.13,1.13,.65,.18,celestialGold);}
  b(k*W*.32,-D/2,W*.32,.75,0,4.7+k,celestialIvory,true);b(k*W*.32,-D/2,W*.32,.9,.25,.18,celestialGold);
  b(k*2.8,-2,.13,D*.55,.025,.025,celestialGold);
 }
 // Surviving roof fragment above the rear wall, broken crown on the ground.
 b(-W*.29,-D*.39,W*.32,D*.16,5.65,.36,celestialGreen);b(-W*.29,-D*.39,W*.34,D*.17,6.01,.22,celestialGold);
 instance(urbanRing,celestialGold,X+W*.32,h+.85,Z-D*.25,2.5,2.5,2.5,tilt(1.2));
 const tz=-D/2+3;b(0,tz,3.4,2.5,0,.42,celestialIvory,true);b(0,tz,2.2,1.65,.42,.8,celestialGreen);b(-.56,tz-.7,1.04,.45,1.15,2.6,celestialGold);b(.63,tz-.7,.9,.45,1.15,1.45,celestialGold,false,tilt(-.22));
 for(const k of [-1,1]){b(k*.84,1,1.3,1.6,0,.64,celestialIvory,true);b(k*.88,1+k*.13,1.48,1.95,.64,.25,celestialIvory,false,tilt(k*.12));b(k*.88,1,1.4,1.95,.56,.08,celestialGold);}
 // Rubble and moss kept to the edges so the central aisle remains walkable.
 for(let i=0;i<38;i++){const k=i%2?1:-1,x=k*(3.5+r()*(W/2-3)),z=(r()-.5)*(D+3),wx=site.x+x,wz=site.z+z,gy=height(wx,wz),size=.25+r()*.75;instance(rockGeo,i%5===0?celestialGold:celestialIvory,X+x,gy+size*.35,Z+z,size,size*.65,size,tilt(r()*2));if(i%3===0)instance(crag,moss,X+x,gy+.08,Z+z,size*.7,.12,size*.65);if(i%9===0)instance(crystalGeo,celestialGems[i%6],X+x,gy+.16,Z+z,.22,.28,.22);}
 }else{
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
 gem(0,0,H+3.1,1.05,v);instance(urbanRing,celestialGold,X,h+H+3.1,Z,3.8,3.8,3.8);
 // Closed monumental portal; interiors are generated only upon entry.
 b(0,D/2,door,.55,0,4.8,buildWood,true);
 for(const k of [-1,1]){b(k*2.05,D/2+.32,.18,.14,0,4.8,celestialGold);b(k*.3,D/2+.34,.15,.2,1.9,.6,celestialGold);}
 for(const y of [.2,2.4,4.55])b(0,D/2+.32,door,.15,y,.18,celestialGold);

 }
}else if(site){
 const h=height(site.x,site.z), X=site.x-cx*64,Z=site.z-cz*64;
 const sizeR=rng(Math.imul(cx,27183)^Math.imul(cz,7193)^331);const S=1.82+sizeR()*.53;
 const aq=biomeAt(site.x,site.z), aid=aq.t>.5?aq.b:aq.a, masonryMat=archStone[aid], roofMat=archRoof[aid];
 const arng=rng(Math.imul(cx,19531)^Math.imul(cz,71129)^330);
 const box=(x,z,w,d,y,hh,m=masonryMat,solid=false)=>{instance(blockGeo,m,X+x*S,h+(y+hh/2)*S,Z+z*S,w*S,hh*S,d*S);if(solid)obstacles.push([site.x+x*S,site.z+z*S,0,w*S/2,d*S/2]);};
 const ruinWalls=[];
 const wall=(x,z,w,d,hh=3)=>{if(site.type===5)ruinWalls.push({x,z,w,d,hh});box(x,z,w,d,0,hh,masonryMat,true);const low=Math.min(height(site.x+(x-w/2)*S,site.z+(z-d/2)*S),height(site.x+(x+w/2)*S,site.z+(z+d/2)*S),height(site.x+(x-w/2)*S,site.z+(z+d/2)*S),height(site.x+(x+w/2)*S,site.z+(z-d/2)*S));const fd=Math.max(.12,(h-low)/S+.12);box(x,z,w,d,-fd,fd,masonryMat);box(x,z,w+.12,d+.12,hh-.18,.2,stone);box(x,z,w+.18,d+.18,0,.24,stone);if(hh>2){box(x,z,w+.09,d+.09,hh*.48,.11,stone);const along=w>d;const span=along?w:d;for(let u=-span/2+.6;u<span/2-.3;u+=2.2){if(span<2)break;box(x+(along?u:0),z+(along?0:u),along?.28:w+.22,along?d+.22:.28,0,hh*.88,ruinMat);}}};
 const pillar=(x,z,hh=4)=>{wall(x,z,.85,.85,hh);box(x,z,1.15,1.15,0,.25,stone);box(x,z,1.15,1.15,hh,.22,stone);};
 const outerWall=wall,outerBox=box;
 const tower=(x,z)=>{const factor=.78+arng()*.44;const bw=outerWall,bb=outerBox;const wall=(x,z,w,d,hh)=>bw(x,z,w,d,hh*factor);const box=(x,z,w,d,y,hh,m,solid)=>bb(x,z,w,d,y*factor,hh*factor,m,solid);wall(x-1.8,z,.6,4,6);wall(x+1.8,z,.6,4,6);wall(x,z-1.8,3.6,.6,6);wall(x-1.25,z+1.8,1.1,.6,6);wall(x+1.25,z+1.8,1.1,.6,6);box(x,z+1.8,1.4,.6,2.5,3.5);box(x,z,4.1,4.1,5.8,.25,stone);for(let i=-1;i<=1;i++){box(x+i*1.4,z-1.8,.7,.65,6,.75);box(x+i*1.4,z+1.8,.7,.65,6,.75);box(x-1.8,z+i*1.4,.65,.7,6,.75);box(x+1.8,z+i*1.4,.65,.7,6,.75);}};
 const house=(x,z,accessible=false)=>{
 const S=1,h=height(site.x+x,site.z+z);
 const W=5.8+arng()*1.6,D=6.4+arng()*1.8,H=3.35+arng()*.75+(arng()<.14?1.35:0),t=.22,door=1.35,dh=2.45;
 const box=(x,z,w,d,y,hh,m=masonryMat,solid=false)=>{instance(blockGeo,m,X+x,h+y+hh/2,Z+z,w,hh,d);if(solid)obstacles.push([site.x+x,site.z+z,0,w/2,d/2]);};
 // Keep roof overhangs and foundations clear of existing roads.
 for(const dx of [-W/2-.4,0,W/2+.4])for(const dz of [-D/2-.4,0,D/2+.4]){const wx=site.x+x+dx,wz=site.z+z+dz,r=roadProfile(wx,wz);if(r.d<r.width+.25||riverDistance(wx,wz)<12)return;}

 const choices=[[buildWood,masonryMat,buildPlaster],[buildPlaster,buildWood,masonryMat],[buildBrick,buildWood,buildPlaster],[buildWood,masonryMat,buildBrick],[buildSand,buildBrick,buildPlaster],[masonryMat,buildWood,buildPlaster]][aid];
 const upper=choices[Math.floor(arng()*choices.length)],lower=arng()<.65?masonryMat:choices[0],roof=[roofMat,buildTile,buildThatch][Math.floor(arng()*3)],split=H>3.5?H*.48:.45;
 const panel=(px,pz,w,d)=>{box(px,pz,w,d,0,split,lower,true);box(px,pz,w,d,split,H-split,upper);};
 const side=(W-door)/2;
 if(accessible){panel(x-W/2,z,t,D);panel(x+W/2,z,t,D);panel(x,z-D/2,W,t);for(const k of [-1,1])panel(x+k*(door/2+side/2),z+D/2,side,t);box(x,z+D/2,door,t,dh,H-dh,upper);}
 else { // Closed exterior shell: two shared boxes, one footprint collider.
 box(x,z,W+t,D+t,0,split,lower,true);box(x,z,W+t,D+t,split,H-split,upper);
 box(x,z+D/2+.15,door+.16,.12,0,dh+.12,archWood);box(x,z+D/2+.23,door,.09,0,dh,buildWood);box(x+door*.32,z+D/2+.30,.09,.08,1.12,.12,buildMetal);
 }
 const low=Math.min(height(site.x+(x-W/2)*S,site.z+(z-D/2)*S),height(site.x+(x+W/2)*S,site.z+(z+D/2)*S));const fd=Math.max(.12,(h-low)/S+.12);box(x,z,W+.15,D+.15,-fd,fd,lower);
 for(const k of [-1,1]){box(x+k*W/2,z+D/2+.19,.15,.13,0,H,archWood);box(x+k*(door/2+side/2),z+D/2+.19,.62,.09,1.05,.68,archDark);box(x+k*(door/2+side/2),z+D/2+.25,.075,.08,1.05,.68,archWood);if(H>3.5)box(x+k*W*.27,z+D/2+.19,.7,.09,H-.95,.65,archDark);}
 box(x,z+D/2+.2,W,.13,split,.13,archWood);box(x,z+D/2+.2,W,.13,H-.18,.18,archWood);
 const style=Math.floor(arng()*3),rise=style===2?.35:.65+arng()*1.35,half=W/2+.27;
 if(style===2){box(x,z,W+.55,D+.55,H,.22,roof);for(const k of [-1,1])box(x+k*W/2,z,.19,D+.35,H+.22,.32,lower);}else{
 const peak=style===1?W*.12:0;for(const k of [-1,1]){const edge=k*half,dx=edge-peak,len=Math.hypot(dx,rise),angle=Math.atan2(-rise,dx);const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle);instance(blockGeo,roof,X+(x+(edge+peak)/2)*S,h+(H+rise/2)*S,Z+z*S,len*S,.20*S,(D+.6)*S,q);}
 for(const k of [-1,1])instance(gableGeo,upper,X+x*S,h+H*S,Z+(z+k*D/2)*S,W*S,rise*S,1);box(x+peak,z,.17,D+.65,H+rise,.16,archWood);}
 if(arng()<.65){box(x+W*.29,z-D*.26,.48,.48,H,.8+rise,lower);box(x+W*.29,z-D*.26,.65,.65,H+.8+rise,.13,stone);}
 };
 const arch=(x,z,span,y,depth)=>{const rad=span/2;for(let j=0;j<13;j++){const a=(j+.5)*Math.PI/13;const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a-Math.PI/2);instance(blockGeo,masonryMat,X+(x+Math.cos(a)*rad)*S,h+(y+Math.sin(a)*rad)*S,Z+z*S,(Math.PI*rad/13+.035)*S,.36*S,depth*S,q);}};
 switch(site.type){
 case 0: arch(0,9,3.4,2.1,.9);tower(-9,-9);tower(9,-9);tower(-9,9);tower(9,9);wall(0,-9,14,.8,4);wall(-9,0,.8,14,4);wall(9,0,.8,14,4);wall(-5.5,9,7,.8,4);wall(5.5,9,7,.8,4);for(let i=-6;i<=6;i+=2){box(i,-9,.8,.9,4,.8);box(-9,i,.9,.8,4,.8);box(9,i,.9,.8,4,.8);}wall(-3,-3,.65,6,7);wall(3,-3,.65,6,7);wall(0,-6,6,.65,7);wall(-2,-.1,2,.65,7);wall(2,-.1,2,.65,7);box(0,-.1,2,.65,2.1,4.9);box(0,-3,6.8,6.8,7,.25,stone);for(let i=-2;i<=2;i++){box(i*1.2,-6,.65,.7,7,.65);box(i*1.2,0,.65,.7,7,.65);}break;
 case 1: {
 const rows=site.kind===2?[-17,-3,11]:[-22,-8,8,22];
 const cols=site.kind===2?[-15,-7,7,15]:[-24,-12,0,12,24];
 for(const z of rows)for(const x of cols)house(x+(arng()-.5)*.3,z+(arng()-.5)*.3);
 break; }
 case 6: house(-12,-10,true);house(0,-10);house(12,-10);break;
 case 2: for(const z of [-8,-4,0,4,8])arch(0,z,9.2,.05,.65);for(const x of [-5,5])for(const z of [-8,-4,0,4,8])pillar(x,z,4.5);wall(0,-8,9,.7,3);box(0,-5,3,2,0,1,stone,true);for(const x of [-5,5])box(x,0,1.2,17,4.7,.45,stone);for(const z of [-8,-4,0,4,8])box(0,z,11,.85,4.7,.45,stone);break;
 case 3: tower(0,0);wall(-5,-4,5,.6,1.5);wall(5,-4,5,.6,1.5);break;
 case 4: for(let i=0;i<8;i++){const a=i*Math.PI/4;pillar(Math.cos(a)*7,Math.sin(a)*7,2+(i%3));}box(0,0,3,3,0,.5,stone,true);instance(crag,ruinMat,X,h+3*S,Z,1.1*S,3*S,1.1*S);break;
 case 5: {
 const rr=rng(Math.imul(cx,8137)^Math.imul(cz,2917)^52);
 switch(site.variant){
 case 0: wall(-7,-2,.8,10,2.5);wall(7,1,.8,8,3);wall(-2,-7,9,.8,2);for(let i=0;i<5;i++)pillar(-5+i*2.5,5,.8+rr()*2.4);break;
 case 1: for(const x of [-5,5])for(const z of [-7,-3,1,5])if(rr()>.24)pillar(x,z,.7+rr()*4);box(0,0,7,11,0,.3,stone);wall(0,-7,8,.7,1.4);break;
 case 2: for(const x of [-6,5])for(const z of [-5,5]){wall(x-2,z,.6,4,1+rr()*2);wall(x,z-2,4,.6,.6+rr()*2);if(rr()>.5)wall(x+2,z,.6,3,1.2);}break;
 case 3: wall(-4,0,.8,8,4);wall(0,-4,8,.8,3);wall(4,-2,.8,4,2);pillar(-4,-4,5);pillar(4,-4,3);break;
 }
 for(let i=0;i<8;i++){const x=rr()*17-8.5,z=rr()*17-8.5;box(x,z,.4+rr(),.4+rr(),0,.2+rr()*.6,stone);}for(let i=0;i<22;i++){const x=arng()*18-9,z=arng()*18-9,k=.13+arng()*.42;instance(crag,i%3===0?moss:masonryMat,X+x*S,height(site.x+x*S,site.z+z*S)+k*.25,Z+z*S,k*S,k*.65*S,k*S,new THREE.Quaternion().setFromAxisAngle(up,arng()*6.28));}
 // Independent ruin-only seed: preserve all previous placements.
 const vr=rng(Math.imul(cx,73517)^Math.imul(cz,91393)^333), invasion=.35+vr()*.65;
 const lush=[1,.85,.85,1.2,0,1,1,1][aid], density=invasion*lush;
 const yaw=()=>new THREE.Quaternion().setFromAxisAngle(up,vr()*6.283);
 const clear=(x,z)=>roadDistance(cx*64+x,cz*64+z)>4.5&&riverDistance(cx*64+x,cz*64+z)>12;
 for(const w of ruinWalls){
  const along=w.w>w.d, span=(along?w.w:w.d)*S, thick=(along?w.d:w.w)*S, top=w.hh*S;
  const n=Math.ceil(span*.45*density);
  for(let j=0;j<n;j++){
   const side=vr()<.5?-1:1, u=(vr()-.5)*span*.92;
   const x=X+w.x*S+(along?u:side*(thick/2+.08)),z=Z+w.z*S+(along?side*(thick/2+.08):u);
   if(!clear(x,z))continue;
   const base=height(cx*64+x,cz*64+z), end=h+top*(.45+vr()*.53), steps=Math.min(12,Math.max(2,Math.ceil((end-base)/.55)));
   if(end<=base+.25)continue;
   let px=x,py=base,pz=z;
   for(let k=1;k<=steps;k++){
    const drift=Math.sin(k*.85+j)*.22, nx=x+(along?drift:0),nz=z+(along?0:drift),ny=base+(end-base)*k/steps;
    limb(px,py,pz,nx,ny,nz,.035+(.025*(1-k/steps)));
    const rot=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(along?1:0,0,along?0:1),along?side*Math.PI/2:-side*Math.PI/2);
    const a=.65+vr()*.65;instance(broadleafGeo,regionalPlants[aid],nx,ny,nz,a,a,a,rot);
    if(k%3===0&&aid!==4)instance(crag,moss,nx,ny,nz,.23,.28,.18,yaw());
    px=nx;py=ny;pz=nz;
   }
  }
  // Irregular broken masonry on wall crowns.
  for(let j=0;j<Math.ceil(span*.4);j++){
   const u=(vr()-.5)*span*.9,x=X+w.x*S+(along?u:0),z=Z+w.z*S+(along?0:u),k=.18+vr()*.4;
   instance(crag,masonryMat,x,h+top+k*.12,z,k,k*.7,k,yaw());
  }
 }
 // Dense clustered undergrowth in abandoned courtyards, not on roads or water.
 for(let c=0;c<Math.ceil(12*density);c++){
  const ax=X+(vr()-.5)*19*S,az=Z+(vr()-.5)*19*S;
  for(let j=0;j<14;j++){
   const a=vr()*6.283,d=Math.sqrt(vr())*(1.3+invasion*1.7),x=ax+Math.cos(a)*d,z=az+Math.sin(a)*d,wx=cx*64+x,wz=cz*64+z;
   if(x<1||x>63||z<1||z>63||!clear(x,z)||obstacles.some(([ox,oz,r,hw,hd])=>hw!==undefined?Math.abs(wx-ox)<hw+.12&&Math.abs(wz-oz)<hd+.12:Math.hypot(wx-ox,wz-oz)<r))continue;
   const y=height(wx,wz),k=.65+vr()*1.45;
   instance(j%3===0&&aid!==4?fernGeo:broadleafGeo,j%3===0&&aid!==4?regionalFerns[aid]:regionalPlants[aid],x,y,z,k,k,k,yaw());
   if(j%4===0)instance(crag,aid===4?masonryMat:moss,x,y+.08,z,.35,.16,.28,yaw());
  }
 }
 // Exposed roots curling from wall bases into the surrounding ground.
 for(const w of ruinWalls){if(vr()>density*.7)continue;const along=w.w>w.d,side=vr()<.5?-1:1,x=X+w.x*S+(along?0:side*w.w*S/2),z=Z+w.z*S+(along?side*w.d*S/2:0);let px=x,pz=z,py=h+.65;
  for(let j=1;j<=5;j++){const nx=x+(along?Math.sin(j)*.4:side*j*.43),nz=z+(along?side*j*.43:Math.sin(j)*.4);if(!clear(nx,nz))break;const ny=height(cx*64+nx,cz*64+nz)+.1;limb(px,py,pz,nx,ny,nz,.19*(1-j/6)+.035);px=nx;py=ny;pz=nz;}
 }
 break;
 }
 }
}

// Furnish residential courtyards on actual terrain, without changing building RNG.
if(site&&(site.type===1||site.type===6)){
 const u=rng(Math.imul(cx,81271)^Math.imul(cz,91283)^332),q=biomeAt(site.x,site.z),id=q.t>.5?q.b:q.a;
 const wood=buildWood,rock=archStone[id],cloth=urbanCloth[id],metal=buildMetal;
 const occupied=[];
 function place(x,z,r){const wx=cx*64+x,wz=cz*64+z;if(x-r<2||x+r>62||z-r<2||z+r>62)return false;
 for(const dx of [-r,0,r])for(const dz of [-r,0,r]){if(roadDistance(wx+dx,wz+dz)<4.5||riverDistance(wx+dx,wz+dz)<12||Math.abs(height(wx+dx,wz+dz)-height(wx,wz))>.65)return false;}
 if(obstacles.some(([ox,oz,rr,hw,hd])=>hw!==undefined?Math.abs(wx-ox)<hw+r+.8&&Math.abs(wz-oz)<hd+r+.8:Math.hypot(wx-ox,wz-oz)<rr+r+.8))return false;
 if(occupied.some(o=>Math.hypot(x-o[0],z-o[1])<r+o[2]+1.2))return false;occupied.push([x,z,r]);return true;}
 function prop(x,z,type){const radii=[1.25,.75,1.65,1.2,1.65,.55,1.5,1.65];const r=radii[type];if(!place(x,z,r))return false;
 const h=height(cx*64+x,cz*64+z);const b=(dx,dz,w,d,y,hh,m=wood)=>instance(blockGeo,m,x+dx,h+y+hh/2,z+dz,w,hh,d);
 const cyl=(dx,dz,w,y,hh,m)=>instance(urbanCylinder,m,x+dx,h+y+hh/2,z+dz,w,hh,w);
 const ring=(dx,dz,w,y,m,rot)=>instance(urbanRing,m,x+dx,h+y,z+dz,w,w,w,rot);
 const horizontal=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2);
 if(type===0){ // open stone well with canopy
 for(let j=0;j<12;j++){const a=j*Math.PI/6;instance(blockGeo,rock,x+.77*Math.cos(a),h+.43,z+.77*Math.sin(a),.48,.86,.38,new THREE.Quaternion().setFromAxisAngle(up,-a+Math.PI/2));}ring(0,0,1.75,.87,rock,horizontal);cyl(0,0,1.12,.04,.08,archDark);for(const k of [-1,1])b(k*.95,0,.15,.15,0,2.25);b(0,0,2.3,1.55,2.22,.16,cloth);b(0,0,1.9,.12,1.55,.12);}
 if(type===1){for(const k of [-1,1]){cyl(k*.34,0,.61,0,.85,wood);for(const y of [.16,.67])ring(k*.34,0,.62,y,metal,horizontal);cyl(k*.34,0,.62,.85,.06,wood);}}
 if(type===2){for(const dx of [-1.15,1.15])for(const dz of [-.7,.7])b(dx,dz,.12,.12,0,2.2);b(0,0,2.65,1.75,2.18,.12,cloth);b(0,.12,2.3,.85,.8,.14);for(const k of [-1,1])b(k*.85,.12,.12,.7,0,.8);for(let j=0;j<5;j++)b(-.8+j*.4,.12,.25,.35,.94,.18,j%2?rock:buildThatch);}
 if(type===3){b(0,0,2.1,.52,.48,.15);for(const k of [-1,1])b(k*.8,0,.18,.42,0,.48);b(0,-.24,2.1,.12,.8,.35);}
 if(type===4){b(0,0,2.1,1.25,.65,.18);for(const k of [-1,1]){b(0,k*.61,2.1,.13,.83,.45);b(k*1.0,0,.12,1.25,.83,.45);for(const dx of [-.7,.7])instance(urbanWheel,wood,x+dx,h+.48,z+k*.75,.94,.94,.94); }b(1.28,.38,.65,.1,.65,.12);b(1.28,-.38,.65,.1,.65,.12);}
 if(type===5){b(0,0,.18,.18,0,2.4);b(.22,0,.55,.12,2.25,.12);b(.45,0,.26,.26,1.86,.36,lanternGlow);b(.45,0,.38,.38,2.22,.1,metal);b(.45,0,.34,.34,1.8,.07,metal);}
 if(type===6){for(const k of [-1,1]){b(k*1.2,0,.18,.18,0,1.15);b(0,0,2.5,.12,k===-1?.32:.8,.14);}b(0,0,.18,.18,0,1.15);}
 if(type===7&&id!==4){b(0,0,2.6,1.6,0,.12,buildSand);for(const k of [-1,1]){b(0,k*.78,2.6,.15,0,.28,rock);b(k*1.25,0,.15,1.6,0,.28,rock);}for(let j=0;j<12;j++){const dx=(u()-.5)*2.1,dz=(u()-.5)*1.15;instance(j%3?broadleafGeo:bloomGeo,regionalPlants[id],x+dx,h+.12,z+dz,.65,.65,.65);}}
 // Conservative circular collision for solid furnishings; garden remains walkable.
 if(type!==7)obstacles.push([cx*64+x,cz*64+z,r]);return true;}
 const types=site.type===6?[2,2,2,0,5]:[0,5,6,7,1,3,4,1,5,6,3];
 for(const type of types){for(let attempt=0;attempt<24;attempt++){const x=7+u()*50,z=7+u()*50;if(prop(x,z,type))break;}}
}

for(const g of cityGates){
 const owns=(x,z)=>Math.floor(x/64)===cx&&Math.floor(z/64)===cz;
 const b=(x,z,y,w,h,d,m=stone,q=identity)=>instance(blockGeo,m,x-cx*64,y,z-cz*64,w,h,d,q);
 const masonry=archStone[biomeAt(g.x,g.z).a];
 if(owns(g.x,g.z)){
  const y=Math.max(height(g.x-4.3,g.z),height(g.x+4.3,g.z),height(g.x,g.z));
  for(const side of [-1,1]){const x=g.x+side*4.3,z=g.z,low=height(x,z);
   b(x,z,(low+y+5)/2,1.65,y+5-low,2.1,masonry);b(x,z,low+.15,2.2,.6,2.7);b(x,z,y+4.8,2.1,.45,2.6);b(x,z,y+1.1,1.85,.25,2.3);b(x,z,y+3.1,1.85,.25,2.3);obstacles.push([x,z,0,1.1,1.35]);}
  for(let i=0;i<17;i++){const a=(i+.5)*Math.PI/17,q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a-Math.PI/2);b(g.x+4.3*Math.cos(a),g.z,y+5+4.3*Math.sin(a),.9,1.05,1.8,i%2?masonry:stone,q);}
  b(g.x,g.z,y+9.55,1.4,.65,2.05,buildMetal);
 }
 if(owns(g.mx,g.mz)){
  const x=g.mx,z=g.mz,y=height(x,z),base=Math.min(y,height(x-3,z-3),height(x+3,z+3),height(x-3,z+3),height(x+3,z-3));
  b(x,z,(base+y+.45)/2,6.4,y+.45-base,6.4,masonry);b(x,z,y+.65,5.3,.4,5.3);b(x,z,y+1.05,4.1,.4,4.1,masonry);obstacles.push([x,z,0,3.2,3.2]);
  const cyl=(yy,w,h,m)=>instance(urbanCylinder,m,x-cx*64,y+yy,z-cz*64,w,h,w);
  const gem=(yy,w,h)=>instance(crystalGeo,crystalMat,x-cx*64,y+yy,z-cz*64,w,h,w);
  if(g.variant===0){b(x,z,y+4.7,2.2,7,2.2,masonry);for(const side of [-1,1])b(x+side*1.15,z,y+4.7,.16,6.6,1.5,buildMetal);gem(9.3,1.65,2.5);}
  else if(g.variant===1){cyl(3.8,2.4,5.2,masonry);cyl(6.5,3.5,.45,stone);for(let i=0;i<6;i++){const a=i*Math.PI/3;b(x+1.4*Math.cos(a),z+1.4*Math.sin(a),y+7.5,.5,2,.5,buildMetal);}instance(urbanRing,buildMetal,x-cx*64,y+8.8,z-cz*64,5.2,5.2,5.2);gem(8.8,1.4,2);}
  else{for(const side of [-1,1]){b(x+side*1.45,z,y+4.5,1.25,6.5,1.8,masonry);b(x+side*1.45,z,y+7.85,1.7,.45,2.2);}b(x,z,y+8.35,4.6,.65,2.1,buildMetal);gem(5.5,1.25,2.1);}
 }
}
// V0.67: local, batched forest landmarks; no map markers or dynamic lights.
if(discovery){
 const X=32,Z=32,rr=rng(Math.imul(cx,8171)^Math.imul(cz,9137)^440),h=(x,z)=>height(discovery.x+x,discovery.z+z);
 const yaw=a=>new THREE.Quaternion().setFromAxisAngle(up,a);
 const put=(g,m,x,z,y,w,H,d,q=identity)=>instance(g,m,X+x,h(x,z)+y,Z+z,w,H,d,q);
 const box=(m,x,z,y,w,H,d,q=identity)=>put(blockGeo,m,x,z,y,w,H,d,q);
 const solid=(x,z,r)=>obstacles.push([discovery.x+x,discovery.z+z,r]);
 const gem=(x,z,k,i)=>{put(crystalGeo,celestialGems[((i%6)+6)%6],x,z,k*.65,k*.65,k,k*.65,yaw(rr()*6.28));solid(x,z,k*.38);};
 const rock=(x,z,k)=>put(crag,moss,x,z,k*.25,k,k*.5,k,yaw(rr()*6.28));
 const branch=(x,y,z,a,b,c,r)=>limb(X+x,h(0,0)+y,Z+z,X+a,h(0,0)+b,Z+c,r);
 switch(discovery.kind){
 case 0: { // giant ancient tree
  branch(0,-.4,0,.6,7,0,2.3);branch(.6,7,0,-.7,14,.4,1.45);branch(-.7,14,.4,0,20,0,.8);solid(0,0,2.4);
  for(let i=0;i<9;i++){const a=i*6.283/9,ux=Math.cos(a),uz=Math.sin(a);branch(0,1.2,0,ux*4, h(ux*4,uz*4)-h(0,0)+.25,uz*4,.7);branch(.4,8+i*.65,0,ux*6,14+i*.45,uz*6,.65);for(let j=0;j<5;j++)leafSpray(X+ux*(4+j*.7),h(0,0)+15+i*.45+j*.4,Z+uz*(4+j*.7),3.2,a+j*.4,i+j);}
  break;}
 case 1: {for(let i=0;i<10;i++){const a=i*6.283/10,x=7*Math.cos(a),z=7*Math.sin(a);put(crag,ruinMat,x,z,1.8,1.1,2.6,1.1,yaw(a));box(celestialGems[i%6],x,z,2,.35,.8,.35);solid(x,z,1);}for(let i=0;i<12;i++){const a=i*6.283/12;box(gold,3*Math.cos(a),3*Math.sin(a),.06,1.5,.10,.18,yaw(-a));}gem(0,0,2.3,4);break;}
 case 2: {for(const x of [-5,5]){for(const side of [-1,1]){const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),side*.65);box(urbanCloth[x<0?0:2],x+side*.95,-2,1.35,2.5,.12,4,q);}solid(x,-2,1.5);}for(let i=0;i<8;i++){const a=i*6.283/8;rock(1.2*Math.cos(a),1.2*Math.sin(a),.55);}box(boots,0,0,.1,1.5,.15,1.5);box(buildWood,5,5,.8,3,.25,1.8,yaw(.3));for(const x of [3.8,6.2])put(urbanWheel,buildWood,x,5,.65,1.3,1.3,1.3);solid(5,5,1.5);break;}
 case 3: {for(let i=0;i<13;i++){const a=i*2.399,d=i===0?0:2+rr()*6;gem(Math.cos(a)*d,Math.sin(a)*d,1.2+rr()*4,i+cx+40); }break;}
 case 4: {for(let i=0;i<12;i++){const x=(i%4-1.5)*3,z=(Math.floor(i/4)-1)*4;box(ruinMat,x,z,.65,.85,1.3,.35,yaw((rr()-.5)*.35));box(moss,x,z+1,.15,1.1,.3,1.7);solid(x,z,.6);}box(ruinMat,0,-8,1.5,4,3,2.5);box(archDark,0,-6.7,1.1,1.2,2.2,.1);solid(0,-8,2.1);break;}
 case 5: {box(ruinMat,0,0,.6,5,1.2,4);for(const x of [-.9,.9])box(stone,x,0,3,1.2,4,1.3);box(ruinMat,0,0,6,3.4,3.2,1.7);put(rockGeo,stone,0,0,8.6,1.2,1.4,1.1);box(stone,-2,0,5.7,1,3.5,1.1);box(stone,2,0,6.5,1,1.8,1.1);box(gold,-3,0,5.4,.35,7,.35);for(let i=0;i<7;i++)rock((rr()-.5)*12,(rr()-.5)*12,1+rr());solid(0,0,2.6);break;}
 case 6: {for(let i=0;i<18;i++){const a=i*2.399,d=3+rr()*10,x=Math.cos(a)*d,z=Math.sin(a)*d,k=.8+rr()*2.2;put(branchGeo,mushStem,x,z,k*.65,k*.22,k*1.3,k*.22);put(capGeo,glowMush,x,z,k*1.3,k*.8,k*.45,k*.8);solid(x,z,k*.22);}for(let i=0;i<55;i++){const a=i*2.399,d=2+rr()*12;put(bloomGeo,regionalPlants[5],Math.cos(a)*d,Math.sin(a)*d,0,2,2,2,yaw(a));}break;}
 }
}


if(forge&&Math.abs(forge.x-(cx*64+32))<100&&Math.abs(forge.z-(cz*64+32))<100){
 const X=forge.x-cx*64,Z=forge.z-cz*64,h=forge.y;
 const own=(x,z)=>Math.floor((forge.x+x)/64)===cx&&Math.floor((forge.z+z)/64)===cz;
 const b=(x,z,w,d,y,hh,m=forgeStone,solid=false,rot=identity)=>{if(!own(x,z))return;instance(blockGeo,m,X+x,h+y+hh/2,Z+z,w,hh,d,rot);if(solid)obstacles.push([forge.x+x,forge.z+z,0,w/2,d/2]);};
 const cyl=(x,z,w,y,hh,m=forgeStone,g=forgeDisk)=>{if(own(x,z))instance(g,m,X+x,h+y+hh/2,Z+z,w,hh,w);};
 if(own(0,0)){cyl(0,0,130,-.18,.30,forgeStone,forgeFloorGeo);}
 for(let i=-29;i<=29;i+=2){b(i,-29,2,1,0,18,forgeWall,true);b(-29,i,1,2,0,18,forgeWall,true);b(29,i,1,2,0,18,forgeWall,true);if(Math.abs(i)>5)b(i,29,2,1,0,18,forgeWall,true);}
 b(0,29,10,1,8,10,forgeWall);b(0,0,61,61,18,1.1,forgeWall);b(0,0,62,62,19.1,.35,forgeSilver);b(0,0,58,58,19.45,.8,forgeWall);
 for(const k of [-1,1])for(const t of [-24,-12,0,12,24]){if(t!==0||k===-1){b(t,k*30,1.5,1.6,0,17.8,forgeStone);b(t,k*30,2.1,2.1,16.8,.6,celestialGold);}b(k*30,t,1.6,1.5,0,17.8,forgeStone);b(k*30,t,2.1,2.1,16.8,.6,celestialGold);}
 for(const k of [-1,1]){b(k*5.5,29,1.2,2,0,8,celestialGold);b(k*2.5,29.8,4.95,.55,.12,7.8,forgeStone,true);for(let j=0;j<5;j++)b(k*2.5,30.12,4.8,.15,.5+j*1.65,.18,forgeSilver);b(k*.55,30.25,.24,.3,3.5,.65,celestialGold);}
 for(let i=0;i<16;i++){const a=(i+.5)*Math.PI/8,x=52*Math.sin(a),z=52*Math.cos(a),m=i%2?forgeSilver:celestialGold,n=i%8; if(!own(x,z))continue;cyl(x,z,5,0,1.2);obstacles.push([forge.x+x,forge.z+z,2.5]);const p=(dx,dy,w,hh,d=.6,angle=0)=>instance(blockGeo,m,X+x+dx,h+1.2+dy,Z+z,w,hh,d,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle));
 if(n===4){p(0,4,4.8,6,1);p(0,4,.6,6,1.2);p(0,4,4.8,.6,1.2);}else if(n===6){for(let j=0;j<12;j++){const t=-Math.PI/2+(j+.5)*Math.PI/12;p(3*Math.cos(t),4+3*Math.sin(t),.8,.85,.65,t);}p(0,4,.12,6,.12);}else{p(0,3,.65,6);if(n===0){p(0,6,4,2,1.5);}if(n===1||n===7){p(0,5,3,.5);p(0,7.5,1.1,4.5);instance(crystalGeo,m,X+x,h+11,Z+z,.8,1.3,.5);}if(n===2){instance(crystalGeo,m,X+x,h+8.2,Z+z,1.8,2,1.8);}if(n===3){p(1.2,6,2.7,2.8,1);p(-1.2,6,2.7,2.8,1);}if(n===5)instance(crystalGeo,m,X+x,h+8.7,Z+z,1.1,2.2,.6);}}
}

// Monumental guardians on the outer bank, streamed with their own chunk.
if(eclipseMoat)for(const side of [-1,1]){
 const wx=eclipseMoat.x+side*10,wz=eclipseMoat.z+49;
 if(Math.floor(wx/64)!==cx||Math.floor(wz/64)!==cz)continue;
 const X=wx-cx*64,Z=wz-cz*64,Y=height(wx,wz);
 const shape=(g,m,x,y,z,a,b,c,rz=0,ry=0)=>instance(g,m,X+x,Y+y,Z+z,a,b,c,new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)));
 const S=(x,y,z,a,b,c,rz=0)=>shape(guardianGeo,guardianStone,x,y,z,a,b,c,rz);
 const B=(m,x,y,z,a,b,c)=>shape(blockGeo,m,x,y,z,a,b,c);
 const bone=(a,b,r1,r2)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);instance(guardianGeo,guardianStone,X+(a[0]+b[0])/2,Y+(a[1]+b[1])/2,Z+(a[2]+b[2])/2,r1,d.length()+r2,r2,new THREE.Quaternion().setFromUnitVectors(up,d.normalize()));};
 B(eclipseStone,0,.65,0,5,1.3,5);B(celestialGold,0,1.35,0,4.7,.15,4.7);B(eclipseStone,0,1.65,0,4.2,.45,4.2);
 shape(guardianTorso,guardianStone,0,0,0,1,1,1);
 for(const k of [-1,1]){
 const limb=guardianLimbs[side===-1?0:1][k===-1?0:1];shape(limb.leg,guardianStone,0,0,0,1,1,1);
 S(k*.68,7.48,.37,1.52,.83,1.12,-k*.14);shape(limb.arm,guardianStone,0,0,0,1,1,1);
 for(let j=0;j<4;j++)bone([k*2.35+(j-1.5)*.17,4.65,.65+side*k*.25],[k*2.35+(j-1.5)*.2,4.08,.84+side*k*.25],.17,.19);
 shape(guardianWings[k===-1?0:1],guardianWingMat,0,0,0,1,1,1);
 bone([k*1.1,7.5,-.65],[k*2.2,9.1,-.9],.44,.45);bone([k*2.2,9.1,-.9],[k*4.8,11.3,-1.4],.29,.32);
 for(const tip of [[k*4.2,8.1,-1.7],[k*3.4,6.2,-1.6],[k*1.7,5.6,-.85]])bone([k*2.2,9.1,-.9],tip,.14,.16);
 shape(guardianHorns[k===-1?0:1],guardianStone,0,0,0,1,1,1);
 S(k*.39,9.55,.57,.66,.25,.42,-k*.24);shape(guardianGeo,celestialGold,k*.38,9.42,.77,.24,.09,.1,-k*.18);
 }
 S(0,9.35,0,1.55,1.72,1.45);S(0,8.93,.45,1.05,.72,.94);S(0,9.25,.73,.43,.59,.47);S(0,8.74,.65,.98,.35,.78);S(0,9.03,.72,1.03,.45,.85);for(const k of [-1,1]){S(k*.53,9.08,.42,.65,.7,.65,k*.3);shape(guardianFang,guardianStone,k*.36,8.73,1.03,1,1,1);shape(guardianFang,guardianStone,k*.19,8.79,1.06,.65,.7,.65);}
 obstacles.push([wx,wz,0,2.5,2.5]);
}
for(const batch of batches.values()){const o=new THREE.InstancedMesh(batch.g,batch.m,batch.matrices.length);batch.matrices.forEach((m,i)=>o.setMatrixAt(i,m));o.castShadow=batch.g!==forgeFloorGeo&&batch.g!==capGeo&&batch.m!==mushStem&&batch.g!==fernGeo&&batch.m!==groundPlantMat&&!regionalPlants.includes(batch.m)&&batch.m!==litterMat;o.receiveShadow=true;o.computeBoundingSphere();group.add(o);}
// Sloped deck sections follow the road and share the movement profile.
for(const b of bridgeIndex.get(cx+','+cz)||[]){
 if(Math.floor(b.x/64)!==cx||Math.floor(b.z/64)!==cz)continue;
 const x=b.x-cx*64,z=b.z-cz*64,L=b.length,Y=b.y,W=b.width,angle=-Math.atan2(b.uz,b.ux),pitch=Math.atan(b.slope),factor=Math.hypot(1,b.slope);
 const timber=b.type===0||b.type===2||b.type===4,reinforced=b.type===2||b.type===4;
 function part(u,v,offset,l,h,w,m,sloped=true){const o=mesh(blockGeo,m,group,x+b.ux*u-b.uz*v,Y+b.slope*u+offset,z+b.uz*u+b.ux*v);o.scale.set(l*(sloped?factor:1),h,w);o.rotation.order='YZX';o.rotation.y=angle;o.rotation.z=sloped?pitch:0;return o;}
 const top=.20/Math.cos(pitch);
 part(0,0,-top,L+.06,.40,W,b.type===5?eclipseStone:timber?bark:ruinMat);
 if(timber){const n=Math.ceil(L/.55);for(let i=0;i<n;i++)part(-L/2+(i+.5)*L/n,0,-.035/Math.cos(pitch),L/n+.025,.07,W,i%3===0?ruinMat:bark);
 for(const side of [-1,1]){part(0,side*(W/2-.16),-.36,L+.06,.30,.25,bark);if(!b.first&&!b.last)part(0,side*(W/2-.12),.42,.18,.84,.18,bark,false);if(reinforced)part(0,side*(W/2-.12),.78,L+.06,b.type===4?.065:.16,b.type===4?.065:.18,bark);}}
 else{if(b.type===5){for(let j=0;j<6;j++)part(0,-W/2+(j+.5)*W/6,-.022/Math.cos(pitch),L-.035,.045,W/6-.045,j%2?eclipseStone:ruinMat);}for(const side of [-1,1]){part(0,side*(W/2-.12),.29,L+.06,.58,b.type===5?.42:.24,b.type===5?eclipseStone:stone);part(0,side*(W/2-.12),.62,L+.06,.13,b.type===5?.48:.32,b.type===5?celestialGold:ruinMat);}}
 if(b.type!==4&&b.number%(timber?3:4)===0){const base=naturalHeight(b.x,b.z),bottom=Y-.4;if(bottom>base+.1)part(0,0,(base+bottom)/2-Y,timber?.38:.9,bottom-base,W*.85,timber?bark:ruinMat,false);}
 if(!timber){const depth=.35+.65*Math.pow(Math.cos(b.number*Math.PI/4),2);part(0,0,-.4-depth/2,L+.06,depth,W*.88,ruinMat);}
}

// Remote ancient standing stones, batched by chunk and kept off paths.
const ar=rng(Math.imul(cx,9241)^Math.imul(cz,8117)^77);if(!site&&ar()<.018&&originalRoadDistance(cx*64+32,cz*64+32)<110){const x=32,z=32,wx=cx*64+x,wz=cz*64+z;if(riverDistance(wx,wz)>12&&roadDistance(wx,wz)>10&&!obstacles.some(o=>Math.hypot(wx-o[0],wz-o[1])<6)){const h=height(wx,wz);for(let j=0;j<6;j++){const a=j*Math.PI/3,px=x+Math.cos(a)*3,pz=z+Math.sin(a)*3,py=height(cx*64+px,cz*64+pz);const o=mesh(crag,ruinMat,group,px,py+1.6,pz);o.scale.set(.65,2.1,.7);o.rotation.y=a;obstacles.push([cx*64+px,cz*64+pz,.8]);}mesh(crystalGeo,crystalMat,group,x,h+.9,z);obstacles.push([wx,wz,.8]);}}

// Exact collision broad phase: bounds include the original player clearance.
const collisionCells=new Map(), cellSize=8;
for(const o of obstacles){const [x,z,r,hw,hd]=o;const a=(hw===undefined?r:hw)+.4,b=(hw===undefined?r:hd)+.4;
 for(let i=Math.floor((x-a)/cellSize);i<=Math.floor((x+a)/cellSize);i++)for(let j=Math.floor((z-b)/cellSize);j<=Math.floor((z+b)/cellSize);j++){const k=i+','+j;let list=collisionCells.get(k);if(!list)collisionCells.set(k,list=[]);list.push(o);}}
// V0.67: cache conservative world-space bounds once per streamed chunk.
// Terrain has a custom abyss fog shader: never cull it using ordinary fog.
group.updateMatrixWorld(true);
const fogCandidates=[];
for(const o of group.children){
 if(o===floor||!o.isMesh||!o.visible||o.frustumCulled===false||o.count===0)continue;
 const materials=Array.isArray(o.material)?o.material:[o.material];
 if(materials.some(m=>!m||m.fog===false||m.transparent||m.isShaderMaterial))continue;
 if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();}
 else if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
 const local=o.isInstancedMesh?o.boundingSphere:o.geometry.boundingSphere;
 if(!local||!Number.isFinite(local.radius))continue;
 const bounds=local.clone().applyMatrix4(o.matrixWorld);bounds.radius+=3;
 if(!Number.isFinite(bounds.radius)||!Number.isFinite(bounds.center.lengthSq()))continue;
 fogCandidates.push({o,bounds});
}
enhanceExteriorChunk(group,obstacles,cx,cz);return {group,obstacles,collisionCells,fogCandidates};}
// V0.73: experimental exterior quality, no reduction of existing visibility or density.
const exteriorMaterials=new WeakSet(), exteriorMaps=new WeakMap(), exteriorPBR=new WeakMap();
const exteriorAOCanvas=document.createElement('canvas');exteriorAOCanvas.width=exteriorAOCanvas.height=128;
const exteriorAOCtx=exteriorAOCanvas.getContext('2d'),exteriorGrad=exteriorAOCtx.createRadialGradient(64,64,8,64,64,64);
exteriorGrad.addColorStop(0,'rgba(0,0,0,.65)');exteriorGrad.addColorStop(.45,'rgba(0,0,0,.35)');exteriorGrad.addColorStop(1,'rgba(0,0,0,0)');exteriorAOCtx.fillStyle=exteriorGrad;exteriorAOCtx.fillRect(0,0,128,128);
const exteriorAOTexture=new THREE.CanvasTexture(exteriorAOCanvas), exteriorAOMaterial=new THREE.MeshBasicMaterial({map:exteriorAOTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
const exteriorAOGeo=new THREE.PlaneGeometry(1,1,4,4);exteriorAOGeo.rotateX(-Math.PI/2);
function exteriorMaterial(m){
 if(!m?.isMeshStandardMaterial||exteriorMaterials.has(m)||m.transparent)return;exteriorMaterials.add(m);
 const rough=m.roughness,metal=m.metalness;
 const src=m.map;
 if(src?.image){let t=exteriorMaps.get(src);if(!t){const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d');ctx.drawImage(src.image,0,0,1024,1024);const r=rng(6901);for(let i=0;i<38000;i++){ctx.fillStyle=i%2?'rgba(0,0,0,.055)':'rgba(255,255,255,.055)';ctx.fillRect(r()*1024,r()*1024,1+r()*2,1+r()*3);}t=src.clone();t.image=c;t.needsUpdate=true;exteriorMaps.set(src,t);}m.map=t;let variants=exteriorPBR.get(t);if(!variants){variants=new Map();exteriorPBR.set(t,variants);}const key=rough+':'+metal;const shared=variants.get(key);if(shared){m.normalMap=shared.normalMap;m.roughnessMap=shared.roughnessMap;m.metalnessMap=shared.metalnessMap;m.normalScale.copy(shared.normalScale);m.bumpMap=null;m.roughness=shared.roughness;m.metalness=shared.metalness;}else{pbrSurface(m,3.0,rough,metal,null,1024);variants.set(key,m);}}
 if(metal>.15||rough<.55){m.envMap=cinematicProbe?.texture||m.envMap;m.envMapIntensity=1;}
 m.needsUpdate=true;
}
function enhanceExteriorChunk(group,obstacles,cx,cz){
 group.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])exteriorMaterial(m);});
 const positions=[],uvs=[],idx=[];for(const [x,z,r,w,d] of obstacles){const a=(w??r)+1,b=(d??r)+1;if(!Number.isFinite(a+b)||a<=0||b<=0)continue;const base=positions.length/3;for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){const wx=x+(i/2-1)*a,wz=z+(j/2-1)*b;positions.push(wx-cx*64,height(wx,wz)+.045,wz-cz*64);uvs.push(i/4,j/4);}for(let j=0;j<4;j++)for(let i=0;i<4;i++){const k=base+j*5+i;idx.push(k,k+5,k+1,k+1,k+5,k+6);}}
 if(idx.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);const o=new THREE.Mesh(g,exteriorAOMaterial);o.userData.ownedGeometry=true;o.renderOrder=3;group.add(o);}
}

let lastChunk='';function updateChunks(){const cx=Math.floor(player.position.x/SIZE),cz=Math.floor(player.position.z/SIZE),key=cx+','+cz;if(key===lastChunk)return;lastChunk=key;const keep=new Set();for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){const k=x+','+z;keep.add(k);if(!chunks.has(k))chunks.set(k,makeChunk(x,z));}for(const [k,c] of chunks)if(!keep.has(k)){scene.remove(c.group);c.group.children[0].geometry.dispose();for(const o of c.group.children){if(o.userData.ownedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();}chunks.delete(k);}}
const keys=new Set();addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();joy.set(0,0);knob.style.transform='translate(-50%, -50%)';pid=null;});
const joystick=document.querySelector('#joystick'),knob=document.querySelector('#joystick-knob'),joy=new THREE.Vector2();let pid=null;
function moveJoy(e){const b=joystick.getBoundingClientRect(),radius=b.width*.32;joy.set((e.clientX-b.left-b.width/2)/radius,(e.clientY-b.top-b.height/2)/radius);if(joy.length()>1)joy.normalize();knob.style.transform=`translate(-50%, -50%) translate(${joy.x*radius}px,${joy.y*radius}px)`;}
joystick.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;joystick.setPointerCapture(pid);moveJoy(e);});joystick.addEventListener('pointermove',e=>{if(e.pointerId===pid)moveJoy(e);});function reset(e){if(e.pointerId!==pid)return;pid=null;joy.set(0,0);knob.style.transform='translate(-50%, -50%)';}for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,reset);
let target=null;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||cameraController.thirdMode)return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const p=new THREE.Vector3();const floors=Array.from(chunks.values(),c=>c.group.children[0]);const hits=ray.intersectObjects(floors,false);if(hits.length)target=hits[0].point;});
const {notify}=createHUD(chunks,player);
// North is -Z, east is +X; player model faces local +Z.
const mapFacing=new THREE.Vector3();
function drawPlayerMarker(ctx,x,y,size){
 let yaw=player.rotation.y;
 if(cameraController.firstMode){cameraController.activeCamera.getWorldDirection(mapFacing);if(Math.hypot(mapFacing.x,mapFacing.z)>1e-5)yaw=Math.atan2(mapFacing.x,mapFacing.z);}
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI-yaw);ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(-size*.72,size*.65);ctx.lineTo(size*.72,size*.65);ctx.closePath();ctx.fillStyle='#fff0b8';ctx.strokeStyle='#211c15';ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.fill();ctx.stroke();ctx.restore();
}
function drawCardinals(ctx,w,h,mini=false){
 ctx.save();ctx.font=`bold ${mini?15:13}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff0b8';ctx.strokeStyle='#172019';ctx.lineWidth=3;ctx.lineJoin='round';
 const inset=mini?12:16;
 for(const [label,x,y] of [['N',w/2,inset],['S',w/2,h-inset-(mini?15:0)],['O',inset,h/2],['L',w-inset,h/2]]){ctx.strokeText(label,x,y);ctx.fillText(label,x,y);}
 ctx.restore();
}
const miniCanvas=document.querySelector('#minimap-canvas'),miniCtx=miniCanvas.getContext('2d');
function minimap(){
 const ctx=miniCtx;ctx.fillStyle='#303c39';ctx.fillRect(0,0,160,160);ctx.strokeStyle='#658260';
 ctx.fillStyle='#161419';for(let j=0;j<160;j+=4)for(let i=0;i<160;i+=4){const x=player.position.x+(i+2-80)/.8,z=player.position.z+(j+2-80)/.8;if(riverDistance(x,z)<4.5&&!onBridge(x,z))ctx.fillRect(i,j,4,4);}
 for(let i=0;i<=160;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,160);ctx.moveTo(0,i);ctx.lineTo(160,i);ctx.stroke();}
 ctx.fillStyle='#a1b184';for(const c of chunks.values())for(const [x,z] of c.obstacles){ctx.fillRect(80+(x-player.position.x)*.8,80+(z-player.position.z)*.8,2,2);}
 ctx.strokeStyle='#c4a77e';ctx.lineWidth=1;ctx.beginPath();const seen=new Set();for(let a=Math.floor((player.position.x-100)/64);a<=Math.floor((player.position.x+100)/64);a++)for(let b=Math.floor((player.position.z-100)/64);b<=Math.floor((player.position.z+100)/64);b++)for(const e of trailIndex.get(a+','+b)||[]){if(seen.has(e))continue;seen.add(e);ctx.moveTo(80+(e.x-player.position.x)*.8,80+(e.z-player.position.z)*.8);ctx.lineTo(80+(e.x+e.dx-player.position.x)*.8,80+(e.z+e.dz-player.position.z)*.8);}ctx.stroke();drawPlayerMarker(ctx,80,80,11);drawCardinals(ctx,160,160,true);ctx.fillStyle='#ffdc80';ctx.font='10px Arial';ctx.fillText(`${Math.round(player.position.x)}, ${Math.round(player.position.z)}`,5,153);
}
// Full world map: independent 2D overlay, no additional WebGL scene.
const DEV_TELEPORT=true;
function createWorldMap(){
 const mini=document.querySelector('#minimap');
 const overlay=document.createElement('div'); overlay.style.cssText='display:none;position:fixed;inset:0;z-index:1000;background:#19231e;color:#e6d6b3;padding:12px;box-sizing:border-box;flex-direction:column;gap:8px;touch-action:none;';
 overlay.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>ARCANE WORLD · 25 km²</strong><button data-close>Fechar ×</button></div><div style="flex:1;min-height:0;position:relative;overflow:hidden"><canvas style="width:100%;height:100%;display:block;touch-action:none"></canvas></div><div style="display:flex;justify-content:center;gap:8px"><button data-minus>−</button><button data-plus>+</button><button data-center>Minha posição</button><button data-reset>Mapa inteiro</button></div><div style="font:11px Arial;text-align:center">Escuro: abismos · Bege: estradas e caminhos (zoom 2×) · Quadrados: cidades · Cinza: ruínas · Triângulo dourado: sua direção</div>';
 if(DEV_TELEPORT)overlay.insertAdjacentHTML('beforeend','<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span data-destination style="flex:1;font:12px Arial">DEV: toque no mapa para escolher o destino</span><button data-teleport disabled>Teletransportar</button></div>');
 document.body.appendChild(overlay); for(const b of overlay.querySelectorAll('button'))b.style.cssText='background:#354337;color:#f2e2be;border:1px solid #a89670;border-radius:5px;padding:9px;cursor:pointer;';
 const canvas=overlay.querySelector('canvas'),ctx=canvas.getContext('2d'); let open=false,zoom=1,centerX=0,centerZ=0,scale=1,w=1,h=1,base=null,sites=null;
 const pointers=new Map();let destination=null,tap=null;
 const teleportButton=overlay.querySelector('[data-teleport]'),destinationLabel=overlay.querySelector('[data-destination]');
 function selectDestination(x,z){destination={x,z};if(teleportButton){teleportButton.disabled=false;destinationLabel.textContent=biomes[biomeAt(x,z).a].name+` · ${Math.round(x)}, ${Math.round(z)} m`; }draw();}
 function prepare(){if(base)return;const size=1024;base=document.createElement('canvas');base.width=base.height=size;const c=base.getContext('2d'),im=c.createImageData(size,size);for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=(i+.5)*3000/size-1500,z=(j+.5)*3000/size-1500;const q=biomeAt(x,z),k=(j*size+i)*4;for(let c=0;c<3;c++)im.data[k+c]=THREE.MathUtils.lerp(biomes[q.a].map[c],biomes[q.b].map[c],q.t);if(riverDistance(x,z)<4.5){im.data[k]=22;im.data[k+1]=20;im.data[k+2]=25;}im.data[k+3]=255;}c.putImageData(im,0,0);sites=[];for(let cz=-23;cz<=22;cz++)for(let cx=-23;cx<=22;cx++){const s=architectureSite(cx,cz);if(s&&s.type!==7)sites.push(s);}}
 function draw(){if(!open)return;const b=canvas.getBoundingClientRect();w=b.width;h=b.height;if(!w||!h)return;const d=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#111b16';ctx.fillRect(0,0,w,h);scale=Math.min(w,h)/3000*zoom;const X=x=>w/2+(x-centerX)*scale,Z=z=>h/2+(z-centerZ)*scale;ctx.save();ctx.beginPath();ctx.rect(X(-1500),Z(-1500),3000*scale,3000*scale);ctx.clip();ctx.drawImage(base,X(-1500),Z(-1500),3000*scale,3000*scale);
 function line(fn,from,to,color,width){ctx.beginPath();for(let t=from;t<=to;t+=8){const [x,z]=fn(t);if(t===from)ctx.moveTo(X(x),Z(z));else ctx.lineTo(X(x),Z(z));}ctx.strokeStyle=color;ctx.lineWidth=Math.max(.8,width*scale);ctx.stroke();}
 line(t=>[t,road(t)],-1500,1500,'#d1b184',5);for(const a of roadAnchors)line(t=>[branchRoad(t,a),t],-1500,1500,'#d1b184',4);
 if(zoom>=2){ctx.strokeStyle='#ad9875';ctx.lineWidth=Math.max(.55,2.5*scale);ctx.beginPath();for(const e of accessSegments){ctx.moveTo(X(e.x),Z(e.z));ctx.lineTo(X(e.x+e.dx),Z(e.z+e.dz));}ctx.stroke();}
 if(zoom>=2){ctx.strokeStyle='#c4a77e';ctx.lineWidth=Math.max(.45,scale);ctx.beginPath();for(const e of trailSegments){ctx.moveTo(X(e.x),Z(e.z));ctx.lineTo(X(e.x+e.dx),Z(e.z+e.dz));}ctx.stroke();}
 for(const s of sites){ctx.fillStyle=s.type===5?'#bfc2b7':'#d5bd94';const r=Math.max(.65,12*scale);ctx.fillRect(X(s.x)-r/2,Z(s.z)-r/2,r,r);}
 for(const c of urbanCenters){const r=c.kind===3?6:5;ctx.fillStyle=c.kind===3?'#a64e49':'#e8c99a';ctx.strokeStyle='#423a2e';ctx.lineWidth=1;ctx.fillRect(X(c.x)-r,Z(c.z)-r,r*2,r*2);ctx.strokeRect(X(c.x)-r,Z(c.z)-r,r*2,r*2);}
 if(forge){ctx.fillStyle='#ffca70';ctx.font='bold 12px Arial';ctx.fillText('A FORJA',X(forge.x)+6,Z(forge.z)-6);ctx.fillRect(X(forge.x)-3,Z(forge.z)-3,6,6);}
 if(destination){const x=X(destination.x),y=Z(destination.z);ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.moveTo(x-13,y);ctx.lineTo(x+13,y);ctx.moveTo(x,y-13);ctx.lineTo(x,y+13);ctx.stroke();}
 drawPlayerMarker(ctx,X(player.position.x),Z(player.position.z),9);ctx.restore();drawCardinals(ctx,w,h);ctx.fillStyle='#e6d6b3';ctx.font='12px Arial';ctx.fillText(`${Math.round(player.position.x)}, ${Math.round(player.position.z)} m · ${zoom.toFixed(1)}×`,10,h-10);}
 function changeZoom(v,x=w/2,y=h/2){const old=zoom;zoom=Math.max(1,Math.min(32,v));if(scale){centerX+=(x-w/2)/scale*(1-old/zoom);centerZ+=(y-h/2)/scale*(1-old/zoom);}draw();}
 function close(){open=false;overlay.style.display='none';pointers.clear();tap=null;}
 function show(){if(interior||switching)return;destination=null;if(teleportButton){teleportButton.disabled=true;destinationLabel.textContent="DEV: toque no mapa para escolher o destino";}prepare();open=true;keys.clear();joy.set(0,0);pid=null;target=null;knob.style.transform='translate(-50%, -50%)';overlay.style.display='flex';draw();}
 mini.style.pointerEvents='auto';mini.style.cursor='pointer';mini.setAttribute('role','button');mini.setAttribute('aria-label','Abrir mapa do universo');mini.tabIndex=0;mini.addEventListener('click',show);mini.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show();}});
 overlay.querySelector('[data-close]').onclick=close;overlay.querySelector('[data-plus]').onclick=()=>changeZoom(zoom*1.5);overlay.querySelector('[data-minus]').onclick=()=>changeZoom(zoom/1.5);overlay.querySelector('[data-center]').onclick=()=>{centerX=player.position.x;centerZ=player.position.z;zoom=Math.max(zoom,4);draw();};overlay.querySelector('[data-reset]').onclick=()=>{centerX=centerZ=0;zoom=1;draw();};
 if(teleportButton)teleportButton.onclick=()=>{if(!destination)return;const result=developerTeleport(destination.x,destination.z);if(result){close();notify('Teletransporte de desenvolvedor concluído');}else{destinationLabel.textContent='Nenhum destino seguro próximo. Escolha outro local.';}};
 canvas.addEventListener('pointerdown',e=>{tap=pointers.size===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});canvas.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(!p)return;if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null;if(tap)return;const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];if(other){const a=Math.hypot(p.x-other.x,p.y-other.y),b=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(a>5&&b>5){const r=canvas.getBoundingClientRect();changeZoom(zoom*b/a,(e.clientX+other.x)/2-r.left,(e.clientY+other.y)/2-r.top);}}else{centerX-=(e.clientX-p.x)/scale;centerZ-=(e.clientY-p.y)/scale;centerX=Math.max(-1500,Math.min(1500,centerX));centerZ=Math.max(-1500,Math.min(1500,centerZ));draw();}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});canvas.addEventListener('pointerup',e=>{if(DEV_TELEPORT&&tap&&tap.id===e.pointerId&&pointers.size===1&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=7){const r=canvas.getBoundingClientRect(),x=centerX+(e.clientX-r.left-w/2)/scale,z=centerZ+(e.clientY-r.top-h/2)/scale;if(Math.abs(x)<=LIMIT&&Math.abs(z)<=LIMIT)selectDestination(x,z);}tap=null;pointers.delete(e.pointerId);});for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{tap=null;pointers.delete(e.pointerId);});canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();changeZoom(zoom*Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top);},{passive:false});addEventListener('resize',draw);addEventListener('keydown',e=>{if(open&&e.key==='Escape')close();});return {get open(){return open;},draw};
}
let interior=null,switching=false,returnPosition=null,returnRotation=0;
const worldMap=createWorldMap();

function onBridge(x,z){const a=bridgeSample(x,z);return !!a&&Math.abs(a.v)<a.b.width/2-.22;}
function abyssBlocked(x,z){if(onBridge(x,z))return false;return riverDistance(x,z)<6.0;}
function free(x,z){if(interior)return interiorFree(x,z);if(abyssBlocked(x,z))return false;if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT)return false;const k=Math.floor(x/8)+','+Math.floor(z/8);for(const c of chunks.values())for(const [ox,oz,r,hw,hd] of c.collisionCells.get(k)||[])if(hw!==undefined?Math.abs(x-ox)<hw+.4&&Math.abs(z-oz)<hd+.4:Math.hypot(x-ox,z-oz)<r+.4)return false;return true;}
function developerTeleport(x,z){
 if(!DEV_TELEPORT||!Number.isFinite(x)||!Number.isFinite(z))return false;
 const old=player.position.clone();
 x=THREE.MathUtils.clamp(x,-LIMIT+.5,LIMIT-.5);z=THREE.MathUtils.clamp(z,-LIMIT+.5,LIMIT-.5);
 player.position.set(x,height(x,z),z);updateChunks();
 let found=null;
 for(let r=0;r<=48&&!found;r+=2){const n=r===0?1:Math.max(8,Math.ceil(2*Math.PI*r/2));for(let i=0;i<n;i++){const a=i*2*Math.PI/n,px=x+r*Math.cos(a),pz=z+r*Math.sin(a);if(Math.abs(px)>LIMIT-.5||Math.abs(pz)>LIMIT-.5||!free(px,pz))continue;found=[px,pz];break;}}
 if(!found){player.position.copy(old);updateChunks();return false;}
 player.position.set(found[0],bridgeHeight(found[0],found[1],height(...found)),found[1]);updateChunks();target=null;keys.clear();joy.set(0,0);pid=null;knob.style.transform='translate(-50%, -50%)';cameraController.update(.05);minimap();return true;
}
const clock=new THREE.Clock();const right=new THREE.Vector3(1,0,-1).normalize(),down=new THREE.Vector3(1,0,1).normalize();let phase=0,lastMap=0;const dustGeo=new THREE.BufferGeometry(),dustPositions=new Float32Array(180*3),dustR=rng(873);for(let i=0;i<180;i++){dustPositions[i*3]=(dustR()-.5)*48;dustPositions[i*3+1]=dustR()*9;dustPositions[i*3+2]=(dustR()-.5)*48;}dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xc8d6c2,size:.065,transparent:true,opacity:.45,depthWrite:false}));scene.add(dust);
// Spawn at the front of the existing swamp sanctuary, before camera initialization.
const swampSpawnTemple=secretTemples.find(t=>biomeAt(t.x,t.z).a===3);
if(swampSpawnTemple){
 const t=swampSpawnTemple,front=(29+(t.variant%2)*3)/2;
 player.position.set(t.x,height(t.x,t.z+front+3),t.z+front+3);
 updateChunks();
 for(const d of [3,3.5,2.5,4,4.5,5,6,7,8]){
  const z=t.z+front+d;
  if(free(t.x,z)){player.position.set(t.x,bridgeHeight(t.x,z,height(t.x,z)),z);break;}
 }
 player.rotation.y=Math.PI;
}
updateChunks();
const cameraController=createCameraController(THREE,camera,player,terrainClipDepth,renderer,(x,z)=>interior?0:height(x,z),free);
// Start in third person through the existing camera selector.
if(!cameraController.thirdMode){const viewButton=Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Visão: isométrica");if(viewButton)viewButton.click();}
const windTime={value:0};
tuftMat.onBeforeCompile=shader=>{
 shader.uniforms.arcWind=windTime;
 shader.vertexShader='uniform float arcWind;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float breeze=sin(arcWind*1.7+instanceMatrix[3].x*.19+instanceMatrix[3].z*.13);
 transformed.x+=breeze*position.y*.22;
 transformed.z+=cos(arcWind*1.2+instanceMatrix[3].z*.2)*position.y*.12;`);
};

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
 nextBird-=dt;if(nextBird<=0){if(birds.length===0)spawnBirds();nextBird=30+Math.random()*150;}
 for(let i=birds.length-1;i>=0;i--){const b=birds[i];b.age+=dt;const p=b.root.position;p.x+=b.dx*b.speed*dt;p.z+=b.dz*b.speed*dt;
 const desired=Math.max(height(p.x,p.z)+b.alt,player.position.y+4);p.y=THREE.MathUtils.lerp(p.y,desired,1-Math.exp(-2*dt));
 const flap=Math.sin(b.age*2+b.phase)>.05?Math.sin(b.age*15+b.phase)*.7:.08;
 b.left.rotation.z=-flap;b.rightWing.rotation.z=flap;
 if(b.age>16||Math.hypot(p.x-player.position.x,p.z-player.position.z)>65){scene.remove(b.root);birds.splice(i,1);}
 }
}

let windElapsed=0;
const fixedDayFog=new THREE.Color(0xa6b9c4);
function updateFixedDay(dt){
 windElapsed+=dt;windTime.value=windElapsed;updateBirds(dt);
 scene.fog.color.copy(fixedDayFog);scene.background.copy(fixedDayFog);
 ambient.intensity=1.08;ambient.color.set(0xd4e5f5);ambient.groundColor.set(0x756954);
 sun.intensity=3.35;sun.color.set(0xfff0d7);
}

const sunOffset=new THREE.Vector3();
// Regional atmosphere: apply after the existing day/night update, without accumulating tint.
const regionalAtmospheres=[
 // fog tint, sunlight tint, ambient tint, fog near/far scales, sun/ambient scales, mote color, opacity, size
 [0x526b55,0xdce8bf,0x9ab69a,.92,.94,.88,.94,0xc8d6a2,.36,.065],
 [0xaabfc7,0xfff2d5,0xd5e5ff,1.12,1.10,1.05,1.08,0xe3e5c6,.20,.055],
 [0x9b8065,0xffbd78,0xe0b38b,.98,1.00,.98,1.00,0xeac28a,.36,.075],
 [0x647e72,0xc4d6b9,0x8cae9c,.58,.76,.72,.90,0xa9d4b7,.42,.075],
 [0xbba17e,0xffd49a,0xe4c7a3,1.05,1.05,1.14,1.04,0xe4c99c,.42,.065],
 [0x626caa,0xb6c6ff,0x9bafff,.78,.86,.85,1.05,0xaacaff,.78,.115],[0x795052,0xffc5b6,0xb99a98,.92,.94,.88,.94,0xe2a2a0,.36,.065],[0x777d83,0xe0e4e8,0xa8aeb6,.85,.90,.88,.94,0xc5c9ce,.36,.065]
].map(p=>p.map((v,i)=>[0,1,2,7].includes(i)?new THREE.Color(v):v));
const atmosphereCurrent=regionalAtmospheres[0].map(v=>typeof v==='number'?v:v.clone());
const atmosphereTargetColor=new THREE.Color();let atmosphereReady=false;
function updateRegionalAtmosphere(dt){
 const q=biomeAt(player.position.x,player.position.z),a=regionalAtmospheres[q.a],b=regionalAtmospheres[q.b];
 const blend=atmosphereReady?1-Math.exp(-dt*2):1;atmosphereReady=true;
 for(let i=0;i<a.length;i++){
  if(typeof a[i]==='number')atmosphereCurrent[i]=THREE.MathUtils.lerp(atmosphereCurrent[i],THREE.MathUtils.lerp(a[i],b[i],q.t),blend);
  else atmosphereCurrent[i].lerp(atmosphereTargetColor.copy(a[i]).lerp(b[i],q.t),blend);
 }
 const p=atmosphereCurrent,day=daylightState.uniforms.daylight.value;
 scene.fog.color.lerp(p[0],.12+.27*day);scene.background.copy(scene.fog.color);
 sun.color.lerp(p[1],.35*day);ambient.color.lerp(p[2],.25+.18*day);
 sun.intensity*=p[5]*(.94+.06*day);ambient.intensity*=p[6]*(1.08+.06*day);
 renderer.toneMappingExposure=1.20;
 if(cinematicProbe){const reflection=.28+.52*day;celestialGold.envMapIntensity=reflection;forgeSilver.envMapIntensity=reflection;for(const m of celestialGems)m.envMapIntensity=reflection*.75;}
 scene.fog.near*=p[3];scene.fog.far=Math.max(scene.fog.near+8,scene.fog.far*p[4]);
 dust.material.color.copy(p[7]);dust.material.opacity=p[8];dust.material.size=p[9];
}


// V0.67: bounded, local visual weather; no gameplay effects.
const weatherRandom=rng(350913), weatherWind={value:1};
const originalWindCompile=tuftMat.onBeforeCompile;
tuftMat.onBeforeCompile=function(shader,renderer){originalWindCompile.call(this,shader,renderer);shader.uniforms.weatherWind=weatherWind;shader.vertexShader='uniform float weatherWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('breeze*position.y*.22','breeze*position.y*.22*weatherWind').replace('position.y*.12;','position.y*.12*weatherWind;');};
const weatherGroup=new THREE.Group();scene.add(weatherGroup);
function weatherTexture(glow){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,glow?'rgba(255,255,255,1)':'rgba(255,255,255,.55)');g.addColorStop(.3,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
const glowTex=weatherTexture(true);
const moteN=96,moteArray=new Float32Array(moteN*3),moteGeo=new THREE.BufferGeometry();moteGeo.setAttribute('position',new THREE.BufferAttribute(moteArray,3).setUsage(THREE.DynamicDrawUsage));const moteMat=new THREE.PointsMaterial({map:glowTex,color:0xd7e69a,size:.19,transparent:true,depthWrite:false,opacity:0});const weatherMotes=new THREE.Points(moteGeo,moteMat);weatherMotes.frustumCulled=false;weatherGroup.add(weatherMotes);
const leafN=36,leafGeoWeather=new THREE.PlaneGeometry(.19,.10),leafMatWeather=new THREE.MeshBasicMaterial({color:0xb88643,side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false});const fallingLeaves=new THREE.InstancedMesh(leafGeoWeather,leafMatWeather,leafN);fallingLeaves.frustumCulled=false;weatherGroup.add(fallingLeaves);const leafDummy=new THREE.Object3D();
const moteSeeds=Array.from({length:moteN},()=>[weatherRandom()*36,weatherRandom()*36,weatherRandom()*6,weatherRandom()*6.28]);
let weatherTime=0,flash=0,flashNext=45;
const weatherCloud=new THREE.Color(0x687782),weatherFlash=new THREE.Color(0xdce8ff);const wrapWeather=(v,n)=>((v%n)+n)%n-n/2;
function updateVisualWeather(dt){
 weatherTime+=dt;const t=weatherTime,p=player.position,q=biomeAt(p.x,p.z),day=daylightState.uniforms.daylight.value;
 weatherWind.value=.7+.35*Math.sin(t*.23)+.22*Math.sin(t*.91);
 flashNext-=dt;flash=Math.max(0,flash-dt*5);if(flashNext<=0){flash=1;flashNext=45+weatherRandom()*75;}if(flash>0){ambient.intensity+=flash*1.2;sun.intensity+=flash*2;scene.background.lerp(weatherFlash,flash*.22);}
 const arc=q.a===5,arid=q.a===4,forest=q.a===0||q.a===2||q.a===3||q.a>=6;weatherMotes.visible=arc||arid||(forest&&day<.55);moteMat.color.set(arc?0x9daaff:arid?0xd2b17c:0xd7f58b);moteMat.size=arc?.23:arid?.11:.17;moteMat.opacity=(arc?.65:arid?.28:(1-day)*.72);
 if(weatherMotes.visible){for(let i=0;i<moteN;i++){const s=moteSeeds[i],x=p.x+wrapWeather(s[0]+t*(arid?1.8:.13)-p.x,36),z=p.z+wrapWeather(s[1]+Math.sin(t*.6+s[3])*.8-p.z,36);moteArray.set([x,p.y+.3+s[2]*.65+Math.sin(t+s[3])*.4,z],i*3);}moteGeo.attributes.position.needsUpdate=true;}
 fallingLeaves.visible=forest||arc;leafMatWeather.color.set(q.a===2?0xc08038:arc?0x7775b0:q.a===6?0xa52b35:q.a===7?0x92979d:0x687c42);
 if(fallingLeaves.visible){for(let i=0;i<leafN;i++){const s=moteSeeds[i+20],x=p.x+wrapWeather(s[0]+t*weatherWind.value*.35-p.x,36),z=p.z+wrapWeather(s[1]+Math.sin(t+s[3])*.8-p.z,36);leafDummy.position.set(x,p.y+((s[2]-t*.45)%7+7)%7,z);leafDummy.rotation.set(t*.8+s[3],t*.6+i,Math.sin(t+s[3]));leafDummy.updateMatrix();fallingLeaves.setMatrixAt(i,leafDummy.matrix);}fallingLeaves.instanceMatrix.needsUpdate=true;}
}

// V0.67: diffuse solar haze in the existing cinematic pass, no shaft geometry.
const solarHazeDirection=new THREE.Vector3();

// Optional diagnostics; no DOM updates while closed.
const debugButton=document.createElement('button');debugButton.textContent='FPS';debugButton.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:90;padding:5px 10px;background:#18231f;color:#dce8db;border:1px solid #758578;border-radius:6px;font:12px monospace;';
const debugPanel=document.createElement('pre');debugPanel.style.cssText='display:none;position:fixed;top:36px;left:50%;transform:translateX(-50%);z-index:90;background:rgba(15,22,19,.92);color:#dce8db;padding:9px;border-radius:6px;font:11px monospace;pointer-events:none;margin:0;';document.body.append(debugButton,debugPanel);
let debugOpen=false,debugStart=0,debugFrames=0,debugLast=0,debugWorst=0;
debugButton.addEventListener('click',()=>{debugOpen=!debugOpen;debugPanel.style.display=debugOpen?'block':'none';debugStart=debugLast=performance.now();debugFrames=debugWorst=0;debugPanel.textContent='Medindo...';});
function debugTick(){if(!debugOpen)return;const now=performance.now();debugFrames++;debugWorst=Math.max(debugWorst,now-debugLast);debugLast=now;const elapsed=now-debugStart;if(elapsed<1000)return;const info=renderer.info;debugPanel.textContent=`ARCANE ENGINE V0.73\nFPS: ${(debugFrames*1000/elapsed).toFixed(1)}\nQuadro médio: ${(elapsed/debugFrames).toFixed(1)} ms\nMaior intervalo: ${debugWorst.toFixed(1)} ms\nChunks: ${chunks.size}\nLotes ocultos pela nevoa: ${fogHiddenCount}\nTriângulos (principal): ${info.render.triangles}\nChamadas (principal): ${info.render.calls}\nGeometrias: ${info.memory.geometries}\nTexturas: ${info.memory.textures}`;debugStart=now;debugFrames=debugWorst=0;}
// V0.67: one world render, quarter-resolution highlight extraction, one final pass.
// No vignette. HUD remains outside the post-processing pipeline.
function createCinematicFilters(){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const world=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false});
 world.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
 const glow=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false});
 const screen=new THREE.Scene(),eye=new THREE.Camera(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;screen.add(quad);
 const vertexShader=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const extract=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,vertexShader,uniforms:{image:{value:world.texture},pixel:{value:new THREE.Vector2()}},fragmentShader:`
 varying vec2 vUv;uniform sampler2D image;uniform vec2 pixel;
 vec3 bright(vec2 uv){vec3 c=texture2D(image,uv).rgb;float b=max(c.r,max(c.g,c.b));return c*clamp((b-1.35)/max(b,.001),0.,1.);}
 void main(){vec3 c=bright(vUv)*.25;for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){if(x!=0||y!=0)c+=bright(vUv+vec2(float(x),float(y))*pixel*2.)*.09375;}}gl_FragColor=vec4(c,1.);}`});
 const final=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,vertexShader,uniforms:{image:{value:world.texture},depthMap:{value:world.depthTexture},glowMap:{value:glow.texture},pixel:{value:new THREE.Vector2()},glowPixel:{value:new THREE.Vector2()},inverseProjection:{value:new THREE.Matrix4()},solarDirection:{value:new THREE.Vector3()},solarPower:{value:0},eclipseGrade:{value:0},outdoorGrade:{value:0},solarFog:{value:new THREE.Vector2()}},fragmentShader:`
 varying vec2 vUv;uniform sampler2D image,depthMap,glowMap;uniform vec2 pixel,glowPixel;uniform mat4 inverseProjection;uniform vec3 solarDirection;uniform float solarPower,eclipseGrade,outdoorGrade;uniform vec2 solarFog;
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 vec3 sampleColor(vec2 uv){return texture2D(image,uv).rgb;}
 float viewDepth(vec2 uv){float d=texture2D(depthMap,uv).r;vec4 p=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);return -p.z/p.w;}
 float occlude(vec2 uv,float center){float delta=center-viewDepth(uv);return smoothstep(.035,.22,delta)*(1.-smoothstep(.65,1.6,delta));}
 void main(){vec3 c=sampleColor(vUv),n=sampleColor(vUv+vec2(0.,pixel.y)),s=sampleColor(vUv-vec2(0.,pixel.y)),e=sampleColor(vUv+vec2(pixel.x,0.)),w=sampleColor(vUv-vec2(pixel.x,0.));
 float l=lum(c),ln=lum(n),ls=lum(s),le=lum(e),lw=lum(w);float hi=max(l,max(max(ln,ls),max(le,lw))),lo=min(l,min(min(ln,ls),min(le,lw)));
 // Lightweight FXAA-style directional edge smoothing, then restrained sharpening.
 float edge=smoothstep(.045,.16,(hi-lo)/max(hi,.15));vec2 dir=vec2(-(ln-ls),le-lw);dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.08),-2.,2.)*pixel;
 vec3 aa=(sampleColor(vUv+dir*.33)+sampleColor(vUv-dir*.33))*.5;
 c=mix(c,aa,edge*.65);c=max(vec3(0.),c+(c-(n+s+e+w)*.25)*(.10+.09*outdoorGrade)*(1.-edge));
 float d=viewDepth(vUv);float ao=0.;if(texture2D(depthMap,vUv).r<.9999){vec2 p=pixel*3.;ao=(occlude(vUv+vec2(p.x,0.),d)+occlude(vUv-vec2(p.x,0.),d)+occlude(vUv+vec2(0.,p.y),d)+occlude(vUv-vec2(0.,p.y),d))*.25;}c*=1.-ao*(.17+eclipseGrade*.19);
 vec3 b=texture2D(glowMap,vUv).rgb*.36;for(int i=0;i<4;i++){vec2 axis=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);b+=texture2D(glowMap,vUv+axis*glowPixel*2.).rgb*.16;}c+=b*(.18+eclipseGrade*.12);
 float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.035+outdoorGrade*.12);c=mix(c,c*mix(.90,1.08,smoothstep(.08,.8,y)),outdoorGrade);c*=mix(vec3(.985,1.,1.025),vec3(1.025,1.,.985),smoothstep(.12,1.2,y));
 // Angular halo and soft solar disc, weighted by existing fog depth.
 if(solarPower>.001){
  vec4 ray=inverseProjection*vec4(vUv*2.-1.,1.,1.);
  float alignment=dot(normalize(ray.xyz),solarDirection);
  float haze=smoothstep(.88,.999,alignment);
  float gold=smoothstep(.975,.9998,alignment);
  float disc=smoothstep(.99955,.99983,alignment);
  float fogWeight=smoothstep(solarFog.x,solarFog.y,d);
  if(texture2D(depthMap,vUv).r>=.999999)fogWeight=1.;
  vec3 tint=mix(vec3(.83,.83,.79),vec3(1.0,.73,.34),gold);
  c=mix(c,tint,haze*fogWeight*solarPower*.55);
  c=mix(c,vec3(1.2,1.03,.72),disc*fogWeight*solarPower*.60);
 }
 // Dark Drama: exterior-only luminance grading in the existing pass.
 if(outdoorGrade>.5){
  float L=max(dot(c,vec3(.2126,.7152,.0722)),.0001);
  float shadow=smoothstep(.025,.42,L);
  float high=smoothstep(.75,2.4,L);
  float gain=mix(.72,1.06,shadow)*mix(1.,.88,high);
  c*=gain;
  float Y=dot(c,vec3(.2126,.7152,.0722));
  float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
  float sat=1.+.12*(1.-smoothstep(.25,.85,chroma/max(Y,.08)))*(1.-.65*high);
  c=mix(vec3(Y),c,sat);
  c*=mix(vec3(.96,.985,1.035),vec3(1.035,1.005,.96),shadow);
 }
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const size=new THREE.Vector2();let width=0,height=0;
 return function renderFiltered(camera){renderer.getDrawingBufferSize(size);if(size.x!==width||size.y!==height){width=Math.max(1,size.x);height=Math.max(1,size.y);world.setSize(width,height);glow.setSize(Math.max(1,Math.ceil(width/4)),Math.max(1,Math.ceil(height/4)));extract.uniforms.pixel.value.set(1/width,1/height);final.uniforms.pixel.value.copy(extract.uniforms.pixel.value);final.uniforms.glowPixel.value.set(1/glow.width,1/glow.height);}
 final.uniforms.outdoorGrade.value=interior?0:1;final.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);final.uniforms.eclipseGrade.value=interior?(interior.userData.kind==='eclipse'?1:.65):1;
 // A low apparent sun on the horizon; azimuth follows the existing light.
 solarHazeDirection.copy(sun.position).sub(sun.target.position);solarHazeDirection.y=0;
 if(solarHazeDirection.lengthSq()<.0001)solarHazeDirection.set(0,0,1);
 solarHazeDirection.normalize();solarHazeDirection.y=.12;solarHazeDirection.normalize().transformDirection(camera.matrixWorldInverse);
 final.uniforms.solarDirection.value.copy(solarHazeDirection);
 final.uniforms.solarPower.value=!interior&&camera.isPerspectiveCamera?THREE.MathUtils.smoothstep(daylightState.uniforms.daylight.value,.25,.85):0;
 final.uniforms.solarFog.value.set(scene.fog.near,scene.fog.far);

 renderer.setRenderTarget(world);renderer.render(interior||scene,camera);debugTick();
 const shadows=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
 try{quad.material=extract;renderer.setRenderTarget(glow);renderer.render(screen,eye);quad.material=final;renderer.setRenderTarget(null);renderer.render(screen,eye);}finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadows;}
 };
}
let cinematicFilters=null;try{cinematicFilters=createCinematicFilters();}catch(e){console.warn('Arcane: filters unavailable',e);}
// Cull only complete bounds beyond the final regional fog distance.
// Camera-space depth matches Three.js linear fog, including orthographic views.
// Keep any caster intersecting the actual directional shadow frustum.
const fogViewCenter=new THREE.Vector3(),fogShadowMatrix=new THREE.Matrix4(),fogShadowFrustum=new THREE.Frustum();
let fogHiddenCount=0;
function updateFogVisibility(camera){
 camera.updateWorldMatrix(true,false);
 sun.updateWorldMatrix(true,false);sun.target.updateWorldMatrix(true,false);
 sun.shadow.updateMatrices(sun);
 const sc=sun.shadow.camera;
 fogShadowMatrix.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse);
 fogShadowFrustum.setFromProjectionMatrix(fogShadowMatrix);
 const far=scene.fog&&scene.fog.isFog?scene.fog.far:Infinity;
 fogHiddenCount=0;
 for(const c of chunks.values())for(const item of c.fogCandidates){
  const {o,bounds}=item;
  fogViewCenter.copy(bounds.center).applyMatrix4(camera.matrixWorldInverse);
  const hidden=-fogViewCenter.z-bounds.radius>far+8 && (!o.castShadow||!fogShadowFrustum.intersectsSphere(bounds));
  o.visible=!hidden;if(hidden)fogHiddenCount++;
 }
}
function renderWorld(camera){renderer.toneMappingExposure=interior?1.12:1.20;if(!interior)updateFogVisibility(camera);if(cinematicFilters){try{cinematicFilters(camera);return;}catch(e){console.warn('Arcane: filters disabled',e);cinematicFilters=null;renderer.setRenderTarget(null);}}renderer.render(interior||scene,camera);debugTick();}


// Independent library scene. Only one scene is submitted to the renderer.

const interiorObstacles=[];
const entryButton=document.createElement('button');entryButton.style.cssText='display:none;position:fixed;bottom:22%;left:50%;transform:translateX(-50%);z-index:120;background:#30271b;color:#ffe6a3;border:1px solid #c7a052;border-radius:8px;padding:12px 20px;font:bold 15px Arial;pointer-events:auto';document.body.append(entryButton);
const curtain=document.createElement('div');curtain.style.cssText='position:fixed;inset:0;background:#100d09;color:#e6ca8b;display:none;align-items:center;justify-content:center;z-index:3000;font:22px Georgia;opacity:0;transition:opacity .45s;pointer-events:auto';document.body.append(curtain);
const bookPanel=document.createElement('div');bookPanel.style.cssText='display:none;position:fixed;inset:8% 15%;z-index:2000;background:#211b13;color:#f3dfb1;border:2px solid #b9934e;padding:20px;overflow:auto;font:16px Georgia;pointer-events:auto';document.body.append(bookPanel);
bookPanel.innerHTML='<button style="float:right;padding:8px">Fechar</button><h2>Livro da Eternidade</h2><p>Crônicas do mundo conhecido</p><h3>As Terras Ancestrais</h3><p>Oito biomas compõem as terras conhecidas, ligados por estradas, trilhas e pontes sobre abismos.</p><h3>Os Santuários</h3><p>Dez templos secretos guardam os mistérios das eras antigas. O Santuário Profanado testemunha a destruição.</p><h3>A Forja</h3><p>Monumentos de armas cercam o grande templo da criação.</p><h3>O Conhecimento</h3><p>Este livro guarda o passado e o presente, jamais o futuro. Novas crônicas serão acrescentadas à medida que o mundo evoluir.</p>';
bookPanel.querySelector('button').onclick=()=>{bookPanel.style.display='none';switching=false;};
function interiorFree(x,z){return (interior?.userData.kind==='temple'?Math.abs(x)<interior.userData.halfW&&Math.abs(z)<interior.userData.halfD:interior?.userData.kind==='forge'?Math.abs(x)<28.5&&Math.abs(z)<28.5:Math.hypot(x,z)<(interior?.userData.kind==='eclipse'?29:19.1))&&!interiorObstacles.some(([a,b,r,w,d])=>w!==undefined?Math.abs(x-a)<w+.4&&Math.abs(z-b)<d+.4:Math.hypot(x-a,z-b)<r+.4);}
// Seamless procedural stone atlas, world-aligned UVs on the existing floor slabs.
function interiorFloor(room,marble){
 const n=1024,c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),r=rng(marble?5911:5912);
 ctx.scale(2,2);ctx.fillStyle=marble?'#81796e':'#29262a';ctx.fillRect(0,0,512,512);
 for(let j=0;j<4;j++)for(let i=-1;i<4;i++){
  const x=i*128+(marble?0:(j%2)*64),y=j*128,v=r();
  const base=marble?174+v*43:64+v*31;
  ctx.fillStyle=`rgb(${base+8},${base+2},${base-5})`;ctx.fillRect(x+2,y+2,124,124);
  ctx.save();ctx.beginPath();ctx.rect(x+3,y+3,122,122);ctx.clip();
  for(let k=0;k<850;k++){const a=r()*128,b=r()*128;ctx.fillStyle=r()<.5?'rgba(0,0,0,.09)':'rgba(255,255,255,.10)';ctx.fillRect(x+a,y+b,1+r()*3,1+r()*2);}
  for(let k=0;k<(marble?7:3);k++){const a=r()*128,b=r()*128;ctx.beginPath();ctx.moveTo(x+a,y+b);for(let t=1;t<=12;t++)ctx.lineTo(x+a+t*12,y+b+t*(marble?5:2)+Math.sin(t*.8+k)*9+(r()-.5)*5);ctx.strokeStyle=marble?'rgba(99,85,75,.20)':'rgba(20,17,18,.35)';ctx.lineWidth=marble?1+r()*2:1;ctx.stroke();}
  ctx.restore();ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(x+2,y+2,124,2);ctx.fillRect(x+2,y+2,2,124);ctx.fillStyle='rgba(0,0,0,.23)';ctx.fillRect(x+2,y+124,124,2);ctx.fillRect(x+124,y+2,2,124);
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 (room.userData.floorTextures??=[]).push(tex);
 return pbrSurface(new THREE.MeshStandardMaterial({map:tex,roughness:1}),marble?1.5:2.8,marble?.30:.76,0,room.userData.floorTextures);
}
function floorSlab(room,material,x,z,w,d,circular=false){
 const g=circular?new THREE.CircleGeometry(w/2,96):new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+x)/8,(p.getZ(i)+z)/8);uv.needsUpdate=true;const m=new THREE.Mesh(g,material);m.position.set(x,circular?-.018:.002,z);room.add(m);(room.userData.reflectFloors??=[]).push(m);
}
function buildLibrary(){
 const room=new THREE.Scene();room.background=new THREE.Color(0x17131c);room.fog=new THREE.Fog(0x17131c,90,180);interiorObstacles.length=0;
 const gold=polishMetal(new THREE.MeshStandardMaterial({color:0xd7a640,metalness:.78,roughness:.29,envMap:cinematicProbe?.texture||null}));
 const ivory=new THREE.MeshStandardMaterial({color:0xd7c9ac,roughness:.64});const dark=new THREE.MeshStandardMaterial({color:0x35251e,roughness:.8});const blue=new THREE.MeshStandardMaterial({color:0x24365b,roughness:.5});const glow=new THREE.MeshStandardMaterial({color:0xffd78a,emissive:0xffb84c,emissiveIntensity:1.8});
 const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,20),sphere=new THREE.SphereGeometry(1,20,12),ring=new THREE.TorusGeometry(1,.025,8,96);
 const batches=new Map();function put(g,m,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){const k=g.uuid+m.uuid;let b=batches.get(k);if(!b)batches.set(k,b={g,m,matrices:[]});const o=new THREE.Object3D();o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);o.updateMatrix();b.matrices.push(o.matrix.clone());}
 const B=(m,x,y,z,w,h,d,a=0)=>put(box,m,x,y,z,w,h,d,a);const C=(m,x,y,z,w,h)=>put(cyl,m,x,y,z,w,h,w);const R=(m,r,y)=>put(ring,m,0,y,0,r,r,r,0,Math.PI/2);
 C(ivory,0,-.24,0,40,.4);floorSlab(room,interiorFloor(room,true),0,0,40,40,true);C(blue,0,-.035,0,13,.025);const blueFloor=interiorFloor(room,true);blueFloor.color.set(0x526b99);const centerGeo=new THREE.CircleGeometry(6.5,96);centerGeo.rotateX(-Math.PI/2);const cp=centerGeo.attributes.position,cu=centerGeo.attributes.uv;for(let i=0;i<cp.count;i++)cu.setXY(i,cp.getX(i)/8,cp.getZ(i)/8);const centerMesh=new THREE.Mesh(centerGeo,blueFloor);centerMesh.position.y=.003;room.add(centerMesh);room.userData.reflectFloors.push(centerMesh);for(const r of [3,6.6,10,15,19])R(gold,r,.035);
 const wallMat=interiorFloor(room,true);wallMat.color.set(0xd7c9ac);
 const colors=[0x763c35,0x234b45,0x263c70,0x95703d,0x55416e,0x7d694c].map(color=>new THREE.MeshStandardMaterial({color,roughness:.8}));
 for(let i=0;i<24;i++){const a=i*Math.PI/12,x=Math.sin(a)*19.5,z=Math.cos(a)*19.5;B(wallMat,x,6,z,5.2,12,.85,a);for(const y of [.35,8.9,11.6])B(gold,x,y,z,5.25,.18,1,a);
 if(i===0){B(dark,0,3,19.0,4.2,6,.25);B(gold,0,6.1,18.8,4.6,.25,.4);continue;}
 const sx=Math.sin(a)*18,sz=Math.cos(a)*18;B(dark,sx,4,sz,4.3,8,.6,a);for(let j=0;j<7;j++){const y=.6+j*1.05;B(gold,sx,y,sz,4.4,.12,1.1,a);for(let k=0;k<13;k++){const u=(k-6)*.30,h=.58+.25*Math.sin(k*4+j*7+i)**2;B(colors[(i+j+k)%6],sx+Math.cos(a)*u-Math.sin(a)*.42,y+.08+h/2,sz-Math.sin(a)*u-Math.cos(a)*.42,.24,h,.36,a);}}}
 for(let i=0;i<12;i++){const a=(i+.5)*Math.PI/6,x=Math.sin(a)*14,z=Math.cos(a)*14;C(gold,x,.25,z,1.9,.5);C(ivory,x,5.8,z,1.25,10.8);for(const y of [.65,5.6,11.1])C(gold,x,y,z,1.5,.18);C(gold,x,11.5,z,1.9,.6);interiorObstacles.push([x,z,.95]);}
 const dome=new THREE.SphereGeometry(1,48,20,0,Math.PI*2,0,Math.PI/2);const ceiling=new THREE.MeshStandardMaterial({color:0x233252,side:THREE.BackSide,roughness:.8});put(dome,ceiling,0,12,0,20,8,20);for(let i=0;i<16;i++){const a=i*Math.PI/8;for(let j=0;j<16;j++){const t=(j+.5)*Math.PI/32;put(sphere,gold,Math.sin(a)*19.8*Math.cos(t),12+7.9*Math.sin(t),Math.cos(a)*19.8*Math.cos(t),.13,.13,.13);}}
 // Sculpted guardians face the central book; all components share instance batches.
 const robeGeo=new THREE.CylinderGeometry(.36,.76,1,24),foldGeo=new THREE.CylinderGeometry(.055,.11,1,8);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3,x=Math.sin(a)*10.8,z=Math.cos(a)*10.8,f=a+Math.PI;
  C(ivory,x,.35,z,2.1,.7);C(gold,x,.76,z,2.2,.15);
  const P=(g,u,y,v,sx,sy,sz,rx=0,rz=0)=>put(g,gold,x+Math.cos(f)*u+Math.sin(f)*v,y,z-Math.sin(f)*u+Math.cos(f)*v,sx,sy,sz,f,rx,rz);
  const E=(u,y,v,sx,sy,sz,rx=0,rz=0)=>P(sphere,u,y,v,sx,sy,sz,rx,rz);
  P(robeGeo,0,1.67,0,1,1.72,.69);E(0,2.65,0,.49,.68,.30);
  for(let j=0;j<9;j++){const t=j*Math.PI*2/9;P(foldGeo,.52*Math.sin(t),1.62,.36*Math.cos(t),1,1.42,1,0,-.12*Math.sin(t));}
  for(const k of [-1,1]){E(k*.24,.94,.20,.18,.12,.32);E(k*.43,2.94,0,.24,.26,.27);}
  E(0,3.16,0,.15,.23,.15);E(0,3.48,0,.29,.36,.27);E(0,3.43,.16,.23,.27,.15);E(0,3.45,.30,.065,.105,.09);
  for(const k of [-1,1]){E(k*.13,3.48,.225,.085,.04,.07);E(k*.28,3.47,0,.055,.11,.075);E(k*.12,3.56,.22,.105,.04,.06);}
  E(0,3.32,.22,.12,.045,.075);E(0,3.70,-.025,.30,.15,.27);
  if(i%2===0)E(0,3.21,.19,.19,.23,.13);else{P(robeGeo,0,3.67,-.04,.48,.32,.48);}
  for(const k of [-1,1]){const raised=(i%3===1&&k===1);E(k*.53,2.65,0,.15,.39,.16,0,k*.22);E(k*.61,raised?2.94:2.30,.22,.13,.33,.15,raised?-1.1:-.55,k*.13);E(k*.61,raised?3.16:2.12,.37,.105,.15,.10);}
  if(i%3===0){P(box,0,2.26,.46,.72,.12,.46,-.35);}
  if(i%3===1){P(cyl,.67,2.12,.40,.09,2.55,.09);E(.67,3.45,.40,.16,.22,.16);}
  if(i%3===2){E(0,2.38,.43,.24,.24,.24);}
  interiorObstacles.push([x,z,1.1]);
 }
 for(const x of [-8,8])for(const z of [-5,5]){B(dark,x,.82,z,3.8,.22,1.6);for(const dx of [-1.5,1.5])for(const dz of [-.55,.55])B(gold,x+dx,.4,z+dz,.18,.8,.18);for(let j=0;j<3;j++)B(colors[j],x+j*.6-.6,1.02,z,.48,.15,.7);interiorObstacles.push([x,z,2]);}
 C(gold,0,.18,0,3.8,.36);C(ivory,0,.85,0,1.6,1.3);B(gold,0,1.58,0,2.6,.22,1.8);for(const k of [-1,1]){put(box,dark,k*.58,1.79,0,1.2,.13,1.5,0,0,k*.13);put(box,ivory,k*.58,1.9,0,1.1,.1,1.38,0,0,k*.13);for(let j=0;j<7;j++)B(gold,k*.58,1.98,-.5+j*.15,.72,.012,.022);}interiorObstacles.push([0,0,1.9]);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.sin(a)*6.5,z=Math.cos(a)*6.5;C(gold,x,.55,z,.3,1.1);put(sphere,glow,x,1.35,z,.18,.28,.18);}
 for(const {g,m,matrices} of batches.values()){const o=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((v,i)=>o.setMatrixAt(i,v));o.instanceMatrix.needsUpdate=true;room.add(o);}
 room.add(new THREE.HemisphereLight(0xffe6b8,0x6c688c,2.1));const light=new THREE.DirectionalLight(0xffd99b,2.4);light.position.set(4,18,7);room.add(light);const fill=new THREE.DirectionalLight(0xb4c9ff,.9);fill.position.set(-8,9,-7);room.add(fill);return room;
}
function buildForge(){
 const room=new THREE.Scene();room.userData.kind='forge';room.background=new THREE.Color(0x211516);room.fog=new THREE.Fog(0x211516,95,180);interiorObstacles.length=0;
 const M=(color,metalness=0,roughness=.8)=>polishMetal(new THREE.MeshStandardMaterial({color,metalness,roughness,envMap:metalness?cinematicProbe?.texture||null:null}));
 const stone=M(0x514348),dark=M(0x29252b),trim=M(0x9a7550,.45,.42),gold=M(0xd6a448,.75,.32),steel=M(0x9ca7b4,.7,.35),wood=M(0x493126),lava=new THREE.MeshStandardMaterial({color:0xff7222,emissive:0xff3500,emissiveIntensity:2.2}),hot=new THREE.MeshStandardMaterial({color:0xffcf65,emissive:0xff7b15,emissiveIntensity:2.6});room.userData.lava=lava;
 const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,20),cone=new THREE.ConeGeometry(.5,1,8),ball=new THREE.SphereGeometry(1,12,8),batches=new Map(),obj=new THREE.Object3D();
 function P(g,m,x,y,z,w,h,d,ry=0,rz=0){const key=g.uuid+m.uuid;let b=batches.get(key);if(!b)batches.set(key,b={g,m,matrices:[]});obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,ry,rz);obj.updateMatrix();b.matrices.push(obj.matrix.clone());}
 const B=(m,x,y,z,w,h,d,a=0,r=0)=>P(box,m,x,y,z,w,h,d,a,r),C=(m,x,y,z,w,h)=>P(cyl,m,x,y,z,w,h,w),solid=(x,z,w,d)=>interiorObstacles.push([x,z,0,w/2,d/2]);
 // Four slabs leave an actual opening in the floor, 12 x 9 metres.
 const wallMat=interiorFloor(room,false);const panelMat=wallMat.clone();panelMat.color.set(0xc9b9ad);
 const floorMat=interiorFloor(room,false);for(const k of [-1,1]){B(stone,k*18,-.32,0,24,.6,60);B(stone,0,-.32,k*17.25,12,.6,25.5);floorSlab(room,floorMat,k*18,0,24,60);floorSlab(room,floorMat,0,k*17.25,12,25.5);}
 B(lava,0,-1.05,0,12,.18,9);for(const k of [-1,1]){B(dark,k*6,-.5,0,.65,1.8,9.8);B(dark,0,-.5,k*4.5,12,1.8,.65);B(stone,k*6,.32,0,.8,.64,9.8);B(stone,0,.32,k*4.5,12,.64,.8);B(trim,k*6,.68,0,.88,.12,9.8);B(trim,0,.68,k*4.5,12,.12,.88);}
 solid(0,0,12.9,9.9);for(let i=0;i<45;i++){const x=5.6*Math.sin(i*17.3),z=4.1*Math.cos(i*9.7);B(hot,x,-.945,z,.3+.65*Math.sin(i)**2,.015,.08,i*.9);}
 // Monumental stone chamber, recessed panels and ribbed ceiling.
 for(const k of [-1,1]){for(let t=-25;t<=25;t+=10){B(wallMat,k*30,8,t,1,16,10);B(wallMat,t,8,k*30,10,16,1);}for(let j=-24;j<=24;j+=8){for(const y of [1,7,14]){B(trim,k*29.35,y,j,.25,.18,7.6);B(trim,j,y,k*29.35,7.6,.18,.25);}B(panelMat,k*29.1,7.5,j,.6,13,6.8);B(panelMat,j,7.5,k*29.1,6.8,13,.6);}}
 B(dark,0,16.5,0,61,1,61);for(let j=-24;j<=24;j+=8){B(stone,0,15.7,j,59,.7,.8);B(trim,0,15.3,j,59,.12,.35);}
 for(const k of [-1,1])for(const z of [-21,-7,7,21]){const x=k*22;C(stone,x,.4,z,2.8,.8);C(stone,x,7.8,z,1.9,14);for(const y of [.9,4.8,10.2,14.7])C(trim,x,y,z,2.15,.25);C(stone,x,15,z,2.8,.65);solid(x,z,2.8,2.8);}
 // Workbenches, anvils, ingots, hammers and racks.
 for(const k of [-1,1])for(let i=0;i<4;i++){const x=k*14,z=-18+i*12;B(stone,x,.55,z,4.8,1.1,2.5);B(steel,x,1.15,z,5,.22,2.7);solid(x,z,5,2.7);B(dark,x,1.48,z,1.25,.45,.85);B(steel,x,1.82,z,2.1,.3,.8);P(cone,steel,x+.95,1.82,z,.65,.7,.65,0,-Math.PI/2);for(let j=0;j<4;j++)B(j%2?gold:steel,x-1.8+j*.32,1.36,z+.8,.27,.18,.45);B(wood,x+1.5,1.35,z-.65,.85,.1,.12,.3);B(steel,x+1.85,1.45,z-.65,.35,.28,.4);}
 for(const k of [-1,1])for(const z of [-15,0,15]){const x=k*27;B(wood,x,2,z,.5,4,5);for(let j=0;j<5;j++){const zz=z-1.8+j*.9;B(steel,x-k*.4,2.3,zz,.18,2.3,.26);B(gold,x-k*.4,1.5,zz,.35,.18,.65);B(wood,x-k*.4,1.12,zz,.17,.6,.17);}solid(x,z,1.3,5);}
 // Furnaces with glowing mouths, metal chimneys and gold insignia.
 for(const x of [-16,0,16]){B(stone,x,2.5,-25,6,5,4);B(dark,x,1.7,-22.94,3.8,2.5,.16);B(hot,x,1.2,-22.83,3.2,1.1,.12);for(const k of [-1,1])B(trim,x+k*2.15,2.1,-22.7,.45,3.5,.55);B(trim,x,3.85,-22.7,4.8,.45,.6);C(dark,x,9,-25,2.6,8);solid(x,-25,6,4);}
 for(const k of [-1,1]){const x=k*8;C(stone,x,.45,-18,3.5,.9);B(gold,x,4,-18,.65,6,.65);B(gold,x,6.7,-18,4,1.5,1.2);solid(x,-18,3.5,3.5);}
 for(const k of [-1,1])for(const z of [-12,0,12]){C(dark,k*9,.6,z,.5,1.2);C(trim,k*9,1.25,z,1.2,.25);P(ball,hot,k*9,1.65,z,.38,.48,.38);solid(k*9,z,1.2,1.2);}
 B(dark,0,4,29.1,10,8,.45);for(const k of [-1,1]){B(trim,k*5.1,4,28.8,.5,8,.5);B(gold,k*.6,3.8,28.8,.22,.7,.3);}B(trim,0,8.1,28.8,11,.45,.6);
 for(const {g,m,matrices} of batches.values()){const o=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((v,i)=>o.setMatrixAt(i,v));o.instanceMatrix.needsUpdate=true;room.add(o);}
 room.add(new THREE.HemisphereLight(0xffc79b,0x62515f,1.7));const key=new THREE.DirectionalLight(0xffb477,2.1);key.position.set(5,15,8);room.add(key);const fill=new THREE.DirectionalLight(0xaab7dd,.65);fill.position.set(-8,10,-7);room.add(fill);const fire=new THREE.PointLight(0xff671e,95,23,2);fire.position.set(0,2,0);room.add(fire);return room;
}
const templeNames=['Origem','Tempo','Sangue','Guerra','Silêncio','Magia','Celestial','Luz','Vida','Eternidade'];
function buildTemple(v){
 const room=new THREE.Scene(),W=24+(v%3)*2,D=31+(v%2)*3,H=12+(v%3)*.65;
 room.userData={kind:'temple',v,halfW:W/2-.8,halfD:D/2-.8};interiorObstacles.length=0;
 const colors=[0x527a43,0xbda66b,0xa32136,0x963d29,0x9ba7b5,0x8050d5,0x435ba3,0xffd98b,0x39a86b,0xc58e47],c=colors[v];
 room.background=new THREE.Color(0x18151b);room.fog=new THREE.Fog(0x18151b,65,120);
 const M=(color,metalness=0,roughness=.7)=>polishMetal(new THREE.MeshStandardMaterial({color,metalness,roughness,envMap:metalness?cinematicProbe?.texture||null:null}));
 const gold=M(v===4?0xb8c6d4:0xd8aa4b,.84,.23),stone=M([0x77796b,0xb8a98b,0x3b3038,0x51403a,0x838995,0x625774,0x646b90,0xe4d6b7,0x536e53,0xb99865][v]),dark=M(0x29232b),accent=M(c,.25),glow=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.4});
 const floor=interiorFloor(room,[1,4,6,7,9].includes(v)),wall=floor.clone();wall.color.copy(stone.color).lerp(new THREE.Color(0xffffff),.25);wall.bumpScale=.09;wall.roughness=.83;floor.color.copy(stone.color).lerp(new THREE.Color(0xffffff),.4);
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
 const doorMat=interiorFloor(room,false);doorMat.color.set(0x795339);B(doorMat,0,2.5,D/2-.42,4.4,5,.28);for(const k of [-1,1]){B(gold,k*2.3,2.5,D/2-.65,.24,5,.35);B(gold,k*.3,2.1,D/2-.65,.15,.55,.2);}B(gold,0,5.1,D/2-.65,4.8,.25,.35);
 for(const {g,m,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;room.add(mesh);}
 room.add(new THREE.HemisphereLight(0xffead0,0x69617b,1.65));const key=new THREE.DirectionalLight(0xffe2b5,1.7);key.position.set(4,9,6);room.add(key);const fill=new THREE.DirectionalLight(c,.75);fill.position.set(-4,6,-5);room.add(fill);return room;
}

let EclipseReflector=null;
function buildEclipse(){
 const room=new THREE.Scene();room.userData.kind='eclipse';room.background=new THREE.Color(0x100b13);room.fog=new THREE.Fog(0x100b13,75,145);interiorObstacles.length=0;
 const gold=polishMetal(new THREE.MeshStandardMaterial({color:0xd4a64d,metalness:.85,roughness:.27,envMap:cinematicProbe?.texture||null}));
 const owned=room.userData.floorTextures=[];
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d'),random=rng(6601);
 ctx.fillStyle='#24212a';ctx.fillRect(0,0,1024,1024);
 for(let i=0;i<18000;i++){const x=random()*1024,y=random()*1024;ctx.fillStyle=random()<.5?'rgba(120,112,130,.045)':'rgba(0,0,0,.07)';ctx.fillRect(x,y,2+random()*8,1+random()*4);}
 for(let i=0;i<45;i++){let x=random()*1024,y=random()*1024;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<70;j++){x+=9+random()*9;y+=Math.sin(j*.19+i)*9+(random()-.5)*15;ctx.lineTo(x,y);}ctx.strokeStyle=i%4===0?'rgba(181,134,67,.58)':'rgba(122,111,135,.24)';ctx.lineWidth=.6+random()*2.8;ctx.stroke();}
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());owned.push(tex);
 const black=pbrSurface(new THREE.MeshStandardMaterial({map:tex,color:0xc4b8cb,envMap:cinematicProbe?.texture||null}),.65,.27,0,owned);black.envMapIntensity=.65;
 const wall=black.clone();wall.roughness=1;wall.roughnessMap=null;wall.roughness=.76;wall.normalScale.set(1.7,1.7);const red=new THREE.MeshStandardMaterial({color:0x771a23,emissive:0x5a0b10,emissiveIntensity:.65});
 const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,32),sphere=new THREE.SphereGeometry(1,32,20),ring=new THREE.TorusGeometry(1,.025,8,96),batches=new Map();
 function P(g,m,x,y,z,w,h,d,ry=0,rx=0){const k=g.uuid+m.uuid;let b=batches.get(k);if(!b)batches.set(k,b={g,m,matrices:[]});const o=new THREE.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,0);o.updateMatrix();b.matrices.push(o.matrix.clone());}
 const B=(m,x,y,z,w,h,d,a=0)=>P(box,m,x,y,z,w,h,d,a),C=(m,x,y,z,w,h)=>P(cyl,m,x,y,z,w,h,w),R=(m,r,y)=>P(ring,m,0,y,0,r,r,r,0,Math.PI/2);
 C(wall,0,-.28,0,62,.5);floorSlab(room,black,0,0,62,62,true);const inlay=new THREE.RingGeometry(.994,1.006,128);for(const r of [5,10,18,24,29])P(inlay,gold,0,.018,0,r,r,1,0,-Math.PI/2);
 const petal=new THREE.TorusGeometry(1,.018,6,40);for(let i=0;i<24;i++){const a=i*Math.PI/12;P(petal,gold,Math.sin(a)*14,.019,Math.cos(a)*14,1.25,3.5,1,a,-Math.PI/2);}
 for(let i=0;i<48;i++){const a=i*Math.PI/24;B(gold,Math.sin(a)*26,.018,Math.cos(a)*26,.055,.012,3.5,a);}

 for(let i=0;i<40;i++){const a=i*Math.PI/20,x=Math.sin(a)*30,z=Math.cos(a)*30;B(wall,x,12,z,4.8,24,1,a);for(const y of [.35,8,16,23.5])B(gold,x,y,z,4.8,.16,1.2,a);if(i%2===0){const px=Math.sin(a)*23,pz=Math.cos(a)*23;C(gold,px,.4,pz,3,.8);C(wall,px,11.8,pz,1.8,22);for(const y of [1,8,15,22.7])C(gold,px,y,pz,2.2,.25);C(gold,px,23.2,pz,3,.8);interiorObstacles.push([px,pz,1.5]);}}
 const dome=new THREE.Mesh(new THREE.SphereGeometry(30,48,24,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x1c1424,side:THREE.BackSide,roughness:.65}));dome.scale.y=.4;dome.position.y=24;room.add(dome);for(const r of [12,20,28])R(gold,r,24+12*Math.sqrt(1-r*r/900)-.15);
 P(sphere,red,0,34,0,5,.25,5);P(sphere,wall,0,33.7,0,4.4,.2,4.4);R(gold,5.2,33.5);
 B(wall,0,4,29,7,8,.5);for(const k of [-1,1])B(gold,k*3.5,4,28.7,.3,8,.4);B(gold,0,8.2,28.7,7.5,.35,.4);
 // Ground-level throne dais with decorative steps and collision.
 for(let j=0;j<3;j++)B(wall,0,.15+j*.3,-17,12-j*2,.3,8-j*1.4);B(gold,0,1.5,-18,4,.5,3);B(wall,0,4,-19,4,5,.8);B(gold,0,6.6,-19,4.5,.5,1);for(const k of [-1,1]){B(gold,k*1.9,2.3,-18,.45,1.5,2);C(gold,k*6,.65,-17,2.5,1.3);P(sphere,red,k*6,2,-17,.65,.9,.65);interiorObstacles.push([k*6,-17,1.3]);}interiorObstacles.push([0,-17,0,6,4]);
 for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4,x=Math.sin(a)*27,z=Math.cos(a)*27;C(wall,x,.65,z,2.8,1.3);C(gold,x,1.4,z,2.4,.25);
 const robe=new THREE.LatheGeometry([new THREE.Vector2(.65,0),new THREE.Vector2(.61,.15),new THREE.Vector2(.42,.9),new THREE.Vector2(.36,1.45),new THREE.Vector2(.58,1.85),new THREE.Vector2(.48,2.15),new THREE.Vector2(.19,2.35),new THREE.Vector2(0,2.38)],24);
 P(robe,gold,x,1.55,z,1,1,1,a);P(sphere,gold,x,4.12,z,.31,.43,.29,a);for(const k of [-1,1]){P(sphere,gold,x+Math.cos(a)*k*.48,3.15,z-Math.sin(a)*k*.48,.23,.76,.24,a);P(sphere,gold,x+Math.cos(a)*k*.48,2.48,z-Math.sin(a)*k*.48,.15,.23,.16,a);}
 interiorObstacles.push([x,z,1.4]);}
 // Layered capitals, fluting, wall relief and radial ceiling ribs.
 const trim=new THREE.MeshStandardMaterial({color:0x68503b,metalness:.65,roughness:.46,envMap:cinematicProbe?.texture||null});
 const arch=new THREE.TorusGeometry(1,.055,8,32,Math.PI);
 for(let i=0;i<40;i++){const a=i*Math.PI/20,sn=Math.sin(a),cs=Math.cos(a);if(i!==0){B(trim,sn*29.35,12,cs*29.35,3.65,15,.18,a);B(wall,sn*29.19,12,cs*29.19,3.25,14.5,.22,a);P(arch,gold,sn*29.02,17,cs*29.02,1.55,2.6,1,a);for(const u of [-1.65,1.65])B(gold,sn*29.03+cs*u,11,cs*29.03-sn*u,.085,12,.12,a);}
 if(i%2===0){const x=sn*23,z=cs*23;for(let j=0;j<12;j++){const q=j*Math.PI/6;C(trim,x+.86*Math.sin(q),11.8,z+.86*Math.cos(q),.13,20.8);}for(const y of [.85,1.12,22.1,22.4,23.65])C(trim,x,y,z,2.55,.18);}
 if(i%2===0)for(let j=0;j<12;j++){const q=(j+.5)*Math.PI/24,r=29*Math.cos(q),y=24+12*Math.sin(q);P(sphere,trim,sn*r,y,cs*r,.18,.18,.18);}
 }
 // Sculpted capitals and deep framed wall panels.
 const leaf=new THREE.SphereGeometry(1,12,10),bead=new THREE.SphereGeometry(1,10,8);
 const velvet=new THREE.MeshStandardMaterial({color:0x410d19,roughness:.88});
 for(let i=0;i<20;i++){const a=i*Math.PI/10,x=Math.sin(a)*23,z=Math.cos(a)*23;
 for(const y of [.95,22.45,23.1]){C(wall,x,y,z,2.65,.24);C(gold,x,y+.13,z,2.75,.09);}
 for(let j=0;j<12;j++){const q=j*Math.PI/6,dx=Math.sin(q),dz=Math.cos(q);P(leaf,gold,x+dx*1.04,22.85,z+dz*1.04,.22,.62,.13,q);P(bead,trim,x+dx*1.32,23.25,z+dz*1.32,.13,.13,.13);P(leaf,trim,x+dx*1.05,1.3,z+dz*1.05,.19,.43,.12,q);}}
 for(let i=1;i<40;i++){const a=i*Math.PI/20,sn=Math.sin(a),cs=Math.cos(a);const at=(m,u,y,r,w,h,d)=>B(m,sn*r+cs*u,y,cs*r-sn*u,w,h,d,a);
 for(const k of [-1,1]){at(wall,k*1.7,11,28.85,.26,12,.65);at(gold,k*1.7,11,28.48,.065,12,.1);}
 at(wall,0,4.8,28.85,3.6,.35,.85);at(trim,0,5.03,28.72,3.5,.12,.8);
 P(arch,trim,sn*28.72,17,cs*28.72,1.7,2.75,2,a);
 for(let j=0;j<5;j++){const y=7+j*1.55;P(leaf,trim,sn*28.95,y,cs*28.95,.32,.55,.12,a);for(const k of [-1,1])P(leaf,gold,sn*28.9+cs*k*.47,y,cs*28.9-sn*k*.47,.13,.34,.08,a);}}
 // Ceremonial throne: tall upholstered back, carved crest and front steps.
 B(velvet,0,4.4,-18.48,3.15,4.6,.24);B(velvet,0,1.83,-17.85,3.3,.23,2.5);
 for(const k of [-1,1]){C(wall,k*2.1,4.5,-19, .7,6.5);C(gold,k*2.1,7.85,-19,.95,.3);P(leaf,gold,k*2.1,8.4,-19,.42,.65,.42);for(let j=0;j<6;j++)P(bead,gold,k*1.7,2.5+j*.68,-18.27,.10,.10,.10);}
 P(arch,gold,0,6.8,-18.4,2.05,1.8,1);P(sphere,red,0,7.8,-18.5,.6,.7,.25);for(let j=0;j<3;j++){B(wall,0,.10+j*.10,-12.5-j*.48,7-j*.4,.2+j*.2,.48);B(gold,0,.20+j*.20,-12.27-j*.48,7-j*.4,.045,.07);}
 interiorObstacles.push([0,-12.95,0,3.5,.75]);
 // Static contact shading baked into a small radial decal, no extra shadow pass.
 const ac=document.createElement('canvas');ac.width=ac.height=128;const ax=ac.getContext('2d'),grad=ax.createRadialGradient(64,64,8,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.78)');grad.addColorStop(.45,'rgba(0,0,0,.42)');grad.addColorStop(1,'rgba(0,0,0,0)');ax.fillStyle=grad;ax.fillRect(0,0,128,128);const aoTex=new THREE.CanvasTexture(ac);owned.push(aoTex);const aoMat=new THREE.MeshBasicMaterial({map:aoTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});const aoGeo=new THREE.PlaneGeometry(1,1);for(const [x,z,r,w,d] of interiorObstacles)P(aoGeo,aoMat,x,.012,z,w?2*w+3:2*r+3,d?2*d+3:2*r+3,1,0,-Math.PI/2);
 for(const {g,m,matrices} of batches.values()){const mesh=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((v,i)=>mesh.setMatrixAt(i,v));if(m===aoMat)mesh.renderOrder=3;room.add(mesh);}
 room.add(new THREE.HemisphereLight(0xffd8a0,0x5a284b,.85));const key=new THREE.DirectionalLight(0xffd6a0,2);key.position.set(8,20,10);room.add(key);const fill=new THREE.DirectionalLight(0xe83b39,.8);fill.position.set(-8,15,-12);room.add(fill);
 // Local warm pools and reflected fill; static lights, no shadow maps.
 for(const [x,z,color] of [[-13,-12,0xffb85b],[13,-12,0xffb85b],[0,17,0xe34b38]]){const light=new THREE.PointLight(color,210,32,2);light.position.set(x,6,z);room.add(light);}
 // Soft additive atmospheric cones, a stylized approximation to volumetric scattering.
 const beamGeo=new THREE.ConeGeometry(2.7,16,24,1,true);const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{},vertexShader:`varying vec2 v;varying vec3 n,p;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}`,fragmentShader:`varying vec2 v;varying vec3 n,p;void main(){float a=sin(v.y*3.14159)*.035*pow(abs(dot(normalize(n),normalize(-p))),1.5);gl_FragColor=vec4(1.,.48,.16,a);}`});
 for(const x of [-12,12]){const beam=new THREE.Mesh(beamGeo,beamMat);beam.position.set(x,12,-10);room.add(beam);}
 // Optional planar mirror: local addon, loaded only for the palace.
 if(EclipseReflector){const geo=new THREE.CircleGeometry(30.8,96);const mirror=new EclipseReflector(geo,{textureWidth:384,textureHeight:384,color:0xffffff,clipBias:.003});mirror.rotation.x=-Math.PI/2;mirror.position.y=-.008;mirror.material.transparent=true;mirror.material.depthWrite=false;mirror.material.fragmentShader=mirror.material.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );','gl_FragColor = vec4( base.rgb, 0.23 );');mirror.renderOrder=2;room.add(mirror);room.userData.eclipseMirror=mirror;}
 return room;
}

// Shared interior finish; no changes to the exterior scene or palace.
function enhanceInterior(room){
 const kind=room.userData.kind||'library',forgeRoom=kind==='forge',temple=kind==='temple';
 const tint=forgeRoom?0xffa052:temple?[0x9dbb75,0xffd58e,0xe75b63,0xd28b62,0xc1cde8,0xad8aff,0x9ebaff,0xffe5a1,0x7cdb9a,0xffcc87][room.userData.v]:0xffe0a5;
 const owned=room.userData.floorTextures??=[];
 const floors=room.userData.reflectFloors||[];
 // A single coplanar reflector mesh, with the forge pool excluded.
 if(EclipseReflector&&floors.length){
  const positions=[],uvs=[];
  for(const f of floors){const g=f.geometry.index?f.geometry.toNonIndexed():f.geometry.clone();const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){positions.push(p.getX(i)+f.position.x,-p.getZ(i)-f.position.z,0);uvs.push(u.getX(i),u.getY(i));}g.dispose();}
  // Library central blue disc overlaps the main floor: use the main disc only.
  if(kind==='library'){const p=floors[0].geometry;const count=p.index?p.index.count:p.attributes.position.count;positions.length=count*3;uvs.length=count*2;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.computeVertexNormals();
  const mirror=new EclipseReflector(geo,{textureWidth:384,textureHeight:384,color:0xffffff,clipBias:.003});mirror.rotation.x=-Math.PI/2;mirror.position.y=.009;mirror.material.transparent=true;mirror.material.depthWrite=false;mirror.material.fragmentShader=mirror.material.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`gl_FragColor = vec4( base.rgb, ${forgeRoom?'0.08':temple?'0.16':'0.23'} );`);mirror.renderOrder=2;room.add(mirror);room.userData.eclipseMirror=mirror;
 }
 const ac=document.createElement('canvas');ac.width=ac.height=128;const ctx=ac.getContext('2d'),grad=ctx.createRadialGradient(64,64,8,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.65)');grad.addColorStop(.45,'rgba(0,0,0,.35)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);const tex=new THREE.CanvasTexture(ac);owned.push(tex);
 const ao=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),interiorObstacles.length),obj=new THREE.Object3D();interiorObstacles.forEach(([x,z,r,w,d],i)=>{obj.position.set(x,.014,z);obj.rotation.set(-Math.PI/2,0,0);obj.scale.set(2*(w??r)+2,2*(d??r)+2,1);obj.updateMatrix();ao.setMatrixAt(i,obj.matrix);});ao.renderOrder=3;room.add(ao);
 const x=forgeRoom?18:temple?7:10,z=forgeRoom?12:temple?7:8;
 for(const k of [-1,1]){const light=new THREE.PointLight(tint,forgeRoom?95:75,forgeRoom?28:22,2);light.position.set(k*x,4,-z);room.add(light);}
 const beamGeo=new THREE.ConeGeometry(1.8,temple?9:12,24,1,true),beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{tint:{value:new THREE.Color(tint)}},vertexShader:`varying vec2 v;varying vec3 n,p;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}`,fragmentShader:`uniform vec3 tint;varying vec2 v;varying vec3 n,p;void main(){float a=sin(v.y*3.14159)*.025*pow(abs(dot(normalize(n),normalize(-p))),1.5);gl_FragColor=vec4(tint,a);}`});
 for(const k of [-1,1]){const beam=new THREE.Mesh(beamGeo,beamMat);beam.position.set(k*x,temple?6.5:8,-z);room.add(beam);}
 // Reuse the existing column locations for sculpted collars, without changing collisions.
 const columns=forgeRoom?[-22,22].flatMap(x=>[-21,-7,7,21].map(z=>[x,z,1.4,15])):temple?[-1,1].flatMap(k=>[-1,0,1].map(j=>[k*(room.userData.halfW-1),j*(room.userData.halfD+.8)*.64,.85,12+(room.userData.v%3)*.65-.25])):Array.from({length:12},(_,i)=>{const a=(i+.5)*Math.PI/6;return [Math.sin(a)*14,Math.cos(a)*14,.95,11.5];});
 const trim=new THREE.MeshStandardMaterial({color:forgeRoom?0x9a7550:temple&&room.userData.v===4?0xb8c6d4:0xd7a640,metalness:.72,roughness:.32,envMap:cinematicProbe?.texture||null});
 const collar=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.075,8,32),trim,columns.length*6);let idx=0;for(const [cx,cz,r,h] of columns)for(const y of [.16,.32,.58,h-.45,h-.25,h+.12]){obj.position.set(cx,y,cz);obj.rotation.set(-Math.PI/2,0,0);obj.scale.set(r,r,r);obj.updateMatrix();collar.setMatrixAt(idx++,obj.matrix);}room.add(collar);
}

function resetLibraryInput(){keys.clear();joy.set(0,0);target=null;pid=null;knob.style.transform='translate(-50%, -50%)';}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function changeLibrary(kind='library'){if(switching)return;switching=true;resetLibraryInput();entryButton.style.display='none';curtain.textContent=interior?'Retornando às Terras Ancestrais…':typeof kind==='number'?'Templo '+templeNames[kind]:kind==='forge'?'A Forja':kind==='eclipse'?'Palácio do Eclipse':'Biblioteca Sagrada';curtain.style.display='flex';await wait(30);curtain.style.opacity='1';await wait(480);
 try{if(!interior){if(!EclipseReflector){try{EclipseReflector=(await import('three/addons/objects/Reflector.js')).Reflector;}catch(e){console.warn('Eclipse: planar reflection unavailable',e);}}returnPosition=player.position.clone();returnRotation=player.rotation.y;const room=typeof kind==='number'?buildTemple(kind):kind==='forge'?buildForge():kind==='eclipse'?buildEclipse():buildLibrary();if(kind!=='eclipse')enhanceInterior(room);interior=room;room.add(player);player.position.set(0,0,typeof kind==='number'?room.userData.halfD-1.2:kind==='forge'?25:kind==='eclipse'?27:15.8);player.rotation.y=Math.PI;document.querySelector('#minimap').style.visibility='hidden';}else{const room=interior;scene.add(player);player.position.copy(returnPosition);player.rotation.y=returnRotation;interior=null;room.userData.eclipseMirror?.dispose();const geometries=new Set(),materials=new Set();room.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());room.userData.floorTextures?.forEach(t=>t.dispose());document.querySelector('#minimap').style.visibility='';}cameraController.update(.05);renderWorld(cameraController.activeCamera);}catch(e){console.error(e);notify('Falha na transição do interior');}finally{await wait(250);curtain.style.opacity='0';await wait(480);curtain.style.display='none';resetLibraryInput();clock.getDelta();switching=false;}}
function updateLibraryUI(){if(switching)return;const p=player.position,isForge=interior?.userData.kind==='forge',isTemple=interior?.userData.kind==='temple';const isEclipse=interior?.userData.kind==='eclipse';const enterEclipse=!interior&&villain&&Math.abs(p.x-villain.x)<3.5&&Math.abs(p.z-villain.z-28)<2.5;const read=interior&&!isForge&&!isTemple&&!isEclipse&&Math.hypot(p.x,p.z)<3.6;const exit=interior&&p.z>(isTemple?interior.userData.halfD-2.5:isForge?24:isEclipse?26:15)&&Math.abs(p.x)<3;const enter=!interior&&Math.abs(p.x-library.x)<3.2&&Math.abs(p.z-library.z-19)<4;const enterForge=!interior&&forge&&Math.abs(p.x-forge.x)<5&&Math.abs(p.z-forge.z-32)<3;const temple=!interior&&secretTemples.find(t=>Math.abs(p.x-t.x)<2.7&&Math.abs(p.z-t.z-(29+(t.variant%2)*3)/2-1.8)<2.3);entryButton.style.display=read||exit||enter||enterForge||enterEclipse||temple?'block':'none';entryButton.textContent=read?'Ler Livro da Eternidade':exit?(isTemple?'Sair do templo':isForge?'Sair da forja':isEclipse?'Sair do palácio':'Sair da biblioteca'):temple?'Entrar — Templo '+templeNames[temple.variant]:enterForge?'Entrar na forja':enterEclipse?'Entrar no Palácio do Eclipse':'Entrar na biblioteca';entryButton.onclick=read?()=>{resetLibraryInput();switching=true;bookPanel.style.display='block';}:()=>changeLibrary(temple?temple.variant:enterForge?'forge':enterEclipse?'eclipse':'library');}

function frame(){forgeLava.emissiveIntensity=2.1+.35*Math.sin(performance.now()*.003);islandMistTime.value=performance.now()*.001;const dt=Math.min(clock.getDelta(),.05);if(worldMap.open||switching)return;let x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);const dir=cameraController.movement(x,y,right,down);if(dir.lengthSq()>.001)target=null;else if(target&&!cameraController.thirdMode){dir.subVectors(target,player.position);dir.y=0;if(dir.length()<.5){target=null;dir.set(0,0,0);}}let moving=dir.lengthSq()>.001;if(moving){const oldX=player.position.x,oldZ=player.position.z;dir.normalize();const dx=dir.x*7*dt,dz=dir.z*7*dt;if(free(player.position.x+dx,player.position.z))player.position.x+=dx;if(free(player.position.x,player.position.z+dz))player.position.z+=dz;player.rotation.y=Math.atan2(dir.x,dir.z);moving=Math.hypot(player.position.x-oldX,player.position.z-oldZ)>.0001;if(moving)phase+=dt*11;}for(let i=0;i<2;i++){legs[i].rotation.x=moving?Math.sin(phase+i*Math.PI)*.55:0;arms[i].rotation.x=-legs[i].rotation.x*.7;}cape.rotation.x=moving?-.12+Math.sin(phase)*.045:Math.sin(performance.now()*.002)*.025;if(interior){if(interior.userData.lava)interior.userData.lava.emissiveIntensity=2.1+.35*Math.sin(performance.now()*.003);player.position.y=0;cameraController.update(dt);updateLibraryUI();renderWorld(cameraController.activeCamera);return;}updateLibraryUI();player.position.y=height(player.position.x,player.position.z);player.position.y=bridgeHeight(player.position.x,player.position.z,player.position.y);if(forge&&Math.hypot(player.position.x-forge.x,player.position.z-forge.z)<64.65)player.position.y=Math.max(player.position.y,forge.y+.12);updateChunks();cameraController.update(dt);sun.position.copy(player.position).add(sunOffset.set(-30,44,24));sun.target.position.copy(player.position);if(performance.now()-lastMap>100){minimap();lastMap=performance.now();}dust.position.copy(player.position);dust.rotation.y=performance.now()*.000025;const haze=.5+.5*Math.sin(player.position.x*.012+player.position.z*.009);const fogOffset=2*Math.hypot(23,19,23);scene.fog.near=cameraController.thirdMode?(cameraController.firstMode?43.75:39):fogOffset+(22+8*haze)*1.15*1.15;scene.fog.far=cameraController.thirdMode?64:65+18*haze+fogOffset;updateFixedDay(dt);updateRegionalAtmosphere(dt);updateVisualWeather(dt);renderWorld(cameraController.activeCamera);}
// Fixed 30 FPS render cadence; skip unused display refreshes before simulation/render.
const frameInterval=1000/30;
let nextFrameTime=null;
portrait.addEventListener('change',()=>{keys.clear();joy.set(0,0);pid=null;knob.style.transform='translate(-50%, -50%)';target=null;nextFrameTime=null;clock.getDelta();});
function cappedFrame(now){
  if(portrait.matches||document.hidden){nextFrameTime=null;clock.getDelta();return;}
  if(nextFrameTime===null)nextFrameTime=now;
  if(now+0.25<nextFrameTime)return;
  nextFrameTime+=frameInterval;
  if(nextFrameTime<=now+0.25)nextFrameTime=now+frameInterval;
  frame();
}

const exteriorFill=new THREE.HemisphereLight(0xffe0a5,0x596779,.48);scene.add(exteriorFill);
const exteriorBeamGeo=new THREE.ConeGeometry(1.8,12,24,1,true);
const exteriorBeamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{tint:{value:new THREE.Color(0xffe0a5)}},vertexShader:`varying vec2 v;varying vec3 n,p;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}`,fragmentShader:`uniform vec3 tint;varying vec2 v;varying vec3 n,p;void main(){float a=sin(v.y*3.14159)*.025*pow(abs(dot(normalize(n),normalize(-p))),1.5);gl_FragColor=vec4(tint,a);}`});
// Fixed architectural beams at the palace approach, not attached to the camera.
if(villain){for(const k of [-1,1]){const beam=new THREE.Mesh(exteriorBeamGeo,exteriorBeamMat);beam.position.set(villain.x+k*9,height(villain.x+k*9,villain.z+24)+8,villain.z+24);scene.add(beam);}}
try{EclipseReflector=(await import('three/addons/objects/Reflector.js')).Reflector;if(villain){const mirror=new EclipseReflector(new THREE.RingGeometry(24,26.8,96),{textureWidth:384,textureHeight:384,color:0xffffff,clipBias:.003});mirror.rotation.x=-Math.PI/2;mirror.position.set(villain.x,height(villain.x,villain.z)+.035,villain.z);mirror.material.transparent=true;mirror.material.depthWrite=false;mirror.material.fragmentShader=mirror.material.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );','gl_FragColor = vec4( base.rgb, 0.23 );');mirror.renderOrder=2;scene.add(mirror);}}catch(e){console.warn('Exterior planar reflection unavailable',e);}

document.querySelector('#version').textContent='V0.73';frame();loading.classList.add('hidden');renderer.setAnimationLoop(cappedFrame);notify('Arcane World — Terras ancestrais');
}
start().catch(e=>{console.error(e);loading.querySelector('p').textContent='N\u00e3o foi poss\u00edvel iniciar: '+e.message;});

import {rim,routeY,createRoutes,destinations} from './modules/routes.js';
import {buildGateways} from './modules/gateways.js';
import {clearFoundation,ancientTemple,atTemple,templeSolid} from './modules/temple.js';
import {advanceStrike} from './modules/arcade.js';
import {createImpactFX} from './modules/impactFX.js';
import {bindRingControls} from './modules/rings.js';
import {shareBestialIndices} from './modules/bestial.js';
import {glide} from './modules/ethereal.js';
import {showcase} from './modules/showcase.js';
import {bodyGap,slide} from './modules/tactics.js';
import {createLockOn} from './modules/lockOn.js';
import {bindModifiers} from './modules/modifiers.js';
import {createCombatant} from './modules/defense.js';
import {createTraining,trainingRange} from './modules/training.js';
import {createAim} from './modules/melee.js';
import {buildFoothills} from './modules/foothills.js';
import {buildHorizon} from './modules/horizon.js';
import {buildRuins,hitsRuins} from './modules/plainRuins.js';
import {hitsSentinel,pave,spawnZ,station} from './modules/sentinel.js';
import { templeEdge,templeBase,cavePassage,caveDarkness,caveStart as GATE_START,caveEnd as GATE_END,passage, mist, bridgeFloor, deckY, plainY, hitsAnchor, railX, insidePlain,farBank, worldEnd as LENGTH } from './modules/passage.js';
import { buildBridge, buildPlain, disposeAssembly, cutBackdrop, cliffMaterial } from './modules/bridge.js';
import { createDryGround, dryStart, mapEnd as nearBank } from './modules/outerGround.js';
import { forestLayout, inForest, libraryZ, forgeZ as FORGE_Z } from './modules/forestLayout.js';
import { forestAssets, forestDetail, plantTile } from './modules/forest.js';
import { carvings, roadYaw } from './modules/monuments.js';
import { createExchange } from './modules/exchange.js';
import { DEFENSE, equipment } from './modules/equipment.js';
import { createPickups, layOnPaving } from './modules/pickups.js';
import { createMotor, deadZone, pace } from './modules/locomotion.js';
// Arcane World V2.64.0 — Floresta Planície

import { createActions } from "./modules/actions.js";
import { createPlayer } from "./modules/player.js";

import { createHUD, renderPortrait } from "./modules/hud.js";
const loading = document.querySelector('#loading-screen');
const portrait = matchMedia('(orientation: portrait)');
async function start() {
if(portrait.matches) await new Promise(resolve=>{const ready=()=>{if(!portrait.matches){portrait.removeEventListener('change',ready);resolve();}};portrait.addEventListener('change',ready);ready();});
const THREE = await import('three');
let EclipseReflector=null;try{EclipseReflector=(await import('three/addons/objects/Reflector.js')).Reflector;}catch(e){console.warn('Library planar reflection unavailable',e);}
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa5b5c0);
scene.fog = new THREE.Fog(0xa5b5c0, 80, 800);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled = true;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#game-container').appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.35,3600);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener("resize",resize);resize();
const ambient=new THREE.HemisphereLight(0xdce9f5,0x69645b,1.25);scene.add(ambient);
const sun=new THREE.DirectionalLight(0xfff4df,2.6);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.bias=-.00012;sun.shadow.normalBias=.045;scene.add(sun,sun.target);
// V0.67: baked procedural HDR reflection probe, no external assets or live captures.
let cinematicProbe=null;
try {
 const w=256,h=128,pixels=new Uint16Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h,sky=Math.max(0,1-v*2),horizon=Math.exp(-Math.pow((v-.48)*7,2));
  const dx=Math.min(Math.abs(u-.22),1-Math.abs(u-.22));
  const key=9*Math.exp(-Math.pow(dx*13,2)-Math.pow((v-.24)*11,2));
  const fill=1.4*Math.exp(-Math.pow((u-.72)*8,2)-Math.pow((v-.32)*8,2));
  const i=(y*w+x)*4;
  for(let c=0;c<3;c++)pixels[i+c]=THREE.DataUtils.toHalfFloat(.045+sky*[.32,.38,.46][c]+horizon*[.24,.25,.26][c]+key*[1,.94,.82][c]+fill*[.85,.91,1][c]);
  pixels[i+3]=THREE.DataUtils.toHalfFloat(1);
 }
 const source=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
 source.mapping=THREE.EquirectangularReflectionMapping;source.needsUpdate=true;
 const pmrem=new THREE.PMREMGenerator(renderer);
 try{cinematicProbe=pmrem.fromEquirectangular(source);}finally{source.dispose();pmrem.dispose();}
}catch(error){console.warn('Arcane: reflection probe unavailable',error);}
// V0.67: linear tangent-space normals and packed roughness/metalness.
function pbrSurface(...args){return finishSteps(pbrSurfaceSteps(...args));}
function* pbrSurfaceSteps(m, strength=2, rough=.85, metal=0, owned=null, resolution=256){
 const src=m.map;if(!src?.image)return m;
 const n=Math.min(resolution,src.image.width),c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d');ctx.drawImage(src.image,0,0,n,n);yield;const rgba=ctx.getImageData(0,0,n,n).data;yield;
 const h=new Float32Array(n*n);for(let i=0;i<h.length;i++){if(i%524288===0)yield;h[i]=(rgba[i*4]*.2126+rgba[i*4+1]*.7152+rgba[i*4+2]*.0722)/255;}
 const normal=new Uint8Array(n*n*4),orm=new Uint8Array(n*n*4);
 const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++){if(y%32===0)yield;for(let x=0;x<n;x++){const i=(y*n+x)*4,dx=(at(x+1,y)-at(x-1,y))*strength,dy=(at(x,y+1)-at(x,y-1))*strength,l=Math.hypot(dx,dy,1);normal[i]=Math.round(127.5*(1-dx/l));normal[i+1]=Math.round(127.5*(1+dy/l));normal[i+2]=Math.round(127.5*(1+1/l));normal[i+3]=255;orm[i]=255;orm[i+1]=Math.round(255*Math.max(.12,Math.min(1,rough+(0.5-at(x,y))*.24)));orm[i+2]=Math.round(255*metal);orm[i+3]=255;}}
 function tex(data){const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.flipY=true;t.wrapS=src.wrapS;t.wrapT=src.wrapT;t.repeat.copy(src.repeat);t.offset.copy(src.offset);t.rotation=src.rotation;t.center.copy(src.center);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=src.anisotropy;t.needsUpdate=true;owned?.push(t);return t;}
 m.normalMap=tex(normal);m.normalScale.set(1,1);m.bumpMap=null;m.roughnessMap=tex(orm);m.roughness=1;if(metal>0){m.metalnessMap=m.roughnessMap;m.metalness=1;}m.needsUpdate=true;return m;
}

function mesh(g,m,parent,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function surface(seed,base,kind){const c=document.createElement('canvas');c.width=c.height=512;const t=c.getContext('2d'),r=rng(seed);t.fillStyle=base;t.fillRect(0,0,512,512);for(let i=0;i<18000;i++){const x=r()*512,y=r()*512,v=Math.floor(35+r()*200);t.fillStyle=`rgba(${v},${v},${v},${.05+r()*.23})`;t.fillRect(x,y,kind==='bark'?1+r()*5:2+r()*10,kind==='bark'?12+r()*80:1+r()*8);}if(kind==='bark'){for(let i=0;i<110;i++){let x=r()*512;t.strokeStyle='rgba(35,24,16,.32)';t.lineWidth=1+r()*3;t.beginPath();t.moveTo(x,0);for(let y=0;y<=512;y+=16)t.lineTo(x+Math.sin(y*.045+i)*5,y);t.stroke();}}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;}
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});const skin=mat(0xd4ac85),boots=mat(0x343044);
const hero=createPlayer(THREE,scene,mat,mesh,surface,skin,boots);
const {player,legs,animate,resolve,worldItem,receive}=hero;
const interior=null,daylightState={uniforms:{daylight:{value:1}}},solarHazeDirection=new THREE.Vector3();
const chunks=new Map();let fogHiddenCount=0;
const {notify,setCombat}=createHUD(hero.attributes);
renderPortrait(THREE,renderer,player);
const debugButton=document.createElement('button');debugButton.textContent='FPS';debugButton.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:90;padding:5px 10px;background:#18231f;color:#dce8db;border:1px solid #758578;border-radius:6px;font:12px monospace;';
const debugPanel=document.createElement('pre');debugPanel.style.cssText='display:none;position:fixed;top:36px;left:50%;transform:translateX(-50%);z-index:90;background:rgba(15,22,19,.92);color:#dce8db;padding:9px;border-radius:6px;font:11px monospace;pointer-events:none;margin:0;';document.body.append(debugButton,debugPanel);
let debugOpen=false,debugStart=0,debugFrames=0,debugLast=0,debugWorst=0;
debugButton.addEventListener('click',()=>{debugOpen=!debugOpen;debugPanel.style.display=debugOpen?'block':'none';debugStart=debugLast=performance.now();debugFrames=debugWorst=0;debugPanel.textContent='Medindo...';});
function debugTick(){if(!debugOpen)return;const now=performance.now();debugFrames++;debugWorst=Math.max(debugWorst,now-debugLast);debugLast=now;const elapsed=now-debugStart;if(elapsed<1000)return;const info=renderer.info;debugPanel.textContent=`ARCANE ENGINE V2.24\nFPS: ${(debugFrames*1000/elapsed).toFixed(1)}\nQuadro médio: ${(elapsed/debugFrames).toFixed(1)} ms\nMaior intervalo: ${debugWorst.toFixed(1)} ms\nChunks: ${chunks.size}\nLotes ocultos pela nevoa: ${fogHiddenCount}\nTriângulos (principal): ${info.render.triangles}\nChamadas (principal): ${info.render.calls}\nGeometrias: ${info.memory.geometries}\nTexturas: ${info.memory.textures}`;debugStart=now;debugFrames=debugWorst=0;}
// V0.67: one world render, quarter-resolution highlight extraction, one final pass.
// No vignette. HUD remains outside the post-processing pipeline.
function createCinematicFilters(){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const world=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false,samples:Math.min(4,renderer.capabilities.maxSamples||0)});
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
 c=mix(c,aa,edge*.85);c=max(vec3(0.),c+(c-(n+s+e+w)*.25)*(.055)*(1.-edge));
 float d=viewDepth(vUv);float ao=0.;if(texture2D(depthMap,vUv).r<.9999){vec2 p=pixel*3.;ao=(occlude(vUv+vec2(p.x,0.),d)+occlude(vUv-vec2(p.x,0.),d)+occlude(vUv+vec2(0.,p.y),d)+occlude(vUv-vec2(0.,p.y),d))*.25;}c*=1.-ao*(.23+eclipseGrade*.19);
 vec3 b=texture2D(glowMap,vUv).rgb*.36;for(int i=0;i<4;i++){vec2 axis=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);b+=texture2D(glowMap,vUv+axis*glowPixel*2.).rgb*.16;}c+=b*(.18+eclipseGrade*.12);
 // Natural color; solar disc aligned with the directional light.
 if(solarPower>.001){
  vec4 ray=inverseProjection*vec4(vUv*2.-1.,1.,1.);
  float alignment=dot(normalize(ray.xyz),solarDirection);
  float haze=smoothstep(.965,.9998,alignment);
  float disc=smoothstep(.99975,.99991,alignment);
  float fogWeight=smoothstep(solarFog.x,solarFog.y,d);
  if(texture2D(depthMap,vUv).r>=.999999)fogWeight=1.;
  c=mix(c,vec3(.85,.89,.93),haze*fogWeight*.34*solarPower);
  if(texture2D(depthMap,vUv).r>=.999999)c+=vec3(3.4,3.25,3.05)*disc*solarPower;
 }
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const size=new THREE.Vector2();let width=0,height=0;
 return function renderFiltered(camera){renderer.getDrawingBufferSize(size);if(size.x!==width||size.y!==height){width=Math.max(1,size.x);height=Math.max(1,size.y);world.setSize(width,height);glow.setSize(Math.max(1,Math.ceil(width/4)),Math.max(1,Math.ceil(height/4)));extract.uniforms.pixel.value.set(1/width,1/height);final.uniforms.pixel.value.copy(extract.uniforms.pixel.value);final.uniforms.glowPixel.value.set(1/glow.width,1/glow.height);}
 final.uniforms.outdoorGrade.value=0;final.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);final.uniforms.eclipseGrade.value=0;
 // A low apparent sun on the horizon; azimuth follows the existing light.
 solarHazeDirection.copy(sun.position).sub(sun.target.position);
 if(solarHazeDirection.lengthSq()<.0001)solarHazeDirection.set(0,0,1);
 solarHazeDirection.normalize().transformDirection(camera.matrixWorldInverse);
 final.uniforms.solarDirection.value.copy(solarHazeDirection);
 final.uniforms.solarPower.value=!interior&&camera.isPerspectiveCamera?THREE.MathUtils.smoothstep(daylightState.uniforms.daylight.value,.25,.85):0;
 final.uniforms.solarFog.value.set(scene.fog.near,scene.fog.far);

 renderer.setRenderTarget(world);renderer.render(interior||scene,camera);debugTick();
 const shadows=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
 try{quad.material=extract;renderer.setRenderTarget(glow);renderer.render(screen,eye);quad.material=final;renderer.setRenderTarget(null);renderer.render(screen,eye);}finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadows;}
 };
}
let cinematicFilters=null;try{cinematicFilters=createCinematicFilters();}catch(e){console.warn('Arcane: filters unavailable',e);}

const STEP=100;
let activeRegion=2,insideGate=false;
const inGate=z=>z>=GATE_START&&z<GATE_END;
// Logical distance stays continuous; the rendered road turns 90 degrees right.
const originalCenter=z=>13*Math.sin(z*.024)+5*Math.sin(z*.045);
const bendRadius=48,bendStart=200-Math.PI*bendRadius/2,gateX=originalCenter(bendStart);
const originalRoad=z=>z<bendStart?originalCenter(z):z<=215?gateX:gateX+(originalCenter(z)-originalCenter(215))*THREE.MathUtils.smoothstep(z,215,260);
function turnAngle(z){return THREE.MathUtils.clamp((z-bendStart)/bendRadius,0,Math.PI/2);}
function worldPoint(x,y,z,out=new THREE.Vector3()){if(z<=bendStart)return out.set(x,y,z);const a=turnAngle(z),d=x-gateX,extra=Math.max(0,z-200);return out.set(gateX+bendRadius*(1-Math.cos(a))+d*Math.cos(a)+extra,y,bendStart+bendRadius*Math.sin(a)-d*Math.sin(a));}
function rigidExit(o){o.rotation.y=Math.PI/2;o.position.set(gateX+bendRadius-200,0,bendStart+bendRadius+gateX);}
function warpGeometry(g){const p=g.attributes.position;for(let i=0;i<p.count;i++){const v=worldPoint(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,v.x,v.y,v.z);}p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();}
const forestBlend=z=>THREE.MathUtils.smoothstep(z,200,235);
const width=z=>THREE.MathUtils.lerp(34+10*Math.sin(z*.023+.8),57+13*Math.sin(z*.017),forestBlend(z));
const base=z=>2.8*Math.sin(z*.021)+1.2*Math.sin(z*.046);
function rockNoise(x,z){let sum=0,a=.55,f=.025;const wx=(noise2(x*.031,z*.031)-.5)*13,wz=(noise2(x*.031+71,z*.031)-.5)*13;for(let i=0;i<7;i++){sum+=a*(2*noise2((x+wx)*f+17*i,(z+wz)*f-9*i)-1);a*=.48;f*=2.08;}return sum;}
const forest=forestLayout(originalRoad,width);
const bridgeAxis=forest.road(nearBank);
const center=z=>z>nearBank?bridgeAxis:forest.road(z);
const forgeX=()=>forest.forgeX;
function forgeClear(x,z){return Math.max(Math.abs(x-forgeX()),Math.abs(z-FORGE_Z));}
function height(x,z){const d=Math.abs(x-center(z));const shoulder=THREE.MathUtils.smoothstep(d,4.5,14);const noise=shoulder===0?0:rockNoise(x,z);const old=base(z)+shoulder*(2.6*noise+1.8*Math.sin(x*.075+z*.032)+.7*Math.sin(z*.12-x*.08));const flat=.65*Math.sin(z*.025)+shoulder*(.65*noise+.45*Math.sin(x*.08+z*.04));const q=THREE.MathUtils.lerp(old,flat,forestBlend(z));const clearing=1-THREE.MathUtils.smoothstep(Math.hypot(x-forest.libraryX,z-libraryZ),17,23);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(q,.65*Math.sin(libraryZ*.025),clearing),.65*Math.sin(FORGE_Z*.025),1-THREE.MathUtils.smoothstep(forgeClear(x,z),19,24));}
const solids=[], floors=[], massifCollisions=[];const bodyRadius=.34, stepHeight=.48;
function collider(o,walkable=false){o.updateWorldMatrix(true,false);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,inv=o.matrixWorld.clone().invert();const world=new THREE.Box3().copy(b).applyMatrix4(o.matrixWorld);const c={inv,b,world,object:o};(walkable?floors:solids).push(c);}
const hitPoint=new THREE.Vector3();
function localHit(c,x,z,pad=0){if(x<c.world.min.x-pad||x>c.world.max.x+pad||z<c.world.min.z-pad||z>c.world.max.z+pad)return false;const v=hitPoint.set(x,(c.world.min.y+c.world.max.y)*.5,z).applyMatrix4(c.inv);const e=c.inv.elements,px=pad*Math.hypot(e[0],e[8]),pz=pad*Math.hypot(e[2],e[10]);return v.x>=c.b.min.x-px&&v.x<=c.b.max.x+px&&v.z>=c.b.min.z-pz&&v.z<=c.b.max.z+pz;}
const bridgeLevel=height(bridgeAxis,nearBank);
function villageBounds(dx,z,pad){
 return insidePlain(dx,z,pad)||roads.contains(dx,z,pad);
}
function groundY(x,z){
 if(z>=farBank&&x<bridgeAxis+rim)return roads.ground(bridgeLevel,x-bridgeAxis,z);
 if(z>=farBank)return insidePlain(x-bridgeAxis,z)?plainY(bridgeLevel,x-bridgeAxis,z):-Infinity;
 if(z>nearBank)return bridgeFloor(bridgeLevel,x-bridgeAxis,z);
 let y=height(x,z)+.25*(1-THREE.MathUtils.smoothstep(z,198,200))*(1-THREE.MathUtils.smoothstep(Math.abs(x-center(z)),4.05,4.65));if(z<200)for(const c of floors)if(localHit(c,x,z))y=Math.max(y,c.world.max.y);return y;}
function free(x,z,actor=player){
 const clearance=actor===player?bodyRadius:(actor.userData.anatomy.clearance??bodyRadius);
 if(z>=nearBank-1){
  const dx=x-bridgeAxis;
  if(z>=farBank && targets.size && !actor.userData.anatomy?.incorporeal){
    if(actor!==player && Math.hypot(x-player.position.x,z-player.position.z)<bodyGap+clearance-bodyRadius-1e-7)return false;
    for(const npc of targets){
      if(actor!==npc.actor && Math.hypot(x-npc.position.x,z-npc.position.z)<npc.separation+clearance-bodyRadius-1e-7)return false;
    }
  }
  if(z>=farBank&&templeSolid(dx,z,clearance))return false;
  if(z>=farBank&&hitsSentinel(dx,z,clearance))return false;
  if(z>=farBank&&plainGroup?.userData.ruins&&hitsRuins(plainGroup.userData.ruins,dx,z,clearance))return false;
  if(hitsAnchor(dx,z,clearance)||!crossing.permits(z))return false;
  if(z>nearBank-clearance&&z<farBank+clearance&&Math.abs(dx)>railX-clearance-.08)return false;
 }
 if(z>215&&forgeClear(x,z)<18.4)return false;if(z>215&&Math.hypot(x-libraryPlot.x,z-libraryZ)<17.8)return false;if(z<200){const v=worldPoint(x,0,z);for(const m of massifCollisions){if(((v.x-m.x)/(m.rx+.34))**2+((v.z-m.z)/(m.rz+.34))**2<1.12)return false;}}if(z>=199.4&&z<=215.6&&Math.abs(x-center(z))>4.45)return false;
 if(z>=farBank){
  if(!villageBounds(x-bridgeAxis,z,clearance))return false;
 }else if(z<0||(inForest(z)?forest.margin(x,z)<=1:Math.abs(x-center(z))>=width(z)-2))return false;
 const y=groundY(x,z);if(y-actor.position.y>(actor===player&&actions.mode==='air'?0:stepHeight))return false;for(const c of solids)if((c.chunk!==undefined||z<200)&&c.world.max.y>y+.08&&c.world.min.y<y+(actor===player?2.15:(actor.userData.anatomy.stature??2.15)+(actor.userData.anatomy.hover??0))&&localHit(c,x,z,clearance))return false;return true;}
function mineralTexture(seed,rock){
 const n=2048,c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),r=rng(seed);
 ctx.fillStyle=rock?'#79736b':'#85765d';ctx.fillRect(0,0,n,n);
 for(let i=0;i<11000;i++){const x=r()*n,y=r()*n,a=4+r()*100,b=3+r()*65;ctx.fillStyle=r()<.5?'rgba(49,43,34,.09)':'rgba(192,178,151,.10)';ctx.beginPath();ctx.ellipse(x,y,a,b,r()*6.28,0,6.29);ctx.fill();}
 for(let i=0;i<180000;i++){const x=r()*n,y=r()*n,a=1+r()*5;ctx.fillStyle=r()<.5?'rgba(30,27,23,.18)':'rgba(225,213,188,.18)';ctx.fillRect(x,y,a,1+r()*4);}
 if(rock)for(let i=0;i<160;i++){let x=r()*n,y=r()*n;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<8;j++){x+=r()*45-15;y+=r()*24-12;ctx.lineTo(x,y);}ctx.strokeStyle='rgba(35,30,25,.23)';ctx.lineWidth=1+r()*3;ctx.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
}
const soil=mineralTexture(872,false);
// Seamless stone paving, baked at 1024 resolution.
const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d'),r=rng(72);ctx.fillStyle='#514b45';ctx.fillRect(0,0,1024,1024);
// Periodic irregular masonry: shared corner offsets keep joints coherent.
const corners=Array.from({length:12},()=>Array.from({length:8},()=>[(r()-.5)*35,(r()-.5)*25]));
function corner(i,j){const q=corners[(j%12+12)%12][(i%8+8)%8];return [i*128+q[0]+(j%2)*30,j*1024/12+q[1]];}
for(let j=-1;j<=12;j++)for(let i=-1;i<=8;i++){const pts=[corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)];const cx=pts.reduce((a,p)=>a+p[0],0)/4,cy=pts.reduce((a,p)=>a+p[1],0)/4;const v=72+Math.floor(r()*42);ctx.beginPath();pts.forEach(([x,y],k)=>{x=cx+(x-cx)*.94;y=cy+(y-cy)*.92;k?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fillStyle=`rgb(${v+8},${v+5},${v})`;ctx.fill();ctx.strokeStyle='rgba(20,17,14,.55)';ctx.lineWidth=3;ctx.stroke();ctx.save();ctx.clip();for(let k=0;k<25;k++){ctx.fillStyle=r()<.5?'rgba(15,12,10,.12)':'rgba(190,180,160,.10)';ctx.fillRect(cx-75+r()*150,cy-60+r()*120,4+r()*20,2+r()*9);}ctx.restore();}
for(let i=0;i<50000;i++){ctx.fillStyle=r()<.5?'rgba(0,0,0,.12)':'rgba(255,255,255,.10)';ctx.fillRect(r()*1024,r()*1024,1+r()*5,1+r()*3);}
const paving=new THREE.CanvasTexture(c);paving.colorSpace=THREE.SRGBColorSpace;paving.wrapS=paving.wrapT=THREE.RepeatWrapping;paving.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const groundMat=pbrSurface(new THREE.MeshStandardMaterial({map:soil,vertexColors:true,roughness:1}),4,.89,0,null,2048);
const roadMat=pbrSurface(new THREE.MeshStandardMaterial({map:paving,roughness:.9}),3,.88,0,null,1024);
const mountainMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
function strip(...args){return finishSteps(stripSteps(...args));}
function* stripSteps(z0,z1,n,m,span,material,roadway=false){const pos=[],uv=[],colors=[],idx=[];for(let j=0;j<=n;j++){if(j%12===0)yield;const z=z0+(z1-z0)*j/n;for(let i=0;i<=m;i++){const x=center(z)+(i/m*2-1)*span(z);const y=height(x,z)+(roadway?.075*(1-THREE.MathUtils.smoothstep(z,198,200)):0);pos.push(x,y,z);uv.push(roadway?i/m*2:x/8,z/(roadway?8:8));const v=.72+.24*rockNoise(x,z)+.16*(noise2(x*.009,z*.009)-.5);const mineral=noise2(x*.085+13,z*.085);colors.push(v*(.84+.22*mineral),v*(.88+.12*mineral),v*(.94-.18*mineral));if(i<m&&j<n){const k=j*(m+1)+i;idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();const o=new THREE.Mesh(g,material);o.receiveShadow=true;return o;}
// Static transforms are final once the region has been placed in world space.
function freezeScenery(root){
 root.updateMatrixWorld(true);
 root.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;});
}
function finishSteps(task){
 let step;
 do{step=task.next();}while(!step.done);
 return step.value;
}
function* chunkSteps(k){
 sun.shadow.needsUpdate=true;
 const fogMeshes=[];
 const group=new THREE.Group(),z=k*STEP+(k>=2?15:0);
 let complete=false;
 try{
  if(k<2){
   group.add(yield* stripSteps(z,z+STEP,100,100,q=>q<bendStart?45:42,groundMat));
   group.add(yield* stripSteps(z,z+STEP,220,40,()=>4.5,roadBedMat,true));
  }
  else for(let j=0;j<4;j++){
   const tile=new THREE.Group();group.add(tile);
   for(let a=0;a<8;a++){
    tile.add(forestGround(z+j*25,-160+a*40));
    if(a%2===1)yield;
   }
   if(inForest(z+j*25)){
    populateForest(tile,k,j);yield;
    buildHuts(tile,k,j);yield;
   }
  }
  if(k<2)group.traverse(o=>{if(o.isMesh)warpGeometry(o.geometry);});
  else rigidExit(group);
  scene.add(group);
  freezeScenery(group);
  if(k>=2)group.traverse(o=>{
   if(!o.isMesh)return;
   // The geometry and its instance transforms are static. Cache the world box once.
   const bounds=new THREE.Box3().setFromObject(o);
   fogMeshes.push({o,bounds,center:bounds.getCenter(new THREE.Vector3()),
    extent:bounds.getSize(new THREE.Vector3()).multiplyScalar(.5)});
  });
  complete=true;
  return {group,fogMeshes,obstacles:[]};
 }finally{
  if(!complete)releaseChunk(k,group);
 }
}
function releaseChunk(i,group){
 sun.shadow.needsUpdate=true;
 group.removeFromParent();
 const geometries=new Set();
 group.traverse(m=>{
  if(m.isInstancedMesh)m.dispose();
  if(m.geometry&&!m.geometry.userData.sharedForest)geometries.add(m.geometry);
 });
 for(const g of geometries)g.dispose();
 for(let j=solids.length-1;j>=0;j--)if(solids[j].chunk===i)solids.splice(j,1);
}
function dropChunk(i){
 const chunk=chunks.get(i);
 if(chunk){releaseChunk(i,chunk.group);chunks.delete(i);}
}
const regionChunks=[[0,1],[2,3,4]];
function* prepareForest(){
 if(!vegetation){
  forestMaterial=groundMat.clone();
  dryMaterial=createDryGround(THREE,forestMaterial,rng,noise2);
  trunkProxy=new THREE.CylinderGeometry(.66,1,1,10,3);
  vegetation=forestAssets(THREE,rng,bark,forestWind);
  yield;
 }
 yield* hutMaterialsSteps();
 for(const marble of [true,false]){
  if(facadeFinishes.has(marble))continue;
  const group=new THREE.Group();
  const material=yield* interiorFloorSteps(group,marble);
  facadeFinishes.set(marble,{material,textures:group.userData.floorTextures});
 }
}
// The cave connects only the valley and forest, even on a village start.
const caveResources={
 initialRegion:1,
 schedule:callback=>requestAnimationFrame(callback),
 *load(region){
  if(region===1)yield* prepareForest();
  else prepareValley();
  for(const k of regionChunks[region]){
   const chunk=yield* chunkSteps(k);
   chunk.group.visible=false;
   chunks.set(k,chunk);
   yield;
  }
  if(region===1){libraryOutside();yield;forgeOutside();}
 },
 activate(region){
  activeRegion=region;
  if(initialScenery)initialScenery.visible=region===0;
  for(const [k,chunk] of chunks)chunk.group.visible=regionChunks[region].includes(k);
  sun.shadow.needsUpdate=true;
 },
 release(region){
  for(const k of regionChunks[region])dropChunk(k);
  if(region===1)releaseExteriors();
 },
 failed(error){console.error('Cave streaming failed',error);notify('Falha na passagem. Volte pela estrada e tente novamente.');}
};
const cave=cavePassage(caveResources);
function updateChunks(dt=1/30){
 const z=player.position.z;
 insideGate=inGate(z);
 if(activeRegion!==2){
  if(z<410)prepareTunnel();
  cave.update(z,dt);
 }
 updatePassage(player.position);
}
function hash2(x,z){const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v);}
function noise2(x,z){const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash2(i,j),hash2(i+1,j),u),THREE.MathUtils.lerp(hash2(i,j+1),hash2(i+1,j+1),u),v);}
function geology(x,z){let n=0,a=.55,f=.003;const wx=(noise2(x*.0018+23,z*.0018)-.5)*180,wz=(noise2(x*.0018,z*.0018+31)-.5)*180;for(let i=0;i<5;i++){const r=1-Math.abs(2*noise2((x+wx)*f+13*i,(z+wz)*f-7*i)-1);n+=a*r*r;a*=.48;f*=2.17;}return n;}
function distantHeight(x,z){const d=Math.abs(x-center(z));if(d<=160)return height(x,z)-.18;const edge=height(center(z)+Math.sign(x-center(z))*160,z)-.18;const t=d-160;const blend=THREE.MathUtils.smoothstep(t,0,210);const envelope=THREE.MathUtils.smoothstep(t,0,390);const massif=.35+.65*noise2(x*.0019+7,z*.0017);return THREE.MathUtils.lerp(edge,base(z)+envelope*(65+geology(x,z)*520)*massif,blend);}
const rockTex=mineralTexture(982,true);
mountainMat.map=rockTex;mountainMat.bumpMap=rockTex;mountainMat.bumpScale=.65;mountainMat.side=THREE.FrontSide;pbrSurface(mountainMat,3,.94,0,null,512);
// World-space triplanar rock color; slope-independent texture scale.
mountainMat.normalMap=null;
mountainMat.roughnessMap=null;
mountainMat.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rockPosition; varying vec3 rockNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nrockPosition=position; rockNormal=normal;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 rockPosition; varying vec3 rockNormal;').replace('#include <map_fragment>',`vec3 w=pow(abs(normalize(rockNormal)),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);vec3 p=rockPosition*.13;vec4 tx=texture2D(map,p.yz)*w.x+texture2D(map,p.xz)*w.y+texture2D(map,p.xy)*w.z;float bands=sin(rockPosition.y*.43+sin(rockPosition.x*.025)*2.+rockPosition.z*.035);diffuseColor*=tx;diffuseColor.rgb*=.88+.12*bands;`);
};
for(const m of [groundMat,roadMat,mountainMat]){if(cinematicProbe){m.envMap=cinematicProbe.texture;m.envMapIntensity=.35;}}
// A low-resolution continuous base remains beneath the streamed detailed ground.
// Individually placed silhouettes and foreground outcrops, shared geometry/materials.
const stone=pbrSurface(new THREE.MeshStandardMaterial({map:rockTex,roughness:.93,color:0xb3a99a}),5,.88,0,null,2048);
stone.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mineralPos; varying vec3 mineralNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nmineralPos=(modelMatrix*vec4(position,1.)).xyz; mineralNormal=normalize(normalMatrix*normal);');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 mineralPos; varying vec3 mineralNormal;').replace('#include <map_fragment>',`vec3 weights=pow(abs(normalize((vec4(mineralNormal,0.)*viewMatrix).xyz)),vec3(3.));weights/=max(dot(weights,vec3(1.)),.0001);vec3 p=mineralPos*.32;diffuseColor*=texture2D(map,p.yz)*weights.x+texture2D(map,p.xz)*weights.y+texture2D(map,p.xy)*weights.z;`);
};
if(cinematicProbe){stone.envMap=cinematicProbe.texture;stone.envMapIntensity=.55;}
const backdrop=strip(-850,1050,120,96,()=>850,groundMat);backdrop.position.y=-4;
cutBackdrop(backdrop.geometry,worldPoint(bridgeAxis,0,nearBank),worldPoint(bridgeAxis,0,farBank));
clearFoundation(backdrop,worldPoint(bridgeAxis+templeEdge,templeBase(bridgeLevel),station));
clearFoundation(backdrop,worldPoint(bridgeAxis+rim-27,routeY(bridgeLevel),station),15,29,29);
scene.add(backdrop);
const heritageArt=carvings(THREE,mesh,rockTex,cinematicProbe?.texture||null);
const roadLine=[];
for(let i=0;i<=440;i++){
 const z=i*100/220;roadLine.push(worldPoint(center(z),0,z));
}
for(let z=201;z<=nearBank;z++)roadLine.push(worldPoint(center(z),0,z));
const upAxis=new THREE.Vector3(0,1,0);
let initialScenery,roadBedMat,skyTex;
function prepareValley(){
 if(initialScenery)return;
// Static procedural sky texture: no additional cloud geometry or render pass.
const skyCanvas=document.createElement('canvas');skyCanvas.width=1024;skyCanvas.height=512;const sc=skyCanvas.getContext('2d');const im=sc.createImageData(1024,512);for(let y=0;y<512;y++)for(let x=0;x<1024;x++){const u=x/1024,v=y/512,ang=u*Math.PI*2;const xx=Math.cos(ang)*4,zz=Math.sin(ang)*4;const h=Math.max(0,1-Math.abs(v-.5)*2);const cloud=THREE.MathUtils.smoothstep(noise2(xx+v*8,zz+v*5)*.52+noise2(xx*3+v*16,zz*3)*.30+noise2(xx*9+v*31,zz*9)*.18,.34,.61)*Math.sin(Math.PI*v)**2;const i=(y*1024+x)*4;im.data[i]=100+65*h+cloud*85;im.data[i+1]=139+42*h+cloud*66;im.data[i+2]=177+15*h+cloud*48;im.data[i+3]=255;}sc.putImageData(im,0,0);skyTex=new THREE.CanvasTexture(skyCanvas);skyTex.colorSpace=THREE.SRGBColorSpace;skyTex.mapping=THREE.EquirectangularReflectionMapping;
const grass=new THREE.MeshStandardMaterial({color:0x68734a,roughness:1,side:THREE.DoubleSide});
const rr=rng(207);
const rockShapes=Array.from({length:5},(_,j)=>{const g=new THREE.IcosahedronGeometry(1,12);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=.88+.23*noise2(x*3+j*7,z*3+y*2)+.11*noise2(x*9+y*4,z*9+j)+.028*noise2(x*22,z*22+y*11);p.setXYZ(i,x*f,y*f,z*f);}g.computeVertexNormals();const normals=g.attributes.normal,acc=new Map(),keys=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(",");keys.push(k);let a=acc.get(k);if(!a){a=new THREE.Vector3();acc.set(k,a);}a.x+=normals.getX(i);a.y+=normals.getY(i);a.z+=normals.getZ(i);}for(const a of acc.values())a.normalize();for(let i=0;i<p.count;i++){const a=acc.get(keys[i]);normals.setXYZ(i,a.x,a.y,a.z);}normals.needsUpdate=true;return g;});
function boulder(x,z,sx,sy,sz,j=0,shadow=true){const o=new THREE.Mesh(rockShapes[j%5],stone);o.position.set(x,height(x,z)+sy*.25,z);o.scale.set(sx,sy,sz);o.rotation.y=rr()*6.28;o.rotation.x=(rr()-.5)*.28;o.rotation.z=(rr()-.5)*.32;o.castShadow=shadow;o.receiveShadow=true;scene.add(o);collider(o);return o;}
// The backdrop is not rotated with the logical forest tiles.
const initialBefore=new Set(scene.children);
const mountainMeshes=[], protectedSites=[];
// Keep scenic massifs outside the entire accessible corridor, including bends.
function scenicRock(z,side,sx,sy,sz,j){const o=boulder(center(z)+side*(width(z)+sx+20),z,sx,sy,sz,j,false);o.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(o);let edge=side>0?-Infinity:Infinity;for(let q=box.min.z;q<=box.max.z+2;q+=2){const e=center(q)+side*(width(q)+8);edge=side>0?Math.max(edge,e):Math.min(edge,e);}const shift=side>0?Math.max(0,edge-box.min.x):Math.min(0,edge-box.max.x);o.position.x+=shift;solids.pop();scene.remove(o);return o;}
for(const [z,side,sx,sy,sz] of [[-20,-1,40,43,30],[32,-1,22,27,19],[85,1,31,39,24],[152,-1,35,32,28],[110,1,22,34,18]])scenicRock(z,side,sx,sy,sz,Math.floor(rr()*5));
for(let i=0;i<18;i++){const z=-280+i*58,side=i%2?1:-1;const sx=65+rr()*90,sy=70+rr()*120,sz=60+rr()*80;if(z+sz<bendStart-10||z-sz>270)scenicRock(z,side,sx,sy,sz,i);}
for(let i=0;i<44;i++){const z=8+rr()*184,side=rr()<.5?-1:1,x=center(z)+side*(10+rr()*19);const sx=.5+rr()*2,sy=.35+rr()*1.5,sz=.5+rr()*2;const o=boulder(x,z,sx,sy,sz,i);if(z>185&&Math.abs(x-center(z))<14){scene.remove(o);solids.pop();}}
// Sparse grass tufts, batched into a single mesh.
const gp=[];for(let i=0;i<100;i++){const z=5+rr()*190,x=center(z)+(rr()<.5?-1:1)*(6+rr()*22),y=height(x,z);for(let j=0;j<5;j++){const a=rr()*6.28,h=.18+rr()*.42,dx=Math.cos(a)*.065,dz=Math.sin(a)*.065;gp.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx*2,y+h,z+dz*2);}}const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));gg.computeVertexNormals();scene.add(new THREE.Mesh(gg,grass));
// Shallow individual paving stones, batched; the continuous road remains underneath.
const cobbleMat=pbrSurface(new THREE.MeshStandardMaterial({map:rockTex,color:0xb6b2a7,roughness:.88}),2.4,.88,0,null,2048);if(cinematicProbe){cobbleMat.envMap=cinematicProbe.texture;cobbleMat.envMapIntensity=.35;}
roadBedMat=cobbleMat.clone();roadBedMat.polygonOffset=true;roadBedMat.polygonOffsetFactor=-2;roadBedMat.polygonOffsetUnits=-3;
const cobbleGeo=new THREE.BoxGeometry(1,1,1,4,2,4);const cp=cobbleGeo.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);const l=Math.max(.001,Math.hypot(x,y,z));cp.setXYZ(i,x*.84+x/l*.07,y*.84+y/l*.07+(y>0?.04*noise2(x*8,z*8):0),z*.84+z/l*.07);}cobbleGeo.computeVertexNormals();
// Twenty metres per batch keeps the curved road outside the view frustum cheap.
const dummy=new THREE.Object3D();

for(let startRow=0;startRow<400;startRow+=40){
 const cobbles=new THREE.InstancedMesh(cobbleGeo,cobbleMat,400);

 let ci=0;
for(let j=startRow;j<startRow+40;j++){const z=j*.5+.25;for(let i=0;i<10;i++){const x=center(z)+(i-4.5)*.88;dummy.position.set(x+(rr()-.5)*.035,height(x,z)+.19+rr()*.012,z);dummy.scale.set(.84+rr()*.025,.17,.46+rr()*.018);dummy.rotation.set(-Math.atan2(base(z+.25)-base(z-.25),.5),Math.atan2(center(z+.25)-center(z-.25),.5)+(rr()-.5)*.025,0);dummy.updateMatrix();cobbles.setMatrixAt(ci,dummy.matrix);cobbles.setColorAt(ci++,new THREE.Color().setScalar(.78+rr()*.22));}}cobbles.receiveShadow=true;scene.add(cobbles);
}
// Sparse gravel and mineral fragments along road shoulders.
const gravel=new THREE.InstancedMesh(rockShapes[0],cobbleMat,260);for(let i=0;i<260;i++){const z=rr()*200,x=center(z)+(rr()<.5?-1:1)*(4.7+rr()*8),a=.045+rr()*.16;dummy.position.set(x,height(x,z)+a*.22,z);dummy.scale.set(a,a*.55,a*.8);dummy.rotation.set(rr(),rr()*6.28,rr());dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix);gravel.setColorAt(i,new THREE.Color().setScalar(.65+rr()*.35));}gravel.receiveShadow=true;scene.add(gravel);
// Keep original logical collision footprints independent of the artwork.
function foundation(g,kind,w,h,d,y){
 const proxy=mesh(new THREE.BoxGeometry(w,h,d),stone,g,0,y,0);
 proxy.visible=false;collider(proxy);g.userData.monument=kind;
}
for(const [z,side] of [[28,-1],[76,1],[136,-1],[182,1]]){
 const x=center(z)+side*9,g=new THREE.Group();
 g.position.set(x,height(x,z),z);scene.add(g);
 foundation(g,'marker',2.2,.45,2.2,.2);
 protectedSites.push(g);
}
// V2.24: authored roadside heritage sites, independent deterministic seed.
const heritage=new THREE.Group();scene.add(heritage);
const hr=rng(211);
const masonry=cobbleMat.clone();masonry.color.set(0xa9a298);
const iron=new THREE.MeshStandardMaterial({color:0x49443c,metalness:.65,roughness:.72,envMap:cinematicProbe?.texture||null});
function block(parent,x,y,z,w,h,d,m=masonry){return mesh(new THREE.BoxGeometry(w,h,d,2,2,2),m,parent,x,y,z);}
function site(z,side,offset){const g=new THREE.Group(),x=center(z)+side*offset;g.position.set(x,height(x,z),z);g.rotation.y=side*.22;heritage.add(g);protectedSites.push(g);return g;}
function column(g,x,z,h){
 const base=block(g,x,.18,z,1.35,.36,1.35);
 collider(base);base.visible=false;
 (g.userData.columns??=[]).push({x,z,h});
}
for(const [z,side] of [[48,1],[118,-1]]){const g=site(z,side,16);const floor=block(g,0,-.35,0,10,1.1,8);collider(floor,true);for(let row=0;row<6;row++){for(let i=0;i<9;i++){if(row>2&&hr()<.38)continue;const x=(i-4)*1.05+(row%2)*.25;collider(block(g,x,.3+row*.48,-3.2,1.02,.46,.82));}}column(g,-3.7,1.8,4.5);column(g,3.7,1.8,3.1);column(g,-3.7,-2,2.2);for(let i=0;i<14;i++){const o=block(g,(hr()-.5)*8,.3+hr()*.18,(hr()-.5)*5,.4+hr()*.65,.3,.5);o.rotation.y=hr()*6.28;collider(o);}}
for(const [z,side] of [[64,-1],[164,1]]){
 const g=site(z,side,13);
 g.rotation.y=side*Math.PI/2;
 foundation(g,'guardian',3.5,.7,3.1,.1);
}
// Battle scars conform to terrain; no decals on the paved road.
const scarCanvas=document.createElement('canvas');scarCanvas.width=scarCanvas.height=256;const sx=scarCanvas.getContext('2d');const grad=sx.createRadialGradient(128,128,4,128,128,124);grad.addColorStop(0,'rgba(29,24,20,.82)');grad.addColorStop(.55,'rgba(45,34,25,.48)');grad.addColorStop(1,'rgba(45,34,25,0)');sx.fillStyle=grad;sx.fillRect(0,0,256,256);for(let i=0;i<160;i++){const a=hr()*6.28,r=hr()*105;sx.fillStyle='rgba(18,15,12,.15)';sx.fillRect(128+Math.cos(a)*r,128+Math.sin(a)*r,2+hr()*8,1+hr()*3);}const scarTex=new THREE.CanvasTexture(scarCanvas);scarTex.colorSpace=THREE.SRGBColorSpace;const scarMat=new THREE.MeshStandardMaterial({map:scarTex,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide});for(const [z,side] of [[89,-1],[145,1]]){const x=center(z)+side*15;const geo=new THREE.PlaneGeometry(11,15,30,40);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let i=0;i<p.count;i++){const xx=x+p.getX(i),zz=z+p.getZ(i);p.setY(i,height(xx,zz)+.065);}geo.computeVertexNormals();const o=new THREE.Mesh(geo,scarMat);o.position.set(x,0,z);o.receiveShadow=true;heritage.add(o);for(let j=0;j<5;j++){const xx=x+(hr()-.5)*6,zz=z+(hr()-.5)*8;const blade=block(heritage,xx,height(xx,zz)+.4,zz,.12,.85,.06,iron);blade.rotation.z=(hr()-.5)*1.2;}}
// Sparse curved foliage, arranged in small clusters away from the road.
const leafPos=[],leafColors=[];for(const [z,side] of [[18,1],[52,-1],[103,1],[176,-1]]){for(let i=0;i<18;i++){const zz=z+(hr()-.5)*8,x=center(zz)+side*(7+hr()*4),y=height(x,zz);for(let j=0;j<7;j++){const a=hr()*6.28,h=.2+hr()*.45,w=.035+hr()*.035;for(let k=0;k<4;k++){const t=k/4,u=(k+1)/4;const v=(q,b)=>[x+Math.cos(a)*q*q*h*.65+Math.sin(a)*b*w*(1-q),y+q*h,z+Math.sin(a)*q*q*h*.65-Math.cos(a)*b*w*(1-q)+(zz-z)];for(const pt of [v(t,-1),v(t,1),v(u,1),v(t,-1),v(u,1),v(u,-1)]){leafPos.push(...pt);leafColors.push(.42+.18*t,.55+.2*t,.25+.12*t);}}}}}const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(leafPos,3));leafGeo.setAttribute('color',new THREE.Float32BufferAttribute(leafColors,3));leafGeo.computeVertexNormals();const foliage=new THREE.Mesh(leafGeo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95}));foliage.receiveShadow=true;heritage.add(foliage);
// Distant silhouette, purely scenic, anchored on the existing backdrop.
const citadel=new THREE.Group();citadel.position.set(originalRoad(305)+130,height(originalRoad(305)+130,305)-4,305);heritage.add(citadel);block(citadel,0,4,0,35,8,18);for(const x of [-15,0,15]){mesh(new THREE.CylinderGeometry(4,4.6,24,16),masonry,citadel,x,12,0);mesh(new THREE.ConeGeometry(5,9,12),masonry,citadel,x,28,0);}for(let i=0;i<9;i++)block(citadel,(i-4)*3.7,9,8,2,2,2);citadel.traverse(o=>{if(o.isMesh)o.castShadow=false;});

initialScenery=new THREE.Group();for(const o of [...scene.children])if(!initialBefore.has(o))initialScenery.add(o);scene.add(initialScenery);initialScenery.visible=false;
// Transform authored objects while retaining logical collision coordinates.
const wm=new THREE.Matrix4(),wp=new THREE.Vector3(),wq=new THREE.Quaternion(),ws=new THREE.Vector3(),rotQ=new THREE.Quaternion();
for(const o of initialScenery.children){if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,wm);wm.decompose(wp,wq,ws);const a=turnAngle(wp.z),v=worldPoint(wp.x,wp.y,wp.z);rotQ.setFromAxisAngle(upAxis,a);wq.premultiply(rotQ);wm.compose(v,wq,ws);o.setMatrixAt(i,wm);}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();}else if(o.isMesh&&o.position.lengthSq()<.00001){warpGeometry(o.geometry);}else{const a=turnAngle(o.position.z);o.position.copy(worldPoint(o.position.x,o.position.y,o.position.z));o.rotateOnWorldAxis(upAxis,a);}}

// World-space mountain composition: no bending of distant geological meshes.
const massifMat=stone.clone();massifMat.onBeforeCompile=stone.onBeforeCompile;
function massif(x,z,rx,ry,rz,j,physical=true){
 const o=new THREE.Mesh(rockShapes[j%5],massifMat);o.position.set(x,ry*.27-3,z);o.scale.set(rx,ry,rz);o.castShadow=false;o.receiveShadow=true;initialScenery.add(o);
 if(physical){for(let attempt=0;attempt<24;attempt++){let clear=true;for(let q=0;q<=200;q+=1){const v=worldPoint(center(q),0,q);if(((v.x-o.position.x)/(rx*1.25+7))**2+((v.z-z)/(rz*1.25+7))**2<1){clear=false;break;}}if(clear)break;o.position.x+=x<0?-5:5;}}mountainMeshes.push(o);return o;
}
// Both sides of the original valley; the inner right flank stops short of the turn.
for(const a of [[-57,8,30,48,42],[-65,62,34,61,44],[-66,119,31,53,39],[-58,166,28,48,38],[62,0,29,43,39],[66,51,32,58,42],[75,97,35,64,34],[99,117,30,58,25],[103,185,34,65,34],[74,216,30,53,33]])massif(...a,Math.abs(Math.round(a[1]))%5);
// Distant skyline stays behind the open central valley, rather than across the road.
for(const a of [[-160,320,100,126,95],[145,360,90,115,100],[-265,450,130,170,120],[260,480,135,160,125],[-90,650,155,180,135],[160,750,175,210,150]])massif(...a,Math.abs(Math.round(a[1]))%5,false);
// Conservative world-space footprints from actual mountain vertices.
function mountainFootprint(o){o.updateWorldMatrix(true,false);const p=o.geometry.attributes.position,v=new THREE.Vector3(),b=new THREE.Box3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);b.expandByPoint(v);}const c=b.getCenter(new THREE.Vector3());return {x:c.x,z:c.z,rx:(b.max.x-b.min.x)*.5,rz:(b.max.z-b.min.z)*.5,box:b};}
for(const o of mountainMeshes)massifCollisions.push(mountainFootprint(o));
// Preserve the tunnel aperture; its approach is excluded from heritage placement.
const placed=[];
function overlaps(a,b,pad=0){return a.min.x<b.max.x+pad&&a.max.x>b.min.x-pad&&a.min.z<b.max.z+pad&&a.max.z>b.min.z-pad;}
function refreshSiteColliders(g){const members=new Set();g.traverse(o=>members.add(o));for(const c of [...solids,...floors])if(members.has(c.object)){c.object.updateWorldMatrix(true,false);c.inv.copy(c.object.matrixWorld).invert();c.world.copy(c.b).applyMatrix4(c.object.matrixWorld);}}
for(const g of protectedSites){
 // Markers were warped as top-level groups; recover their authored station from the fixed list.
 const marker=g.parent===initialScenery;let z0=g.position.z,x0=g.position.x;
 if(marker){let best=Infinity;for(const [z,side] of [[28,-1],[76,1],[136,-1],[182,1]]){const x=center(z)+side*9,v=worldPoint(x,0,z),d=Math.hypot(v.x-g.position.x,v.z-g.position.z);if(d<best){best=d;z0=z;x0=x;}}}
 const side=x0<center(z0)?-1:1,offset=Math.abs(x0-center(z0)),yaw0=g.rotation.y-(marker?turnAngle(z0):0);
 let found=false;const candidates=[[z0,x0]];for(let d=0;d<=100;d+=2)for(const sign of [1,-1])for(const off of [offset,10,13,16,19,22,25,28])for(const flank of [side,-side]){const z=z0+d*sign;if(z>=8&&z<=187)candidates.push([z,center(z)+flank*off]);}
 for(const [z,x] of candidates){if(Math.abs(x-center(z))<7||Math.abs(x-center(z))>width(z)-7)continue;g.position.set(x,height(x,z),z);g.rotation.y=yaw0;g.updateWorldMatrix(true,true);const logical=new THREE.Box3().setFromObject(g);if(logical.min.z<2||logical.max.z>195)continue;g.position.copy(worldPoint(x,height(x,z),z));g.rotation.y=yaw0+turnAngle(z);g.updateWorldMatrix(true,true);const b=new THREE.Box3().setFromObject(g);if(massifCollisions.some(m=>overlaps(b,m.box,1.2))||placed.some(a=>overlaps(a,b,2)))continue;const gate=worldPoint(center(200),0,200);if(b.max.x>gate.x-11&&b.min.x<gate.x+17&&b.max.z>gate.z-48&&b.min.z<gate.z+48)continue;
 // Refresh logical-space colliders before restoring the visual transform.
 g.position.set(x,height(x,z),z);g.rotation.y=yaw0;refreshSiteColliders(g);g.position.copy(worldPoint(x,height(x,z),z));g.rotation.y=yaw0+turnAngle(z);g.updateWorldMatrix(true,true);placed.push(b);found=true;break;}
 if(!found){g.position.set(x0,height(x0,z0),z0);g.rotation.y=yaw0;refreshSiteColliders(g);g.position.copy(worldPoint(x0,height(x0,z0),z0));g.rotation.y=yaw0+turnAngle(z0);console.warn('Heritage: no clear relocation',z0);}
}
// Orient only after final site placement, leaving collision axes unchanged.
for(const g of protectedSites){
 const {monument,columns}=g.userData;
 if(monument)heritageArt.monument(g,monument,roadYaw(g.position.x,g.position.z,roadLine));
 if(columns)heritageArt.ruins(g);
 if(columns)for(const {x,z,h} of columns){
  const p=g.localToWorld(new THREE.Vector3(x,0,z));
  heritageArt.column(g,x,z,h,roadYaw(p.x,p.z,roadLine)-g.rotation.y);
 }
}
 freezeScenery(initialScenery);

}
const playerFrame=new THREE.Group();scene.add(playerFrame);playerFrame.add(player);

const modifiers=bindModifiers(document.querySelector("#modifiers"));
hero.rings=new Set();
const syncRings=bindRingControls(document.querySelector('#abilities'),modifiers,
  new URLSearchParams(location.search).get('previewRings')==='1');
syncRings(hero.rings);
const joystick=document.querySelector('#joystick'),knob=document.querySelector('#joystick-knob'),joy=new THREE.Vector2();let pid=null;
function moveJoy(e){const b=joystick.getBoundingClientRect(),radius=b.width*.32;joy.set((e.clientX-b.left-b.width/2)/radius,(e.clientY-b.top-b.height/2)/radius);if(joy.length()>1)joy.normalize();knob.style.transform=`translate(-50%, -50%) translate(${joy.x*radius}px,${joy.y*radius}px)`;}
joystick.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;joystick.setPointerCapture(pid);moveJoy(e);});joystick.addEventListener('pointermove',e=>{if(e.pointerId===pid)moveJoy(e);});function reset(e){if(e.pointerId!==pid)return;pid=null;joy.set(0,0);knob.style.transform='translate(-50%, -50%)';}for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,reset);

const keys=new Set();addEventListener('keydown',e=>keys.add(e.code));addEventListener('keyup',e=>keys.delete(e.code));
let first=false,yaw=0,pitch=.24,drag=null,lx=0,ly=0;
// Keep movement in the character's reference frame, even on the curved road.
const viewDirection=new THREE.Vector3(), focus=new THREE.Vector3();
const nearby=[], mountainPoint=new THREE.Vector3();
let orbit=0, tilt=0, returning=false, distance=5.8;
let returnTime=0, startOrbit=0, startTilt=0;
function resetView(){
 orbit=tilt=0;
 returning=false;
 distance=5.8;
 drag=null;
}
const motor=createMotor(),lock=createLockOn(trainingRange);
const input=new THREE.Vector2();
function movementInput(){
 const x=joy.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const z=-joy.y+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
 return input.set(x,z);
}
function hasMovementInput(){
 return movementInput().length()>deadZone;
}
function defenseStep(actor,x,z){
 const clear=libraryRoom?libraryFree:free;
 if(!clear(x,z))return false;
 const y=libraryRoom?0:groundY(x,z);
 if(!Number.isFinite(y)||Math.abs(y-actor.position.y)>stepHeight)return false;
 actor.position.set(x,y,z);
 return true;
}
function movePlayer(dt,canEnter,floor){
 dt=actions.localTime(dt);
 if(!dt)return false;
 if(playerTarget.reaction.falling)motor.reset();
 const {x,y:z}=movementInput();
 const radius=Math.hypot(x,z);
 const technique=actions.manual&&actions.manual!=='guard';
 if(technique)motor.reset();
 const scale=!playerTarget.reaction.falling&&!technique&&radius>deadZone ? pace(radius,actions.manual?2.25:7)/radius*(actions.staggered?.24:1) : 0;
 const heading=lock.begin(player.position,yaw,actions,targets,motor);
 const s=Math.sin(heading), c=Math.cos(heading);
 const d=motor.advance(dt,(s*z-c*x)*scale,(c*z+s*x)*scale);
 lock.curve(d);
 if(!libraryRoom)for(const npc of targets)slide(player.position,npc.position,d,npc.separation);
 const p=player.position, oldX=p.x, oldZ=p.z;
 player.rotation.y=yaw;
 // A valid chord can have an invalid axis-aligned intermediate point.
 const clear=lock.target&&d.x&&d.z&&canEnter(p.x+d.x,p.z+d.z);
 const blockedX=!clear&&d.x!==0 && !canEnter(p.x+d.x,p.z);
 if(!blockedX)p.x+=d.x;
 const blockedZ=!clear&&d.z!==0 && !canEnter(p.x,p.z+d.z);
 if(!blockedZ)p.z+=d.z;
 motor.block(blockedX,blockedZ);
 if(technique)playerTarget.defense.manual.move(dt,defenseStep);
 yaw=lock.face(p,yaw,dt);
 updateBody(dt,oldX,oldZ,floor ? floor(p.x,p.z) : 0);
 return radius>deadZone || p.x!==oldX || p.z!==oldZ;
}
function rotateView(dx,dy){
 if(lock.target)return;
 if(first || hasMovementInput()){
  yaw-=dx*.006;
  pitch=THREE.MathUtils.clamp(pitch+dy*.004,first?-1.2:-.08,first?1.2:.65);
  return;
 }
 returning=false;
 orbit-=dx*.006;
 tilt=THREE.MathUtils.clamp(pitch+tilt+dy*.004,-.08,.65)-pitch;
}
function follow(dt,moving){
 if(moving && !returning && (orbit || tilt)){
  startOrbit=Math.atan2(Math.sin(orbit),Math.cos(orbit));
  startTilt=tilt;
  returnTime=0;
  returning=true;
 }
 if(returning){
  returnTime+=dt;
  const remaining=1-THREE.MathUtils.smoothstep(returnTime,0,.48);
  orbit=startOrbit*remaining;
  tilt=startTilt*remaining;
  if(!remaining)returning=false;
 }
}

// Use logical collision proxies, not free(), which changes gate state.
function cameraBlocked(x,y,z){
 if(libraryRoom){
  const forge=libraryRoom.userData.kind==='forge';
  if(libraryRoom.userData.kind==='temple'?Math.abs(x)>libraryRoom.userData.halfW||Math.abs(z)>libraryRoom.userData.halfD:forge?Math.max(Math.abs(x),Math.abs(z))>29:Math.hypot(x,z)>18.7)return true;
  for(const [cx,cz,r,w,d] of interiorObstacles){
   if(w!==undefined ? Math.abs(x-cx)<w+.27 && Math.abs(z-cz)<d+.27
                    : Math.hypot(x-cx,z-cz)<r+.27)return true;
  }
  return false;
 }
 if(z>=farBank&&!villageBounds(x-bridgeAxis,z,.2))return true;
 if(z>=farBank&&templeSolid(x-bridgeAxis,z,.23))return true;
 if(z>=farBank&&hitsSentinel(x-bridgeAxis,z,.23))return true;
 if(z>=farBank&&plainGroup?.userData.ruins&&hitsRuins(plainGroup.userData.ruins,x-bridgeAxis,z,.23,y-.23))return true;
 if(z>nearBank-1 && hitsAnchor(x-bridgeAxis,z,.23)&&y<bridgeLevel+4.55)return true;
 if(z>=199.4 && z<=215.6){
  const side=x-center(z);
  if(Math.abs(side)>4.55)return true;
 }
 if(z>215 && (forgeClear(x,z)<18.3 || Math.hypot(x-libraryPlot.x,z-libraryZ)<17.7))return true;
 if(z<200){
  const v=worldPoint(x,0,z,mountainPoint);
  for(const m of massifCollisions){
   if(((v.x-m.x)/(m.rx+.27))**2+((v.z-m.z)/(m.rz+.27))**2<1.12)return true;
  }
 }
 for(const c of nearby){
  if(y>c.world.min.y-.25 && y<c.world.max.y+.25 && localHit(c,x,z,.25))return true;
 }
 return y<groundY(x,z)+.4;
}
function placeCamera(dt,moving){
 const p=player.position;
 const tracking=lock.camera(p,yaw,dt),weight=lock.blend;
 if(first&&!weight){
  player.visible=false;
  camera.position.copy(p);
  camera.position.y+=2.12;
  viewDirection.set(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(focus.copy(camera.position).add(viewDirection));
  return;
 }
 follow(dt,moving||!!lock.target);
 const angle=tracking+orbit;
 const elevation=THREE.MathUtils.clamp(pitch+tilt,first?-1.2:-.08,first?1.2:.65);
 const boomPitch=first?.24:elevation;
 const slope=Math.tan(boomPitch+weight*(.42-.012*lock.span-boomPitch));
 viewDirection.set(Math.sin(angle),0,Math.cos(angle));
 focus.copy(p);
 const baseHeight=first?2.12:1.85;
 focus.y+=baseHeight+weight*(1.47-baseHeight);
 const freeDistance=libraryRoom?5.8:5.8-2.3*caveDarkness(p.z);
 const limit=freeDistance+weight*(4.35+.29*lock.span-freeDistance);
 nearby.length=0;
 if(!libraryRoom){
  const range=limit+.25;
  for(const c of solids){
   const {min,max}=c.world;
   if(p.x>=min.x-range && p.x<=max.x+range && p.z>=min.z-range && p.z<=max.z+range)nearby.push(c);
  }
 }
 // Sweep from the player, including the endpoint. Pull in immediately, ease back out.
 let allowed=limit;
 const steps=Math.ceil(limit/.2);
 for(let i=1;i<=steps;i++){
  const q=limit*i/steps;
  if(cameraBlocked(p.x-viewDirection.x*q,focus.y+slope*q,p.z-viewDirection.z*q)){
   allowed=Math.max(.08,q-.22);
   break;
  }
 }
 distance=Math.min(allowed, distance+(allowed-distance)*(1-Math.exp(-dt*9)));
 const back=first?distance*weight:distance;
 player.visible=!first||weight>.55;
 camera.position.copy(focus).addScaledVector(viewDirection,-back);
 // When a wall shortens the boom, gain height to keep the feet in view.
 camera.position.y+=slope*back+weight*Math.max(0,2.9-distance)*(1+.08*lock.span);
 const lead=1.2+weight*(.45*lock.span-1.2);
 focus.addScaledVector(viewDirection,lead*(1-weight));
 if(weight){
  focus.x+=Math.sin(yaw)*lead*weight;
  focus.z+=Math.cos(yaw)*lead*weight;
  focus.y-=.29*weight;
 }
 if(first)focus.y-=Math.tan(elevation)*lead*(1-weight);
 if(libraryRoom)camera.lookAt(focus);
}
const button=document.createElement('button');button.textContent='Visão: terceira pessoa';button.style.cssText='position:fixed;left:8px;top:115px;z-index:1000;background:#303c39;color:white;border:1px solid #a98b50;padding:8px;border-radius:5px';document.body.append(button);button.onclick=()=>{resetView();first=!first;pitch=first?0:.24;player.visible=!first;button.textContent=first?'Visão: primeira pessoa':'Visão: terceira pessoa';};
const canvas=renderer.domElement;canvas.addEventListener('pointerdown',e=>{if(drag!==null)return;drag=e.pointerId;lx=e.clientX;ly=e.clientY;canvas.setPointerCapture(drag);});canvas.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;rotateView(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY;});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===drag)drag=null;});
// Local windblown dust: pooled soft sprites, no external textures.
const dustRandom=rng(213781),dustCanvas=document.createElement('canvas');
dustCanvas.width=dustCanvas.height=128;
const dc=dustCanvas.getContext('2d');
const dg=dc.createRadialGradient(64,64,0,64,64,63);
dg.addColorStop(0,'rgba(255,255,255,.65)');dg.addColorStop(.35,'rgba(255,255,255,.42)');dg.addColorStop(.7,'rgba(255,255,255,.12)');dg.addColorStop(1,'rgba(255,255,255,0)');dc.fillStyle=dg;dc.fillRect(0,0,128,128);
const dustMap=new THREE.CanvasTexture(dustCanvas);dustMap.colorSpace=THREE.SRGBColorSpace;
const dustPool=[];let windTime=0,windSpawn=0;
for(let i=0;i<64;i++){
 const fine=i>=40;const mat=new THREE.SpriteMaterial({map:dustMap,color:fine?0xc8b69b:0xb6a58a,transparent:true,opacity:0,depthWrite:false,depthTest:true,fog:true});
 const sprite=new THREE.Sprite(mat);sprite.visible=false;scene.add(sprite);dustPool.push({sprite,fine,age:0,life:0});
}
function updateDust(dt){
 windTime+=dt;const gust=Math.pow(Math.max(0,Math.sin(windTime*.42+Math.sin(windTime*.17))),3);const speed=.65+gust*3.1;const angle=.55+.22*Math.sin(windTime*.11);const wx=Math.cos(angle),wz=Math.sin(angle);
 windSpawn+=dt*(2+gust*11);
 while(windSpawn>=1){windSpawn--;const d=dustPool.find(q=>!q.sprite.visible);if(!d)break;
 const z=THREE.MathUtils.clamp(player.position.z+(dustRandom()-.5)*44,1,LENGTH-1);const x=center(z)+(dustRandom()<.5?-1:1)*(4.8+dustRandom()*12);
 d.sprite.position.set(x,height(x,z)+.12,z);d.age=0;d.life=3+dustRandom()*4;d.seed=dustRandom()*6.28;d.lift=.12+dustRandom()*.35;d.size=d.fine?.09+dustRandom()*.15:1.1+dustRandom()*1.8;d.sprite.visible=true;
 }
 for(const d of dustPool){if(!d.sprite.visible)continue;d.age+=dt;const t=d.age/d.life,p=d.sprite.position;if(t>=1||Math.abs(p.z-player.position.z)>55){d.sprite.visible=false;continue;}
 const swirl=Math.sin(windTime*1.7+d.seed);p.x+=dt*(wx*speed+swirl*.35);p.z+=dt*(wz*speed+Math.cos(windTime+d.seed)*.35);p.y=Math.max(height(p.x,p.z)+.12,p.y+dt*(d.lift*(1-t)-.12*t+swirl*.08));
 const size=d.size*(.7+t*1.4);d.sprite.scale.set(size*(d.fine?1:1.8),size*(d.fine?1:.48),1);d.sprite.material.rotation=d.seed*.12+swirl*.1;d.sprite.material.opacity=Math.sin(Math.PI*t)*(d.fine?.24:.19)*(.55+.45*gust);
 }
}


// Forest: single terrain surface, vertex-blended soil and grass; no road overlay.
let forestMaterial,dryMaterial,vegetation,trunkProxy;
function forestGround(z0,x0){const p=[],uv=[],col=[],idx=[],n=25,m=20;for(let j=0;j<=n;j++){const z=z0+j,roadX=center(z);for(let i=0;i<=m;i++){const x=roadX+x0+i/m*40;const d=Math.abs(x-roadX);const a=THREE.MathUtils.smoothstep(d,3.1+noise2(x*.3,z*.3),6.5);const t=forestBlend(z);const clear=1-THREE.MathUtils.smoothstep(Math.hypot(x-forest.libraryX,z-libraryZ),17,23);const green=a*t*(inForest(z)&&forest.access(x,z) ? .12 : 1)*(1-Math.max(clear,1-THREE.MathUtils.smoothstep(forgeClear(x,z),19,24))*.8);const v=.85+.24*noise2(x*.2,z*.2);p.push(x,height(x,z),z);uv.push(x/8,z/8);col.push(v*(.95-.47*green),v*(.82+.20*green),v*(.65-.36*green));if(i<m&&j<n){const k=j*(m+1)+i;idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,z0>=dryStart?dryMaterial(g):forestMaterial);mesh.receiveShadow=true;return mesh;}
// Procedural bark, tapered curved limbs and individual folded leaves.
const barkCanvas=document.createElement('canvas');barkCanvas.width=barkCanvas.height=1024;
const bc=barkCanvas.getContext('2d'),br=rng(21601);bc.fillStyle='#74634c';bc.fillRect(0,0,1024,1024);
for(let i=0;i<1700;i++){let x=br()*1024;bc.beginPath();bc.moveTo(x,0);for(let y=16;y<=1024;y+=16){x+=(br()-.5)*9;bc.lineTo(x,y);}bc.strokeStyle=br()<.5?'rgba(30,22,15,.22)':'rgba(190,165,125,.16)';bc.lineWidth=1+br()*6;bc.stroke();}
// Broken grooves and knots break up the long fibres in the bark normal map.
for(let i=0;i<620;i++){
 const x=br()*1024,y=br()*1024,w=2+br()*8;
 bc.strokeStyle='rgba(35,24,15,.31)';
 bc.lineWidth=1+br()*3;
 bc.beginPath();bc.ellipse(x,y,w,5*w,br()*.28-.14,0,Math.PI*2);bc.stroke();
}
const barkTex=new THREE.CanvasTexture(barkCanvas);barkTex.colorSpace=THREE.SRGBColorSpace;barkTex.wrapS=barkTex.wrapT=THREE.RepeatWrapping;
const bark=pbrSurface(new THREE.MeshStandardMaterial({map:barkTex,color:0xc0b29a,roughness:1}),2,.95,0,null,512);

const forestWind={value:0};


// Forest heritage: shared procedural surfaces and exterior-only buildings.
const hutSites=forest.huts;
function hutReserve(x,z,pad=0){return hutSites.some(h=>Math.abs(x-h.x)<h.d/2+1.3+pad&&Math.abs(z-h.z)<h.w/2+1.3+pad);}
let hutMats;
function hutMaterials(...args){return finishSteps(hutMaterialsSteps(...args));}
function* hutMaterialsSteps(){if(hutMats)return hutMats;function* surface(seed,straw){const r=rng(seed),c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d');g.fillStyle=straw?'#8c7545':'#594435';g.fillRect(0,0,2048,2048);for(let i=0;i<24000;i++){if(i%1000===0)yield;const x=r()*2048,y=r()*2048,v=straw?95+r()*95:45+r()*65;g.strokeStyle=`rgba(${v+20},${v+7},${v-15},${.12+r()*.4})`;g.lineWidth=1+r()*5;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*(straw?12:25),y+15+r()*(straw?100:360));g.stroke();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return yield* pbrSurfaceSteps(new THREE.MeshStandardMaterial({map:t,roughness:.95}),2,.94,0,null,2048);}
const wood=yield* surface(2221,false),straw=yield* surface(2222,true),dark=wood.clone();dark.color.set(0x82705b);return hutMats={wood,straw,dark,stone:new THREE.MeshStandardMaterial({color:0x777166,roughness:1}),black:new THREE.MeshStandardMaterial({color:0x181611,roughness:1}),metal:new THREE.MeshStandardMaterial({color:0x39352d,metalness:.65,roughness:.65})};}
let rusticMats;function rusticMaterials(m){if(rusticMats)return rusticMats;const timber=m.wood.clone(),trim=m.wood.clone(),doorMat=m.wood.clone();timber.color.set(0xe0cdb2);trim.color.set(0xbba17f);doorMat.color.set(0xb49a79);return rusticMats={timber,trim,doorMat,stone:m.stone,glass:new THREE.MeshStandardMaterial({color:0x263a35,roughness:.28,metalness:.15})};}
function buildHuts(tile,k,j){const z0=k*100+15+j*25;for(const h of hutSites){if(h.z<z0||h.z>=z0+25)continue;const m=hutMaterials(),r=rng(22200+h.i),g=new THREE.Group(),w=h.w,d=h.d,H=2.8+h.i%3*.18;g.position.set(h.x,height(h.x,h.z),h.z);g.rotation.y=-h.side*Math.PI/2;tile.add(g);const unit=new THREE.BoxGeometry(1,1,1),batches=new Map();function box(x,y,z,a,b,c,mat,rx=0,rz=0){const o=new THREE.Object3D();o.position.set(x,y,z);o.scale.set(a,b,c);o.rotation.set(rx,0,rz);o.updateMatrix();if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(o.matrix.clone());}function beam(a,b,t,mat=m.dark){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),o=new THREE.Object3D();o.position.copy(A).add(B).multiplyScalar(.5);o.scale.set(t,v.length(),t);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.updateMatrix();if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(o.matrix.clone());}

const {timber,trim,doorMat,glass,stone}=rusticMaterials(m),iron=m.metal;
const roofRise=2.05+h.i%3*.15, eave=d/2+.45, half=w/2+.45;
for(let x=-w/2;x<w/2;x+=.48)for(const z of [-d/2,d/2])box(x+.22,-.22+r()*.08,z,.45,.66+r()*.14,.48,stone,0,(r()-.5)*.09);
for(let z=-d/2;z<d/2;z+=.48)for(const x of [-w/2,w/2])box(x,-.22,z+.22,.48,.68,.45,stone,(r()-.5)*.1);
for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])box(x,H/2,z,.26,H+.25,.26,trim,0,(r()-.5)*.025);
for(const side of [-1,1]){
 const z=side*d/2, face=z+side*.13;
 for(let x=-w/2+.12;x<w/2;x+=.24){const top=h.ruin?.65+r()*H*.8:H,door=side===1&&Math.abs(x)<.76,win=Math.abs(Math.abs(x)-w*.30)<.53;
 if(h.ruin){if(r()>.23)box(x,top/2,z,.225,top,.18,timber,0,(r()-.5)*.13);continue;}
 if(door){box(x,1.08,z,.225,2.16,.20,doorMat);box(x,(H+2.16)/2,z,.225,H-2.16,.18,timber);}
 else if(win){box(x,.53,z,.225,1.06,.18,timber);box(x,(H+2.12)/2,z,.225,H-2.12,.18,timber);box(x,1.59,z-side*.035,.24,1.06,.12,glass);}
 else box(x,H/2,z,.225,H,.18,timber,0,(r()-.5)*.009);
 }
 for(let zz=-d/2+.12;zz<d/2;zz+=.24){const top=h.ruin?.5+r()*H:H+roofRise*(1-Math.abs(zz)/eave);if(!h.ruin||r()>.28)box(side*w/2,top/2,zz,.18,top,.225,timber);}
 if(!h.ruin){box(0,.24,face,w,.20,.22,trim);box(0,H-.08,face,w,.24,.23,trim);for(const x of [-w*.30,w*.30]){for(const dx of [-.56,0,.56])box(x+dx,1.59,face,.12,1.20,.18,trim);for(const y of [1.02,1.59,2.16])box(x,y,face,1.24,.12,.18,trim);box(x,.98,face+side*.06,1.36,.13,.31,trim);for(const k of [-1,1]){box(x+k*.78,1.59,face,.36,1.13,.13,doorMat);for(const yy of [1.22,1.96])box(x+k*.78,yy,face+side*.08,.36,.08,.08,iron);}}
 if(side===1){for(const x of [-.82,.82])box(x,1.1,face,.18,2.25,.23,trim);box(0,2.24,face,1.83,.20,.25,trim);for(const yy of [.35,1.8]){box(0,yy,face,1.42,.13,.11,trim);box(-.49,yy,face+.08,.38,.10,.06,iron);}box(.48,1.08,face+.12,.12,.15,.12,iron);box(0,.06,face+.18,1.9,.16,.55,stone);}
 for(const k of [-1,1])beam([k*(w/2-.13),.35,face],[k*(w/2-.7),H-.15,face],.16,trim);
 }
 for(let x=-half;x<=half;x+=.62){if(h.ruin&&r()<.55)continue;beam([x,H,side*eave],[x,H+roofRise,0],.17,trim);}
 const slope=Math.atan2(roofRise,eave),len=Math.hypot(roofRise,eave);
 // Continuous overlapping thatch courses, plus individually angled straw bundles.
 for(let t=0;t<13;t++){if(h.ruin&&(t>5||r()<.35))continue;const f=(t+.5)/13;for(let x=-half+.12;x<half;x+=.25){if(h.ruin&&r()<.38)continue;box(x,H+roofRise*(1-f)+.16,side*f*eave,.27,.24+r()*.10,len/13+.16,m.straw,side*slope+(r()-.5)*.07);}}
 for(let n=0;n<Math.floor(w*190);n++){const f=r(),x=(r()*2-1)*half;if(h.ruin&&(f>.43||r()<.6))continue;const z=side*f*eave,y=H+roofRise*(1-f)+.32;box(x,y,z,.018+r()*.026,.025+r()*.035,.18+r()*.28,m.straw,side*slope+(r()-.5)*.12,(r()-.5)*.18);}
 if(!h.ruin)for(let x=-half;x<half;x+=.065){const f=.99+r()*.045;box(x,H+roofRise*(1-f)+.12,side*f*eave,.045,.07,.25+r()*.20,m.straw,side*slope+(r()-.5)*.24);}
}
if(!h.ruin){for(let x=-half;x<half;x+=.18)box(x,H+roofRise+.23,0,.20,.30,.52,m.straw,0,(r()-.5)*.13);for(const x of [-w/2,w/2]){box(x,H-.12,0,.23,.22,d+.12,trim);beam([x,H, -eave],[x,H+roofRise,0],.19,trim);beam([x,H+roofRise,0],[x,H,eave],.19,trim);}}
else for(let n=0;n<20;n++){const x=(r()-.5)*w,z=(r()-.5)*d;box(x,.12+r()*.23,z,.17,.19,1+r()*2,trim,0,(r()-.5)*.3);}
for(const [mat,items] of batches){const o=new THREE.InstancedMesh(unit,mat,items.length);items.forEach((v,i)=>o.setMatrixAt(i,v));o.computeBoundingBox();o.computeBoundingSphere();o.castShadow=o.receiveShadow=true;g.add(o);}
// Collision is in logical forest coordinates, before rigidExit transforms the tile.
const proxy=new THREE.Mesh(new THREE.BoxGeometry(w+.35,H+1,d+.35));proxy.position.set(h.x,g.position.y+H/2,h.z);proxy.rotation.y=g.rotation.y;collider(proxy);solids[solids.length-1].chunk=k;proxy.geometry.dispose();
}}

const forestWorld={rng,center,noise2,forgeClear,hutReserve,hutSites,forest};
function populateForest(group,k,tile){
 plantTile(THREE,group,k,tile,forestWorld,vegetation,(x,y,z,w,h)=>{
  const proxy=new THREE.Mesh(trunkProxy,bark);
  proxy.position.set(x,y+h*.36,z);
  proxy.scale.set(w,h*.72,w);
  collider(proxy);
  solids[solids.length-1].chunk=k;
 });
}
// The bridge is shared by both banks, independent of the streamed terrain.
const crossingAssets={
 axis:bridgeAxis,level:bridgeLevel,terrain:height,rng,noise:noise2,ground:groundMat,
 masonry:stone,wood:bark,rock:cliffMaterial(stone,bridgeLevel),
 rope:new THREE.MeshStandardMaterial({map:barkTex,color:0xffedca,roughness:1}),
 ropeWrap:new THREE.MeshStandardMaterial({map:barkTex,color:0xceba92,roughness:1})
};

let bridgeGroup=null,plainGroup=null;
function attachLandscape(g){
 rigidExit(g);scene.add(g);freezeScenery(g);sun.shadow.needsUpdate=true;
}
const bridgeResources={
 initialRegion:activeRegion,
 schedule:callback=>requestAnimationFrame(callback),
 *load(region){
  if(region===2){
   plainGroup=new THREE.Group();
   yield* buildPlain(THREE,plainGroup,crossingAssets);
   pave(THREE,plainGroup.children[0],rng);yield;
   const mineral=yield* heritageArt.sentinel(plainGroup,crossingAssets);yield;
   yield* buildRuins(THREE,plainGroup,crossingAssets,mineral);
   const horizon=buildHorizon(THREE,plainGroup,crossingAssets);
   buildFoothills(THREE,plainGroup,crossingAssets,horizon);
   buildGateways(THREE,plainGroup,crossingAssets);
   yield* sanctuary.place(plainGroup,crossingAssets);yield;
   yield* placeEquipment();
   attachLandscape(plainGroup);
   scene.add(arsenal);
   yield* showTrainingPartner();
  }else{
   // The first crossing now includes texture preparation. Share the
   // frame budget across material and terrain batches, including retries.
   let start=performance.now();
   for(const _ of caveResources.load(region)){
    if(performance.now()-start>=16){yield;start=performance.now();}
   }
   for(const k of regionChunks[region])chunks.get(k).group.visible=true;
  }
 },
 release(region){
  if(region===2){
   targets.clear();supernaturalTargets.clear();partnerFrame.removeFromParent();
   arsenal.removeFromParent();
   if(plainGroup)disposeAssembly(plainGroup);
   sanctuary.release();
   plainGroup=null;
  }else{
   for(const k of regionChunks[1])dropChunk(k);
   releaseExteriors();
  }
  sun.shadow.needsUpdate=true;
 },
 failed(error){
  console.error('Passage streaming failed',error);
  notify('Não foi possível abrir a passagem. Volte à margem para tentar novamente.');
 }
};
const crossing=passage(bridgeResources);
// No placeholder landscapes. Register the actual builders here when available.
const roads=createRoutes({...bridgeResources,destinations});
function updatePassage(p){
 const visible=p.z>nearBank-115&&p.z<farBank+115;
 if(visible&&!bridgeGroup){
  bridgeGroup=new THREE.Group();
  buildBridge(THREE,bridgeGroup,crossingAssets);
  attachLandscape(bridgeGroup);
 }else if(!visible&&bridgeGroup){
  disposeAssembly(bridgeGroup);bridgeGroup=null;sun.shadow.needsUpdate=true;
 }
 if(p.z<nearBank-1||activeRegion===0)return;
 crossing.update(p.x-bridgeAxis,p.y-deckY(bridgeLevel,p.z),p.z);
 activeRegion=crossing.region;
 if(activeRegion===2)roads.update(p.x-bridgeAxis,p.z);
}
const gorgeColor=new THREE.Color(0xa3b0b4);
const forestFogColor=new THREE.Color(0x66776a), originalFogColor=new THREE.Color(0xa5b5c0);
const forestFrustum=new THREE.Frustum(),forestProjection=new THREE.Matrix4();
const fogForward=new THREE.Vector3(),fogCenter=new THREE.Vector3();
// Monumental rock-cut passage: one connected mesh, open at both ends.
let tunnel;
function prepareTunnel(){
 if(tunnel)return;
const gateGround=strip(200,215,60,24,()=>5.15,groundMat);gateGround.visible=true;scene.add(gateGround);rigidExit(gateGround);
tunnel=new THREE.Group();rigidExit(tunnel);scene.add(tunnel);
const tunnelMat=pbrSurface(new THREE.MeshStandardMaterial({map:rockTex,roughness:1,side:THREE.DoubleSide,vertexColors:true}),3,.96,0,null,1024);
const tp=[],tu=[],tc=[],ti=[],N=48,R=60;
// Open-bottom rectangular cross section, with softened corners and geological variation.
function portalSection(i){const t=i/N; if(t<.25)return [-5,12*t/.25];if(t<.75)return [-5+10*(t-.25)/.5,12];return [5,12*(1-t)/.25];}
function portalPoint(j,i,outer){const z=200+15*j/R;let [x,y]=portalSection(i);const n=noise2(i*.24,j*.16)-.5; x+=n*.24;y+=n*.28*Math.min(1,y);if(outer){const side=x/5; x=side*(42+5*noise2(i*.18,j*.13));y=y/12*(36+7*noise2(i*.13+5,j*.12));}return [center(z)+x,height(center(z),z)+y-.18,z];}
function pv(v,shade){tp.push(...v);tu.push((v[0]+v[2]*.37)*.22,(v[1]+v[2]*.17)*.22);tc.push(shade,shade,shade);}
function quad(a,b,c,d){ti.push(a,b,c,a,c,d);}
for(let layer=0;layer<2;layer++){const off=tp.length/3;for(let j=0;j<=R;j++)for(let i=0;i<=N;i++){pv(portalPoint(j,i,layer),layer?.88:.10+.75*Math.pow(Math.abs(j-R/2)/(R/2),2.2));if(j<R&&i<N){const k=off+j*(N+1)+i;quad(k,k+1,k+N+2,k+N+1);}}}
// Continuous cliff faces connecting the carved opening to the mountain envelope.
for(const j of [0,R]){const off=tp.length/3;const rows=20;for(let r=0;r<=rows;r++)for(let i=0;i<=N;i++){const a=portalPoint(j,i,0),b=portalPoint(j,i,1),t=r/rows;const v=a.map((q,k)=>THREE.MathUtils.lerp(q,b[k],t));v[2]+=(j===0?-1:1)*Math.sin(Math.PI*t)*(j===0?3.2+5.4*noise2(i*.17,r*.13)+2.0*noise2(i*.47,r*.39):.7+1.6*noise2(i*.22,r*.19));pv(v,.84+.13*noise2(i*.31,r*.28));if(r<rows&&i<N){const k=off+r*(N+1)+i;quad(k,k+1,k+N+2,k+N+1);}}}
const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(tp,3));tg.setAttribute('uv',new THREE.Float32BufferAttribute(tu,2));tg.setAttribute('color',new THREE.Float32BufferAttribute(tc,3));tg.setIndex(ti);tg.computeVertexNormals();const shell=new THREE.Mesh(tg,tunnelMat);shell.castShadow=true;shell.receiveShadow=true;tunnel.add(shell);
 freezeScenery(tunnel);freezeScenery(gateGround);
}
// Fade the sky texture and non-fogged surfaces with the same distance
// envelope as the black fog. Keep the HUD and pointer input independent.
let lastDark=0;
function blendCaveFog(dark){
 if(dark!==lastDark){
  canvas.parentElement.style.backgroundColor=dark?'black':'';
  canvas.style.opacity=dark?String(1-dark):'';
  lastDark=dark;
 }
 if(!dark)return;
 scene.fog.color.multiplyScalar(1-dark);
 scene.fog.near*=1-dark;
 scene.fog.far=THREE.MathUtils.lerp(scene.fog.far,.05,dark);
}
function updateForestFog(dt){forestWind.value+=dt;const z=player.position.z,t=activeRegion!==0;const dark=cave.darkness;const forestFade=t?THREE.MathUtils.smoothstep(z,207.5,215):0;scene.fog.color.copy(originalFogColor).lerp(forestFogColor,forestFade);scene.background=t?scene.fog.color:skyTex;scene.fog.near=THREE.MathUtils.lerp(80,25,forestFade);scene.fog.far=THREE.MathUtils.lerp(800,72,forestFade);ambient.intensity=THREE.MathUtils.lerp(1.55,.025,dark);sun.intensity=THREE.MathUtils.lerp(2.85,.015,dark);if(tunnel)tunnel.visible=activeRegion===0||Math.abs(z-207.5)<190;camera.getWorldDirection(fogForward);fogHiddenCount=0;const ax=Math.abs(fogForward.x),ay=Math.abs(fogForward.y),az=Math.abs(fogForward.z);
 blendCaveFog(dark);
 if(z>nearBank-45){
  const routeFog=activeRegion===2?roads.fog(player.position.x-bridgeAxis,z):0;
  const haze=Math.max(mist(z),routeFog);
  scene.fog.color.lerp(gorgeColor,.54*THREE.MathUtils.smoothstep(z,nearBank-45,nearBank)+.46*haze);
  scene.fog.near-=20*haze;
  scene.fog.far-=48*haze+14*routeFog;
 }
 if(t)forestFrustum.setFromProjectionMatrix(forestProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const chunk of chunks.values()){
  if(!chunk.group.visible)continue;
  for(const {o,bounds,center,extent} of chunk.fogMeshes){
   const depth=fogCenter.subVectors(center,camera.position).dot(fogForward);
   const radius=ax*extent.x+ay*extent.y+az*extent.z;
   let visible=depth-radius<=scene.fog.far+28;
   const vegetation=o.userData.forest;
   if(vegetation&&visible){
    // Match fog depth at the nearest edge, including oblique views.
    const dx=Math.max(0,Math.abs(fogCenter.x)-extent.x);
    const dz=Math.max(0,Math.abs(fogCenter.z)-extent.z);
    const inView=depth+radius>0&&forestFrustum.intersectsBox(bounds);
    visible=depth-radius<vegetation.limit && dx*dx+dz*dz<112*112 && (o.castShadow||inView);
    // A wide tile's bounding sphere may still intersect behind the camera.
    // Retain its shadow casters, but omit high detail outside the view.
    const detailDistance=inView?dx*dx+dz*dz:Infinity;
    if(visible&&forestDetail(o,detailDistance)&&o.castShadow)sun.shadow.needsUpdate=true;
   }
   if(o.visible!==visible && o.castShadow)sun.shadow.needsUpdate=true;
   o.visible=visible;
   if(!visible)fogHiddenCount++;
  }
 }
}
// Reserved library plot: front local +Z faces the closest road point.
const libraryPlot={x:forest.libraryX,z:libraryZ,radius:17,yaw:-Math.PI/2};

function interiorFloor(...args){return finishSteps(interiorFloorSteps(...args));}
function* interiorFloorSteps(room,marble,resolution=1024){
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
 return yield* pbrSurfaceSteps(new THREE.MeshStandardMaterial({map:tex,roughness:1}),marble?1.5:2.8,marble?.30:.76,0,room.userData.floorTextures,resolution);
}
function floorSlab(room,material,x,z,w,d,circular=false){
 const g=circular?new THREE.CircleGeometry(w/2,96):new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+x)/8,(p.getZ(i)+z)/8);uv.needsUpdate=true;const m=new THREE.Mesh(g,material);m.position.set(x,circular?-.018:.002,z);room.add(m);(room.userData.reflectFloors??=[]).push(m);
}
function buildLibrary(){
 const room=new THREE.Scene();room.environment=cinematicProbe?.texture||null;room.background=new THREE.Color(0x17131c);room.fog=new THREE.Fog(0x17131c,90,180);interiorObstacles.length=0;
 const gold=new THREE.MeshStandardMaterial({color:0xd7a640,metalness:.78,roughness:.29,envMap:cinematicProbe?.texture||null});
 const ivory=interiorFloor(room,true);ivory.color.set(0xd7c9ac);ivory.roughness=.38;const dark=new THREE.MeshStandardMaterial({color:0x35251e,roughness:.8});const blue=new THREE.MeshStandardMaterial({color:0x24365b,roughness:.5});const glow=new THREE.MeshStandardMaterial({color:0xffd78a,emissive:0xffb84c,emissiveIntensity:1.8});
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
 // Map the separate interior through the exterior doorway's coordinate frame.
 const art=carvings(THREE,mesh,rockTex,cinematicProbe?.texture||null);
 const origin=worldPoint(libraryPlot.x,0,libraryPlot.z);
 const angle=libraryPlot.yaw+turnAngle(libraryPlot.z);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3,x=Math.sin(a)*10.8,z=Math.cos(a)*10.8;
  const pedestal=new THREE.Group();
  pedestal.position.set(x,0,z);room.add(pedestal);
  const p=pedestal.position.clone().applyAxisAngle(upAxis,angle).add(origin);
  art.monument(pedestal,'scholar',roadYaw(p.x,p.z,roadLine)-angle,i,put);
  interiorObstacles.push([x,z,1.1]);
 }
 for(const x of [-8,8])for(const z of [-5,5]){B(dark,x,.82,z,3.8,.22,1.6);for(const dx of [-1.5,1.5])for(const dz of [-.55,.55])B(gold,x+dx,.4,z+dz,.18,.8,.18);for(let j=0;j<3;j++)B(colors[j],x+j*.6-.6,1.02,z,.48,.15,.7);interiorObstacles.push([x,z,2]);}
 art.lectern(room);for(const k of [-1,1]){put(box,dark,k*.58,1.79,0,1.2,.13,1.5,0,0,k*.13);put(box,ivory,k*.58,1.9,0,1.1,.1,1.38,0,0,k*.13);for(let j=0;j<7;j++)B(gold,k*.58,1.98,-.5+j*.15,.72,.012,.022);}interiorObstacles.push([0,0,1.9]);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.sin(a)*6.5,z=Math.cos(a)*6.5;C(gold,x,.55,z,.3,1.1);put(sphere,glow,x,1.35,z,.18,.28,.18);}
 for(const {g,m,matrices} of batches.values()){const o=new THREE.InstancedMesh(g,m,matrices.length);matrices.forEach((v,i)=>o.setMatrixAt(i,v));o.instanceMatrix.needsUpdate=true;room.add(o);}
 room.add(new THREE.HemisphereLight(0xffe6b8,0x6c688c,2.1));const light=new THREE.DirectionalLight(0xffd99b,2.4);light.position.set(4,18,7);room.add(light);const fill=new THREE.DirectionalLight(0xb4c9ff,.9);fill.position.set(-8,9,-7);room.add(fill);return room;
}
function buildForge(){
 const room=new THREE.Scene();room.userData.kind='forge';room.environment=cinematicProbe?.texture||null;room.background=new THREE.Color(0x211516);room.fog=new THREE.Fog(0x211516,95,180);interiorObstacles.length=0;
 const M=(color,metalness=0,roughness=.8)=>(new THREE.MeshStandardMaterial({color,metalness,roughness,envMap:metalness?cinematicProbe?.texture||null:null}));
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

function enhanceInterior(room){
 const kind=room.userData.kind||'library',forgeRoom=kind==='forge',temple=kind==='temple';
 const tint=forgeRoom?0xffa052:temple?[0x9dbb75,0xffd58e,0xe75b63,0xd28b62,0xc1cde8,0xad8aff,0x9ebaff,0xffe5a1,0x7cdb9a,0xffcc87][room.userData.v]:0xffe0a5;
 const owned=room.userData.floorTextures??=[];
 const floors=room.userData.reflectFloors||[];
 // Restore the approved library planar reflection.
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


const interiorObstacles=[];let libraryRoom=null,libraryReturn=null,libraryBusy=false,libraryExterior=null;
// Batch repeated architecture without changing geometry, materials or shadow flags.
function batchExterior(root){
 const batches=new Map();
 for(const o of root.children){
  if(!o.isMesh)continue;
  const g=o.geometry;
  const key=o.material.uuid+g.type+JSON.stringify(g.parameters);
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(o);
 }
 for(const parts of batches.values()){
  if(parts.length<2)continue;
  const first=parts[0];
  const batch=new THREE.InstancedMesh(first.geometry,first.material,parts.length);
  batch.castShadow=first.castShadow;
  batch.receiveShadow=first.receiveShadow;
  parts.forEach((o,i)=>{
   o.updateMatrix();
   batch.setMatrixAt(i,o.matrix);
   root.remove(o);
   if(o.geometry!==first.geometry)o.geometry.dispose();
  });
  root.add(batch);
 }
}
// Release exterior GPU allocations along with the original bank. Retain
// the generated texture sources so returning never reruns the PBR bake.
const facadeFinishes=new Map();
function facadeStone(group,marble){
 if(!facadeFinishes.has(marble)){
  const material=interiorFloor(group,marble);
  facadeFinishes.set(marble,{material,textures:group.userData.floorTextures});
 }
 const {material,textures}=facadeFinishes.get(marble);
 group.userData.floorTextures=textures;
 return material;
}
function releaseExteriors(){
 for(const group of [libraryExterior,forgeExterior]){
  if(!group)continue;
  const owned=new Set();
  group.traverse(o=>{
   if(o.material&&o.material!==hutMats?.dark)owned.add(o.material);
  });
  disposeAssembly(group);
  for(const material of owned)material.dispose();
  for(const texture of group.userData.floorTextures)texture.dispose();
 }
 libraryExterior=forgeExterior=null;
}
function libraryOutside(){if(libraryExterior)return libraryExterior;const g=new THREE.Group();rigidExit(g);const root=new THREE.Group();root.position.set(libraryPlot.x,height(libraryPlot.x,libraryZ),libraryZ);root.rotation.y=libraryPlot.yaw;g.add(root);const marble=facadeStone(g,true),gold=new THREE.MeshStandardMaterial({color:0xd7a640,metalness:.78,roughness:.29,envMap:cinematicProbe?.texture||null}),wood=hutMaterials().dark;const B=(m,x,y,z,w,h,d)=>mesh(new THREE.BoxGeometry(w,h,d),m,root,x,y,z);const C=(m,x,y,z,r,h)=>mesh(new THREE.CylinderGeometry(r,r,h,64),m,root,x,y,z);C(marble,0,.05,0,17.4,.45);C(marble,0,6.5,0,15.6,12.5);C(gold,0,12.8,0,16.1,.55);const dome=mesh(new THREE.SphereGeometry(1,64,32,0,Math.PI*2,0,Math.PI/2),gold,root,0,13,0);dome.scale.set(16,8.5,16);C(gold,0,21.7,0,.65,1.1);for(let i=0;i<16;i++){const a=i*Math.PI/8,x=Math.sin(a)*16.3,z=Math.cos(a)*16.3;if(i===0)continue;C(marble,x,6.2,z,.52,11.7);C(gold,x,.55,z,.8,.55);C(gold,x,12,z,.8,.55);}B(marble,0,4,15.2,6.5,8,1.6);for(const k of [-1,1]){B(wood,k*1.45,3.5,16.08,2.85,6.6,.32);B(gold,k*2.85,3.5,16.3,.15,6.7,.12);for(let j=0;j<4;j++)B(gold,k*1.45,1+j*1.6,16.3,2.8,.12,.13);B(gold,k*.25,3.3,16.4,.16,.55,.16);}B(gold,0,7,16.2,6.2,.35,.6);for(let i=0;i<3;i++)B(marble,0,.06+i*.08,18-i*.6,7,.16,1.1);batchExterior(root);freezeScenery(g);libraryExterior=g;return g;}
let forgeExterior=null;
function forgeOutside(){if(forgeExterior)return forgeExterior;const g=new THREE.Group();rigidExit(g);const root=new THREE.Group();root.position.set(forgeX(),height(forgeX(),FORGE_Z),FORGE_Z);root.rotation.y=-Math.PI/2;g.add(root);const stone=facadeStone(g,false),dark=stone.clone();dark.color.set(0x777078);const gold=new THREE.MeshStandardMaterial({color:0xb68a49,metalness:.75,roughness:.35,envMap:cinematicProbe?.texture||null});const B=(m,x,y,z,w,h,d)=>mesh(new THREE.BoxGeometry(w,h,d),m,root,x,y,z);B(stone,0,-.2,0,36,.8,36);B(dark,0,6,0,34,12,34);B(stone,0,12.3,0,36,.8,36);B(gold,0,11.5,0,34.4,.24,34.4);for(const k of [-1,1])for(const t of [-14,-7,7,14]){B(stone,t,5.7,k*17.2,1.5,11.4,1.5);B(stone,k*17.2,5.7,t,1.5,11.4,1.5);B(gold,t,10.9,k*17.3,1.9,.4,1.8);B(gold,k*17.3,10.9,t,1.8,.4,1.9);}B(stone,0,4.5,17.1,10,9,1.1);for(const k of [-1,1]){B(dark,k*2,3.8,17.8,3.9,7.5,.4);B(gold,k*4.1,3.8,18,.24,7.8,.3);for(let j=0;j<4;j++)B(gold,k*2,1+j*1.8,18,3.9,.14,.2);B(gold,k*.35,3.5,18.1,.2,.7,.25);}B(gold,0,7.8,18,8.5,.4,.5);for(const x of [-10,0,10]){B(dark,x,15,-9,3,5,3);B(gold,x,17.4,-9,3.4,.4,3.4);}batchExterior(root);freezeScenery(g);forgeExterior=g;return g;}
const sanctuary=ancientTemple({THREE,rng,cinematicProbe,pbrSurface,surface,
 interiorFloorSteps,interiorFloor,floorSlab,interiorObstacles});
function nearTemple(){
 return activeRegion===2&&atTemple(player.position.x-bridgeAxis,player.position.z);
}
function nearForge(){const p=player.position;return activeRegion===1&&Math.abs(p.z-FORGE_Z)<3.5&&Math.abs(p.x-(forgeX()-20))<2.8;}
const libraryButton=document.createElement('button');libraryButton.style.cssText='display:none;position:fixed;bottom:24%;left:50%;transform:translateX(-50%);z-index:1200;background:#29251c;color:#ffe2a2;border:1px solid #c8a25b;padding:12px;border-radius:7px';document.body.append(libraryButton);
const bookPanel=document.createElement('div');bookPanel.style.cssText='display:none;position:fixed;inset:10% 15%;z-index:2000;background:#211b13;color:#f3dfb1;border:2px solid #b9934e;padding:20px;overflow:auto;font:16px Georgia';bookPanel.innerHTML='<button style="float:right;padding:8px">Fechar</button><h2>Livro da Eternidade</h2><p>Este livro guarda o passado e o presente, jamais o futuro.</p><p>As crônicas desta jornada serão inscritas à medida que o mundo evoluir.</p>';document.body.append(bookPanel);bookPanel.querySelector('button').onclick=()=>{bookPanel.style.display='none';libraryBusy=false;};
function resetLib(){motor.reset();resetView();keys.clear();joy.set(0,0);pid=null;drag=null;knob.style.transform='translate(-50%, -50%)';}
function libraryAction(){if(actions.mode!=="ready")return;resetLib();if(!libraryRoom){libraryReturn={p:player.position.clone(),yaw,pitch};libraryRoom=nearTemple()?sanctuary.enter():nearForge()?buildForge():buildLibrary();enhanceInterior(libraryRoom);libraryRoom.add(player);player.position.set(0,0,libraryRoom.userData.kind==='temple'?libraryRoom.userData.halfD-1.5:libraryRoom.userData.kind==='forge'?26:15.8);yaw=Math.PI;}else if(libraryRoom.userData.kind!=='forge'&&libraryRoom.userData.kind!=='temple'&&Math.hypot(player.position.x,player.position.z)<3.6){libraryBusy=true;bookPanel.style.display='block';}else{const room=libraryRoom;playerFrame.add(player);player.position.copy(libraryReturn.p);yaw=libraryReturn.yaw;pitch=libraryReturn.pitch;libraryRoom=null;room.userData.eclipseMirror?.dispose();const gs=new Set(),ms=new Set();room.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);if(o.isInstancedMesh)o.dispose();});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());room.userData.floorTextures?.forEach(t=>t.dispose());}libraryButton.style.display='none';}
libraryButton.onclick=libraryAction;
let previousAction="";
function libraryUI(){const p=player.position,forge=libraryRoom?.userData.kind==='forge',temple=libraryRoom?.userData.kind==='temple',read=libraryRoom&&!forge&&!temple&&Math.hypot(p.x,p.z)<3.6;const near=libraryRoom?(read||p.z>(temple?libraryRoom.userData.halfD-3:forge?24:15)&&Math.abs(p.x)<3):nearTemple()||nearForge()||activeRegion===1&&Math.abs(p.z-libraryZ)<3.5&&Math.abs(p.x-(libraryPlot.x-19))<2.8;const display=near && actions.mode==='ready'?'block':'none';
 if(libraryButton.style.display!==display)libraryButton.style.display=display;
 if(!near)return;
 const action=libraryRoom?(temple?'Sair do '+sanctuary.name:read?'Ler Livro da Eternidade':forge?'Sair da forja':'Sair da biblioteca'):nearTemple()?'Entrar no '+sanctuary.name:nearForge()?'Entrar na Forja':'Entrar na Biblioteca Sagrada';
 if(previousAction!==action){
  libraryButton.textContent=action;
  previousAction=action;
 }
}
function libraryFree(x,z){const forge=libraryRoom?.userData.kind==='forge';return (libraryRoom?.userData.kind==='temple'?Math.abs(x)<libraryRoom.userData.halfW&&Math.abs(z)<libraryRoom.userData.halfD:forge?Math.abs(x)<28.5&&Math.abs(z)<28.5:Math.hypot(x,z)<18.2)&&!interiorObstacles.some(([a,b,r,w,d])=>w!==undefined?Math.abs(x-a)<w+.4&&Math.abs(z-b)<d+.4:Math.hypot(x-a,z-b)<r+.4);}
const actions=createActions();
const playerTarget=createCombatant(THREE,hero,actions);
const effects=createImpactFX(THREE,scene,camera);
window.addEventListener('pointerdown',effects.unlock,{passive:true});
window.addEventListener('keydown',effects.unlock);
const sparringTargets=new Set([playerTarget]);
const targets=new Set();
const aim=createAim();
const partnerFrame=new THREE.Group();
const partners=[];
const supernaturalTargets=new Set();
function* showTrainingPartner(){
 if(partners.length<showcase.length){
  rigidExit(partnerFrame);
  for(let i=partners.length;i<showcase.length;i++){
   const slot=showcase[i],lineage=slot.appearance;
   const actor=createPlayer(THREE,partnerFrame,mat,mesh,surface,skin,boots,lineage);
   const x=bridgeAxis+slot.x,z=spawnZ+slot.z;
   actor.player.position.set(x,groundY(x,z),z);
   actor.player.rotation.y=Math.atan2(-slot.x,-slot.z);
   actor.player.userData.anatomy=lineage;
   const action=createActions([],actor.rig.anatomy);
   const npc=createCombatant(THREE,actor,action);
   npc.separation=bodyGap+(lineage.clearance??bodyRadius)-bodyRadius;
   if(npc.incorporeal){
    npc.glide=(dx,dz)=>glide(npc.actor,dx,dz,groundY,free,stepHeight);
    npc.previousX=x;
    npc.previousZ=z;
    npc.attributes=actor.attributes;
   }else npc.train=createTraining(actor,npc);
   npc.updateWardrobeLOD=actor.updateWardrobeLOD;
   npc.animate=actor.animate;
   npc.resolve=actor.resolve;
   npc.passive=true;
   npc.idleTime=i/120;
   partners.push(npc);
   if(partners.length<showcase.length)yield;
  }
  if(partners.length>1)shareBestialIndices(partnerFrame.children);
  partnerFrame.updateMatrixWorld(true);
  for(const npc of partners)npc.sample();
 }
 scene.add(partnerFrame);
 for(const npc of partners){
  supernaturalTargets.add(npc);
  if(!npc.incorporeal)targets.add(npc);
 }
}
function onContact(target,strike,region,event){
 if(targets.has(target))target.passive=false;
 effects.contact(event);
 const who=target===playerTarget?'Você':'NPC';
 const result=event.outcome==='break'?'Guarda quebrada':event.outcome==='block'?'Bloqueio':'Acerto • '+region;
 notify(who+' • '+result+' • '+event.type);
}
function recoilStep(actor,x,z){
 if(z<farBank||!free(x,z,actor))return false;
 const y=groundY(x,z);
 if(!Number.isFinite(y)||Math.abs(y-actor.position.y)>.06)return false;
 actor.position.set(x,y,z);
 return true;
}
function updatePartner(dt){
 if(!dt)return;
 for(const npc of supernaturalTargets){
  if(!npc.incorporeal)continue;
  const {x,z}=npc.position;
  npc.animate(dt,x-npc.previousX,z-npc.previousZ,npc.actor.rotation.y);
  npc.previousX=x;
  npc.previousZ=z;
  npc.actor.updateWorldMatrix(true,true);
  npc.sample();
 }
 if(!targets.size)return;
 const p=player.position;
 let incoming=false;
 for(const npc of targets){
  const q=npc.position,distance=Math.hypot(p.x-q.x,p.z-q.z);
  const a=npc.action;
  npc.updateWardrobeLOD?.(distance);
  if(distance>trainingRange&&!npc.reaction.active&&a.mode==='ready'&&!a.guard&&!a.staggered)npc.passive=true;
  if(npc.passive){
   if(distance>32)continue;
   npc.idleTime+=dt;
   if(npc.idleTime>=(distance>12?1/10:1/30)){
    a.update(npc.idleTime,q,q.y);
    npc.animate(npc.idleTime,0,0,npc.actor.rotation.y,a);
    npc.idleTime=0;
   }
  }else{
   npc.train(dt,playerTarget,recoilStep);
   if(a.mode==='attack'||a.shove)incoming=true;
   if(a.mode==='attack'||npc.reaction.active||a.block||a.manual)sun.shadow.needsUpdate=true;
  }
 }
 if(incoming||actions.mode==='attack'||actions.shove){
  partnerFrame.updateMatrixWorld(true);
  for(const npc of targets)if(actions.mode==='attack'||actions.shove||npc.action.shove)npc.sample();
  if(incoming||actions.shove)playerTarget.sample();
 }
}
function resolveStrike(){
 resolve(actions,targets,onContact);
 effects.trail(playerTarget,actions);
 for(const npc of targets)if(!npc.passive){
  npc.resolve(npc.action,sparringTargets,onContact);
  effects.trail(npc,npc.action);
 }
}
const equipButton=document.getElementById('equip');
const weaponIcon=equipButton.querySelector('path');
const swordPath=weaponIcon.getAttribute('d');
const shieldButton=document.getElementById('shield');
const pickups=createPickups();
const pickupButton=document.getElementById('pickup');
// A matching model can reuse the exact support transform of the vacated spot.
function returnToGround(previous,entry){
 const {model}=previous;
 arsenal.add(model);
 if(previous.item===entry.item){
  model.position.copy(entry.model.position);
  model.quaternion.copy(entry.model.quaternion);
  model.scale.copy(entry.model.scale);
 }else{
  const {x,y,z}=entry.position;
  layOnPaving(THREE,model,plainGroup.children[0].geometry,x,y,z,0);
 }
}
const exchange=createExchange(pickups,actions,receive,returnToGround);
const pickupPosition=()=>libraryRoom || activeRegion!==2 || !arsenal.parent ? null : player.position;
let offer=null;
function refreshPickup(){
 const position=pickupPosition();
 const candidate=!exchange.waiting && position ? pickups.nearest(position) : null;
 if(candidate===(offer?.entry ?? null))return;
 offer=exchange.offer(candidate);
 pickupButton.hidden=!offer;
 if(offer)pickupButton.textContent=offer.command+' '+offer.label;
}
function completePickup(ok){
 if(ok){
  sun.shadow.needsUpdate=true;
  equipButton.hidden=!actions.item;
  if(actions.item){
   const weapon=equipment.get(actions.item);
   equipButton.title='Sacar ou guardar '+weapon.label;
   equipButton.setAttribute('aria-label',equipButton.title);
   weaponIcon.setAttribute('d',weapon.icon ?? swordPath);
  }
  shieldButton.hidden=!actions.leftItem;
  if(actions.leftItem){
   const cuff=actions.leftItem==='bracer';
   document.getElementById('shield-symbol').setAttribute('display',cuff ? 'none' : 'inline');
   document.getElementById('bracer-symbol').setAttribute('display',cuff ? 'inline' : 'none');
   const command=cuff ? 'Colocar ou retirar ' : 'Empunhar ou guardar ';
   shieldButton.title=command+equipment.get(actions.leftItem).label;
   shieldButton.setAttribute('aria-label',shieldButton.title);
  }
  notify('Equipamento armazenado');
 }else notify('Troca cancelada. Equipamento mantido.');
 refreshPickup();
}
pickupButton.addEventListener('click',()=>{
 if(!offer || libraryBusy || portrait.matches || document.hidden)return;
 const button=offer.category===DEFENSE ? shieldButton : equipButton;
 if(!exchange.request(offer,pickupPosition())){
  refreshPickup();
  notify('Aproxime-se e aguarde o fim do movimento');
  return;
 }
 button.setAttribute('aria-pressed','false');
 if(exchange.waiting)refreshPickup();
 else completePickup(true);
});
shieldButton.addEventListener('click',()=>{
 if(libraryBusy || portrait.matches || document.hidden)return;
 if(!actions.toggleShield()){
  notify('Aguarde o fim do movimento');
  return;
 }
 shieldButton.setAttribute('aria-pressed',String(!actions.shieldHeld));
});
equipButton.addEventListener('click',()=>{
 if(libraryBusy || portrait.matches || document.hidden)return;
 if(!actions.toggleGrip()){
  notify('Aguarde o fim do movimento');
  return;
 }
 equipButton.setAttribute('aria-pressed',String(actions.mode==='draw'));
});
function requestAction(name){
 if(libraryBusy||portrait.matches||document.hidden)return;
 if(name!=='attack'){actions[name]();return;}
 if(modifiers.size>1)return;
 const key=modifiers.size?modifiers.values().next().value:null;
 const strike=!actions.wielded&&(key==='R1'||key==='R2')?2:actions.nextStrike;
 if(!actions.attack(key)||libraryRoom||lock.target)return;
 const input=movementInput();
 const heading=yaw+(input.length()>deadZone?Math.atan2(-input.x,input.y):0);
 aim.request(player.position,heading,strike,targets,actions.wielded&&actions.item);
}
const defend=document.getElementById('defend');
let defender=null;
function releaseDefense(event){
 if(defender===null||event.pointerId!=null&&event.pointerId!==defender)return;
 defender=null;
 playerTarget.defense.manual.release();
 defend.setAttribute('aria-pressed','false');
}
defend.addEventListener('pointerdown',event=>{
 if(event.button!==0||defender!==null||libraryBusy||portrait.matches||document.hidden||modifiers.size>1)return;
 event.preventDefault();
 if(!playerTarget.defense.manual.press(modifiers.values().next().value))return;
 defender=event.pointerId;
 defend.setPointerCapture(defender);
 defend.setAttribute('aria-pressed','true');
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])defend.addEventListener(type,releaseDefense);
window.addEventListener('blur',releaseDefense);
document.addEventListener('visibilitychange',releaseDefense);
for(const name of ['jump','attack']){
 const control=document.getElementById(name);
 control.addEventListener('pointerdown',event=>{
  if(event.button===0)requestAction(name);
 });
 control.addEventListener('click',event=>{
  if(event.detail===0)requestAction(name);
 });
}
addEventListener('keydown',event=>{
 if(event.repeat || event.altKey || event.ctrlKey || event.metaKey)return;
 if(event.code==='Space'){
  event.preventDefault();
  requestAction('jump');
 }else if(event.code==='KeyF')requestAction('attack');
});
function updateBody(dt,oldX,oldZ,floor){
 const p=player.position;
 playerTarget.reaction.restore();
 actions.aimHeight(lock.target?.action);
 actions.update(dt,p,floor);
 setCombat(!!lock.target || actions.mode==='attack' || actions.guard>0);
 player.rotation.y=lock.target?yaw:aim.facing(p,yaw,actions,targets);
 advanceStrike(player,actions,defenseStep,lock.target?.position,lock.target?.separation);
 let enemy=null;
 if(!libraryRoom)for(const npc of targets){
  if(npc.passive)continue;
  if(!enemy||npc.action.mode==='attack'||npc.action.shove)enemy=npc;
 }
 playerTarget.defense.update(dt,dt?Math.hypot(p.x-oldX,p.z-oldZ)/dt:0,enemy?.actor,enemy?.action);
 animate(dt,p.x-oldX,p.z-oldZ,yaw,actions);
 playerTarget.reaction.advance(dt,recoilStep);
 const result=exchange.update(pickupPosition());
 if(result===null)refreshPickup();
 else completePickup(result);
}
function libraryFrame(dt){if(libraryBusy)return;if(libraryRoom.userData.lava)libraryRoom.userData.lava.emissiveIntensity=2.1+.35*Math.sin(performance.now()*.003);const moving=movePlayer(dt,libraryFree);placeCamera(dt,moving);renderer.setRenderTarget(null);renderer.render(libraryRoom,camera);libraryUI();debugTick();}

const clock=new THREE.Clock();renderer.toneMappingExposure=1.12;ambient.intensity=1.55;ambient.color.set(0xe1e9ee);ambient.groundColor.set(0x96918a);sun.intensity=2.85;sun.color.set(0xfff4df);
const lightOffset=new THREE.Vector3(-24,30,48),lightAxis=lightOffset.clone().normalize(),lightRight=new THREE.Vector3(0,1,0).cross(lightAxis).normalize(),lightUp=lightAxis.clone().cross(lightRight),lightAnchor=new THREE.Vector3();
function stableSun(p){const texel=70/4096;lightAnchor.copy(p);for(const axis of [lightRight,lightUp]){const v=p.dot(axis);lightAnchor.addScaledVector(axis,Math.round(v/texel)*texel-v);}sun.target.position.copy(lightAnchor);sun.position.copy(lightAnchor).add(lightOffset);}
// The outdoor sun and scenery are static between pose, visibility and region changes.
// Grass moves in the shader but only receives shadows. Dust never casts them.
// Keep the same nine objects across unloads. Exchanges move nodes between
// this group and the actor, outside the disposable landscape assembly.
const arsenal=new THREE.Group();
rigidExit(arsenal);
const stations=['sword','axe','colossal','twinblade','scythe','trident','shield','greatShield','bracer'];
let placed=0;
function* placeEquipment(){
 while(placed<stations.length){
  // Facing the monument (+Z), left is +X in logical map space.
  const x=bridgeAxis+10+4*placed,z=station,y=groundY(x,z);
  const item=stations[placed],model=worldItem(item,arsenal);
  layOnPaving(THREE,model,plainGroup.children[0].geometry,x,y,z,0);
  pickups.add(item,model,{x,y,z},1.85);
  placed++;
  yield;
 }
}

sun.shadow.autoUpdate=false;
sun.shadow.needsUpdate=true;
// Leg world transforms track the stride and pelvis. Ignore sub-texel
// breathing and cloak motion so idle frames can reuse the sunlight map.
const poseNodes=[playerFrame,player,...legs];
const previousPose=poseNodes.map(()=>new THREE.Matrix4());
const previousLight=new THREE.Vector3();
let previousVisibility=-1;
canvas.addEventListener('webglcontextrestored',()=>{sun.shadow.needsUpdate=true;});
function updateShadowCache(){
 const mask=(player.visible?1:0)|(tunnel?.visible?2:0)|
  (libraryExterior?.parent && libraryExterior.visible?4:0)|
  (forgeExterior?.parent && forgeExterior.visible?8:0);
 if(mask!==previousVisibility || !previousLight.equals(lightAnchor)){
  previousVisibility=mask;
  previousLight.copy(lightAnchor);
  sun.shadow.needsUpdate=true;
 }
 if(!player.visible)return;
 for(let i=0;i<poseNodes.length;i++){
  const current=poseNodes[i].matrixWorld;
  if(!previousPose[i].equals(current)){
   previousPose[i].copy(current);
   sun.shadow.needsUpdate=true;
  }
 }
}
function frame(){if(portrait.matches||document.hidden){clock.getDelta();return;}const dt=Math.min(clock.getDelta(),.05);if(libraryRoom){libraryFrame(dt);return;}const moving=movePlayer(dt,free,groundY),p=player.position;updateChunks(dt);if(activeRegion===1){if(!libraryExterior)libraryOutside();if(!libraryExterior.parent)scene.add(libraryExterior);libraryExterior.visible=Math.abs(p.z-libraryZ)<115;}else if(libraryExterior?.parent)scene.remove(libraryExterior);if(activeRegion===1){if(!forgeExterior?.parent)scene.add(forgeOutside());forgeExterior.visible=Math.abs(p.z-FORGE_Z)<115;}else if(forgeExterior?.parent)scene.remove(forgeExterior);libraryUI();if(insideGate||p.z>bendStart){for(const d of dustPool)d.sprite.visible=false;}else updateDust(dt);placeCamera(dt,moving);const angle=turnAngle(p.z),physical=worldPoint(p.x,p.y,p.z);playerFrame.rotation.y=angle;playerFrame.position.copy(physical).sub(p.clone().applyAxisAngle(upAxis,angle));playerFrame.updateMatrixWorld(true);updatePartner(dt);worldPoint(camera.position.x,camera.position.y,camera.position.z,camera.position);
if(first&&!lock.blend)camera.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(upAxis,angle));
else camera.lookAt(worldPoint(focus.x,focus.y,focus.z,focus));
// The camera and contact points must share world coordinates for effect LOD.
resolveStrike();effects.frame(dt);stableSun(physical);camera.updateMatrixWorld();updateForestFog(dt);updateShadowCache();if(cinematicFilters){try{cinematicFilters(camera);}catch(e){console.warn(e);cinematicFilters=null;renderer.setRenderTarget(null);renderer.render(scene,camera);}}else{renderer.render(scene,camera);debugTick();}}
let sliceStart=performance.now();
for(const _ of bridgeResources.load(activeRegion)){
 if(performance.now()-sliceStart>12){
  await new Promise(requestAnimationFrame);
  sliceStart=performance.now();
 }
}

player.position.set(bridgeAxis,groundY(bridgeAxis,spawnZ),spawnZ);
player.rotation.y=yaw=0;
updatePassage(player.position);
document.querySelector('#version').textContent='V2.64.0';loading.classList.add('hidden');renderer.setAnimationLoop(frame);notify('Arcane World — Biblioteca Sagrada e Forja');
}
start().catch(e=>{console.error(e);loading.querySelector('p').textContent='Não foi possível iniciar: '+e.message;});

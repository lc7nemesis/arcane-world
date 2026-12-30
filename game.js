// Arcane World V2.21 — Floresta Planície

import { createPlayer } from "./modules/player.js";
import { createHUD } from "./modules/hud.js";
const loading = document.querySelector('#loading-screen');
const portrait = matchMedia('(orientation: portrait)');
async function start() {
if(portrait.matches) await new Promise(resolve=>{const ready=()=>{if(!portrait.matches){portrait.removeEventListener('change',ready);resolve();}};portrait.addEventListener('change',ready);ready();});
const THREE = await import('three');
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

function mesh(g,m,parent,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function surface(seed,base,kind){const c=document.createElement('canvas');c.width=c.height=512;const t=c.getContext('2d'),r=rng(seed);t.fillStyle=base;t.fillRect(0,0,512,512);for(let i=0;i<18000;i++){const x=r()*512,y=r()*512,v=Math.floor(35+r()*200);t.fillStyle=`rgba(${v},${v},${v},${.05+r()*.23})`;t.fillRect(x,y,kind==='bark'?1+r()*5:2+r()*10,kind==='bark'?12+r()*80:1+r()*8);}if(kind==='bark'){for(let i=0;i<110;i++){let x=r()*512;t.strokeStyle='rgba(35,24,16,.32)';t.lineWidth=1+r()*3;t.beginPath();t.moveTo(x,0);for(let y=0;y<=512;y+=16)t.lineTo(x+Math.sin(y*.045+i)*5,y);t.stroke();}}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;}
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});const skin=mat(0xd4ac85),boots=mat(0x343044);
const {player,legs,arms,cape}=createPlayer(THREE,scene,mat,mesh,surface,skin,boots);
const interior=null,daylightState={uniforms:{daylight:{value:1}}},solarHazeDirection=new THREE.Vector3();
const chunks=new Map();let fogHiddenCount=0;
const {notify}=createHUD(chunks,player);
const debugButton=document.createElement('button');debugButton.textContent='FPS';debugButton.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:90;padding:5px 10px;background:#18231f;color:#dce8db;border:1px solid #758578;border-radius:6px;font:12px monospace;';
const debugPanel=document.createElement('pre');debugPanel.style.cssText='display:none;position:fixed;top:36px;left:50%;transform:translateX(-50%);z-index:90;background:rgba(15,22,19,.92);color:#dce8db;padding:9px;border-radius:6px;font:11px monospace;pointer-events:none;margin:0;';document.body.append(debugButton,debugPanel);
let debugOpen=false,debugStart=0,debugFrames=0,debugLast=0,debugWorst=0;
debugButton.addEventListener('click',()=>{debugOpen=!debugOpen;debugPanel.style.display=debugOpen?'block':'none';debugStart=debugLast=performance.now();debugFrames=debugWorst=0;debugPanel.textContent='Medindo...';});
function debugTick(){if(!debugOpen)return;const now=performance.now();debugFrames++;debugWorst=Math.max(debugWorst,now-debugLast);debugLast=now;const elapsed=now-debugStart;if(elapsed<1000)return;const info=renderer.info;debugPanel.textContent=`ARCANE ENGINE V2.21\nFPS: ${(debugFrames*1000/elapsed).toFixed(1)}\nQuadro médio: ${(elapsed/debugFrames).toFixed(1)} ms\nMaior intervalo: ${debugWorst.toFixed(1)} ms\nChunks: ${chunks.size}\nLotes ocultos pela nevoa: ${fogHiddenCount}\nTriângulos (principal): ${info.render.triangles}\nChamadas (principal): ${info.render.calls}\nGeometrias: ${info.memory.geometries}\nTexturas: ${info.memory.textures}`;debugStart=now;debugFrames=debugWorst=0;}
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

const LENGTH=615,STEP=100;
const GATE_START=200,GATE_END=215;
let activeRegion=0,gateTarget=0,insideGate=false,gateReady=false,gateWait=0;
const inGate=z=>z>=GATE_START&&z<GATE_END;
// Logical distance stays continuous; the rendered road turns 90 degrees right.
const originalCenter=z=>13*Math.sin(z*.024)+5*Math.sin(z*.045);
const bendRadius=48,bendStart=200-Math.PI*bendRadius/2,gateX=originalCenter(bendStart);
const center=z=>z<bendStart?originalCenter(z):z<=215?gateX:gateX+(originalCenter(z)-originalCenter(215))*THREE.MathUtils.smoothstep(z,215,260);
function turnAngle(z){return THREE.MathUtils.clamp((z-bendStart)/bendRadius,0,Math.PI/2);}
function worldPoint(x,y,z){if(z<=bendStart)return new THREE.Vector3(x,y,z);const a=turnAngle(z),d=x-gateX,extra=Math.max(0,z-200);return new THREE.Vector3(gateX+bendRadius*(1-Math.cos(a))+d*Math.cos(a)+extra,y,bendStart+bendRadius*Math.sin(a)-d*Math.sin(a));}
function rigidExit(o){o.rotation.y=Math.PI/2;o.position.set(gateX+bendRadius-200,0,bendStart+bendRadius+gateX);}
function warpGeometry(g){const p=g.attributes.position;for(let i=0;i<p.count;i++){const v=worldPoint(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,v.x,v.y,v.z);}p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();}
const forestBlend=z=>THREE.MathUtils.smoothstep(z,200,235);
const width=z=>THREE.MathUtils.lerp(34+10*Math.sin(z*.023+.8),57+13*Math.sin(z*.017),forestBlend(z));
const base=z=>2.8*Math.sin(z*.021)+1.2*Math.sin(z*.046);
function rockNoise(x,z){let sum=0,a=.55,f=.025;const wx=(noise2(x*.031,z*.031)-.5)*13,wz=(noise2(x*.031+71,z*.031)-.5)*13;for(let i=0;i<7;i++){sum+=a*(2*noise2((x+wx)*f+17*i,(z+wz)*f-9*i)-1);a*=.48;f*=2.08;}return sum;}
function height(x,z){const d=Math.abs(x-center(z));const shoulder=THREE.MathUtils.smoothstep(d,4.5,14);const old=base(z)+shoulder*(2.6*rockNoise(x,z)+1.8*Math.sin(x*.075+z*.032)+.7*Math.sin(z*.12-x*.08));const flat=.65*Math.sin(z*.025)+shoulder*(.65*rockNoise(x,z)+.45*Math.sin(x*.08+z*.04));const q=THREE.MathUtils.lerp(old,flat,forestBlend(z));const clearing=1-THREE.MathUtils.smoothstep(Math.hypot(x-center(425)-31,z-425),17,23);return THREE.MathUtils.lerp(q,.65*Math.sin(425*.025),clearing);}
const solids=[], floors=[], massifCollisions=[];const bodyRadius=.34, stepHeight=.48;
function collider(o,walkable=false){o.updateWorldMatrix(true,false);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,inv=o.matrixWorld.clone().invert();const world=new THREE.Box3().copy(b).applyMatrix4(o.matrixWorld);const c={inv,b,world,object:o};(walkable?floors:solids).push(c);}
function localHit(c,x,z,pad=0){if(x<c.world.min.x-pad||x>c.world.max.x+pad||z<c.world.min.z-pad||z>c.world.max.z+pad)return false;const v=new THREE.Vector3(x,(c.world.min.y+c.world.max.y)*.5,z).applyMatrix4(c.inv);const e=c.inv.elements,px=pad*Math.hypot(e[0],e[8]),pz=pad*Math.hypot(e[2],e[10]);return v.x>=c.b.min.x-px&&v.x<=c.b.max.x+px&&v.z>=c.b.min.z-pz&&v.z<=c.b.max.z+pz;}
function groundY(x,z){let y=height(x,z)+.25*(1-THREE.MathUtils.smoothstep(z,198,200))*(1-THREE.MathUtils.smoothstep(Math.abs(x-center(z)),4.05,4.65));for(const c of floors)if(z<200&&localHit(c,x,z))y=Math.max(y,c.world.max.y);return y;}
function free(x,z){if(z<200){const v=worldPoint(x,0,z);for(const m of massifCollisions){if(((v.x-m.x)/(m.rx+.34))**2+((v.z-m.z)/(m.rz+.34))**2<1.12)return false;}}if(z>=204.0&&z<=205.1&&x-center(z)<.55)return false;if(z>=209.0&&z<=210.1&&x-center(z)>-.55)return false;if(z>=199.4&&z<=215.6&&Math.abs(x-center(z))>4.45)return false;if(insideGate&&!gateReady&&((player.position.z<207.5&&z>=210)||(player.position.z>=207.5&&z<=205)))return false;if(insideGate&&!inGate(z)){const target=z<GATE_START?0:1;if(activeRegion!==target||!gateReady){gateTarget=target;return false;}}if(z<0||z>LENGTH||Math.abs(x-center(z))>=width(z)-2)return false;const y=groundY(x,z);if(y-player.position.y>stepHeight)return false;for(const c of solids)if((c.chunk!==undefined||z<200)&&c.world.max.y>y+.08&&c.world.min.y<y+2.15&&localHit(c,x,z,bodyRadius))return false;return true;}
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
function strip(z0,z1,n,m,span,material,roadway=false){const pos=[],uv=[],colors=[],idx=[];for(let j=0;j<=n;j++){const z=z0+(z1-z0)*j/n;for(let i=0;i<=m;i++){const x=center(z)+(i/m*2-1)*span(z);const y=height(x,z)+(roadway?.075*(1-THREE.MathUtils.smoothstep(z,198,200)):0);pos.push(x,y,z);uv.push(roadway?i/m*2:x/8,z/(roadway?8:8));const v=.72+.24*rockNoise(x,z)+.16*(noise2(x*.009,z*.009)-.5);const mineral=noise2(x*.085+13,z*.085);colors.push(v*(.84+.22*mineral),v*(.88+.12*mineral),v*(.94-.18*mineral));if(i<m&&j<n){const k=j*(m+1)+i;idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();const o=new THREE.Mesh(g,material);o.receiveShadow=true;return o;}
function makeChunk(k){const group=new THREE.Group(),z=k*STEP+(k>=2?15:0);if(k<2)group.add(strip(z,z+STEP,100,100,q=>q<bendStart?45:42,groundMat),strip(z,z+STEP,220,40,()=>4.5,roadBedMat,true));else {for(let j=0;j<4;j++){const tile=new THREE.Group();for(let a=0;a<8;a++)tile.add(forestGround(z+j*25,-160+a*40));populateForest(tile,k,j);group.add(tile);tile.updateMatrixWorld(true);tile.traverse(o=>{if(o.isMesh){o.updateWorldMatrix(true,false);o.userData.fogBounds=new THREE.Box3().setFromObject(o);}});}}if(k<2){group.traverse(o=>{if(o.isMesh)warpGeometry(o.geometry);});}else{rigidExit(group);group.updateMatrixWorld(true);group.traverse(o=>{if(o.isMesh)o.userData.fogBounds=new THREE.Box3().setFromObject(o);});}scene.add(group);return {group,obstacles:[]};}
function dropChunk(i){const o=chunks.get(i);if(!o)return;scene.remove(o.group);o.group.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.geometry&&!m.geometry.userData.sharedForest)m.geometry.dispose();});for(let j=solids.length-1;j>=0;j--)if(solids[j].chunk===i)solids.splice(j,1);chunks.delete(i);}
function setRegion(region){for(const i of [...chunks.keys()])dropChunk(i);activeRegion=region;if(region===0)scene.add(initialScenery);else scene.remove(initialScenery);}
function updateChunks(){const z=player.position.z,gate=inGate(z);insideGate=gate;gateGround.visible=true;
 const region=z<207.5?0:1;
 if(activeRegion!==region){setRegion(region);gateReady=false;}
 const k=Math.max(2,Math.min(5,Math.floor((z-15)/STEP)));
 const wanted=region===0?[0,1]:[2,3,4,5].filter(i=>Math.abs(i-k)<=2);
 for(const i of [...chunks.keys()])if(!wanted.includes(i))dropChunk(i);
 const missing=wanted.filter(i=>!chunks.has(i));
 if(gate&&missing.length){chunks.set(missing[0],makeChunk(missing[0]));gateReady=false;return;}
 for(const i of missing)chunks.set(i,makeChunk(i));gateReady=true;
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
const grass=new THREE.MeshStandardMaterial({color:0x68734a,roughness:1,side:THREE.DoubleSide});
const rr=rng(207);
const rockShapes=Array.from({length:5},(_,j)=>{const g=new THREE.IcosahedronGeometry(1,12);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=.88+.23*noise2(x*3+j*7,z*3+y*2)+.11*noise2(x*9+y*4,z*9+j)+.028*noise2(x*22,z*22+y*11);p.setXYZ(i,x*f,y*f,z*f);}g.computeVertexNormals();const normals=g.attributes.normal,acc=new Map(),keys=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(",");keys.push(k);let a=acc.get(k);if(!a){a=new THREE.Vector3();acc.set(k,a);}a.x+=normals.getX(i);a.y+=normals.getY(i);a.z+=normals.getZ(i);}for(const a of acc.values())a.normalize();for(let i=0;i<p.count;i++){const a=acc.get(keys[i]);normals.setXYZ(i,a.x,a.y,a.z);}normals.needsUpdate=true;return g;});
function boulder(x,z,sx,sy,sz,j=0,shadow=true){const o=new THREE.Mesh(rockShapes[j%5],stone);o.position.set(x,height(x,z)+sy*.25,z);o.scale.set(sx,sy,sz);o.rotation.y=rr()*6.28;o.rotation.x=(rr()-.5)*.28;o.rotation.z=(rr()-.5)*.32;o.castShadow=shadow;o.receiveShadow=true;scene.add(o);collider(o);return o;}
// Continuous distant ground, with no overlapping mountain sheets.
const initialBefore=new Set(scene.children);
const mountainMeshes=[], protectedSites=[];
const backdrop=strip(-850,1050,120,96,()=>850,groundMat);backdrop.position.y=-4;scene.add(backdrop);
// Keep scenic massifs outside the entire accessible corridor, including bends.
function scenicRock(z,side,sx,sy,sz,j){const o=boulder(center(z)+side*(width(z)+sx+20),z,sx,sy,sz,j,false);o.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(o);let edge=side>0?-Infinity:Infinity;for(let q=box.min.z;q<=box.max.z+2;q+=2){const e=center(q)+side*(width(q)+8);edge=side>0?Math.max(edge,e):Math.min(edge,e);}const shift=side>0?Math.max(0,edge-box.min.x):Math.min(0,edge-box.max.x);o.position.x+=shift;solids.pop();scene.remove(o);return o;}
for(const [z,side,sx,sy,sz] of [[-20,-1,40,43,30],[32,-1,22,27,19],[85,1,31,39,24],[152,-1,35,32,28],[110,1,22,34,18]])scenicRock(z,side,sx,sy,sz,Math.floor(rr()*5));
for(let i=0;i<18;i++){const z=-280+i*58,side=i%2?1:-1;const sx=65+rr()*90,sy=70+rr()*120,sz=60+rr()*80;if(z+sz<bendStart-10||z-sz>270)scenicRock(z,side,sx,sy,sz,i);}
for(let i=0;i<44;i++){const z=8+rr()*184,side=rr()<.5?-1:1,x=center(z)+side*(10+rr()*19);const sx=.5+rr()*2,sy=.35+rr()*1.5,sz=.5+rr()*2;const o=boulder(x,z,sx,sy,sz,i);if(z>185&&Math.abs(x-center(z))<14){scene.remove(o);solids.pop();}}
// Sparse grass tufts, batched into a single mesh.
const gp=[];for(let i=0;i<100;i++){const z=5+rr()*190,x=center(z)+(rr()<.5?-1:1)*(6+rr()*22),y=height(x,z);for(let j=0;j<5;j++){const a=rr()*6.28,h=.18+rr()*.42,dx=Math.cos(a)*.065,dz=Math.sin(a)*.065;gp.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx*2,y+h,z+dz*2);}}const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));gg.computeVertexNormals();scene.add(new THREE.Mesh(gg,grass));
// Shallow individual paving stones, batched; the continuous road remains underneath.
const cobbleMat=pbrSurface(new THREE.MeshStandardMaterial({map:rockTex,color:0xb6b2a7,roughness:.88}),2.4,.88,0,null,2048);if(cinematicProbe){cobbleMat.envMap=cinematicProbe.texture;cobbleMat.envMapIntensity=.35;}
const roadBedMat=cobbleMat.clone();roadBedMat.polygonOffset=true;roadBedMat.polygonOffsetFactor=-2;roadBedMat.polygonOffsetUnits=-3;
const cobbleGeo=new THREE.BoxGeometry(1,1,1,4,2,4);const cp=cobbleGeo.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);const l=Math.max(.001,Math.hypot(x,y,z));cp.setXYZ(i,x*.84+x/l*.07,y*.84+y/l*.07+(y>0?.04*noise2(x*8,z*8):0),z*.84+z/l*.07);}cobbleGeo.computeVertexNormals();
const cobbleCount=200*10*2, cobbles=new THREE.InstancedMesh(cobbleGeo,cobbleMat,cobbleCount),dummy=new THREE.Object3D();let ci=0;
for(let j=0;j<400;j++){const z=j*.5+.25;for(let i=0;i<10;i++){const x=center(z)+(i-4.5)*.88;dummy.position.set(x+(rr()-.5)*.035,height(x,z)+.19+rr()*.012,z);dummy.scale.set(.84+rr()*.025,.17,.46+rr()*.018);dummy.rotation.set(-Math.atan2(base(z+.25)-base(z-.25),.5),Math.atan2(center(z+.25)-center(z-.25),.5)+(rr()-.5)*.025,0);dummy.updateMatrix();cobbles.setMatrixAt(ci,dummy.matrix);cobbles.setColorAt(ci++,new THREE.Color().setScalar(.78+rr()*.22));}}cobbles.receiveShadow=true;scene.add(cobbles);
// Sparse gravel and mineral fragments along road shoulders.
const gravel=new THREE.InstancedMesh(rockShapes[0],cobbleMat,260);for(let i=0;i<260;i++){const z=rr()*200,x=center(z)+(rr()<.5?-1:1)*(4.7+rr()*8),a=.045+rr()*.16;dummy.position.set(x,height(x,z)+a*.22,z);dummy.scale.set(a,a*.55,a*.8);dummy.rotation.set(rr(),rr()*6.28,rr());dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix);gravel.setColorAt(i,new THREE.Color().setScalar(.65+rr()*.35));}gravel.receiveShadow=true;scene.add(gravel);
// Ancient roadside markers outside the walking lane.
const markerBefore=new Set(scene.children);
for(const [z,side] of [[28,-1],[76,1],[136,-1],[182,1]]){const x=center(z)+side*9,y=height(x,z);collider(mesh(new THREE.BoxGeometry(2.2,.45,2.2),stone,scene,x,y+.2,z));mesh(new THREE.CylinderGeometry(.48,.7,3.2,8),stone,scene,x,y+2,z);mesh(new THREE.BoxGeometry(1.45,.35,1.45),stone,scene,x,y+3.75,z);mesh(new THREE.ConeGeometry(.72,.95,4),stone,scene,x,y+4.4,z);for(const [h,w,d] of [[.48,1.95,.18],[.68,1.65,.16],[1.02,1.25,.13],[3.42,1.18,.14],[3.98,1.35,.13]])mesh(new THREE.BoxGeometry(w,d,w),stone,scene,x,y+h,z);const relief=new THREE.MeshStandardMaterial({color:0x59544a,roughness:.82});for(let k=0;k<4;k++){const a=k*Math.PI/2;const ring=mesh(new THREE.TorusGeometry(.23,.032,6,20),relief,scene,x+Math.sin(a)*.55,y+2.55,z+Math.cos(a)*.55);ring.rotation.y=a;for(let j=0;j<3;j++){const bar=mesh(new THREE.BoxGeometry(.26-j*.04,.035,.035),relief,scene,x+Math.sin(a)*.56,y+2.12-j*.16,z+Math.cos(a)*.56);bar.rotation.y=a;}}}
// Carved architectural details on the four existing markers.
const trimMat=new THREE.MeshStandardMaterial({color:0x8d826e,roughness:.67,metalness:.18,map:rockTex});
if(cinematicProbe){trimMat.envMap=cinematicProbe.texture;trimMat.envMapIntensity=.55;}
for(const [z,side] of [[28,-1],[76,1],[136,-1],[182,1]]){
 const x=center(z)+side*9,y=height(x,z);
 for(const [h,rt,rb,hh] of [[.83,.84,.95,.13],[1.12,.69,.76,.16],[3.3,.65,.53,.17],[3.62,.77,.66,.12],[4.02,.68,.77,.10]])mesh(new THREE.CylinderGeometry(rt,rb,hh,8),trimMat,scene,x,y+h,z);
 for(let k=0;k<4;k++){const a=k*Math.PI/2,dx=Math.sin(a),dz=Math.cos(a);
 for(const t of [-.24,.24]){const o=mesh(new THREE.BoxGeometry(.075,1.22,.08),trimMat,scene,x+dx*.56+dz*t,y+1.85,z+dz*.56-dx*t);o.rotation.y=a;}
 const o=mesh(new THREE.BoxGeometry(.55,.085,.09),trimMat,scene,x+dx*.57,y+1.24,z+dz*.57);o.rotation.y=a;
 const q=mesh(new THREE.OctahedronGeometry(.17,0),trimMat,scene,x+dx*.61,y+2.87,z+dz*.61);q.scale.set(.85,1.35,.35);q.rotation.y=a;
 }
}

const markerParts=[...scene.children].filter(o=>!markerBefore.has(o));
for(const [z,side] of [[28,-1],[76,1],[136,-1],[182,1]]){const x=center(z)+side*9,g=new THREE.Group();g.position.set(x,height(x,z),z);scene.add(g);for(const o of markerParts)if(Math.abs(o.position.z-z)<2&&Math.abs(o.position.x-x)<2)g.attach(o);protectedSites.push(g);}
// V2.21: authored roadside heritage sites, independent deterministic seed.
const heritage=new THREE.Group();scene.add(heritage);
const hr=rng(211);
const masonry=cobbleMat.clone();masonry.color.set(0xa9a298);
const sculpture=cobbleMat.clone();sculpture.color.set(0xc3b9a7);
const iron=new THREE.MeshStandardMaterial({color:0x49443c,metalness:.65,roughness:.72,envMap:cinematicProbe?.texture||null});
function block(parent,x,y,z,w,h,d,m=masonry){return mesh(new THREE.BoxGeometry(w,h,d,2,2,2),m,parent,x,y,z);}
function site(z,side,offset){const g=new THREE.Group(),x=center(z)+side*offset;g.position.set(x,height(x,z),z);g.rotation.y=side*.22;heritage.add(g);protectedSites.push(g);return g;}
function column(g,x,z,h){collider(block(g,x,.18,z,1.35,.36,1.35));mesh(new THREE.CylinderGeometry(.49,.62,h,20),masonry,g,x,h/2+.36,z);for(let j=0;j<12;j++){const a=j*Math.PI/6;mesh(new THREE.CylinderGeometry(.055,.07,h*.91,6),masonry,g,x+.52*Math.cos(a),h*.5+.36,z+.52*Math.sin(a));}block(g,x,h+.48,z,1.22,.24,1.22);}
for(const [z,side] of [[48,1],[118,-1]]){const g=site(z,side,16);const floor=block(g,0,-.35,0,10,1.1,8);collider(floor,true);for(let row=0;row<6;row++){for(let i=0;i<9;i++){if(row>2&&hr()<.38)continue;const x=(i-4)*1.05+(row%2)*.25;collider(block(g,x,.3+row*.48,-3.2,1.02,.46,.82));}}column(g,-3.7,1.8,4.5);column(g,3.7,1.8,3.1);column(g,-3.7,-2,2.2);for(let i=0;i<14;i++){const o=block(g,(hr()-.5)*8,.3+hr()*.18,(hr()-.5)*5,.4+hr()*.65,.3,.5);o.rotation.y=hr()*6.28;collider(o);}}
// Two carved guardian figures: continuous robe profile, articulated limbs, helmet and shield.
function guardian(z,side){const g=site(z,side,13);g.rotation.y=side*Math.PI/2;collider(block(g,0,.1,0,3.5,.7,3.1));block(g,0,.65,0,2.8,.45,2.5);block(g,0,1,0,2.35,.24,2.1);const profile=[[0,0],[.88,0],[.93,.35],[.72,1.1],[.59,2.2],[.74,2.8],[.48,3.1],[0,3.15]].map(p=>new THREE.Vector2(...p));mesh(new THREE.LatheGeometry(profile,40),sculpture,g,0,1.1,0);for(let j=0;j<14;j++){const a=j*6.283/14;const fold=mesh(new THREE.CapsuleGeometry(.075,1.65,5,8),sculpture,g,.72*Math.cos(a),2.15,.72*Math.sin(a));fold.rotation.z=.12*Math.cos(a);fold.rotation.x=-.12*Math.sin(a);}const head=mesh(new THREE.SphereGeometry(.43,24,16),sculpture,g,0,4.57,0);head.scale.set(.85,1.18,.83);mesh(new THREE.SphereGeometry(.47,24,16,0,Math.PI*2,0,Math.PI*.55),iron,g,0,4.68,0);block(g,0,4.57,.35,.12,.35,.12,iron);for(const sign of [-1,1]){const arm=mesh(new THREE.CapsuleGeometry(.23,.85,6,12),sculpture,g,sign*.76,3.65,.06);arm.rotation.z=sign*.24;const hand=mesh(new THREE.SphereGeometry(.19,16,12),sculpture,g,sign*.9,3.04,.22);hand.scale.y=1.2;}const shield=mesh(new THREE.SphereGeometry(.65,24,16),iron,g,-.83,2.9,.46);shield.scale.set(.8,1.35,.22);mesh(new THREE.SphereGeometry(.13,16,12),sculpture,g,-.83,2.9,.64);block(g,.92,2.2,.35,.12,2.8,.12,iron);block(g,.92,3.12,.35,.55,.12,.16,iron);}
guardian(64,-1);guardian(164,1);
// Battle scars conform to terrain; no decals on the paved road.
const scarCanvas=document.createElement('canvas');scarCanvas.width=scarCanvas.height=256;const sx=scarCanvas.getContext('2d');const grad=sx.createRadialGradient(128,128,4,128,128,124);grad.addColorStop(0,'rgba(29,24,20,.82)');grad.addColorStop(.55,'rgba(45,34,25,.48)');grad.addColorStop(1,'rgba(45,34,25,0)');sx.fillStyle=grad;sx.fillRect(0,0,256,256);for(let i=0;i<160;i++){const a=hr()*6.28,r=hr()*105;sx.fillStyle='rgba(18,15,12,.15)';sx.fillRect(128+Math.cos(a)*r,128+Math.sin(a)*r,2+hr()*8,1+hr()*3);}const scarTex=new THREE.CanvasTexture(scarCanvas);scarTex.colorSpace=THREE.SRGBColorSpace;const scarMat=new THREE.MeshStandardMaterial({map:scarTex,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide});for(const [z,side] of [[89,-1],[145,1]]){const x=center(z)+side*15;const geo=new THREE.PlaneGeometry(11,15,30,40);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let i=0;i<p.count;i++){const xx=x+p.getX(i),zz=z+p.getZ(i);p.setY(i,height(xx,zz)+.065);}geo.computeVertexNormals();const o=new THREE.Mesh(geo,scarMat);o.position.set(x,0,z);o.receiveShadow=true;heritage.add(o);for(let j=0;j<5;j++){const xx=x+(hr()-.5)*6,zz=z+(hr()-.5)*8;const blade=block(heritage,xx,height(xx,zz)+.4,zz,.12,.85,.06,iron);blade.rotation.z=(hr()-.5)*1.2;}}
// Sparse curved foliage, arranged in small clusters away from the road.
const leafPos=[],leafColors=[];for(const [z,side] of [[18,1],[52,-1],[103,1],[176,-1]]){for(let i=0;i<18;i++){const zz=z+(hr()-.5)*8,x=center(zz)+side*(7+hr()*4),y=height(x,zz);for(let j=0;j<7;j++){const a=hr()*6.28,h=.2+hr()*.45,w=.035+hr()*.035;for(let k=0;k<4;k++){const t=k/4,u=(k+1)/4;const v=(q,b)=>[x+Math.cos(a)*q*q*h*.65+Math.sin(a)*b*w*(1-q),y+q*h,z+Math.sin(a)*q*q*h*.65-Math.cos(a)*b*w*(1-q)+(zz-z)];for(const pt of [v(t,-1),v(t,1),v(u,1),v(t,-1),v(u,1),v(u,-1)]){leafPos.push(...pt);leafColors.push(.42+.18*t,.55+.2*t,.25+.12*t);}}}}}const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(leafPos,3));leafGeo.setAttribute('color',new THREE.Float32BufferAttribute(leafColors,3));leafGeo.computeVertexNormals();const foliage=new THREE.Mesh(leafGeo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95}));foliage.receiveShadow=true;heritage.add(foliage);
// Distant silhouette, purely scenic, anchored on the existing backdrop.
const citadel=new THREE.Group();citadel.position.set(center(305)+130,height(center(305)+130,305)-4,305);heritage.add(citadel);block(citadel,0,4,0,35,8,18);for(const x of [-15,0,15]){mesh(new THREE.CylinderGeometry(4,4.6,24,16),masonry,citadel,x,12,0);mesh(new THREE.ConeGeometry(5,9,12),masonry,citadel,x,28,0);}for(let i=0;i<9;i++)block(citadel,(i-4)*3.7,9,8,2,2,2);citadel.traverse(o=>{if(o.isMesh)o.castShadow=false;});

const initialScenery=new THREE.Group();for(const o of [...scene.children])if(!initialBefore.has(o))initialScenery.add(o);scene.add(initialScenery);scene.add(backdrop);
// Transform authored objects while retaining logical collision coordinates.
const wm=new THREE.Matrix4(),wp=new THREE.Vector3(),wq=new THREE.Quaternion(),ws=new THREE.Vector3(),rotQ=new THREE.Quaternion(),upAxis=new THREE.Vector3(0,1,0);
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
const gateGround=strip(200,215,60,24,()=>5.15,groundMat);gateGround.visible=true;scene.add(gateGround);rigidExit(gateGround);
// Static procedural sky texture: no additional cloud geometry or render pass.
const skyCanvas=document.createElement('canvas');skyCanvas.width=1024;skyCanvas.height=512;const sc=skyCanvas.getContext('2d');const im=sc.createImageData(1024,512);for(let y=0;y<512;y++)for(let x=0;x<1024;x++){const u=x/1024,v=y/512,ang=u*Math.PI*2;const xx=Math.cos(ang)*4,zz=Math.sin(ang)*4;const h=Math.max(0,1-Math.abs(v-.5)*2);const cloud=THREE.MathUtils.smoothstep(noise2(xx+v*8,zz+v*5)*.52+noise2(xx*3+v*16,zz*3)*.30+noise2(xx*9+v*31,zz*9)*.18,.34,.61)*Math.sin(Math.PI*v)**2;const i=(y*1024+x)*4;im.data[i]=100+65*h+cloud*85;im.data[i+1]=139+42*h+cloud*66;im.data[i+2]=177+15*h+cloud*48;im.data[i+3]=255;}sc.putImageData(im,0,0);const skyTex=new THREE.CanvasTexture(skyCanvas);skyTex.colorSpace=THREE.SRGBColorSpace;skyTex.mapping=THREE.EquirectangularReflectionMapping;scene.background=skyTex;
const playerFrame=new THREE.Group();scene.add(playerFrame);playerFrame.add(player);
player.position.set(center(12),base(12),12);player.rotation.y=0;
const joystick=document.querySelector('#joystick'),knob=document.querySelector('#joystick-knob'),joy=new THREE.Vector2();let pid=null;
function moveJoy(e){const b=joystick.getBoundingClientRect(),radius=b.width*.32;joy.set((e.clientX-b.left-b.width/2)/radius,(e.clientY-b.top-b.height/2)/radius);if(joy.length()>1)joy.normalize();knob.style.transform=`translate(-50%, -50%) translate(${joy.x*radius}px,${joy.y*radius}px)`;}
joystick.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;joystick.setPointerCapture(pid);moveJoy(e);});joystick.addEventListener('pointermove',e=>{if(e.pointerId===pid)moveJoy(e);});function reset(e){if(e.pointerId!==pid)return;pid=null;joy.set(0,0);knob.style.transform='translate(-50%, -50%)';}for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,reset);

const keys=new Set();addEventListener('keydown',e=>keys.add(e.code));addEventListener('keyup',e=>keys.delete(e.code));
let first=false,yaw=0,pitch=.24,drag=null,lx=0,ly=0,phase=0;
const button=document.createElement('button');button.textContent='Visão: terceira pessoa';button.style.cssText='position:fixed;left:8px;top:115px;z-index:1000;background:#303c39;color:white;border:1px solid #a98b50;padding:8px;border-radius:5px';document.body.append(button);button.onclick=()=>{first=!first;pitch=first?0:.24;player.visible=!first;button.textContent=first?'Visão: primeira pessoa':'Visão: terceira pessoa';};
const canvas=renderer.domElement;canvas.addEventListener('pointerdown',e=>{if(drag!==null)return;drag=e.pointerId;lx=e.clientX;ly=e.clientY;canvas.setPointerCapture(drag);});canvas.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;yaw-=(e.clientX-lx)*.006;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-ly)*.004,first?-1.2:-.08,first?1.2:.65);lx=e.clientX;ly=e.clientY;});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===drag)drag=null;});
const map=document.querySelector('#minimap-canvas'),mc=map.getContext('2d');function minimap(){mc.fillStyle='#30353a';mc.fillRect(0,0,160,160);mc.strokeStyle='#b5a48b';mc.lineWidth=5;mc.beginPath();for(let i=0;i<=80;i++){const z=player.position.z+(i-40)*2;const q=worldPoint(center(z),0,z),p=worldPoint(player.position.x,0,player.position.z);const x=80+(q.x-p.x)*.7,y=80-(q.z-p.z)*.7;i?mc.lineTo(x,y):mc.moveTo(x,y);}mc.stroke();mc.fillStyle='#ffe0a0';mc.beginPath();mc.arc(80,80,4,0,Math.PI*2);mc.fill();mc.font='11px Arial';mc.fillText(Math.round(player.position.z)+' / 615 m',8,150);}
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
const forestMaterial=groundMat.clone();
function forestGround(z0,x0){const p=[],uv=[],col=[],idx=[],n=25,m=20;for(let j=0;j<=n;j++){const z=z0+j;for(let i=0;i<=m;i++){const x=center(z)+x0+i/m*40;const d=Math.abs(x-center(z));const a=THREE.MathUtils.smoothstep(d,3.1+noise2(x*.3,z*.3),6.5);const t=forestBlend(z);const clear=1-THREE.MathUtils.smoothstep(Math.hypot(x-center(425)-31,z-425),17,23);const green=a*t*(1-clear*.8);const v=.85+.24*noise2(x*.2,z*.2);p.push(x,height(x,z),z);uv.push(x/8,z/8);col.push(v*(.95-.47*green),v*(.82+.20*green),v*(.65-.36*green));if(i<m&&j<n){const k=j*(m+1)+i;idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new THREE.Mesh(g,forestMaterial);mesh.receiveShadow=true;return mesh;}
// Procedural bark, tapered curved limbs and individual folded leaves.
const barkCanvas=document.createElement('canvas');barkCanvas.width=barkCanvas.height=1024;
const bc=barkCanvas.getContext('2d'),br=rng(21601);bc.fillStyle='#74634c';bc.fillRect(0,0,1024,1024);
for(let i=0;i<1700;i++){let x=br()*1024;bc.beginPath();bc.moveTo(x,0);for(let y=16;y<=1024;y+=16){x+=(br()-.5)*9;bc.lineTo(x,y);}bc.strokeStyle=br()<.5?'rgba(30,22,15,.22)':'rgba(190,165,125,.16)';bc.lineWidth=1+br()*6;bc.stroke();}
const barkTex=new THREE.CanvasTexture(barkCanvas);barkTex.colorSpace=THREE.SRGBColorSpace;barkTex.wrapS=barkTex.wrapT=THREE.RepeatWrapping;
const bark=pbrSurface(new THREE.MeshStandardMaterial({map:barkTex,color:0xc0b29a,roughness:1}),2,.95,0,null,512);
const leaf=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.91,side:THREE.DoubleSide,vertexColors:true});
const trunkGeo=new THREE.CylinderGeometry(.66,1,1,10,3);
function leafCluster(seed){const r=rng(seed),p=[],c=[];for(let i=0;i<180;i++){const a=r()*6.283,u=r()*2-1,d=Math.cbrt(r()),q=Math.sqrt(1-u*u)*d;const center=new THREE.Vector3(Math.cos(a)*q,u*d*.65,Math.sin(a)*q);const t=r()*6.283,w=.045+r()*.045,l=.095+r()*.09;const along=new THREE.Vector3(Math.cos(t),-.55+r()*1.1,Math.sin(t)).normalize();const across=new THREE.Vector3(-Math.sin(t),.8*(r()-.5),Math.cos(t)).normalize();const normal=along.clone().cross(across).normalize();const A=center.clone().addScaledVector(along,-l),C=center.clone().addScaledVector(along,l),B=center.clone().addScaledVector(across,w),D=center.clone().addScaledVector(across,-w),E=center.clone().addScaledVector(normal,.022);const v=.65+r()*.35;for(const pt of [A,B,E,B,C,E,C,D,E,D,A,E]){p.push(pt.x,pt.y,pt.z);c.push(v,v,v*.92);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;}
const crownGeo=leafCluster(21602);for(const g of [trunkGeo,crownGeo])g.userData.sharedForest=true;
const forestGrass=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1});
const forestWind={value:0};forestGrass.onBeforeCompile=sh=>{sh.uniforms.forestWind=forestWind;sh.vertexShader='uniform float forestWind;\n'+sh.vertexShader;sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += .045*sin(forestWind*1.8+position.z*.65+position.x*.31);');};
function populateForest(group,k,tile){const r=rng(21500+k*4+tile),z0=k*100+15+tile*25,trees=[],branches=[],crowns=[],blades=[],colors=[];const o=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
function limb(a,b,w){const delta=b.clone().sub(a);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,delta.clone().normalize());o.scale.set(w,delta.length()*1.08,w);o.updateMatrix();branches.push(o.matrix.clone());}
function reserved(x,z){return Math.hypot(x-center(425)-31,z-425)<24||(Math.abs(z-425)<5&&x>center(z)&&x<center(425)+31);}
for(let i=0;i<15;i++){const z=z0+2+r()*21,x=center(z)+(r()<.5?-1:1)*(8+r()*52);if(z<223||reserved(x,z)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<5)||noise2(x*.025,z*.025)<.28)continue;const y=height(x,z),h=8+r()*12,w=.38+r()*.58;trees.push({x,z});const a=new THREE.Vector3(x,y-.12,z),b=a.clone().add(new THREE.Vector3((r()-.5)*1.4,h*.37,(r()-.5)*1.4)),c=b.clone().add(new THREE.Vector3((r()-.5)*1.8,h*.36,(r()-.5)*1.8));limb(a,b,w);limb(b,c,w*.67);limb(c,c.clone().add(new THREE.Vector3(.15,h*.23,-.12)),w*.39);for(let j=0;j<6;j++){const angle=j*1.047+r()*.5,dx=Math.cos(angle),dz=Math.sin(angle);const rx=x+dx*w*2.5,rz=z+dz*w*2.5;const mid=new THREE.Vector3(x+dx*w*1.2,y+.15,z+dz*w*1.2),root=new THREE.Vector3(rx,height(rx,rz)-.12,rz);limb(a.clone().add(new THREE.Vector3(0,.8,0)),mid,w*.34);limb(mid,root,w*.19);const start=b.clone().lerp(c,r()*.7),elbow=start.clone().add(new THREE.Vector3(dx*h*.12,h*.13,dz*h*.12)),tip=elbow.clone().add(new THREE.Vector3(dx*h*.12,h*(.05+r()*.12),dz*h*.12));limb(start,elbow,w*.36);limb(elbow,tip,w*.22);for(let q=0;q<3;q++){const end=tip.clone().add(new THREE.Vector3((r()-.5)*h*.19,r()*h*.11,(r()-.5)*h*.19));limb(elbow,end,w*.095);for(const sign of [-1,1]){const twig=end.clone().add(new THREE.Vector3(-dz*h*.065*sign,-h*.035,dx*h*.065*sign));limb(end,twig,w*.045);}o.position.copy(end);o.rotation.set((r()-.5)*1.1,r()*6.28,(r()-.5)*1.1);o.scale.set(h*(.16+r()*.07),h*(.085+r()*.055),h*(.16+r()*.07));o.updateMatrix();crowns.push([o.matrix.clone(),new THREE.Color().setHSL(.22+r()*.075,.43+r()*.19,.25+r()*.15)]);}}const proxy=new THREE.Mesh(trunkGeo);proxy.position.set(x,y+h*.36,z);proxy.scale.set(w,h*.72,w);collider(proxy);solids[solids.length-1].chunk=k;}
function batch(g,m,items,withColor){if(!items.length)return;const mesh=new THREE.InstancedMesh(g,m,items.length);items.forEach((v,i)=>{mesh.setMatrixAt(i,withColor?v[0]:v);if(withColor)mesh.setColorAt(i,v[1]);});mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}batch(trunkGeo,bark,branches,false);batch(crownGeo,leaf,crowns,true);
function tri(a,b,c,col){blades.push(...a,...b,...c);for(let n=0;n<3;n++)colors.push(col.r,col.g,col.b);}
for(let i=0;i<1250;i++){const z=z0+r()*25,x=center(z)+(r()<.5?-1:1)*(5+r()*60);if(z<215||reserved(x,z)||noise2(x*.13,z*.13)<.24)continue;const y=height(x,z)-.025;const fern=r()<.075;const col=new THREE.Color().setHSL(.20+r()*.10,.48,.22+r()*.18);for(let j=0;j<(fern?6:7);j++){const a=r()*6.28,dx=Math.cos(a),dz=Math.sin(a),w=.025+r()*.045,h=.18+r()*.42;const A=[x-dz*w,y,z+dx*w],B=[x+dz*w,y,z-dx*w],C=[x+dx*h*.35,y+h*.65,z+dz*h*.35],D=[x+dx*h*.8,y+h,z+dz*h*.8];tri(A,B,C,col);tri(B,D,C,col);if(fern)for(let n=1;n<=5;n++){const t=n/6,xx=x+dx*t*.65,zz=z+dz*t*.65,yy=y+Math.sin(t*2.1)*.45,ww=.16*(1-t*.7);for(const sign of [-1,1])tri([xx,yy,zz],[xx+dx*.12,yy+.03,zz+dz*.12],[xx-dz*ww*sign,yy+.02,zz+dx*ww*sign],col);}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();const m=new THREE.Mesh(g,forestGrass);m.receiveShadow=true;group.add(m);}
const forestFogColor=new THREE.Color(0x66776a), originalFogColor=new THREE.Color(0xa5b5c0);
const fogForward=new THREE.Vector3(),fogCenter=new THREE.Vector3(),fogExtent=new THREE.Vector3();
// Monumental rock-cut passage: one connected mesh, open at both ends.
const tunnel=new THREE.Group();rigidExit(tunnel);scene.add(tunnel);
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
// Solid staggered rock ribs, not a black screen. Match free() collision bounds.
const ribMat=tunnelMat.clone();ribMat.vertexColors=false;ribMat.color.set(0x514c44);ribMat.envMapIntensity=.08;
for(const [z,side] of [[204.55,-1],[209.55,1]]){
 const g=new THREE.BoxGeometry(5.55,12.1,1.1,14,24,5),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),zz=p.getZ(i);p.setXYZ(i,x,y,zz+.16*(noise2(x*.8+z,y*.6)-.5));}g.computeVertexNormals();
 const o=new THREE.Mesh(g,ribMat);o.position.set(center(z)+side*2.225,height(center(z),z)+5.9,z);o.castShadow=true;o.receiveShadow=true;tunnel.add(o);
}
function updateForestFog(dt){forestWind.value+=dt;const z=player.position.z,t=activeRegion===1;const dark=inGate(z)?Math.min(THREE.MathUtils.smoothstep(z,200,205),1-THREE.MathUtils.smoothstep(z,210,215)):0;const forestFade=t?THREE.MathUtils.smoothstep(z,207.5,215):0;scene.fog.color.copy(originalFogColor).lerp(forestFogColor,forestFade);scene.background=t?scene.fog.color:skyTex;scene.fog.near=THREE.MathUtils.lerp(80,25,forestFade);scene.fog.far=THREE.MathUtils.lerp(800,72,forestFade);ambient.intensity=THREE.MathUtils.lerp(1.55,.025,dark);sun.intensity=THREE.MathUtils.lerp(2.85,.015,dark);tunnel.visible=activeRegion===0||Math.abs(z-207.5)<190;camera.getWorldDirection(fogForward);fogHiddenCount=0;for(const {group} of chunks.values())group.traverse(o=>{const b=o.userData.fogBounds;if(!b)return;b.getCenter(fogCenter);b.getSize(fogExtent).multiplyScalar(.5);const depth=fogCenter.sub(camera.position).dot(fogForward);const extent=Math.abs(fogForward.x)*fogExtent.x+Math.abs(fogForward.y)*fogExtent.y+Math.abs(fogForward.z)*fogExtent.z;o.visible=depth-extent<=scene.fog.far+28;if(!o.visible)fogHiddenCount++;});}
// Reserved library plot: front local +Z faces the closest road point.
const libraryPlot={x:center(425)+31,z:425,radius:17,yaw:Math.atan2(center(425)-(center(425)+31),0)};

const clock=new THREE.Clock();let lastMap=0;renderer.toneMappingExposure=1.12;ambient.intensity=1.55;ambient.color.set(0xe1e9ee);ambient.groundColor.set(0x96918a);sun.intensity=2.85;sun.color.set(0xfff4df);
const lightOffset=new THREE.Vector3(-24,30,48),lightAxis=lightOffset.clone().normalize(),lightRight=new THREE.Vector3(0,1,0).cross(lightAxis).normalize(),lightUp=lightAxis.clone().cross(lightRight),lightAnchor=new THREE.Vector3();
function stableSun(p){const texel=70/4096;lightAnchor.copy(p);for(const axis of [lightRight,lightUp]){const v=p.dot(axis);lightAnchor.addScaledVector(axis,Math.round(v/texel)*texel-v);}sun.target.position.copy(lightAnchor);sun.position.copy(lightAnchor).add(lightOffset);}
function frame(now){if(portrait.matches||document.hidden){clock.getDelta();return;}const dt=Math.min(clock.getDelta(),.05);const x=joy.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),z=-joy.y+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));const dir=new THREE.Vector3(Math.sin(yaw)*z-Math.cos(yaw)*x,0,Math.cos(yaw)*z+Math.sin(yaw)*x);player.rotation.y=yaw;let moving=dir.lengthSq()>.001;if(moving){dir.normalize();const p=player.position,dx=dir.x*7*dt,dz=dir.z*7*dt;if(free(p.x+dx,p.z))p.x+=dx;if(free(p.x,p.z+dz))p.z+=dz;phase+=dt*11*(z<-.1?-1:1);}const blend=1-Math.exp(-dt*14),inputLen=Math.max(1,Math.hypot(x,z));for(let i=0;i<2;i++){const swing=moving?Math.sin(phase+i*Math.PI):0;legs[i].rotation.x=THREE.MathUtils.lerp(legs[i].rotation.x,swing*.55*Math.abs(z)/inputLen,blend);legs[i].rotation.z=THREE.MathUtils.lerp(legs[i].rotation.z,swing*.28*x/inputLen,blend);arms[i].rotation.x=THREE.MathUtils.lerp(arms[i].rotation.x,-legs[i].rotation.x*.7,blend);}cape.rotation.x=moving?-.12:0;const p=player.position;p.y=groundY(p.x,p.z);updateChunks();if(insideGate||p.z>bendStart){for(const d of dustPool)d.sprite.visible=false;}else updateDust(dt);const f=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));if(first){camera.position.copy(p);camera.position.y+=2.12;camera.lookAt(camera.position.clone().addScaledVector(f,Math.cos(pitch)).add(new THREE.Vector3(0,-Math.sin(pitch),0)));}else{const focus=p.clone().add(new THREE.Vector3(0,1.85,0));let d=insideGate?3.5:5.8;for(let q=.6;q<=d;q+=.25){const xx=focus.x-f.x*q,zz=focus.z-f.z*q;if(focus.y+Math.tan(pitch)*q<groundY(xx,zz)+.35){d=Math.max(.55,q-.3);break;}}camera.position.copy(focus).addScaledVector(f,-d);camera.position.y=Math.max(focus.y+Math.tan(pitch)*d,groundY(camera.position.x,camera.position.z)+.4);camera.lookAt(focus.addScaledVector(f,1.2));}if(insideGate&&!first){camera.position.z=THREE.MathUtils.clamp(camera.position.z,200.05,214.95);camera.position.x=THREE.MathUtils.clamp(camera.position.x,center(camera.position.z)-4.2,center(camera.position.z)+4.2);camera.position.y=Math.min(camera.position.y,height(center(camera.position.z),camera.position.z)+10.8);camera.lookAt(p.clone().add(new THREE.Vector3(0,1.85,0)).addScaledVector(f,1.2));}const angle=turnAngle(p.z),physical=worldPoint(p.x,p.y,p.z);playerFrame.rotation.y=angle;playerFrame.position.copy(physical).sub(p.clone().applyAxisAngle(upAxis,angle));playerFrame.updateMatrixWorld(true);const camAngle=angle;camera.position.copy(worldPoint(camera.position.x,camera.position.y,camera.position.z));camera.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(upAxis,camAngle));stableSun(physical);camera.updateMatrixWorld();updateForestFog(dt);if(now-lastMap>100){minimap();lastMap=now;}if(cinematicFilters){try{cinematicFilters(camera);}catch(e){console.warn(e);cinematicFilters=null;renderer.setRenderTarget(null);renderer.render(scene,camera);}}else{renderer.render(scene,camera);debugTick();}}
document.querySelector('#version').textContent='V2.21';loading.classList.add('hidden');renderer.setAnimationLoop(frame);notify('Arcane World — Passagem Rochosa');
}
start().catch(e=>{console.error(e);loading.querySelector('p').textContent='Não foi possível iniciar: '+e.message;});

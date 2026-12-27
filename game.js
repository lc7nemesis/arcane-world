// Arcane World V0.3
const loading = document.querySelector('#loading-screen');
async function start() {
const THREE = await import('three');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab7b1);
scene.fog = new THREE.Fog(0x9ab7b1, 65, 140);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector('#game-container').appendChild(renderer.domElement);
const camera = new THREE.OrthographicCamera();
function resize(){const a=innerWidth/innerHeight; const h=Math.max(9,9/a); camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.near=.1;camera.far=220;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
addEventListener('resize',resize);resize();
scene.add(new THREE.HemisphereLight(0xffefd6,0x52654a,2.1));
const sun=new THREE.DirectionalLight(0xffe4bb,2.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.bias=-.0005;scene.add(sun,sun.target);
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});
const grass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
function river(z){return 19+12*Math.sin(z*.025)+5*Math.sin(z*.061);}
function road(x){return -12+9*Math.sin(x*.035);}
function height(x,z){const d=Math.abs(x-river(z));return -2.1*Math.exp(-Math.pow(d/4.8,4))+ 1.3*Math.sin(x*.045)*Math.cos(z*.038)+.55*Math.sin((x+z)*.11)+.35*Math.cos(z*.15);}
function terrain(cx,cz){const g=new THREE.PlaneGeometry(64,64,32,32);g.rotateX(-Math.PI/2);const a=g.attributes.position, colors=[];const c=new THREE.Color();for(let i=0;i<a.count;i++){const x=cx*64+a.getX(i)+32,z=cz*64+a.getZ(i)+32; a.setY(i,height(x,z));const n=.5+.25*Math.sin(x*.13+Math.sin(z*.09))+.2*Math.cos(z*.19+x*.05);c.setHSL(.23+n*.07,.40+n*.15,.19+n*.14);const d=Math.abs(x-river(z));if(d<6)c.set(0x82765a);else if(Math.abs(z-road(x))<2.5)c.set(0x92734e);else if(Math.sin(x*1.7+z*2.3)>.7)c.multiplyScalar(.86);colors.push(c.r,c.g,c.b);}g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
const bark=mat(0x654936), leaves=[mat(0x285d42),mat(0x39734a)], stone=mat(0x89918a), gold=mat(0xc9a55c), cloth=mat(0x55468c), skin=mat(0xd4ac85), boots=mat(0x343044);
const trunkGeo=new THREE.CylinderGeometry(.18,.32,2.8,6), leafGeo=new THREE.IcosahedronGeometry(1.65,1), rockGeo=new THREE.DodecahedronGeometry(1), groundGeo=new THREE.PlaneGeometry(64,64);
groundGeo.rotateX(-Math.PI/2);
function mesh(g,m,parent,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const player=new THREE.Group();scene.add(player);
mesh(new THREE.CylinderGeometry(.38,.55,1.05,8),cloth,player,0,1.05,0);
mesh(new THREE.SphereGeometry(.32,12,8),skin,player,0,1.85,0);
mesh(new THREE.ConeGeometry(.42,.6,8),cloth,player,0,2.15,0);
mesh(new THREE.BoxGeometry(.82,.12,.48),gold,player,0,1.03,0);
const legs=[],arms=[];
mesh(new THREE.BoxGeometry(.85,.28,.48),gold,player,0,1.48,0);
mesh(new THREE.BoxGeometry(.65,.9,.12),cloth,player,0,1.02,-.35).rotation.x=-.15;
for(const side of [-1,1]){mesh(new THREE.SphereGeometry(.22,8,6),gold,player,side*.51,1.48,0);mesh(new THREE.SphereGeometry(.055,8,6),boots,player,side*.12,1.87,.285);}
player.scale.setScalar(1.15);
for(const s of [-1,1]){legs.push(mesh(new THREE.BoxGeometry(.25,.72,.3),boots,player,s*.23,.38,0));arms.push(mesh(new THREE.BoxGeometry(.22,.68,.25),cloth,player,s*.56,1.13,0));}
const waterMat=new THREE.MeshStandardMaterial({color:0x287e91,roughness:.27,metalness:.12,transparent:true,opacity:.87,side:THREE.DoubleSide});
const crystalMat=new THREE.MeshStandardMaterial({color:0x6ad9e8,emissive:0x1688b5,emissiveIntensity:.65,roughness:.25});
const crystalGeo=new THREE.OctahedronGeometry(.7), blockGeo=new THREE.BoxGeometry(1,1,1), bushGeo=new THREE.IcosahedronGeometry(.65,0);
const bushMat=mat(0x426c31), flowerMat=mat(0xd6ad62), ruinMat=mat(0x777b72);
const chunks=new Map(), SIZE=64, LIMIT=5000;
function rng(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function makeChunk(cx,cz){const group=new THREE.Group();group.position.set(cx*SIZE,0,cz*SIZE);scene.add(group);const r=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^9123);const floor=mesh(terrain(cx,cz),grass,group,32,0,32);floor.castShadow=false;const obstacles=[];r();
// Water ribbon uses world coordinates, so adjoining chunks align.
const verts=[],idx=[];for(let j=0;j<=64;j++){const z=cz*64+j, center=river(z)-cx*64;const l=Math.max(0,Math.min(64,center-3.7)), rr=Math.max(0,Math.min(64,center+3.7));verts.push(l,-.85,j,rr,-.85,j);if(j<64){const k=j*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}}
const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));wg.setIndex(idx);wg.computeVertexNormals();const water=mesh(wg,waterMat,group,0,0,0);water.castShadow=false;water.userData.ownedGeometry=true;
// Instanced vegetation keeps draw calls low on mobile.
const deco=new THREE.InstancedMesh(bushGeo,bushMat,100),flowers=new THREE.InstancedMesh(bushGeo,flowerMat,35);const dummy=new THREE.Object3D();let nb=0,nf=0;
for(let i=0;i<135;i++){const x=r()*64,z=r()*64,wx=cx*64+x,wz=cz*64+z;if(Math.abs(wx-river(wz))<6||Math.abs(wz-road(wx))<3)continue;const flower=i%4===0;const obj=flower?flowers:deco;if(flower?nf>=35:nb>=100)continue;dummy.position.set(x,height(wx,wz)+.12,z);dummy.scale.set(flower?.17:.45,flower?.24:.35,flower?.17:.45);dummy.rotation.y=r()*6.28;dummy.updateMatrix();obj.setMatrixAt(flower?nf++:nb++,dummy.matrix);}
deco.count=nb;flowers.count=nf;group.add(deco,flowers);
// Deterministic landmarks, including one near the starting area.
if((cx===0&&cz===0)||r()<.12){const x=10+r()*7,z=9+r()*7,wx=cx*64+x,wz=cz*64+z;if(Math.abs(wx-river(wz))>6){const h=height(wx,wz);mesh(blockGeo,ruinMat,group,x,h+.25,z).scale.set(4,.5,4);for(const side of [-1,1]){mesh(blockGeo,ruinMat,group,x+side*1.6,h+1.4,z).scale.set(.65,2.8,.65);}mesh(crystalGeo,crystalMat,group,x,h+1.1,z);obstacles.push([wx,wz,2.1]);}}

for(let i=0;i<22;i++){const x=3+r()*58,z=3+r()*58,h=height(cx*SIZE+x,cz*SIZE+z);if(Math.hypot(cx*SIZE+x,cz*SIZE+z)<8||Math.abs(cx*SIZE+x-river(cz*SIZE+z))<6||Math.abs(cz*SIZE+z-road(cx*SIZE+x))<3)continue;if(r()<.72){const t=mesh(trunkGeo,bark,group,x,h+1.4,z);mesh(leafGeo,leaves[i%2],group,x,h+3.3,z).scale.set(1,1.2,1);mesh(leafGeo,leaves[(i+1)%2],group,x+.8,h+3.1,z-.5).scale.setScalar(.65);mesh(leafGeo,leaves[(i+1)%2],group,x,h+4.5,z).scale.setScalar(.72);obstacles.push([t.position.x+cx*SIZE,t.position.z+cz*SIZE,.65]);}else{const o=mesh(rockGeo,stone,group,x,h+.5,z);o.scale.set(.7+r(),.5,.7+r());o.rotation.y=r()*6;obstacles.push([x+cx*SIZE,z+cz*SIZE,1.1]);}}
return {group,obstacles};}
let lastChunk='';function updateChunks(){const cx=Math.floor(player.position.x/SIZE),cz=Math.floor(player.position.z/SIZE),key=cx+','+cz;if(key===lastChunk)return;lastChunk=key;const keep=new Set();for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){const k=x+','+z;keep.add(k);if(!chunks.has(k))chunks.set(k,makeChunk(x,z));}for(const [k,c] of chunks)if(!keep.has(k)){scene.remove(c.group);c.group.children[0].geometry.dispose();for(const o of c.group.children){if(o.userData.ownedGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();}chunks.delete(k);}}
const keys=new Set();addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();joy.set(0,0);knob.style.transform='translate(-50%, -50%)';pid=null;});
const joystick=document.querySelector('#joystick'),knob=document.querySelector('#joystick-knob'),joy=new THREE.Vector2();let pid=null;
function moveJoy(e){const b=joystick.getBoundingClientRect(),radius=b.width*.32;joy.set((e.clientX-b.left-b.width/2)/radius,(e.clientY-b.top-b.height/2)/radius);if(joy.length()>1)joy.normalize();knob.style.transform=`translate(-50%, -50%) translate(${joy.x*radius}px,${joy.y*radius}px)`;}
joystick.addEventListener('pointerdown',e=>{if(pid!==null)return;pid=e.pointerId;joystick.setPointerCapture(pid);moveJoy(e);});joystick.addEventListener('pointermove',e=>{if(e.pointerId===pid)moveJoy(e);});function reset(e){if(e.pointerId!==pid)return;pid=null;joy.set(0,0);knob.style.transform='translate(-50%, -50%)';}for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,reset);
let target=null;const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const p=new THREE.Vector3();const floors=Array.from(chunks.values(),c=>c.group.children[0]);const hits=ray.intersectObjects(floors,false);if(hits.length)target=hits[0].point;});
const map=document.querySelector('#minimap-canvas');map.width=160;map.height=160;const ctx=map.getContext('2d');function minimap(){ctx.fillStyle='#314d38';ctx.fillRect(0,0,160,160);ctx.strokeStyle='#658260';for(let i=0;i<=160;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,160);ctx.moveTo(0,i);ctx.lineTo(160,i);ctx.stroke();}ctx.fillStyle='#a1b184';for(const c of chunks.values())for(const [x,z] of c.obstacles){const px=80+(x-player.position.x)*.8,py=80+(z-player.position.z)*.8;ctx.fillRect(px,py,2,2);}ctx.fillStyle='#ffdc80';ctx.beginPath();ctx.arc(80,80,4,0,Math.PI*2);ctx.fill();ctx.font='10px Arial';ctx.fillText(`${Math.round(player.position.x)}, ${Math.round(player.position.z)}`,5,153);}
let timer;function notify(t){const el=document.querySelector('#notification');el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',2500);}document.querySelectorAll('.ability').forEach(b=>b.addEventListener('click',()=>notify('Poderes disponÃ­veis em uma prÃ³xima versÃ£o.')));
function free(x,z){if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT)return false;for(const c of chunks.values())for(const [ox,oz,r] of c.obstacles)if(Math.hypot(x-ox,z-oz)<r+.4)return false;return true;}
const clock=new THREE.Clock();const offset=new THREE.Vector3(19,20,19),right=new THREE.Vector3(1,0,-1).normalize(),down=new THREE.Vector3(1,0,1).normalize();let phase=0;updateChunks();
function frame(){waterMat.color.setHSL(.53,.56,.35+.025*Math.sin(performance.now()*.0015));const dt=Math.min(clock.getDelta(),.05);let x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);const dir=right.clone().multiplyScalar(x).addScaledVector(down,y);if(dir.lengthSq()>.001)target=null;else if(target){dir.subVectors(target,player.position);dir.y=0;if(dir.length()<.5){target=null;dir.set(0,0,0);}}const moving=dir.lengthSq()>.001;if(moving){dir.normalize();const dx=dir.x*7*dt,dz=dir.z*7*dt;if(free(player.position.x+dx,player.position.z))player.position.x+=dx;if(free(player.position.x,player.position.z+dz))player.position.z+=dz;player.rotation.y=Math.atan2(dir.x,dir.z);phase+=dt*11;}for(let i=0;i<2;i++){legs[i].rotation.x=moving?Math.sin(phase+i*Math.PI)*.55:0;arms[i].rotation.x=-legs[i].rotation.x*.7;}player.position.y=height(player.position.x,player.position.z);updateChunks();camera.position.copy(player.position).add(offset);camera.lookAt(player.position);sun.position.copy(player.position).add(new THREE.Vector3(-25,40,15));sun.target.position.copy(player.position);minimap();renderer.render(scene,camera);}
document.querySelector('#version').textContent='V0.3';frame();loading.classList.add('hidden');renderer.setAnimationLoop(frame);notify('Explore o mundo!');
}
start().catch(e=>{console.error(e);loading.querySelector('p').textContent='NÃ£o foi possÃ­vel iniciar: '+e.message;});

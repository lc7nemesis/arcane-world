export function createCamera(THREE, renderer) {
const camera = new THREE.OrthographicCamera();
function resize(){const a=innerWidth/innerHeight; const h=Math.max(9,9/a); camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.near=.1;camera.far=300;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
addEventListener('resize',resize);resize();
const third=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.12,90);
addEventListener("resize",()=>{third.aspect=innerWidth/innerHeight;third.updateProjectionMatrix();});
camera.userData.third=third;
return camera;
}
export function createCameraController(THREE, camera, player, terrainClipDepth, renderer, height, free) {
const offset=new THREE.Vector3(23,19,23).multiplyScalar(3);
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
const third=camera.userData.third;
let inCombat=false,transition=1;
const startRotation=new THREE.Quaternion();
let view=0,thirdMode=false,yaw=0,pitch=.24,drag=null,dragX=0,dragY=0,distance=5.8;
const viewButton=document.createElement('button');viewButton.textContent='Visão: isométrica';viewButton.style.cssText='display:block;width:100%;margin-bottom:6px;background:#303c39;color:#fff;border:1px solid #a98b50;border-radius:4px;padding:6px;touch-action:manipulation';cameraPanel.prepend(viewButton);
function setView(next, automatic=false){
 if(next===2&&inCombat)return;
 const previous=view;view=next;thirdMode=view!==0;drag=null;transition=1;
 if(view===1){if(automatic&&previous===2){startRotation.copy(third.quaternion);transition=0;distance=0;pitch=.24;}else{yaw=player.rotation.y;pitch=.24;distance=5.8;}}
 if(view===2)pitch=0;
 player.visible=view!==2;
 viewButton.textContent=['Visão: isométrica','Visão: terceira pessoa','Visão: primeira pessoa'][view];cameraSelect.disabled=thirdMode;toggle.disabled=thirdMode;
}
viewButton.addEventListener('click',()=>setView((view+1)%(inCombat?2:3)));
const combatButton=document.createElement('button');combatButton.style.cssText=viewButton.style.cssText;cameraPanel.insertBefore(combatButton,cameraLabel);
function setCombat(active){inCombat=Boolean(active);combatButton.textContent=inCombat?'Teste: encerrar combate':'Teste: iniciar combate';if(inCombat&&view===2)setView(1,true);}
combatButton.addEventListener('click',()=>setCombat(!inCombat));setCombat(false);
const canvas=renderer.domElement;
canvas.addEventListener('pointerdown',e=>{if(!thirdMode||drag!==null)return;drag=e.pointerId;dragX=e.clientX;dragY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!thirdMode||e.pointerId!==drag)return;yaw-=(e.clientX-dragX)*.006;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-dragY)*.004,view===2?-1.2:-.08,view===2?1.2:.65);dragX=e.clientX;dragY=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===drag)drag=null;});
const forward=new THREE.Vector3(),side=new THREE.Vector3(),focus=new THREE.Vector3();
return { setCombat, get inCombat(){return inCombat;}, get firstMode(){return view===2;}, get thirdMode(){return thirdMode;}, get activeCamera(){return thirdMode?third:camera;}, movement(x,y,right,down){if(!thirdMode)return right.clone().multiplyScalar(x).addScaledVector(down,y);forward.set(Math.sin(yaw),0,Math.cos(yaw));side.set(-Math.cos(yaw),0,Math.sin(yaw));return side.clone().multiplyScalar(x).addScaledVector(forward,-y);}, update(dt) {
updateContextCamera(dt);camera.position.copy(player.position).add(offset);camera.lookAt(player.position);
if(!thirdMode){terrainClipDepth.value=offset.length()-26/camera.zoom;return;}
terrainClipDepth.value=-10;
if(view===2){third.position.copy(player.position);third.position.y+=2.12;third.lookAt(third.position.x+Math.sin(yaw)*Math.cos(pitch),third.position.y-Math.sin(pitch),third.position.z+Math.cos(yaw)*Math.cos(pitch));return;}
forward.set(Math.sin(yaw),0,Math.cos(yaw));focus.copy(player.position);transition=Math.min(1,transition+dt*2.5);focus.y+=THREE.MathUtils.lerp(2.12,1.85,transition);
let allowed=5.8;for(let d=.6;d<=5.8;d+=.25){const x=focus.x-forward.x*d,z=focus.z-forward.z*d,y=focus.y+Math.tan(pitch)*d;if(!free(x,z)||y<height(x,z)+.35){allowed=Math.max(.55,d-.3);break;}}
distance=allowed<distance?allowed:THREE.MathUtils.lerp(distance,allowed,1-Math.exp(-5*dt));third.position.copy(focus).addScaledVector(forward,-distance);third.position.y=Math.max(focus.y+Math.tan(pitch)*distance,height(third.position.x,third.position.z)+.4);third.lookAt(focus.clone().addScaledVector(forward,1.2));if(transition<1)third.quaternion.slerp(startRotation,1-transition);
}, setCameraMode };
}

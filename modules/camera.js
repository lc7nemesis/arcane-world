export function createCamera(THREE, renderer) {
const camera = new THREE.OrthographicCamera();
function resize(){const a=innerWidth/innerHeight; const h=Math.max(9,9/a); camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.near=.1;camera.far=300;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
addEventListener('resize',resize);resize();
return camera;
}
export function createCameraController(THREE, camera, player, terrainClipDepth) {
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
return { update(dt) { updateContextCamera(dt);camera.position.copy(player.position).add(offset);camera.lookAt(player.position);terrainClipDepth.value=offset.length()-26/camera.zoom; }, setCameraMode };
}

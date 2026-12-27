// Arcane World — first-person view model, independent of world depth.
export function createHands(THREE, renderer) {
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.025,5);
 const light=new THREE.HemisphereLight(0xdbe8ff,0x514030,2.0);scene.add(light);
 const key=new THREE.DirectionalLight(0xffe0bc,2.0);key.position.set(-1,2,1);scene.add(key);
 const material=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness});
 const skin=material(0xc99c77), nail=material(0xd8b59a), cloth=material(0x40364e), leather=material(0x46332a), trim=material(0x92734b);
 const sphere=new THREE.SphereGeometry(1,16,12), cylinder=new THREE.CylinderGeometry(1,1,1,16);
 function oval(parent,mat,x,y,z,a,b,c){const m=new THREE.Mesh(sphere,mat);m.position.set(x,y,z);m.scale.set(a,b,c);parent.add(m);return m;}
 function link(parent,mat,a,b,r1,r2){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const m=new THREE.Mesh(cylinder,mat);m.position.copy(p).add(q).multiplyScalar(.5);m.scale.set(r1,d.length(),r2);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());parent.add(m);return m;}
 function make(sign){const arm=new THREE.Group();scene.add(arm);const model=new THREE.Group();model.scale.x=sign;arm.add(model);
 link(model,cloth,[.02,-.35,.20],[0,-.09,.02],.061,.057);oval(model,cloth,.02,-.30,.17,.067,.09,.065);
 link(model,leather,[0,-.15,.065],[0,-.035,.005],.055,.052);link(model,trim,[0,-.065,.021],[0,-.052,.014],.058,.055);
 oval(model,skin,0,.028,-.025,.049,.073,.029);oval(model,skin,-.023,.018,-.014,.028,.046,.025);
 const fingers=[];
 for(let i=0;i<4;i++){const x=-.033+i*.022,len=[.079,.092,.086,.067][i],r=[.012,.012,.011,.009][i];const joint=new THREE.Group();joint.position.set(x,.079,-.026);model.add(joint);fingers.push(joint);let p=joint;for(let j=0;j<3;j++){const l=len*[.43,.33,.24][j];oval(p,skin,0,0,0,r,r,r);oval(p,skin,0,l*.48,0,r,l*.62,r*.88);if(j===2)oval(p,nail,0,l*.55,-r*.77,r*.68,l*.34,.003);else{const next=new THREE.Group();next.position.y=l;next.rotation.x=.18;p.add(next);p=next;}}}
 const thumb=new THREE.Group();thumb.position.set(-.041,.015,-.015);thumb.rotation.z=.65;model.add(thumb);oval(thumb,skin,0,.022,0,.017,.032,.016);const tip=new THREE.Group();tip.position.y=.046;tip.rotation.x=.32;thumb.add(tip);oval(tip,skin,0,.018,0,.014,.026,.013);oval(tip,nail,0,.022,-.011,.009,.014,.003);
 return {arm,fingers};}
 const hands=[make(-1),make(1)];let raised=false,blend=0,walk=0,time=0;
 const button=document.createElement('button');button.textContent='Mostrar mãos';button.style.cssText='position:fixed;top:245px;left:8px;z-index:1001;background:#303c39;color:white;border:1px solid #a98b50;border-radius:5px;padding:8px;touch-action:manipulation;display:none';document.body.appendChild(button);
 button.addEventListener('click',()=>{raised=!raised;button.textContent=raised?'Abaixar mãos':'Mostrar mãos';});
 addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
 return {render(first,moving,dt,daylight=1){button.style.display=first?'block':'none';if(!first){raised=false;blend=0;button.textContent='Mostrar mãos';return;}time+=dt;blend=THREE.MathUtils.lerp(blend,raised?1:0,1-Math.exp(-9*dt));walk=THREE.MathUtils.lerp(walk,moving?1:0,1-Math.exp(-8*dt));const aspect=camera.aspect;light.intensity=.55+1.45*daylight;key.intensity=.35+1.65*daylight;
 hands.forEach(({arm,fingers},i)=>{const s=i===0?-1:1, swing=Math.sin(time*9+i*Math.PI)*walk;arm.position.set(s*(.43-.19*blend)*Math.min(aspect,1.35),-.52+.32*blend+.045*swing*(1-blend)+.005*Math.sin(time*2),-.66-.035*swing);arm.rotation.set(-.7+.43*blend+.12*swing,s*.12,s*-.16);fingers.forEach((f,j)=>{f.rotation.x=.45-.28*blend+.05*Math.sin(time*2+j);});});
 const auto=renderer.autoClear;try{renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);}finally{renderer.autoClear=auto;}
 }};
}

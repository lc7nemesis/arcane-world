export function createEnvironment(THREE, scene, ambient, sun, waterMat, tuftMat, player, height) {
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
const dayColor=new THREE.Color(0x84969c),nightColor=new THREE.Color(0x17263e),twilightColor=new THREE.Color(0x986b58);
const daySun=new THREE.Color(0xffe5c5),nightSun=new THREE.Color(0x91b5ed),warmSun=new THREE.Color(0xffa05c);
let worldTime=0,daylight=1,solarHour=9;
const skyGlow=new THREE.Color(), skyDay=new THREE.Color(0xc7dcef), groundDay=new THREE.Color(0x51483c);
function updateAtmosphere(dt){
 worldTime+=dt;windTime.value=worldTime;
 const hour=(9+worldTime/60)%24; solarHour=hour;
 const elevation=Math.sin((hour-6)*Math.PI/12);
 daylight=THREE.MathUtils.smoothstep(elevation,-.15,.38);
 const twilight=Math.max(0,1-Math.abs(elevation)*4)*.65;
 skyGlow.copy(nightColor).lerp(dayColor,daylight).lerp(twilightColor,twilight);
 scene.background.copy(skyGlow);scene.fog.color.copy(skyGlow);
 ambient.intensity=.44+.43*daylight;
 ambient.color.set(0x829cc5).lerp(skyDay,daylight);
 ambient.groundColor.set(0x292c38).lerp(groundDay,daylight);
 sun.intensity=.38+3.05*daylight;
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
return {sunOffset(out){const a=(solarHour-12)*Math.PI/12; const h=16+34*Math.max(0,Math.cos(a)); return out.set(38*Math.sin(a),h,25);},update(dt){updateAtmosphere(dt);updateBirds(dt);}};
}

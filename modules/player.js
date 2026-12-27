export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots) {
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
return {player,legs,arms,cape};
}

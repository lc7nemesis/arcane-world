// Arcane World V0.25.1 — procedural humanoid
export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots) {
  const player=new THREE.Group(); scene.add(player);
  const legs=[],arms=[];
  const cloth=mat(0x423653), leather=mat(0x30282b), trim=mat(0xa98b50), hood=mat(0x302b48);
  cloth.map=surface(77,'#bcb5b5','cloth');
  const ell=(p,m,x,y,z,a,b,c)=>{const o=mesh(new THREE.SphereGeometry(1,16,12),m,p,x,y,z);o.scale.set(a,b,c);return o;};
  // Smooth elliptical cross sections, from bottom to top.
  function form(p,m,rings){const v=[],idx=[],n=16;for(const [y,rx,rz,z] of rings){for(let i=0;i<n;i++){const a=i*2*Math.PI/n;v.push(rx*Math.cos(a),y,z+rz*Math.sin(a));}}for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}for(let i=1;i<n-1;i++){idx.push(0,i,i+1);const a=(rings.length-1)*n;idx.push(a,a+i+1,a+i);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m,p,0,0,0);}
  form(player,leather,[[.88,.17,.12,0],[.96,.24,.16,0],[1.08,.23,.15,0],[1.13,.20,.14,0]]);
  form(player,cloth,[[1.04,.20,.14,0],[1.16,.19,.13,0],[1.30,.23,.16,0],[1.45,.29,.18,0],[1.57,.30,.15,0],[1.65,.13,.11,0]]);
  form(player,leather,[[1.08,.215,.155,0],[1.16,.21,.15,0]]);
  mesh(new THREE.BoxGeometry(.11,.085,.035),trim,player,0,1.12,.16);
  ell(player,skin,0,1.68,0,.09,.13,.09);
  ell(player,hood,0,1.85,-.025,.155,.225,.15);
  ell(player,skin,0,1.84,.067,.115,.164,.10);
  for(const s of [-1,1]){ell(player,boots,s*.046,1.87,.154,.015,.009,.009);}
  ell(player,skin,0,1.83,.164,.021,.037,.027);
  const cape=mesh(new THREE.PlaneGeometry(.57,.95,8,12),new THREE.MeshStandardMaterial({color:0x292638,side:THREE.DoubleSide,roughness:1}),player,0,1.12,-.19);
  // Cape follows the existing animation contract; curved back surface.
  const cp=cape.geometry.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i);cp.setXYZ(i,x*(1.0-y*.45),y,-.045-.08*(1-Math.abs(x)/.285));}cape.geometry.computeVertexNormals();
  for(const s of [-1,1]){
    const leg=new THREE.Group();leg.position.set(s*.125,.99,0);player.add(leg);legs.push(leg);
    form(leg,cloth,[[-.49,.087,.085,0],[-.39,.105,.10,0],[-.19,.13,.125,0],[-.03,.13,.12,0]]);
    ell(leg,leather,0,-.48,.012,.087,.095,.088);
    form(leg,leather,[[-.89,.065,.075,0],[-.72,.082,.085,-.012],[-.58,.095,.09,-.01],[-.48,.082,.08,0]]);
    ell(leg,boots,0,-.91,.065,.09,.08,.17);
    const arm=new THREE.Group();arm.position.set(s*.29,1.53,0);player.add(arm);arms.push(arm);
    ell(arm,cloth,s*.035,-.045,0,.115,.13,.115);
    form(arm,cloth,[[-.32,.073,.073,0],[-.22,.09,.085,0],[-.08,.10,.10,0],[0,.09,.09,0]]);
    ell(arm,leather,0,-.32,0,.075,.08,.075);
    form(arm,leather,[[-.56,.052,.053,0],[-.44,.078,.073,0],[-.33,.073,.07,0]]);
    ell(arm,skin,0,-.61,.012,.055,.09,.045);
    ell(arm,skin,-s*.045,-.58,.035,.025,.05,.025);
  }
  player.scale.setScalar(1.15);
  return {player,legs,arms,cape};
}

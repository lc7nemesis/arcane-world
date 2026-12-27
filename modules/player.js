// Arcane World V0.25.2 — procedural humanoid
export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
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
  // Face looks toward +Z, matching the original player orientation.
  const tones=[0xc18e6d,0xe0b394,0x986548,0x69432e,0xdebba2];
  skin=skin.clone(); skin.color.set(tones[appearance.skinTone] ?? tones[0]);
  const hair=mat(appearance.hairColor ?? 0x30241e), brow=hair;
  const white=mat(0xd5cfc0), iris=mat(appearance.eyeColor ?? 0x626b48), pupil=mat(0x171514);
  const lip=mat(0x98634f), crease=mat(0x69463b);
  const head=new THREE.Group();head.position.y=1.84;player.add(head);
  ell(player,skin,0,1.68,0,.085,.13,.085);
  form(head,skin,[[-.155,.045,.055,.035],[-.125,.085,.082,.027],[-.065,.111,.105,.012],[.025,.125,.115,0],[.105,.119,.109,-.008],[.165,.088,.085,-.012],[.19,.035,.038,-.014]]);
  for(const side of [-1,1]){
    ell(head,skin,side*.121,-.008,-.008,.026,.051,.023);
    ell(head,crease,side*.134,-.008,.009,.009,.028,.008);
    ell(head,skin,side*.058,-.035,.087,.052,.047,.032);
    ell(head,crease,side*.052,.027,.104,.039,.019,.014);
    ell(head,white,side*.052,.027,.113,.031,.012,.012);
    ell(head,iris,side*.052,.027,.124,.012,.012,.004);
    ell(head,pupil,side*.052,.027,.128,.005,.007,.002);
    const eyebrow=ell(head,brow,side*.052,.054,.111,.037,.008,.009);eyebrow.rotation.z=side*-.12;
    ell(head,skin,side*.018,-.039,.132,.016,.014,.019);
  }
  ell(head,skin,0,-.003,.118,.019,.043,.024);
  ell(head,skin,0,-.031,.145,.024,.019,.022);
  ell(head,lip,0,-.082,.106,.038,.010,.012);
  ell(head,crease,0,-.083,.117,.034,.0025,.003);
  ell(head,skin,0,-.118,.073,.051,.029,.043);
  const style=appearance.hairStyle ?? 'swept';
  if(style!=='bald'){
    // Partial ellipsoid cap, open around the face.
    const cap=mesh(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI*.49),hair,head,0,.025,-.013);cap.scale.set(.132,.178,.124);
    ell(head,hair,0,.018,-.088,.116,.133,.059);
    for(const side of [-1,1])ell(head,hair,side*.112,.054,-.019,.023,.075,.068);
    if(style==='swept')for(let i=0;i<7;i++){const lock=ell(head,hair,-.084+i*.025,.142+Math.sin(i*.5)*.018,.065,.027,.043,.078);lock.rotation.z=-.48;lock.rotation.x=.30;}
    if(style==='long')for(const side of [-1,1])ell(head,hair,side*.095,-.083,-.057,.045,.145,.067);
  }
  const beard=appearance.beardStyle ?? 'short';
  if(beard!=='none'){
    for(const side of [-1,1]){const cheek=ell(head,hair,side*.083,-.083,.057,.031,.052,.035);cheek.rotation.z=side*.32;const moustache=ell(head,hair,side*.022,-.061,.117,.027,.009,.012);moustache.rotation.z=-side*.18;}
    ell(head,hair,0,-.133,.064,.066,beard==='long'?.085:.035,.049);
  }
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

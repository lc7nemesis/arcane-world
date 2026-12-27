// Arcane World V0.25.2.1 — procedural humanoid
export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
  const player=new THREE.Group(); scene.add(player);
  const legs=[],arms=[];
  const cloth=mat(0x62594e), leather=mat(0x45372e), trim=mat(0xa98b50), hood=mat(0x302b48);
  cloth.map=surface(77,'#bcb5b5','cloth');
  const ell=(p,m,x,y,z,a,b,c)=>{const o=mesh(new THREE.SphereGeometry(1,16,12),m,p,x,y,z);o.scale.set(a,b,c);return o;};
  // Smooth elliptical cross sections, from bottom to top.
  function form(p,m,rings){const v=[],idx=[],uv=[],n=24;for(const [y,rx,rz,z] of rings){for(let i=0;i<n;i++){const a=i*2*Math.PI/n;v.push(rx*Math.cos(a),y,z+rz*Math.sin(a));uv.push(i/n,(y-rings[0][0])/(rings[rings.length-1][0]-rings[0][0]));}}for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}for(let i=1;i<n-1;i++){idx.push(0,i,i+1);const a=(rings.length-1)*n;idx.push(a,a+i+1,a+i);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m,p,0,0,0);}
  form(player,leather,[[.88,.17,.12,0],[.96,.24,.16,0],[1.08,.23,.15,0],[1.13,.20,.14,0]]);
  form(player,cloth,[[1.04,.20,.14,0],[1.16,.19,.13,0],[1.30,.23,.16,0],[1.45,.265,.16,0],[1.53,.275,.145,0],[1.59,.22,.13,0],[1.65,.105,.095,0]]);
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
    ell(head,skin,side*.117,-.008,-.008,.019,.038,.016);
    ell(head,crease,side*.128,-.008,.004,.004,.019,.004);
    ell(head,crease,side*.049,.027,.103,.027,.009,.008);
    ell(head,white,side*.049,.027,.108,.023,.0065,.006);
    ell(head,iris,side*.049,.027,.114,.007,.007,.002);
    ell(head,pupil,side*.049,.027,.116,.003,.004,.001);
    const eyebrow=ell(head,brow,side*.049,.044,.107,.025,.0035,.004);eyebrow.rotation.z=side*-.09;
    ell(head,skin,side*.012,-.035,.112,.010,.008,.012);
  }
  ell(head,skin,0,-.006,.113,.012,.035,.014);
  ell(head,skin,0,-.028,.127,.015,.012,.013);
  ell(head,lip,0,-.078,.103,.027,.005,.005);
  ell(head,crease,0,-.078,.108,.025,.0015,.0015);
  const style=appearance.hairStyle ?? 'swept';
  if(style!=='bald'){
    // Partial ellipsoid cap, open around the face.
    const cap=mesh(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI*.49),hair,head,0,.025,-.013);cap.scale.set(.132,.178,.124);
    ell(head,hair,0,.018,-.088,.116,.133,.059);
    for(const side of [-1,1])ell(head,hair,side*.105,.054,-.019,.019,.065,.063);
    if(style==='swept')for(let i=0;i<11;i++){const lock=ell(head,hair,-.09+i*.017,.145+Math.sin(i*.3)*.012,.025,.018,.027,.072);lock.rotation.z=-.48;lock.rotation.x=.30;}
    if(style==='long')for(const side of [-1,1])ell(head,hair,side*.095,-.083,-.057,.045,.145,.067);
  }
  const beard=appearance.beardStyle ?? 'short';
  if(beard!=='none'){
    for(const side of [-1,1]){const cheek=ell(head,hair,side*.083,-.083,.057,.023,.039,.024);cheek.rotation.z=side*.32;const moustache=ell(head,hair,side*.018,-.061,.108,.020,.004,.005);moustache.rotation.z=-side*.18;}
    ell(head,hair,0,-.125,.064,.056,beard==='long'?.075:.025,.039);
  }
  form(player,leather,[[1.61,.112,.101,0],[1.64,.111,.100,0],[1.67,.097,.092,0]]);
  const cape=mesh(new THREE.PlaneGeometry(.57,.95,8,12),new THREE.MeshStandardMaterial({color:0x292638,side:THREE.DoubleSide,roughness:1}),player,0,1.12,-.19);
  // Cape follows the existing animation contract; curved back surface.
  const cp=cape.geometry.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i);cp.setXYZ(i,x*(1.0-y*.45),y,-.045-.08*(1-Math.abs(x)/.285));}cape.geometry.computeVertexNormals();
  for(const s of [-1,1]){
    const leg=new THREE.Group();leg.position.set(s*.125,.99,0);player.add(leg);legs.push(leg);
    form(leg,cloth,[[-.49,.087,.085,0],[-.39,.105,.10,0],[-.19,.13,.125,0],[-.03,.13,.12,0]]);
    ell(leg,leather,0,-.48,.012,.087,.095,.088);
    form(leg,leather,[[-.89,.065,.075,0],[-.72,.082,.085,-.012],[-.58,.095,.09,-.01],[-.48,.082,.08,0]]);
    form(leg,boots,[[-.985,.078,.13,.055],[-.96,.084,.145,.055],[-.91,.082,.13,.045],[-.86,.065,.085,0]]);
    const arm=new THREE.Group();arm.position.set(s*.265,1.53,0);player.add(arm);arms.push(arm);
    ell(arm,cloth,s*.012,-.045,0,.085,.10,.09);
    form(arm,cloth,[[-.32,.073,.073,0],[-.22,.09,.085,0],[-.08,.085,.085,0],[0,.073,.073,0]]);
    ell(arm,leather,0,-.32,0,.075,.08,.075);
    form(arm,leather,[[-.56,.052,.053,0],[-.44,.078,.073,0],[-.33,.073,.07,0]]);
    ell(arm,skin,0,-.62,.012,.052,.083,.031);
    ell(arm,skin,-s*.039,-.59,.027,.016,.035,.016);
  }
  player.scale.setScalar(1.15);
  return {player,legs,arms,cape};
}

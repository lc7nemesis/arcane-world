import { createSpine } from './spine.js';
import { createHitDetector, poseAction } from './actions.js';
import { createGait } from './gait.js';

// Bake rigid details into one indexed, vertex-colored mesh per finish and joint.
function bakeJoint(T, joint, finishes) {
  const groups = new Map();
  for (const part of joint.children) {
    if (!part.isMesh || part.material.map) continue;
    const finish = part.material.metalness > .3 ? finishes.metal : finishes.matte;
    if (!groups.has(finish)) groups.set(finish, []);
    groups.get(finish).push(part);
  }
  for (const [material, parts] of groups) {
    const positions = [], normals = [], colors = [], indices = [];
    for (const part of parts) {
      part.updateMatrix();
      const geo = part.geometry.applyMatrix4(part.matrix);
      const offset = positions.length / 3;
      const {position, normal} = geo.attributes;
      positions.push(...position.array);
      normals.push(...normal.array);
      const {r,g,b} = part.material.color;
      for (let i=0; i<position.count; i++) colors.push(r,g,b);
      for (const i of geo.index.array) indices.push(offset+i);
      joint.remove(part);
      geo.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const batch = new T.Mesh(geo,material);
    batch.castShadow = batch.receiveShadow = true;
    joint.add(batch);
  }
}

function mantle(T, player, mesh, surface) {
  const map = surface(91, '#183756', 'cloth');
  const ctx = map.image.getContext('2d');
  const shade = ctx.createLinearGradient(0,0,0,512);
  shade.addColorStop(0,'#116064b0');
  shade.addColorStop(1,'#171637cf');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,512,512);
  ctx.strokeStyle='#deb56a';
  for (const inset of [10,24]) {
    ctx.lineWidth=inset===10?7:2;
    ctx.strokeRect(inset,inset,512-2*inset,512-2*inset);
  }
  ctx.translate(256,205);
  for(const radius of [86,98]){
    ctx.beginPath();
    ctx.arc(0,0,radius,0,Math.PI*2);
    ctx.stroke();
  }
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    const length=i%2===0?74:i===3?192:122;
    ctx.beginPath();
    ctx.moveTo(-18,0);
    ctx.lineTo(0,-length);
    ctx.lineTo(18,0);
    ctx.fillStyle=i%2?'#f5cd81':'#b88545';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0,-length-12,4,0,Math.PI*2);
    ctx.fill();
  }
  ctx.fillStyle='#09253d';
  ctx.fillRect(-21,-21,42,42);
  ctx.fillStyle='#62eadc';
  ctx.rotate(Math.PI/4);
  ctx.fillRect(-13,-13,26,26);
  map.needsUpdate=true;
  const geo=new T.PlaneGeometry(1,1,32,20);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)*2, t=.5-pos.getY(i);
    const fold=.025*Math.cos(4*Math.PI*u+.5*t);
    pos.setXYZ(i,u*(.223+.128*t),-t*(1.12-.16*Math.abs(u)),
      -.048-.29*t+.064*u*u+fold);
  }
  geo.computeVertexNormals();
  return mesh(geo,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.94}),player,0,1.59,-.129);
}

export function createPlayer(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
  const player=new THREE.Group(); scene.add(player);
  const legs=[],arms=[],knees=[],elbows=[];
  const cloth=mat(0x237779), leather=mat(0x542e24), trim=mat(0xe4b367), hood=mat(0x19334b);
  cloth.map=surface(77,'#edebe0','cloth');
  const ell=(p,m,x,y,z,a,b,c)=>{const o=mesh(new THREE.SphereGeometry(1,12,8),m,p,x,y,z);o.scale.set(a,b,c);return o;};
  // Smooth elliptical cross sections, from bottom to top.
  function form(p,m,rings){const v=[],idx=[],uv=[],n=24;for(const [y,rx,rz,z] of rings){for(let i=0;i<n;i++){const a=i*2*Math.PI/n;v.push(rx*Math.cos(a),y,z+rz*Math.sin(a));uv.push(i/n,(y-rings[0][0])/(rings[rings.length-1][0]-rings[0][0]));}}for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}for(let i=1;i<n-1;i++){idx.push(0,i,i+1);const a=(rings.length-1)*n;idx.push(a,a+i+1,a+i);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m,p,0,0,0);}
  const steel=mat(0x35475c), edge=mat(0x99613b), gem=mat(0x35e5de), dark=mat(0x262638);
  trim.metalness=steel.metalness=.55;
  const joint=(parent,x,y,z)=>{
    const node=new THREE.Group();
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  };
  const box=(p,m,x,y,z,w,h,d,angle=0)=>{
    const o=mesh(new THREE.BoxGeometry(w,h,d,1,p===player && h>.15?10:1,1),m,p,x,y,z);
    o.rotation.z=angle;
    return o;
  };
  function band(p,m,y,w,d,h,z=0){
    form(p,m,[[y-h/2,w,d,z],[y+h/2,w,d,z]]);
  }
  function jewel(p,x,y,z,r){
    box(p,trim,x,y,z,r,r,.018,Math.PI/4);
    box(p,gem,x,y,z+.011,r*.64,r*.64,.014,Math.PI/4);
  }

  const feet=[];
  const waist=joint(player,0,0,0);
  // Fitted doublet, padded hips, crossed baldric and a riveted utility belt.
  form(player,dark,[[.88,.17,.12,0],[.97,.231,.155,0],[1.12,.192,.135,0]]);
  form(player,cloth,[[.93,.25,.171,0],[1.11,.204,.14,0],[1.23,.197,.136,0],
    [1.38,.244,.161,0],[1.49,.276,.172,0],[1.55,.272,.14,0],[1.61,.16,.112,0]]);
  band(waist,trim,.942,.253,.173,.016);
  band(waist,hood,1.055,.229,.162,.065);
  band(waist,leather,1.128,.221,.158,.093);
  for(const y of [1.09,1.165])band(waist,edge,y,.224,.16,.012);
  box(waist,trim,0,1.128,.163,.124,.081,.025);
  box(waist,leather,0,1.128,.18,.094,.052,.014);
  jewel(waist,0,1.128,.193,.037);
  for(const s of [-1,1]){
    for(let j=0;j<2;j++)ell(waist,trim,s*(.093+j*.043),1.13,.146-j*.018,.009,.009,.008);
    box(waist,leather,s*.187,1.058,.105,.117,.143,.082);
    box(waist,edge,s*.187,1.093,.152,.121,.067,.017);
    ell(waist,trim,s*.187,1.08,.166,.012,.012,.006);
    box(player,trim,s*.069,1.385,.166,.009,.203,.012,s*.22);
  }
  box(player,leather,0,1.365,.176,.068,.55,.026,-.76);
  box(player,edge,-.02,1.381,.191,.008,.535,.006,-.76);
  jewel(player,.104,1.474,.198,.056);
  // Face looks toward +Z, matching the original player orientation.
  const tones=[0xc18e6d,0xe0b394,0x986548,0x69432e,0xdebba2];
  skin=skin.clone(); skin.color.set(tones[appearance.skinTone] ?? tones[0]);
  const hair=mat(appearance.hairColor ?? 0x30241e), brow=hair;
  const white=mat(0xd5cfc0), iris=mat(appearance.eyeColor ?? 0x28aea8), pupil=mat(0x171514);
  const lip=mat(0x98634f), crease=mat(0x69463b);
  const head=new THREE.Group();head.position.y=1.84;player.add(head);
  ell(player,skin,0,1.68,0,.085,.13,.085);
  form(head,skin,[[-.155,.045,.055,.035],[-.125,.085,.082,.027],[-.065,.111,.105,.012],[.025,.125,.115,0],[.105,.119,.109,-.008],[.165,.088,.085,-.012],[.19,.035,.038,-.014]]);
  for(const side of [-1,1]){
    ell(head,skin,side*.117,-.008,-.008,.019,.038,.016);
    ell(head,crease,side*.128,-.008,.004,.004,.019,.004);
    ell(head,crease,side*.049,.027,.103,.027,.009,.008);
    ell(head,white,side*.049,.027,.108,.023,.009,.006);
    ell(head,iris,side*.049,.027,.114,.007,.007,.002);
    ell(head,pupil,side*.049,.027,.116,.003,.004,.001);
    const eyebrow=ell(head,brow,side*.049,.046,.107,.029,.005,.004);eyebrow.rotation.z=side*.15;
    ell(head,skin,side*.012,-.035,.112,.010,.008,.012);
  }
  ell(head,skin,0,-.006,.113,.012,.035,.014);
  ell(head,skin,0,-.028,.127,.015,.012,.013);
  ell(head,lip,0,-.078,.121,.027,.005,.005);
  ell(head,crease,0,-.078,.125,.025,.0015,.0015);
  const style=appearance.hairStyle ?? 'swept';
  if(style!=='bald'){
    // Partial ellipsoid cap, open around the face.
    const cap=mesh(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI*.5),hair,head,0,.025,-.013);cap.scale.set(.14,.201,.148);
    // Raise the hairline at the forehead and extend it down the nape.
    const hairline=cap.geometry.attributes.position;
    for(let i=0;i<hairline.count;i++){
      const y=hairline.getY(i),z=hairline.getZ(i);
      hairline.setY(i,y+(1-y)*(.43*z-.075));
    }
    cap.geometry.computeVertexNormals();
    ell(head,hair,0,.034,-.081,.118,.144,.072);
    for(const side of [-1,1])ell(head,hair,side*.112,.049,-.02,.022,.066,.076);
    if(style==='swept')for(let i=0;i<11;i++){const lock=ell(head,hair,-.09+i*.017,.151+Math.sin(i*.3)*.025,.064,.03,.041,.073);lock.rotation.z=-.48;lock.rotation.x=.65;}
    if(style==='long')for(const side of [-1,1])ell(head,hair,side*.095,-.083,-.057,.045,.145,.067);
  }
  const beard=appearance.beardStyle ?? 'short';
  if(beard!=='none'){
    const chin=beard==='long'?-.221:-.163;
    form(head,hair,[[chin,.042,.045,.057],[-.132,.082,.077,.04],
      [-.11,.096,.084,.034],[-.091,.104,.085,.029]]);
    for(const side of [-1,1]){
      const cheek=ell(head,hair,side*.088,-.084,.055,.022,.06,.046);
      cheek.rotation.z=side*-.47;
      const moustache=ell(head,hair,side*.021,-.062,.117,.026,.009,.008);
      moustache.rotation.z=-side*.21;
    }
  }
  // Layered collar and shoulder-anchored traveling cloak.
  const cape=mantle(THREE,player,mesh,surface);
  form(player,hood,[[1.505,.279,.169,0],[1.579,.242,.184,-.015],
    [1.623,.174,.147,-.02],[1.657,.127,.129,-.022]]);
  band(player,trim,1.526,.279,.178,.015);
  band(player,cloth,1.626,.18,.152,.034,-.016);
  jewel(player,0,1.549,.183,.083);
  ell(player,hood,0,1.534,-.16,.202,.108,.094);

  for(const s of [-1,1]){
    const thigh=joint(player,s*.117,.99,0);
    const shin=joint(thigh,0,-.476,.014);
    legs.push(thigh);
    knees.push(shin);
    form(thigh,dark,[[-.483,.078,.083,.014],[-.385,.095,.102,.018],
      [-.21,.114,.113,0],[-.063,.119,.129,0],[.025,.105,.11,0]]);
    band(thigh,leather,-.256,.117,.122,.051);
    box(thigh,trim,s*.082,-.256,.084,.039,.033,.016);
    ell(shin,dark,0,0,0,.088,.089,.087);
    ell(shin,steel,0,-.013,.06,.087,.101,.061);
    box(shin,trim,0,-.011,.12,.045,.045,.009,Math.PI/4);
    form(shin,leather,[[-.445,.063,.076,-.015],[-.358,.067,.071,-.014],
      [-.236,.084,.099,-.026],[-.144,.091,.103,-.021],[-.052,.078,.084,0]]);
    band(shin,edge,-.136,.098,.112,.058,-.016);
    band(shin,trim,-.115,.099,.113,.011,-.016);
    band(shin,dark,-.361,.078,.092,.039,-.015);
    const foot=joint(shin,0,-.406,-.014);
    feet.push(foot);
    form(foot,boots,[[-.512,.082,.146,.038],[-.472,.087,.156,.038],
      [-.427,.081,.148,.035],[-.382,.069,.085,-.008]]);
    band(foot,dark,-.496,.087,.156,.035,.038);
    band(foot,edge,-.471,.088,.157,.014,.038);

    for(const part of foot.children)part.position.sub(foot.position);

    const upper=joint(player,s*.286,1.526,0);
    const fore=joint(upper,0,-.32,0);
    arms.push(upper);
    elbows.push(fore);
    upper.rotation.z=s*.102;
    form(upper,hood,[[-.33,.066,.067,0],[-.21,.085,.088,0],
      [-.077,.093,.09,0],[.012,.075,.076,0]]);
    ell(upper,steel,0,-.018,0,.124,.126,.142);
    band(upper,trim,-.064,.123,.142,.023);
    band(upper,steel,-.105,.113,.13,.055);
    band(upper,trim,-.134,.114,.131,.011);
    jewel(upper,0,-.009,.14,.052);
    band(upper,cloth,-.238,.087,.089,.064);
    ell(fore,dark,0,0,0,.071,.073,.073);
    form(fore,leather,[[-.269,.053,.054,0],[-.184,.063,.067,0],
      [-.087,.081,.082,0],[-.039,.072,.073,0]]);
    band(fore,trim,-.065,.082,.084,.022);
    band(fore,trim,-.229,.061,.062,.016);
    box(fore,steel,0,-.144,.066,.078,.132,.022);
    jewel(fore,0,-.14,.083,.039);
    ell(fore,dark,0,-.295,.005,.047,.079,.057);
    for(let i=0;i<4;i++){
      const length=[.034,.043,.044,.037][i];
      ell(fore,leather,-s*.006,-.34,.034-i*.021,.027,length,.013);
    }
    ell(fore,edge,-s*.029,-.299,.049,.021,.044,.021).rotation.x=-.48;
  }
  const finishes={
    matte:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}),
    metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.55})
  };
  const joints=[head,...legs,...knees,...feet,...arms,...elbows];
  for(const node of [player,waist,...joints])bakeJoint(THREE,node,finishes);

  const hips=new THREE.Bone();
  hips.position.y=.99;
  player.add(hips);
  for(const part of [waist,...legs]){
    part.position.sub(hips.position);
    hips.add(part);
  }
  // Pose target for gait, guard and actions. The spine resolves it per joint.
  const chest=new THREE.Object3D();
  player.scale.setScalar(1.15);
  const rig={player,hips,chest,head,legs,knees,feet,arms,elbows,cape};
  const articulate=createSpine(THREE,rig);
  const gait=createGait(THREE,rig);
  const detect=createHitDetector(THREE,elbows,feet);
  function animate(dt,dx,dz,yaw,action){
    if(dt<=0)return;
    gait(dt,dx,dz,yaw,action);
    if(action && action.mode!=='ready')poseAction(rig,action);
    articulate(dt,dx,dz,yaw,action);
  }
  animate(1/30,0,0,0);
  return {player,legs,arms,cape,joints,animate,detect};
}

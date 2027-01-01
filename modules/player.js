import { createShieldRig } from './shield.js';
import { DEFENSE, createLoadout, equipment } from './equipment.js';
import { sculpt } from './sculpt.js';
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
      if(geo.attributes.color) colors.push(...geo.attributes.color.array);
      else for (let i=0; i<position.count; i++) colors.push(r,g,b);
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
  const geo=new T.PlaneGeometry(1,1,28,14);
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
  const cloth=mat(appearance.tunicColor ?? 0x237779), leather=mat(appearance.leatherColor ?? 0x542e24), trim=mat(0xe4b367), hood=mat(0x19334b);
  cloth.map=surface(77,'#edebe0','cloth');
  const weave=cloth.map.image.getContext('2d');
  weave.fillStyle='#efe9dc77';
  weave.fillRect(0,0,512,512);
  weave.fillStyle='#45291316';
  for(let i=0;i<512;i+=5)weave.fillRect(0,i,512,1);
  weave.fillStyle='#ffffff33';
  for(let i=0;i<512;i+=4)weave.fillRect(i,0,1,512);
  cloth.roughness=.88;
  const ell=(p,m,x,y,z,a,b,c)=>{const o=mesh(new THREE.SphereGeometry(1,a<.025?8:12,a<.025?5:7),m,p,x,y,z);o.scale.set(a,b,c);return o;};
  const {form,strand}=sculpt(THREE,mesh);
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
    form(p,m,[[y-h/2,w,d,z],[y+h/2,w,d,z]],16);
  }
  function jewel(p,x,y,z,r){
    box(p,trim,x,y,z,r,r,.018,Math.PI/4);
    box(p,gem,x,y,z+.011,r*.64,r*.64,.014,Math.PI/4);
  }

  const feet=[];
  let wrist;
  const waist=joint(player,0,0,0);
  // Fitted doublet, padded hips, crossed baldric and a riveted utility belt.
  const build=THREE.MathUtils.clamp(appearance.build ?? 1,.94,1.05);
  form(player,dark,[[.868,.147,.108,-.008],[.905,.201,.139,-.015],
    [.972,.237,.162,-.014],[1.027,.229,.15,-.007],[1.12,.192,.135,0]]);
  form(player,cloth,[[.923,.249,.177,0],[.943,.251,.174,0],[1.013,.235,.162,-.005],
    [1.101,.201,.14,0],[1.164,.199,.14,0],[1.191,.211,.153,0],
    [1.213,.197,.138,0],[1.25,.2,.144,0],[1.278,.212,.149,0],
    [1.303,.211,.145,0],[1.35,.232,.153,0],[1.398,.247,.167,.004],
    [1.453,.267,.178,.006],[1.493,.276,.174,.003],[1.54,.271,.151,0],
    [1.585,.208,.132,0],[1.615,.151,.107,0]],24,(p,u,v,a)=>{
      const drape=THREE.MathUtils.smoothstep(p.y,.975,1.06);
      const fold=.008*Math.sin(7*a+11*p.y)+.004*Math.cos(12*a-9*p.y);
      const chest=Math.exp(-(((p.y-1.45)/.086)**2));
      p.x*=1+(build-1)*chest;
      p.z+=v*(drape*fold*(1-chest)+chest*(.009-.014*Math.exp(-80*u*u)));
      p.y+=drape*.013*Math.sin(2*a+5*p.y);
    });
  form(waist,trim,[[.933,.256,.181,0],[.951,.255,.18,0]],24);
  band(waist,hood,1.055,.229,.162,.065);
  band(waist,leather,1.128,.221,.158,.093);
  for(const y of [1.09,1.165])band(waist,edge,y,.224,.16,.012);
  box(waist,trim,0,1.128,.163,.124,.081,.025);
  box(waist,leather,0,1.128,.18,.094,.052,.014);
  jewel(waist,0,1.128,.193,.037);
  for(const s of [-1,1]){
    for(let j=0;j<2;j++)ell(waist,trim,s*(.093+j*.043),1.13,.146-j*.018,.009,.009,.008);
    form(waist,leather,[[.988,.041,.027,.108],[.997,.057,.041,.108],
      [1.078,.061,.045,.107],[1.127,.052,.036,.106]],12).position.x=s*.187;
    form(waist,edge,[[1.049,.029,.008,.154],[1.071,.056,.012,.151],
      [1.111,.059,.014,.145],[1.128,.051,.01,.138]],10).position.x=s*.187;
    ell(waist,trim,s*.187,1.073,.165,.012,.012,.006);
    strand(player,trim,[[s*.089,1.286,.137,.003],[s*.071,1.366,.16,.004],
      [s*.056,1.45,.186,.004],[s*.052,1.511,.172,.003]]);
  }
  // Follow the changing depth of the chest, including under spinal flexion.
  const strap=[[1.164,-.18,.085],[1.22,-.132,.124],[1.3,-.066,.151],
    [1.38,.013,.178],[1.455,.09,.185],[1.51,.145,.153],[1.555,.192,.11]];
  form(player,leather,strap.map(([y,x,z])=>[y,.049,.016,z,x]),10);
  for(const side of [-1,1])strand(player,edge,strap.map(([y,x,z])=>[x+side*.035,y,z+.011,.0035]));
  jewel(player,.104,1.474,.197,.056);
  // Face looks toward +Z, matching the original player orientation.
  const tones=[0xc18e6d,0xe0b394,0x986548,0x69432e,0xdebba2];
  skin=skin.clone(); skin.color.set(tones[appearance.skinTone] ?? tones[0]);
  const hair=mat(appearance.hairColor ?? 0x30241e), brow=hair;
  const white=mat(0xd5cfc0), iris=mat(appearance.eyeColor ?? 0x28aea8), pupil=mat(0x171514);
  const lip=mat(0x98634f), crease=mat(0x69463b);
  const head=new THREE.Group();head.position.y=1.84;player.add(head);
  ell(player,skin,0,1.68,0,.085,.13,.085);
  const jaw=THREE.MathUtils.clamp(appearance.jawWidth ?? 1,.88,1.1);
  const beard=appearance.beardStyle ?? 'short';
  const shadow=skin.clone();
  shadow.color.multiplyScalar(.62);
  const face=form(head,skin,[
    [-.155,.038*jaw,.046,.049],[-.143,.063*jaw,.066,.043],
    [-.121,.085*jaw,.083,.031],[-.098,.099*jaw,.095,.019],
    [-.078,.104,.102,.014],[-.054,.108,.108,.01],[-.025,.116,.111,.006],
    [-.004,.123,.114,.003],[.017,.124,.111,.001],[.031,.123,.11,0],
    [.048,.124,.117,0],[.071,.123,.118,-.002],[.11,.117,.111,-.007],
    [.151,.095,.094,-.011],[.18,.058,.064,-.014],[.191,.012,.017,-.015]
  ],40,(p,u,v)=>{
    if(v<=0)return;
    const bump=(x,y,w,h)=>Math.exp(-(((Math.abs(p.x)-x)/w)**2+((p.y-y)/h)**2));
    p.z+=v*(.015*bump(.065,-.008,.039,.026)-.009*bump(.05,.026,.028,.016)
      +.011*bump(.045,.048,.042,.014)+.01*bump(0,-.12,.035,.024));
  });
  // Colour the jaw itself so the beard follows the cheek and chin silhouette.
  const geo=face.geometry, pos=geo.attributes.position, colors=[];
  const tint=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i);
    const line=-.094+.113*(x/.119)**2.25;
    const amount=beard==='none'?0:THREE.MathUtils.smoothstep(line-y,-.015,.029)
      *THREE.MathUtils.smoothstep(z,-.04,.012);
    tint.copy(skin.color).lerp(hair.color,amount).multiplyScalar(1-.11*Math.cos(140*x)*amount);
    colors.push(tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  form(head,skin,[[-.044,.009,.008,.117],[-.035,.016,.017,.124],
    [-.025,.014,.018,.126],[-.009,.012,.016,.116],[.019,.011,.011,.11],
    [.047,.017,.007,.11]],12);
  for(const s of [-1,1]){
    const line=(m,points,r=6)=>strand(head,m,points.map(([x,...rest])=>[s*x,...rest]),r);
    const ear=form(head,skin,[[-.049,.008,.011,.001,.119*s],[-.035,.015,.018,0,.12*s],
      [.006,.021,.021,-.008,.122*s],[.027,.014,.014,-.011,.124*s],[.032,.006,.008,-.012,.124*s]],10);
    ear.rotation.z=-s*.05;
    ell(head,shadow,s*.137,-.004,.001,.006,.023,.011);
    line(skin,[[.13,-.034,.008,.002],[.142,-.006,.009,.004],[.14,.017,.002,.004],[.128,.026,-.008,.002]]);
    const eye=ell(head,white,s*.048,.024,.101,.023,.009,.007);
    eye.rotation.y=s*.27;
    ell(head,iris,s*.047,.024,.108,.008,.008,.002);
    ell(head,pupil,s*.047,.024,.11,.004,.005,.0015);
    ell(head,white,s*.045,.027,.112,.0017,.0017,.001);
    line(crease,[[.024,.022,.109,.001],[.043,.033,.111,.0028],[.06,.032,.105,.0025],[.074,.027,.093,.001]]);
    line(skin,[[.025,.021,.11,.001],[.046,.015,.11,.003],[.062,.017,.105,.003],[.074,.027,.094,.001]]);
    line(brow,[[.019,.042,.122,.002],[.034,.045,.124,.006],[.06,.052,.113,.006],[.082,.049,.094,.002],[.093,.044,.08,.0004]]);
    ell(head,skin,s*.014,-.035,.119,.011,.008,.011);
    ell(head,crease,s*.012,-.04,.127,.005,.002,.003);
    line(lip,[[0,-.077,.118,.004],[.012,-.076,.118,.005],[.033,-.078,.112,.001]]);
    line(crease,[[0,-.077,.123,.0013],[.018,-.077,.12,.0013],[.034,-.078,.111,.0004]]);
    if(beard!=='none'){
      line(hair,[[.001,-.057,.12,.004],[.014,-.059,.12,.009],[.035,-.066,.112,.008],[.057,-.079,.099,.0005]]);
    }
  }
  if(beard==='long')form(head,hair,[[-.221,.018,.022,.065],[-.17,.054,.056,.052],[-.134,.08,.078,.038],[-.114,.09,.085,.03]]);
  const style=appearance.hairStyle ?? 'swept';
  if(style!=='bald'){
    form(head,hair,[[-.104,.106,.113,-.006],[-.086,.126,.135,-.008],
      [-.028,.139,.15,-.012],[.039,.138,.148,-.011],[.099,.131,.14,-.014],
      [.153,.113,.117,-.012],[.197,.074,.088,-.008],[.215,.018,.024,0]],28,(p,u,v,a)=>{
      const f=(.215-p.y)/.319;
      p.y+=f*(.108+.101*v-.004*v*v+.005*Math.cos(7*a));
      const ridge=.005*Math.sin(a*11+f*3);
      p.x+=ridge*u;
      p.z+=ridge*v;
      if(style==='swept'){
        p.x+=.022*(1-f)**2;
        p.y+=.012*v*(1-f)+ridge;
      }
    });
    const sheen=hair.clone();
    sheen.color.multiplyScalar(1.55);
    if(style==='swept')for(let i=0;i<9;i++){
      const x=(i-4)*.023, h=1-(x/.13)**2;
      strand(head,i%3===1?sheen:hair,[[x-.044,.052+.027*h+.012*Math.sin(i*1.7),.137*h,.001],
        [x-.023,.097+.021*h,.126*h,.015+.003*Math.cos(i*1.7)],[x+.012,.158+.038*h,.071*h,.022],
        [x+.03,.161+.036*h,-.011,.016],[x+.018,.119,-.105*h,.002]],8);
    }
    if(style==='long')for(const s of [-1,1])ell(head,hair,s*.095,-.083,-.057,.045,.145,.067);
  }
  // Layered collar and shoulder-anchored traveling cloak.
  // Keep the attachment for future garments without allocating a cloak at spawn.
  const cape=appearance.cape ? mantle(THREE,player,mesh,surface) : joint(player,0,1.59,-.129);
  form(player,hood,[[1.505,.279,.169,0],[1.579,.242,.184,-.015],
    [1.623,.174,.147,-.02],[1.657,.127,.129,-.022]]);
  band(player,trim,1.526,.279,.178,.015);
  form(player,cloth,[[1.609,.204,.166,-.02],[1.633,.175,.15,-.02],[1.648,.151,.14,-.02]]);
  jewel(player,0,1.549,.183,.083);
  ell(player,hood,0,1.534,-.16,.202,.108,.094);

  for(const s of [-1,1]){
    const thigh=joint(player,s*.117,.99,0);
    const shin=joint(thigh,0,-.476,.014);
    legs.push(thigh);
    knees.push(shin);
    form(thigh,dark,[[-.501,.065,.073,.012],[-.459,.082,.087,.014],
      [-.415,.087,.092,.016,-s*.005],[-.36,.093,.106,.017,-s*.004],
      [-.302,.107,.111,.009,s*.004],[-.264,.109,.112,.005,s*.005],
      [-.209,.116,.119,.005,s*.006],[-.139,.12,.132,0,s*.005],
      [-.062,.122,.137,-.007],[.026,.105,.118,-.01]],16,(p,u,v)=>{
        p.z+=.005*u*s*Math.sin(p.y*27)*v;
      });
    form(thigh,leather,[[-.282,.115,.121,.007,s*.005],
      [-.231,.119,.125,.005,s*.005]]);
    box(thigh,trim,s*.082,-.256,.103,.039,.033,.016);
    ell(shin,dark,0,0,0,.088,.089,.087);
    form(shin,steel,[[-.112,.029,.023,.065],[-.085,.066,.044,.063],
      [-.03,.087,.061,.061],[.019,.086,.054,.064],[.062,.061,.035,.061],
      [.079,.027,.017,.055]],12);
    box(shin,trim,0,-.011,.12,.045,.045,.009,Math.PI/4);
    form(shin,leather,[[-.44,.067,.072,-.014],[-.381,.071,.078,-.015],
      [-.342,.067,.069,-.015],[-.312,.072,.082,-.021],[-.287,.071,.081,-.022],
      [-.236,.084,.098,-.031,-s*.004],[-.196,.093,.108,-.028,-s*.006],
      [-.144,.092,.102,-.021],[-.093,.081,.086,-.011],[-.041,.076,.079,0]]);
    band(shin,edge,-.136,.101,.116,.058,-.022);
    band(shin,trim,-.115,.103,.118,.011,-.022);
    band(shin,dark,-.361,.078,.092,.039,-.015);
    const foot=joint(shin,0,-.406,-.014);
    feet.push(foot);
    // Wider medial toe, narrow heel, raised instep and a curved toe spring.
    function last(p,u,v){
      p.x=p.x*(.91+.13*v)-s*.014*Math.max(v,0)**2;
      p.y+=.014*Math.max(v,0)**5;
    }
    form(foot,boots,[[-.49,.091,.153,.04],[-.459,.093,.155,.041],
      [-.44,.091,.149,.04],[-.429,.086,.132,.028],[-.414,.08,.102,.004],
      [-.382,.074,.085,-.011],[-.35,.068,.072,-.013]],16,last);
    form(foot,dark,[[-.513,.089,.15,.038],[-.506,.097,.159,.039],
      [-.479,.097,.158,.039]],16,last);
    form(foot,edge,[[-.482,.098,.16,.039],[-.472,.097,.159,.039]],16,last);
    strand(foot,edge,[[-.072,-.458,.109,.002],[-.05,-.435,.111,.003],
      [0,-.424,.114,.003],[.05,-.435,.111,.003],[.072,-.458,.109,.002]]);

    for(const part of foot.children)part.position.sub(foot.position);

    const upper=joint(player,s*.286,1.526,0);
    const fore=joint(upper,0,-.32,0);
    arms.push(upper);
    elbows.push(fore);
    upper.rotation.z=s*.102;
    form(upper,hood,[[-.344,.053,.057,0],[-.305,.068,.07,-.004],
      [-.266,.073,.08,.004],[-.221,.083,.09,.008],
      [-.178,.092,.101,.009,s*.003],[-.127,.092,.097,.001],
      [-.089,.101,.102,-.004],[-.029,.11,.105,0],[.043,.079,.08,0]]);
    form(upper,steel,[[-.138,.103,.118,0],[-.097,.114,.132,0],
      [-.053,.126,.142,0],[-.009,.128,.143,0],[.036,.12,.13,0],
      [.076,.098,.101,0,-s*.012],[.101,.063,.072,0,-s*.024],
      [.111,.024,.036,0,-s*.032]],16,(p,u,v)=>{p.y-=s*u*.019;});
    for(const y of [-.065,-.131]){
      const w=y<-.1?.112:.13;
      form(upper,trim,[[y-.008,w,.015+w,0],[y+.008,w+.002,.017+w,0]],
        16,(p,u)=>{p.y-=s*u*.019;});
    }
    jewel(upper,0,-.009,.14,.052);
    band(upper,cloth,-.238,.091,.098,.064,.006);
    ell(fore,dark,0,0,0,.071,.073,.073);
    form(fore,leather,[[-.272,.051,.055,0],[-.248,.056,.057,0],
      [-.21,.058,.064,.001],[-.154,.071,.076,.002],[-.106,.079,.083,.001],
      [-.068,.082,.083,-.002],[-.034,.071,.074,-.002],[-.012,.062,.061,0]]);
    band(fore,trim,-.065,.082,.084,.022);
    band(fore,trim,-.229,.061,.062,.016);
    form(fore,steel,[[-.218,.018,.009,.061],[-.183,.04,.014,.067],
      [-.103,.047,.015,.076],[-.084,.028,.012,.08]],10);
    jewel(fore,0,-.14,.087,.039);
    const hand=s<0 ? (wrist=joint(fore,0,-.256,0)) : fore;
    form(hand,dark,[[-.361,.034,.044,.007,s*.006],[-.34,.049,.061,.005],
      [-.305,.052,.063,.005],[-.276,.045,.053,0],[-.249,.044,.047,0]],12);
    for(let i=0;i<4;i++){
      const z=.046-i*.028, y=-.357+[.002,-.005,0,.011][i];
      strand(hand,leather,[[s*.031,-.31,z,.013],[s*.031,y+.015,z,.017],
        [s*.012,y,z,.017],[-s*.023,y+.002,z,.015],[-s*.039,y+.023,z,.012],
        [-s*.032,y+.038,z,.006]],7);
    }
    strand(hand,edge,[[-s*.019,-.278,.039,.016],[-s*.043,-.303,.048,.023],
      [-s*.055,-.327,.027,.021],[-s*.052,-.335,.005,.016],[-s*.044,-.333,-.006,.004]],8);
    if(hand===wrist)for(const part of hand.children)part.position.sub(wrist.position);
  }
  const finishes={
    matte:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76}),
    metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.61})
  };
  const joints=[head,...legs,...knees,...feet,...arms,...elbows];
  // Keep the closed fist in the existing forearm batch while unarmed.
  // The last index range can be rendered on the wrist when it needs to flex.
  bakeJoint(THREE,wrist,finishes);
  const fist=wrist.children[0];
  const fixed=fist.clone();
  fixed.geometry=fist.geometry.clone();
  fixed.position.copy(wrist.position);
  elbows[0].add(fixed);
  wrist.visible=false;
  for(const node of [player,waist,...joints])bakeJoint(THREE,node,finishes);
  const sleeve=elbows[0].children.find(o=>o.material===finishes.matte).geometry;
  const sleeveCount=sleeve.index.count-fist.geometry.index.count;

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
  function worldItem(item,parent){
    const model=equipment.get(item).model(THREE,parent,mat,mesh);
    bakeJoint(THREE,model,finishes);
    return model;
  }
  const select=createLoadout(THREE,rig,wrist,mat,mesh,model=>bakeJoint(THREE,model,finishes));
  let equipped=null,shield=null;
  function fitShield(item,existing){
    shield?.detach();
    const model=existing ?? worldItem(item,hips);
    shield=createShieldRig(THREE,rig,model,mat,mesh,node=>bakeJoint(THREE,node,finishes),equipment.get(item).style);
    shield.item=item;
    rig.shieldBrace=equipment.get(item).style.brace;
  }
  const articulate=createSpine(THREE,rig);
  const gait=createGait(THREE,rig);
  const detect=createHitDetector(THREE,elbows,feet);
  function animate(dt,dx,dz,yaw,action){
    if(dt<=0)return;
    equipped=select(action?.item);
    if(action?.leftItem && shield?.item!==action.leftItem)fitShield(action.leftItem);
    if(shield){
      if(action?.leftItem)shield.show();
      else shield.hide();
      elbows[1].rotation.set(0,0,0);
    }
    const handling=action?.mode==='draw'||action?.mode==='sheathe';
    const armed=!!equipped && (handling || action.carry===1);
    if(wrist.visible!==armed){
      wrist.visible=armed;
      sleeve.setDrawRange(0,armed?sleeveCount:Infinity);
    }
    elbows[0].rotation.set(0,0,0);
    // Blend from the bare stance to the carried stance without engaging guard.
    const swordPose=armed && (!handling || equipped.style.storage.armedPose(action.carry));
    rig.style=swordPose ? equipped.pose : null;
    wrist.rotation.set(0,0,0);
    gait(dt,dx,dz,yaw,action);
    if(handling)equipped.storage.prepare(action.carry);
    if(!handling && action && action.mode!=='shield' && action.mode!=='ready' && !(armed && action.mode==='attack'))poseAction(rig,action);
    articulate(dt,dx,dz,yaw,action);
    if(rig.style)rig.style.finish();
    if(equipped)equipped.storage.place(action.carry,handling);
    if(action?.leftItem)shield.animate(dt,action);
  }
  animate(1/30,0,0,0);
  function resolve(action,targets,onHit){
    if(equipped && action.wielded)equipped.detect(action,targets,onHit);
    else if(action.impact && targets.size)detect(action.strike,targets,onHit);
  }
  function receive(item,model){
    if(equipment.get(item).category===DEFENSE)return fitShield(item,model);
    equipped=select(item,model);
    equipped.storage.place(0,false);
  }
  const defenseSurface=action=>action.shieldHeld && action.mode!=='shield' ? shield?.surface() : null;
  return {player,legs,arms,cape,joints,animate,detect,resolve,worldItem,receive,defenseSurface};
}

import {bestialCoat} from './bestialCoat.js';
import {fitContours} from './anatomy.js';
import {wardrobeFor} from './wardrobe.js';
import {tailor,helm,attachCape} from './tailoring.js';
import {beastHead,beastTail,fitBeast,furFinish} from './bestial.js';
import {sculptTitan} from './titan.js';
import { humanFinishes } from './finishes.js';
import { sculpt } from './sculpt.js';
import { portrait } from './portrait.js';

// Bake rigid details into one indexed, vertex-colored mesh per finish and joint.
export function bakeJoint(T, joint, finishes) {
  const groups = new Map();
  for (const part of joint.children) {
    if (!part.isMesh || part.material.map) continue;
    const finish = part.userData.fur ? finishes.fur : part.userData.fabric ? finishes.fabric :
      part.material.metalness > .3 ? finishes.metal : finishes.matte;
    if (!groups.has(finish)) groups.set(finish, []);
    groups.get(finish).push(part);
  }
  for (const [material, parts] of groups) {
    const details=[],positions = [], normals = [], colors = [], indices = [], uv=[];
    for (const part of parts) {
      part.updateMatrix();
      const geo = part.geometry.applyMatrix4(part.matrix);
      const offset = positions.length / 3;
      const {position, normal} = geo.attributes;
      if(material===finishes.fabric)uv.push(...geo.attributes.uv.array);
      positions.push(...position.array);
      normals.push(...normal.array);
      const {r,g,b} = part.material.color;
      if(geo.attributes.color) colors.push(...geo.attributes.color.array);
      else for (let i=0; i<position.count; i++) colors.push(r,g,b);
      const dst=part.userData.trim?details:indices;
      for (const i of geo.index.array) dst.push(offset+i);
      joint.remove(part);
      geo.dispose();
    }
    const geo = new T.BufferGeometry();
    if(material===finishes.fur){
      for(let i=0;i<positions.length;i+=3)uv.push(3*(positions[i]+positions[i+2]*.61),3*(positions[i+1]+positions[i+2]*.42));
    }
    if(uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    if(details.length)geo.userData.farCount=indices.length;
    geo.setIndex(details.length?indices.concat(details):indices);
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

export function createHuman(THREE, scene, mat, mesh, surface, skin, boots, appearance = {}) {
  const player=new THREE.Group(); scene.add(player);
  const legs=[],arms=[],knees=[],elbows=[];
  const wardrobe=wardrobeFor(appearance),body=wardrobe?.body;
  const beast=appearance.species==='bestial',fingers=[];
  const giant=appearance.species==='titan';
  const cloth=mat(appearance.tunicColor ?? 0x237779), leather=mat(appearance.leatherColor ?? 0x542e24), trim=mat(0xe4b367), hood=mat(giant?0x342b2a:0x19334b);
  const ell=(p,m,x,y,z,a,b,c)=>{const o=mesh(new THREE.SphereGeometry(1,6,4),m,p,x,y,z);o.scale.set(a,b,c);return o;};
  const {form,strand}=sculpt(THREE,mesh);
  // Local baked occlusion and dye variations at seams. Keep the ridges
  // of adjacent metal pieces separate from the smooth cloth normals.
  function dye(part,shade){
    const g=part.geometry,p=g.attributes.position,c=part.material.color;
    const colors=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const k=shade(p.getX(i),p.getY(i),p.getZ(i));
      colors.set([c.r*k,c.g*k,c.b*k],i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return part;
  }
  const steel=mat(0x35475c), edge=mat(0x99613b), gem=mat(giant?0xc6853c:0x35e5de), dark=mat(0x262638);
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
    form(p,m,[[y-h/2,w,d,z],[y+h/2,w,d,z]],16,undefined,false);
  }
  function jewel(p,x,y,z,r){
    box(p,trim,x,y,z,r,r,.018,Math.PI/4);
    box(p,gem,x,y,z+.011,r*.64,r*.64,.014,Math.PI/4);
  }

  const coat=beast?bestialCoat(THREE,appearance,mat,form,strand):null;
  const custom=body&&tailor(body,{form,strand,mat,dye,ell,box,band,leather,trim,dark,steel});
  if(body){
    hood.color.set(body.color).multiplyScalar(.68);
    dark.color.set(body.color).multiplyScalar(.33);
    leather.color.set(body.weight?0x493025:0x653e29);
    boots=boots.clone();
    boots.color.copy(leather.color).multiplyScalar(.69);
  }
  const feet=[];
  let wrist;
  const waist=joint(player,0,0,0);
  // Fitted doublet, padded hips, crossed baldric and a riveted utility belt.
  const build=THREE.MathUtils.clamp(appearance.build ?? 1,.94,1.05);
  if(beast)coat.torso(player);
  else {
    form(player,dark,[[.868,.147,.108,-.008],[.905,.201,.139,-.012],
      [.962,.222,.144,-.006],[1.001,.212,.134,-.005]],14,undefined,false);
    if(custom)custom.torso(player,waist);
    else {
      const tunic=form(player,cloth,[[.923,.249,.179,0],[.943,.251,.176,0],[1.013,.235,.166,-.002],
        [1.101,.201,.14,0],[1.164,.199,.14,0],[1.191,.211,.153,0],
        [1.213,.197,.138,0],[1.25,.2,.144,0],[1.278,.212,.149,0],
        [1.303,.211,.145,0],[1.35,.232,.153,0],[1.398,.247,.167,.004],
        [1.453,.267,.178,.006],[1.493,.276,.174,.003],[1.54,.271,.151,0],
        [1.585,.208,.132,0],[1.615,.151,.107,0]],24,(p,u,v,a)=>{
          const drape=THREE.MathUtils.smoothstep(p.y,.975,1.06);
          const fold=.007*Math.sin(7*a+11*p.y)+.004*Math.cos(11*a-9*p.y);
          const flank=Math.abs(u);
          const tuck=Math.exp(-(((p.y-1.224+.039*flank)/.067)**2));
          const chest=Math.exp(-(((p.y-1.45)/.086)**2));
          p.x*=1+(build-1)*chest+.025*tuck*Math.cos(71*p.y+3*a);
          p.z+=v*tuck*.008*Math.sin(p.y*78+4*flank);
          if(v<0)p.z+=.012*Math.exp(-55*u*u)*chest;
          p.z+=v*(drape*fold*(1-chest)+chest*(.009-.014*Math.exp(-80*u*u)));
          p.y+=drape*.013*Math.sin(2*a+5*p.y);
        });
      tunic.userData.fabric=true;
      dye(tunic,(x,y,z)=>.92+.08*Math.cos(33*x+8*y)+.08*Math.sin(65*y+12*x)
        -.18*Math.exp(-(((y-1.17)/.031)**2))-.17*Math.exp(-(((y-1.53)/.065)**2)));
      form(waist,trim,[[.933,.256,.181,0],[.951,.255,.18,0]],24);
      band(waist,hood,1.055,.236,.175,.066);
      band(waist,leather,1.128,.224,.161,.093);
      for(const y of [1.09,1.165])band(waist,edge,y,.227,.165,.012);
      box(waist,trim,0,1.128,.168,.124,.081,.025);
      box(waist,leather,0,1.128,.18,.094,.052,.014);
      jewel(waist,0,1.128,.193,.037);
      for(const s of [-1,1]){
        for(let j=0;j<2;j++)ell(waist,trim,s*(.093+j*.043),1.13,.146-j*.018,.009,.009,.008);
        form(waist,leather,[[.988,.041,.027,.108],[.997,.057,.041,.108],
          [1.078,.061,.045,.107],[1.127,.052,.036,.106]],12).position.x=s*.187;
        form(waist,edge,[[1.049,.029,.008,.154],[1.071,.056,.012,.151],
          [1.111,.059,.014,.145],[1.128,.051,.01,.138]],10).position.x=s*.187;
        ell(waist,trim,s*.187,1.073,.165,.012,.012,.006);
        strand(player,trim,[[s*.089,1.286,.144,.003],[s*.071,1.366,.165,.004],
          [s*.056,1.45,.186,.004],[s*.052,1.511,.172,.003]],4,4);
      }
      // Follow the changing depth of the chest, including under spinal flexion.
      const strap=[[1.164,-.18,.085],[1.22,-.132,.124],[1.3,-.066,.151],
        [1.38,.013,.178],[1.455,.09,.185],[1.51,.145,.153],[1.555,.192,.11]];
      form(player,leather,strap.map(([y,x,z])=>[y,.049,.016,z,x]),10);
      for(const side of [-1,1])strand(player,edge,strap.map(([y,x,z])=>[x+side*.035,y,z+.011,.0035]),5,7);
      jewel(player,.104,1.474,.197,.056);
    }
  }
  const head=joint(player,0,1.84,0);
  if(beast)beastHead(THREE,appearance,player,head,mat,mesh,form,strand,dye);
  else portrait(THREE,player,head,wardrobe?.helmet?{...appearance,hairStyle:"bald"}:appearance,skin,mat,form,strand,mesh);
  // Layered collar and shoulder-anchored traveling cloak.
  // Keep the attachment for future garments without allocating a cloak at spawn.
  const cape=!beast&&!wardrobe&&appearance.cape ? mantle(THREE,player,mesh,surface) : joint(player,0,1.59,-.129);
  if(!beast&&!custom){
  form(player,hood,[[1.505,.279,.169,0],[1.579,.242,.184,-.015],
    [1.623,.174,.147,-.02],[1.657,.127,.129,-.022]]);
  band(player,trim,1.526,.279,.178,.015);
  form(player,cloth,[[1.609,.204,.166,-.02],[1.633,.175,.15,-.02],[1.648,.151,.14,-.02]]).userData.fabric=true;
  jewel(player,0,1.549,.183,.083);
  form(player,hood,[[1.438,.07,.028,-.156],[1.475,.155,.055,-.167],
    [1.524,.203,.072,-.174],[1.582,.185,.059,-.167],[1.606,.109,.042,-.146]],
    16,(p,u,v)=>{p.y+=.034*u*u;p.z+=.009*Math.cos(9*u)*v;});
  strand(player,cloth,[[-.179,1.553,-.193,.005],[-.097,1.491,-.221,.006],
    [0,1.466,-.217,.005],[.097,1.491,-.221,.006],[.179,1.553,-.193,.005]],5);

  }
  for(const s of [-1,1]){
    const thigh=joint(player,s*(appearance.hip??.117),.99,0);
    const shin=joint(thigh,0,-.476,.014);
    legs.push(thigh);
    knees.push(shin);
    const trouserRows=[[-.563,.062,.07,.007],[-.527,.075,.079,.009],
      [-.493,.079,.087,.015],[-.471,.082,.092,.019],[-.447,.079,.087,.017],
      [-.415,.087,.092,.016,-s*.005],[-.36,.093,.106,.017,-s*.004],
      [-.302,.107,.111,.009,s*.004],[-.264,.109,.112,.005,s*.005],
      [-.209,.116,.119,.005,s*.006],[-.139,.12,.132,0,s*.005],
      [-.062,.114,.121,-.009],[.026,.092,.103,-.014]];
    // Soft skirts and trousers share the femur weight field. Leave an
    // overlap at the hem and omit only the fully enclosed proximal strip.
    if(body?.hem>=.22&&body.weight<2)trouserRows.pop();
    const trousers=form(thigh,beast?coat.fur:dark,trouserRows,14,(p,u,v)=>{
        if(body){
          const covered=THREE.MathUtils.smoothstep(p.y,-body.hem-.035,-body.hem+.07);
          p.x*=1-covered*(s*u<0?.19:.103);
          p.z*=1-.075*covered;
        }
        const quad=Math.exp(-(((p.y+.211)/.111)**2));
        p.z+=.011*Math.max(0,v)**3*Math.exp(-(((p.y+.471)/.036)**2));
        p.z+=v*(.006*u*s*Math.sin(p.y*27)+.011*quad*(1-u*u));
        p.x+=s*.008*quad*Math.abs(v);
        p.y+=.009*s*u*Math.sin(p.y*19);
      },false);
    if(beast)coat.paint(trousers,'leg',s);
    else {
      dye(trousers,(x,y,z)=>.94+.18*Math.cos(y*27+x*13)+.45*z);
      strand(thigh,hood,[[s*.119,-.099,0,.003],[s*.12,-.203,.018,.003],
        [s*.101,-.321,.029,.003],[s*.081,-.411,.032,.002]],4);
      if(!custom){
        form(thigh,leather,[[-.282,.116,.125,.005,s*.009],[-.231,.125,.138,.005,s*.011]],16,undefined,false);
        box(thigh,trim,s*.082,-.256,.116,.039,.033,.016);
        form(shin,steel,[[-.112,.029,.023,.065],[-.085,.066,.044,.063],
          [-.03,.087,.061,.061],[.019,.086,.054,.064],[.062,.061,.035,.061],
          [.079,.027,.017,.055]],12);
        box(shin,trim,0,-.011,.12,.045,.045,.009,Math.PI/4);
      }
      const bootleg=form(shin,leather,[[-.44,.067,.072,-.014],[-.381,.071,.078,-.015],
        [-.342,.067,.069,-.015],[-.312,.072,.082,-.021],[-.287,.071,.081,-.022],
        [-.236,.084,.098,-.031,-s*.004],[-.196,.093,.108,-.028,-s*.006],
        [-.144,.092,.102,-.021],[-.093,.081,.086,-.011],[-.041,.081,.086,0]],14,(p,u,v)=>{
          p.y+=.009*u*s*Math.cos(25*p.y);
          p.x+=s*.006*Math.exp(-(((p.y+.19)/.073)**2))*v;
        },false);
      dye(bootleg,(x,y,z)=>.88+.14*Math.sin(59*y+x*18)+.56*z);
      strand(shin,edge,[[s*.064,-.373,-.044,.003],[s*.072,-.292,-.039,.003],
        [s*.092,-.211,-.033,.003],[s*.091,-.16,-.019,.003]],5);
      band(shin,edge,-.136,.101,.116,.058,-.022);
      if(!custom)band(shin,trim,-.115,.103,.118,.011,-.022);
      band(shin,dark,-.361,.082,.095,.039,-.015);
    }
    const foot=joint(shin,0,-.406,-.014);
    feet.push(foot);
    if(beast)coat.leg(s,shin,foot);
    else {
      // Wider medial toe, narrow heel, raised instep and a curved toe spring.
      function last(p,u,v){
        p.x=p.x*(.91+.13*v)-s*.014*Math.max(v,0)**2;
        p.y+=.014*Math.max(v,0)**5;
        if(p.y>-.46)p.y+=.009*(1-u*u)*Math.max(0,v);
        if(p.y>-.48 && s*u<0)p.x*=1-.095*(1-v*v);
      }
      const vamp=form(foot,boots,[[-.49,.091,.153,.04],[-.459,.093,.155,.041],
        [-.44,.091,.149,.04],[-.429,.086,.132,.028],[-.414,.08,.102,.004],
        [-.382,.074,.085,-.011],[-.35,.068,.072,-.013]],16,last,false);
      dye(vamp,(x,y,z)=>.9+.8*z+.09*Math.cos(y*145+z*52));
      for(const side of [-1,1])strand(foot,edge,[[side*.063,-.375,-.036,.003],
        [side*.073,-.421,.009,.003],[side*.085,-.456,.072,.0025]],4);
      form(foot,dark,[[-.513,.089,.15,.038],[-.506,.097,.159,.039],
        [-.479,.097,.158,.039]],16,last);
      form(foot,edge,[[-.482,.098,.16,.039],[-.472,.097,.159,.039]],16,last,false);
      strand(foot,edge,[[-.072,-.458,.109,.002],[-.05,-.435,.111,.003],
        [0,-.424,.114,.003],[.05,-.435,.111,.003],[.072,-.458,.109,.002]]);

    }
    for(const part of foot.children)part.position.sub(foot.position);

    const upper=joint(player,s*(appearance.shoulder??.286),1.526,0);
    const fore=joint(upper,0,-(appearance.upper??.32),0);
    arms.push(upper);
    elbows.push(fore);
    upper.rotation.z=s*.102;
    if(!custom||body.weight){
      const sleeveCloth=form(upper,beast?coat.fur:giant?mat(appearance.skinColor):hood,[[-.384,.061,.063,-.004],[-.347,.068,.069,-.006],
        [-.319,.071,.072,-.007],[-.294,.069,.071,-.004],
        [-.266,.073,.08,.004],[-.221,.083,.09,.008],
        [-.178,.092,.101,.009,s*.003],[-.127,.092,.097,.001],
        [-.089,.101,.102,-.004],[-.029,.11,.105,0],[.043,.079,.08,0],
        ...(beast?[[.066,.058,.065,0,-s*.023],[.079,.021,.028,0,-s*.046]]:[])],14,(p,u,v)=>{
          const belly=Math.exp(-(((p.y+.19)/.071)**2));
          p.z+=v*.009*belly*(1-u*u);
          p.x+=s*.004*belly*v;
          p.y+=.007*u*Math.sin(37*p.y);
        },false);
      if(beast)coat.paint(sleeveCloth,'arm',s);
      else dye(sleeveCloth,(x,y,z)=>.92+.12*Math.sin(52*y+9*x)+.32*z);
    }
    if(custom)custom.limb(s,upper,fore,thigh,shin);
    else if(!beast){
      form(upper,steel,[[-.138,.103,.118,0],[-.097,.114,.132,0],
        [-.053,.126,.142,0],[-.009,.128,.143,0],[.036,.12,.13,0],
        [.076,.098,.101,0,-s*.012],[.101,.063,.072,0,-s*.024],
        [.111,.024,.036,0,-s*.032]],16,(p,u,v)=>{
          p.y-=s*u*.019+.014*v*v;
          p.x+=s*.009*v*v;
          p.z*=1+.05*Math.cos(5*u);
        });
      for(const y of [-.065,-.131]){
        const w=y<-.1 ? .112 : .13;
        form(upper,trim,[[y-.008,w,.015+w,0],[y+.008,w+.002,.017+w,0]],
          16,(p,u,v)=>{p.y-=s*u*.019+.014*v*v;p.x+=s*.009*v*v;p.z*=1+.05*Math.cos(5*u);},false);
      }
      jewel(upper,0,-.009,.14,.052);
      if(!giant)form(upper,cloth,[[-.27,.081,.088,.003],[-.206,.094,.107,.008]],16,undefined,false);
    }
    const gauntlet=form(fore,beast?coat.fur:leather,[[-.272,.051,.055,0],[-.248,.056,.057,0],
      [-.21,.058,.064,.001],[-.154,.071,.076,.002],[-.106,.079,.083,.001],
      [-.068,.082,.083,-.002],[-.034,.071,.074,-.002],[-.012,.062,.061,0]],14,(p,u,v)=>{
        p.x+=s*.005*Math.sin(21*p.y)*v;
        p.z+=.004*Math.sin(38*p.y)*u;
      },false);
    if(beast){
      coat.paint(gauntlet,'arm',s);
      // Keep the right forearm in the matte batch with the closed fist.
      if(s<0)gauntlet.userData.fur=false;
    }else {
      dye(gauntlet,(x,y,z)=>.92+.115*Math.cos(y*46+x*21)+.4*z);
      band(fore,trim,-.065,.087,.089,.022);
      band(fore,trim,-.229,.064,.067,.016);
      if(!custom){
        form(fore,steel,[[-.218,.018,.009,.061],[-.183,.04,.014,.067],
          [-.103,.047,.015,.076],[-.084,.028,.012,.08]],10);
        jewel(fore,0,-.14,.087,.039);
      }
    }
    const hand=s<0 ? (wrist=joint(fore,0,-.256,0)) : fore;
    const palm=beast?coat.paw:leather;
    form(hand,beast?palm:dark,[[-.35,.028,.046,.005,s*.012],[-.333,.044,.058,.004,s*.006],
      [-.308,.05,.061,.003],[-.285,.046,.054,.002],[-.269,.045,.05,0],
      [-.249,.044,.047,0]],12,(p,u,v)=>{
        p.y+=.008*s*u*v;
        p.x+=s*.006*Math.max(v,0)**2;
      },false);
    for(let i=0;i<4;i++){
      const z=.045-i*.029, y=-.357+[.003,-.005,0,.012][i];
      const r=[.015,.016,.0145,.0125][i];
      if(beast&&appearance.kind==='simian'){
        const knuckle=joint(fore,s*.03,-.316,z);
        const digit=joint(knuckle,0,-.041,0);
        strand(knuckle,palm,[[0,.004,0,r],[0,-.023,0,r],[0,-.046,0,r*.92]],6);
        strand(digit,palm,[[0,0,0,r],[0,-.034,0,r*.91],[-s*.014,-.057,0,r*.72]],6);
        fingers.push({knuckle,digit,s,i});
        continue;
      }
      if(beast){
        strand(hand,coat.nail,[[s*.04,y+.014,z,.011],[s*.047,y-.012,z,.008],
          [s*.034,y-.039,z,.0006]],6);
      }
      strand(hand,palm,[[s*.035,-.3,z*.84,.009],[s*.042,y+.023,z,r],
        [s*.031,y+.006,z,r*1.08],[s*.009,y,z,r],[-s*.021,y+.005,z,r*.92],
        [-s*.036,y+.024,z-.002,r*.82],[-s*.029,y+.034,z-.003,.006]],6,8);
      if(!beast)strand(hand,edge,[[s*.043,-.304,z*.84,.002],[s*.053,y+.025,z,.0026],
        [s*.044,y+.008,z,.001]],4,2);
    }
    strand(hand,beast?palm:edge,[[-s*.019,-.278,.039,.016],[-s*.043,-.303,.048,.023],
      [-s*.055,-.322,.031,.021],[-s*.054,-.332,.012,.018],
      [-s*.047,-.339,-.002,.013],[-s*.043,-.337,-.01,.005]],7);
    if(hand===wrist)for(const part of hand.children)part.position.sub(wrist.position);
  }
  fitContours(appearance,{player,waist,arms,elbows,legs,knees});
  // Sub-pixel fasteners and small facial relief can skip the distant pass.
  if(wardrobe||beast)for(const part of head.children){
    if(!part.isMesh)continue;
    const g=part.geometry;
    g.computeBoundingSphere();
    if(g.boundingSphere.radius*Math.max(...part.scale.toArray())<.047)part.userData.trim=true;
  }
  const finishes=beast?{...humanFinishes(THREE),fur:furFinish(THREE)}:humanFinishes(THREE);
  for(const {knuckle,digit} of fingers){
    bakeJoint(THREE,knuckle,finishes);
    bakeJoint(THREE,digit,finishes);
  }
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
  // Scale the baked portrait about the upper cervical axis in head space.
  // Leave the animated joint and the neck (part of the torso) untouched.
  const skullBase=new THREE.Vector3(0,-.09,-.012);
  const headScale=beast?1:.90 * .95;
  const offset=skullBase.multiplyScalar(1-headScale);
  for(const part of head.children){
    if(part.isMesh)part.geometry.attributes.position
      .applyMatrix4(new THREE.Matrix4().makeScale(headScale,headScale,headScale).setPosition(offset));
  }
  if(beast)fitBeast(THREE,appearance,{player,waist,arms,elbows,legs,knees,feet,head});
  if(giant)sculptTitan(THREE,{player,waist,head,arms,elbows,wrist,legs,knees,feet});
  // Pack only after the duplicate fist range has been assembled. Positions
  // remain full precision, including the wrist and equipment socket vertices.
  function pack(node){
    for(const part of node.children){
      if(!part.isMesh)continue;
      const g=part.geometry;
      for(const name of ['normal','color']){
        const source=g.attributes[name].array;
        const packed=name==='normal'
          ? Int16Array.from(source,x=>Math.round(x*32767))
          : Uint16Array.from(source,x=>Math.round(65535*THREE.MathUtils.clamp(x,0,1)));
        g.setAttribute(name,new THREE.BufferAttribute(packed,3,true));
      }
    }
  }
  for(const node of [player,waist,wrist,...joints])pack(node);
  for(const {knuckle,digit} of fingers){pack(knuckle);pack(digit);}
  // Measure anatomical stature before mounting any helmet or crest.
  if(wardrobe?.helmet){
    const mount=joint(head,0,0,0);
    helm(wardrobe.helmet,appearance,mount,{form,strand,mat,ell,box});
    bakeJoint(THREE,mount,finishes);
    pack(mount);
  }
  const setCapeLOD=attachCape(THREE,cape,wardrobe?.cape,appearance,finishes);
  const sleeve=elbows[0].children.find(o=>o.material===finishes.matte).geometry;
  const sleeveCount=sleeve.index.count-fist.geometry.index.count;

  const hips=new THREE.Bone();
  hips.position.y=.99;
  player.add(hips);
  for(const part of [waist,...legs]){
    part.position.sub(hips.position);
    hips.add(part);
  }
  const tail=beast?beastTail(appearance,hips,joint,form,mat,b=>{bakeJoint(THREE,b,finishes);pack(b);}):null;
  return {wardrobe,setCapeLOD,tail,fingers,player,hips,head,legs,knees,feet,arms,elbows,cape,wrist,joints,finishes,sleeve,sleeveCount};
}

import {bakeJoint} from './human.js';
import {sculpt} from './sculpt.js';
import {portrait} from './portrait.js';

export const primordial=Object.freeze({
  species:'primordial',stature:2.5,clearance:.32,hip:.097,highKick:.845,
  hairStyle:'bald',beardStyle:'none',jawWidth:.9,hairColor:0x343638,
  conventionalGear:false,supernatural:true,
  ranges:{unarmed:[[.93,1.06,1.17,1.5],[.81,1.44],[.85,1.2],[.85,1.3],[.84,1.5],[.84,1.14]]}
});

// Tileable stone grain and a separate, sparse fracture mask. Built once,
// never sampled on the CPU during combat.
const cache=new WeakMap();
function minerals(T){
  if(cache.has(T))return cache.get(T);
  const n=256,rock=new Uint8Array(n*n*4),gold=new Uint8Array(n*n*4);
  let seed=7823;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sites=Array.from({length:16},()=>[random(),random(),random()]);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*Math.PI*2,v=y/n*Math.PI*2;
    const a=4*x/n+.06*Math.sin(5*v+Math.sin(9*u))+.014*Math.sin(31*v);
    const b=4*y/n+.07*Math.cos(4*u+Math.cos(8*v))+.015*Math.cos(27*u);
    let near=Infinity,next=Infinity,tone=0;
    for(let j=Math.floor(b)-1;j<=Math.floor(b)+1;j++)
      for(let i=Math.floor(a)-1;i<=Math.floor(a)+1;i++){
        const s=sites[(j&3)*4+(i&3)],d=(a-i-s[0])**2+(b-j-s[1])**2;
        if(d<near){next=near;near=d;tone=s[2];}
        else if(d<next)next=d;
      }
    const edge=Math.sqrt(next)-Math.sqrt(near);
    const pulse=.52+.23*Math.cos(3*u+2*v)+.25*Math.sin(4*v-u);
    const heat=Math.max(0,1-edge/(.006+.052*pulse))*pulse;
    const grain=116+56*tone+44*random()+32*(random()**6)-48*Math.exp(-edge*32);
    const k=4*(y*n+x);
    rock[k]=grain;rock[k+1]=grain+3;rock[k+2]=grain+6;rock[k+3]=255;
    gold[k]=gold[k+1]=gold[k+2]=255*heat;gold[k+3]=255;
  }
  function texture(data){
    const map=new T.DataTexture(data,n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  }
  const map=texture(rock);
  map.colorSpace=T.SRGBColorSpace;
  const assets={map,emissiveMap:texture(gold),
    eyes:new T.MeshStandardMaterial({color:0xffb737,emissive:0xff980d,emissiveIntensity:3})};
  cache.set(T,assets);
  return assets;
}

export function createPrimordial(T,scene,mat,mesh){
  const {map,emissiveMap,eyes}=minerals(T);
  const stone=new T.MeshStandardMaterial({map,emissiveMap,vertexColors:true,roughness:.91,
    emissive:0xff990f,emissiveIntensity:2.6});
  const finishes={matte:stone,metal:eyes};
  const {form,strand}=sculpt(T,mesh);
  const joint=(parent,x,y,z=0)=>{
    const part=new T.Group();
    part.position.set(x,y,z);
    parent.add(part);
    return part;
  };
  const player=joint(scene,0,0),hips=new T.Bone();
  hips.position.y=.99;
  player.add(hips);
  const head=joint(player,0,1.835),cape=joint(player,0,1.59);
  const arms=[],elbows=[],legs=[],knees=[],feet=[];
  const basalt=mat(0xbcbec1);
  const bell=x=>Math.exp(-x*x);
  // One skinned surface from the continuous pelvic arch to the trapezius.
  form(player,basalt,[
    [.872,.097,.078,0],[.914,.157,.112,0],[.983,.174,.123,-.009],
    [1.055,.155,.112,-.004],[1.12,.136,.099,0],[1.18,.134,.101,0],
    [1.215,.14,.107,0],[1.24,.141,.106,0],[1.276,.15,.111,0],
    [1.31,.16,.114,0],[1.338,.169,.116,0],[1.37,.181,.12,0],
    [1.403,.196,.124,0],[1.422,.203,.128,.001],[1.457,.215,.14,.004],
    [1.495,.222,.137,.004],[1.526,.224,.12,0],[1.553,.211,.108,0],
    [1.58,.164,.094,-.008],[1.612,.107,.079,-.01],[1.65,.074,.068,-.012]
  ],32,(p,u,v)=>{
    const x=Math.abs(p.x),y=p.y;
    const chest=bell((y-1.466)/.063),core=bell((y-1.27)/.14);
    if(v>0)p.z+=v*(chest*(.027*bell((x-.104)/.079)-.012*bell(x/.016))+
      core*(.012+.007*Math.cos((y-1.21)*98))*bell((x-.045)/.039));
    else p.z+=v*(.019*bell((x-.1)/.07)*bell((y-1.42)/.12)-.012*bell(x/.02));
  });
  portrait(T,player,head,primordial,basalt,mat,form,strand,mesh);
  for(const s of [-1,1]){
    const arm=joint(player,s*.227,1.526),fore=joint(arm,0,-.353);
    arms.push(arm);elbows.push(fore);
    form(arm,basalt,[[-.396,.026,.028,0],[-.36,.047,.047,0],[-.321,.049,.053,.001],
      [-.26,.059,.071,.006],[-.206,.066,.078,.006],[-.145,.063,.065,0],
      [-.09,.072,.078,0],[-.03,.09,.093,0],[.024,.085,.082,0],
      [.061,.068,.06,0,-s*.021],[.08,.029,.031,0,-s*.05]],16,
      (p,u,v)=>{p.z+=v*.008*bell((p.y+.215)/.056)*bell(u/.62);});
    form(fore,basalt,[[-.302,.032,.035,0],[-.272,.038,.039,0],[-.224,.039,.041,0],
      [-.165,.047,.055,.003],[-.098,.059,.066,.004],[-.056,.061,.061,0],
      [-.018,.052,.047,-.005],[.028,.034,.034,0]],14,
      (p,u,v)=>{p.x+=s*.006*v*Math.sin(15*p.y);});
    form(fore,basalt,[[-.372,.025,.042,0],[-.351,.042,.054,0],[-.314,.046,.061,0],
      [-.284,.039,.048,0],[-.262,.034,.036,0]],12);
    for(let i=0;i<4;i++){
      const z=(i-1.5)*.026;
      strand(fore,basalt,[[s*.028,-.326,z,.014],[s*.021,-.36,z,.015],
        [-s*.012,-.368,z,.014],[-s*.032,-.35,z,.012]],6,6);
    }
    strand(fore,basalt,[[-s*.017,-.298,.038,.018],[-s*.043,-.322,.041,.018],
      [-s*.044,-.347,.009,.014]],7);
    const thigh=joint(hips,s*primordial.hip,0),shin=joint(thigh,0,-.476,.014);
    const foot=joint(shin,0,-.406,-.014);
    legs.push(thigh);knees.push(shin);feet.push(foot);
    form(thigh,basalt,[[-.525,.028,.031,.014],[-.482,.058,.066,.014],
      [-.433,.061,.062,.008],[-.375,.069,.081,.009],[-.282,.084,.094,.01],
      [-.194,.092,.105,.003],[-.115,.094,.108,-.004],[-.052,.09,.11,-.011],
      [.009,.075,.087,-.01],[.05,.038,.052,0]],16,
      (p,u,v)=>{p.z+=.012*bell((p.y+.3)/.13)*v*bell((u+s*.31)/.45);});
    form(shin,basalt,[[-.459,.025,.029,0],[-.402,.042,.049,-.011],
      [-.34,.038,.047,-.016],[-.243,.051,.066,-.022],[-.16,.068,.079,-.022],
      [-.111,.063,.068,-.014],[-.065,.053,.054,-.004],[-.018,.059,.068,.003],
      [.022,.056,.054,.003],[.048,.033,.033,0]],14);
    form(foot,basalt,[[-.108,.062,.119,.045],[-.093,.069,.131,.048],
      [-.061,.07,.118,.032],[-.039,.058,.094,.017],[.006,.043,.055,-.008],
      [.038,.033,.032,-.006]],16);
    for(let i=0;i<5;i++){
      const x=s*(i-2)*.024,r=.015-.001*i;
      strand(foot,basalt,[[x,-.077,.126,r],[x,-.088,.172-i*.006,r],
        [x,-.092,.194-i*.008,r*.7]],6,4);
    }
  }
  const wrist=joint(elbows[0],0,-.27);
  wrist.visible=false;
  const joints=[head,...legs,...knees,...feet,...arms,...elbows];
  player.updateMatrixWorld(true);
  const origin=new T.Vector3();
  for(const node of [player,...joints]){
    bakeJoint(T,node,finishes);
    origin.setFromMatrixPosition(node.matrixWorld);
    for(const part of node.children){
      if(!part.isMesh)continue;
      const g=part.geometry;
      if(node===head)g.scale(.79,.82,.83);
      const {position:p,color:c}=g.attributes,uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)+origin.x,y=p.getY(i)+origin.y,z=p.getZ(i)+origin.z;
        uv[2*i]=(x+.51*z+.11*y)*1.32;
        uv[2*i+1]=(y-.32*z-.14*x)*1.32;
        let gray=(c.getX(i)+c.getY(i)+c.getZ(i))/3;
        // Bake recesses between pectorals and along the abdominal wall.
        if(node===player && z>0){
          const ribs=bell((y-1.41)/.022),core=bell((y-1.27)/.135);
          const center=bell(x/.019)*bell((y-1.37)/.18);
          gray*=1-.23*center-.17*ribs-.2*core*bell((Math.abs(x)-.095)/.028)
            -.13*core*bell(x/.085)*(.5-.5*Math.cos(98*(y-1.21)));
        }
        c.setXYZ(i,gray,gray,gray);
      }
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
  }
  const crown=new T.Box3().setFromObject(head,true).max.y;
  const sole=new T.Box3().setFromObject(feet[0],true).min.y;
  player.scale.setScalar(primordial.stature/(crown-sole));
  return {player,hips,head,legs,knees,feet,arms,elbows,cape,wrist,joints,finishes,
    setVitalLoss(fraction){
      if(Number.isFinite(fraction))stone.emissiveIntensity=2.6+3*T.MathUtils.clamp(fraction,0,1);
    }};
}

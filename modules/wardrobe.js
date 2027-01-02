// Read-only recipes, never equipment or combat items. Dimensions are joint-local.
const entries=[];
function register(slot,rows,make){
  rows.forEach(([id,name,...values],i)=>{
    entries.push(Object.freeze({slot,id,name,...make(i,...values)}));
  });
}

// Hem depth, sleeve fullness and neckline accompany a distinct cut.
register('body',[
  ['linen','Linho do campo',0xc7ac79,0x695034,.14,.91,'lace'],
  ['apron','Avental de artesão',0x637550,0x824730,.31,1,'apron'],
  ['road','Viajante da serra',0x486b77,0xbd8344,.22,1.04,'wrap'],
  ['scout','Guia das matas',0x33604a,0x815b37,.15,.93,'sling'],
  ['market','Mercador de especiarias',0x903e33,0xf3bd64,.19,1.16,'vest'],
  ['caravan','Caravaneiro',0x387677,0xd98646,.28,1.08,'sash'],
  ['scribe','Escriba do arquivo',0x363e71,0xa2c3c1,.39,1.12,'stole'],
  ['abbot','Sacerdote da aurora',0xe1d2a8,0x97342c,.414,1.23,'cross'],
  ['court','Gibão da corte',0x742e58,0xe9bb62,.16,1.28,'puff'],
  ['duke','Sobreveste ducal',0x243961,0xb69154,.32,1.16,'ermine'],
  ['ranger','Aventureiro das fronteiras',0x425051,0xc47742,.23,.96,'harness'],
  ['clan','Clã do vale',0x843f2a,0xddbd85,.26,.89,'fringe']
],(i,color,accent,hem,sleeve,cut)=>({color,accent,hem,sleeve,cut,weight:0,variant:i}));

// Plate count and contour, shoulder construction and tasset length.
register('body',[
  ['hide','Couro curtido',0x693d29,0xc39150,1,.16],
  ['quilt','Gibão acolchoado',0x445c49,0xd6b078,5,.21],
  ['brigand','Brigantina do batedor',0x81342a,0xdda962,3,.18],
  ['falcon','Couro do falcoeiro',0x344657,0xc58c47,2,.24],
  ['bark','Escamas do bosque',0x4d5737,0xd09c4e,4,.2],
  ['mail','Cota do vigia',0x7b878f,0x52352b,6,.29],
  ['lamellar','Lamelar das estepes',0x4f6770,0xdb9654,4,.26],
  ['river','Couraça do rio',0x528383,0xdab87f,2,.22],
  ['warden','Guarda da estrada',0x54526a,0xbd8640,3,.31],
  ['sun','Peitoral solar',0xa76f38,0xffdb87,1,.245],
  ['citadel','Baluarte de ferro',0x515963,0xbfcad4,2,.31],
  ['royal','Placas da coroa',0x8498ae,0xf1c164,3,.34],
  ['raven','Aço do corvo',0x323743,0xbc8980,4,.27],
  ['bastion','Bastião de bronze',0xa56938,0xecd098,5,.36],
  ['oath','Juramento de prata',0x9da9b5,0x557691,1,.29]
],(i,color,accent,plates,hem)=>({color,accent,plates,hem,weight:1+Math.floor(i/5),variant:i%5,sleeve:1}));

register('helmet',[
  ['nasal','Elmo nasal',0x95999e,.245,.04,'nose'],
  ['kettle','Chapel de ferro',0x57636a,.193,.104,'brim'],
  ['archer','Barbuta do arqueiro',0x85653e,.211,.014,'cheeks'],
  ['sallet','Salada de cauda longa',0x768ba1,.215,.025,'sallet'],
  ['crest','Elmo de crina',0x9c6734,.21,.017,'crest'],
  ['spangen','Elmo segmentado',0x616775,.263,.011,'ribs'],
  ['great','Grande elmo',0x545d65,.218,.01,'slit'],
  ['wing','Elmo alado',0x92a3ba,.229,.021,'wings'],
  ['hound','Bacinete de bico',0x646c75,.257,.016,'beak'],
  ['crown','Coroa de guerra',0x956128,.193,.015,'crown'],
  ['guard','Viseira gradeada',0x394151,.222,.025,'grille'],
  ['plume','Elmo com penacho',0x714a32,.235,.021,'plume']
],(i,color,height,brim,cut)=>({color,height,brim,cut}));

register('cape',[
  ['wool','Manto curto de lã',0x605444,0xc6b58d,.61,.305,4,.98],
  ['swallow','Cauda de andorinha',0x284565,0xaccad8,1.12,.34,5,.82],
  ['pilgrim','Pelerine de linho',0x456449,0xc8a565,.84,.385,3,.93],
  ['velvet','Veludo real',0x861e37,0xf0bf5f,1.28,.425,6,.73],
  ['rags','Capa de viagem gasta',0x424146,0x917451,1.03,.35,4,.99],
  ['silk','Seda do crepúsculo',0x493671,0xd3c6ed,1.18,.375,7,.57]
],(i,color,accent,length,width,folds,roughness)=>({color,accent,length,width,folds,roughness}));

export const catalog=Object.freeze(entries);
const byId=new Map(entries.map(m=>[m.id,m]));
export function wardrobeFor(appearance){
  if(appearance.conventionalGear===false||['bestial','primordial','ethereal'].includes(appearance.species))return null;
  const request=appearance.wardrobe;
  if(!request)return null;
  const slots={};
  for(const key of ['body','helmet','cape']){
    const id=request[key];
    if(id==null){slots[key]=null;continue;}
    const model=byId.get(id);
    if(model?.slot!==key)throw new RangeError('Invalid wardrobe slot '+key+' / '+id);
    // Weight zero denotes the clothing recipes, including tribal outfits.
    slots[key]=appearance.species==='titan' && (key!=='body'||model.weight!==0)?null:model;
  }
  if(appearance.species==='titan'&&!slots.body)return null;
  return Object.freeze(slots);
}

// Remove legacy cape flags and rejected helmet IDs before portrait generation.
// A stale helmet ID would otherwise trim the crown of a bare head.
export function spawnAppearance(appearance){
  if(appearance.species!=='titan')return appearance;
  const {wardrobe,cape,...base}=appearance;
  const outfit=wardrobeFor(appearance);
  if(outfit)base.wardrobe={body:outfit.body.id};
  return base;
}

// The fitted pieces are baked into the existing rigid or two-bone batches.
// Trim is indexed last so it can be skipped without another draw call.
function detail(part){part.userData.trim=true;return part;}
function fabric(part){part.userData.fabric=true;return part;}

export function tailor(body,tools){
  const {form,strand,mat,dye,ell,box,band,leather,trim,dark,steel}=tools;
  const {cut,weight:w,variant:v,hem,plates}=body;
  const primary=mat(body.color),accent=mat(body.accent);
  const metal=w>=2;
  if(metal)primary.metalness=.72;
  if(w||cut==='puff'||cut==='ermine')accent.metalness=.52;
  const edge=(p,m,path,r=5)=>detail(strand(p,m,path,r,path.length*2));
  const stud=(p,x,y,z,r=.009)=>detail(ell(p,accent,x,y,z,r,r,r*.66));
  const folds=cut==='fringe'?15:cut==='vest'?6:9;
  function torso(p,belt){
    // No undershirt beneath a solid cuirass. A single shaped panel closes
    // the neck and flanks and follows the spine's existing weight field.
    const top=form(p,primary,[[.925,.235,.157,0],[.958,.239,.162,0],
      [1.05,.217,.148,0],[1.13,.199,.135,0],[1.19,.207,.142,0],
      [1.245,.204,.144,0],[1.29,.211,.151,0],[1.346,.231,.159,0],
      [1.401,.251,.17,0],[1.46,.268,.179,.004],[1.512,.273,.162,0],
      [1.552,.251,.145,0],[1.603,.151,.114,0],[1.62,.113,.093,0]],24,
      (q,u,f,a)=>{
        const fold=Math.sin(folds*a+q.y*6)*.006+.004*Math.cos(17*a-q.y*10);
        if(!w){
          q.z+=f*(fold+.005*Math.cos(56*q.y+6*u));
          q.x+=u*fold;
          if(q.y<1)q.y+=.019*Math.sin(3*a)+.022*u;
        }else q.z+=Math.max(0,f)*(.008*w+.015*Math.exp(-36*u*u));
      });
    if(!w)fabric(top);
    dye(top,(x,y,z)=>.95+.29*z-.14*Math.exp(-((y-1.16)**2)*660)+.04*Math.cos(y*53+x*7));
    band(belt,leather,1.115,.224,.161,cut==='sash'?.118:.069);
    box(belt,trim,0,1.116,.166,.086,.064,.015);
    box(belt,dark,0,1.116,.177,.061,.039,.011);
    const collar=cut==='stole'||cut==='puff'||cut==='ermine'||w===3;
    form(p,w?accent:primary,[[1.57,.216,.146,0],[1.606,.157,.122,0],
      [collar?1.679:1.627,collar?.146:.119,collar?.125:.101,0]],20,undefined,false);
    if(w){
      const h=.385/plates;
      for(let i=0;i<plates;i++){
        const y=1.17+i*h,flare=.006*w;
        const radius=t=>.215+.067*Math.sin(Math.max(0,t-1.21)*4.8);
        const depth=t=>.166+.034*Math.sin((t-1.21)*5)+.009*w;
        const bend=(q,u,f)=>{
          const center=Math.max(f,0)**3;
          q.y-=center*[.015,.03,.05,.012,.056][v]*(.5+w*.17);
          q.z+=center*(.006*w+.007*Math.cos((v+2)*Math.PI*u));
        };
        const rim=y+.008;
        // Return the bottom lip inside the plate below, including at grazing angles.
        form(p,primary,[[y-.007,radius(y)-.012,depth(y)-.009,0],
          [rim,radius(rim)+flare,depth(rim)+.012,0],
          [y+h*.83,radius(y+h),depth(y+h)+.002,0],
          [y+h,radius(y+h)-.009,depth(y+h)-.005,0]],20,bend,false);
        detail(form(p,accent,[[y,radius(y)+flare+.002,depth(y)+.012,0],
          [rim,radius(rim)+flare+.002,depth(rim)+.015,0]],20,bend,false));
        for(const s of [-1,1])stud(p,s*radius(y)*.64,y+h*.36,depth(y)*.815+.011);
      }
      if(v===0||v===3)for(const s of [-1,1])edge(p,accent,
        [[s*.19,1.523,.163,.01],[s*.105,1.45,.228,.012],[0,1.34,.239,.007]]);
      if(v===1||v===4){
        const n=v===4?10:6;
        for(let i=0;i<n;i++){
          const a=i*2*Math.PI/n;
          edge(p,trim,[[0,1.436,.259,.009],[Math.cos(a)*.091,1.436+Math.sin(a)*.08,.231,.002]]);
        }
        ell(p,accent,0,1.436,.248,.037,.037,.018);
      }
      if(v===2)for(let i=0;i<4;i++)for(const s of [-1,1])
        edge(p,accent,[[s*.02,1.27+i*.066,.238,.006],[s*.153,1.31+i*.066,.185,.005]]);
    }else{
      const sash=s=>form(p,accent,[[1.14,.039,.014,.104,-s*.15],[1.27,.047,.014,.16,-s*.062],
        [1.412,.049,.014,.187,s*.054],[1.55,.05,.012,.13,s*.178]],10);
      if(['sling','sash','harness'].includes(cut))sash(1);
      if(cut==='harness')sash(-1);
      if(cut==='apron')fabric(form(p,accent,[[.93,.167,.018,.16],[1.08,.146,.017,.142],
        [1.24,.126,.017,.146],[1.45,.12,.013,.18],[1.5,.1,.012,.166]],12));
      if(cut==='wrap'||cut==='ermine'||cut==='fringe'){
        const length=cut==='wrap'?.16:cut==='ermine'?.096:.204;
        form(p,cut==='ermine'?mat(0xe9ddc2):accent,[[1.56-length,.285,.214,0],[1.507,.287,.207,0],
          [1.576,.261,.175,0],[1.636,.129,.121,0]],32,(q,u,f,a)=>{
          q.y+=.028*u+(cut==='fringe'?.039*Math.cos(15*a)*Math.max(0,(1.507-q.y)/.151):.021*f);
        },false);
      }
      if(cut==='lace')for(let i=0;i<4;i++)for(const s of [-1,1])
        edge(p,leather,[[s*.039,1.389+i*.037,.187,.005],[-s*.039,1.428+i*.037,.183,.004]]);
      for(const s of [-1,1]){
        if(['stole','cross','vest'].includes(cut)){
          const x=s*(cut==='vest'?.133:.089),b=cut==='vest'?.077:.037;
          fabric(form(p,accent,[[1.075,b,.014,.16,x],[1.29,b,.015,.15,x],
            [1.46,b,.015,.173,x],[1.538,b,.011,.151,x],[1.602,b,.01,.097,x]],10));
        }
        if(cut==='puff'||cut==='sash'||cut==='vest')for(let i=0;i<6;i++)
          stud(p,s*.043,1.21+i*.059,.156+.031*Math.sin(i*.45));
        edge(p,accent,[[s*.12,1.17,.121,.003],[s*.145,1.31,.119,.003],
          [s*.155,1.443,.153,.004],[s*.155,1.549,.126,.003]]);
      }
      if(cut==='cross'){
        box(p,trim,0,1.413,.197,.019,.158,.012);
        box(p,trim,0,1.448,.198,.094,.019,.014);
      }
    }
  }

  function limb(s,arm,fore,thigh,shin){
    // Split skirts and tassets follow each femur, keeping the hip hinge free.
    const breadth=.119+.003*w;
    const skirt=form(thigh,w?primary:cut==='apron'?accent:primary,[
      [-hem,breadth,.137,.006],[-hem+.016,breadth+.004,.142,.006],
      [-hem*.76,.129,.147,.004],
      [-hem*.52,.137,.155,0],[-.026,.134,.147,0],[.045,.112,.124,0]],18,(q,u,f,a)=>{
      if(s*u<0)q.x*=.8;
      const roll=w?.007*Math.cos((3+v)*a):.009*Math.sin(folds*a+q.y*6);
      q.z+=f*roll;
      q.x+=u*roll;
      if(w)q.y+=Math.min(1,Math.max(0,-q.y/hem))*(.042*u*u-.022*f);
      if(q.y<-.09)q.y+=.027*s*u+(cut==='fringe'?.033*Math.cos(9*a):0);
    },false);
    if(!w)fabric(skirt);
    else{
      const pos=skirt.geometry.attributes.position;
      dye(skirt,(x,y,z)=>.91+.07*Math.cos(x*58)+.32*z);
      const hemColor=skirt.geometry.attributes.color;
      for(let i=0;i<18;i++){
        const k=.95+.3*pos.getZ(i);
        const c=accent.color;
        hemColor.setXYZ(i,c.r*k,c.g*k,c.b*k);
      }
    }
    if(w){
      const layers=w+(v===2?1:0);
      for(let i=0;i<layers;i++){
        const y=.039-i*(.11-w*.012),r=.123+.006*w-.009*i;
        const slope=(q,u,f)=>{q.y-=s*u*(.025+.006*v)+.012*f*f;};
        form(arm,v===3&&s===1?leather:primary,[[y-.098,r,.013+r,0],
          [y-.079,r+.008,r+.021,0],[y-.016,r,r+.009,0],
          [y+.042,r*.76,r*.79,0,-s*.017],[y+.064,r*.32,r*.35,0,-s*.039]],16,slope);
        detail(form(arm,accent,[[y-.101,r+.003,r+.016,0],
          [y-.086,r+.012,r+.027,0]],16,slope,false));
      }
      form(fore,primary,[[-.232,.049,.026,.046],[-.199,.061,.032,.053],
        [-.078,.08,.046,.059],[-.026,.058,.031,.052]],12);
      form(shin,primary,[[-.366,.046,.026,.055],[-.263,.065,.036,.055],
        [-.099,.088,.052,.069],[-.007,.079,.047,.081],
        [.036+.009*v,.035,.035,.072]],14);
      for(let i=0;i<w;i++)band(shin,accent,-.15-.069*i,.104-.006*i,.118-.009*i,.013);
    }else{
      const puff=1+(body.sleeve-1)*.74;
      fabric(form(arm,primary,[[-.385,.06,.063,-.003],[-.351,.068,.069,-.005],
        [-.319,.071,.074,-.006],[-.29,.069,.071,0],[-.276,.078,.086,0],[-.241,.085*puff,.096*puff,0],
        [-.19,.093*puff,.102*puff,0],[-.105,.104*puff,.11*puff,0],
        [-.024,.109*puff,.112*puff,0],[.026,.098,.094,0],[.056,.076,.073,0,-s*.01],[.074,.043,.044,0,-s*.029],[.083,.014,.016,0,-s*.051]],
        18,(q,u,f,a)=>{
          const pleat=(q.y<-.27?.002:.007)*Math.cos((v%4+5)*a);
          q.x+=u*pleat;q.z+=f*pleat;
          q.y-=Math.max(0,s*u)*.039*Math.exp(-(((q.y-.034)/.071)**2));
        }));
      band(arm,accent,-.259,.091,.099,.027);
      if(cut==='puff'||cut==='vest')for(let i=0;i<3;i++)band(arm,accent,-.095-i*.042,.108*puff-i*.005,.114*puff-i*.005,.012);
      if(cut==='stole'||cut==='cross')fabric(form(fore,primary,[[-.249,.107,.114,0],
        [-.174,.089,.093,0],[-.042,.091,.096,0]],16,undefined,false));
      band(shin,accent,-.148,.101,.116,.024);
    }
  }
  return {torso,limb};
}

export function helm(model,appearance,node,{form,strand,mat,ell,box}){
  const {cut,height:h,brim}=model;
  const animal=appearance.species==='bestial',lion=appearance.kind==='lion';
  const titan=appearance.species==='titan';
  const w=lion?.193:animal?({wolf:.151,tiger:.174,simian:.142}[appearance.kind]??.166):titan?.136:.118;
  const d=animal?.174:titan?.141:.127;
  const y=animal?.091:.062;
  const iron=mat(model.color),brass=mat(0xe1b56a),shade=mat(0x292530);
  iron.metalness=.69;brass.metalness=.58;
  const square=cut==='slit'||cut==='crown'||cut==='grille';
  const peak=h+(animal?.026:0);
  // A scalloped lower rim opens around ears. Animal visors pivot above
  // the eyes, leaving the full muzzle clear.
  const contour=(p,u,f)=>{
    if(animal){
      const ear=Math.abs(u)**6;
      p.y+=ear*.038;
      if(appearance.kind==='wolf')p.x*=1-.14*ear;
      if(lion)p.y+=.027;
    }
    if(cut==='sallet')p.z-=.112*Math.max(0,-f)**3*Math.max(0,1-(p.y-y)*9);
  };
  form(node,iron,[[y,w,d,0],[y+.035,w+.004,d+.006,-.004],
    [peak-.055,w*(square?.98:.81),d*(square?.95:.8),-.012],
    [peak-.012,w*(square?.89:.41),d*(square?.89:.44),-.014],
    [peak,.018,.022,-.014]],24,contour);
  form(node,brass,[[y-.013,w+brim,d+brim,0],[y,w+brim,d+brim,0],
    [y+.016,w+.008,d+.009,0]],24,contour,false);
  function ridge(points,m=brass){detail(strand(node,m,points,6));}
  for(const s of [-1,1]){
    const x=s*w;
    if(!animal&&cut!=='brim'){
      const bottom=cut==='cheeks'?-.15:cut==='nose'?-.037:-.102;
      form(node,iron,[[bottom,.017,.037,.042,x*.84],[-.016,.034,.092,.021,x*.87],
        [y+.03,.031,.091,.018,x*.86]],10);
      ell(node,brass,x,.027,.081,.015,.015,.015);
    }
    if(cut==='wings')for(let i=0;i<3;i++)ridge([
      [x,y+.018,.012,.023],[x*1.23,peak-.05,-.047*i,.034],
      [x*(1.47+.19*i),peak+.113-.045*i,-.035-.053*i,.002]]);
    if(cut==='ribs')for(let j=0;j<3;j++){
      const angle=1.15*j+.34;
      ridge([[x*Math.sin(angle),y,d*Math.cos(angle),.008],
        [x*.83*Math.sin(angle),peak-.063,d*.86*Math.cos(angle)-.009,.009],
        [0,peak,-.014,.007]]);
    }
    if(cut==='crown')for(let i=0;i<5;i++){
      const a=i*.628+.314;
      form(node,brass,[[y+.03,.032,.026,d*Math.cos(a),x*Math.sin(a)],
        [peak-.012,.019,.019,d*Math.cos(a),x*Math.sin(a)],
        [peak+.072-.03*(i%2),.002,.002,d*Math.cos(a),x*Math.sin(a)]],7);
    }
  }
  if(cut==='nose'||cut==='ribs')box(node,brass,0,animal?.083:.028,d+.016,.026,animal?.061:.166,.02);
  if(['slit','grille','beak','sallet'].includes(cut)){
    const z=animal?d+.028:d+.014,low=animal?y+.007:-.114;
    if(cut==='grille'){
      for(let i=-3;i<=3;i++){
        const x=i*w*.24;
        box(node,brass,x,low+.073,z-.026*Math.abs(i),.012,.147,.016);
      }
    }else{
      const reach=cut==='beak'?.099:.024;
      form(node,iron,[[low,.061,.022,z],[low+.051,w*.77,.044,z+reach*.65],
        [low+.086,w*.89,reach,z-.004]],14);
      box(node,shade,0,low+.091,z+.009,w*1.52,.014,.016);
      for(let i=-2;i<=2;i++)detail(box(node,shade,.018*i,low+.041,z+reach*.65+.044,.005,.027,.004));
    }
  }
  if(cut==='crest'||cut==='plume'){
    const plume=mat(cut==='plume'?0x314d90:0x9a2732);
    for(let i=-3;i<=3;i++){
      const t=i/3;
      strand(node,plume,[[.012*t,peak-.03,.012,.018],[.023*t,peak+.089,-.027,.032],
        [.034*t,peak+.103+.03*t,-.143,.028],[.041*t,peak+.019+t*.056,-.26,.002]],6,7);
    }
  }
}

// Cloaks share immutable folded panels. A central split clears the tail;
// a separate pivot follows the existing damped gait and jump animations.
const capes=new WeakMap();
export function attachCape(T,pivot,model,appearance,finishes){
  if(!model)return;
  let cache=capes.get(T);
  if(!cache){cache=new Map();capes.set(T,cache);}
  const split=appearance.species==='bestial';
  const key=model.id+(split?'-split':'');
  if(!cache.has(key)){
    const material=finishes.fabric.clone();
    material.roughness=model.roughness;
    material.side=T.DoubleSide;
    const base=new T.Color(model.color),edge=new T.Color(model.accent);
    function panel(n,rows){
      const pos=[],uv=[],color=[],index=[];
      for(const sign of [-1,1]){
        const start=pos.length/3;
        for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
          const u=i/n,t=j/rows,x=sign*u;
          const gap=split?.128*T.MathUtils.smoothstep(t,.21,.55):0;
          const width=.206+(model.width-.206)*Math.sqrt(t);
          const wave=Math.cos(model.folds*Math.PI*u+.47*t);
          let hem=.09*u*u;
          switch(model.id){
            case 'wool':hem=.018*u;break;
            case 'swallow':hem=.36*Math.abs(u-.68);break;
            case 'pilgrim':hem=.26*u*u;break;
            case 'velvet':hem=.036*Math.cos(6*Math.PI*u);break;
            case 'rags':hem=.089*Math.sin(32*x)+.053*Math.cos(18*x);break;
            case 'silk':hem=.24*x;break;
          }
          pos.push(sign*(gap+u*(width-gap)),-t*(model.length-hem),
            -.08-.32*t+.028*u*u+.024*wave);
          uv.push(.5+.5*x,t);
          const tint=(i===n||j===rows-1||split&&i===0)?edge:base;
          const k=.87+.13*wave;
          color.push(tint.r*k,tint.g*k,tint.b*k);
          if(i&&j){
            const b=start+j*(n+1)+i,a=b-n-1;
            if(sign>0)index.push(a-1,a,b,b,b-1,a-1);
            else index.push(a-1,b,a,b,a-1,b-1);
          }
        }
      }
      const g=new T.BufferGeometry();
      for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
        g.setAttribute(name,new T.Float32BufferAttribute(data,size));
      g.setIndex(index);g.computeVertexNormals();
      return g;
    }
    cache.set(key,{material,near:panel(20,14),far:panel(7,5)});
  }
  const panels=cache.get(key),cape=new T.Mesh(panels.near,panels.material);
  cape.userData.cloak=true;
  cape.scale.x=appearance.width??(appearance.species==='titan'?1.29:1);
  const clearance=.012;
  cape.position.z=(appearance.species==='titan'?-.073:appearance.kind==='lion'?-.051:-.032)-clearance;
  cape.castShadow=cape.receiveShadow=true;
  pivot.add(cape);
  return far=>{cape.geometry=far?panels.far:panels.near;};
}

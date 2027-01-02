// Local head coordinates. Positive Z faces forward. The facial surface
// remains continuous from the forehead through the nose to the jaw.
export function portrait(T,player,head,appearance,skin,mat,form,strand,mesh){
  const {smoothstep,clamp}=T.MathUtils;
  const tones=[0xc18e6d,0xe0b394,0x986548,0x69432e,0xdebba2];
  skin=skin.clone();
  const giant=appearance.species==='titan';
  const mineral=appearance.species==='primordial';
  if(!mineral)skin.color.set(giant?appearance.skinColor:tones[appearance.skinTone] ?? tones[0]);
  const hair=mat(appearance.hairColor ?? 0x30241e);
  const style=appearance.hairStyle ?? 'swept',beard=appearance.beardStyle ?? 'short';
  const jaw=clamp(appearance.jawWidth ?? 1,.88,1.1);
  const shade=skin.clone(),flush=skin.clone();
  shade.color.multiplyScalar(.43);
  flush.color.multiply(new T.Color(0xe0aaa1));
  const tint=new T.Color();
  function paint(part,fn){
    const geo=part.geometry,pos=geo.attributes.position;
    const rgb=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      fn(tint.copy(part.material.color),pos.getX(i),pos.getY(i),pos.getZ(i));
      tint.toArray(rgb,i*3);
    }
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
  }
  // Sternomastoid ridges join the existing collar under the chin.
  form(player,skin,[[1.564,.138,.108,-.012],[1.622,.102,.092,-.013],
    [1.674,.079,.079,-.012],[1.72,.078,.081,-.011],[1.799,.091,.09,-.014]],16,
    (p,u,v)=>{if(v>0)p.z+=.007*Math.cos(7*u+4*(p.y-1.68))*v;});
  // The last two columns give the nasal ridge and its half width. Put
  // extra samples near the facial midline instead of subdividing the skull.
  const rows=[
    [-.155,.033*jaw,.04,.052],[-.147,.054*jaw,.06,.049],
    [-.132,.075*jaw,.077,.041],[-.113,.095*jaw,.088,.031],
    [-.098,.102*jaw,.096,.02],[-.088,.105*jaw,.099,.018],
    [-.079,.107,.101,.016],[-.072,.108,.103,.014],
    [-.065,.109,.104,.013],[-.05,.111,.106,.011],
    [-.042,.113,.108,.009,.011,.014],[-.036,.114,.108,.009,.028,.016],
    [-.028,.116,.11,.008,.033,.016],[-.019,.119,.112,.007,.029,.014],
    [-.004,.122,.114,.005,.022,.011],[.011,.124,.114,.002,.016,.011],
    [.023,.124,.112,0,.013,.012],[.035,.123,.112,0,.009,.013],
    [.047,.123,.115,0,.005,.017],[.058,.124,.117,0],
    [.083,.123,.119,-.003],[.117,.114,.114,-.007],
    ...(style==='bald' ? [[.15,.097,.098,-.009],[.18,.062,.066,-.012],[.194,.018,.023,-.014]] : [[.174,.055,.06,-.01]])
  ];
  const bell=x=>Math.exp(-x*x);
  const face=form(head,skin,rows.map(r=>r.slice(0,4)),40,(p,u,v,a,row)=>{
    const [y,w,d,z,ridge=0,span=.01]=rows[row];
    const k=(a-Math.PI)/Math.PI;
    const theta=Math.PI*k*(.35+.65*k*k);
    const front=Math.cos(theta);
    p.x=-w*Math.sin(theta);
    p.z=z+d*front;
    if(giant && y<-.09 && front>0){
      const groove=bell((Math.abs(p.x)-.018)/.004)+bell((Math.abs(p.x)-.039)/.004);
      p.z+=front*(.009-.008*groove)*bell((y+.124)/.026);
    }
    // Taper the temples above the zygomatic arch and cut in beneath it.
    p.x*=1-.042*bell((y-.071)/.032)+.028*bell((y+.008)/.022)
      -(giant?.008:.052)*bell((y+.067)/.031);
    if(front<=0)return;
    const x=Math.abs(p.x);
    const bump=(cx,cy,rx,ry)=>bell((x-cx)/rx)*bell((y-cy)/ry);
    p.z+=ridge*bell(x/span)+.017*bump(.017,-.034,.009,.009)
      +.014*bump(.069,-.005,.036,.025)-.014*bump(.047,.023,.029,.016)
      +.009*bump(.049,.047,.036,.012)-.008*bump(.086,-.059,.024,.026)
      +.004*bump(.007,-.058,.004,.014)+.006*bump(.008,-.071,.021,.004)
      +.005*bump(.003,-.086,.023,.006)-.003*bump(.033,-.079,.008,.007);
    p.y+=.017*smoothstep(x,.04,.112)*(1-smoothstep(y,-.13,-.065));
  });
  if(appearance.wardrobe?.helmet){
    // Preserve the crown vertices for bind-height measurement, but omit
    // triangles above the helmet band. Keep the temples and ears.
    const g=face.geometry,idx=g.index.array,keep=[],pos=g.attributes.position;
    for(let i=0;i<idx.length;i+=3){
      if(Math.min(pos.getY(idx[i]),pos.getY(idx[i+1]),pos.getY(idx[i+2]))<.116)
        keep.push(idx[i],idx[i+1],idx[i+2]);
    }
    g.setIndex(keep);
  }
  paint(face,(c,x,y,z)=>{
    x=Math.abs(x);
    if(giant && z>.08)c.multiplyScalar(1-.26*bell((y+.124)/.022)*
      (bell((x-.018)/.004)+bell((x-.039)/.004)));
    const cheek=bell((x-.069)/.039)*bell((y+.014)/.031);
    const socket=bell((x-.05)/.033)*bell((y-.022)/.018);
    c.lerp(flush.color,.47*cheek).multiplyScalar(1-.3*socket-.12*bell((y+.044)/.006)*bell(x/.029));
    const lips=bell((y+.079)/.009)*bell(x/.031)*smoothstep(z,.09,.112);
    c.lerp(flush.color,.93*lips);
    if(beard==='none')return;
    const jawline=-.094+.126*(x/.122)**2.45;
    const whiskers=smoothstep(jawline-y,-.019,.027)*smoothstep(z,-.047,.004);
    const moustache=bell((y+.059+.016*(x/.05)**2)/.009)*smoothstep(.06-x,0,.022)*smoothstep(z,.082,.106);
    c.lerp(hair.color,Math.max(whiskers,.97*moustache)).multiplyScalar(1-.08*whiskers*Math.cos(x*260));
  });
  const sclera=mat(0xded5c1),iris=mat(appearance.eyeColor ?? 0x28aea8),ink=mat(0x201712);
  const spot=(m,x,y,z,w,h,d,n=8)=>{
    const part=mesh(new T.SphereGeometry(1,n,n<10?4:7),m,head,x,y,z);
    part.scale.set(w,h,d);
    return part;
  };
  for(const s of [-1,1]){
    const line=(m,points,n=5)=>strand(head,m,points.map(([x,...p])=>[s*x,...p]),n,points.length+1);
    // Recess a rounded globe into each orbit and wrap the lid margins
    // over the cornea, keeping the corners tucked into the surrounding skin.
    if(mineral){
      // Mark for the amber batch when the local geometry is baked.
      iris.metalness=.5;
      const ember=spot(iris,s*.047,.023,.099,.025,.013,.019,12);
      ember.rotation.y=s*.32;
    }else{
      const eye=spot(sclera,s*.047,.023,.091,.023,.013,.018,12);
      eye.rotation.y=s*.32;
      paint(eye,(c,x,y)=>c.multiplyScalar(.95-.34*y*y-.24*x*x));
      // One domed corneal patch with a dark limbus, shaded iris and pupil.
      const vertices=[],colors=[],indices=[];
      const rings=[[.00001,.112,ink],[.0041,.1118,ink],[.0044,.1116,iris],
        [.007,.1103,iris],[.008,.109,ink]];
      for(const [r,z,m] of rings){
        const base=vertices.length/3;
        for(let k=0;k<12;k++){
          const a=k*Math.PI/6,dx=r*Math.cos(a);
          vertices.push(s*.046+dx,.023+r*Math.sin(a),z-s*dx*.21);
          tint.copy(m.color).multiplyScalar(.69-.36*Math.sin(a));
          colors.push(tint.r,tint.g,tint.b);
          const i=base+k,j=base+(k+1)%12;
          if(base)indices.push(i-12,i,j,j,j-12,i-12);
        }
      }
      const cornea=new T.BufferGeometry();
      cornea.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      cornea.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      cornea.setIndex(indices);
      cornea.computeVertexNormals();
      mesh(cornea,iris,head,0,0,0);
      spot(sclera,s*.043,.026,.112,.0016,.0016,.001,5);
    }
    line(skin,[[.023,.022,.11,.002],[.035,.031,.11,.004],[.049,.033,.107,.005],
      [.061,.032,.102,.004],[.072,.026,.094,.001]]);
    line(ink,[[.023,.021,.109,.0007],[.036,.029,.111,.0012],[.05,.03,.109,.0015],
      [.062,.029,.104,.0014],[.074,.026,.093,.0005]],4);
    line(skin,[[.024,.021,.11,.001],[.038,.015,.111,.004],[.052,.015,.107,.004],
      [.064,.018,.102,.003],[.071,.025,.095,.001]]);
    line(shade,[[.026,.036,.115,.0005],[.044,.04,.114,.0013],[.066,.039,.105,.0007]],4);
    line(hair,[[.018,.046,.124,.002],[.031,.047,.125,.005],[.051,.053,.117,.006],
      [.068,.056,.109,.005],[.083,.051,.095,.003],[.096,.044,.077,.0004]]);
    spot(shade,s*.014,-.038,.139,.004,.002,.0025,6);
    line(flush,[[0,-.084,.12,.004],[.013,-.084,.119,.004],[.027,-.082,.115,.002],[.035,-.08,.111,.0004]]);
    line(flush,[[0,-.074,.122,.002],[.009,-.073,.124,.003],[.022,-.076,.12,.0025],[.034,-.08,.111,.001]]);
    line(shade,[[0,-.078,.123,.0013],[.01,-.078,.123,.0011],[.022,-.079,.119,.001],[.035,-.08,.112,.0006]],4);
    if(beard!=='none')line(hair,[[0,-.058,.121,.004],[.014,-.059,.12,.007],
      [.028,-.064,.117,.007],[.043,-.073,.111,.005],[.052,-.086,.102,.002]]);
    // Separate helix, concha and antihelix, with a soft attached lobe.
    const ear=form(head,skin,[[-.047,.008,.011,.002,.119*s],[-.036,.015,.016,.002,.122*s],
      [-.012,.017,.019,-.004,.124*s],[.012,.019,.02,-.01,.125*s],
      [.031,.013,.015,-.013,.125*s],[.035,.005,.009,-.012,.124*s]],10);
    paint(ear,(c,x,y)=>c.lerp(flush.color,.36).multiplyScalar(.88+.1*Math.sin(100*y)));
    spot(shade,s*.14,-.006,-.003,.003,.018,.01);
    line(skin,[[.13,-.036,.006,.002],[.141,-.019,-.014,.004],[.145,.009,-.023,.005],
      [.136,.029,-.014,.005],[.131,.023,.003,.004],[.136,.007,.009,.002]]);
    line(flush,[[.142,-.026,.004,.002],[.144,-.009,-.008,.003],[.144,.012,-.01,.001]]);
  }
  if(beard==='long')form(head,hair,[[-.22,.021,.019,.068],[-.178,.056,.052,.056],
    [-.137,.082,.076,.041],[-.114,.09,.084,.031]]);
  if(style==='bald')return;
  const cap=form(head,hair,[[-.103,.093,.104,-.015],[-.076,.124,.134,-.014],
    [-.017,.135,.15,-.012],[.052,.138,.149,-.011],[.107,.134,.14,-.014],
    [.16,.113,.117,-.012],[.2,.076,.087,-.009],[.215,.015,.027,0]],28,(p,u,v,a)=>{
    const f=(.215-p.y)/.318,flute=.004*Math.sin(16*a+6*f);
    p.y+=f*(.105+.099*v+.005*Math.cos(7*a));
    p.x+=u*flute+(style==='swept' ? .018*(1-f)**2 : 0);
    p.z+=v*flute;
  });
  paint(cap,(c,x,y,z)=>c.multiplyScalar(.94+.32*Math.cos(17*Math.atan2(x,z)+y*33)+y));
  // Tapered sculpted locks share the head batch and require no simulation.
  const lock=(path,index)=>{
    const part=strand(head,hair,path,6,path.length===6 ? 8 : 4);
    paint(part,(c,x,y,z)=>c.multiplyScalar(1.09+.36*Math.sin(index*5)+.32*Math.cos(144*x+53*y+29*z)));
  };
  if(style==='swept')for(let i=0;i<10;i++){
    const x=(i-4.5)*.022,h=Math.sqrt(1-(x/.129)**2);
    lock([[x-.022,.093+.014*h+.012*Math.sin(i*1.52),.148*h,.002],
      [x-.013,.128+.017*h,.144*h,.012],[x+.013,.148+.043*h,.11*h,.019],
      [x+.034,.153+.059*h,.049*h,.021],[x+.042,.141+.055*h,-.026,.016],
      [x+.035,.123,-.093*h,.001]],i);
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const z=.065-.037*i;
      lock([[s*(.116-i*.004),.009-.008*i,z,.002],[s*(.129-i*.004),.062,z-.007,.012],
        [s*(.108-i*.005),.119,z-.027,.015],[s*.078,.17,z-.023,.001]],i);
    }
    if(style==='long')for(let i=0;i<4;i++)lock([[s*.105,.102,.035-i*.034,.013],
      [s*.118,-.038,.038-i*.039,.03],[s*.104,-.148,.017-i*.046,.026],
      [s*.112,-.219+.014*i,-.005-i*.041,.001]],i);
  }
}

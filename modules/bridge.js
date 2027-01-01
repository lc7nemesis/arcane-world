import {nearBank,farBank,worldEnd,deckY,plainY,railX} from './passage.js';

// Only these assemblies own their geometry. Maps and materials belong to
// the world and stay alive across crossings.
export function disposeAssembly(group){
  group.removeFromParent();
  const geometries=new Set();
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry)geometries.add(o.geometry);
  });
  for(const g of geometries)g.dispose();
}

function surface(T,parent,material,cols,rows,point,reverse=false){
  const positions=[],colors=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,u,v,tone]=point(i,j);
    positions.push(x,y,z);uv.push(u,v);colors.push(tone,tone,tone);
    if(i<cols&&j<rows){
      const a=j*(cols+1)+i,b=a+cols+1;
      if(reverse)indices.push(a,a+1,b,b,a+1,b+1);
      else indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const o=new T.Mesh(g,material);o.receiveShadow=true;parent.add(o);
}

export function* buildPlain(T,group,{axis,level,ground}){
  for(let row=farBank;row<worldEnd;row+=25){
    surface(T,group,ground,80,10,(i,j)=>{
      const x=i*4-160,z=row+j*2.5;
      return [axis+x,plainY(level,x,z),z,x/8,z/8,.83+.04*Math.sin(x*.4+z*.18)];
    });
    yield;
  }
}

export function buildBridge(T,group,{axis,level,terrain,rock,masonry,wood,rope,ropeWrap,rng,noise}){
  const random=rng(8682),up=new T.Vector3(0,1,0),dummy=new T.Object3D();
  const batches=new Map(),box=new T.BoxGeometry(),cord=new T.CylinderGeometry(1,1,1,7);
  const deck=z=>deckY(level,z);
  function add(material,geometry,tone){
    if(!batches.has(material))batches.set(material,{geometry,items:[]});
    dummy.updateMatrix();
    batches.get(material).items.push([dummy.matrix.clone(),tone]);
  }
  function beam(x,y,z,w,h,d,angle=0,material=wood,tone=1){
    dummy.position.set(axis+x,y,z);dummy.rotation.set(angle,0,0);
    dummy.scale.set(w,h,d);add(material,box,tone);
  }
  function cable(x,y,z,endY,endZ,radius){
    const delta=new T.Vector3(0,endY-y,endZ-z);
    dummy.scale.set(radius,delta.length()+.024,radius);
    dummy.position.set(axis+x,(y+endY)*.5,(z+endZ)*.5);
    dummy.quaternion.setFromUnitVectors(up,delta.normalize());
    add(rope,cord,.84+random()*.25);
  }
  // Match the first cliff rim to the same two-metre sample grid as the
  // existing terrain. The rock face recedes below the timber at both ends.
  for(const bank of [nearBank,farBank]){
    const near=bank===nearBank,sign=near?-1:1;
    surface(T,group,rock,160,32,(i,j)=>{
      const x=i*2-160,top=near?terrain(axis+x,bank):level;
      const ridge=noise(i*.31,j*.079),grain=random();
      const depth=j*2.85;
      const lip=j===0?0:Math.min(1,depth/12)*(1.4+ridge*6+grain*1.12+Math.sin(j*.84)*1.2);
      return [axis+x,top-depth+(j?grain*1.55:0),bank+sign*lip,x/7,depth/7,
        (.54+.57*ridge+.13*grain)*Math.max(.16,1-j/34)];
    },!near);
    for(const s of [-1,1]){
      beam(s*3.38,level+.23,bank,1.14,1.86,1.3,0,masonry);
    }
  }
  // Weathered fins attached to the canyon walls give parallax and depth
  // when looking along the bridge. Keep all ridges below the bank rims.
  for(const side of [-1,1]){
    surface(T,group,rock,84,18,(i,j)=>{
      const t=i/84,z=nearBank-2+t*104,edge=Math.sin(Math.PI*t);
      const ridge=noise(i*.12+side*8,j*.067);
      const crest=1.8+edge*(3+6*noise(i*.17,side));
      const width=13+edge*(3+7*noise(i*.08,side*5));
      const drop=5.2*j;
      const x=width+Math.abs(j-6)*.36-5*ridge+random()*.83;
      const y=level-crest-drop-random()*1.8;
      return [axis+side*x,y,z,z/6,y/6,(.63+ridge*.52)*Math.max(.1,1-j/18)];
    },side<0);
  }
  for(let j=0;j<=40;j++){
    const z=nearBank+j*2.5;
    beam(0,deck(z)-.32,z,6.42,.26,.32,0,wood,.78);
  }
  // Plank tops follow the same parabola as the continuous walking surface.
  for(let i=0;i<200;i++){
    const z=nearBank+(i+.5)*.5;
    const slope=(deck(z+.25)-deck(z-.25))/.5;
    beam(0,deck(z)-.095,z,6+random()*.09,.19,.489*Math.hypot(1,slope),
      -Math.atan(slope),wood,.68+random()*.46);
  }
  for(const s of [-1,1]){
    const x=s*railX;
    for(const z of [nearBank,farBank]){
      beam(s*3.38,level+2.08,z,.68,4.4,.68);
      beam(s*3.38,level+4.28,z,.9,.22,.94);
      beam(s*3.12,level+3.8,z,1.18,.29,.41);
      for(let j=0;j<3;j++)beam(s*3.38,level+3.66+j*.11,z,.76,.075,.76,0,masonry);
    }
    const main=z=>level+3.8+1.33*(deck(z)-level);
    for(let i=0;i<=40;i++){
      const z=nearBank+i*2.5,y=deck(z);
      beam(x,y+.54,z,.15,1.67,.17);
      cable(x,y-.44,z,main(z),z,.042);
      for(const h of [.68,1.31])beam(x,y+h,z,.22,.116,.235,0,ropeWrap,.81);
      if(i===40)break;
      const end=z+2.5;
      cable(x,main(z),z,main(end),end,.108);
      for(const lift of [-.22,.68,1.31])cable(x,y+lift,z,deck(end)+lift,end,lift<0?.135:.062);
    }
  }
  for(const [material,{geometry,items}] of batches){
    const batch=new T.InstancedMesh(geometry,material,items.length);
    batch.castShadow=batch.receiveShadow=true;
    const color=new T.Color();
    items.forEach(([matrix,tone],i)=>{
      batch.setMatrixAt(i,matrix);batch.setColorAt(i,color.setScalar(tone));
    });
    group.add(batch);
  }
}

// The distant landscape is already in world space. Its coarse triangles
// span many metres, so testing only their centres leaves strips in the gap.
// Keep the original attributes and normals on the surviving faces.
export function cutBackdrop(geometry,near,far){
  const p=geometry.attributes.position,indices=geometry.index.array;
  const left=Math.min(near.x,far.x),right=Math.max(near.x,far.x);
  const low=near.z-160,high=near.z+160;
  const kept=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(Math.max(p.getX(a),p.getX(b),p.getX(c))<=left ||
       Math.min(p.getX(a),p.getX(b),p.getX(c))>=right ||
       Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<=low ||
       Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>=high)kept.push(a,b,c);
  }
  geometry.setIndex(kept);
}

// Keep the deck's streaming fog, but let nearby cliff faces recede gradually
// into the mist below the rim instead of vanishing at the deck's fog limit.
export function cliffMaterial(stone,level){
  const material=stone.clone();
  material.vertexColors=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.rimY={value:level};
    shader.vertexShader='uniform float rimY; varying float cliffDepth;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n cliffDepth = max(0.,rimY-position.y);');
    shader.fragmentShader='varying float cliffDepth;\n'+shader.fragmentShader.replace(
      '#include <fog_fragment>',`
      #ifdef USE_FOG
        float air = smoothstep(8., 78., vFogDepth);
        float mist = smoothstep(5., 85., cliffDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.-(1.-air)*(1.-mist));
      #endif`);
  };
  return material;
}

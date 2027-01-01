import {worldEnd} from './passage.js';

// A low saddle on the bridge axis frames the statue. Each ridge has its
// own drainage pattern, with spurs widening towards the valley floor.
export function ridgeData(axis,level,noise){
  const positions=[],indices=[],colors=[],air=[];
  const cols=192,rows=8;
  for(let layer=0;layer<3;layer++){
    const distance=[105,185,295][layer],seed=77+41*layer;
    for(let i=0;i<=cols;i++){
      const u=i/cols*2-1,x=u*(distance+80)*2.9;
      const ridge=f=>1-Math.abs(2*noise(i*f,seed)-1);
      const peak=.46*ridge(.092)+.3*ridge(.21)+.16*ridge(.47)+.08*ridge(.83);
      const saddle=.42+.58*Math.min(1,Math.abs(x)/distance*1.65);
      const height=distance*(.24+.12*layer)*(.35+peak)*saddle;
      const crest=distance*(.88+.22*noise(i*.069,seed+6));
      for(let j=0;j<=rows;j++){
        const t=j/rows,fall=1-t;
        const fold=noise(i*.34+fall*1.8,seed+3+t*2);
        const depth=crest-distance*fall*(.23+.29*fold+.045*noise(i*.83,seed+j*.48));
        const y=-12+(height+12)*t+distance*.16*t*fall*(fold-.5);
        const a=positions.length/3,b=a+rows+1;
        positions.push(axis+x,level+y,worldEnd+depth);
        const tone=.065+.085*fold+.05*noise(i*.67,seed+j*.78);
        colors.push(tone*.89,tone,tone*1.1);
        air.push(33+layer*5+23*fall*fall);
        if(i<cols&&j<rows)indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  return {positions,indices,colors,air};
}

export function buildHorizon(T,group,{axis,level,noise,masonry}){
  const {positions,indices,colors,air}=ridgeData(axis,level,noise);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Bake directional light into the stone, avoiding per-pixel lighting.
  const normals=g.attributes.normal;
  const uv=[];
  for(let i=0;i<normals.count;i++){
    const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
    uv.push((x+.31*z)/53,(y+.23*x-.24*z)/42);
    const light=.31+Math.max(0,normalLight(normals,i));
    colors[3*i]*=light*5.6;
    colors[3*i+1]*=light*6.2;
    colors[3*i+2]*=light*7.3;
  }
  g.deleteAttribute('normal');
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('airDepth',new T.Float32BufferAttribute(air,1));
  const material=new T.MeshBasicMaterial({vertexColors:true,map:masonry.map});
  // Map scenery beyond the normal fog cutoff into the distant haze.
  // Retain the scene's fog colour and bridge fade, including full whiteout.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float airDepth;\n'+shader.vertexShader.replace(
      '#include <fog_vertex>',`
      #ifdef USE_FOG
        vFogDepth = airDepth + .047 * length(mvPosition.xyz);
      #endif`);
  };
  g.addEventListener('dispose',()=>material.dispose());
  const mesh=new T.Mesh(g,material);
  mesh.name='Village horizon';
  group.add(mesh);
  return mesh;
}

function normalLight(n,i){
  return -.76*n.getX(i)+.61*n.getY(i)-.21*n.getZ(i);
}

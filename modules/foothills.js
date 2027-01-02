import {rim,section,routeY,split,gate} from './routes.js';
import {station} from './sentinel.js';
import {templeEdge,templeBase,plainWidth,plainLength,farBank,worldEnd} from './passage.js';

// Stitch the exposed U-shaped rim to the first ridge. The playable grid
// has 2.5 m cells. Copy its actual edge attributes, including shading.
export function foothillData(tiles,ridge,{axis,level,noise}){
  const positions=[],indices=[],road=[],colors=[],uv=[],blend=[],seam=[];
  const nx=plainWidth/2.5,nz=plainLength/2.5,wing=20;
  const cols=nx+2*wing,stride=cols+1;
  const rows=[0,.38,1.1,2.3,3.8,6,9,13,18,24,30];
  const width=plainWidth/2;
  const toe=Array.from({length:stride},(_,i)=>ridge[(ridge.length-1-cols)/2+i]);
  function vertex(x,y,z,tone,mix){
    positions.push(x,y,z);colors.push(tone,tone,tone);
    uv.push((x-axis)/8,z/8);blend.push(mix);
  }
  function edge(i,j){
    const tile=tiles[j<10?0:1],k=(j<10?j:j-10)*(nx+1)+i;
    const a=tile.attributes;
    seam.push([positions.length/3,a.normal,k]);
    vertex(a.position.getX(k),a.position.getY(k),a.position.getZ(k),a.color.getX(k),0);
    uv[uv.length-2]=a.uv.getX(k);uv[uv.length-1]=a.uv.getY(k);
  }
  // Fold the low apron into broken ledges, then descend towards the
  // distant mountain foot. The saddle keeps the central skyline open.
  function slope(x,z,d){
    const u=x-axis;
    // Use the existing side grid beneath the 23 x 30 m slab. The next
    // ring rises outside its footing, leaving the mountain toe intact.
    if(u>templeEdge && u<=templeEdge+30 && Math.abs(z-farBank-20)<=12.5){
      vertex(x,templeBase(level)-.02,z,.85,0);
      return;
    }
    const bank=noise(u*.127+8,z*.135);
    const grain=noise(u*.57,z*.56);
    const rib=1-Math.abs(2*noise(u*.28+bank,z*.24)-1);
    const lift=Math.min(1,d/(.72+bank*3.1+grain*1.7));
    const knoll=(.36+bank*2.35+rib*1.9+grain*1.25)*(.68+.32*Math.min(1,Math.abs(u)/23));
    const y=level+lift*(knoll+Math.min(d/12,1)*(bank*5-1.6))-.012*Math.min(23,Math.max(0,d-13))**2;
    const mix=Math.min(1,lift*(.52+grain*.65)+d*.052);
    vertex(x,y,z,.86-.33*mix+.15*grain,mix);
    colors[colors.length-3]*=1-.23*mix;
    colors[colors.length-1]*=1+.34*mix;
  }
  function cell(a,b,list=indices){
    list.push(a,b,a+1,b,b+1,a+1);
  }
  function lateral(i){
    const n=Math.abs(i-cols/2)-nx/2;
    const d=rows[n]??(30+(n-10)*3);
    return axis+Math.sign(i-cols/2)*(width+d);
  }
  // Side aprons end at the abutment, never extending over the gorge.
  for(let j=0;j<=nz;j++){
    const z=farBank+j*2.5;
    for(let i=0;i<=cols;i++){
      const inner=i>=wing&&i<=wing+nx;
      if(inner&&j<nz&&i!==wing&&i!==wing+nx)continue;
      if(inner)edge(i-wing,j);
      else{
        const x=lateral(i);
        const d=Math.abs(x-axis)-width,row=Math.abs(z-station)/2.5;
        if(x<axis+rim&&row<7){
          const shifted=station+Math.sign(z-station)*section(d,row);
          if(row<=3){
            const crest=row===0&&d>split?Math.min(1.6,(d-split)*.18,Math.max(0,Math.abs(d-gate)-4)*.16):0;
            vertex(x,routeY(level)+crest,shifted,.84,crest?.88:0);
          }else slope(x,shifted,d);
        }else slope(x,z,d);
      }
    }
  }
  const rear=nz*(wing+1)*2;
  for(let j=0;j<nz;j++)for(const side of [0,1]){
    const start=j*(wing+1)*2+side*(wing+1);
    const next=j===nz-1?rear+side*(wing+nx):start+2*(wing+1);
    for(let i=0;i<wing;i++){
      const row=Math.abs(farBank+(j+.5)*2.5-station);
      const roadCell=side===0&&row<5&&(row>2.5||axis+rim-lateral(i)<=split);
      cell(start+i,next+i,roadCell?road:indices);
    }
  }
  // Complete lateral expansion before following the irregular depth of
  // the ridge. Adjacent strips then cannot fold back over one another.
  for(let j=1;j<=rows.length+3;j++){
    for(let i=0;i<=cols;i++){
      const [tx,ty,tz]=toe[i];
      if(j<rows.length){
        const d=rows[j],t=d/30;
        const start=i<wing||i>wing+nx?lateral(i):axis+(i-cols/2)*2.5;
        const x=start+(tx-start)*t;
        slope(x,worldEnd+d,Math.hypot(d,Math.max(0,Math.abs(x-axis)-width)));
      }else{
        const t=(j-rows.length+1)/4;
        const k=rear+(rows.length-1)*stride+i;
        const y=positions[k*3+1];
        vertex(tx,y+(ty-y)*t,worldEnd+30+(tz-worldEnd-30)*t,.69,1);
      }
      const a=rear+(j-1)*stride+i;
      if(i<cols)cell(a,a+stride);
    }
  }
  const landCount=indices.length;
  indices.push(...road);
  return {positions,indices,colors,uv,blend,seam,stride,landCount};
}

export function buildFoothills(T,group,assets,horizon){
  const a=horizon.geometry.attributes.position;
  const toe=[];
  for(let i=0;i<a.count/3;i+=9)toe.push([a.getX(i),a.getY(i),a.getZ(i)]);
  const data=foothillData(group.children.slice(0,2).map(o=>o.geometry),toe,assets);
  const g=new T.BufferGeometry();
  for(const [name,array,size] of [['position',data.positions,3],['color',data.colors,3],
    ['uv',data.uv,2],['stoneMix',data.blend,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size));
  g.setIndex(data.indices);g.computeVertexNormals();
  for(const [i,n,k] of data.seam)g.attributes.normal.setXYZ(i,n.getX(k),n.getY(k),n.getZ(k));
  // At the far edge match the baked colour, UVs and atmospheric depth
  // of the mountain exactly, without editing its buffers or its shader.
  const {stride}=data,attrs=horizon.geometry.attributes;
  const fade=new Float32Array(g.attributes.position.count);
  for(let row=0;row<4;row++)for(let i=0;i<stride;i++){
    const k=fade.length-stride*(row+1)+i,src=((toe.length-stride)/2+i)*9;
    const t=1-row/4;
    fade[k]=t;
    for(let c=0;c<3;c++){
      const v=g.attributes.color.array,idx=k*3+c;
      v[idx]+=(attrs.color.array[src*3+c]-v[idx])*t;
    }
  }
  g.setAttribute('ridgeFade',new T.BufferAttribute(fade,1));
  const material=assets.ground.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.mineral={value:assets.masonry.map};
    shader.vertexShader='attribute float ridgeFade; varying float distant; attribute float stoneMix; varying float rockWeight; varying vec2 cliffUv;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        rockWeight=stoneMix;
        distant=ridgeFade;
        vec2 surfaceUv=vec2(position.x+.53*position.y,position.z+.74*position.y)*.145;
        vec2 ridgeUv=vec2((position.x+.31*position.z)/53.,(position.y+.23*position.x-.24*position.z)/42.);
        cliffUv=mix(surfaceUv,ridgeUv,distant);`).replace('#include <fog_vertex>',`
        #include <fog_vertex>
        #ifdef USE_FOG
          float air=.047*length(mvPosition.xyz);
          float slopeDepth=mix(vFogDepth,min(vFogDepth,45.+air),rockWeight);
          vFogDepth=mix(slopeDepth,56.+air,distant);
        #endif`);
    shader.fragmentShader='varying float distant; uniform sampler2D mineral; varying float rockWeight; varying vec2 cliffUv;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        diffuseColor *= mix(texture2D(map,vMapUv), texture2D(mineral,cliffUv),rockWeight);`).replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,distant);
        #include <opaque_fragment>`);
  };
  g.addEventListener('dispose',()=>material.dispose());
  g.addGroup(0,data.landCount,0);
  g.addGroup(data.landCount,data.indices.length-data.landCount,1);
  // Blend the ground itself into the bank so the mist never meets the
  // paving in a straight line. Use the same fog colour as the bridge.
  const paving=group.children[0].material[1];
  for(const finish of [material,paving]){
    const compile=finish.onBeforeCompile;
    finish.customProgramCacheKey=()=>finish===material?'routeHills':'routePaving';
    finish.onBeforeCompile=shader=>{
      compile.call(finish,shader);
      shader.uniforms.routeStart={value:assets.axis+rim-gate};
      shader.vertexShader='uniform float routeStart; varying float bankMist;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float along=routeStart-position.x;
          bankMist=smoothstep(0.,15.,along)*(1.-smoothstep(20.,30.,along))
            *(1.-smoothstep(13.,17.5,abs(position.z-${station.toFixed(1)})));
        `);
      shader.fragmentShader='varying float bankMist;\n'+shader.fragmentShader.replace(
        '#include <fog_fragment>',`
          #include <fog_fragment>
          #ifdef USE_FOG
            gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,bankMist*.89);
          #endif
        `);
    };
  }
  const mesh=new T.Mesh(g,[material,paving]);
  mesh.name='Village foothills';mesh.receiveShadow=true;
  group.add(mesh);
}

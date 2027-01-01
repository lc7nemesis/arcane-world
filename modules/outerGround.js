import {forestEnd} from './forestLayout.js';

export const dryStart=forestEnd+50;
export const mapEnd=dryStart+50;

// Spatial variation vanishes at either endpoint. Evaluate only at tile creation.
export function dryness(x,z,noise){
  const t=Math.max(0,Math.min(1,(z-dryStart)/(mapEnd-dryStart)));
  const n=.7*noise(x*.18,z*.18)+.3*noise(x*.57,z*.57);
  const u=t+1.5*(n-.5)*t*(1-t);
  return u*u*(3-2*u);
}

// Tileable, warped Voronoi edges. Pack crack depth, onset, mineral tone
// and raised rim into one mipmapped lookup shared by the last two rows.
export function clayPixels(size,random){
  const period=15,points=[];
  for(let i=0;i<period*period;i++)points.push({
    x:.12+.76*random(),y:.12+.76*random(),age:random(),tone:random()
  });
  const pixels=new Uint8Array(size*size*4);
  const tau=Math.PI*2;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size;
    const x=u*period+.11*Math.sin(tau*(5*u+9*v))+.034*Math.sin(tau*(31*v-18*u));
    const y=v*period+.12*Math.cos(tau*(8*u-3*v))+.029*Math.cos(tau*(21*v+35*u));
    let first=Infinity,second=Infinity,cell,other;
    const ix=Math.floor(x),iy=Math.floor(y);
    for(let b=iy-1;b<=iy+1;b++)for(let a=ix-1;a<=ix+1;a++){
      const point=points[((b+period)%period)*period+(a+period)%period];
      const d=(x-a-point.x)**2+(y-b-point.y)**2;
      if(d<first){
        second=first;other=cell;
        first=d;cell=point;
      }else if(d<second){second=d;other=point;}
    }
    const gap=Math.sqrt(second)-Math.sqrt(first);
    const k=4*(j*size+i);
    pixels[k]=255*Math.max(0,1-gap/.079);
    pixels[k+1]=255*((cell.age+other.age)%1);
    pixels[k+2]=255*cell.tone;
    pixels[k+3]=255*Math.max(0,1-Math.abs(gap-.086)/.05);
  }
  return pixels;
}

export function createDryGround(T,original,rng,noise){
  const material=original.clone();
  let texture;
  material.onBeforeCompile=shader=>{
    shader.uniforms.clayPattern={value:texture};
    shader.vertexShader='attribute float dryness; varying float vDry;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vDry = dryness;');
    shader.fragmentShader='uniform sampler2D clayPattern; varying float vDry;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec4 clay = texture2D(clayPattern, vMapUv);
      float dry = vDry + (clay.b-.5)*vDry*(1.-vDry)*.56;
      float opened = smoothstep(0.,.25,dry-.74*clay.g);
      float lightness = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float crust = (.065+.74*lightness)*(.88+.24*clay.b);
      crust *= 1.+opened*(.21*clay.a-.94*clay.r);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(crust),dry);`);
  };
  return geometry=>{
    if(!texture){
      const size=512;
      texture=new T.DataTexture(clayPixels(size,rng(31515)),size,size);
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.generateMipmaps=true;
      texture.minFilter=T.LinearMipmapLinearFilter;
      texture.magFilter=T.LinearFilter;
      texture.needsUpdate=true;
    }
    const p=geometry.attributes.position,weights=new Float32Array(p.count);
    for(let i=0;i<p.count;i++)weights[i]=dryness(p.getX(i),p.getZ(i),noise);
    geometry.setAttribute('dryness',new T.BufferAttribute(weights,1));
    return material;
  };
}

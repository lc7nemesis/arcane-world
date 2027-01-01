// Instances share the same immutable finishes and small mipmapped weave.
// Tint is supplied by vertex colours so NPC palettes need no new material.
const cache=new WeakMap();
export function humanFinishes(T){
  if(cache.has(T))return cache.get(T);
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const a=x*Math.PI/4,b=y*Math.PI/4;
    data[i]=128+Math.round(17*Math.sin(a)*(1+.38*Math.cos(b)));
    data[i+1]=128+Math.round(19*Math.sin(b)*(1-.38*Math.cos(a)));
    data[i+2]=253;
    data[i+3]=255;
  }
  const normal=new T.DataTexture(data,size,size);
  normal.wrapS=normal.wrapT=T.RepeatWrapping;
  normal.repeat.set(7,3);
  normal.generateMipmaps=true;
  normal.minFilter=T.LinearMipmapLinearFilter;
  normal.magFilter=T.LinearFilter;
  normal.needsUpdate=true;
  const finishes={
    matte:new T.MeshStandardMaterial({vertexColors:true,roughness:.89}),
    metal:new T.MeshStandardMaterial({vertexColors:true,roughness:.395,metalness:.66}),
    fabric:new T.MeshStandardMaterial({vertexColors:true,roughness:.92,normalMap:normal,
      normalScale:new T.Vector2(.54,.54)})
  };
  cache.set(T,finishes);
  return finishes;
}

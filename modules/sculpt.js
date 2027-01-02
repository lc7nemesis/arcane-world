// Local-space surfaces shared by character variants. All detail is generated
// once, before rigid batching and skin binding.
const topology=new WeakMap();
export function sculpt(T,mesh){
  let cache=topology.get(T);
  if(!cache){cache=new Map();topology.set(T,cache);}
  // Sections: height, half-width, depth radius, forward and lateral offsets.
  function form(parent,material,sections,n=16,shape,caps=true){
    // Connectivity depends only on section count, resolution and end caps.
    // Never cache mutable vertex buffers: species fitting runs in place.
    const key=n+'/'+sections.length+'/'+caps;
    const shared=cache.get(key);
    const positions=[],uv=[],indices=shared?null:[],point=new T.Vector3();
    const bottom=sections[0][0], height=sections.at(-1)[0]-bottom;
    for(const [y,w,d,z,x=0] of sections){
      const row=positions.length/3;
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n, u=Math.sin(a), v=-Math.cos(a);
        point.set(x+w*u,y,z+d*v);
        if(shape)shape(point,u,v,a,row/n);
        positions.push(point.x,point.y,point.z);
        uv.push(i/n,(y-bottom)/height);
        const k=row+i, next=row+(i+1)%n;
        if(indices&&row)indices.push(k-n,k,next-n,next-n,k,next);
      }
    }
    // Separate rim normals keep flat soles and hems from pinching the sides.
    if(caps)for(const start of [0,n*(sections.length-1)]){
      const rim=positions.length/3;
      for(let i=0;i<n;i++){
        const k=start+(start? n-1-i:i);
        positions.push(...positions.slice(k*3,k*3+3));
        uv.push(.5,.5);
        if(indices&&i>=2)indices.push(rim,rim+i-1,rim+i);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(shared??indices);
    if(!shared)cache.set(key,g.index);
    g.computeVertexNormals();
    return mesh(g,material,parent,0,0,0);
  }

  // Taper a curved strand through [x,y,z,radius] control points.
  function strand(parent,material,points,n=6,steps=2*(points.length-1)){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const g=new T.TubeGeometry(path,steps,1,n,false);
    const pos=g.attributes.position, p=new T.Vector3();
    for(let i=0;i<=steps;i++){
      const t=i*(points.length-1)/steps, k=Math.floor(t);
      const radius=T.MathUtils.lerp(points[k][3],points[Math.ceil(t)][3],t-k);
      const center=path.getPointAt(i/steps);
      for(let j=0;j<=n;j++){
        const index=i*(n+1)+j;
        p.fromBufferAttribute(pos,index).sub(center).multiplyScalar(radius).add(center);
        pos.setXYZ(index,p.x,p.y,p.z);
      }
    }
    g.computeVertexNormals();
    return mesh(g,material,parent,0,0,0);
  }
  return {form,strand};
}

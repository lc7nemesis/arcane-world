// Coordinates belong to the caller's region. Players and NPCs pass their own
// position and acceptance callback. Querying alone never changes ownership.
export function createPickups(){
  const available=new Set();
  return {
    add(item,model,position,radius){
      const entry={item,model,position,radius};
      available.add(entry);
      return entry;
    },
    nearest(position){
      if(!available.size)return null;
      let closest=null, best=Infinity;
      for(const entry of available){
        const p=entry.position;
        const d=(p.x-position.x)**2+(p.y-position.y)**2+(p.z-position.z)**2;
        if(d<=entry.radius**2 && d<best){
          closest=entry;
          best=d;
        }
      }
      return closest;
    },
    take(entry,position,accept){
      if(!available.has(entry) || this.nearest(position)!==entry)return false;
      if(!accept(entry.item,entry.model))return false;
      available.delete(entry);
      return true;
    }
  };
}

// Seat a rigid prop on the actual paving once at spawn. Restrict ray tests
// to nearby stones instead of querying every instance on the road.
export function layOnPaving(T,model,paving,x,y,z,yaw){
  const stone=new T.Mesh(paving.geometry,paving.material);
  const nearby=[],matrix=new T.Matrix4();
  for(let i=0;i<paving.count;i++){
    paving.getMatrixAt(i,matrix);
    if(Math.hypot(matrix.elements[12]-x,matrix.elements[14]-z)<1.6)nearby.push(matrix.clone());
  }
  const ray=new T.Raycaster(),hits=[];
  ray.ray.direction.set(0,-1,0);
  function surface(px,pz){
    ray.ray.origin.set(px,y+2,pz);
    hits.length=0;
    for(const transform of nearby){
      stone.matrixWorld.copy(transform);
      stone.raycast(ray,hits);
    }
    let top=-Infinity;
    for(const hit of hits)top=Math.max(top,hit.point.y);
    return top;
  }
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  if(model.name==='shield'){
    model.rotation.set(-.53,yaw,Math.PI/2,'YXZ');
    model.scale.setScalar(1.15);
    model.position.set(x,0,z);
    model.updateMatrix();
    const point=new T.Vector3();
    let contact=-Infinity;
    for(const part of model.children){
      const positions=part.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(model.matrix);
        contact=Math.max(contact,surface(point.x,point.z)-point.y);
      }
    }
    model.position.y=Number.isFinite(contact)?contact+.001:y+.025;
    return;
  }
  // Sample across cracks as well as along the blade. The thicker pommel
  // supports the hilt while the blade slopes down towards its point.
  const samples=[];
  // The axe balances on the butt and the raised studs of the socket.
  // Limit samples to its footprint so neighbouring stones cannot lift it.
  const axe=model.name==='axe';
  const long=model.name==='colossal';
  const twin=model.name==='twinblade';
  const pivot=twin ? 0 : long ? .73 : .48;
  for(let i=0;i<=64;i++){
    const along=(i/64-.5)*(twin ? 2.18 : long ? 1.86 : 1.36);
    if(axe && along>.53)continue;
    for(const cross of [-.025,0,.025]){
      const h=surface(x+along*dx+cross*dz,z+along*dz-cross*dx);
      if(!Number.isFinite(h))continue;
      const thickness=twin ? (Math.abs(along)<.24 ? .048 : .021) : long ? (along<-.82 ? .049 : along<-.54 ? .044 : .018) : axe
        ? (along>.26 && along<.38 ? .074 : along<-.63 ? .041 : .03)
        : (along<-.58 ? .049 : along<-.31 ? .043 : .012);
      samples.push([along,h+thickness]);
    }
  }
  // Balance the prop about the pickup centre, with support on both sides.
  let low=-.35,high=.35,offset=y+.05;
  for(let pass=0;pass<12;pass++){
    const slope=(low+high)/2;
    let back=-Infinity,front=-Infinity;
    for(const [along,h] of samples){
      const intercept=h-slope*along;
      if(along<0)back=Math.max(back,intercept);
      else front=Math.max(front,intercept);
    }
    if(!Number.isFinite(back+front)){low=high=0;break;}
    offset=Math.max(back,front);
    if(front>back)low=slope;
    else high=slope;
  }
  const slope=(low+high)/2;
  model.rotation.set(-Math.atan(slope),yaw,Math.PI/2,'YXZ');
  model.scale.setScalar(1.15);
  model.position.set(x-pivot*dx,0,z-pivot*dz);
  model.updateMatrix();
  const point=new T.Vector3();
  offset-=pivot*slope;
  for(const part of model.children){
    const positions=part.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(model.matrix);
      offset=Math.max(offset,surface(point.x,point.z)-point.y);
    }
  }
  model.position.y=offset+.001;
}

// Joint offsets stay in model units. Scale world-space distances only once.
const stature=3.5;
const ratio=stature/3;
export const titan=Object.freeze({
  species:'titan',skinColor:0x45484d,hairStyle:'bald',beardStyle:'none',jawWidth:1.1,
  tunicColor:0x71392d,leatherColor:0x38251f,build:1.05,
  risingCutPitch:.42,
  shoulder:.374,hip:.149,clearance:.51*ratio,stature,
  // Conservative swept contact bands against the human rig, in metres.
  ranges:{colossal:[[1.88,2.43,2.8,3.8],[1.25,3.8],[1.05,3.65],
    [1.45,2.28,2.75],[1.15,3.65],[1.05,3.55]].map(band=>band.map(m=>m*ratio))}
});

// Reshape the baked surfaces before packing normals and binding the spine.
// Leave the joint axes and longitudinal grip coordinates orthonormal.
export function sculptTitan(T,{player,waist,head,arms,elbows,wrist,legs,knees,feet}){
  const bulge=(y,center,width)=>Math.exp(-(((y-center)/width)**2));
  function shape(node,profile){
    for(const part of node.children){
      if(!part.isMesh)continue;
      const g=part.geometry,p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const [width,depth]=profile(y,x,z);
        p.setXYZ(i,x*width,y,z*depth);
      }
      g.computeVertexNormals();
    }
  }
  shape(player,(y,x,z)=>{
    const ribs=bulge(y,1.49,.19),neck=T.MathUtils.smoothstep(y,1.61,1.7);
    const pec=z>0?bulge(Math.abs(x),.128,.084)*bulge(y,1.45,.077):0;
    return [1.14+.17*ribs+.29*neck,1.15+.12*ribs+.17*neck+.09*pec];
  });
  shape(waist,()=>[1.14,1.15]);
  shape(head,y=>[1.09+.12*bulge(y,-.108,.048),1.065]);
  shape(wrist,()=>[1.32,1.32]);
  for(let i=0;i<2;i++){
    shape(arms[i],(y,x,z)=>{
      const biceps=bulge(y,z>0?-.21:-.16,.067);
      return [1.23+.16*biceps,1.19+.25*biceps];
    });
    shape(elbows[i],y=>[1.32+.09*bulge(y,-.096,.07),1.32]);
    shape(legs[i],y=>[1.18+.09*bulge(y,-.21,.16),1.2+.13*bulge(y,-.24,.12)]);
    shape(knees[i],y=>[1.2+.1*bulge(y,-.15,.095),1.18+.13*bulge(y,-.14,.11)]);
    shape(feet[i],()=>[1.22,1.13]);
  }
  // Measure actual vertices in the straight bind pose, excluding equipment.
  player.updateWorldMatrix(true,true);
  const crown=new T.Box3().setFromObject(head,true).max.y;
  const sole=new T.Box3().setFromObject(feet[0],true).min.y;
  player.userData.soleOffset=sole;
  player.scale.setScalar(titan.stature/(crown-sole));
}

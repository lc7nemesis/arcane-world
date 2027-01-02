// Bind-space contours. Each row controls the rib cage, deltoid, outer thigh
// and calf independently of rig length and of the character's world scale.
const builds={
  human:[1,1,1,1], titan:[1.24,1.32,1.16,1.14],
  wolf:[.94,1.04,1.09,1.17], tiger:[1.13,1.19,1.15,1.07],
  lion:[1.26,1.18,1.08,1.02], simian:[.78,.86,.79,.92],
  primordial:[1.04,1.11,1.08,1.02], ethereal:[.76,.72,.75,.71]
};
const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Work on the final joint-local coordinates so seams, bindings and relief
// follow the same envelope as the underlying garment. No per-frame morphs.
export function fitContours(appearance,{player,waist,arms,elbows,legs,knees,hips}){
  const [rib,arm,quad,calf]=builds[appearance.kind]??builds[appearance.species]??builds.human;
  const bare=appearance.species==='primordial'||appearance.species==='ethereal';
  function shape(node,warp){
    for(const part of node.children){
      if(!part.isMesh)continue;
      part.updateMatrix();
      const g=part.geometry.applyMatrix4(part.matrix),p=g.attributes.position;
      part.position.set(0,0,0);
      part.quaternion.identity();
      part.scale.setScalar(1);
      for(let i=0;i<p.count;i++)warp(p,i,p.getX(i),p.getY(i),p.getZ(i));
      g.computeVertexNormals();
    }
  }
  function core(p,i,x,y,z){
    const h=hips?y+.99:y,a=Math.abs(x);
    const chest=bell(h,1.455,.094),waist=bell(h,1.19,.128),pelvis=bell(h,.98,.09);
    const medial=bell(x,0,.023),pec=bell(a,.102,.078);
    const front=z>0;
    const collar=bell(h,1.552-.16*a,.036);
    const relief=front?chest*(.084*pec-.043*medial)+.052*collar*pec:
      chest*(.092*bell(a,.128,.063)-.067*medial)+.09*pelvis*pec;
    const width=1-.073*waist+.048*rib*bell(h,1.397,.1)+.057*collar-.034*pelvis;
    p.setXYZ(i,x*width,y,z*(1+rib*relief-.035*waist)+.008*chest-.009*waist);
  }
  shape(hips??player,core);
  if(waist)shape(waist,core);
  for(const [j,s] of [-1,1].entries()){
    const length=bare?-elbows[j].position.y:.32;
    function forearm(p,i,x,y,z){
      if(y<-.24)return;
      const extensor=bell(y,-.092+.21*s*x,.058),tendon=bell(y,-.198,.045);
      p.setXYZ(i,x*(1+.063*arm*extensor-.062*tendon)+s*.004*extensor,p.getY(i),
        z*(1-.052*tendon+.049*extensor)-.007*bell(y,0,.041));
    }
    function lowerLeg(p,i,x,y,z){
      const belly=bell(y,s*x>0?-.146:-.187,.081),ankle=bell(y,-.316,.069);
      p.setXYZ(i,x*(1+.075*calf*belly-.089*ankle)-s*.004*belly,p.getY(i),
        z*(1-.066*ankle)+calf*belly*(z<0?-.012:.004*bell(x,0,.019)));
    }
    shape(arms[j],(p,i,x,y,z)=>{
      if(y<=-length)return forearm(p,i,x,y+length,z);
      const h=-y/length,outer=x*s>0,cap=bell(h,.095,.225);
      const biceps=bell(h,.63,.194),triceps=bell(h,.46,.239);
      const taper=bell(h,.87,.125);
      const width=1-.092*bell(h,.38,.19)-.065*taper+arm*(outer?.071:.022)*cap;
      const depth=1+arm*(z>0?.087*biceps:.075*triceps)-.057*taper;
      p.setXYZ(i,x*width-s*.017*ease((y+.043)/.115),y,z*depth+.009*biceps-.007*triceps);
    });
    shape(elbows[j],forearm);
    shape(legs[j],(p,i,x,y,z)=>{
      if(y<=-.476)return lowerLeg(p,i,x,y+.476,z);
      const sweep=bell(y,-.205,.139),inner=s*x<0,teardrop=bell(y,-.369,.066);
      const flank=inner?.082*teardrop-.055*sweep:.069*sweep;
      const width=1+quad*flank-.07*bell(y,-.433,.053);
      p.setXYZ(i,x*width+s*.006*sweep,y,z*(1+quad*(z>0?.062*sweep:.083*bell(y,-.091,.117)))
        -.009*bell(y,-.074,.105)+.006*teardrop);
    });
    shape(knees[j],lowerLeg);
  }
}

// Map a vertex to its adjacent bone in the local frame of the source mesh.
// Distal portions of continuous sleeves and trousers follow the lower limb.
export function skinField(rig){
  const fields=new Map();
  for(let j=0;j<2;j++){
    const arm=rig.arms[j],elbow=rig.elbows[j],leg=rig.legs[j],knee=rig.knees[j];
    const upper=(bone,child,radius,top)=>y=>{
      if(y>-.115)return [bone.parent,.47*ease((y+.115)/top)];
      return [child,ease(.5+(child.position.y-y)/radius)];
    };
    fields.set(arm,upper(arm,elbow,.143,.166));
    fields.set(leg,upper(leg,knee,.176,.158));
    fields.set(elbow,y=>[arm,ease(.5+y/.143)]);
    fields.set(knee,y=>[leg,ease(.5+y/.176)]);
  }
  // The luminous torso is batched with the limbs instead of bindClothing.
  if(rig.anatomy?.incorporeal){
    const chain=['pelvis','lumbar','abdomen','thorax','neck'].map(n=>rig.player.getObjectByName(n));
    fields.set(rig.hips,y=>{
      const t=ease((y-.115)/.105)+ease((y-.22)/.14)+ease((y-.36)/.14)+ease((y-.66)/.095);
      const lo=Math.min(3,Math.floor(t));
      return [chain[lo+1],t-lo,chain[lo]];
    });
  }
  return fields;
}

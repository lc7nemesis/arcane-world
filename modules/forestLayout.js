// Only the forest is compressed. Keep the tunnel and world stations intact.
export const forestStart=215,forestEnd=415;
export const libraryZ=311,forgeZ=365;
export const inForest=z=>z>=forestStart&&z<forestEnd;
const clamp=t=>Math.min(1,Math.max(0,t));
function ramp(z,a,b){
  const t=clamp((z-a)/(b-a));
  return t*t*(3-2*t);
}

// The envelope follows the previous road at double station speed. The
// walking route can move inside it without shifting the biome boundaries.
export function forestLayout(previousCenter,previousWidth){
  const startX=previousCenter(forestStart);
  const station=z=>forestStart+2*(z-forestStart);
  const axis=z=>startX+(previousCenter(station(z))-startX)*.5;
  const width=z=>previousWidth(station(z))*.5;
  function road(z){
    if(!inForest(z))return previousCenter(z);
    const x=axis(z);
    const bend=x+(-11-x)*ramp(z,258,299);
    return bend+(previousCenter(z)-bend)*ramp(z,385,forestEnd);
  }
  const libraryX=road(libraryZ)+25,forgeX=road(forgeZ)+25;
  // Doorways retain their original local -X approach. Stagger the smaller
  // buildings in the clear intervals between the two large plots.
  const huts=[
    [239,-1,6.8,5.6,0],[255,-1,5.8,5,1],[269,1,7.4,6,0],
    [284,1,6.1,5.2,1],[341,-1,6.5,5.4,0],[356,-1,7.1,5.8,0],[402,1,6.4,5.6,1]
  ].map(([z,side,w,d,ruin],i)=>({z,x:road(z)+side*13,side,w,d,ruin,i}));
  function margin(x,z){return width(z)-Math.abs(x-axis(z));}
  function access(x,z){
    const path=road(z);
    // Overlap the centreline by half a metre to avoid seams at path junctions.
    if(x>=path-.5){
      if(x<=libraryX && Math.abs(z-libraryZ)<4)return 1;
      if(x<=forgeX && Math.abs(z-forgeZ)<4)return 1;
    }
    for(const h of huts){
      if(Math.abs(z-h.z)<1.9 && (x-path)*h.side>=-.5 && (x-h.x)*h.side<=0)return 1;
    }
    return 0;
  }
  return {axis,width,margin,road,huts,libraryX,forgeX,access};
}

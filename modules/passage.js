import {mapEnd} from './outerGround.js';

export const nearBank=mapEnd,farBank=nearBank+100,plainWidth=100,plainLength=50;
export const worldEnd=farBank+plainLength;
export const railX=2.85;
const middle=(nearBank+farBank)/2;
const unit=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=unit(t);return t*t*(3-2*t);}

export function mist(z){return smooth((48-Math.abs(z-middle))/31);}

export function deckY(level,z){
  const t=unit((z-nearBank)/(farBank-nearBank));
  return level-18*t*(1-t);
}

// Outside the boards there is no ground for either the actor or the camera.
export function bridgeFloor(level,dx,z){
  return Math.abs(dx)<=3 ? deckY(level,z) : -Infinity;
}

export function insidePlain(dx,z,pad=0){
  return Math.abs(dx)<=plainWidth/2-pad && z>=farBank && z<=worldEnd-pad;
}

function naturalY(level,x,z){
  return level+smooth((z-farBank)/18)*(.27*Math.sin(x*.075+z*.048)+.21*Math.cos(z*.102));
}

// The left (+X) paving ends at the front edge of the sanctuary slab.
export const templeEdge=plainWidth/2;
export const templeBase=level=>naturalY(level,templeEdge,farBank+20);
export function plainY(level,x,z){
  const y=naturalY(level,x,z);
  if(x < -plainWidth/2+2.5){
    const blend=smooth((-plainWidth/2+2.5-x)/2.5)*smooth((7.5-Math.abs(z-farBank-20))/2.5);
    return y+(naturalY(level,-plainWidth/2,farBank+20)-y)*blend;
  }
  if(x<=templeEdge-5)return y;
  const span=Math.abs(z-farBank-20);
  const width=smooth((15-span)/2.5);
  return y+(templeBase(level)-y)*width*smooth((x-templeEdge+5)/2.5);
}

export function hitsAnchor(dx,z,pad){
  return Math.abs(Math.abs(dx)-3.38)<.57+pad &&
    Math.min(Math.abs(z-nearBank),Math.abs(z-farBank))<.65+pad;
}

// Region 1 is the original world, 2 the neutral plain. Geometry construction
// yields between batches. A reversal can cancel even a partially built bank.
export function passage({load,release,schedule,failed,initialRegion=1}){
  let coldForest=initialRegion===2;
  let current=initialRegion,target=0,ready=false,job=null,fault=false;
  function discard(){
    const old=job;
    job=null;
    old?.return();
    if(target)release(target);
    ready=false;target=0;
  }
  function start(next){
    target=next;
    job=stream(load(next),schedule,()=>{ready=true;job=null;},error=>{
      discard();fault=true;failed(error);
    });
  }
  return {
    get region(){return current;},
    get pending(){return job!==null;},
    permits(z){
      if(ready)return true;
      return current===1?z<=middle-3:z>=middle+3;
    },
    update(dx,yAboveDeck,z){
      const fromHome=current===1;
      const distance=fromHome?z-nearBank:farBank-z;
      if(distance<=0){
        if(target)discard();
        fault=false;
      }else if(ready&&distance>=farBank-nearBank){
        const previous=current;
        coldForest=false;
        current=target;target=0;ready=false;
        release(previous);
      }else if(!target&&!fault&&(coldForest||distance>=23)&&distance<=77&&
               Math.abs(dx)<=railX&&yAboveDeck>=-.5&&yAboveDeck<=4){
        start(fromHome?2:1);
      }
    }
  };
}

// Advance one terrain batch per scheduled frame. Cancellation closes the
// generator, including the cleanup of any partially constructed chunk.
export function stream(task,schedule,done,fail){
  let cancelled=false;
  function advance(){
    if(cancelled)return;
    try{
      if(task.next().done)done();
      else schedule(advance);
    }catch(error){fail(error);}
  }
  schedule(advance);
  return {return(){cancelled=true;task.return();}};
}

export const caveStart=200,caveEnd=215;
const midpoint=(caveStart+caveEnd)/2;
export function caveDarkness(z){
  return smooth(Math.min(z-caveStart,caveEnd-z)/6);
}

// Retain both banks around the midpoint so reversing never needs a second
// build. If streaming runs late, extend the blackout, never stop the actor.
export function cavePassage({load,schedule,release,activate,failed,initialRegion=0}){
  let region=initialRegion,job=null,ready=false,dark=0,fault=false;
  return {
    get region(){return region;},
    get darkness(){return dark;},
    get pending(){return !!job;},
    update(z,dt){
      const distance=region===0?midpoint-z:z-midpoint;
      const other=1-region;
      const lead=region===0?108:32;
      if(distance>lead+7){
        job?.return();
        if(job||ready)release(other);
        job=null;ready=false;fault=false;
      }else if(distance<=lead&&!ready&&!job&&!fault){
        job=stream(load(other),schedule,()=>{job=null;ready=true;},error=>{
          job=null;release(other);fault=true;failed(error);
        });
      }
      const cover=distance<=0?1:caveDarkness(z);
      dark=Math.max(cover,dark-dt*3);
      if(distance<0&&ready&&dark===1){
        region=other;
        activate(region);
      }
    }
  };
}

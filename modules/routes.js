import {plainWidth,plainY,stream} from './passage.js';
import {station} from './sentinel.js';

// d grows outwards from the right pavement. Both exits share its end level.
export const rim=-plainWidth/2,split=9,gate=24,lane=9.5,half=3.125;
export const routeY=level=>plainY(level,rim,station);
const clamp=t=>Math.max(0,Math.min(1,t));
export function inner(d){
  return .125+(lane-half-.125)*clamp((d-split)/9);
}
export function outer(d){
  return d<split?5+1.375*d/split:inner(d)+2*half;
}
// Resample the existing apron rows instead of overlaying road polygons.
export function section(d,row){
  if(row===0||row>=7)return row*2.5;
  if(row===1)return d<split?2.5-2.375*d/split:inner(d);
  const edge=outer(d);
  if(row===2)return edge;
  const shoulder=edge+1.8;
  return shoulder+(17.5-shoulder)*(row-3)/4;
}

export function onRoad(d,z,pad=0){
  const s=Math.abs(z-station);
  if(d<0||d>54||s>outer(d)-pad)return false;
  if(d>=split&&s<inner(d)+pad)return false;
  if(d<split&&Math.hypot(split-d,Math.max(0,s-.125))<pad)return false;
  // Arch plinths project just inside the paving.
  return Math.abs(d-gate)>1+pad||Math.abs(s-lane)<=3-pad;
}
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
// Factories are deliberately absent until maps 4 and 5 exist. A missing
// builder must never count as an empty, successfully loaded destination.
export const destinations=new Map();
export const routes=[{id:4,side:-1},{id:5,side:1}];

// Each future builder yields until its geometry, textures and collision
// structures are ready. Keep the fork resident as the shared return bank.
export function connection(id,{schedule,failed,destinations}){
  let job=null,bank=null,ready=false,across=false,fault=false;
  function discard(){
    job?.return();
    job=null;
    bank?.release();
    bank=null;
    ready=false;
  }
  function* prepare(){
    bank=destinations.get(id)();
    yield* bank.load();
    while(!bank.geometryReady||!bank.texturesReady||!bank.collidersReady)yield;
  }
  return {
    get region(){return across?id:3;},
    get ready(){return ready;},
    permits(d){return d<=39||ready;},
    destination(){return across?bank:null;},
    fog(d){
      const incoming=smooth((d-gate)/12);
      return ready?incoming*(1-smooth((d-43)/11)):incoming;
    },
    update(d){
      if(across&&d<=39){bank.activate(false);across=false;}
      if(d<gate-4){
        if(job||bank)discard();
        fault=false;
        return;
      }
      if(d>=gate&&!job&&!bank&&!fault&&destinations.has(id)){
        job=stream(prepare(),schedule,()=>{job=null;ready=true;},error=>{
          discard();fault=true;failed(error);
        });
      }
      if(ready&&!across&&d>=41){bank.activate(true);across=true;}
    }
  };
}

export function createRoutes(resources){
  const a=connection(4,resources),b=connection(5,resources);
  // Keep the chosen connection even if the destination extends across
  // the fork centreline. The return trip uses the same coordinate frame.
  const pick=z=>a.region===4?a:b.region===5?b:z<station?a:b;
  return {
    get region(){return a.region===4?4:b.region;},
    update(x,z){
      const d=rim-x,active=pick(z);
      a.update(active===a?d:0);
      b.update(active===b?d:0);
    },
    fog(x,z){return pick(z).fog(rim-x);},
    ground(level,x,z){
      if(rim-x>54)return pick(z).destination()?.ground(x,z)??-Infinity;
      return this.contains(x,z)?routeY(level):-Infinity;
    },
    contains(x,z,pad=0){
      const d=rim-x;
      if(d>54)return pick(z).destination()?.contains(x,z,pad)??false;
      if(d<0)return d>=-pad&&Math.abs(z-station)<=5-pad;
      return onRoad(d,z,pad)&&pick(z).permits(d);
    }
  };
}

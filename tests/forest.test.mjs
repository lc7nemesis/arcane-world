import test from 'node:test';
import assert from 'node:assert/strict';
import {forestDetail,groundSampler,plantClear} from '../modules/forest.js';

import {forestLayout,forestStart,forestEnd,libraryZ,forgeZ} from '../modules/forestLayout.js';

const previousCenter=z=>Math.sin(z*.02)*8;
const previousWidth=z=>52+Math.sin(z*.04)*6;
const forest=forestLayout(previousCenter,previousWidth);
const world={
  center:forest.road,forest,
  forgeClear:(x,z)=>Math.max(Math.abs(x-forest.forgeX),Math.abs(z-forgeZ)),
  hutReserve:(x,z,pad)=>forest.huts.some(h=>Math.abs(x-h.x)<h.d/2+1.3+pad&&Math.abs(z-h.z)<h.w/2+1.3+pad),
  hutSites:forest.huts
};

test('compress only the forest envelope and reconnect both ends to the global route',()=>{
  assert.equal(forestEnd-forestStart,200);
  for(let z=215;z<=415;z+=.5){
    const oldZ=215+2*(z-215);
    assert.equal(forest.width(z),previousWidth(oldZ)*.5);
    assert.ok(Math.abs(forest.axis(z)-previousCenter(215)-(previousCenter(oldZ)-previousCenter(215))*.5)<1e-10);
  }
  for(const z of [0,64,200,215,415,500,615])assert.equal(forest.road(z),previousCenter(z));
});

test('plant footprints stay clear of paths, buildings, doors and forest boundaries',()=>{
  for(let z=215;z<=415;z++)assert.equal(plantClear(forest.road(z)+5,z,.6,world),false);
  for(const [x,z] of [[forest.libraryX,libraryZ],[forest.forgeX,forgeZ],...forest.huts.map(h=>[h.x,h.z])]){
    for(let j=0;j<=10;j++){
      const u=x+(forest.road(z)-x)*j/10;
      assert.equal(plantClear(u,z,.6,world),false);
      assert.equal(forest.access(u,z),1);
    }
  }
  for(const z of [214,215,415,416,615])assert.equal(plantClear(10,z,.6,world),false);
  assert.equal(plantClear(forest.axis(228)+10,228,.6,world),true);
  assert.equal(plantClear(forest.axis(228)+forest.width(228),228,.6,world),false);
});

test('retain the full-sized plots and all seven huts without intersecting footprints',()=>{
  assert.equal(forest.huts.length,7);
  assert.equal(forest.huts.filter(h=>h.ruin).length,3);
  const plots=[...forest.huts,{x:forest.libraryX,z:libraryZ,w:35,d:35},{x:forest.forgeX,z:forgeZ,w:36,d:36}];
  plots.forEach((a,i)=>{
    for(const b of plots.slice(i+1)){
      assert.ok(Math.abs(a.x-b.x)>(a.d+b.d)/2+1||Math.abs(a.z-b.z)>(a.w+b.w)/2+1);
    }
  });
});

test('plants follow both triangles on a curved strip and meet at patch boundaries',()=>{
  const patches=Array.from({length:8},(_,i)=>({geometry:{attributes:{position:{
    getY:k=>(i*20+k%21)*Math.floor(k/21)
  }}}}));
  const sample=groundSampler(patches,215,z=>2*(z-215));
  // Grid cell with corner heights 80,81,160,162.
  assert.equal(sample(3,216.25),100.25);
  assert.equal(sample(5,216.75),141.25);
  assert.equal(sample(3,216.5),120);
  assert.equal(sample(50,240),2000);
});

test('LOD swaps shared buffers, removes twigs and uses hysteresis',()=>{
  const geometry=[{},{}];
  const mesh={geometry:geometry[0],count:81,userData:{forest:{
    geometry,full:81,reduced:45,far:false,enter:29**2,exit:33**2
  }}};
  assert.equal(forestDetail(mesh,31**2),false);
  assert.equal(forestDetail(mesh,34**2),true);
  assert.equal(mesh.geometry,geometry[1]);
  assert.equal(mesh.count,45);
  assert.equal(forestDetail(mesh,30**2),false);
  assert.equal(forestDetail(mesh,27**2),true);
  assert.equal(mesh.geometry,geometry[0]);
  assert.equal(mesh.count,81);
});

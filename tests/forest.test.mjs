import test from 'node:test';
import assert from 'node:assert/strict';
import {forestDetail,groundSampler,plantClear} from '../modules/forest.js';

const world={
  center:()=>0,forgeClear:(x,z)=>Math.max(Math.abs(x-27),Math.abs(z-570)),
  forgeX:()=>27,hutReserve:(x,z,pad)=>Math.abs(x+15)<4+pad&&Math.abs(z-267)<5+pad,
  hutSites:[{x:-15,z:267,side:-1}]
};

test('plant footprints stay clear of paths, buildings, access corridors and portal',()=>{
  for(const [x,z] of [[5,276],[-5,276],[10,425],[31,425],[10,570],[27,570],
    [-9,267],[-15,270],[8,215],[8,615]]){
    assert.equal(plantClear(x,z,.6,world),false);
  }
  for(const [x,z] of [[6,300],[-7,301],[8,267],[-10,275],[-8,425]]){
    assert.equal(plantClear(x,z,.6,world),true);
  }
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

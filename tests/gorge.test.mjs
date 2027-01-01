import test from 'node:test';
import assert from 'node:assert/strict';
import {cutBackdrop} from '../modules/bridge.js';
import {bridgeFloor,deckY,nearBank,farBank} from '../modules/passage.js';

test('the deck alone provides support across the entire gorge',()=>{
  for(let z=nearBank+.125;z<farBank;z+=.25){
    for(const x of [-3,-2,0,2,3])assert.equal(bridgeFloor(4,x,z),deckY(4,z));
    for(const x of [-120,-3.01,3.01,120])assert.equal(bridgeFloor(4,x,z),-Infinity);
  }
});

test('remove backdrop triangles spanning the gap even when all vertices lie outside',()=>{
  const vertices=[
    [20,8],[120,8],[70,20],
    [10,10],[15,8],[25,12],
    [110,10],[120,8],[125,12],
    [60,210],[70,215],[80,220]
  ];
  const geometry={
    attributes:{position:{getX:i=>vertices[i][0],getZ:i=>vertices[i][1]}},
    index:{array:vertices.map((_,i)=>i)},
    setIndex(array){this.index.array=array;}
  };
  cutBackdrop(geometry,{x:25,z:15},{x:110,z:15});
  assert.deepEqual(geometry.index.array,[3,4,5,6,7,8,9,10,11]);
});

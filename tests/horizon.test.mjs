import test from 'node:test';
import assert from 'node:assert/strict';
import {ridgeData} from '../modules/horizon.js';
import {worldEnd,plainWidth} from '../modules/passage.js';

test('three separate mountain ranges stay outside the village and span its horizon',()=>{
  const axis=12,noise=(x,y)=>.5+.48*Math.sin(x+y);
  const {positions:p,indices,air,colors}=ridgeData(axis,0,noise);
  assert.equal(p.length,colors.length);
  assert.equal(p.length,3*air.length);
  assert.ok(indices.length/3<10000);
  const count=air.length/3;
  let previous=worldEnd;
  for(let layer=0;layer<3;layer++){
    let near=Infinity,far=0,top=0;
    for(let i=count*layer;i<count*(layer+1);i++){
      const z=p[i*3+2];
      near=Math.min(near,z);far=Math.max(far,z);
      top=Math.max(top,p[i*3+1]);
      assert.ok(Number.isFinite(air[i]));
    }
    assert.ok(near>worldEnd+35&&top>15);
    assert.ok(far>previous);
    previous=far;
    assert.ok(p[3*count*layer]<axis-plainWidth);
    assert.ok(p[3*(count*(layer+1)-1)]>axis+plainWidth);
  }
  for(let i=0;i<indices.length;i+=3){
    const layer=Math.floor(indices[i]/count);
    assert.ok(layer<3);
    assert.equal(Math.floor(indices[i+1]/count),layer);
    assert.equal(Math.floor(indices[i+2]/count),layer);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {clearFoundation,templeSolid,atTemple} from '../modules/temple.js';
import {station} from '../modules/sentinel.js';
import {insidePlain,plainWidth,templeEdge,templeBase,plainY} from '../modules/passage.js';
import {ruinLayout,hitsRuins} from '../modules/plainRuins.js';

test('the left pavement meets the Origin threshold at grade between both columns',()=>{
  const sites=ruinLayout(seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  assert.equal(templeEdge,plainWidth/2);
  for(const offset of [-1.5,0,1.5]){
    const z=station+offset;
    for(let x=6;x<=templeEdge-.5;x+=.125){
      assert.ok(insidePlain(x,z,.34));
      assert.ok(!templeSolid(x,z,.34));
      assert.ok(!hitsRuins(sites,x,z,.34));
    }
    assert.ok(atTemple(templeEdge-.5,z));
    assert.equal(plainY(2,templeEdge,z),templeBase(2));
  }
  for(const side of [-1,1]){
    const z=station+side*3.1;
    assert.ok(templeSolid(templeEdge-.4,z,.34));
    assert.ok(!atTemple(templeEdge-.4,z));
  }
  assert.ok(templeSolid(templeEdge,station,.34));
  assert.ok(!atTemple(-templeEdge,station));
  assert.ok(!insidePlain(templeEdge+.01,station));
});

test('coarse background cannot pierce the approach, even across a spanning triangle',()=>{
  const x=[-12,12,0,40,42,41],z=[11,11,-33,0,0,3],y=[6,5,1,6,5,4];
  const position={getX:i=>x[i],getZ:i=>z[i],getY:i=>y[i],setY:(i,v)=>{y[i]=v}};
  const geometry={attributes:{position},index:{array:[0,1,2,3,4,5]},computeVertexNormals(){}};
  clearFoundation({geometry,position:{y:-4}},{x:0,y:0,z:0});
  assert.deepEqual(y,[3,3,1,6,5,4]);
});

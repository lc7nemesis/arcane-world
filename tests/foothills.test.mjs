import {rim,routeY,inner,outer,split} from '../modules/routes.js';
import {station} from '../modules/sentinel.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {foothillData} from '../modules/foothills.js';
import {ridgeData} from '../modules/horizon.js';
import {plainY,farBank,worldEnd,plainWidth} from '../modules/passage.js';

const axis=3,level=1,noise=(x,y)=>.5+.5*Math.sin(x*3+y);
const {positions}=ridgeData(axis,level,noise);
const toe=[];
for(let i=0;i<positions.length/3;i+=27)toe.push(positions.slice(i,i+3));
const tiles=[0,1].map(tile=>{
  const x=k=>axis+(k%41-20)*2.5,z=k=>farBank+tile*25+Math.floor(k/41)*2.5;
  return {attributes:{
    position:{getX:x,getZ:z,getY:k=>plainY(level,x(k)-axis,z(k))},
    color:{getX:()=>.83},uv:{getX:x,getY:z}
  }};
});
const {positions:p,indices,seam,stride,blend,landCount}=foothillData(tiles,toe,{axis,level,noise});

test('all three village edges and the mountain toe share exact seam positions',()=>{
  assert.equal(seam.length,81);
  for(const [i] of seam){
    const [x,y,z]=p.slice(3*i,3*i+3);
    assert.equal(y,plainY(level,x-axis,z));
    assert.equal(blend[i],0);
    assert.ok(Math.abs(x-axis)===plainWidth/2||z===worldEnd);
  }
  const start=(toe.length-stride)/2;
  assert.deepEqual(p.slice(-stride*3),toe.slice(start,start+stride).flat());
});

test('foothills are continuous and consistently wound outside the playable area',()=>{
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.slice(i,i+3).map(k=>3*k);
    const area=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]);
    assert.ok(area>0);
    assert.ok([a,b,c].every(k=>p[k+2]>=worldEnd)||
      [a,b,c].every(k=>Math.abs(p[k]-axis)>=plainWidth/2));
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=Math.min(u,v)+','+Math.max(u,v);
      edges.set(key,(edges.get(key)||0)+1);
    }
  }
  assert.ok([...edges.values()].every(n=>n<=2));
  assert.equal([...edges.values()].filter(n=>n===1).length,80+80+40+2*(20+14));
});

test('the existing side apron supports the entire temple without a second terrain mesh',()=>{
  const threshold=plainY(level,50,farBank+20);
  const rows=new Set();
  for(let i=0;i<p.length;i+=3){
    const x=p[i]-axis,z=p[i+2];
    if(x<=50||x>80||Math.abs(z-farBank-20)>12.5)continue;
    assert.equal(p[i+1],threshold-.02);
    if(x===80)rows.add(z);
  }
  assert.equal(rows.size,11);
});

test('both road strips remain at the threshold level and follow the physical fork',()=>{
  const path=indices.slice(landCount);
  assert.ok(path.length>0);
  const ends=new Set();
  for(let i=0;i<path.length;i+=3){
    let d=0,z=0;
    for(const k of path.slice(i,i+3)){
      assert.ok(Math.abs(p[k*3+1]-routeY(level))<1e-6);
      const depth=rim-(p[k*3]-axis),offset=p[k*3+2]-station;
      d+=depth/3;
      z+=offset/3;
      if(depth===24)ends.add(Math.sign(offset));
    }
    assert.ok(Math.abs(z)<=outer(d)+1e-6);
    if(d>split)assert.ok(Math.abs(z)>=inner(d)-1e-6);
  }
  assert.deepEqual([...ends].sort(),[-1,1]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {roadYaw} from '../modules/monuments.js';

function faces(x,z,road,dx,dz){
  const angle=roadYaw(x,z,road);
  const length=Math.hypot(dx,dz);
  assert.ok(Math.abs(Math.sin(angle)-dx/length)<1e-10);
  assert.ok(Math.abs(Math.cos(angle)-dz/length)<1e-10);
}

test('project onto the segment interior even when an unrelated endpoint is closer than either vertex',()=>{
  const road=[{x:-20,z:0},{x:20,z:0},{x:0,z:6}];
  faces(0,2,road,0,-2);
  faces(0,-3,road,0,3);
});

test('local +Z faces the closest arm of a bend on either side',()=>{
  const road=[{x:0,z:0},{x:0,z:10},{x:10,z:10}];
  faces(-1,5,road,1,0);
  faces(1,5,road,-1,0);
  faces(5,9,road,0,1);
  faces(5,12,road,0,-1);
});

test('clamp at endpoints and ignore height and zero-length intervals',()=>{
  faces(5,1,[{x:1,z:2},{x:1,z:2},{x:4,z:5}],-2,2);
  faces(6,6,[{x:1,y:3,z:2},{x:4,y:55,z:5}],-2,-1);
});

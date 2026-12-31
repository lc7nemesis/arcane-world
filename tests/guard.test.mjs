import test from 'node:test';
import assert from 'node:assert/strict';
import { createActions } from '../modules/actions.js';
import { guardInfluence } from '../modules/guard.js';

for(const fps of [20,30,60]){
  const tick=(actions,seconds)=>{
    const p={y:0};
    for(let i=0;i<Math.round(seconds*fps);i++)actions.update(1/fps,p,0);
  };

  test('guard engages, renews and eases out after five seconds at '+fps+' Hz',()=>{
    const a=createActions();
    tick(a,1);
    assert.equal(a.guard,0);
    assert.ok(a.attack());
    tick(a,1);
    assert.equal(a.guard,1);
    tick(a,3);
    assert.ok(a.attack());
    tick(a,5);
    assert.ok(a.guard>.99999);
    tick(a,.2);
    assert.ok(a.guard>0 && a.guard<1);
    tick(a,.3);
    assert.equal(a.guard,0);
  });

  test('expiry waits for landing at '+fps+' Hz',()=>{
    const a=createActions();
    a.attack();
    tick(a,4.7);
    assert.ok(a.jump());
    tick(a,.5);
    assert.equal(a.mode,'air');
    assert.equal(a.guard,1);
    assert.equal(guardInfluence(a),0);
    tick(a,1.1);
    assert.equal(a.mode,'ready');
    assert.equal(a.guard,0);
  });
}

test('buffered strikes renew guard at execution and leave contact unblended',()=>{
  const a=createActions();
  a.attack();
  for(let frame=0;frame<500;frame++){
    if(frame===30)assert.ok(a.attack());
    a.update(.01,{y:0},0);
    if(a.impact)assert.equal(guardInfluence(a),0);
  }
  assert.equal(a.strike,1);
  for(let i=0;i<30;i++)a.update(.01,{y:0},0);
  assert.equal(a.guard,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createActions } from '../modules/actions.js';

for(const fps of [20,30,60]){
  test('jump follows landing height and blocks repeats at '+fps+' Hz',()=>{
    const actions=createActions(), p={y:2};
    assert.ok(actions.jump());
    let peak=p.y;
    for(let frame=0;frame<2*fps;frame++){
      actions.update(1/fps,p,frame<fps/2?2:1);
      peak=Math.max(peak,p.y);
      if(actions.mode==='ready')break;
      assert.equal(actions.jump(),false);
      assert.equal(actions.attack(),false);
    }
    assert.ok(peak>3.27 && peak<3.31);
    assert.equal(p.y,1);
    assert.ok(actions.jump());
  });

  test('one buffered strike and one contact per attack at '+fps+' Hz',()=>{
    const actions=createActions(), p={y:0}, contacts=[];
    assert.ok(actions.attack());
    assert.equal(actions.attack(),false);
    assert.equal(actions.jump(),false);
    let buffered=0;
    for(let frame=0;frame<fps*4;frame++){
      actions.update(1/fps,p,0);
      if(actions.impact&&contacts.length<actions.sequence) contacts.push(actions.strike);
      if(actions.mode==='ready')break;
      if(buffered<4 && actions.progress>=.7 && buffered===actions.sequence-1){
        assert.ok(actions.attack());
        assert.equal(actions.attack(),false);
        buffered++;
      }
    }
    assert.deepEqual(contacts,[0,1,0,1,0]);
    assert.equal(actions.mode,'ready');
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {skinField} from '../modules/anatomy.js';
import {bestials} from '../modules/bestial.js';

function rig(length){
  const pair=()=>[{},{}];
  const arms=pair(),elbows=pair(),legs=pair(),knees=pair(),hips={};
  for(let i=0;i<2;i++){
    arms[i].parent={};
    legs[i].parent=hips;
    elbows[i].position={y:-length};
    knees[i].position={y:-.476};
  }
  return {arms,elbows,legs,knees,hips};
}

test('continuous skin weights on either side of each hinge for every limb length',()=>{
  for(const length of [.32,.353,.341,...bestials.map(a=>a.upper)]){
    const r=rig(length),fields=skinField(r);
    for(let i=0;i<2;i++){
      for(const [parent,child] of [[r.arms[i],r.elbows[i]],[r.legs[i],r.knees[i]]]){
        let last=0;
        for(let step=100;step>=-100;step--){
          const y=step/1000;
          const [distal,w]=fields.get(parent)(child.position.y+y);
          const [proximal,v]=fields.get(child)(y);
          assert.equal(distal,child);
          assert.equal(proximal,parent);
          assert.ok(w>=last&&w<=1&&Math.abs(w+v-1)<1e-6);
          last=w;
        }
        assert.equal(last,1);
        assert.equal(fields.get(child)(-.25)[1],0);
        assert.equal(fields.get(parent)(0)[0],parent.parent);
      }
    }
  }
});

test('ethereal torso interpolates adjacent spinal joints without changing hierarchy',()=>{
  const r=rig(.341);
  const chain=['pelvis','lumbar','abdomen','thorax','neck'];
  r.anatomy={incorporeal:true};
  r.player={getObjectByName:name=>name};
  const field=skinField(r).get(r.hips);
  let last=0;
  for(let i=-120;i<=770;i++){
    const [b,w,a]=field(i/1000);
    const t=chain.indexOf(a)+w;
    assert.equal(chain.indexOf(b),chain.indexOf(a)+1);
    assert.ok(t>=last&&t-last<.02);
    last=t;
  }
  assert.equal(last,4);
});

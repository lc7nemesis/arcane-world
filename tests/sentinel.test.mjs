import test from 'node:test';
import assert from 'node:assert/strict';
import {station,radius,hitsSentinel} from '../modules/sentinel.js';
import {farBank} from '../modules/passage.js';

test('the pedestal is centered twenty metres past the deck and can be circled',()=>{
  assert.equal(station,farBank+20);
  for(let z=farBank;z<station-radius-.34;z+=.25)assert.ok(!hitsSentinel(0,z,.34));
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    for(const pad of [.23,.34]){
      for(const margin of [-.02,.02]){
        const r=radius+pad+margin;
        assert.equal(hitsSentinel(r*Math.sin(a),station+r*Math.cos(a),pad),margin<0);
      }
    }
  }
});

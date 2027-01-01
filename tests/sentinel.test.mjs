import test from 'node:test';
import assert from 'node:assert/strict';
import {station,radius,hitsSentinel,groupPaving} from '../modules/sentinel.js';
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

test('the ten-metre crosswalk spans both edges without duplicating the entrance cells',()=>{
  const array=[],groups=[];
  for(let j=0;j<10;j++)for(let i=0;i<40;i++){
    const a=j*41+i,b=a+41;
    array.push(a,b,a+1,b,b+1,a+1);
  }
  const g={
    attributes:{
      uv:{getX:i=>(i%41-20)*2.5/8},
      position:{getZ:i=>farBank+Math.floor(i/41)*2.5}
    },
    index:{array},
    setIndex(indices){this.index.array=indices;},
    addGroup(start,count,material){groups.push([start,count,material]);}
  };
  groupPaving(g);
  const paved=new Set();
  for(let i=groups[1][0];i<g.index.array.length;i+=6)paved.add(g.index.array[i]);
  assert.equal(g.index.array.length,array.length);
  assert.equal(paved.size,40*4+4*6);
  for(let j=0;j<10;j++)for(let i=0;i<40;i++){
    assert.equal(paved.has(j*41+i),j>=6||(i>=18&&i<22));
  }
});

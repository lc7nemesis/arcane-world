import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,wardrobeFor} from '../modules/wardrobe.js';
import {showcase} from '../modules/showcase.js';

const ids=slot=>catalog.filter(m=>m.slot===slot).map(m=>m.id);

test('45 unique cosmetic recipes with independent slots',()=>{
  assert.equal(new Set(catalog.map(m=>m.id)).size,45);
  assert.deepEqual([0,1,2,3].map(w=>catalog.filter(m=>m.weight===w).length),[12,5,5,5]);
  assert.equal(ids('helmet').length,12);
  assert.equal(ids('cape').length,6);
  for(const body of ids('body'))
    for(const helmet of [undefined,...ids('helmet')])
      for(const cape of [undefined,...ids('cape')]){
        const slots=wardrobeFor({wardrobe:{body,helmet,cape}});
        assert.deepEqual([slots.body.id,slots.helmet?.id,slots.cape?.id],[body,helmet,cape]);
      }
});

test('cosmetics respect anatomy and slot constraints',()=>{
  const wardrobe={body:'linen',helmet:'great',cape:'silk'};
  for(const species of ['primordial','ethereal'])assert.equal(wardrobeFor({species,wardrobe}),null);
  assert.equal(wardrobeFor({conventionalGear:false,wardrobe}),null);
  assert.equal(wardrobeFor({}),null);
  assert.throws(()=>wardrobeFor({wardrobe:{helmet:'silk'}}),RangeError);
  assert.throws(()=>wardrobeFor({wardrobe:{body:'unknown'}}),RangeError);
});

test('showcase pairs each anatomy and leaves a central passage',()=>{
  const counts=new Map(),bodies=new Set(),helmets=new Set(),capes=new Set();
  for(const [i,{appearance,x,z}] of showcase.entries()){
    const key=appearance.kind??appearance.species;
    counts.set(key,(counts.get(key)??0)+1);
    if(appearance.species==='bestial'){
      assert.equal(appearance.wardrobe,undefined);
      assert.equal(wardrobeFor(appearance),null);
    }else{
      const {body,helmet,cape}=wardrobeFor(appearance);
      bodies.add(body.id);
      helmets.add(helmet.id);
      if(cape)capes.add(cape.id);
    }
    assert.ok(Math.abs(x)>1 && Math.abs(x)<4);
    for(const other of showcase.slice(0,i))assert.ok(Math.hypot(x-other.x,z-other.z)>2);
  }
  assert.deepEqual([...counts.values()],[2,2,2,2,2,2]);
  assert.deepEqual([bodies.size,helmets.size,capes.size],[4,4,2]);
});

test('Bestials reject every cosmetic slot while Humans and Titans keep the catalogue',()=>{
  for(const model of catalog){
    const wardrobe={[model.slot]:model.id};
    for(const {appearance} of showcase){
      const slots=wardrobeFor({...appearance,wardrobe});
      if(appearance.species==='bestial')assert.equal(slots,null);
      else assert.equal(slots[model.slot],model);
    }
  }
});

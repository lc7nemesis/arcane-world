import test from 'node:test';
import assert from 'node:assert/strict';
import {bindModifiers} from '../modules/modifiers.js';

test('modifiers hold independently and reset after pointer loss or interruptions',t=>{
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  t.after(()=>{delete globalThis.window;delete globalThis.document;});
  const buttons=['L1','R1','L2','R2'].map(value=>Object.assign(new EventTarget(),{
    value,setPointerCapture(id){this.captured=id;},
    setAttribute(name,v){this[name]=v;}
  }));
  const active=bindModifiers({querySelectorAll:()=>buttons});
  function send(index,type,pointerId=index){
    buttons[index].dispatchEvent(Object.assign(new Event(type),{pointerId,button:0}));
  }
  for(let i=0;i<4;i++)send(i,'pointerdown');
  assert.deepEqual([...active],['L1','R1','L2','R2']);
  send(0,'pointerdown',9);
  send(0,'pointerup');
  send(1,'pointercancel');
  send(2,'lostpointercapture');
  assert.deepEqual([...active],['L1','R2']);
  assert.equal(buttons[0]['aria-pressed'],'true');
  send(0,'pointerup',9);
  assert.equal(buttons[0]['aria-pressed'],'false');
  window.dispatchEvent(new Event('blur'));
  assert.equal(active.size,0);
  send(3,'pointerdown');
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(active.size,0);
});

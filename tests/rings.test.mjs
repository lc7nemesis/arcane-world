import test from 'node:test';
import assert from 'node:assert/strict';
import {bindRingControls} from '../modules/rings.js';

function controls(t,preview=false){
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  t.after(()=>{delete globalThis.window;delete globalThis.document;});
  const buttons=Array.from({length:5},(_,i)=>Object.assign(new EventTarget(),{
    value:String(i+1),setPointerCapture(id){this.pointer=id;},
    setAttribute(name,value){this[name]=value;}
  }));
  const panel=Object.assign(new EventTarget(),{querySelectorAll:()=>buttons});
  const modifiers=new Set(),events=[];
  panel.addEventListener('ringcommand',event=>events.push(event.detail));
  const sync=bindRingControls(panel,modifiers,preview);
  function send(slot,type='pointerdown',pointerId=slot){
    buttons[slot-1].dispatchEvent(Object.assign(new Event(type),{button:0,pointerId}));
  }
  return {buttons,sync,events,send,modifiers};
}

test('preview is touchable without ownership or commands',t=>{
  const {buttons,sync,events,send}=controls(t,true);
  const owned=new Set();
  sync(owned);
  buttons.forEach((button,i)=>{
    assert.equal(button.hidden,false);
    send(i+1);
    assert.equal(button['aria-pressed'],'true');
  });
  window.dispatchEvent(new Event('blur'));
  assert.ok(buttons.every(b=>b['aria-pressed']==='false'));
  assert.equal(owned.size,0);
  assert.deepEqual(events,[]);
});

test('the five ring commands per slot snapshot exactly one modifier at press',t=>{
  const {sync,modifiers,send,events}=controls(t);
  sync(new Set([1,2,3,4,5]));
  const expected=[];
  for(const [i,key] of [null,'L1','L2','R1','R2'].entries()){
    if(key)modifiers.add(key);
    for(let ring=1;ring<=5;ring++){
      send(ring);
      expected.push({ring,power:i+1});
    }
    modifiers.clear();
    for(let ring=1;ring<=5;ring++)send(ring,'pointerup');
  }
  modifiers.add('L1');
  modifiers.add('R2');
  send(2);
  assert.deepEqual(events,expected);
});

test('hidden slots, duplicate touches, cancellation and loss of ownership',t=>{
  const {sync,send,events,buttons}=controls(t);
  sync(new Set([2,4]));
  assert.deepEqual(buttons.map(b=>b.hidden),[true,false,true,false,true]);
  send(1);
  send(2);
  send(2,'pointerdown',8);
  send(2,'pointercancel');
  assert.equal(buttons[1]['aria-pressed'],'true');
  send(2,'lostpointercapture',8);
  assert.equal(buttons[1]['aria-pressed'],'false');
  send(4);
  sync(new Set([2]));
  assert.equal(buttons[3]['aria-pressed'],'false');
  assert.deepEqual(events,[{ring:2,power:1},{ring:4,power:1}]);
});

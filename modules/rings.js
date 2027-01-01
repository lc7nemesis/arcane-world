// Slot numbers are stable even when only a subset of rings is owned.
const powers=new Map([['L1',2],['L2',3],['R1',4],['R2',5]]);
export function bindRingControls(panel,modifiers,preview=false){
  const slots=Array.from(panel.querySelectorAll('button'),button=>{
    const ring=Number(button.value);
    const touches=new Set();
    let owned=false;
    function reset(){
      touches.clear();
      button.setAttribute('aria-pressed','false');
    }
    function release(event){
      if(touches.delete(event.pointerId)&&!touches.size)reset();
    }
    function command(){
      if(!owned||modifiers.size>1)return;
      const power=modifiers.size?powers.get(modifiers.values().next().value):1;
      if(power)panel.dispatchEvent(new CustomEvent('ringcommand',{bubbles:true,detail:{ring,power}}));
    }
    button.addEventListener('pointerdown',event=>{
      if(button.hidden||event.button!==0)return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touches.add(event.pointerId);
      button.setAttribute('aria-pressed','true');
      if(touches.size===1)command();
    });
    button.addEventListener('click',event=>{
      if(event.detail===0)command();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      button.addEventListener(type,release);
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    return rings=>{
      owned=!preview&&rings.has(ring);
      button.hidden=!preview&&!owned;
      if(button.hidden)reset();
    };
  });
  // Refresh only on ownership changes, never in the render loop.
  return rings=>{for(const sync of slots)sync(rings);};
}

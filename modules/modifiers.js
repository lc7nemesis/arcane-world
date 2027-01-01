// Track pointers, not just buttons: two fingers may hold the same control.
export function bindModifiers(panel){
  const pressed=new Set();
  for(const button of panel.querySelectorAll('button')){
    const pointers=new Set(),key=button.value;
    function sync(){
      if(pointers.size)pressed.add(key);
      else pressed.delete(key);
      button.setAttribute('aria-pressed',String(pressed.has(key)));
    }
    function release(event){
      if(pointers.delete(event.pointerId))sync();
    }
    function reset(){
      pointers.clear();
      sync();
    }
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.add(event.pointerId);
      sync();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      button.addEventListener(type,release);
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    reset();
  }
  return pressed;
}

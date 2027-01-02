import {attributeKeys,reserveKeys} from './reserves.js';

const labels={life:'VIDA',strength:'FORÇA',defense:'DEFESA',power:'PODER'};

export function createHUD(attributes){
  const profile=document.querySelector('#profile');
  const values=new Map();
  for(const key of attributeKeys){
    const row=document.createElement('div');
    row.dataset.attribute=key;
    const name=document.createElement('dt'),value=document.createElement('dd');
    name.textContent=labels[key];
    row.append(name,value);
    profile.querySelector('dl').append(row);
    values.set(key,value);
  }
  document.querySelector('#player-info').onclick=()=>profile.showModal();
  profile.onkeydown=event=>event.stopPropagation();
  const panel=document.querySelector('#reserves');
  const tracks=new Map();
  for(const key of reserveKeys){
    const label=labels[key];
    const row=document.createElement('div');
    row.className='reserve';
    row.dataset.reserve=key;
    row.textContent=label;
    const track=document.createElement('div');
    track.className='reserve-track';
    track.setAttribute('role','meter');
    track.setAttribute('aria-label',label);
    track.setAttribute('aria-valuemin','0');
    track.setAttribute('aria-valuemax','100');
    track.append(document.createElement('span'));
    row.append(track);
    panel.append(row);
    tracks.set(key,track);
  }
  attributes.subscribe((key,value,percent)=>{
    values.get(key).textContent=value;
    if(percent===undefined)return;
    const track=tracks.get(key);
    track.style.setProperty('--fraction',percent/100);
    track.setAttribute('aria-valuenow',percent);
    track.firstElementChild.textContent=Math.round(percent)+'%';
  });
  let visible=false;
  function setCombat(active){
    if(visible===active)return;
    visible=active;
    panel.classList.toggle('in-combat',active);
  }

  const notification=document.querySelector('#notification');
  let timer;
  function notify(text){
    notification.textContent=text;
    clearTimeout(timer);
    timer=setTimeout(()=>notification.textContent='',2500);
  }
  return {setCombat,notify};
}

// One snapshot at spawn, using the actual model and the existing WebGL context.
export function renderPortrait(T,renderer,player){
  const canvas=document.querySelector('#player-info canvas');
  const studio=new T.Scene();
  studio.background=new T.Color(0x263945);
  const key=new T.DirectionalLight(0xffe6c3,2.4);
  key.position.set(2,3,4);
  const rim=new T.DirectionalLight(0xb9dfff,3);
  rim.position.set(-2,2,-2);
  const parent=player.parent;
  studio.add(key,rim,new T.HemisphereLight(0xfffaff,0xb8a595,1.6));
  const lens=new T.OrthographicCamera(-.32,.32,.32,-.32,.05,5);
  lens.position.set(.48,2.14,2);
  lens.lookAt(0,2.04,0);
  const viewport=renderer.getViewport(new T.Vector4());
  const size=Math.min(canvas.width,renderer.domElement.width,renderer.domElement.height);
  const span=size/renderer.getPixelRatio();
  renderer.setViewport(0,0,span,span);
  try{
    studio.add(player);
    renderer.render(studio,lens);
    canvas.getContext('2d').drawImage(renderer.domElement,0,renderer.domElement.height-size,
      size,size,0,0,canvas.width,canvas.height);
  }finally{
    parent.add(player);
    renderer.setViewport(viewport);
  }
}

import {reserveKeys} from './reserves.js';

const labels={life:'VIDA',strength:'FORÇA',defense:'DEFESA',power:'PODER'};

export function createHUD(){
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
  function renderReserve(key,percent){
    const track=tracks.get(key);
    track.style.setProperty('--fraction',percent/100);
    track.setAttribute('aria-valuenow',percent);
    track.firstElementChild.textContent=Math.round(percent)+'%';
  }

  const notification=document.querySelector('#notification');
  let timer;
  function notify(text){
    notification.textContent=text;
    clearTimeout(timer);
    timer=setTimeout(()=>notification.textContent='',2500);
  }
  return {renderReserve,notify};
}

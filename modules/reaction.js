// Restore before locomotion, then advance after the base pose. A new hit
// interpolates from the current offsets instead of stacking impulses.
const ease=t=>t*t*(3-2*t);
export const balanceDuration=force=>.46+.14*Math.min(1.45,force);

export function createReaction(rig){
  const {player,hips,head,arms,elbows,legs,knees,feet}=rig;
  const channels=[];
  function channel(object,key){
    const c={object,key,base:0,value:0,start:0,goal:0};
    channels.push(c);
    return c;
  }
  const joint=node=>['x','y','z'].map(key=>channel(node.rotation,key));
  const spine=['lumbar','abdomen','thorax','neck'].map(name=>joint(player.getObjectByName(name)));
  const skull=joint(head),shoulder=arms.map(joint),forearm=elbows.map(joint);
  const lowerStart=channels.length;
  const thigh=legs.map(joint),knee=knees.map(joint),ankle=feet.map(joint);
  const shift=['x','y','z'].map(key=>channel(hips.position,key));
  let vulnerable=false;
  let elapsed=0,duration=0,peak=0,applied=false,dx=0,dz=0;
  function receive(event){
    react(event);
    if(event.technique==='repulsion'){
      const frame=player.parent.rotation.y,{x,z}=event.direction;
      // Repulsion already supplies travel. Scale that single impulse.
      const travel=vulnerable?Math.min(2.35,event.displacement*1.23):event.displacement;
      dx=travel*(x*Math.cos(frame)-z*Math.sin(frame));
      dz=travel*(z*Math.cos(frame)+x*Math.sin(frame));
      peak=Math.max(peak,.28);
      duration=Math.max(duration,.47);
    }
  }
  function react(event){
    const {strike,region,direction,type,intensity}=event;
    if(event.outcome==='block'||event.outcome==='break'){
      const broken=event.outcome==='break';
      const force=intensity*(broken?1:.38);
      hit(0,broken?'Tronco':region,direction.x,direction.y,direction.z,'contusão',force);
      duration=broken?.88:.26;
      peak=broken?.155:.065;
      spine[2][0].goal-=.13*force;
      for(let i=0;i<2;i++){
        if(broken||event.defender==='arms'||i===1){
          shoulder[i][2].goal+=(i?1:-1)*(broken?.62:.09)*force;
          forearm[i][0].goal+=(broken?.61:-.22)*force;
        }
        if(broken){
          thigh[i][0].goal-=.15*force;
          knee[i][0].goal+=.30*force;
          ankle[i][0].goal-=.15*force;
        }
      }
      if(broken)shift[1].goal-=.055*force;
      return;
    }
    hit(event.kick?2:event.modifier?0:strike,region,direction.x,direction.y,direction.z,type,intensity,
      event.outcome==='direct'&&event.guardBroken?event:null);
  }
  function hit(strike,region,x,y,z,type='contusão',power,exposed=null){
    // World sweep -> map coordinates -> actor's anatomical axes.
    const frame=player.parent.rotation.y;
    const length=Math.hypot(x,y,z)||1;
    const mx=(x*Math.cos(frame)-z*Math.sin(frame))/length;
    const mz=(z*Math.cos(frame)+x*Math.sin(frame))/length;
    const yaw=player.rotation.y;
    const side=mx*Math.cos(yaw)-mz*Math.sin(yaw);
    const front=mz*Math.cos(yaw)+mx*Math.sin(yaw);
    const kick=type==='contusão'&&strike>=2,force=power??(kick?1.32:1);
    const cut=type==='corte',thrust=type==='perfuração';
    const cranial=region==='Cabeça',arm=region.startsWith('Braço'),leg=region.startsWith('Perna');
    const i=region.includes('esquerd')?1:0,sign=i?1:-1;
    for(const c of channels){c.start=c.value;c.goal=0;}
    vulnerable=!!exposed;
    if(exposed){
      const abdomen=exposed.bone==='abdomen'||exposed.bone==='pelvis';
      const f=Math.min(1.45,force),vertical=y/length;
      elapsed=0;
      duration=balanceDuration(f);
      peak=thrust?.105:cut?.142:.124;

      // A thrust drives through the centre, a cut carries the torso around
      // the contact, and a blunt blow compresses the supporting leg.
      const travel=f*(thrust?.34:cut?.21:kick?.32:.275)*(arm?.67:leg?.8:1);
      dx=mx*travel;
      dz=mz*travel;
      const load=f*(arm?.52:leg?.65:cranial?.72:1);
      const pitch=load*(abdomen?.41-.07*front:
        (thrust?.39:.32)*front-.16*vertical);
      const twist=load*((cut?.49:thrust?.16:.29)*side-
        (arm?.24*sign:cut?.15:.065)*front);
      const roll=load*((cut?-.32:-.24)*side+(leg?.21*sign:0));
      for(let j=0;j<3;j++){
        const weight=j===0?.18:j===1?.32:.5;
        spine[j][0].goal=pitch*(abdomen?(j===1?.55:.225):weight);
        spine[j][1].goal=twist*weight;
        spine[j][2].goal=roll*weight;
      }
      // Split cervical deflection between the neck and skull. The chin
      // follows the chest on a low hit instead of extending the neck.
      const neck=f*(cranial?1:abdomen?.34:.23);
      for(let j=0;j<2;j++){
        const node=j?skull:spine[3];
        node[0].goal=neck*(abdomen?.17:.208*front-.153*vertical);
        node[1].goal=neck*(cut?.245:.19)*side;
        node[2].goal=-neck*.185*side;
        const struck=arm&&j===i;
        const flank=j?1:-1;
        shoulder[j][0].goal=f*(struck?-.54*front-.17*vertical:-.11*front);
        shoulder[j][2].goal=f*(struck?.34*side+.25*sign:.115*flank+.09*side);
        forearm[j][0].goal=f*(struck?.39+.13*vertical:.14);
        const bend=f*(leg?(j===i?.56:.31):abdomen?.29:thrust?.17:cut?.19:.235);
        thigh[j][0].goal=-.52*bend;
        knee[j][0].goal=bend;
        ankle[j][0].goal=-.48*bend;
      }
      shift[0].goal=f*(.048*side-(leg?.067*sign:0));
      shift[1].goal=-f*(leg?.113:abdomen?.073:.039);
      shift[2].goal=f*.052*front;
      return;
    }
    elapsed=0;duration=kick?.54:.41;peak=kick?.118:.09;
    // Cuts lead with rotation. Thrusts drive the torso back along the shaft.
    if(power!==undefined){
      duration=(cut?.39:thrust?.36:.32)+.105*force;
      peak=(thrust?.06:cut?.072:.09)*Math.sqrt(force);
    }
    const push=power===undefined?(kick?.094:.052):force*(thrust?.079:cut?.042:kick?.071:.052);
    const recoil=push*(arm?.65:1);
    dx=mx*recoil;dz=mz*recoil;
    const lean=force*(arm?.45:leg?.55:cranial?.65:1);
    const pitch=lean*(thrust?1.24:1)*(.17*front-.09*y/length);
    const twist=lean*(cut?1.55:thrust?.52:1)*(.19*side+(arm?-.12*sign*front:0));
    const roll=lean*(cut?1.29:1)*(-.16*side+(leg?sign*.13:0));
    for(let j=0;j<3;j++){
      const weight=j===0?.24:j===1?.34:.42;
      spine[j][0].goal=pitch*weight;
      spine[j][1].goal=twist*weight;
      spine[j][2].goal=roll*weight;
    }
    const neck=force*(cranial?1:.18);
    for(let j=0;j<2;j++){
      const node=j?skull:spine[3];
      node[0].goal=neck*(.13*front-.105*y/length);
      node[1].goal=neck*.16*side;
      node[2].goal=-neck*.115*side;
    }
    if(arm){
      shoulder[i][0].goal=-force*.32*front;
      shoulder[i][2].goal=force*(.19*side+.14*sign);
      forearm[i][0].goal=-force*(.24+.12*y/length);
    }
    shift[0].goal=force*(.024*side-(leg?.035*sign:0));
    shift[1].goal=-force*(leg?.042:.01);
    shift[2].goal=.026*front*force;
    for(let j=0;j<2;j++){
      const bend=force*(leg?(j===i?.39:.24):.105);
      thigh[j][0].goal=-bend*.5;
      knee[j][0].goal=bend;
      ankle[j][0].goal=-bend*.5;
    }
  }
  function restore(){
    if(!applied)return;
    for(const c of channels)c.object[c.key]=c.base;
    applied=false;
  }
  function advance(dt,tryStep){
    if(elapsed>=duration)return;
    const before=ease(Math.min(1,elapsed/peak));
    elapsed=Math.min(duration,elapsed+dt);
    const rise=ease(Math.min(1,elapsed/peak));
    const fade=elapsed<=peak?1:1-ease((elapsed-peak)/(duration-peak));
    const travel=rise-before;
    if(travel>0&&tryStep){
      const p=player.position;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*travel/.065));
      for(let i=0;i<steps;i++){
        if(!tryStep(player,p.x+dx*travel/steps,p.z+dz*travel/steps)){
          dx=dz=0;break;
        }
      }
    }
    // The upper body recoils first. Knees absorb the weight shortly
    // afterwards and support the return to the current animated pose.
    const settle=peak+.072;
    const sink=vulnerable?ease(Math.min(1,elapsed/settle)):rise;
    const support=vulnerable&&elapsed>settle?1-ease((elapsed-settle)/(duration-settle)):1;
    for(let i=0;i<channels.length;i++){
      const c=channels[i],lower=vulnerable&&i>=lowerStart;
      const u=lower?sink:rise;
      c.base=c.object[c.key];
      c.value=(c.start*(1-u)+c.goal*u)*(lower?support:fade);
      c.object[c.key]=c.base+c.value;
    }
    applied=elapsed<duration;
  }
  return {receive,hit,restore,advance,get active(){return elapsed<duration;}};
}

import {phase,phaseTime,thrust} from './arcade.js';
import {balanceDuration} from './reaction.js';
import { alternative } from './alternatives.js';
import { createGuard } from './guard.js';
import { ATTACK, DEFENSE, equipment, unarmed } from './equipment.js';

// Physical right is local -X for a character looking along +Z.
const gravity = 21;
const impulse = 7.4;
const anticipation = .1;
const recovery = .19;

export function createActions(initialGrip=[],anatomy=null) {
  const incorporeal=anatomy?.incorporeal===true;
  const canEquip=anatomy?.conventionalGear!==false;
  let fist=0,foot=0,height=0,reverse=false, queued = false, elapsed = 0, velocity = 0;
  let broken=false,imbalance=0,interrupted=false,recoveryLength=0;
  let stop=0,respite=0,pressure=0,quiet=0;
  const guard = createGuard();
  // Ownership, handling progress and completed grip have separate lifetimes.
  const possessions=new Map();
  let wielded=false, shieldHeld=false;
  const state = {
    incorporeal,canEquip,ranges:anatomy?.ranges,
    stature:anatomy?.stature??2.3,lowerAim:anatomy?.species==="titan"?1:0,
    aimHeight(other){
      if(anatomy?.species==="titan")state.lowerAim=Math.min(1,Math.max(0,(state.stature-(other?.stature??2.3))/1.2));
    },
    get staggered(){return broken||imbalance>0;},
    set staggered(value){broken=value;},
    block:0,momentum:0,confirmed:false,chain:false,flair:0,
    freeze(seconds){stop=Math.max(stop,seconds);},
    localTime(dt){
      const held=Math.min(dt,stop);
      stop-=held;
      return dt-held;
    },
    get buffered(){return !!queued;},
    get canChain(){return state.mode==='attack'&&!interrupted&&!queued&&
      state.duration-elapsed<=(state.confirmed?.32:.22)&&state.progress>=.39;},
    receiveImpact(event){
      if(incorporeal)return;
      if(event.outcome!=='direct')return;
      if(respite>0||state.mode==='air'||state.mode==='push'){
        event.fall=null;
        event.glance=true;
        return;
      }
      const arm=event.region.startsWith('Braço');
      const threshold=arm?1.29:event.region==='Cabeça'?.86:event.region==='Tronco'?1.06:.99;
      if(!event.fall&&!event.guardBroken&&(event.force??event.intensity)<threshold)return;
      quiet=0;
      if(++pressure>=3||event.fall){
        respite=event.fall?1.52:.91;
        pressure=0;
      }
      // Replace remaining imbalance, never add time to the guard-break timer.
      const loss=event.fall?(event.fall==='launch'?1.12:.92):event.guardBroken?balanceDuration(event.intensity):.24+.13*event.intensity;
      imbalance=Math.max(imbalance,loss);
      if(state.mode==='attack'){
        // Commit on the next tick so both sweeps can land in the same frame.
        interrupted=true;
        queued=false;
      }
    },
    engage(){guard.engage();},
    possession(category){return possessions.get(category) ?? null;},
    holding(category){return category===DEFENSE ? shieldHeld : wielded;},
    stow(category){
      if(!state.holding(category))return false;
      return category===DEFENSE ? state.toggleShield() : state.toggleGrip();
    },
    get leftItem(){return possessions.get(DEFENSE)?.item ?? null;},
    get shieldHeld(){return shieldHeld;},
    shieldCarry:0,
    toggleShield(){
      if(state.staggered||state.manual)return false;
      if(!state.leftItem || state.mode!=='ready')return false;
      state.mode='shield';
      state.progress=0;
      return true;
    },
    carry:0, guard:0, sequence:0,
    get item(){return possessions.get(ATTACK)?.item ?? null;},
    get wielded(){return wielded;},
    get handlingWeight(){return state.item ? equipment.get(state.item).style.storage.guard(state.carry) : 1;},
    get style(){return wielded ? equipment.get(state.item).style : unarmed;},
    // A swap must still refer to the exact object seen when requested.
    acquire(item,model=null,expected=null){
      if(!canEquip)return false;
      const category=equipment.get(item)?.category;
      if(state.manual || state.mode!=='ready' || !category || state.possession(category)!==expected)return false;
      if(state.holding(category) || (model && model===expected?.model))return false;
      possessions.set(category,{item,model});
      return true;
    },
    remove(item){
      const category=equipment.get(item)?.category;
      if(state.manual || state.mode!=='ready' || !category || state.possession(category)?.item!==item)return false;
      possessions.delete(category);
      if(category===DEFENSE){
        shieldHeld=false;
        state.shieldCarry=0;
      }else{
        wielded=false;
        state.carry=0;
        state.impact=false;
      }
      return true;
    },
    toggleGrip(){
      if(state.staggered||state.manual)return false;
      if(state.mode!=='ready' || !state.item)return false;
      state.mode=wielded?'sheathe':'draw';
      state.progress=0;
      return true;
    },
    mode: 'ready', strike: -1, progress: 0, impact: false,
    jump() {
      if(incorporeal)return false;
      if(state.staggered||state.manual)return false;
      if (state.mode !== 'ready') return false;
      state.mode = 'push';
      elapsed = state.progress = 0;
      return true;
    },
    get nextStrike(){return wielded?height:state.freeFist;},
    get freeFist(){return shieldHeld&&state.leftItem!=='bracer'?0:fist;},
    motion:null,reverse:false,
    get variant(){return state.motion?.key?state.motion:null;},
    get duration(){return state.motion?.duration??0;},
    attack(key=null) {
      if(incorporeal)return false;
      if(state.closed>0)return false;
      if(state.staggered||state.manual)return false;
      const motion=alternative(wielded?state.item:null,key);
      if(!motion)return false;
      if(state.mode==='ready')startStrike(0,motion);
      else {
        if(!state.canChain)return false;
        queued=motion;
      }
      return true;
    },
    update(dt, position, floor) {
      state.momentum=0;
      state.frameSeconds=dt;
      respite=Math.max(0,respite-dt);
      quiet+=dt;
      if(quiet>1)pressure=0;
      imbalance=Math.max(0,imbalance-dt);
      if(interrupted){
        interrupted=false;
        recoveryLength=Math.max(imbalance+dt,state.duration*(1-state.motion.active[1]));
        state.mode='recover';
        state.motion=null;
        elapsed=0;
      }
      state.guard = guard.update(dt,state.mode);
      if(state.mode==='recover'){
        elapsed+=dt;
        state.progress=Math.min(1,elapsed/recoveryLength);
        if(state.progress>=1)state.mode='ready';
        state.impact=false;
        position.y=floor;
        return;
      }
      state.impact = false;
      if(state.mode==='shield'){
        const style=equipment.get(state.leftItem).style;
        state.progress=Math.min(1,state.progress+dt/(shieldHeld?style.store:style.draw));
        state.shieldCarry=shieldHeld?1-state.progress:state.progress;
        position.y=floor;
        if(state.progress>=1-1e-9){
          shieldHeld=!shieldHeld;
          state.shieldCarry=Number(shieldHeld);
          state.mode='ready';
        }
        return;
      }
      if(state.mode==='draw'||state.mode==='sheathe'){
        const storage=equipment.get(state.item).style.storage;
        const drawing=state.mode==='draw';
        state.progress=Math.min(1,state.progress+dt/storage[state.mode]);
        state.carry=drawing ? state.progress : 1-state.progress;
        position.y=floor;
        if(state.progress>=1-1e-9){
          wielded=drawing;
          state.carry=Number(wielded);
          state.progress=1;
          state.mode='ready';
        }
        return;
      }
      elapsed += dt;
      if (state.mode === 'attack') {
        const length = state.duration;
        const previous = state.progress;
        state.progress = phase(elapsed/length);
        state.momentum=(thrust(state.progress)-thrust(previous))*
          (state.motion.kick?.105:state.wielded?.148:.125)*state.motion.impulse;
        const window=state.motion.active;
        state.impact=previous<window[1] && state.progress>=window[0];
        // A confirmed strike may trade its late recovery for a new wind-up.
        // Never cancel a frame which still contains an active sweep.
        const exit=queued&&state.confirmed?length*phaseTime(window[1]+.105):length;
        if (elapsed >= length || (elapsed >= exit && !state.impact)) {
          if (queued) startStrike(Math.min(dt,elapsed-exit),queued,true);
          else {state.mode='ready';state.motion=null;}
        }
      }
      if (state.mode === 'push') {
        state.progress = Math.min(1, elapsed/anticipation);
        if (elapsed >= anticipation) {
          dt = elapsed-anticipation;
          state.mode = 'air';
          velocity = impulse;
          position.y = floor;
        }
      }
      if (state.mode === 'air') {
        position.y += velocity*dt - gravity*dt*dt/2;
        velocity -= gravity*dt;
        state.progress = Math.min(1, .5-velocity/(2*impulse));
        if (position.y <= floor && velocity <= 0) {
          position.y = floor;
          state.mode = 'land';
          elapsed = state.progress = velocity = 0;
        }
      } else {
        position.y = floor;
        if (state.mode === 'land') {
          state.progress = Math.min(1, elapsed/recovery);
          if (elapsed >= recovery) state.mode = 'ready';
        }
      }
    }
  };
  function startStrike(carry,motion,chain=false) {
    state.chain=chain;
    state.confirmed=false;
    state.impact=false;
    state.flair=.055*Math.sin((state.sequence+1)*2.4);
    guard.engage(carry);
    state.mode='attack';
    state.motion=motion;
    state.sequence++;
    state.reverse=false;
    // Advance only the channel that actually executes, never a rejected tap.
    if(wielded){
      state.strike=0;
      if(!motion.key){
        state.strike=height;
        height=(height+1)%3;
      }else if(motion.key==='R1'){
        state.reverse=reverse;
        reverse=!reverse;
      }
    }else if(motion.kick){
      state.strike=2+foot;
      foot=1-foot;
    }else{
      state.strike=state.freeFist;
      fist=1-state.strike;
    }
    elapsed = carry;
    state.progress = phase(carry/state.duration);
    queued = false;
  }
  // Spawn only. Subsequent changes always use the normal grip animations.
  if(canEquip)for(const {item,model} of initialGrip){
    if(!state.acquire(item,model))throw new Error('Invalid initial equipment: '+item);
  }
  wielded=possessions.has(ATTACK);
  shieldHeld=possessions.has(DEFENSE);
  state.carry=Number(wielded);
  state.shieldCarry=Number(shieldHeld);
  return state;
}

const smooth = x => {
  x = Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
};
const pulse = (t,a,b,c,d) => smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));

// Rotate the plane of the elbow/knee hinge around the upper limb, then
// swing that plane around the parent's vertical. No change to bone lengths.
const vertical = {x:0,y:1,z:0};
function arc(joint, weight, elevation, bearing, twist) {
  const r=joint.rotation;
  r.x += (-elevation-r.x)*weight;
  r.z *= 1-weight;
  joint.rotateY(twist*weight);
  joint.rotateOnWorldAxis(vertical,bearing*weight);
}

// Load the support leg before solving either ankle. In motion the gait
// already transfers weight, so taper the additional lateral displacement.
export function prepareKick({hips,chest,head}, strike, t, idle) {
  const side = strike === 2 ? -1 : 1;
  const load = pulse(t,0,.17,.195,.37);
  const balance = pulse(t,.02,.245,.71,.995);
  const drive = pulse(t,.265,.61,.63,.9);
  const settle = pulse(t,.7,.855,.865,1);
  const shift = -side*(.113*balance+.015*load)*(.3+.7*idle);
  const drop = .066*load+.054*balance-.027*drive+.057*settle;
  const lean = .065*load-.09*balance-.197*drive+.05*settle;
  const counter = side*(.31*drive-.195*load);
  hips.position.x += shift;
  hips.position.y -= drop;
  hips.position.z = (.064*drive-.025*load)*idle;
  hips.rotation.y += side*(.23*load-.61*drive);
  chest.position.x += shift;
  chest.position.y -= drop;
  chest.position.z += hips.position.z;
  chest.rotation.x += lean;
  chest.rotation.y += counter;
  chest.rotation.z += side*(.09*balance+.105*drive);
  head.rotation.x -= .76*lean;
  head.rotation.y -= .8*counter;
  head.rotation.z -= side*(.06*balance+.08*drive);
}

// Share the extension envelope with the spine so the counterbalance
// follows the shin even if the kick timing changes.
export const kickExtension = t => pulse(t,.265,.46,.53,.733);

// Use joint angles for the raised leg. The ground solver assumes an ankle
// below the hip and would flip the knee when the foot crosses hip height.
function finishKick({anatomy,hips,legs,knees,feet,arms,elbows,cape},i,t,high,lower) {
  const side=i ? 1 : -1;
  const lift=pulse(t,.105,.305,.695,.945);
  const sweep=pulse(t,.303,.638,.65,.94);
  const whip=kickExtension(t);
  const fold=pulse(t,.55,.704,.728,.92);
  // Aim in character space so pelvic rotation cannot bend a front kick
  // into a sweep. The high kick opens laterally before crossing the centre.
  const yaw=high?side*(1.38-2.42*sweep):-side*.07;
  const elevation=(anatomy?.highKick??1.07)-.84*lower;
  arc(legs[i],lift,high?1.64+elevation*whip:1.49+.57*whip,
    yaw-hips.rotation.y,high?-side*(.78+.35*sweep-.51*fold):0);
  const knee=knees[i].rotation;
  knee.x += (1.65-1.31*whip+.23*fold-knee.x)*lift;
  const boot=feet[i].rotation;
  boot.x += (-.08+.41*whip-boot.x)*lift;
  boot.y *= 1-lift;
  boot.z *= 1-lift;

  const guard = pulse(t,0,.23,.68,1);
  const counter = pulse(t,.18,.505,.54,.87);
  for(let j=0;j<2;j++){
    const arm=arms[j].rotation, elbow=elbows[j].rotation;
    const same = j===i;
    arm.x += (-.54-arm.x)*guard+(same ? 1.69 : -.38)*counter;
    arm.z += (j ? 1 : -1)*(.21*guard+(same ? .62 : .26)*counter);
    elbow.x += (-1.53-elbow.x)*guard+(same ? 1.07 : -.18)*counter;
  }
  cape.rotation.z += (i ? -1 : 1)*.065*pulse(t,.24,.53,.59,.94);
}

// Applied after the locomotion solver, without changing the camera or root yaw.
export function poseAction(rig, state) {
  const {hips,chest,head,arms,elbows,legs,knees,feet,cape} = rig;
  const t = state.progress;
  let lower = 0;
  if (state.mode === 'attack') {
    if(state.motion.kick)finishKick(rig,state.strike%2,t,state.motion.key==='R2',state.lowerAim??0);
    return;
  } else {
    const push = state.mode === 'push' ? smooth(t) : 0;
    const air = state.mode === 'air' ? pulse(t,0,.28,.55,1) : 0;
    const land = state.mode === 'land' ? pulse(t,0,.32,.36,1) : 0;
    const load = push+land+(state.mode==='air' ? 1-smooth(t/.16) : 0);
    lower = .12*load;
    chest.rotation.x += .21*load+.08*air;
    head.rotation.x -= .11*load;
    for (let i=0;i<2;i++) {
      legs[i].rotation.x -= air*(i ? .48 : .82);
      knees[i].rotation.x += air*(i ? 1.01 : .88);
      arms[i].rotation.x += .42*load-air*(i ? 1.22 : .36);
      arms[i].rotation.z += (i ? 1 : -1)*.34*air;
      elbows[i].rotation.x -= .48*air;
    }
    cape.rotation.x += .16*air;
  }
  hips.position.y -= lower;
  chest.position.y -= lower;
  // Shorten the support leg by bending both joints equally about the ankle.
  for (let i=0;i<2;i++) {
    const knee = knees[i].rotation;
    const flex = Math.acos(Math.max(-1,Math.cos(knee.x/2)-lower/.882))-knee.x/2;
    legs[i].rotation.x -= flex;
    knee.x += 2*flex;
    feet[i].rotation.x -= flex;
  }
}

import { alternative } from './alternatives.js';
import { createGuard } from './guard.js';
import { ATTACK, DEFENSE, equipment, unarmed } from './equipment.js';

// Physical right is local -X for a character looking along +Z.
const gravity = 21;
const impulse = 7.4;
const anticipation = .1;
const recovery = .19;

export function createActions(initialGrip=[]) {
  let next = 0, queued = false, elapsed = 0, velocity = 0;
  const guard = createGuard();
  // Ownership, handling progress and completed grip have separate lifetimes.
  const possessions=new Map();
  let wielded=false, shieldHeld=false;
  const state = {
    staggered:false, block:0,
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
      if(state.staggered)return false;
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
      const category=equipment.get(item)?.category;
      if(state.mode!=='ready' || !category || state.possession(category)!==expected)return false;
      if(state.holding(category) || (model && model===expected?.model))return false;
      possessions.set(category,{item,model});
      return true;
    },
    remove(item){
      const category=equipment.get(item)?.category;
      if(state.mode!=='ready' || !category || state.possession(category)?.item!==item)return false;
      possessions.delete(category);
      if(category===DEFENSE){
        if(shieldHeld && !wielded)next=0;
        shieldHeld=false;
        state.shieldCarry=0;
      }else{
        if(wielded)next=0;
        wielded=false;
        state.carry=0;
        state.impact=false;
      }
      return true;
    },
    toggleGrip(){
      if(state.staggered)return false;
      if(state.mode!=='ready' || !state.item)return false;
      state.mode=wielded?'sheathe':'draw';
      state.progress=0;
      return true;
    },
    mode: 'ready', strike: -1, progress: 0, impact: false,
    jump() {
      if(state.staggered)return false;
      if (state.mode !== 'ready') return false;
      state.mode = 'push';
      elapsed = state.progress = 0;
      return true;
    },
    get nextStrike(){
      const order=shieldHeld&&!wielded?equipment.get(state.leftItem).style.sequence:null;
      return order?order[next]:next;
    },
    variant:null,
    get duration(){return state.variant?.duration ?? state.style.duration[state.strike];},
    attack(key=null) {
      if(state.staggered)return false;
      const variant=key===null?null:alternative(wielded?state.item:null,key);
      if(key!==null&&!variant)return false;
      if (state.mode === 'ready') {
        startStrike(0,variant);
        return true;
      }
      if (state.mode !== 'attack' || queued || state.duration-elapsed > .22) return false;
      queued = {variant};
      return true;
    },
    update(dt, position, floor) {
      state.guard = guard.update(dt,state.mode);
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
          if(!wielded)next=0;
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
          next=0;
        }
        return;
      }
      elapsed += dt;
      if (state.mode === 'attack') {
        const length = state.duration;
        const previous = state.progress;
        state.progress = Math.min(1, elapsed/length);
        const window=state.variant?.active??state.style.active;
        state.impact = window ? previous<window[1] && state.progress>=window[0]
          : previous < .48 && state.progress >= .48;
        if (elapsed >= length) {
          if (queued) startStrike(elapsed-length,queued.variant);
          else {state.mode='ready';state.variant=null;}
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
  function startStrike(carry,variant) {
    guard.engage(carry);
    state.mode = 'attack';
    const sequence=shieldHeld && !wielded ? equipment.get(state.leftItem).style.sequence : null;
    state.variant=variant;
    state.strike = variant ? variant.index : state.nextStrike;
    state.sequence++;
    if(!variant)next = (next+1)%(sequence?.length ?? state.style.duration.length);
    elapsed = carry;
    state.progress = carry/state.duration;
    queued = false;
  }
  // Spawn only. Subsequent changes always use the normal grip animations.
  for(const {item,model} of initialGrip){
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

// Move the pelvis before solving both legs. The opposite foot takes a small
// step at rest. While traveling the gait already supplies the foot targets.
export function preparePunch({hips,chest,head}, strike, t, idle) {
  const side = strike === 0 ? -1 : 1;
  const load = pulse(t,0,.215,.23,.445);
  const drive = pulse(t,.18,.445,.49,.98);
  const turn = pulse(t,.293,.622,.633,.94);
  const follow = pulse(t,.29,.56,.58,.94);
  const shift = side*(.053*load-.065*drive)*idle;
  const drop = .058*load+.037*drive+.019*pulse(t,0,.18,.76,1);
  const advance = (.103*drive-.031*load)*idle;
  const lean = .07*load+.12*turn+.078*follow;
  const twist = side*(.35*load-.81*turn);

  hips.position.x += shift;
  hips.position.y -= drop;
  hips.position.z = advance;
  hips.rotation.y += side*(.235*load-.48*drive)*(.42+.58*idle);
  chest.position.x += shift;
  chest.position.y -= drop;
  chest.position.z += advance;
  chest.rotation.y += twist;
  chest.rotation.x += lean;
  chest.rotation.z += side*(.057*drive-.036*load);
  head.rotation.y -= .8*twist;
  head.rotation.x -= .68*lean;
  head.rotation.z -= side*.022*turn;
  return pulse(t,0,.27,.71,1);
}

function punchArms({arms,elbows,cape}, i, t) {
  const side = i ? 1 : -1;
  const lift = pulse(t,.025,.28,.635,.985);
  const sweep = pulse(t,.328,.66,.67,.96);
  const recoil = pulse(t,.55,.715,.735,.985);
  // A bent elbow leads out wide. The fist crosses the target at .48,
  // follows through, then folds close before the shoulder opens again.
  arc(arms[i],lift,1.17+.55*sweep-.58*recoil,
      side*(1.43-1.51*sweep),-side*(.84+.59*sweep-.87*recoil));
  const elbow=elbows[i].rotation;
  elbow.x += (-1.55+.39*pulse(t,.26,.46,.51,.67)-.38*recoil-elbow.x)*lift;

  const guard = pulse(t,0,.24,.66,1);
  const other = arms[1-i].rotation, opposite = elbows[1-i].rotation;
  other.x += (-.58+.29*sweep-other.x)*guard;
  other.z -= side*(.18+.15*sweep)*guard;
  opposite.x += (-1.91-.15*sweep-opposite.x)*guard;
  cape.rotation.z += side*(.032*lift-.105*pulse(t,.28,.61,.64,1));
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
function finishKick({legs,knees,feet,arms,elbows,cape},i,t) {
  const side=i ? 1 : -1;
  const lift=pulse(t,.105,.305,.695,.945);
  const sweep=pulse(t,.303,.638,.65,.94);
  const whip=kickExtension(t);
  const fold=pulse(t,.55,.704,.728,.92);
  // The knee opens first. Turn the shin into a lateral cutting plane,
  // allowing the boot to trail the thigh until just before contact.
  arc(legs[i],lift,1.46+.72*whip+.15*sweep,
      side*(1.24-1.39*sweep),-side*(.55+.72*sweep-.6*fold));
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
    arm.x += (-.54-arm.x)*guard+(same ? 1.49 : -.28)*counter;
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
    if (state.strike < 2) return punchArms(rig,state.strike,t);
    return finishKick(rig,state.strike%2,t);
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

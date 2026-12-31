// Physical right is local -X for a character looking along +Z.
const duration = [.43, .43, .59, .59];
const gravity = 21;
const impulse = 7.4;
const anticipation = .1;
const recovery = .19;

export function createActions() {
  let next = 0, queued = false, elapsed = 0, velocity = 0;
  const state = {
    mode: 'ready', strike: -1, progress: 0, impact: false,
    jump() {
      if (state.mode !== 'ready') return false;
      state.mode = 'push';
      elapsed = state.progress = 0;
      return true;
    },
    attack() {
      if (state.mode === 'ready') {
        startStrike(0);
        return true;
      }
      if (state.mode !== 'attack' || queued || duration[state.strike]-elapsed > .22) return false;
      queued = true;
      return true;
    },
    update(dt, position, floor) {
      state.impact = false;
      elapsed += dt;
      if (state.mode === 'attack') {
        const length = duration[state.strike];
        const previous = state.progress;
        state.progress = Math.min(1, elapsed/length);
        state.impact = previous < .48 && state.progress >= .48;
        if (elapsed >= length) {
          if (queued) startStrike(elapsed-length);
          else state.mode = 'ready';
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
  function startStrike(carry) {
    state.mode = 'attack';
    state.strike = next;
    next = (next+1)%4;
    elapsed = carry;
    state.progress = carry/duration[state.strike];
    queued = false;
  }
  return state;
}

// One world-space query per strike. Targets supply bounding spheres in the
// current scene. Responses (damage, parries, etc.) belong to the caller.
export function createHitDetector(T, elbows, feet) {
  const volume = new T.Sphere();
  return function detect(strike, targets, onHit) {
    const kick = strike >= 2;
    const limb = (kick ? feet : elbows)[strike%2];
    volume.radius = kick ? .19 : .14;
    if (kick) volume.center.set(0,-.05,.12);
    else volume.center.set(0,-.32,0);
    limb.localToWorld(volume.center);
    for (const target of targets) {
      if (volume.intersectsSphere(target.bounds)) onHit(target,strike);
    }
  };
}

const smooth = x => {
  x = Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
};
const pulse = (t,a,b,c,d) => smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));

// Move the pelvis before solving both legs. The opposite foot takes a small
// step at rest. While traveling the gait already supplies the foot targets.
export function preparePunch({hips,chest,head}, strike, t, idle) {
  const side = strike === 0 ? -1 : 1;
  const load = pulse(t,0,.18,.19,.43);
  const drive = pulse(t,.15,.43,.51,.95);
  const turn = pulse(t,.19,.47,.52,.91);
  const extension = pulse(t,.23,.48,.51,.86);
  const shift = side*(.039*load-.048*drive)*idle;
  const drop = .043*load+.029*drive+.014*pulse(t,0,.18,.76,1);
  const advance = (.072*drive-.019*load)*idle;
  const lean = .047*load+.072*turn+.124*extension;
  const twist = side*(.155*load-.44*turn);

  hips.position.x += shift;
  hips.position.y -= drop;
  hips.position.z = advance;
  hips.rotation.y += side*(.116*load-.258*drive)*idle;
  chest.position.x += shift;
  chest.position.y -= drop;
  chest.position.z += advance;
  chest.rotation.y += twist;
  chest.rotation.x += lean;
  chest.rotation.z += side*(.041*drive-.025*load);
  head.rotation.y -= .8*twist;
  head.rotation.x -= .68*lean;
  head.rotation.z -= side*.022*turn;
  return pulse(t,0,.27,.71,1);
}

function punchArms({arms,elbows,cape}, i, t) {
  const side = i ? 1 : -1;
  const guard = pulse(t,0,.23,.66,1);
  const chamber = pulse(t,0,.19,.2,.4);
  const reach = pulse(t,.23,.48,.51,.86);
  for (let j=0;j<2;j++) {
    const arm = arms[j].rotation, elbow = elbows[j].rotation;
    arm.x += (-.49-arm.x)*guard;
    elbow.x += (-1.72-elbow.x)*guard;
    arm.z += (j ? 1 : -1)*.18*guard;
  }
  arms[i].rotation.x += .21*chamber-1.23*reach;
  arms[i].rotation.z -= side*.54*reach;
  elbows[i].rotation.x += 1.56*reach;
  elbows[1-i].rotation.x -= .19*reach;
  cape.rotation.z += side*(.017*chamber-.045*pulse(t,.26,.55,.61,1));
}

// Load the support leg before solving either ankle. In motion the gait
// already transfers weight, so taper the additional lateral displacement.
export function prepareKick({hips,chest,head}, strike, t, idle) {
  const side = strike === 2 ? -1 : 1;
  const load = pulse(t,0,.15,.17,.36);
  const balance = pulse(t,.02,.25,.72,.98);
  const drive = pulse(t,.2,.45,.5,.78);
  const settle = pulse(t,.71,.86,.87,1);
  const shift = -side*(.104*balance+.012*load)*(.3+.7*idle);
  const drop = .049*load+.043*balance-.017*drive+.042*settle;
  const lean = .044*load-.066*balance-.131*drive+.035*settle;
  const counter = side*(.17*drive-.085*load);
  hips.position.x += shift;
  hips.position.y -= drop;
  hips.position.z = (.046*drive-.018*load)*idle;
  hips.rotation.y += side*(.1*load-.18*drive);
  chest.position.x += shift;
  chest.position.y -= drop;
  chest.position.z += hips.position.z;
  chest.rotation.x += lean;
  chest.rotation.y += counter;
  chest.rotation.z += side*.053*balance;
  head.rotation.x -= .76*lean;
  head.rotation.y -= .8*counter;
  head.rotation.z -= side*.043*balance;
}

// Use joint angles for the raised leg. The ground solver assumes an ankle
// below the hip and would flip the knee when the foot crosses hip height.
function finishKick({legs,knees,feet,arms,elbows,cape},i,t) {
  const lift = pulse(t,.12,.335,.68,.91);
  const extend = pulse(t,.325,.48,.505,.705);
  const thigh = legs[i].rotation, knee = knees[i].rotation;
  const drive = pulse(t,.27,.435,.56,.73);
  thigh.x += (-1.28-.56*drive-thigh.x)*lift;
  thigh.z *= 1-lift;
  knee.x += (1.87-1.60*extend-knee.x)*lift;
  const boot = feet[i].rotation;
  boot.x += (-.2+.42*extend-boot.x)*lift;
  boot.y *= 1-lift;
  boot.z *= 1-lift;

  const guard = pulse(t,0,.23,.68,1);
  const sweep = pulse(t,.18,.47,.53,.87);
  for(let j=0;j<2;j++){
    const arm=arms[j].rotation, elbow=elbows[j].rotation;
    const same = j===i;
    arm.x += (-.46-arm.x)*guard+(same ? .99 : -.24)*sweep;
    arm.z += (j ? 1 : -1)*(.15*guard+(same ? .33 : .12)*sweep);
    elbow.x += (-1.53-elbow.x)*guard+(same ? .79 : -.12)*sweep;
  }
  cape.rotation.z += (i ? -1 : 1)*.046*pulse(t,.24,.53,.59,.94);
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

// Combat readiness runs alongside the action state. Time is measured in
// simulation seconds so pausing the game also pauses the stance.
const timeout = 5;
const smooth = x => {
  const u = Math.min(1, Math.max(0, x));
  return u*u*(3-2*u);
};

export function createGuard() {
  let remaining = 0;
  let blend = 0;
  return {
    engage(carry = 0) {
      remaining = timeout - carry;
    },
    update(dt, mode) {
      const releaseTime = Math.max(0, dt - remaining);
      remaining = Math.max(0, remaining - dt);
      if (remaining > 0) blend = Math.min(1, blend + dt/.12);
      else if (mode === 'ready' || mode === 'shield' || mode === 'draw' || mode === 'sheathe') blend = Math.max(0, blend - releaseTime/.42);
      return smooth(blend);
    }
  };
}

// Leave the authored swing and impact entirely in control during a strike.
export function guardInfluence(action) {
  const strength = action?.guard || 0;
  if(action?.mode==='draw'||action?.mode==='sheathe')return strength*action.handlingWeight;
  if (!strength || action.mode === 'recover' || action.mode === 'ready' || action.mode === 'shield') return strength;
  const t = action.progress;
  if (action.mode === 'attack') {
    return strength * (1-smooth((t-.09)/.16)+smooth((t-.7)/.22));
  }
  if (action.mode === 'push') return strength*(1-smooth(t));
  if (action.mode === 'land') return strength*smooth(t);
  return 0;
}

// Apply the weight shift before leg IK. The ankles stay planted while the
// pelvis and chest move in counterphase. Blend to gait-driven sway in motion.
export function unarmedBody({hips,chest}, amount, idle, sway, breath, transfer) {
  const shift = (.03*idle*sway-.012*transfer)*amount;
  const dip = (.053+.019*idle-.008*breath+.009*idle*sway*sway)*amount;
  hips.position.x += shift;
  hips.position.y -= dip;
  hips.rotation.y -= (.13+.034*sway)*amount;
  chest.position.x += shift;
  chest.position.y += .009*amount*breath-dip;
  chest.rotation.x += amount*(.095*idle+.014*breath);
  chest.rotation.y -= amount*(.18-.045*sway);
  chest.rotation.z += amount*(.018*idle*sway-.013*transfer);
}

export function unarmedHands({arms,elbows}, i, amount, sway, breath, pump) {
  const side = i*2-1;
  const arm = arms[i].rotation, elbow = elbows[i].rotation;
  const rhythm = side*.036*sway+.05*pump;
  arm.x += amount*(-1.225-.075*side+rhythm-.025*breath-arm.x);
  arm.z += amount*(side*.12-arm.z);
  arm.y = -side*.38*amount;
  elbow.x += amount*(-1.97+.075*side-rhythm-.035*breath-elbow.x);
}

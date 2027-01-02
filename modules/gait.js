import {prepareDefense} from './manual.js';
import { guardInfluence, unarmedBody, unarmedHands } from './guard.js';
import { prepareKick } from './actions.js';

// The model faces +Z. Joint lengths and offsets are in unscaled model space.
export function createGait(T, rig) {
  const {player, hips, chest, head, legs, knees, feet, arms, elbows, cape} = rig;
  const thigh = Math.hypot(.476, .014), calf = Math.hypot(.406, .014);
  const thighRest = Math.atan2(.014, .476), calfRest = Math.atan2(.014, .406);
  const tau = Math.PI * 2;
  const angle = cosine => Math.acos(T.MathUtils.clamp(cosine, -1, 1));
  const ankle = new T.Quaternion(), axis = new T.Vector3(1,0,0);
  const pole = new T.Vector3(), turnKnee = new T.Quaternion(), up = new T.Vector3(0,1,0);
  // Rest shoulder centres are at +/- .286. Keep the gait track at speed.
  const beast=rig.anatomy?.species==='bestial'?rig.anatomy:null;
  const mineral=rig.anatomy?.species==='primordial';
  const hip=rig.anatomy?.hip??.117;
  const spread = beast ? beast.shoulder*1.33-hip-.037 : mineral ? .198 : rig.anatomy ? .276 : .286*1.33 - .154;
  const strideScale=beast ? player.scale.x/1.15 : mineral?1.08:rig.anatomy?1.16:1;
  const guardDip=beast ? .01*beast.width : mineral ? .014 : rig.anatomy ? .034 : 0;
  let cycle = 0, time = 0, weight = 0, velocity = 0, impulse = 0, forward = 0, sideways = 0;
  let cloak = 0, cloakSpeed = 0;

  // Two-link inverse kinematics. Solve in the rotating pelvis frame, then
  // cancel the shin rotation at the ankle so the sole rests flat in stance.
  function reach(i, x, y, z, roll, turnout) {
    const c = Math.cos(hips.rotation.y), s = Math.sin(hips.rotation.y);
    const dx = x - hips.position.x;
    z -= hips.position.z;
    const lateral = c*dx - s*z - legs[i].position.x;
    const depth = s*dx + c*z;
    const down = hips.position.y - y;
    const vertical = Math.hypot(lateral, down);
    const length = Math.hypot(vertical, depth);
    const bend = angle((length*length-thigh*thigh-calf*calf)/(2*thigh*calf));
    const swing = Math.atan2(depth, vertical) +
      Math.atan2(calf*Math.sin(bend), thigh+calf*Math.cos(bend));
    legs[i].rotation.set(thighRest-swing, 0, Math.atan2(lateral,down), 'ZXY');
    if(turnout){
      // Rotate the knee plane around the hip-ankle line without moving the ankle.
      pole.set(-lateral,down,-depth).normalize();
      legs[i].quaternion.premultiply(turnKnee.setFromAxisAngle(pole,turnout-hips.rotation.y*Math.abs(turnout)));
    }
    knees[i].rotation.x = bend-thighRest-calfRest;
    ankle.setFromAxisAngle(axis,roll);
    if(turnout)ankle.premultiply(turnKnee.setFromAxisAngle(up,turnout));
    feet[i].quaternion.copy(hips.quaternion).multiply(legs[i].quaternion)
      .multiply(knees[i].quaternion).invert().multiply(ankle);
  }

  return function animate(dt, dx, dz, yaw, action) {
    if (dt <= 0) return;
    time += dt;
    const distance = Math.hypot(dx,dz);
    const speed = distance/dt;
    const moving = distance > 0;
    const blend = 1-Math.exp(-dt*16);
    weight += ((moving ? 1 : 0)-weight)*blend;
    if (!moving && weight < .001) weight = 0;
    const previous = velocity;
    velocity += (speed-velocity)*(1-Math.exp(-dt*24));
    impulse = T.MathUtils.clamp(impulse*Math.exp(-dt*10)+(velocity-previous)/4,-1,1);
    const trot = T.MathUtils.smoothstep(velocity,2.1,4.8);
    const sprint = T.MathUtils.smoothstep(velocity,4.6,7);
    const run = .52*trot+.48*sprint;
    const walk = T.MathUtils.smoothstep(velocity,0,2);
    const reaction = (!action || action.mode==='ready') ? impulse : 0;
    if (moving) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const turn = weight < .5 ? 1 : 1-Math.exp(-dt*22);
      forward += ((dx*s+dz*c)/distance-forward)*turn;
      sideways += ((dx*c-dz*s)/distance-sideways)*turn;
    }

    // One cycle spans two steps. During support the foot travels backwards
    // exactly one model-space unit for each unit the root advances.
    const stride = (.48+.73*velocity/(1+.09*velocity))*strideScale;
    if (moving) cycle = (cycle+distance/stride)%1;
    const stance = Math.min(.58-.33*run,(.78+.11*run)/stride);
    const span = stride*stance/player.scale.x;
    const beat = tau*(cycle-stance*.5);
    const transfer = Math.cos(beat)*weight;
    const twist = Math.sin(beat)*weight;
    const activity = .55+.32*walk+.35*run;
    rig.strideTwist = twist*forward*activity;
    rig.strideBounce = Math.cos(2*beat)*weight;
    const breath = Math.sin(time*1.55)+.18*Math.sin(time*3.1);
    const idle = 1-weight;
    const guard = guardInfluence(action);
    const sway = guard ? Math.sin(3.45*time+.27*Math.sin(time*1.37)) : 0;
    const lateral = Math.abs(sideways);
    hips.position.z = 0;
    hips.position.x = -transfer*(.038-.015*run);
    hips.position.y = .99-guardDip*guard-weight*(.064+.025*run+.036*lateral*run+.022*Math.cos(2*beat));
    hips.rotation.y = -.095*rig.strideTwist;
    chest.position.set(hips.position.x, hips.position.y+.14+.005*idle*breath,0);
    chest.rotation.set(weight*forward*(.026+.026*walk+.094*trot+.078*sprint)+.086*reaction*forward+.008*idle*breath,
      .108*rig.strideTwist+.014*idle*Math.sin(time*.83), .032*transfer-.084*sideways*weight);
    if(rig.style){
      rig.style.prepare(action,guard,idle,sway,breath,transfer,run,time);
    }
    else if(guard)unarmedBody(rig,guard,idle,sway,breath,transfer);
    // Layer the settled stance over both styles before the two leg solves.
    // The guard envelope hands control back to the authored strike at release.
    const settled = guard*idle;
    if(settled){
      const rock = Math.sin(time*3.45+.86);
      const shift = .034*settled*sway;
      const lower = settled*(.077+.01*rock);
      hips.position.x += shift;
      hips.position.y -= lower;
      hips.position.z += .02*settled*rock;
      chest.position.x += shift;
      chest.position.y -= lower;
      chest.rotation.x += settled*(.064+.018*rock);
      chest.rotation.z -= .032*settled*sway;
    }
    if(action?.leftItem){
      const carry=T.MathUtils.smoothstep(action.shieldCarry,.38,1);
      const brace=guard*carry;
      rig.shieldBrace?.(rig,brace,idle,sway);
      const reach=action.mode==='shield' ? Math.sin(Math.PI*action.progress) : 0;
      hips.position.x+=idle*(.019*brace+.026*reach);
      hips.rotation.y-=.085*brace;
      chest.rotation.y-=.21*brace+.14*reach;
      chest.rotation.x+=.052*brace+.08*reach;
      chest.rotation.z-=.14*reach+.033*brace*sway;
    }
    if(action?.block){
      const brace=.044*action.block;
      hips.position.y-=brace;
      chest.position.y-=brace;
      chest.rotation.x+=.12*action.block;
    }
    head.rotation.set(-chest.rotation.x*.8,-chest.rotation.y*.76,-chest.rotation.z*.85);

    if(action?.closed||action?.evasion||action?.manual&&action.block)prepareDefense(rig,action);
    const attacking = action?.mode==='attack';
    const bareStrike=!rig.style&&attacking;
    const punching=bareStrike&&!action.motion.kick;
    if(action?.motion?.kick)prepareKick(rig,action.strike,action.progress,idle);
    else if(attacking)rig.alternate.prepare(action,idle);
    const t = attacking ? action.progress : 0;
    const phaseDrive = attacking ? Math.sin(Math.PI*t)**2 : 0;
    // Set the support foot before extension and release it only after recoil.
    const plant = attacking ? T.MathUtils.smoothstep(t,0,.24)*(1-T.MathUtils.smoothstep(t,.74,1)) : 0;
    for(let i=0;i<2;i++){
      const side = i*2-1;
      const phase = (cycle+i*.5)%1;
      const swing = Math.max(0,(phase-stance)/(1-stance));
      const arc = Math.sin(Math.PI*swing);
      // Match the velocity of the ground through toe-off and heel strike.
      // A short easing window avoids stretching the leg in mid-swing.
      const edge = Math.min(swing,1-swing);
      const coast = edge*Math.max(0,1-edge/.12)**2*(1-stance)*stride/player.scale.x;
      const travel = phase<=stance ? span*(.5-phase/stance) :
        -span*.5*Math.cos(Math.PI*swing)+(swing<.5 ? -coast : coast);
      const lift = arc*arc*(.052+.063*walk+.19*run)*(1-.38*Math.cos(Math.PI*swing));
      // Shorter vertical excursion and a wider track for guarded steps.
      // Keep the same stride clock and ground speed as exploration.
      // Only the airborne foot may leave its guard offset during a kick.
      const kicking = bareStrike && action.strike===i+2;
      const track = attacking && !kicking ? action.guard || 0 : guard;
      const roll = (.18+.32*run)*arc*arc*Math.cos(Math.PI*swing)*forward;
      // Stagger the feet in a lateral crossing step.
      const lead = punching && i!==action.strike ? idle : 0;
      // Step under the supporting hip on kicks. In a cut or punch the
      // trailing foot pivots farther and the lead knee accepts the weight.
      const driveSide = attacking && i===(rig.style?Number(action.reverse):action.strike%2);
      const support = bareStrike && !punching && !kicking;
      const pivot = !kicking && driveSide ? phaseDrive : 0;
      const base = track*idle;
      const adjustment = support ? .128*plant : driveSide ? .106*phaseDrive : .055*plant;
      const width = base*(spread-adjustment);
      const turnout = side*base*(.34-.43*pivot+(support ? .36*plant : 0));
      const reposition = !driveSide && !punching ? .033*4*plant*(1-plant)*base : 0;
      const raise=.034*4*plant*(1-plant)*lead + base*.035*pivot + reposition
        + .045*4*base*(1-base)*idle;
      reach(i,side*(hip+.037*track+width)+travel*sideways*weight, .108+weight*lift*(1-.32*guard)+raise,
        weight*(travel*forward+side*lateral*lateral*lateral*.133)+.122*plant*lead+side*.113*base,weight*roll+.24*pivot*base,turnout);

      const pump = side*Math.sin(beat-.17)*weight;
      const drive = pump*(.145+.155*walk+.26*trot+.17*sprint)*(forward+.28*lateral);
      const flex = weight*(.10+.15*walk+.51*trot+.29*sprint);
      shoulders(i,side,drive,flex,transfer,idle*breath);
      if(guard && !rig.style)unarmedHands(rig,i,guard,sway,breath,pump);
    }
    // Damped response to changes of pace, without a separate cloth simulation.
    const target = weight*(.19+.068*run+.022*Math.cos(2*beat))+.006*idle*breath;
    cloakSpeed += (target-cloak)*94*dt;
    cloakSpeed *= Math.exp(-12*dt);
    cloak += cloakSpeed*dt;
    cape.rotation.x = cloak;
    cape.rotation.z = -.042*twist;
  };

  function shoulders(i,side,drive,flex,transfer,breath) {
    arms[i].rotation.y = 0; // Clear the hook hinge twist before the next gait sample.
    arms[i].rotation.x = drive+flex*.45+.012*breath;
    arms[i].rotation.z = side*(.102+.052*weight)-.024*transfer;
    elbows[i].rotation.x = -.175-flex+.19*drive-.015*breath;
  }
}

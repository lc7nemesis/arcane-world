// Radial input only. AI can supply its own world-space target velocity.
export const deadZone = .07;
export function pace(radius, maximum = 7) {
  const u = Math.max(0, Math.min(1, (radius-deadZone)/(1-deadZone)));
  return maximum*u*(.58+.42*u);
}

// Integrate the ramp up to the target, then cruise for the remaining time.
// Reuse one displacement per actor. Collision feedback cancels blocked axes.
export function createMotor({ acceleration=34, braking=62, steering=52 }={}) {
  let vx=0, vz=0;
  const step={x:0,z:0};
  return {
    reset(){ vx=vz=0; },
    rotate(angle){
      const c=Math.cos(angle),s=Math.sin(angle),x=vx;
      vx=c*x+s*vz;
      vz=c*vz-s*x;
    },
    advance(dt,x,z){
      const ax=x-vx, az=z-vz;
      const delta=Math.hypot(ax,az);
      const rate=x*ax+z*az<=0 ? braking : vx*ax+vz*az<0 ? steering : acceleration;
      const ramp=Math.min(dt,delta/rate);
      const fraction=delta ? Math.min(1,rate*dt/delta) : 1;
      const nx=fraction===1 ? x : vx+ax*fraction;
      const nz=fraction===1 ? z : vz+az*fraction;
      step.x=nx*dt+(vx-nx)*ramp*.5;
      step.z=nz*dt+(vz-nz)*ramp*.5;
      vx=nx;
      vz=nz;
      return step;
    },
    block(x,z){
      if(x)vx=0;
      if(z)vz=0;
    }
  };
}

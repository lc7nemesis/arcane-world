import test from 'node:test';
import assert from 'node:assert/strict';
import { pace, createMotor } from '../modules/locomotion.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} vs ${b}`);

test('radial input is continuous through all bands and capped at full speed',()=>{
  assert.equal(pace(.07),0);
  assert.equal(pace(Math.SQRT2),7);
  for(let i=71;i<=1000;i++){
    const increment=pace(i/1000)-pace((i-1)/1000);
    assert.ok(increment>0 && increment<.011);
  }
});

for(const fps of [20,30,60]){
  test(`ramp, cruise and braking distance at ${fps} Hz`,()=>{
    for(const radius of [.08,.34,.35,.64,.65,.84,.85,1]){
      const speed=pace(radius), motor=createMotor();
      let distance=0;
      for(let i=0;i<fps;i++){
        const d=motor.advance(1/fps,.6*speed,.8*speed);
        close(d.x*.8,d.z*.6);
        distance+=Math.hypot(d.x,d.z);
      }
      close(distance,speed-speed**2/68);
      let stop=0;
      for(let i=0;i<fps;i++){
        const d=motor.advance(1/fps,0,0);
        stop+=Math.hypot(d.x,d.z);
      }
      close(stop,speed**2/124);
      assert.deepEqual(motor.advance(1/fps,0,0),{x:0,z:0});
    }
  });
}

test('turns blend, blocked axes lose momentum and room transitions stop the actor',()=>{
  const motor=createMotor();
  motor.advance(.3,0,7);
  const turn=motor.advance(1/30,7,0);
  assert.ok(turn.x>0 && turn.z>turn.x);
  motor.block(false,true);
  const slide=motor.advance(1/30,7,0);
  assert.ok(slide.x>0 && slide.z===0);
  motor.reset();
  assert.deepEqual(motor.advance(1/30,0,0),{x:0,z:0});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createLockOn} from '../modules/lockOn.js';
import {createMotor} from '../modules/locomotion.js';

const fighter=(x,z)=>({position:{x,z},action:{guard:1,mode:'ready'}});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

test('lock prefers alignment, retains a valid opponent and releases on exit',()=>{
  const p=fighter(0,0),front=fighter(0,4),side=fighter(1,0);
  const targets=new Set([side,front]),motor=createMotor(),lock=createLockOn(8);
  const update=()=>lock.begin(p.position,0,p.action,targets,motor);
  update();
  assert.equal(lock.target,front);
  side.position.z=1;
  front.position.z=8.3;
  update();
  assert.equal(lock.target,front);
  targets.delete(front);
  update();
  assert.equal(lock.target,side);
  side.position.z=9;
  update();
  assert.equal(lock.target,null);
  side.position.z=1;
  side.action.guard=p.action.guard=0;
  update();
  assert.equal(lock.target,null);
  side.action.mode='attack';
  update();
  assert.equal(lock.target,side);
  side.action.mode='ready';
  update();
  assert.equal(lock.target,null);
});

for(const fps of [20,30,60]){
  test('radial movement, close orbit and camera release at '+fps+' Hz',()=>{
    const dt=1/fps,p={x:0,z:0},enemy=fighter(0,2);
    const targets=new Set([enemy]),motor=createMotor(),lock=createLockOn(8);
    let yaw=0,view=0;
    function frame(x,z){
      const a=lock.begin(p,yaw,enemy.action,targets,motor);
      const s=Math.sin(a),c=Math.cos(a);
      const d=motor.advance(dt,s*z-c*x,c*z+s*x);
      lock.curve(d);
      p.x+=d.x;p.z+=d.z;
      yaw=lock.face(p,yaw,dt);
      view=lock.camera(p,yaw,dt);
    }
    for(let i=0;i<fps;i++)frame(0,1.3);
    assert.ok(p.z>1.2&&p.z<1.31);
    motor.reset();
    const radius=2-p.z;
    for(const speed of [-7,7]){
      for(let i=0;i<fps*3;i++){
        frame(speed,0);
        assert.ok(Math.abs(Math.hypot(p.x,2-p.z)-radius)<1e-8);
        assert.ok(Math.abs(wrap(Math.atan2(-p.x,2-p.z)-yaw))<1e-8);
        assert.ok(Math.abs(wrap(view-yaw))<.6);
      }
    }
    for(let i=0;i<fps;i++)frame(0,-2);
    assert.ok(Math.hypot(p.x,2-p.z)>radius+1.6);
    targets.clear();
    frame(0,0);
    assert.ok(lock.blend>0&&lock.blend<1);
    for(let i=0;i<fps;i++)frame(0,0);
    assert.equal(view,yaw);
  });
}

test('moving target across the angle seam takes the short turn',()=>{
  const lock=createLockOn(8),p={x:0,z:0},enemy=fighter(-.1,-2),yaw=Math.PI-.05;
  lock.begin(p,yaw,enemy.action,new Set([enemy]),createMotor());
  const next=lock.face(p,yaw,1/30);
  assert.ok(next>yaw&&next<yaw+.1);
});

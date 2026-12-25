import assert from 'node:assert/strict';
import {test} from 'node:test';
import phase from '../../src/content/raids/uwu/p2-ifrit/simulator/phase.js';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import coach from '../../public/workshop/uwu-p2-3d/coach.mjs';

test('awake healer coaching waits for actual Searing Wind, then both assignments remain playable',()=>{
 for(let i=0;i<8;i++)for(let bit=0;bit<2;bit++)for(const role of ['H1','H2']){
  const seed=(i<<5)|(bit<<13),trial=createTrial(phase,{role,chapter:'awake',seed});
  let visibleAt=null, reveal=null, healed=false, before=0;
  trial.start();
  while(trial.data().status==='running'){
   const s=trial.snapshot(),lesson=coach(s),t=s.time,p=s.player;
   const marked=s.units.find(u=>u.id==='heat-H1'||u.id==='heat-H2');
   if(t<5.6&&!marked){
    assert.equal(lesson.id,'awake-draw-healer-wait');
    assert.deepEqual([lesson.marker.x,lesson.marker.y],[0,0]);
    before++;
   }
   if(marked&&visibleAt===null){
    visibleAt=t;reveal=lesson;
    assert.ok(t>=4.1);
    assert.equal(lesson.id,'awake-draw-healer-reveal');
    assert.equal(marked.id==='heat-'+role,/你中了熱風/.test(lesson.text));
   }
   if(t>=2&&!healed){trial.action('utility');healed=true;}
   const q=lesson?.marker??p,dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),factor=d<.001?0:Math.min(1/d,1/(29*.02));
   trial.advance(.02,{x:dx*factor,y:dy*factor});
  }
  assert.ok(before&&visibleAt!==null&&reveal,JSON.stringify({seed,role}));
  assert.equal(trial.snapshot().status,'cleared',JSON.stringify({seed,role,reason:trial.snapshot().resolution}));
 }
});

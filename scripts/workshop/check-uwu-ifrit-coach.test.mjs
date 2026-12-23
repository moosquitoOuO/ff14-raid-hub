import assert from 'node:assert/strict';
import coach from '../../public/workshop/uwu-p2-3d/coach.mjs';
import phase from '../../src/content/raids/uwu/p2-ifrit/simulator/phase.js';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
const all=['MT','ST','H1','H2','D1','D2','D3','D4'];
const len={entry:20,nails:39,awake:26,dash:21.4,tail:32};
function run(role,seed,chapter){
 const trial=createTrial(phase,{role,chapter,seed});trial.start();
 let last='', goal; const ids=new Set();
 while(trial.data().status==='running'){
  const s=trial.snapshot(), l=coach(s);
  if(l){assert.equal(typeof l.id,'string');assert.ok(l.title&&l.text); if(l.marker)assert.ok(Math.hypot(l.marker.x,l.marker.y)<=s.radius);}
  if(l?.marker)goal=l.marker;
  if(l && l.id!==last){
   last=l.id;ids.add(last);
   if(last==='entry-gap')trial.action('sprint');
   if(last==='entry-burst'&&role!=='ST')trial.action('guard');
   if(last==='entry-aggro'||(last==='entry-swap'&&role==='MT')||(last==='awake-draw'&&role==='MT'))trial.action('utility');
   if(last==='entry-guard'||(last==='tail-guard'&&role==='MT'))trial.action('guard');
   if(last.startsWith('nails-heal'))trial.action('utility');
  }
  let t=s.time, sec=chapter;
  if(chapter==='all'){for(const [id,n] of Object.entries(len)){sec=id;if(t<n)break;t-=n;}}
  if(role.startsWith('H')&&((sec==='awake'&&Math.abs(t-2)<.011)||(sec==='entry'&&Math.abs(t-8.3)<.011)||(sec==='nails'&&Math.abs(t-17.3)<.011)))trial.action('utility');
  if(role.startsWith('D')&&sec==='nails'&&Math.abs(t-(20+(Number(role[1])-1)*4.2+.45))<.011)trial.action('hit');
  const p=s.player, dx=goal?goal.x-p.x:0,dy=goal?goal.y-p.y:0,d=Math.hypot(dx,dy),a=d<.001?0:Math.min(1/d,1/(29*.02));trial.advance(.02,{x:dx*a,y:dy*a});
 }
 let s=trial.snapshot();assert.equal(coach(s),null);assert.ok(ids.size>2);return [s.status,s.time,s.resolution];
}
// Test-only driver follows the instruction markers at ordinary player speed.
// No production coach or game engine auto-moves the player.
const seeds=[0,32,64,96,128,160,192,224,2,2048,8192,65536, (3<<2)|2|(7<<5)|(3<<11)|(1<<9)|(1<<13)|(3<<16)];
let count=0;
for(const ch of [...Object.keys(len),'all'])for(const r of all)for(const seed of seeds){
 const result=run(r,seed,ch);
 assert.equal(result[0],'cleared',JSON.stringify({ch,r,seed,result}));
 count++;
}
console.log('PASS '+count+' Ifrit coach routes across every role, chapter and full phase, using canonical real-time movement/actions');

import assert from 'node:assert/strict';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import phase from '../../src/content/raids/uwu/p4-ultima-early/simulator/phase.js';
import coach from '../../public/workshop/uwu-p4-3d/coach.mjs';
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const rot=([x,y],s)=>{for(let i=0;i<(s&3);i++)[x,y]=[-y,x];return[x,y]};
function run(role,seed,chapter='all',skip=''){
 const stages={lb:30,opening:22,predation:21,post:46};
 const offsets={lb:0,opening:30,predation:52,post:73};
 const groups=chapter==='all'?Object.keys(stages):[chapter];
 const e=createTrial(phase,{role,chapter,seed});
 const acted=new Set;
 const lessonActions={
  'lb-caster':{D4:'interact'},'lb-heal':{H2:'interact'},'lb-melee':{D1:'interact'},'lb-tank':{MT:'interact'},
  'opening-aggro':{MT:'utility',ST:'utility',H1:'guard',H2:'guard'},
  'opening-heal':{H1:'utility',H2:'utility'},
  'opening-laser':{ST:'guard'},'opening-explode':{MT:'guard'},
  'predation-cross':{MT:'guard',H2:'guard',D3:'guard'},
  'post-swap':{ST:'utility'},'post-guard':{MT:'guard'},'post-restore':{MT:'utility'}
 };
 e.start();
 for(let f=0;f<Math.ceil(e.data().duration*100);f++){
  if(!['running'].includes(e.data().status))break;

  const d=e.data(), hint=coach(e.snapshot());
  if(hint&&!acted.has(hint.id)){
   const action=lessonActions[hint.id]?.[role]; if(action)e.action(action); acted.add(hint.id);
  }
  const {x:tx,y:ty}=hint?.marker??d.player,dx=tx-d.player.x,dy=ty-d.player.y;
  e.advance(.01,{x:dx/(Math.hypot(dx,dy)||1),y:dy/(Math.hypot(dx,dy)||1)});
 }
 return e.snapshot();
}
let ran=0;
for(const role of roles)for(let seed=0;seed<8;seed++){
 const s=run(role,seed);
 assert.equal(s.status,'cleared', JSON.stringify([role,seed,s.time,s.player,s.resolution]));
 ran++;
}
for(const chapter of ['lb','opening','predation','post'])for(const role of roles)for(let seed=0;seed<8;seed++){
 const s=run(role,seed,chapter);
 assert.equal(s.status,'cleared',JSON.stringify([role,seed,chapter,s.time,s.resolution]));
 ran++;
}
console.log('P4A coach routes: '+ran+' full and checkpoint role × layout/rotation runs passed');

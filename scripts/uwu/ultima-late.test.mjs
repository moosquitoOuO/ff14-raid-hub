import assert from 'node:assert/strict';
import {createTrial,roles} from '../../src/content/raids/uwu/realtime/engine.js';
import late from '../../src/content/raids/uwu/p5-ultima-late/simulator/phase.js';

const route=(role,chapter,t,seed,snap)=>{
 const west=[-28,-46],east=[27,-46],mid=[0,0],north=[0,-90],south=[0,68],g=[25,-37];
 const side=((seed>>>1)&1)===0?1:-1;
 const hot=role===(((seed>>>2)&1)?'H1':'H2'), jail=role===roles[2+((seed>>>4)%6)];
 const group1=['MT','ST','D1'].includes(role);
 if(chapter==='ann'){
  if(t<1.9)return west;
  if(t<4.25)return east;
  if(t<6.15)return west;
  if(t<13.4)return role==='D3'?(t<9.05?[-10,3]:t<11.4?[63,17]:[64,-67]):group1?(t<7.9||snap.units.some(u=>u.id==='green1')?g:[0,-58]):[-58,-36];
  if(t<18.35)return hot?south:role==='MT'&&(t<14.4||snap.units.some(u=>u.id==='green2'))?[31,-40]:north;
  if(t<23.15)return hot?[side*31,71]:[-side*28,-77];
  if(t<26.5){
   if(role==='MT'){const o=snap.units.find(x=>x.id==='green3');if(o)return [o.x,o.y];}
   return hot?[side*29,47]:[-side*27,-48];
  }
  if(t<32.4){
    if(role==='MT'){const o=snap.units.find(x=>x.id==='green4');if(o)return [o.x,o.y];}
    return hot?[side*26,47]:[-side*27,-48];
  }
  if(t<34.5)return hot?[side*26,67]:[-side*31,-67];
  if(t<38.5)return mid;
  return t<41.82&&role==='ST'?[49,0]:mid;
 }
 if(chapter==='sup'){
  if(t<14)return role==='MT'?[17,26]:role==='ST'?[-28,-25]:mid;
  if(t<15.3)return [-2,-36];
  if(t<18.2)return [-19,-20];
  if(t<19.05)return [-36,0];
  if(t<21.45)return [-61,0];
  if(t<24.65)return role==='ST'?[-38,-38]:[-36,0];
  return t<26.17?(role==='ST'?[-61,-38]:[-65,0]):mid;
 }
 if(chapter==='boom'){
  const first=role==='MT'?'AB':role==='ST'?'BC':'CD';
  if(t<4.02)return role==='MT'?[17,-17]:role==='ST'?[16,17]:[-16,17];
  const orbs=snap.units.filter(u=>u.id.startsWith('purple'+first));
  if(orbs.length)return [orbs[0].x,orbs[0].y];
  if(role==='MT'){
   const ad=snap.units.find(u=>u.id.startsWith('purpleAD'));
   if(ad)return [ad.x,ad.y];
  }
  return [26,-56];
 }
 if(chapter==='final'){
  const order=[['g','f','t'],['f','g','t'],['t','f','g']][(seed>>>8)%3];
  const i=Math.max(0,Math.floor((t-1)/15));
  if(i>2)return [0,-39];
  const local=t-(1+15*i), what=order[i];
  const m2=[0,-92], m3=[65,-63], between=[32.5,-77.5], target=order[0]==='g'?m3:m2;
  if(what==='g')return local<4.85?[0,-53]:local<10.05?[0,-36]:m2;
  if(what==='f')return local<3.55?m2:m3;
  return local<3.05?target:local<5.6?between:local<8.35?target:between;
 }
 return mid;
};
function run(role,chapter,seed){
 const trial=createTrial(late,{role,chapter,seed});trial.start();
 let last={};
 for(let n=0;n<8300&&trial.data().status==='running';n++){
  const t=trial.data().time+.00001;
  const stage=chapter==='all'?(t<45?['ann',0]:t<79?['sup',45]:t<105?['boom',79]:['final',105]):[chapter,0];
  const [x,y]=route(role,stage[0],t-stage[1],seed,trial.snapshot());
  const p=trial.data().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy),v=Math.min(1,d/(29*.02));
  function pulse(act,at,within=.1){at+=stage[1];if(Math.abs(t-at)<within&&!last[act+at]){trial.action(act);last[act+at]=true;}}
  if(stage[0]==='sup'){pulse('guard',5.7);pulse('guard',11.6);pulse('utility',4.15);pulse('utility',9.1);pulse('utility',27.8);pulse('hit',16.1);pulse('hit',17.1);pulse('hit',18.1);}
  if(stage[0]==='ann'){pulse('guard',23.4);pulse('guard',28.55);pulse('guard',40.15);pulse('utility',29.5);pulse('sprint',role==='D3'?9.1:13.55);}
  if(stage[0]==='boom'){pulse('utility',2.55);pulse('guard',5.8);pulse('guard',12.5);}
  if(stage[0]==='final'){pulse('guard',11);pulse('guard',26);pulse('guard',41);pulse('hit',49);pulse('hit',51);pulse('hit',53);}
  trial.advance(.02,d>0?{x:dx/d*v,y:dy/d*v}:{x:0,y:0});
 }
 return trial.snapshot();
}
for(const chapter of ['ann','sup','boom','final','all']) for(const seed of [0,1302,2584]){
 const results=roles.map(r=>{const s=run(r,chapter,seed);return [r,s.status,s.time,s.resolution,Math.round(s.player.hp)];});
 assert.ok(results.every(r=>r[1]==='cleared'),chapter+' '+seed+' '+JSON.stringify(results));
 console.log(chapter,seed,JSON.stringify(results));
}
for(const chapter of ['ann','sup','boom','final']){
 const trial=createTrial(late,{role:'MT',chapter,seed:0});trial.start();trial.advance(300,{});assert.equal(trial.snapshot().status,'failed');console.log('idle rejected',chapter,trial.snapshot().resolution);
}

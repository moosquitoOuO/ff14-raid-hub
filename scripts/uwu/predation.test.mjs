import assert from 'node:assert/strict';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
import phase from '../../src/content/raids/uwu/p4-ultima-early/simulator/phase.js';
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const rot=([x,y],s)=>{for(let i=0;i<(s&3);i++)[x,y]=[-y,x];return[x,y]};
function run(role,seed,chapter='all',skip=''){
 const stages={lb:30,opening:22,predation:21,post:46};
 const offsets={lb:0,opening:30,predation:52,post:73};
 const groups=chapter==='all'?Object.keys(stages):[chapter];
 const e=createTrial(phase,{role,chapter,seed});
 const pattern=(seed>>>2)&1;
 const queue=new Map;
 const add=(id,t,a)=>{
  if(groups.includes(id))queue.set(Math.round(((chapter==='all'?offsets[id]:0)+t)*100),a);
 };
 if(role==='D4')add('lb',6,'interact');
 if(role==='H2')add('lb',13.3,'interact');
 if(role==='D1')add('lb',18,'interact');
 if(role==='MT')add('lb',25,'interact');
 if(['MT','ST'].includes(role))add('opening',1,'utility');
 if(role==='ST')add('opening',11.6,'guard');
 if(role==='MT')add('opening',16,'guard');
 if(['MT','H2','D3'].includes(role)&&skip!=='mit')add('predation',8.5,'guard');
 if(role==='ST')add('post',skip==='swap'?28.1:30.4,'utility');
 if(role==='MT'){ add('post',32,'guard'); add('post',37,'utility'); }
 const track={
 D3:[[-38,59],[-57,44],[-72,24],[-79,2]],
 D4:[[38,59],[57,44],[72,24],[79,2]]
 };
 const a=pattern?[-91,-4]:[11,-91],b=pattern?[-91,8]:[-9,-91], follow=pattern?[-51,6]:[-6,-51];
 function target(id,x){
  if(id==='lb')return [0,5];
  if(id==='opening'){
   if(x<5.6 || x>17.67)return [0,15];
   return role==='MT'?[-38,-15]:role==='ST'?[37,-13]:[0,16];
  }
  if(id==='predation'){
   if(x<2)return [0,1];
   if(x<7.13)return rot(skip==='wrong'?b:a,seed);
   if(x<13.04||skip==='rain')return rot(b,seed);
   if(x<15.5)return rot(follow,seed);
   return ['D3','D4'].includes(role)?(role==='D3'?[-24,45]:[24,45]):[0,8];
  }
  if(id==='post'){
   if(x<12.34&&track[role]){
    let j=0;while(j<3&&x>=4.9+j*2.48+.05)j++;return track[role][j];
   }
   if(x<12.6)return [0,-9];
   if(x<17.5)return role==='MT'?[22,-26]:[17,-18];
   if(x<24.24)return [34,-34];
   if(x<26.01)return skip==='late'? [34,-34]:[24,-47];
   if(x<35.74)return role==='MT'?[40,18]:[0,-6];
   if(x<39.12)return [3,-2];
   if(x<41.62)return [24,-2];
   return [4,-2];
  }
 }
 e.start();
 for(let f=0;f<Math.ceil(e.data().duration*100);f++){
  if(!['running'].includes(e.data().status))break;
  if(queue.has(f))e.action(queue.get(f));
  const d=e.data(), t=f/100, it=groups.findIndex(id=>t<(chapter==='all'?offsets[id]:0)+stages[id]), id=groups[it], x=t-(chapter==='all'?offsets[id]:0);
  const [tx,ty]=target(id,x),dx=tx-d.player.x,dy=ty-d.player.y;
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
for(const [role,seed,chapter,skip,reason] of [
 ['MT',0,'predation','wrong',/火神第一拍/],['H2',4,'predation','mit',/團減/],
 ['D2',5,'predation','rain',/羽雨/],['ST',0,'post','swap',/掛彈/],['D1',0,'post','late',/第二拍/]
]){
 const s=run(role,seed,chapter,skip);assert.equal(s.status,'failed',JSON.stringify(s));assert.match(s.resolution,reason);
}
console.log('P4A actual engine: '+ran+' full continuous role × layout/rotation runs and 5 negative controls passed');

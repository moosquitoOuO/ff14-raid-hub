import assert from 'node:assert/strict';
import phase from '../../src/content/raids/uwu/p2-ifrit/simulator/phase.js';
import {createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
const mod=n=>(n%8+8)%8;
const heading=(i,r)=>[Math.sin(i*Math.PI/4)*r,-Math.cos(i*Math.PI/4)*r];
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function make(chapter,role,seed){
 const trial=createTrial(phase,{role,chapter,seed});
 const initial=trial.snapshot();
 function simulate(route,acts=[]){
  let step=0,actIndex=0,p=[initial.player.x,initial.player.y];
  trial.start();
  while(trial.data().status==="running"){
   const {time,player}=trial.data(),dt=.02;
   while(step<route.length&&route[step][0]<=time+.000001)p=route[step++][1];
   while(actIndex<acts.length&&acts[actIndex][0]<=time+.000001)trial.action(acts[actIndex++][1]);
   const dx=p[0]-player.x,dy=p[1]-player.y,d=Math.hypot(dx,dy),factor=d<.001?0:Math.min(1/d,1/(29*dt));
   trial.advance(dt,{x:dx*factor,y:dy*factor});
  }
  const result=trial.snapshot();
  return result.status==="cleared"?[]:[[result.time,result.resolution]];
 }
 return {trial,simulate};
}
for(let i=0;i<8;i++)for(let b=0;b<4;b++)for(let h=0;h<2;h++){
 const seed=(i<<5)|(b<<11)|(h<<13), role=h===0?"H2":"H1", shift=4;
 const routes=[[5.45,heading(i+shift+1,73)]];
 if(b%2)routes.push([8.25,heading(i+shift+2,73)]);
 assert.deepEqual(make('dash',role,seed).simulate(routes),[],`${i}/${b}/${h}`);
}
for(let i=0;i<8;i++){
 const seed=(i<<5)|(1<<11);
 assert.match(make('dash','D1',seed).simulate([[4.55,heading(i+2,73)]])[0]?.[1]??'',/四連衝/);
 assert.match(make('dash','D1',seed).simulate([[5.45,heading(i+1,73)]])[0]?.[1]??'',/追加十字/);
}
for(let entry=0;entry<4;entry++) for(const flip of [0,2]){
 const seed=(entry<<2)|flip, side=mod(entry*2+(flip?2:6)), at=heading(side,72),
  party=heading(entry*2+4,17),tank=heading(entry*2,29);
 assert.deepEqual(make('entry','D1',seed).simulate([[0,at],[4.4,party]],[[7,'guard']]),[]);
 assert.deepEqual(make('entry','MT',seed).simulate([[0,at],[4.4,party]],[[7,'guard'],[15.3,'utility']]),[]);
 assert.deepEqual(make('entry','ST',seed).simulate([[0,at],[4.4,party],[8.2,tank]],[[10.8,'utility'],[12.8,'guard']]),[]);
 assert.match(make('entry','D1',seed).simulate([])[0]?.[1]??'',/入場/);
}
console.log('PASS 64 role-pattern dash routes; 16 unsafe dash routes; 24 entry routes and 8 unsafe entries');
for(let st=0;st<8;st++){
 const seed=st<<5, lanes=[5,2,7,0].map(k=>mod(k+st)), points=lanes.map((l,k)=>heading(l,k<2?68:57));
 for(const [role,k] of [['D3',0],['D4',1]]){
  const near=heading(lanes[k],73), far=heading(lanes[k+2],63);
  function dodge(i){const [x,y]=points[i], [a,b]=heading(lanes[i]+(k===0?2:-2),25);return [x+a,y+b]}
  const route=[[0,near],[4.86,dodge(k)],[6.13,near],[7.66,dodge(k)],[8.92,far],[12.16,dodge(k+2)],[13.43,far],[15.06,dodge(k+2)],[16.33,points[k+2]],[20+(k+2)*4.2+.7,[0,0]]];
  const atk=20+(k+2)*4.2+.45;
  assert.deepEqual(make('nails',role,seed).simulate(route,[[atk,'hit']]),[],`Nails ${st} ${role}`);
 }
 assert.match(make('nails','D3',seed).simulate([])[0]?.[1]??'',/火柱|地火/);
 const diag=st%2?st:mod(st-1);
 const group=heading(diag,42), tank=heading(diag,55), stack=heading(diag,38);
 assert.deepEqual(make('awake','MT',seed).simulate([[0,tank],[15.8,stack],[20.25,heading(st,73)]],[[1.1,'utility']]),[],`Awake MT ${st}`);
 assert.deepEqual(make('awake','D2',seed).simulate([[0,group],[16.1,stack],[20.25,heading(st,73)]]),[],`Awake D2 ${st}`);
 assert.deepEqual(make('awake','H1',seed).simulate([[0,heading(diag+4,84)],[15.37,heading(diag+6,81)],[20.25,heading(st,73)]],[[2,'utility']]),[],`Awake H1 ${st}`);
 assert.deepEqual(make('awake','H2',seed).simulate([[0,group],[15.37,heading(diag+2,82)],[20.25,heading(st+4,73)]],[[2,'utility']]),[],`Awake H2 ${st}`);
}
console.log('PASS nail baits/attack, missed growth and awake roles across all rotations');
for(let st=0;st<8;st++){
 const seed=st<<5, diag=st%2?st:mod(st-1), tank=mod(diag+4), team=heading(tank+4,24), retreat=heading(tank+2,88), baits=[0,1,2,3].map(i=>heading(tank+2+i,79));
 for(const role of ['MT','ST','D4','H1']){
  let route,actions=[];
  if(role==='D4')route=[[0,team],[6.59,baits[0]],[9.04,baits[1]],[11.66,baits[2]],[14.27,baits[3]],[16.86,team],[21.19,retreat],[25.74,[0,0]]];
  else if(role==='MT'){route=[[0,heading(tank,29)],[6.23,team],[21.19,retreat]];actions=[[3.7,'guard']];}
  else route=[[0,team],[21.19,retreat]];
  assert.deepEqual(make('tail',role,seed).simulate(route,actions),[],`Tail ${st} ${role}`);
 }
 assert.match(make('tail','D4',seed).simulate([[0,team],[6.59,baits[0]],[9.04,baits[1]],[11.66,baits[2]],[14.27,baits[3]],[16.86,team],[21.19,retreat]])[0]?.[1]??'',/未拾取/);
}
console.log('PASS continuous tail routes and physical D4 walk-over pickup across all rotations');
for(const seed of [0,32,64,96,128,160,192,224]){
 const st=(seed>>>5)%8, diag=st%2?st:mod(st-1), tank=mod(diag+4), party=heading(4,17);
 const nail2=heading(st+2,68), team=heading(tank+4,24), retreat=heading(tank+2,88);
 const route=[
  [0,heading(6,72)],[4.4,party],[20.1,[0,0]],[37,nail2],[45,[0,0]],
  [59,heading(diag,42)],[75.1,heading(diag,38)],[79.3,heading(st,73)],
  [90.5,heading(st+1,73)],[102.5,[0,0]],
  [106.5,team],[127.65,retreat]
 ];
 assert.deepEqual(make('all','D2',seed).simulate(route,[[7,'guard'],[44.65,'hit']]),[],`All D2 ${st}`);
}
console.log('PASS entire phase without resets/stops, 8 seeded D2 routes');

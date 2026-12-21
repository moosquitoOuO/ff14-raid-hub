import assert from 'node:assert/strict';
import phase from '../../src/content/raids/uwu/p2-ifrit/simulator/phase.js';
import {contains,createTrial} from '../../src/content/raids/uwu/realtime/engine.js';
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
 assert.deepEqual(make('entry','D1',seed).simulate([[0,at],[5.35,party]],[[7,'guard']]),[]);
 assert.deepEqual(make('entry','MT',seed).simulate([[0,at],[5.35,party]],[[7,'guard'],[15.3,'utility']]),[]);
 assert.deepEqual(make('entry','ST',seed).simulate([[0,at],[5.35,party],[8.2,tank]],[[10.8,'utility'],[12.8,'guard']]),[]);
 // The two holes are both clear of Radiant Plume. Only the lateral hole is clear of the charge.
 const {trial}=make('entry','D1',seed);
 trial.start(); trial.advance(2,{x:0,y:0});
 const hazards=trial.snapshot().activeDangers;
 const flames=hazards.find(d=>d.label==='入場炎柱');
 const charge=hazards.find(d=>d.label==='入場火神直衝');
 assert.equal(flames.shape.holes.length,2);
 assert.ok(flames.start<charge.end&&charge.end<flames.end);
 for(let step=0;step<8;step++){
  const [x,y]=heading(step,80);
  assert.equal(contains(flames.shape,{x,y}),step!==side&&step!==mod(entry*2+4));
 }
 const [x,y]=heading(side,80);
 assert.equal(contains(charge.shape,{x,y}),false);
 const fake=heading(entry*2+4,80), wrong=heading(side+4,80);
 assert.equal(contains(charge.shape,{x:fake[0],y:fake[1]}),true);
 for(const flank of [-24,24]){
  const [dx,dy]=heading(entry*2+2,flank);
  const shoulder={x:fake[0]+dx,y:fake[1]+dy};
  assert.equal(contains(flames.shape,shoulder),false);
  assert.equal(contains(charge.shape,shoulder),true);
  assert.deepEqual(make('entry','D1',seed).simulate([[0,[shoulder.x,shoulder.y]]]),[[4.3,'入場火神直衝']]);
 }
 assert.deepEqual(make('entry','D1',seed).simulate([[0,fake]]),[[4.3,'入場火神直衝']]);
 assert.deepEqual(make('entry','D1',seed).simulate([[0,wrong]]),[[5.3,'入場炎柱']]);
 assert.deepEqual(make('entry','D1',seed).simulate([[0,at],[4.4,party]],[[7,'guard']]),[[5.3,'入場炎柱']]);
 assert.match(make('entry','D1',seed).simulate([])[0]?.[1]??'',/入場/);
}
console.log('PASS 64 role-pattern dash routes; 16 unsafe dash routes; 24 entry clears, 48 unsafe entries, and both drawn gaps in all 8 variants');
for(let st=0;st<8;st++){
 const seed=st<<5, lanes=[5,2,7,0].map(k=>mod(k+st)), points=lanes.map((l,k)=>heading(l,k<2?68:57));
 for(const [role,k] of [['D3',0],['D4',1]]){
  const sign=k===0?1:-1, n=lanes[k], f=n+2*sign;
  const way=[
   [4.8,n-sign*.38,72],[7.6,n+sign*.35,72],[12.1,f-sign*.40,66],
   [15,f+sign*.18,66],[17.2,f+sign*.24,28],
  ];
  const route=[[0,heading(way[0][1],way[0][2])]];
  for(let i=0;i<way.length-1;i++){
   const [a,ad,ar]=way[i], [b,bd,br]=way[i+1];
   assert.ok(sign*(bd-ad)>0,"must move forward along the side");
   for(let t=a;t<b;t+=.02){const part=Math.min(1,(t-a+.02)/(b-a));const f=i===2?(part<.67?part*1.31:.8777+(part-.67)*(.1223/.33)):part;route.push([t,heading(ad+(bd-ad)*f,ar+(br-ar)*f)]);}
  }
  route.push([17.24,points[k+2]],[20+(k+2)*4.2+.7,[0,0]]);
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
// Read the active telegraph from the actual simulation. It stays around until
// the whole dodge window has elapsed, and the grown nail changes on impact only.
{
 const {trial}=make('nails','D2',0);
 trial.start();trial.advance(4.82,{x:0,y:0});
 const p=trial.snapshot();
 const circle=p.activeDangers.find(d=>d.label==='地火');
 assert.equal(circle.shape.r,23);
 assert.ok(Math.abs(circle.end-circle.start-1.95)<1e-8);
 assert.match(p.units.find(u=>u.id==='nail0').label,/0\/2/);
 trial.advance(1.83,{x:0,y:0});
 assert.match(trial.snapshot().units.find(u=>u.id==='nail0').label,/0\/2/);
 trial.advance(.2,{x:0,y:0});
 assert.match(trial.snapshot().units.find(u=>u.id==='nail0').label,/1\/2/);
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
  [0,heading(6,72)],[5.35,party],[20.1,[0,0]],[37,nail2],[45,[0,0]],
  [59,heading(diag,42)],[75.1,heading(diag,38)],[79.3,heading(st,73)],
  [90.5,heading(st+1,73)],[102.5,[0,0]],
  [106.5,team],[127.65,retreat]
 ];
 assert.deepEqual(make('all','D2',seed).simulate(route,[[7,'guard'],[44.65,'hit']]),[],`All D2 ${st}`);
}
console.log('PASS entire phase without resets/stops, 8 seeded D2 routes');

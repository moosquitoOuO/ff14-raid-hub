import assert from "node:assert/strict";
import phase from "../../src/content/raids/uwu/p3-titan/simulator/phase.js";
import {contains,createTrial} from "../../src/content/raids/uwu/realtime/engine.js";
const all=["MT","ST","H1","H2","D1","D2","D3","D4"];
const T=(role,chapter="gaol",seed=0)=>{const t=createTrial(phase,{role,chapter,seed});t.start();return t};
function till(t,goal){
 const s=t.snapshot();
 if(goal>s.time)t.advance(goal-s.time,{x:0,y:0});
}
function go(t,goal,p){
 const s=t.snapshot(), delta=[p[0]-s.player.x,p[1]-s.player.y], dist=Math.hypot(...delta), d=dist/29;
 assert.ok(s.time+d<=goal+.005, `${s.role} ${s.time}s need ${d.toFixed(2)}s to reach ${p} before ${goal}s`);
 if(d>.0001)t.advance(d,{x:delta[0],y:delta[1]});
 till(t,goal);
}
function current(t,what="running"){
 const s=t.snapshot();
 assert.equal(s.status,what,s.role+" @ "+s.time+": "+s.resolution);
 return s;
}
const point=p=>({x:p[0],y:p[1]});
function best(t, wanted, duration, extra, extent=76){
 const s=t.snapshot(), from=[s.player.x,s.player.y];
 let chosen;let bestCost=1e9;
 for(let x=-extent;x<=extent;x+=1)for(let y=-extent;y<=extent;y+=1){
  const p=[x,y];
  if(Math.hypot(x,y)>(s.radius-3)||Math.hypot(x-from[0],y-from[1])>28.5*duration)continue;
  if(s.activeDangers.some(d=>contains(d.shape,point(p))))continue;
  if(extra&&!extra(p))continue;
  const c=Math.hypot(x-wanted[0],y-wanted[1]);
  if(c<bestCost){chosen=p;bestCost=c;}
 }
 assert.ok(chosen,t.snapshot().time+"s "+wanted.join(",")+" has no reachable safe spot");
 return chosen;
}
const rot=(p,seed)=>{
 const n=((seed>>>3)&3)*Math.PI/2,c=Math.round(Math.cos(n)),s=Math.round(Math.sin(n));
 return [p[0]*c-p[1]*s,p[0]*s+p[1]*c];
};
function gaol(r,seed,provided){
 const shift=(v)=>v+(provided?24:-2);
 const t=provided??T(r,"gaol",seed),m=seed&1?-1:1, p=(x,y)=>rot([x,y],seed);
 const dead=["ST","D1","D2","D3"].includes(r);
 if(!dead){
  go(t,shift(7.9),p(m*5,-37));current(t);
  till(t,shift(8.3));current(t);
  assert.ok(Math.hypot(t.snapshot().player.x-p(m*26,55)[0],t.snapshot().player.y-p(m*26,55)[1])<5);
  go(t,shift(11.8),p(-m*22,-15));current(t);
  till(t,shift(12.1));
  t.action("utility");
  // Land on another valid open region, then place the patient's actual prison.
  const q=best(t,p(-m*7,-25),3,p=>Math.hypot(p[0]-rot([0,-62],seed)[0],p[1]-rot([0,-62],seed)[1])>16);
  go(t,shift(15.12),q);current(t);
  const frac={D4:.13,H1:.40,H2:.68}[r];
  const a=frac?p(m*27*frac,-62+119*frac):p(-m*42,-3);
  go(t,shift(18.61),a);current(t);
  if(r==="MT"){
   till(t,shift(19.12));
   const blast=p(-m*40,50);
   const b=best(t,blast,2.95,q=>[.13,.40,.68,1].every(f=>{const c=p(m*27*f,-62+119*f);return Math.hypot(q[0]-c[0],q[1]-c[1])>15}));
   go(t,shift(22.12),b);
   current(t);
  } else{
   assert.equal(t.snapshot().player.locked,true);
   till(t,shift(24.85));
   current(t);
  }
 }else{
  t.action("interact");
  assert.ok(t.snapshot().player.locked);
 }
 till(t,shift(25.11));current(t);
 if(dead)t.action("interact");
 assert.equal(t.snapshot().player.locked,false);
 go(t,shift(30.99),p(-m*43,38));current(t);
 if(!provided){till(t,35.01);current(t,"cleared");}
}
for(const role of all)for(const seed of [0,1,8,9,16,17,24,25])gaol(role,seed);
const lost=T("MT");go(lost,5.8,[-6,-37]);till(lost,6.3);current(lost,"failed");assert.match(lost.snapshot().resolution,/落石|空隙/);
const wait=T("ST");till(wait,29.01);current(wait,"failed");assert.match(wait.snapshot().resolution,/起身/);
const awaken=T("H1","woken");till(awaken,3.41);current(awaken,"failed");assert.match(awaken.snapshot().resolution,/大地之重/);
console.log("Titan real fixed-step engine: 64 gaol clear runs (8 roles × four orientations × 2 gaps); wrong gap, no rez and stationary Weight failed.");
function aimsDouble(t,start,p){
 till(t,start+.02);
 const s=current(t), drawn=s.activeDangers.filter(d=>d.label==="覺醒衝拳・第一波");
 assert.equal(drawn.length,5);
 // Start close to one first-wave lane instead of hiding behind boss.
 const aim=best(t,p,2.89);
 go(t,start+3.04,aim);current(t);
 const now=t.snapshot();
 assert.ok(!now.activeDangers.find(d=>d.label.includes("第二波")));
 let dest;let distance=1e9;
 const player=point([now.player.x,now.player.y]);
 for(const d of drawn){
  for(let f=.34;f<=.79;f+=.016){
   const s=d.shape,q=[s.x1+(s.x2-s.x1)*f,s.y1+(s.y2-s.y1)*f],dist=Math.hypot(q[0]-player.x,q[1]-player.y);
   if(dist<distance&&Math.hypot(...q)<now.radius-4){dest=q;distance=dist}
  }
 }
 assert.ok(dest&&distance<48);
 go(t,start+5.05,dest);current(t);
}
function awakeTest(r,seed,provided){
 const t=provided??T(r,"woken",seed),m=seed&1?-1:1,p=(x,y)=>rot([x*m,y],seed);
 const base=provided?61:0;
 const at=(x)=>base+x;
 till(t,at(1.04));go(t,at(3.5),p(-44,15));current(t);
 aimsDouble(t,at(5),p(-28,39));
 till(t,at(12.05));go(t,at(16.05),rot([-43,16],seed));current(t);
 till(t,at(21.05));current(t);
 if(r.startsWith("D")){
  t.action("hit");till(t,at(21.76));t.action("hit");
 }
 till(t,at(26.1));current(t);
 go(t,at(33.92),rot([-60,5],seed));
 for(const [n,coord] of [[35.1,[-62,25]],[37.1,[-44,47]],[39.1,[-19,62]]]){
  till(t,at(n));go(t,at(n+1.94),rot(coord,seed));current(t);
 }
 aimsDouble(t,at(41.5),p(-29,39));
 if(r==="D1"){
  till(t,at(47.02));go(t,at(51.2),rot([0,-62],seed));t.action("interact");
 }
 till(t,at(52.02));current(t,"cleared");
}
for(const r of all)for(const seed of [0,1,8,9,32,40])awakeTest(r,seed);
console.log("Titan actual engine: 48 complete awakened runs including mirrored second invisible Landslide and D1 pickup.");

function full(r,seed){
 const t=T(r,"all",seed),p=(x,y)=>rot([x,y],seed), m=seed&1?-1:1;
 go(t,5.3,p(0,76));current(t);
 if(r==="D4"){go(t,8,p(1,17));current(t);}
 else if(r==="MT")go(t,9,p(0,-21));
 else go(t,8,p(0,21));
 if(r==="MT"){till(t,10.65);t.action("guard");}
 till(t,13.7);current(t);
 go(t,15.66,p(0,23));go(t,17.65,p(-22,28));current(t);
 till(t,19.55);
 if(!["ST","D1","D2","D3"].includes(r))go(t,22.04,p(-21,50));else till(t,22.04);
 current(t);
 if(!["ST","D1","D2","D3"].includes(r))go(t,26.01,p(0,49));else till(t,26.01);
 current(t);gaol(r,seed,t);awakeTest(r,seed,t);
}
for(const r of all)for(const seed of [0,1,8,9])full(r,seed);
console.log("Titan actual engine: 32 full sequences, no pauses or menu decisions.");

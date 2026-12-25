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
function gaol(r,seed,provided,far="nominal"){
 const offset=provided?0:26, t=provided??T(r,"gaol",seed), m=seed&1?-1:1, p=(x,y)=>rot([x,y],seed), when=v=>v-offset;
 const dead=["ST","D1","D2","D3"].includes(r);
 const rock=p(m*19,55), barrels=[p(0,-38),p(0,-2),p(m*17,31)];
 if(!dead){
  go(t,when(31.7),p(m*3.9,-38));current(t);
  till(t,when(32.24)); current(t);
  assert.ok(Math.hypot(t.snapshot().player.x-rock[0],t.snapshot().player.y-rock[1])<8);
  go(t,when(34.21),p(m*48,22));current(t);
  const startD4=t.snapshot().units.find(u=>u.id==="D4");
  till(t,when(34.28));t.action("utility");
  const i=["D4","H1","H2"].indexOf(r);
  const placement=far==="centered"?p(0,31):far==="offCenter"?p(m*23,28):i>=0?barrels[i]:p(m*62,4);
  // Head toward the placement during the tell, using the nearest safe side
  // of any red lane, rather than waiting at the bait until impact.
  const launch=t.snapshot().player;
  const q=best(t,placement,2.99,([x,y])=>!contains({
   kind:"line",x1:launch.x,y1:launch.y,x2:x,y2:y,width:58
  },point(rock)));
  go(t,when(37.37),q);current(t);
  if(startD4){
   const observed=t.snapshot().units.find(u=>u.id==="D4");
   const d4Y=p(0,-38);
   assert.ok(Math.hypot(observed.x-d4Y[0],observed.y-d4Y[1])+12<
    Math.hypot(startD4.x-d4Y[0],startD4.y-d4Y[1]),"D4 runs in during the first cast rather than waiting for impact");
  }
  go(t,when(40.27),placement);current(t);
  if(far==="centered"){
   till(t,when(47.2));current(t,"failed");assert.match(t.snapshot().resolution,/沒有炸到 H2/);return;
  }
  if(r==="MT"){
   till(t,when(43.12));
   const b=best(t,p(m*58,33),2.87,q=>[...barrels,rock].every((c,i)=>Math.hypot(q[0]-c[0],q[1]-c[1])>(i===3?28:38)+1));
   go(t,when(46.12),b);current(t);
  }else{
   assert.equal(t.snapshot().player.locked,true);
   const npc=()=>t.snapshot().units.find(u=>u.id==="MT");
   till(t,when(43.1));const cast=npc();
   for(let f=43.18;f<47.54;f+=.18){
    till(t,when(f));current(t);
    const {x,y}=t.snapshot().units.find(u=>u.id==="MT");
    const [fx,fy]=p(m,0);
    const flank=x*fx+y*fy;
    assert.ok(flank>=43-.01,"NPC MT must not cross the middle before the chain explodes");
   }
   till(t,when(47.52));current(t);
   const mt=npc(), [bx,by]=p(0,-62);
   const heading=Math.atan2(cast.y-by,cast.x-bx);
   assert.ok(Math.hypot(mt.x-cast.x,mt.y-cast.y)>12,"NPC MT must actually move off its bait");
   for(let j=0;j<barrels.length;j++){
    const actual=j===i?placement:barrels[j];
    assert.ok(Math.hypot(mt.x-actual[0],mt.y-actual[1])>38,
     "NPC MT must avoid the actual gaol placement, not just its ideal marker");
   }
   assert.ok([-1.48,-.74,0,.74,1.48].every(d=>!contains({
    kind:"line",x1:bx,y1:by,x2:bx+145*Math.cos(heading+d),y2:by+145*Math.sin(heading+d),width:27
   },mt)),"NPC MT endpoint remains clear of all five locked rays");
   till(t,when(48.85));current(t);
  }
 }else{
  t.action("interact");assert.ok(t.snapshot().player.locked);
 }
 till(t,when(49.11));current(t);
 if(dead)t.action("interact");
 assert.equal(t.snapshot().player.locked,false);
 go(t,when(54.99),p(-53,29));current(t);
 if(!provided){till(t,35.01);current(t,"cleared");}
}
for(const role of all)for(const seed of [0,1,8,9,16,17,24,25])gaol(role,seed);
for(const seed of [0,1,8,9,16,17,24,25]){
 gaol("H2",seed,undefined,"centered");
 gaol("H2",seed,undefined,"offCenter");
}
const lost=T("MT");go(lost,5.78,[-3.9,-38]);till(lost,6.31);current(lost,"failed");assert.match(lost.snapshot().resolution,/落石|空隙/);
const standInGap=T("MT");
go(standInGap,5.72,[3.9,-38]);till(standInGap,6.26);current(standInGap);
till(standInGap,9.73);current(standInGap,"failed");
assert.match(standInGap.snapshot().resolution,/缺口後補落石/);
const wait=T("ST");till(wait,29.01);current(wait,"failed");assert.match(wait.snapshot().resolution,/起身/);
const awaken=T("H1","woken");till(awaken,3.41);current(awaken,"failed");assert.match(awaken.snapshot().resolution,/大地重壓/);
console.log("PASS opening two-row rocks and gaol chain in 64 role × rotated/mirrored paths, plus wrong gap and early movement negatives");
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
function late(r,seed,provided){
 const t=provided??T(r,"woken",seed),m=seed&1?-1:1,p=(x,y)=>rot([x*m,y],seed);
 const at=x=>x+(provided?61:0);
 till(t,at(1.04));go(t,at(2.57),best(t,p(44,8),1.47));current(t);
 till(t,at(3.18));go(t,at(4.67),best(t,p(33,25),1.43));current(t);
 aimsDouble(t,at(5),p(41,16));
 till(t,at(12.04));go(t,at(16.06),rot([-43,16],seed));current(t);
 till(t,at(21.05));current(t);
 if(r.startsWith("D")){t.action("hit");till(t,at(21.76));t.action("hit");}
 else till(t,at(24.55));
 till(t,at(24.56));
 const a=t.snapshot().activeDangers;
 assert.equal(a.length,5);
 const aim=best(t,rot([-43,16],seed),1.9);
 go(t,at(26.54),aim);current(t);
 const s=t.snapshot(),here=[s.player.x,s.player.y];
 let dest,cost=1e6;
 for(const {shape:h} of a)for(let i=30;i<120;i++){
  const q=mix2([h.x1,h.y1],[h.x2,h.y2],i/151), d=Math.hypot(q[0]-here[0],q[1]-here[1]);
  if(d<cost&&Math.hypot(...q)<70){dest=q;cost=d}
 }
 go(t,at(28.53),dest);current(t);
 const per=i=>{
  const k=r==="MT"?-1:1, a=-.86+k*i*.66;
  return rot([75*Math.sin(a),-75*Math.cos(a)],seed);
 };
 go(t,at(34.95),per(0));till(t,at(35.02));
 const firstSplit=t.snapshot().activeDangers.filter(x=>x.label.includes("誘導"));
 assert.equal(firstSplit.length,4);
 assert.ok(firstSplit.every(d=>Math.hypot(d.shape.x-per(0)[0],d.shape.y-per(0)[1])<18),"first Weight stacks before peel");
 go(t,at(37.02),per(1));current(t);
 till(t,at(37.12));go(t,at(39.13),per(2));current(t);
 go(t,at(40.93),per(3));current(t);
 const live=t.snapshot().activeDangers;
 assert.equal(live.filter(x=>x.label.includes("主坦誘導")).length,1);
 assert.equal(live.filter(x=>x.label.includes("大隊誘導")).length,3);
 assert.ok(live.some(x=>x.label==="覺醒衝拳・第一波"));
 const tak=best(t,per(3),2.8);go(t,at(43.13),tak);current(t);
 const sa=t.snapshot(), pos=[sa.player.x,sa.player.y];
 let target,dst=Infinity;
 for(const {shape:h} of live.filter(x=>x.label.includes("第一波")))for(let i=36;i<130;i++){
  const q=mix2([h.x1,h.y1],[h.x2,h.y2],i/151),d=Math.hypot(q[0]-pos[0],q[1]-pos[1]);
  if(d<dst&&Math.hypot(...q)<77){target=q;dst=d}
 }
 if(dst<55)go(t,at(45.14),target);else till(t,at(45.14));current(t);
 if(r==="D1"){till(t,at(47.05));go(t,at(51.7),rot([0,-62],seed));}
 till(t,at(52.02));current(t,"cleared");
}
const mix2=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
for(const r of ["MT","H1","D1","D3"])for(const seed of [0,1,8,9,32,40])late(r,seed);
console.log("24 late role and orientation scenarios passed using actual movement.");

function full(r,seed){
 const t=T(r,"all",seed),p=(x,y)=>rot([x,y],seed), m=seed&1?-1:1;
 go(t,5.3,p(0,76));current(t);
 if(r==="D4"){go(t,8,p(1,17));current(t);}
 else if(r==="MT")go(t,9,p(0,-21));
 else go(t,8,p(0,21));
 if(r==="MT"){till(t,10.65);t.action("guard");}
 till(t,13.7);current(t);
 go(t,15.66,p(0,23));go(t,17.65,best(t,p(-29,47),1.88));current(t);
 till(t,19.55);
 if(!["ST","D1","D2","D3"].includes(r))go(t,22.04,best(t,p(-24,52),2.37));
 else {
  const w=t.snapshot(), spots=w.activeDangers.filter(d=>d.label==="第二輪大地重壓").map(d=>d.shape).sort((a,b)=>Math.hypot(a.x-w.player.x,a.y-w.player.y)-Math.hypot(b.x-w.player.x,b.y-w.player.y));
  assert.equal(spots.length,4);go(t,22.04,[spots[0].x,spots[0].y]);
 }
 current(t);
 if(!["ST","D1","D2","D3"].includes(r))go(t,26.01,p(0,49));else till(t,26.01);
 current(t);gaol(r,seed,t);late(r,seed,t);
}
for(const r of all)for(const seed of [0,1,8,9])full(r,seed);
console.log("Titan actual engine: 32 full sequences, no pauses or menu decisions.");
const bot=(trial,r)=>trial.snapshot().units.find(u=>u.id===r);
const between=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const seed of [0,1,8,9,16,17,24,25]){
 const t=T("MT","gaol",seed),m=seed&1?-1:1,p=(x,y)=>rot([x,y],seed);
 till(t,0);
 assert.deepEqual(t.snapshot().units.filter(u=>u.waymark).map(u=>[u.label,u.x,u.y]),[["A",0,-36],["B",36,0],["C",0,36],["D",-36,0],["1",0,0],["2",0,-92],["3",65,-63]]);
 assert.equal(t.snapshot().units.filter(u=>/^rock[0-9]/.test(u.id)).length,0);
 go(t,2.37,p(m*3,-18));
 const field=t.snapshot().activeDangers.filter(d=>d.label==="擊退落進落石");
 assert.equal(field.length,5);
 assert.equal(field.filter(d=>Math.hypot(d.shape.x-p(19,24)[0],d.shape.y-p(19,24)[1])<.01||Math.hypot(d.shape.x-p(-19,24)[0],d.shape.y-p(-19,24)[1])<.01).length,2);
 assert.ok(field.every(d=>d.shape.r===28));
 assert.ok(field.every(d=>!contains(d.shape,point(p(m*19,55)))));
 // Outer explosions overlap adjacent inner ones, but the interior of the missing slot is clear.
 assert.ok(field.some(d=>contains(d.shape,point(p(-m*19,39)))));
 go(t,5.72,p(m*3.9,-38));
 const before=bot(t,"D4");
 assert.ok(t.snapshot().player.locked,"Upheaval stuns before knockback");
 till(t,5.94);
 const mid=bot(t,"D4");till(t,6.20);
 const landed=bot(t,"D4");
 assert.ok(between(before,mid)>20&&between(mid,landed)>20,"animated knockback");
 assert.ok(Math.hypot(landed.x-p(m*19,55)[0],landed.y-p(m*19,55)[1])<8);
 till(t,6.22);
 assert.equal(t.snapshot().units.filter(u=>/^gaolMark/.test(u.id)).length,3,"actual Rock Throw targets marked before first cast/Burst");
 assert.equal(t.snapshot().units.filter(u=>/^rock[0-9]/.test(u.id)).length,5);
 till(t,6.26);
 go(t,8.21,p(m*48,22));till(t,8.28);
 assert.ok(t.snapshot().units.find(u=>u.id==="gaolAim2"),"H2 can read the placement as soon as the party is free to move");
 const fans=t.snapshot().activeDangers.filter(d=>d.label==="封桶前・第一波衝拳");
 assert.equal(fans.length,5);
 assert.ok(fans.every(d=>d.shape.width===27));
 const safe=best(t,p(m*49,1),3);
 go(t,11.37,safe);current(t);
 const sixth=bot(t,"lastRock");
 assert.ok(between(sixth,point(p(m*19,55)))<.01,"sixth lands exactly in the fixed gap");
 assert.equal(t.snapshot().units.filter(u=>/^rock[0-9]/.test(u.id)).length,0);
 const after=bot(t,"D4");
 assert.ok(!fans.some(d=>contains(d.shape,after)),"AI did not dodge the same visible lines");
 go(t,14.27,p(m*62,4));current(t);
 const jailed=bot(t,"D4");
 assert.equal(t.snapshot().units.some(u=>/^gaolMark/.test(u.id)),false);
 till(t,17.13);
 assert.equal(t.snapshot().activeDangers.filter(d=>d.label==="封桶後・第二次可見衝拳").length,5);
 const next=best(t,p(m*58,33),2.86,q=>[p(0,-38),p(0,-2),p(m*17,31),p(m*19,55)].every((c,i)=>Math.hypot(q[0]-c[0],q[1]-c[1])>(i===3?28:38)+1));
 go(t,20.12,next);current(t);
 till(t,20.6);
 const overlap=t.snapshot().activeDangers;
 assert.ok(overlap.some(d=>d.label==="封桶後・第二次可見衝拳")&&overlap.some(d=>d.label==="三連石牢・連爆"));
 till(t,21.58);current(t);
 assert.equal(between(jailed,bot(t,"D4")),0,"does not move while encased");
}
console.log("Five overlapping rock bursts + mirrored physical gap; NPCs animate, dodge and remain locked in gaol.");
{
 function firstFanFor(mtSpot,seed=0){
  const t=T("MT","gaol",seed);
  go(t,5.72,[3.9,-38]);till(t,6.26);
  go(t,8.23,mtSpot);till(t,8.29);current(t);
  const center=t.snapshot().activeDangers.filter(d=>d.label==="封桶前・第一波衝拳")[2].shape;
  const actor=seed===0?t.snapshot().player:bot(t,"D4");
  assert.ok(contains(center,actor),"one actual role anchors the center line");
  return center;
 }
 const withGroup=firstFanFor([41,26]), sittingFurtherForward=firstFanFor([54,20]);
 assert.ok(Math.hypot(withGroup.x2-sittingFurtherForward.x2,withGroup.y2-sittingFurtherForward.y2)>8,"MT's exact snapshot anchors the fan when targeted");
 const a=firstFanFor([41,26],2),b=firstFanFor([54,20],2);
 assert.ok(Math.hypot(a.x2-b.x2,a.y2-b.y2)<.2,"when D4 is targeted MT must not drag the fan");
}

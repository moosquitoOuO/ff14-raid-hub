// XivStrat M8S1 P3 Quad Moonlight and cactbot r8s 436.7–457.7.
// BossMod MoonbeamsBite has 40 y length and 20 y full width; clones at
// cardinal edges point down either side of the central line.
const TH=['MT','ST','H1','H2'], DPS=['D1','D2','D3','D4'], all=[...TH,...DPS];
const cardinal=[[0,-11.7],[11.7,0],[0,11.7],[-11.7,0]];
const card=['A 北','B 東','C 南','D 西'];
const quadrant=(axis,index)=>axis===0?(index>0?'東':'西'):(index>0?'南':'北');
function layout(q,r,scale=1){
 const s=r===TH?DPS:TH;
 const z=Math.SQRT1_2;
 // Local right when facing the safe quadrant; left/right as seen from center.
 const turn=(x,y)=>[(q[0]*y-q[1]*x)*z*scale,(q[1]*y+q[0]*x)*z*scale];
 return Object.fromEntries([
  ...r.map((k,i)=>[k,turn([3.25,-3.25,8.1,-8.1][i],[3.85,3.85,8.55,8.55][i])]),
  ...s.map((k,i)=>[k,turn((i-1.5)*.3,11.7)]),
 ]);
}
export function moonlight(random){
 const start=Math.floor(random()*4), dir=random()<.5?1:-1;
 const spread1=random()<.5?TH:DPS, spread2=spread1===TH?DPS:TH;
 const safe=Array.from({length:2},()=>[random()<.5?-1:1,random()<.5?-1:1]);
 const shadows=Array.from({length:4},(_,i)=>{
  const side=(start+dir*i+4)%4,q=safe[i>>1],axis=side%2, sign=-q[axis];
  const [x,y]=cardinal[side];
  return {
   prop:{x,y,r:1,label:(i+1)+' '+card[side]+'・'+quadrant(axis,sign)+'刀',color:'#b8dfff'},
   hit:{kind:'rect',x:axis===0?sign*10:0,y:axis===1?sign*10:0,w:axis===0?20:40,h:axis===0?40:20,message:'中了分身 '+(i+1)+' 的'+quadrant(axis,sign)+'半場刀'},
  };
 });
 const p=shadows.map(o=>o.prop);
 const actor=(who)=>({marks:who,status:Object.fromEntries(all.map(k=>[k,who.includes(k)?'分散':'四人分攤']))});
 const pulse=(r)=>({
  ...actor(r),
  checks:[{kind:'spread',roles:r,r:6,message:'被分散圈波及'},{kind:'stack',target:(r===TH?DPS:TH).at(-1),roles:r===TH?DPS:TH,r:6,message:'四人分攤人數不符'}],
 });
 const [q1,q2]=safe;
 return [
  {name:'幻狼招來・等第一隻分身',sec:2},
  ...p.map((_,i)=>({name:'幻狼招來・分身 '+(i+1)+' 現身',sec:i===3?2:1,props:p.slice(0,i+1),targets:i>=1?layout(q1,spread1):undefined})),
  {name:'大地之怒・第一輪分散／分攤',sec:5.6,props:p,targets:layout(q1,spread1),...pulse(spread1)},
  ...shadows.map(({hit},i)=>({
   name:'幻狼劍・第 '+(i+1)+' 刀',sec:i===0?1.4:2,props:p.slice(i),hazards:[hit],
   ...(i<2?actor(spread1):actor(spread2)),
   targets:i===0?layout(q1,spread1,.55):i===1?layout(q1,spread1,.18):i===2?layout(q2,spread2,.6):layout(q2,spread2),
  })),
  {name:'大地之怒・第二輪分散／分攤',sec:1,targets:layout(q2,spread2),...pulse(spread2)},
 ];
}

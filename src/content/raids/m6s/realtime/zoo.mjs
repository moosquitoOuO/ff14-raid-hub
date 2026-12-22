import {arrowLayout} from './river.mjs';
import {obj,roles,dps,heals,tank,dist,mul,add,circle,point,hits} from './rules.mjs';
const w=[-16,0],e=[16,0],n=[0,-16],s=[0,16],se=[17,17];
const ms=(n)=>Math.round(n*1000);
const labels={fish:'羽魟',cat:'貓',horse:'馬',ram:'羊',squirrel:'松鼠'};
const origin=[0,0];
function toward(a,b,len){const d=dist(a,b);return d<=len?b.slice():add(a,mul(b.map((v,i)=>v-a[i]),len/d));}
const clip=p=>p.map(x=>Math.max(-19.6,Math.min(19.6,x)));
export const zone=(name,center,r)=>circle(...center,r,name);
export function newZoo(wave){
 return {wave,age:0,actors:[],waters:[],vuln:{},catDebuff:{},events:[],flashes:[],lastStrike:-5,stunOrders:{},target:null};
}
function fail(z,who,msg){z.events.push({who,msg});}
function flash(z,h){z.flashes.push({...h,until:z.age+.45});}
const spawn=(z,desc)=>z.actors.push({alive:true,spawn:z.age,p:desc.at.slice(),hp:desc.hp,max:desc.hp,age:0,...desc});
const enemy=(id,kind,at,owner,hp)=>({id,kind,at,owner,hp});
const fish=(side,owner)=>({...enemy(side===1?'eastFish':'westFish','fish',side===1?e:w,owner,side===1?8.5:10.5),tether:null,burst:null,drop:null,side});
const cat=(wave)=>({...enemy('cat'+wave,'cat',wave===1?n:wave===3?w:n,null,9.5),jumps:0,nextJump:1.25,misses:0});
const horse=(wave,mark)=>({...enemy('horse'+wave,'horse',wave===3?w:[-10,-17],mark,14),rootAt:0,stunUntil:0,stuns:0,root:null});
const lamb=(wave,at)=>enemy('ram'+wave,'ram',at,'ST',wave===1?10:24);
const mice=(wave,at)=>[enemy('m'+wave+'left','squirrel',add(at,[-1,0]),'MT',wave===1?14:19),enemy('m'+wave+'right','squirrel',add(at,[1,0]),'MT',wave===1?14:19)];
export const waveStarts=[0,29.1,51.2,90.3];
const waveLengths=[29.1,22.1,39.1,71];
const script=(wave,mark)=>wave===1?[
 [0,[...mice(1,e),lamb(1,w)]],[2,[cat(1)]]
]:wave===2?[[0,[...mice(2,s),fish(-1,'D3'),fish(1,'H2')]]]:
 wave===3?[[0,[lamb(3,n)]],[2,[cat(3)]],[3,[horse(3,mark)]]]:
 [[0,[...mice(4,s),lamb(4,n),{...fish(-1,'D3'),hp:7.1},{...fish(1,'D4'),hp:6}]],[2,[cat(4)]],[3,[horse(4,mark)]]];
function fishBait(a,t){
 const dropIndex=(a.drops||0)%3;
 const x=a.side*[17,9.8,19.3][dropIndex];
 if(a.burst===null)return [a.side*14,-3];
 const d=a.burst-t;
 if(d>=4)return [a.side*14,-2.6];
 if(d>=0)return [x,[-13,-11.55,-8.25][dropIndex]];
 return a.drop!==null?[x,[-18,-10,-8.45][dropIndex]]:[x,1.0];
}
function safeMove(at,goal,hazards){
 const reach=(p,q)=>Math.min(4,dist(p,q));
 if(!hazards.length||dist(at,goal)<.05&&hazards.every(h=>!hits(at,h)))return goal;
 // Ray samples prevent an AI route from cutting across the circle to a safe endpoint.
 const segmentClear=q=>[.12,.3,.55,.75,1].every(t=>hazards.every(h=>!hits(at.map((x,i)=>x+(q[i]-x)*t),h)));
 if(hazards.every(h=>!hits(goal,h))&&segmentClear(toward(at,goal,reach(at,goal))))return goal;
 let best=null,bestScore=Infinity;
 const angle=Math.atan2(goal[1]-at[1],goal[0]-at[0]);
 const inside=hazards.some(h=>hits(at,h));
 for(let i=-8;i<8;i++){
   const q=clip(add(at,[Math.cos(angle+i*Math.PI/8)*4,Math.sin(angle+i*Math.PI/8)*4]));
   const clearance=Math.min(...hazards.map(h=>dist(q,[h.x,h.y])-h.r));
   const score=inside?-clearance+dist(q,goal)*.012:dist(q,goal)+Math.abs(i)*.11;
   if((inside||clearance>.35&&segmentClear(q))&&score<bestScore){best=q;bestScore=score;}
 }
 return best||at;
}
const rollTarget=(eligible,num)=>eligible[num%eligible.length];
function mainTarget(z,k){
 const alive=z.actors.filter(a=>a.alive);
 const picking=(kind)=>alive.find(a=>a.kind===kind);
 const earliest=(kind)=>alive.filter(a=>a.kind===kind).sort((a,b)=>a.spawn-b.spawn)[0];
 if(z.wave===1)return k==='MT'?earliest('squirrel'):earliest('ram')||((k==='D1'||k==='D2')?earliest('squirrel'):earliest('cat'))||earliest('squirrel')||earliest('cat');
 if(z.wave===2)return earliest('cat')||alive.find(a=>a.id==='eastFish')||picking('fish')||earliest('squirrel');
 return picking('horse')||alive.find(a=>a.kind==='cat'&&a.spawn<z.age-18)||alive.find(a=>a.id==='eastFish')||picking('fish')||picking('squirrel')||picking('cat')||picking('ram');
}
function attack(z,k,a,pos,explicit){
 if(!a?.alive)return false;
 const melee=['MT','ST','D1','D2'].includes(k),max=melee?4:24;
 if(dist(pos[k],a.p)>max)return false;
 if(a.kind==='fish'&&a.tether===null){
   a.tether=k;a.burst=z.age+4.2;
   if(k!==a.owner)fail(z,k,'搶到'+(a.side===1?'東':'西')+'魚首擊：羽魟連第一個攻擊者');
 }
 const amount=(melee?1.05:k[0]==='H'?.62:.91)*(z.catDebuff[k]>z.age?.7:1);
 a.hp=Math.max(0,a.hp-amount);
 if(a.hp<=0){a.alive=false;a.deadAt=z.age;}
 // Abstract group cleave: a cat landing beside a main target benefits from incidental damage.
 // No exact job rotation is implied; only a physically nearby cat is splashed.
 for(const cat of z.actors.filter(x=>x.alive&&x.kind==='cat'&&x!==a&&dist(a.p,x.p)<=5)){
   cat.hp=Math.max(0,cat.hp-amount*.2);
   if(!cat.hp){cat.alive=false;cat.deadAt=z.age;}
 }
 return true;
}
export function fishSnapshot(z,a,pos){
 const linked=a.tether;if(!linked)return;
 const h=zone('大水花：8m 噴水／易傷',pos[linked],8);flash(z,h);
 for(const k of roles)if(hits(pos[k],h)){
   z.vuln[k]=z.age+8;
   if(k!==linked)fail(z,k,tank.includes(k)?'坦克被羽魟 8m 噴水命中，帶怪期間易傷致命':'羽魟 8m 噴水波及隊友');
 }
 a.drop=z.age+2;
}
export function fishDrop(z,a,pos){
 if(!a.tether)return;
 const pool={...zone('羽魟水圈：9m',pos[a.tether],9),born:z.age,until:z.age+26,owner:a.tether};
 if(pos[a.tether][1]>-6)fail(z,a.tether,'水圈沒放在北側');
 z.waters.push(pool);
 a.drops=(a.drops||0)+1;a.drop=null;a.burst=z.age+7;
}
export function catJump(z,a,pos,num){
 const excluded=z.actors.filter(a=>a.alive&&(a.kind==='fish'&&a.tether||a.kind==='horse')).map(a=>a.tether||a.owner);
 const available=roles.filter(k=>!excluded.includes(k));
 // Every jump samples a player's live location, with deterministic seed-based selection.
 let x=Math.imul(num+1,0x9e3779b1)^Math.imul(a.jumps,0x85ebca6b)^a.id.charCodeAt(3);
 x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
 const k=rollTarget(available,x>>>0);
 a.p=pos[k].slice();a.lastJumpTarget=k;
 if(a.jumps%7===0)a.hitAt=z.age+2.5;
}
export function catHit(z,a,pos){
 const h=zone('收下了喵：6m',a.p,6);flash(z,h);
 const caught=roles.filter(k=>hits(pos[k],h));
 if(!caught.length){if(++a.misses>=3)a.enrage=z.age+3;}
 else for(const k of caught){
   z.catDebuff[k]=z.age+30;
   fail(z,k,'被貓 6m 圈打中：HP 上限－70%、攻擊－30%、扣魔力');
 }
 a.hitAt=null;
}
function horseTick(z,a,pos,dt){
 if(z.age<a.spawn+5)return;
 a.root??=pos[a.owner].slice();
 const order=z.wave===3?['MT','D1','D2']:['ST','MT','D1'];
 const stunner=order[a.stuns];
 const allowAt=a.spawn+5.8+a.stuns*4.1;
 if(stunner&&z.age>=allowAt&&a.stunUntil<=z.age&&z.hero!==stunner&&dist(pos[stunner],a.p)<4.2){
   a.stunUntil=z.age+[4,2,1][a.stuns];a.stuns++;
 }
 if(a.stunUntil>z.age)return;
 a.p=toward(a.p,a.root,dt*3.1);
 if(dist(a.p,a.root)<1.35&&!a.caught){
   a.caught=true;fail(z,a.owner,'馬追上被束縛補師');
 }
}
const together=(z,pos)=>{
 const ram=z.actors.find(a=>a.alive&&a.kind==='ram'),m=z.actors.find(a=>a.alive&&a.kind==='squirrel');
 if(ram&&m&&dist(ram.p,m.p)<12.5&&!ram.warned){ram.warned=true;fail(z,'ST','羊和松鼠被拉得太近，羊受到強化');}
};
function runWave(z,t,dt,pos,spawns,L,seed){
 const before=z.age;z.age+=dt;z.hero=L;
 if(z.wave===3&&t>=26.9&&!z.ore3){
   z.ore3=true;
   for(const a of z.actors.filter(a=>a.alive&&a.kind==='squirrel'))for(const k of roles)
     fail(z,k,'送你原石時仍有松鼠活著：謝謝原石追加團傷');
 }

 for(let i=0;i<spawns.length;i++)if(t>=spawns[i][0]&&!z.spawned.has(i)){
   z.spawned.add(i);for(const a of spawns[i][1])spawn(z,a);
 }
 for(const a of z.actors){
  if(a.kind==='fish'&&a.drop!==null&&a.drop!==undefined&&z.age>=a.drop)fishDrop(z,a,pos);
  if(!a.alive)continue;
  if(a.kind==='horse')horseTick(z,a,pos,dt);
  if(a.kind==='fish'){
    if(!a.tether&&a.owner!==z.hero&&z.age>=a.spawn+.8)attack(z,a.owner,a,pos,false);
    if(a.burst!==null&&a.drop===null&&z.age>=a.burst)fishSnapshot(z,a,pos);
  }
  if(a.kind==='cat'){
    if(a.enrage&&z.age>=a.enrage){for(const k of roles)fail(z,k,'貓三層狂暴');a.enrage=null;}
    if(a.hitAt&&z.age>=a.hitAt){catHit(z,a,pos);a.nextJump=z.age-a.spawn+1.25;}
    if(!a.hitAt&&z.age>=a.spawn+a.nextJump){a.jumps++;a.nextJump+=1.25;
     catJump(z,a,pos,seed);
    }
  }
  if(a.kind==='ram'||a.kind==='squirrel')a.p=toward(a.p,pos[a.owner],dt*4.4);
 }
 // Simulated teammates only attack the current target and must be in range.
 if(Math.floor(before/2.4)!==Math.floor(z.age/2.4)){
   for(const k of roles){
    if(k===z.hero)continue;
    const h=z.actors.find(a=>a.kind==='horse'&&a.alive&&a.owner===k&&a.root);
    if(h)continue;
    const p=mainTarget(z,k);
    if(p?.kind==='fish'&&!p.tether)continue;
    attack(z,k,p,pos,false);
   }
   together(z,pos);
 }
 z.waters=z.waters.filter(h=>h.until>z.age);
 z.flashes=z.flashes.filter(h=>h.until>z.age);
 for(const k of roles)if(z.waters.some(h=>z.age>h.born+(h.owner===k?1.6:.15)&&hits(pos[k],h))){
   if(!(z.soaked??={})[k]){z.soaked[k]=true;fail(z,k,'踏入羽魟留下的 9m 水圈');}
 }else if(z.soaked)z.soaked[k]=false;
}
function targetAt(wave,k,pos,mem,mark,t){
 const z=mem.zoo,live=z?.actors.filter(a=>a.alive)||[];
 const pinned=live.find(a=>a.kind==='horse'&&a.owner===k);
 if(pinned)return pinned.root||se;
 const link=live.find(a=>a.kind==='fish'&&(a.tether===k||(!a.tether&&a.owner===k)));
 if(link)return fishBait(link,z.age);
 const h=live.find(a=>a.kind==='horse'&&z.age>a.spawn+5);
 if(wave===1){
   if(k==='MT')return t<2?e:s;
   if(k==='ST')return w;
   const target=z&&mainTarget(z,k);
   if(target&&t>7&&target.kind!=='ram')return toward(target.p,pos[k],k[0]==='D'&&k[1]<3?2.7:12);
   return w;
 }
 if(wave===2){
   const target=live.find(a=>a.id==='eastFish')||live.find(a=>a.kind==='fish');
   if(target)return [target.side*13,1];
   return [-10,6];
 }
 if(wave===3&&k==='ST')return e;
 if(wave===4&&k==='ST'){
   if(t<8.8&&(!h||!h.stuns))return h?clip(add(h.p,[1.6,1.3])):n;
   if(h&&!h.stuns&&t<11.5)return clip(add(h.p,[1.6,1.3]));
   return [-14,6];
 }
 if(wave===4&&k==='MT'&&(!h||h.p[0]<4))return [13,2];
 if(h&&['MT','ST','D1','D2'].includes(k))return clip(add(h.p,[1.45,1.45]));
 const target=z&&mainTarget(z,k);
 return target?toward(target.p,pos[k],k==='D1'||k==='D2'?2.7:13):[8,5];
}
function firstAction(s,kind,pos,mem,k){
 const z=mem.zoo;if(!z)return;
 const alive=z.actors.filter(a=>a.alive);
 const h=alive.find(a=>a.kind==='horse');
 if(kind==='stun'){
   if(!h||dist(h.p,pos[k])>4||!['MT','ST','D1','D2'].includes(k)||h.stunUntil>z.age||z.age<h.spawn+5)return;
   const order=z.wave===3?['MT','D1','D2']:['ST','MT','D1'];
   if(order[h.stuns]!==k){fail(z,k,'未按 MMW 眩暈順序');return;}
   h.stunUntil=z.age+[4,2,1][h.stuns];h.stuns++;
 }else if(kind==='choose'){
   z.target=alive[(alive.findIndex(a=>a.id===z.target)+1)%alive.length]?.id;
 }else{
   if(z.age-z.lastStrike<1.8)return;
   const p=alive.find(a=>a.id===z.target)||alive.find(a=>a.kind==='fish'&&a.owner===k&&!a.tether)||mainTarget(z,k);
   if(attack(z,k,p,pos,true))z.lastStrike=z.age;
 }
}
export function zoo(r){
 const seed=r(99),arrow=arrowLayout(r(2));
 const safe=[-14,-7,0,7,14].flatMap(x=>[-14,-7,0,7,14].map(y=>[x,y])).find(p=>arrow.every(h=>!hits(p,h)));
 const waves=[1,2,3,4].map(w=>{
  const mark=heals[r(2)],timeline=script(w,mark);
  return ['第 '+w+' 波 · '+['羊、貓、松鼠','羽魟','馬追補師','馬與羽魟並行'][w-1],[{
   name:'動物園 '+w+'/4',sec:waveLengths[w-1],zoo:true,marks:w>=3?[mark]:[],
   initial:obj(k=>w===1?(k==='MT'?e:[-16,0]):w===2?(k==='D3'?[-14,0]:k==='H2'?[14,0]:[0,7]):[3,8]),
   action:'攻擊（F）',anyAction:true,
   input:(kind,pos,mem,k)=>firstAction(w,kind,pos,mem,k),
   isHeld:(k,mem)=>mem.zoo?.actors.some(a=>a.alive&&a.kind==='horse'&&a.owner===k&&a.root),
   targetAt:(k,t,pos,mem)=>{
     const goal=targetAt(w,k,pos,mem,mark,t),z=mem.zoo;if(!z)return goal;
     const hazards=[
       ...z.waters.filter(h=>h.owner!==k||z.age>h.born+.53),
       ...z.actors.filter(a=>a.alive&&a.kind==='cat'&&a.hitAt).map(a=>zone('收下了喵',a.p,6.65)),
       ...z.actors.filter(a=>a.alive&&a.kind==='fish'&&a.tether&&a.tether!==k&&a.drop===null&&a.burst-z.age<1.65).map(a=>zone('大水花',pos[a.tether],8.65)),
       ...z.actors.filter(a=>a.kind==='fish'&&a.tether&&a.tether!==k&&a.drop!==null).map(a=>zone('即將落下的水圈',pos[a.tether],9.75))
     ];
     return safeMove(pos[k],goal,hazards);
   },
   update({t,dt,pos,mem}){
    if(mem.zoo?.wave!==w){mem.zoo??=newZoo(w);mem.zoo.wave=w;mem.zoo.spawned=new Set();mem.zoo.actors=mem.zoo.actors.filter(a=>a.alive||a.drop);}
    if(!mem.zoo.spawned)mem.zoo.spawned=new Set();
    runWave(mem.zoo,t,dt,pos,timeline,mem.hero,seed);
   },
   creatures:(t,pos,mem)=>mem.zoo?.actors.filter(a=>a.alive).map(a=>[...a.p,(a.id===mem.zoo.target?'◆':'')+labels[a.kind]+' '+Math.ceil(a.hp/a.max*100)+'%'])||[],
   persistent:mem=>mem.zoo?[...mem.zoo.waters,...mem.zoo.flashes,...mem.zoo.actors.filter(a=>a.alive&&a.kind==='cat'&&a.hitAt).map(a=>zone('收下了喵',a.p,6))]:[],
   liveStatus:mem=>{
    const z=mem.zoo;if(!z)return '';
    const h=z.actors.find(a=>a.alive&&a.owner===mem.hero&&a.kind==='horse');
    const f=z.actors.find(a=>a.alive&&a.tether===mem.hero);
    const target=z.actors.find(a=>a.alive&&a.id===z.target)||z.actors.find(a=>a.alive&&a.kind==='fish'&&a.owner===mem.hero&&!a.tether)||mainTarget(z,mem.hero);
    return [h?(h.root?'束縛：馬正追你':'馬點名：往東南'):null,f?(f.drop?'水圈將在'+Math.max(0,f.drop-z.age).toFixed(1)+'s 落腳下':'羽魟連線：'+Math.max(0,f.burst-z.age).toFixed(1)+'s 大水花'):null,z.vuln[mem.hero]>z.age?'噴水易傷':null,z.catDebuff[mem.hero]>z.age?'被貓打中：HP 上限／攻擊下降':null,target?'攻擊目標：'+labels[target.kind]:null].filter(Boolean).join('　');
   },
   apply({mem,fail}){
    const z=mem.zoo;if(!z)return;
    if(w===4){
     const left=z.actors.filter(a=>a.alive);
     if(left.length)for(const k of roles)fail(k,'最終原石前仍有小怪：'+left.map(a=>labels[a.kind]).join('、'));
    }
    for(const a of z.actors.filter(a=>a.alive&&a.kind==='horse'&&a.id==='horse'+w)){
      if(a.caught)continue;
      if(a.stuns<2)for(const k of (w===3?['MT','D1']:['ST','MT']).slice(a.stuns))fail(k,'馬未擊倒，眩暈接續不足');
      else fail(mem.hero,'馬未擊倒：留意轉火與近身距離');
    }
   }
  }]];
 });
 return [...waves,['單手塗鴉 · 直線箭雨',[{name:'單手塗鴉：沿箭矢方向閃避',sec:5,targets:obj(()=>safe),hazards:arrow,showHazards:true}]]];
}

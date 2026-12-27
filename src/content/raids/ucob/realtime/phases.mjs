import {roles,dist,rng,hit} from './rules.mjs';
import {all,positions,map,without,TS,DS,HS,polar,add,rotate,shuffle,col,prop,line,links,marks,linkProps,marked,spread,stack,assignedNear,towers,step,dynamicCone,twister,twisterAvoid,hatchChecks,cluster,ring,R,aroundTwisters} from './helpers.mjs';
const boss1=links[0],boss2=links[1],boss3=links[2];
const M='新敏都 H3・分段走位練習；非完整時間軸。';
const circleAt=(p,rs,r=4)=>({kind:'circle',x:p[0],y:p[1],r,roles:rs});
const clock=(p,r)=>positions([[-2,-r],[2,-r],[-r,3],[2,r],[r,3],[-r,-3],[r,-3],[-2,r]].map(x=>add(p,x)));
const oldClock=(p,r)=>positions([polar(r,-Math.PI/2-.28),polar(r,-Math.PI/2+.28),polar(r,Math.PI*.8),polar(r,Math.PI/2-.28),polar(r,Math.PI*.2),polar(r,-Math.PI),polar(r,0),polar(r,Math.PI/2+.28)].map(x=>add(p,x)));
const out=(ps,k,p)=>({...ps,[k]:p});
function fireball(initial,boss,rand,num){
 const target=shuffle(without('MT','ST'),rand)[0],excluded=target==='H1'?'D3':'H1',rs=without('MT','ST',excluded);
 const stackPos=add(boss,[0,3]),targets={...initial,...cluster(rs,stackPos),MT:add(boss,[-2,-4]),ST:add(boss,[3,-4]),[excluded]:add(boss,[-7,2])};
 // Five stack is a strategy goal for LB building, not an automatic mechanical death for six healthy players.
 const actualStack={kind:'stack',target,r:4,roles,min:5,max:8,allowOthers:true,message:'火球分攤少於五人（不模擬實際盾量）'};
 return step('火球 '+num,3.2,targets,{boss,marks:[target],status:marked([target],'火球點名'),cue:'前兩次火球以五人分攤來累積 LB；H1 中點名則由 D3 離開，兩坦不加入。',checks:[actualStack],advice:(pos)=>roles.filter(k=>(dist(pos[k],pos[target])<=4)!==rs.includes(k)).map(k=>({who:k,msg:'五人分攤有偏差，可能影響 LB 量'})),persistentAt:mem=>mem.twisters||[],targetAt:(k,t,pos,mem)=>aroundTwisters(k,targets[k],pos,mem),tickCheck:twisterAvoid,effects:(pos,mem)=>{delete mem.twisters;delete mem.twisterRoutes;}});
}
function twinFireSection(rand){
 const init=oldClock(boss1,6.3),away=map(init,(p)=>add(p,[(p[0]-boss1[0])*.25,(p[1]-boss1[1])*.25]));
 // actual conditional role: don't drop twister at rear stack; rear H2 D3 start offset.
 const t1=twister({name:'旋風',initial:init,targets:away,boss:boss1});
 const f1=fireball(away,boss1,rand,'1');
 const t2=twister({name:'旋風',initial:init,targets:away,boss:boss1});
 // Drill from first 2s cast immediately before each fireball. Between them use 14.5 seconds from timeline 16.3 -> 30.8; no DPS check.
 const regroup=step('準備下一次旋風',14.5,init,{boss:boss1,cue:'分攤結束，回到分散位置，不要一起留下旋風。'});
 delete t2.initial;
 const f2=fireball(away,boss1,rand,'2');
 return ['旋風與前兩次火球',t1,f1,regroup,t2,f2];
}
function hatchSection(rand,num){
 const boss=num===1?boss2:boss3, available=links.slice(0,num), targetsD=shuffle(DS,rand).slice(0,num).sort((a,b)=>DS.indexOf(a)-DS.indexOf(b));
 const assign=Object.fromEntries(targetsD.map((k,i)=>[k,i])),party=without(...targetsD),group=num===1?[9,5]:[0,-15];
 const init=clock(boss,5), goal={...cluster(party,group),...Object.fromEntries(targetsD.map((k,i)=>[k,available[i]]))};
 const spawn=step('魔力煉成',3,init,{boss,initial:init,props:linkProps(num),cue:'讀條完會出現黑球，點名的人要認清自己的順位；其他人離開拘束器。'});
 const startOrbs=()=>targetsD.map((k,i)=>({target:k,p:add(boss,[i?2:-2,0]),hit:false}));
 const travel=step('黑球追蹤',9,goal,{boss,marks:targetsD,status:marked(targetsD,'黑球點名'),cue:'只有被點名 DPS 進入拘束器；D1、D2、D3 依由左至右順位。黑球待一段時間才移動，會追實際位置；別讓隊友截到。爆炸半徑約 8y。',
  propsAt:(mem,s,t,pos)=>[...linkProps(num),...(mem.hatchOrbs||startOrbs()).filter(o=>!o.hit).map(o=>prop(o.p,'',.6,'#30303f'))],
  persistentAt:(mem,s,t)=>(mem.hatchFlash||[]).filter(h=>t-h.at<.35),
  tickCheck(pos,mem,t){mem.hatchOrbs??=startOrbs();mem.hatchFlash??=[];mem.hatchHits??=[];const dt=Math.max(0,t-Math.max(4,mem.hatchTime??0));mem.hatchTime=t;if(t<4)return [];
   const result=[];for(const o of mem.hatchOrbs){if(o.hit)continue;const d=pos[o.target].map((v,i)=>v-o.p[i]),n=Math.hypot(...d),m=Math.min(n,dt*5);
    if(n>0)o.p=o.p.map((v,i)=>v+d[i]*m/n);
    const hitRole=roles.filter(k=>dist(pos[k],o.p)<1).sort((a,b)=>dist(pos[a],o.p)-dist(pos[b],o.p))[0];
    if(!hitRole)continue;o.hit=true;o.hitRole=hitRole;
    const at=pos[hitRole], safe=available.some(p=>dist(at,p)<=2);
    mem.hatchFlash.push({...col(at,8,'被黑球爆炸波及',undefined,true),at:t});
    if(!safe)for(const k of roles)result.push({who:k,msg:'黑球在拘束器外爆炸'});
    if(mem.hatchHits.includes(hitRole))result.push({who:hitRole,msg:'連續承受黑球'});
    mem.hatchHits.push(hitRole);
    for(const k of roles)if(k!==hitRole&&dist(at,pos[k])<=8)result.push({who:k,msg:'被黑球爆炸波及'});
   }return result;},
  custom:(pos,mem)=>(mem.hatchOrbs||[]).filter(o=>!o.hit).map(o=>({who:o.target,msg:'黑球未及時處理'})),
  advice:(pos,mem)=> (mem.hatchOrbs||[]).filter(o=>o.hit&&o.hitRole!==o.target).map(o=>({who:o.hitRole,msg:'黑球分工偏離'}))});
 return ['魔力煉成 '+num+' 球',spawn,travel];
}
// Isolated H2 proximity bait; movement and actual placed puddles are persisted. Timings between consecutive impacts 1.1s as representative 5 shots over 4.5s.
function liquidSection(rand){
 const boss=boss2, path=Array.from({length:5},(_,i)=>polar(18,(95+i*19)*Math.PI/180));
 const init={...cluster(without('H2'),[1,2]),H2:path[0]};const ss=[];
 for(let i=0;i<5;i++){
   const targets=out(init,'H2',path[i]); const first=i===0; const sec=first?2.4:1.125;
   ss.push(step('液體地獄 '+(i+1),sec,targets,{...(first?{initial:init}:{}),boss,props:linkProps(1),cue:'H2 到遠處引導連續火圈，沿外圍持續走；別把火留到拘束器或人群。',persistentAt:(mem,s,t)=>(mem.liquid||[]).filter(h=>h.at<=(first?0:2.4+(i-1)*1.125)+t+1e-6),
    // The first proximity target must be at least ten yalms away; actual in-game range condition, not a nearest-target rule.
    effects(pos,mem){const candidates=roles.filter(k=>dist(pos[k],boss)>=10);const k=candidates[Math.floor(rand()*candidates.length)]??roles.reduce((a,b)=>dist(pos[a],boss)>dist(pos[b],boss)?a:b);mem.liquidTarget=k;if(k){mem.liquid??=[];mem.liquid.push({...col(pos[k],6,'站在液體地獄',undefined,true),at:2.4+i*1.125+1.8});}},
    custom(pos,mem){const candidates=roles.filter(k=>dist(pos[k],boss)>=10);return !mem.liquidTarget&&(!candidates.includes('H2')||candidates.length!==1)?[{who:'H2',msg:'遠距離誘導未獨立'}]:[];},
    tickCheck(pos,mem,t){return roles.flatMap(k=>(mem.liquid||[]).filter(h=>h.at<=(first?0:2.4+(i-1)*1.125)+t).some(h=>hit(h,pos[k]))?[{who:k,msg:'站在液體地獄'}]:[]);}}));
 }
 // Wait for final persistent hazard to activate while moving along perimeter. No invented marker assignment.
 ss.push(step('液體地獄・離開最後火圈',2.6,out(init,'H2',polar(18,195*Math.PI/180)),{boss,props:linkProps(1),cue:'第五圈已放下，繼續離開最後一圈；隊伍不要回踩火。',persistentAt:(mem,s,t)=>(mem.liquid||[]).filter(h=>h.at<=2.4+4*1.125+t+1e-6),tickCheck:(pos,mem,t)=>roles.flatMap(k=>(mem.liquid||[]).filter(h=>h.at<=2.4+4*1.125+t).some(h=>hit(h,pos[k]))?[{who:k,msg:'站在液體地獄'}]:[])}));
 return ['H2 五連地火引導',...ss];
}
// Boss follows the actual MT during an isolated waypoint pull. HP gates are
// represented by checkpoint transitions; no DPS calculation. Movement speed
// and follow distance approximate; no claim of game-enmity packet parity.
function twinPull(){
 const ds=[boss2,boss3],initial=oldClock(boss1,6.3),steps=[];
 for(let i=0;i<2;i++){
  const from=links[i],to=ds[i],axis=Math.atan2(to[1]-from[1],to[0]-from[0]),tankGoal=add(to,polar(5,axis));
  const roleOffsets={ST:[-1,5.5],D1:[-1,-5.5],D2:[-1,5.5],H1:[-7,-3],H2:[-8,3],H3:[-7,0],D3:[-8,-1],MT:[5,0]};
  // ST stays outside the front cone, and the DPS/healers move with the boss.
  roleOffsets.ST=[0,-6.5];roleOffsets.D1=[-4,-4.5];roleOffsets.D2=[-4,4.5];
  const steady={...Object.fromEntries(roles.map(k=>[k,add(to,rotate(roleOffsets[k],axis))])),MT:tankGoal};
  const goal=(k,t,pos,mem)=>k==='MT'?tankGoal:add(mem.pullBoss||from,rotate(roleOffsets[k],mem.pullFacing??axis));
  steps.push(step('雙塔・拉至 '+(i+2),6.2,steady,{...(i===0?{initial}:{}),boss:from,bossAt:mem=>mem.pullBoss||from,headingAt:(pos,mem)=>mem.pullFacing??axis,propsAt:mem=>[...linkProps(1),...(mem.pullLinks||[]).map(p=>prop(p,'',2,'#889aafad'))],
   cue:'MT 移到下一個標點外側，讓王跟著你走到標點，不是 MT 自己踩到標點就算。其他人跟著王的位置，避免正面順劈。血量過門檻的時機在這段以練習轉場表示。',
   targetAt:goal,tickCheck(pos,mem,t){mem.pullBoss??=[...from];const p=pos.MT,delta=p.map((x,j)=>x-mem.pullBoss[j]),n=Math.hypot(...delta);if(n>1e-6)mem.pullFacing=Math.atan2(delta[1],delta[0]);const dt=Math.max(0,t-(mem.pullTime??0));mem.pullTime=t;if(n>5){const m=Math.min(n-5,dt*4.3);mem.pullBoss=mem.pullBoss.map((x,j)=>x+delta[j]*m/n);}return [];},
   hazardsAt:(pos,mem)=>[{kind:'cone',x:(mem.pullBoss||from)[0],y:(mem.pullBoss||from)[1],r:12,a:mem.pullFacing??axis,arc:Math.PI*2/3,roles:without('MT','ST'),message:'被雙塔正面順劈波及'}],
   advice:(pos,mem)=>dist(mem.pullBoss||from,to)>1.5?[{who:'MT',msg:'王未拉到指定拘束器位置'}]:[],effects(pos,mem){mem.pullLinks??=[];mem.pullLinks.push([...(mem.pullBoss||from)]);mem.pullTime=0;}}));
 }
 return ['雙塔・坦克拉王及拘束器',...steps];
}
function laterLiquid(rand,adds=false){
 const boss=adds?[0,-14]:boss3,role=adds?'D3':shuffle(without('MT','ST'),rand)[0],group=adds?[0,-9]:[0,0];
 // Source BossMod P3LiquidHell fixed illustrative side-arc for Adds; later P1
 // random-target practice uses an outer-side path opposite the party.
 const path=adds?[[9,17],[4.5,17.8],[-.2,18],[-4,17.3],[-7.2,15.3]]:[[17,-7],[13,-13],[7,-18],[0,-19],[-7,-18]];
 const init={...cluster(without(role),group),[role]:path[0]},ss=[];
 const active=(mem,time)=>(mem.laterPuddles||[]).filter(h=>h.at<=time+1e-6);
 const check=(pos,mem,time)=>roles.flatMap(k=>active(mem,time).some(h=>hit(h,pos[k]))?[{who:k,msg:'站在液體地獄'}]:[]);
 for(let i=0;i<5;i++){
  const sec=i===0?2.4:1.2,offset=i===0?0:2.4+(i-1)*1.2,goal=i===0?init:{...init,[role]:path[i]};
  ss.push(step('液體地獄 '+(i+1),sec,goal,{...(i===0?{initial:init}:{}),boss,props:linkProps(),cue:adds?'D3 在雙王南側引導五次地火，沿外圍繼續走，別帶進拘束器。':'第一圈落地後看是誰被連續追火；被選中的玩家離開人群持續走，其他七人準備分攤。',persistentAt:(mem,s,t)=>active(mem,offset+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+t),
   effects(pos,mem){mem.laterPuddles??=[];mem.laterPuddles.push({...col(pos[role],6,'站在液體地獄',undefined,true),at:2.4+i*1.2+1.8});}}));
 }
 const offset=2.4+4*1.2,exit=adds?[-16,8]:[-16,-10],goal={...init,[role]:exit};
 ss.push(step('液體地獄・離開最後火圈',2.6,goal,{boss,props:linkProps(),cue:'第五圈放下後繼續離開，別站在最後一圈內。',persistentAt:(mem,s,t)=>active(mem,offset+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+t)}));
 if(!adds){const stackers=without(role),target=shuffle(stackers,rand)[0];ss.push(step('火球・七人分攤',5.3,{...cluster(stackers,group),[role]:exit},{boss,props:linkProps(),marks:[target],status:marked([target],'火球點名'),cue:'只有持續引導地火的人留外；其他七人一起吃火球，並確認不要踩到地火。',checks:[{kind:'stack',target,r:4,roles,min:5,max:8,allowOthers:true,message:'火球分攤少於五人（不模擬實際盾量）'}],advice:pos=>roles.filter(k=>(dist(pos[k],pos[target])<=4)!==stackers.includes(k)).map(k=>({who:k,msg:'七人分攤偏離'})),persistentAt:(mem,s,t)=>active(mem,offset+2.6+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+2.6+t)}));}
 return [adds?'雙王・D3 地火引導':'後段地火與七人分攤',...ss];
}
const p1=rand=>({id:'p1',title:'P1 雙塔尼亞',brief:M,waymarks:marks,sections:[twinPull(),twinFireSection(rand),liquidSection(rand),hatchSection(rand,1),hatchSection(rand,2),laterLiquid(rand)]});
const nael=[0,-7];
function naelQuote(rand,boss=nael,variant='p2',raven=false){
 const pair=raven?shuffle([['降','鐵'],['降','月']],rand)[0]:shuffle([['月','火'],['月','鐵'],['火','月'],['火','鐵']],rand)[0];
 const triple=shuffle([['鐵','火','降'],['鐵','降','火'],['月','降','火'],['月','鐵','降']],rand)[0];
 const sequence=variant==='p4'?triple:pair;
 const quote=sequence.join('、'), stackTarget=shuffle(roles,rand)[0],diveTarget=shuffle(roles,rand)[0];
 const relSpread=variant==='p4'?{MT:[-2.5,-5],ST:[2.5,-5],D1:[-5,-2],D2:[5,-2],H1:[-5,2],H3:[5,2],D3:[-2.5,5],H2:[2.5,5]}:{D3:[-5,-5],ST:[0,-5],H3:[5,-5],D1:[-5,0],D2:[5,0],H1:[-5,5],MT:[0,5],H2:[5,5]};
 const bound=p=>{const n=Math.hypot(...p);return n>R-.7?p.map(v=>v*(R-.7)/n):p;};
 const goals=(kind,center)=>{
  if(variant==='p4'&&kind==='月'){
   // Macro: melee/tanks in, ranged/healers outside the donut. Use the farther radial side of Nael.
   const toward=Math.atan2(-center[1],-center[0]),p=add(center,polar(23,toward));
   const outside=Object.fromEntries(without('MT','ST','D1').map((k,i)=>[k,bound(add(p,polar(3,toward+Math.PI/2+i*Math.PI/4)))]));
   for(const k of Object.keys(outside))if(dist(outside[k],center)<22)outside[k]=bound(add(center,polar(23,toward+(Object.keys(outside).indexOf(k)-2)*.13)));
   return {...cluster(['MT','ST','D1'],add(center,[0,2])),...outside};
  }
  if(variant==='p4'&&kind==='火')return cluster(roles,[0,0]);
  if(variant==='p4'&&kind==='鐵'){const intended={MT:[-4,-9],ST:[4,-9],D1:[-8,-15],D2:[8,-15],H1:[0,0],H3:[9,1],D3:[-5,8],H2:[5,8]};return map(intended,p=>dist(p,center)>9?p:bound(add(center,polar(10,Math.atan2(p[1]-center[1],p[0]-center[0])))));}
  if(variant==='p4'&&kind==='降'){
   const iron=sequence[sequence.indexOf('降')-1]==='鐵';
   return {MT:[-4,iron?-9:-14],ST:[4,iron?-9:-14],D1:[-8,iron?-15:-8],D2:[8,iron?-15:-8],H1:[0,0],H3:[9,1],D3:[-5,8],H2:[5,8]};
  }
  return kind==='降'?map(relSpread,p=>bound(add(center,p))):kind==='鐵'?map(ring(center,10),p=>bound(p)):cluster(roles,bound(add(center,[0,2])));
 };
 const create=(kind,sec,i)=>step(kind==='月'?'月環':kind==='火'?'熱離子光束':kind==='降'?'奈爾俯衝':'鋼鐵戰車',sec,goals(kind,boss),{boss,bossAt:mem=>mem.quoteBoss||boss,quote,challengeName:'奈爾台詞',nameLive:quote,initial:i===0?cluster(roles,add(boss,[0,6.7])):undefined,
  cueForRole:variant==='p4'?(hero=>kind==='月'?(['MT','ST','D1'].includes(hero)?'你是坦克或近戰，進奈爾腳下內圈避開月環。':'你是補師或遠程，留在月環外側的指定散位；不要走進中間的環形傷害。'):kind==='降'?(hero==='H1'?'H1 留在場中心散位，其他人按自己的分工拉開；俯衝圈不要打到隊友。':'H1 在場中心，你去自己的外側散位，離其他人至少三米；跳完後再看奈爾的新位置。'):null):null,
  cue:kind==='月'?(variant==='p4'?'月環：雙坦與近戰進內圈，補師與遠程留在外圈指定散位，避開中間的環形傷害。':'看月的台詞，進王腳下的內圈；環形攻擊會打中中遠距離的人。'):kind==='鐵'?'鋼鐵代表王近身大圈，先離開近身。':kind==='降'?(variant==='p4'?'奈爾會跳到隨機玩家身上。H1 在場中心，其餘依外側散位拉開三米以上；跳完後以她的新位置判斷。':'奈爾會跳到隨機玩家身上。先按小散位拉開三米以上；跳完後下一招以她新的位置為準。'):'看到火，這次要集合分攤，不能讓一個人吃整發。',
  targetAt:(k,t,pos,mem)=>{const center=mem.quoteBoss||boss,dest=goals(kind,center)[k];if(kind==='鐵'&&variant==='p4'&&dist(pos[k],center)>8.7){mem.ironRoute??={twisters:[col(center,8.6,'')]};return aroundTwisters(k,dest,pos,mem.ironRoute);}return dest;},
  hazardsAt:(pos,mem)=>{const p=mem.quoteBoss||boss;return kind==='月'?[{kind:'donut',x:p[0],y:p[1],inner:6,r:22,message:'中了月環'}]:kind==='鐵'?[col(p,8.55,'中了鋼鐵戰車')]:kind==='降'?[col(pos[diveTarget],3,'被奈爾俯衝波及',without(diveTarget))]:[];},
  effects:(pos,mem)=>{if(kind==='降')mem.quoteBoss=[...pos[diveTarget]];},
  checks:kind==='火'?[stack(roles,stackTarget)]:[]});
 return [variant==='p4'?'雙王・三連台詞':raven?'奈爾台詞・俯衝變位':'奈爾台詞・月／鐵／火',...sequence.map((kind,i)=>create(kind,i===0?5.1:3.1,i))];
}
function lightningSection(rand){
 // Y-shape within melee safe donut; thunder target priority fixed by macro.
 const two=shuffle(roles,rand).slice(0,2).sort((a,b)=>roles.indexOf(a)-roles.indexOf(b));const init=ring(nael,2.8),crowd=without(...two);const safe={...cluster(crowd,add(nael,[0,3.9])),[two[0]]:add(nael,[-3.6,-3.2]),[two[1]]:add(nael,[3.6,-3.2])};
 return ['月環與雙雷 Y 字',step('月環・連鎖雷',5,safe,{initial:init,boss:nael,quote:'月',marks:two,status:marked(two,'雷'),cue:'看雷點名！依 MT、ST、H1、H2、H3、D1、D2、D3 順序，優先高的走左上、另一位走右上，其他人在王下方。月環內圈也要避開雷。',hazards:[{kind:'donut',x:nael[0],y:nael[1],inner:6,r:22,message:'中了月環'}],hazardsAt:pos=>two.map(k=>col(pos[k],5,'被連鎖雷波及',without(k))),advice:assignedNear(safe,two,2.2)})];
}
function fireSequence(rand){
 const order=shuffle(roles,rand),f=[shuffle(roles,rand)[0],shuffle(roles,rand)[0]];
 f.push(shuffle(without(f[1]),rand)[0],shuffle(roles,rand)[0]);
 const init=cluster(roles,add(nael,[0,3])),ss=[];
 const label=k=>k==='ice'?'冰狀態':k==='fire'?'火狀態':'—';
 function applyElement(role,element,mem){mem.elements??={};const old=mem.elements[role];if(old===element)return [{who:role,msg:element==='ice'?'連吃冰球':'連吃火球'}];mem.elements[role]=old?null:element;return [];}
 function fireRoles(i,mem){return i===1?[...new Set([f[1],...roles.filter(k=>mem.elements?.[k]==='ice')])]:i===2?without(f[1]):roles;}
 function fireGoals(i,rs){const inSpot=add(nael,[0,3]),outSpot=[-13,5];return i===1?{...cluster(without(...rs),inSpot),...cluster(rs,outSpot)}:{...cluster(without(...rs),outSpot),...cluster(rs,inSpot)};}
 for(let i=0;i<4;i++){
  const secs=[8,14.9,25.9,21],sec=secs[i],target=f[i],ice=Array.from({length:4},(_,j)=>({at:sec-7+2*j,role:order[(i*4+j)%8]}));
  const phaseMark=(s,t)=>t>=s.sec-5.1;
  const goals=fireGoals(i,i===1?[target]:i===2?without(f[1]):roles);
  ss.push(step('火龍連線 '+(i+1),sec,goals,{...(i===0?{initial:init}:{}),boss:nael,props:[prop([0,-20],'',1.1,'#f19c72')],
    linksAt:(mem,s,t)=>phaseMark(s,t)?[[[0,-20],target,'#ff9e7d']]:[],marksAt:(mem,s,t)=>phaseMark(s,t)?[target]:[],
    statusAt:(mem,k,s,t)=>[label(mem.elements?.[k]),phaseMark(s,t)&&k===target?'火線':null].filter(v=>v&&v!=='—').join(' · ')||'—',
    cue:['第一火，全員一起分攤消冰。','第二火，連線者出去；第一火漏吃的人若身上仍有冰狀態，也跟第二火球消冰。','第三火，第二火的人不參加，其他人分攤。','第四火再次全員分攤；若同時有雷，火判定後再出人群。'][i],
    targetAt:(k,t,pos,mem)=>phaseMark({sec},t)?fireGoals(i,fireRoles(i,mem))[k]:init[k],
    tickCheck(pos,mem,t){mem.iceDone??=[];let fail=[];for(const j of ice){const id=i+':'+j.at;if(t>=j.at&&!mem.iceDone.includes(id)){mem.iceDone.push(id);fail.push(...applyElement(j.role,'ice',mem));}}return fail;},
    custom(pos,mem){return roles.filter(k=>dist(pos[k],pos[target])<=4&&mem.elements?.[k]==='fire').map(k=>({who:k,msg:'連吃火球'}));},
    advice:(pos,mem)=>roles.filter(k=>(dist(pos[k],pos[target])<=4)!==fireRoles(i,mem).includes(k)).map(k=>({who:k,msg:'冰火分配偏離'})),
    effects(pos,mem){for(const k of roles)if(dist(pos[k],pos[target])<=4)applyElement(k,'fire',mem);}
  }));
 }
 const last=step('最後八顆冰球',8,init,{boss:nael,statusAt:(mem,k)=>label(mem.elements?.[k]),cue:'第四火之後還有一輪冰球。看看火狀態如何逐個抵消；若前面漏火，第二顆冰可能致命。此段只演算冰火，不含死宣、雷和團隊 HP。',tickCheck(pos,mem,t){mem.iceDone??=[];let fail=[];for(let i=0;i<8;i++){const id='last'+i;if(t>=i+.2&&!mem.iceDone.includes(id)){mem.iceDone.push(id);fail.push(...applyElement(order[i],'ice',mem));}}return fail;}});
 ss.push(last);return ['冰火四次分配與狀態',...ss];
}
// Isolated Wings of Salvation + Doom: real snapshot locations, consumed puddles,
// individual countdowns. Other overlapping fire/lightning omitted; macro bait orientations retained.
function doomSection(rand){
 const moon=rand()<.5, count=rand()<.5?2:3, route=moon?[[0,0],[0,-19],[7.57,-4.38]]:[[0,8.75],[0,0],[0,-19]];
 const order=shuffle(roles,rand).slice(0,count), baiters=without(...order), deadlines=[6,10,16];
 const init=cluster(roles,route[0]), stepList=[];
 const nativeStatus=(mem,k,s,t)=>{const n=order.indexOf(k);if(n<0||mem.cleansed?.includes(k))return '—';const remaining=Math.max(0,deadlines[n]-(s.offset+t));return '死之宣告 '+remaining.toFixed(0)+'s';};
 const doTick=(pos,mem,t,s)=>{mem.cleansed??=[];mem.salvation??=[];const errors=[];for(const pool of mem.salvation){if(pool.used)continue;const occupants=roles.filter(k=>dist(pos[k],pool.pos)<=1);if(occupants.length){const k=occupants[0];pool.used=true;const isDoom=order.includes(k)&&!mem.cleansed.includes(k);if(isDoom)mem.cleansed.push(k);else errors.push({who:k,msg:'誤踩白圈'});}}for(const k of order)if(!mem.cleansed.includes(k)&&s.offset+t>=deadlines[order.indexOf(k)])errors.push({who:k,msg:'死之宣告未解除'});return errors;};
 const persistentAt=mem=>(mem.salvation||[]).filter(p=>!p.used).map(p=>prop(p.pos,'',1,'#e9e5df'));
 let offset=0;
 for(let i=0;i<count;i++){
  const current=route[i],next=route[i+1]??rotate(current,Math.PI/3),doom=order[i],away=add(current,polar(5.5,Math.atan2(next[1]-current[1],next[0]-current[0])));
  const goal={...cluster(roles,next),[doom]:away};
  const wing=step('救贖之翼 '+(i+1),3,goal,{...(i===0?{initial:init}:{}),boss:nael,offset,statusAt:nativeStatus,persistentAt,propsAt:(mem,s,t,pos)=>[] ,cue:'白色攻擊落地前先讓開。身上有死之宣告的人，最短時間那位準備回頭吃留下來的小白圈。',tickCheck(pos,mem,t,s){if(!mem.wingOrigin)mem.wingOrigin=[...pos[baiters[i%baiters.length]]];return doTick(pos,mem,t,s);},hazardsAt:(pos,mem)=>mem.wingOrigin?[col(mem.wingOrigin,4,'被救贖之翼命中',undefined,true)]:[],effects(pos,mem){mem.salvation??=[];mem.salvation.push({pos:mem.wingOrigin||current,used:false});delete mem.wingOrigin;}});
  // The shown white circle comes from the real player snapshot; not a fixed marker.
  const clear=step('白圈解除 '+(i+1),1.2,{...goal,[doom]:current},{boss:nael,offset:offset+3,statusAt:nativeStatus,persistentAt,cue:'攻擊已結束，最短死宣時間的人進入小白圈，其他人不要踩，下一圈留給後續的人。',targetAt:(k,t,pos,mem)=>k===doom?(mem.salvation?.at(-1)?.pos??current):goal[k],tickCheck:doTick});
  stepList.push(wing,clear);offset+=4.2;
 }
 // final deadline checked while the remaining players move away from the last circle.
 const last=route[count-1],finalGoal=cluster(roles,add(last,[0,6]));
 stepList.push(step('檢查死之宣告',Math.max(.5,deadlines[count-1]-offset),finalGoal,{boss:nael,offset,statusAt:nativeStatus,persistentAt,cue:'看看自己死宣是否解除。白圈只有一個人能使用，下一次按剩餘秒數重新判斷。',tickCheck:doTick}));
 return ['死之宣告・白圈解除',...stepList];
}
function meteorCheckpoint(rand){
 const pre=cluster(roles,[0,8.75]), goal={D3:[-12,6],D1:[-6,6],D2:[6,6],H3:[12,6],MT:[-5,12],ST:[5,12],H1:[-3,18],H2:[3,18]};
 const first=shuffle(roles,rand).slice(0,4), second=without(...first);
 return ['P2 擊退與隕石散開',step('天崩地裂',3,pre,{initial:pre,hideBoss:true,props:[prop([0,0],'柱',5)],cue:'集合在 3 等中央擊退，起點太外會直接掉出場。',effects(pos){for(const k of roles){const p=pos[k],d=Math.hypot(...p);if(d>.01)pos[k]=p.map(v=>v*(d+11)/d);}}}),
 step('隕石流 1',5.5,goal,{hideBoss:true,props:[prop([0,0],'柱',5)],cue:'隕石點名分兩批；每個人到自己位置，留四米以上距離。這裡只練擊退與隕石，不包含旋轉扇形。',marks:first,hazardsAt:pos=>first.map(k=>col(pos[k],4,'被隕石波及',without(k)))}),
 step('隕石流 2',3.1,goal,{hideBoss:true,props:[prop([0,0],'柱',5)],cue:'第二批點名也要散開，等判定完再集合。',marks:second,hazardsAt:pos=>second.map(k=>col(pos[k],4,'被隕石波及',without(k)))})];
}
// Representative Cauterize pattern, using same-strategy B / south -> C bait.
 // Dragon layout is an example only, not a verified complete RNG table.
function cauterize(rand){
 const dragons=[-90,-45,45,90,135].map(a=>polar(21.5,a*Math.PI/180));
 const picks=shuffle(roles,rand).slice(0,3),[one,two,three]=picks,b=[16.45,-9.5],c=[-9.5,16.45],south=[0,17],rest=cluster(roles,[0,0]);
 const props=dragons.map(p=>prop(p,'龍',1.6,'#978cc7'));
 const plan=(a=[],d=[])=>({...rest,...Object.fromEntries(a.map((k,i)=>[k,d[i]]))});
 const mark=(keys)=>marked(keys,'俯衝點名');
 const snap=(i,mem,p,k)=>{mem.cauterize??=[];mem.cauterize[i]=[...p[k]];};
 const beam=(i,mem)=>{const target=mem.cauterize?.[i];if(!target)return [];const rs=i===0?[0,1]:i===1?[2]:[3,4];return rs.map(j=>line(dragons[j],Math.atan2(target[1]-dragons[j][1],target[0]-dragons[j][0]),20,'被外圈龍俯衝命中'));};
 const stages=[
 step('俯衝首點名',4,plan([one],[b]),{initial:rest,hideBoss:true,props,marks:[one],status:mark([one]),cue:'第一位俯衝點名去 B，其他人留場中。看外圈龍的方向，確認不會掃入人群。'}),
 step('俯衝第二點名・放黑洞',3.2,plan([one,two],[b,south]),{hideBoss:true,props,marks:[one,two],status:mark([one,two]),cue:'第二位先到六點放第一個黑洞，第一位等點名消失再回去。',effects(pos,mem){snap(0,mem,pos,one);mem.cauterizeHole=[...pos[two]];}}),
 step('俯衝第三點名',.8,plan([two],[c]),{hideBoss:true,props,marks:[two],status:mark([two]),cue:'第一位已鎖方向，回中間；第二位再到 C。',persistentAt:mem=>mem.cauterizeHole?[col(mem.cauterizeHole,5,'黑洞',undefined,true)]:[]}),
 step('俯衝・首批',3,plan([two],[c]),{hideBoss:true,props,marks:[two,three],status:mark([two,three]),cue:'第三點名出現，採坦克 LB3 路線。看第一批俯衝走過的區域，不要往直線裡跑。',hazardsAt:(pos,mem)=>beam(0,mem)}),
 step('俯衝・第二位鎖定',.2,plan([two],[c]),{hideBoss:true,props,marks:[two,three],status:mark([two,three]),effects(pos,mem){snap(1,mem,pos,two);}}),
 step('俯衝・第二批與坦克 LB3',3.8,rest,{hideBoss:true,props,marks:[three],status:mark([three]),cue:'第二位點名消失後回中間。此練習由 MT 按 Q 使用坦克 LB3；實戰兩坦協調，配合團隊減傷。',hazardsAt:(pos,mem)=>beam(1,mem),action:{roles:['MT'],label:'坦克 LB3',require:true,window:3.8},effects(pos,mem){mem.cautLB=Number.isFinite(mem.action?.MT);}}),
 step('俯衝・抗擊退',1.5,rest,{hideBoss:true,props,marks:[three],status:mark([three]),cue:'隕石或坦克俯衝判定後，全隊使用防擊退。練習以 Q 代表親身防擊退。',action:{roles,label:'防擊退',require:true,window:1.5},tickCheck(pos,mem,t){if(t>=.2&&!mem.cauterize?.[2])snap(2,mem,pos,three);return [];},effects(pos,mem){mem.cautAnti=roles.filter(k=>Number.isFinite(mem.action?.[k]));}}),
 step('俯衝・第三批',2.5,rest,{hideBoss:true,props,cue:'最後一批採坦克 LB3、團減與防擊退處理。畫面顯示實際鎖定直線；練習不演算真實傷害與擊退距離。',hazardsAt:(pos,mem)=>beam(2,mem).map(h=>({...h,roles:[]})),custom:(pos,mem)=>roles.flatMap(k=>!mem.cautLB?[{who:k,msg:'未使用坦克 LB3'}]:beam(2,mem).some(h=>hit(h,pos[k]))&&!mem.cautAnti?.includes(k)?[{who:k,msg:'未使用防擊退'}]:[])})
 ];
 return ['俯衝・坦克 LB3（代表排列）',...stages];
}
const p2=rand=>({id:'p2',title:'P2 奈爾',brief:M,waymarks:marks,sections:[meteorCheckpoint(rand),naelQuote(rand),naelQuote(rand,nael,"p2",true),lightningSection(rand),doomSection(rand),fireSequence(rand),cauterize(rand)]});
// FRT: fixed inverse-triangle links. Rotate the relative formation over
// those three pre-existing links; do not rotate the global waymark preset.
function fellruin(rand){
 const rotation=Math.floor(rand()*3)*2*Math.PI/3, tr=p=>rotate(p,rotation);
 const west=tr(links[0]),east=tr(links[1]),south=tr(links[2]);
 const mirror=rand()<.5, bahamut=tr([mirror?6.75:-6.75,-3.9]),twin=tr([mirror?-6.75:6.75,-3.9]),nael=tr([0,7.8]);
 const moonFirst=rand()<.5, quote=moonFirst?'月、舞降、星降':'舞降、月、星降';
 const diveTarget=shuffle(roles,rand)[0],seedTethers=shuffle(roles,rand).slice(0,2);
 const meteor=shuffle(roles,rand).slice(0,4);
 const spreadGoal=map({MT:[-2.5,-1],ST:[2.5,-1],H1:[0,8.75],H2:[0,3.8],H3:[4.7,8.8],D1:[-4.7,3.8],D2:[4.7,3.8],D3:[-4.7,8.8]},tr);
 const linkGoal={MT:west,ST:east,...cluster(without('MT','ST'),south)};
 const large=map({MT:[-12,-12],ST:[12,-12],H1:[0,15],H2:[0,0],H3:[12,12],D1:[-12,0],D2:[12,0],D3:[-12,12]},tr);
 const center=mem=>mem.fellNael||nael;
 const props=(mem,s,t)=>[...linkProps(),prop(bahamut,'巴',2),prop(twin,'雙塔',2),prop(center(mem),'奈',2)];
 const moonGoal=(mem,k)=>add(center(mem),tr(TS.includes(k)?[k==='MT'?-1.25:1.25,-2.5]:[0,2.5]));
 const holders=mem=>mem.fellTethers??seedTethers;
 const tetherLines=(mem,s,t)=>holders(mem).map(k=>[bahamut,k,'#f0cc69']);
 const intercept=(pos,mem)=>{
  mem.fellTethers??=[...seedTethers];
  for(const tank of TS){
   if(mem.fellTethers.includes(tank))continue;
   const i=mem.fellTethers.findIndex(k=>!TS.includes(k)&&(()=>{
    const d=pos[k].map((x,j)=>x-bahamut[j]),p=pos[tank].map((x,j)=>x-bahamut[j]),n=d[0]**2+d[1]**2;
    if(n<1)return false;
    const u=(p[0]*d[0]+p[1]*d[1])/n;
    return u>.08&&u<.96&&dist(p,d.map(v=>v*u))<.8;
   })());if(i>=0)mem.fellTethers[i]=tank;
  }return [];
 };
 const interceptTarget=(k,pos,mem,target)=>{
  if(!TS.includes(k)||holders(mem).includes(k))return target;
  const non=holders(mem).filter(x=>!TS.includes(x));if(!non.length)return target;
  const assigned=non.length===2?non[TS.indexOf(k)]:non[0],d=pos[assigned].map((x,j)=>x-bahamut[j]),p=pos[k].map((x,j)=>x-bahamut[j]),n=d[0]**2+d[1]**2;
  const u=Math.min(.85,Math.max(.15,n?(p[0]*d[0]+p[1]*d[1])/n:.5));
  return add(bahamut,d.map(v=>v*u));
 };
 const opener=step('災厄的三重奏',4.6,cluster(roles,[0,0]),{initial:cluster(roles,[0,0]),hideBoss:true,propsAt:(mem,s,t)=>t>=2?props(mem,s,t):linkProps(),cue:'先集合中央，三王出現後以巴哈、雙塔中間為北。注意奈爾將說的台詞。'});
 const quoteStep=(kind,first)=>step(kind==='moon'?'災厄・月環':'災厄・奈爾俯衝',first?4.5:3,kind==='moon'?map(spreadGoal,(p,k)=>moonGoal({},k)):spreadGoal,{
  hideBoss:true,quote,challengeName:'奈爾台詞',nameLive:'奈爾台詞',propsAt:props,
  linksAt:first?undefined:tetherLines,tickCheck:first?undefined:intercept,
  cue:kind==='moon'?'月環進奈爾腳下；兩坦北側、其他六人南側，給坦克接線空間。若先俯衝，注意奈爾已移到被選中者腳下。':'舞降先小散，H1 南拘束器、H2 中央和南圈之間，其他按巨集位置。一人被跳不能波及隊友。後續集合看奈爾的新位置。',
  targetAt:(k,t,pos,mem)=>kind==='moon'?(!first&&TS.includes(k)&&!holders(mem).includes(k)?interceptTarget(k,pos,mem,moonGoal(mem,k)):moonGoal(mem,k)):spreadGoal[k],
  hazardsAt:(pos,mem)=>kind==='moon'?[{kind:'donut',x:center(mem)[0],y:center(mem)[1],inner:6,r:22,message:'中了月環'}]:[col(pos[diveTarget],3,'被奈爾俯衝波及',without(diveTarget))],
  effects(pos,mem){if(kind==='dive')mem.fellNael=[...pos[diveTarget]];if(first)mem.fellTethers=[...seedTethers];}});
 const first=quoteStep(moonFirst?'moon':'dive',true),second=quoteStep(moonFirst?'dive':'moon',false);
 const wing=step('災厄・風暴之翼',3,linkGoal,{hideBoss:true,quote,challengeName:'風暴之翼',nameLive:'風暴之翼',propsAt:props,
  linksAt:(mem,s,t)=>t<1.6?tetherLines(mem,s,t):[],tickCheck:(pos,mem,t)=>t<1.6?intercept(pos,mem):[],
  cue:'兩坦接實際線後各進西／東拘束器，其餘六人進南圈。線消失後仍須避免五碼爆炸。接到線要立即回自己的拘束器。',
  targetAt:(k,t,pos,mem)=>t<1.6?interceptTarget(k,pos,mem,linkGoal[k]):linkGoal[k],
  hazardsAt:(pos,mem)=>holders(mem).map(k=>col(pos[k],5,'風暴之翼',[])),
  custom:(pos,mem)=>holders(mem).flatMap(k=>[...(!TS.includes(k)?[{who:k,msg:'非坦克承受風暴之翼'}]:[]),...roles.filter(r=>r!==k&&dist(pos[r],pos[k])<=5).map(r=>({who:r,msg:'被風暴之翼波及'}))])});
 const profusion=step('以太失控',1,linkGoal,{hideBoss:true,propsAt:props,quote,cue:'全場攻擊。MT 西、ST 東、六人南；必須真的站進任意拘束器才能受到保護。',custom:pos=>roles.flatMap(k=>links.some(p=>dist(pos[k],p)<=2)?[]:[{who:k,msg:'以太失控未進拘束器'}]),advice:assignedNear(linkGoal,roles,2)});
 const spread=step('災厄・隕石流',3,large,{hideBoss:true,propsAt:props,quote,challengeName:'隕石流',nameLive:'隕石流',cue:'拘束器判定一過立即大散，最後星的台詞是隕石流。隨機四人落下四碼圓形；不要拖到其他人。',hazardsAt:pos=>meteor.map(k=>col(pos[k],4,'被隕石流波及',without(k)))});
 return ['災厄・台詞、接線、以太失控與大散（代表排列）',opener,first,second,wing,profusion,spread];
}function heavensfall(rand){
 // Drill representative legal 8-slot symmetric tower layout. Source does not settle every spawn pattern, and no random guessed slot combinations added.
 const a=Math.floor(rand()*8)*Math.PI/4,naelSpot=rotate([0,-21],a),clockW=['H1','H3','D1','D2'],ccw=['H2','MT','ST','D3'];
 const target=Object.fromEntries([...clockW.map((k,i)=>[k,rotate(polar(18,-Math.PI/2+Math.PI/8+i*Math.PI/4),a)]),...ccw.map((k,i)=>[k,rotate(polar(18,-Math.PI/2-Math.PI/8-i*Math.PI/4),a)])]); const init=map(target,p=>p.map(v=>v*7/18)); const circle=Object.values(target),props=circle.map(p=>prop(p,'塔',3,'#9cdbb49b'));
 return ['天地・擊退與八塔',step('天崩地裂',3,init,{initial:map(target,p=>p.map(v=>v*9/18)),hideBoss:true,props:[prop(naelSpot,'奈',1.8),...props],cue:'以奈爾作十二點，先認自己塔的順序，再站到中心連塔方向上，利用 11y 擊退入塔。',hazards:[{kind:'rect',x:0,y:0,w:10,h:10,a:0,message:'碰到場中央柱'}],effects(pos){for(const k of roles){const p=pos[k],d=Math.hypot(...p);if(d>.01)pos[k]=p.map(v=>v*(d+11)/d);}}}),step('百萬核爆塔',2.5,target,{hideBoss:true,props:[prop(naelSpot,'奈',1.8),...props],cue:'落地後確認每座塔只有一人。先找離奈爾順時針第一塔，再按隊伍固定順位，不是看到最近就隨便進。',custom:pos=>towers(pos,circle),advice:assignedNear(target,roles,3)})];
}
function tenstrikeOrbs(rand){
 const left=['H1','MT','ST','H2'],right=['D1','D2','D3','H3'],chosen=shuffle(roles,rand).slice(0,3);
 const lm=left.filter(k=>chosen.includes(k)),rm=right.filter(k=>chosen.includes(k));
 const li=left.filter(k=>!chosen.includes(k)),ri=right.filter(k=>!chosen.includes(k));const assignment={};
 const save=(slot,first,second)=>{assignment[slot]={first,second};};
 if(lm.length===3){save(0,lm[0],li[0]);save(1,lm[1],ri[0]);save(2,lm[2],ri.at(-1));}
 else if(rm.length===3){save(1,rm[0],ri[0]);save(0,rm[1],li[0]);save(2,rm[2],li.at(-1));}
 else if(lm.length===2){save(0,lm[0],li[0]);save(2,lm[1],li[1]);save(1,rm[0],ri[0]);}
 else {save(1,rm[0],ri[0]);save(2,rm[1],ri[1]);save(0,lm[0],li[0]);}
 const v=positions([[-8,0],[-5,4],[-10,-4],[-2,7],[2,7],[10,-4],[8,0],[5,4]]),edge=ring([0,0],19.5), outward=p=>p.map(x=>x*19.5/Math.hypot(...p)),init=map(v,p=>p);
 const first={...edge},second={...edge};
 for(const [i,{first:a,second:b}] of Object.entries(assignment)){first[a]=links[i];second[a]=outward(links[i]);second[b]=links[i];}
 const goalFor=(wave)=>wave===0?first:second;
 function orbWave(wave){
  const key='tenOrb'+wave,goals=goalFor(wave);
  const orbStart=()=>Object.entries(assignment).map(([i,{first,second}])=>({i:+i,target:first,expect:wave===0?first:second,p:[0,0],done:false}));
  return step('連擊・黑球 '+(wave+1),8,goals,{...(wave===0?{initial:init}:{}),boss:[0,0],props:linkProps(),marks:wave===0?chosen:[],status:wave===0?marked(chosen,'黑球點名'):{},cue:wave===0?'三個點名者先入拘束器。看自己 V 字左／右側，兩人點名用本側北與南；三人點名時中間那位借用另一側北圈。':'同一批點名者沿中心連拘束器的直線退到外圍；沒點名的指定接替者進拘束器截第二顆，不能讓同一個人連吃兩球。',propsAt:(mem,s,t)=>[...linkProps(),...(t>=4?(mem[key]||[]):[]).filter(o=>!o.done).map(o=>prop(o.p,'',.6,'#30303f'))],
   tickCheck(pos,mem,t){mem[key]??=orbStart();mem.tenHits??=[];let dt=Math.max(0,t-Math.max(4,mem[key+'Time']??0));mem[key+'Time']=t;if(t<4)return [];
    const fail=[];for(const o of mem[key]){if(o.done)continue;const d=pos[o.target].map((v,i)=>v-o.p[i]),n=Math.hypot(...d),m=Math.min(n,5*dt);if(n>0)o.p=o.p.map((v,i)=>v+m*d[i]/n);
     const k=roles.filter(k=>dist(pos[k],o.p)<1).sort((a,b)=>dist(pos[a],o.p)-dist(pos[b],o.p))[0];
     if(!k)continue;o.done=true;o.hit=k;const at=pos[k];if(!links.some(p=>dist(at,p)<=2))for(const r of roles)fail.push({who:r,msg:'黑球在拘束器外爆炸'});
     if(mem.tenHits.includes(k))fail.push({who:k,msg:'連續承受黑球'});mem.tenHits.push(k);
     for(const r of roles)if(r!==k&&dist(at,pos[r])<=8)fail.push({who:r,msg:'被黑球爆炸波及'});
    }return fail;
   },custom:(pos,mem)=>(mem[key]||[]).filter(o=>!o.done).map(o=>({who:o.target,msg:'黑球未及時處理'})),advice:(pos,mem)=>(mem[key]||[]).filter(o=>o.done&&o.hit!==o.expect).map(o=>({who:o.hit,msg:'黑球分工偏離'}))});
 }
 return ['連擊・V 字兩輪黑球',orbWave(0),orbWave(1)];
}
function tenstrike(rand){
 const v=positions([[-8,0],[-5,4],[-10,-4],[-2,7],[2,7],[10,-4],[8,0],[5,4]]);const first=shuffle(roles,rand).slice(0,4),ss=[];
 for(let i=0;i<2;i++){const selected=(i===0?first:without(...first)).sort((a,b)=>roles.indexOf(a)-roles.indexOf(b));const idle=without(...selected);const targets={...cluster(idle,i===0?links[2]:[0,-15]),...Object.fromEntries(selected.map((k,j)=>[k,polar(19,((i===0?-165:15)+j*50)*Math.PI/180)]))};
 ss.push(step('大地搖動 '+(i+1),5,targets,{...(i===0?{initial:v}:{}),boss:[0,0],marks:selected,status:marked(selected,'地震點名'),props:linkProps(),cue:i?'第二波點名改往南邊散開。沒有點名的人到北側 A。':'第一波四個點名往北側散開，其餘四人到南側 3。扇形從王朝點名者，不要掃到別人。',hazardsAt:pos=>selected.map(k=>dynamicCone([0,0],pos[k],without(k))),advice:assignedNear(targets,selected,3)}));}
 return ['連擊・兩波 V 字地震',...ss];
}
// Source: new-Minto H3 macro lines 184–197, cactbot Quickmarch event
// deltas, BossMod P3QuickmarchTrio. The three dragon origins and exact
// safe-point distances are representative (not same-pull packet coordinates).
function quickmarchShakers(rand){
 const rotation=Math.floor(rand()*8)*Math.PI/4, tr=p=>rotate(p,rotation);
 const local=positions([[-19,-3],[-19,3],[-16,-10],[-16,10],[16,10],[16,-10],[19,-3],[19,3]]);
 const initial=map(local,p=>tr(p.map(v=>v*.9)));
 const away=map(positions([[-9,-3],[-9,3],[-16,-16],[-16,16],[16,16],[16,-16],[9,-3],[9,3]]),p=>tr(p.map(v=>v*.9)));
 const dragons=[tr([0,-21]),tr([-8,-19]),tr([8,-19])];
 // Adjacent outer bosses dive through arena centre; the exact historical
 // layout was not recorded, so this representative geometry is labeled.
 // Offset side dragons travel parallel to the middle dive in this layout.
 const dive=dragons.map((p,i)=>line(p,rotation+Math.PI/2,i?8:12,'被三重俯衝擊中'));
 const props=dragons.map((p,i)=>prop(p,['巴','雙塔','奈'][i],2));
 const centerSpread=map(positions([[-7,-3],[-7,3],[-8,-10],[-8,10],[8,10],[8,-10],[7,-3],[7,3]]),tr);
 const dpsStack=tr([10,0]), healerGoal=Object.fromEntries(Object.entries({H1:[0,-18],H2:[-18,0],H3:[0,18]}).map(([k,p])=>[k,tr(p)]));
 const goal={...healerGoal,MT:tr([-7,-4]),ST:tr([-7,4]),...cluster(DS,dpsStack)};
 const spreadTargets=shuffle(roles,rand).slice(0,4);
 const mark=HS;
 const puddleTargets=shuffle(roles,rand).slice(0,3);
 const checkTwister=(pos,mem,t)=>t>=1.3?twisterAvoid(pos,mem):[];
 // At cast completion snapshot actual positions; the next step immediately
 // leaves them along the macro arrows. Never preload the hazard in challenge.
 const opener=step('進軍・三王俯衝',8,initial,{initial:cluster(roles,[0,0]),hideBoss:true,props,challengeName:'進軍的三重奏',nameLive:'進軍的三重奏',cue:'三隻王所在為北；看外圈出現的位置，依巨集左四、右四散開。俯衝讀條完成才沿箭頭離開。',hazards:dive,effects(pos,mem){mem.twisters=Object.values(pos).map(p=>col(p,1.4,'踩中旋風',undefined,true));}});
 // First real movement away from the completed cast; spread positions are
 // local magnitude approximations, separate from exact role/direction rule.
 const spreadStep=step('進軍・旋風與散開',4,centerSpread,{hideBoss:true,marks:[],challengeName:'旋風',nameLive:'旋風',cue:'旋風已鎖定。H1/D1 向北、MT/ST 向右內、D2/D3 向左內、H2/H3 向南。別踩留下來的旋風，也別碰到隊友。',targetAt:(k,t)=>t<1.55?away[k]:centerSpread[k],persistentAt:(mem,s,t)=>t>=1.3?mem.twisters||[]:[],tickCheck:checkTwister,checks:[spread(centerSpread,spreadTargets,5,'百萬核爆散開重疊')],effects(pos,mem){mem.quickPuddles=puddleTargets.map(k=>col(pos[k],6,'被百萬核爆地面範圍波及'));}});
 const prepare=step('進軍・地面核爆',2,cluster(roles,[0,0]),{boss:[0,0],marks:DS,challengeName:'百萬核爆',nameLive:'百萬核爆',status:marked(DS,'百萬核爆分攤點名'),cue:'三輸出看到分攤點名後往東側集合；三補準備外圈地震位置。先離開上一輪留下的地面範圍。',hazardsAt:(pos,mem)=>mem.quickPuddles||[],effects(pos,mem){delete mem.twisters;delete mem.quickPuddles;}});
 // Two random players are tethered, tanks must cross the actual drawn
 // line segment to acquire them. The interception threshold is a spatial
 // practice approximation, not the game's exact server transfer radius.
 const tetherSeed=shuffle(without('MT','ST'),rand).slice(0,2), tankFinal={MT:tr([-8,0]),ST:tr([0,8])}, tetherGoals={...goal,...tankFinal};
 const getTethers=mem=>mem.quickTethers??tetherSeed;
 const linksAt=(mem,s,t)=>getTethers(mem).map(k=>[[0,0],k,'#e7c758']);
 const tetherTick=(pos,mem,t)=>{
  mem.quickTethers??=[...tetherSeed];mem.quickSweep??={};
  for(const tank of TS){
   if(mem.quickTethers.includes(tank))continue;
   const p=pos[tank],rad=Math.hypot(...p),ring=tank==='MT'?2.7:4,prev=mem.quickSweep[tank]??={reverse:0};
   if(Math.abs(rad-ring)<.65){
    const a=Math.atan2(p[1],p[0]);if(Number.isFinite(prev.angle)){const d=Math.atan2(Math.sin(a-prev.angle),Math.cos(a-prev.angle));if(d*(tank==='MT'?1:-1)<0)prev.reverse+=Math.abs(d);}
    prev.angle=a;
   }else delete prev.angle;
   const i=mem.quickTethers.findIndex(k=>!TS.includes(k)&&(()=>{
    const d=pos[k],n=d[0]*d[0]+d[1]*d[1],p=pos[tank];if(n<1)return false;
    const u=(p[0]*d[0]+p[1]*d[1])/n;
    return u>.10&&u<.95&&dist(p,d.map(v=>v*u))<.8;
   })());if(i>=0)mem.quickTethers[i]=tank;
  }return [];
 };
 // Macro states MT clockwise inner, then west (9h); ST counterclockwise
 // outer. Relative directions are exact; start angle and ring radii are
 // practice approximations. No direct projection/teleport to the chosen line.
 const tetherRoute=(k,t,pos,mem)=>{
  if(!TS.includes(k))return goal[k];
  const current=getTethers(mem);
  if(current.includes(k))return tankFinal[k];
  const local=rotate(pos[k],-rotation),rad=Math.hypot(...local),r=k==='MT'?2.7:4;
  if(rad<r-.3)return tr(polar(r,Math.PI));
  const angle=Math.atan2(local[1],local[0]),dir=k==='MT'?1:-1;
  return tr(polar(r,angle+dir*.24));
 };

 const stackStep=step('進軍・百萬核爆分攤',2,goal,{boss:[0,0],marks:DS,challengeName:'百萬核爆',nameLive:'百萬核爆',status:marked(DS,'百萬核爆分攤點名'),cue:'三名輸出在東側分攤；三補準備外圈地震。MT 順時針走內圈，ST 逆時針走外圈，穿過實際出現的線。拿到線後離開人群，MT 去九點內側。',checks:[stack(DS,'D1',5)],linksAt,tickCheck:tetherTick,targetAt:tetherRoute});
 const shakers=step('大地搖動',2,goal,{boss:[0,0],marks:mark,status:marked(mark,'地震點名'),cue:'三補地震朝各自外圈，雙坦持續接線並離開輸出分攤點。MT 順時針內圈接線後去九點；ST 逆時針走外圈接線，最後離開其他人。',linksAt,tickCheck:tetherTick,targetAt:tetherRoute,hazardsAt:pos=>mark.map(k=>dynamicCone([0,0],pos[k],without(k,...TS))),advice:assignedNear(goal,HS,3)});
 const tempest=step('進軍・風暴之翼',2,tetherGoals,{boss:[0,0],challengeName:'風暴之翼',nameLive:'風暴之翼',cue:'最後兩條線應各由一名坦克承受；別進入坦克附近五碼。線消失後仍須遠離坦克。',targetAt:tetherRoute,linksAt:(mem,s,t)=>t<.6?linksAt(mem,s,t):[],tickCheck:(pos,mem,t)=>t<.6?tetherTick(pos,mem,t):[],custom:(pos,mem)=>getTethers(mem).flatMap(k=>[...(!TS.includes(k)?[{who:k,msg:'非坦克承受風暴之翼'}]:[]),...roles.filter(r=>r!==k&&dist(pos[r],pos[k])<=5).map(r=>({who:r,msg:'被風暴之翼範圍波及'}))]),advice:(pos,mem)=>TS.flatMap(k=>(mem.quickSweep?.[k]?.reverse??0)>.35?[{who:k,msg:k==='MT'?'接線逆走：新敏都 MT 順時針走內圈':'接線逆走：新敏都 ST 逆時針走外圈'}]:[]),hazardsAt:(pos,mem)=>getTethers(mem).map(k=>col(pos[k],5,'風暴之翼',[]))});
 return ['進軍・俯衝、旋風、三補地震與接線（代表排列）',opener,spreadStep,prepare,stackStep,shakers,tempest];
}
function blackfire(rand){
 const rot=Math.floor(rand()*8)*Math.PI/4, transform=p=>rotate(p,rot), boss=transform([0,-21]);
 const tight=p=>Object.fromEntries(roles.map((k,i)=>[k,add(p,polar(.08,i*Math.PI/4))]));
 const designated=shuffle(roles,rand)[0],path=Array.from({length:5},(_,i)=>transform([0,-5.1*i])), init=tight(path[0]), ss=[];
 const active=(mem,time)=>(mem.bfPuddles||[]).filter(h=>h.at<=time+1e-6);
 const check=(pos,mem,time)=>roles.flatMap(k=>active(mem,time).some(h=>hit(h,pos[k]))?[{who:k,msg:'站在液體地獄'}]:[]);
 for(let i=0;i<5;i++){
  const sec=i===0?2.4:1.125,offset=i===0?0:2.4+(i-1)*1.125,goal=tight(path[i]);
  ss.push(step('黑炎・液體地獄 '+(i+1),sec,goal,{...(i===0?{initial:init}:{}),hideBoss:true,props:[prop(boss,'奈',1.7)],cue:'跟著全隊向奈爾方向直走，連續五次地火只留在中線，再依職能往左右散。此段不含先前俯衝。',persistentAt:(mem,s,t)=>active(mem,offset+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+t),effects(pos,mem){mem.bfPuddles??=[];mem.bfPuddles.push({...col(pos[designated],6,'站在液體地獄',undefined,true),at:2.4+i*1.125+1.8});}}));
 }
 const offset=2.4+4*1.125, flank=map(Object.fromEntries(roles.map(k=>[k,[HS.includes(k)?-8:8,-20.4]])),transform);
 ss.push(step('黑炎・職能分側',3,flank,{hideBoss:true,props:[prop(boss,'奈',1.7)],cue:'五圈結束了，補師左側；雙坦和 DPS 右側，別穿過中間地火。',persistentAt:(mem,s,t)=>active(mem,offset+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+t)}));
 // Four stack marks example, exact assignment follows H priority (two H towers, one T, one DPS).
 const stackers=[shuffle(TS,rand)[0],shuffle(HS,rand)[0],...shuffle(DS,rand).slice(0,2)],h=HS.filter(k=>!stackers.includes(k)),d=DS.find(k=>!stackers.includes(k)),tank=TS.find(k=>!stackers.includes(k));
 const slots=[[-11,-5],[-11,6],[11,-5],[11,6]].map(transform);
 const targets={...cluster(stackers,transform([0,10])),[h[0]]:slots[0],[h[1]]:slots[1],[d]:slots[2],[tank]:slots[3]};
 const stage=step('黑炎・四塔與分攤',6.5,targets,{hideBoss:true,props:slots.map(p=>prop(p,'塔',3,'#9cdbb49b')),marks:stackers,status:marked(stackers,'分攤點名'),cue:'四名分攤點名往中央偏南集合；未點名補師依 H1、H2、H3 優先從左上到左下，DPS 右上，坦右下。此處採代表性點名組合。',targetAt:(k,t,pos,mem)=>stackers.includes(k)&&t<4.8?transform([HS.includes(k)?-9:9,10]):targets[k],checks:[stack(stackers,stackers[0],5)],custom:pos=>towers(pos,slots),advice:assignedNear(targets,roles,3),persistentAt:(mem,s,t)=>active(mem,offset+3+t),tickCheck:(pos,mem,t)=>check(pos,mem,offset+3+t)});
 ss.push(stage);return ['黑炎・五連地火、分側與四塔',...ss];
}
function grandOctetOpening(rand){
 const slot=Math.floor(rand()*8),a=-Math.PI/2+slot*Math.PI/4,dir=slot%2===0?-1:1;
 const choices=shuffle(Array.from({length:8},(_,i)=>i).filter(i=>i!==slot),rand),naelSlot=choices[0],twinSlot=choices[1],
  dragons=choices.slice(2).sort((i,j)=>((dir*(i-slot)%8+8)%8)-((dir*(j-slot)%8+8)%8));
 const render=i=>polar(21.5,-Math.PI/2+i*Math.PI/4),ns=render(naelSlot),prime=render(slot),twin=render(twinSlot),
  props=[prop(ns,'奈',1.8),prop(prime,'巴',2),prop(twin,'雙塔',1.8),...dragons.map(i=>prop(render(i),'龍',1.4))];
 const opposite=(slot+4)%8,angle=a+Math.PI+(naelSlot===opposite?dir*Math.PI/4:0), marksOrder=shuffle(roles,rand);
 const first=polar(19,angle),initial=cluster(roles,[0,0]);
 const tight=p=>Object.fromEntries(roles.map((k,i)=>[k,add(p,polar(.08,i*Math.PI/4))]));
 const path=time=>tight(polar(19,angle+dir*5.05*Math.max(0,time-4)/19));
 const locks=[.8,7.2,9.2,11.2,13.2,15.2,18.2],sources=[ns,...dragons.map(render),prime],hits=[4,11,13.2,15.2,17.2,19.2,21.2];
 const markerTimes=[0,2,4,6,8,10,17,26];
 function snapshot(pos,mem,abs){mem.octetBaits??={};for(let j=0;j<locks.length;j++)if(abs>=locks[j]&&!mem.octetBaits[j])mem.octetBaits[j]=[...pos[marksOrder[j]]];return [];}
 const beam=(i,mem)=>{const p=mem.octetBaits?.[i],src=sources[i];return p?[line(src,Math.atan2(p[1]-src[1],p[0]-src[0]),i===0?8:i===6?12:20,'被外圈龍俯衝命中')]:[];};
 const allMarks=(mem,s,t)=>marksOrder.filter((k,i)=>markerTimes[i]<=s.offset+t&&s.offset+t<locks[i]);
 const statusAt=(mem,k,s,t)=>allMarks(mem,s,t).includes(k)?'綠色點名':'—';
 const stages=hits.map((at,i)=>{
  const pre=hits[i-1]??0,goals=i===0?tight(first):path(at);
  return step(i===0?'群龍・奈爾俯衝':i===6?'群龍・巴哈俯衝':'群龍・外圈俯衝 '+i,at-pre,goals,{...(i===0?{initial}:{}),offset:pre,hideBoss:true,props,marksAt:allMarks,statusAt,tickCheck:(pos,mem,t)=>snapshot(pos,mem,pre+t),
   targetAt:(k,t)=>i===0?goals[k]:path(pre+t)[k],hazardsAt:(pos,mem)=>beam(i,mem),cue:i===0?'找外圈巴哈！綠點名出現，全隊往巴哈對面。如果奈爾佔那格，按跑圈方向偏一格。巴哈正點逆時針，斜點順時針。':'跟隊伍沿外圍按選定方向連續移動，不要切進場中。各條俯衝方向按實際點名位置鎖定；鎖定時序仍為練習近似。'
  });
 });
 // Last marker belongs to the only unmarked player. Representative towers
 // are free assignment (not a claimed exact pattern table for New Minto).
 const rot=-Math.PI/2+twinSlot*Math.PI/4+Math.PI/2,twinBait=marksOrder[7],towersAt=[[-12,0],[10,-12],[14,1],[0,14]].map(p=>rotate(p,rot));
 const tankLB=TS.find(k=>k!==twinBait)||'MT',assigned=shuffle(without(twinBait,tankLB),rand).slice(0,4),free=without(...assigned,twinBait);
 const post={...cluster(free,[0,3]),[twinBait]:rotate([-9,-13],rot),...Object.fromEntries(assigned.map((k,i)=>[k,towersAt[i]]))};
 const baseProps=[prop(twin,'雙塔',1.8),...towersAt.map(p=>prop(p,'塔',3,'#9cdbb49b'))];
 stages.push(step('群龍・塔與最後點名',4.8,post,{hideBoss:true,props:baseProps,cue:'巴哈俯衝已結束，進內圈找塔。最後未曾點名的人負責雙塔俯衝；這是示意的四塔配置。'}));
 stages.push(step('群龍・坦克 LB3',3,post,{hideBoss:true,props:baseProps,marks:[twinBait],status:marked([twinBait],'綠色點名'),cue:'最後點名者在雙塔側引導。非引導坦克先按 Q 使用坦克 LB3，減傷後仍需處理塔。',action:{roles:[tankLB],label:'坦克 LB3',require:true,window:3},effects(pos,mem){mem.lastBait=[...pos[twinBait]];}}));
 const final={...post,[twinBait]:rotate([-9,-6],rot)};
 stages.push(step('群龍・旋風俯衝',1.2,final,{hideBoss:true,props:baseProps,cue:'雙塔俯衝已鎖定，誘導者離開直線；旋風落點會留在當前位置附近。',hazardsAt:(pos,mem)=>mem.lastBait?[line(twin,Math.atan2(mem.lastBait[1]-twin[1],mem.lastBait[0]-twin[0]),8,'被雙塔俯衝命中')]:[],effects(pos,mem){mem.octTwister=map(pos,p=>[...p]);}}));
 const finalTowers={...final};
 stages.push(step('群龍・四塔',.8,finalTowers,{hideBoss:true,props:baseProps,cue:'四座塔各一人。這段不模擬實際坦克 LB3 減傷量或所有塔位 RNG。',custom:pos=>towers(pos,towersAt),effects(pos,mem){mem.octTwister=map(pos,p=>[...p]);}}));
 const away=map(finalTowers,p=>add(p,[2.8,0]));
 stages.push(step('群龍・旋風離場',.5,away,{hideBoss:true,props:baseProps,cue:'塔判定後立即離開剛才的位置，別踩到留下的旋風。',hazardsAt:(pos,mem)=>Object.values(mem.octTwister||{}).map(p=>col(p,1.4,'踩中旋風'))}));
 return ['群龍・跑圈及最後塔（代表時序）',...stages];
}
const p3=rand=>({id:'p3',title:'P3 巴哈姆特本體',brief:M,waymarks:marks,sections:[quickmarchShakers(rand),blackfire(rand),fellruin(rand),heavensfall(rand),tenstrikeOrbs(rand),tenstrike(rand),grandOctetOpening(rand)]});
function addOrbSection(rand){
 // Three fixed DPS receive Hatch in the documented H3 party. Generate begins at t=0;
 // orbs wait four seconds from approximate spawn time; Twister after 3+2.2+2s.
 const boss=[0,-14],initial={MT:[-4,-18],ST:[4,-18],H1:[-13,3],H2:[10,8],H3:[13,3],D1:[-5,-5],D2:[5,-5],D3:[0,14.5]};
 const pre={...initial,D1:links[0],D2:links[1]},away={MT:[-6,-18],ST:[6,-18],H1:[-15,3],H2:[12,8],H3:[15,3],D1:[-10,-6],D2:[10,-6],D3:[0,12.2]};
 const startOrbs=()=>DS.map((k,i)=>({target:k,p:add(boss,[(i-1)*2,0]),hit:false}));
 const propsAt=mem=>[...linkProps(),prop([-3,-15],'雙塔',1.7),prop([3,-15],'奈',1.7),...(mem.addOrbs||startOrbs()).filter(o=>!o.hit).map(o=>prop(o.p,'',.6,'#30303f'))];
 const statusAt=(mem,k)=>DS.includes(k)&&!(mem.addOrbs||[]).some(o=>o.target===k&&o.hit)?'黑球點名':'—';
 function orbsTick(pos,mem,t,s){
  const abs=s.offset+t,dt=Math.max(0,abs-Math.max(4,mem.addOrbTime??0));mem.addOrbTime=abs;
  mem.addOrbs??=startOrbs();mem.addFlash??=[];mem.addHits??=[];const result=[];
  if(abs>=4)for(const o of mem.addOrbs){if(o.hit)continue;const d=pos[o.target].map((x,i)=>x-o.p[i]),n=Math.hypot(...d),m=Math.min(n,dt*5);if(n>0)o.p=o.p.map((x,i)=>x+m*d[i]/n);
   const k=roles.filter(k=>dist(pos[k],o.p)<1).sort((a,b)=>dist(pos[a],o.p)-dist(pos[b],o.p))[0];if(!k)continue;o.hit=true;o.hitRole=k;const at=pos[k];mem.addFlash.push({...col(at,8,'被黑球爆炸波及',undefined,true),at:abs});
   if(!links.some(p=>dist(at,p)<=2))for(const r of roles)result.push({who:r,msg:'黑球在拘束器外爆炸'});
   if(mem.addHits.includes(k))result.push({who:k,msg:'連續承受黑球'});mem.addHits.push(k);
   for(const r of roles)if(r!==k&&dist(at,pos[r])<=8)result.push({who:r,msg:'被黑球爆炸波及'});
  }
  if(abs>=6.6&&!mem.twisterSnapshot&&!mem.twisters)mem.twisterSnapshot=map(pos,p=>[...p]);
  if(abs>=7.5&&mem.twisterSnapshot&&!mem.twisters){mem.twisters=Object.values(mem.twisterSnapshot).map(p=>col(p,1.25,'踩中旋風',undefined,true));delete mem.twisterSnapshot;}
  if(mem.twisters)result.push(...twisterAvoid(pos,mem));return result;
 }
 const base={hideBoss:true,propsAt,statusAt,marksAt:mem=>DS.filter(k=>statusAt(mem,k)!=='—'),persistentAt:(mem,s,t)=>[...(mem.twisters||[]),...(mem.addFlash||[]).filter(h=>s.offset+t-h.at<.35)],tickCheck:orbsTick};
 const g=step('魔力煉成・三黑球',3,pre,{...base,offset:0,initial,cue:'三個 DPS 確認自己的拘束器，D1/D2 先進左右；D3 暫留在南圈外，等待旋風。'});
 const waiting=step('黑球追蹤',2.2,pre,{...base,offset:3,cue:'黑球開始追蹤實際玩家位置，其他人離開路徑。D1/D2 在圈內承受，再準備閃旋風。'});
 const tw=step('旋風',2.3,away,{...base,offset:5.2,targetAt:(k,t,pos,mem)=>t<1.4?pre[k]:away[k],
 cue:'看到旋風讀條，D1/D2 已處理黑球後離開原位；D3 必須先離開南圈外的旋風落點。'});
 const last=step('黑球・南側',3.5,{...away,D3:links[2]},{...base,offset:7.5,cue:'旋風已放下，D3 現在進入南拘束器承受黑球，其他人不要進爆炸圈。',custom:(pos,mem)=>(mem.addOrbs||[]).filter(o=>!o.hit).map(o=>({who:o.target,msg:'黑球未及時處理'})),advice:(pos,mem)=>(mem.addOrbs||[]).filter(o=>o.hit&&o.hitRole!==o.target).map(o=>({who:o.hitRole,msg:'黑球分工偏離'}))});
 return ['雙王・魔力煉成與旋風',g,waiting,tw,last];
}
const p4=rand=>({id:'p4',title:'P4 雙王',brief:M,waymarks:marks,sections:[laterLiquid(rand,true),addOrbSection(rand),naelQuote(rand,[0,-12],"p4")]});
const goldBoss=[0,0];
function goldBuster(rand,i){
 const init=ring([0,0],7), busterPos=[0,-9],safePos=[0,8], inv=i===2?'MT':i===4?'ST':null, tank=i===4?'ST':'MT';
 const target=shuffle(roles,rand)[0];
 const afah=step('Morn Afah '+i,6,cluster(roles,safePos),{boss:goldBoss,initial:init,marks:[target],status:marked([target],'分攤點名'),cue:'全員集合承受隊伍分攤；實戰還必須事先排好減傷和補血。',checks:[stack(roles,target)]});
 if(i===5)return ['Morn Afah 5',afah];
 const others=without(...(inv?[inv]:TS)), goal={...cluster(others,safePos),...cluster(inv?[inv]:TS,busterPos)};
 const hit=step('Akh Morn '+i,4,goal,{boss:goldBoss,marks:[tank],status:marked([tank],'死刑'),cue:inv?'這次由 '+inv+' 使用無敵單吃，其他人離開四米範圍。':'這次由雙坦一起分攤死刑，其他人不要靠近坦。',checks:[stack(inv?[inv]:TS,tank)],action:inv?{roles:[inv],label:'無敵',require:true,window:4}:undefined});
 const seq=[afah,hit]; // continuously held multi-hit radius; counts 4/5/6/7 total including first per source timeline durations.
 for(let j=1;j<i+3;j++)seq.push(step('Akh Morn '+i,1.1,goal,{boss:goldBoss,marks:[tank],status:marked([tank],'死刑'),cue:hit.cue,checks:[stack(inv?[inv]:TS,tank)]}));
 return ['Morn Afah '+i+' / Akh Morn '+i,...seq];
}
function goldExa(rand){
 // Representative legal parallel lane from a cardinal/intercardinal. 3 pairs, six trains. First explosions four-second read, each line steps 8y every 1.5s (BossMod P5Exaflare). Wave-timing approximate: two new lines every 3s; never claim full generator parity.
 const rot=Math.floor(rand()*8)*Math.PI/4;
 const entries=[[-4,-4],[4,-4],[-20,-12],[-12,-12],[12,-20],[20,-20]].map((p,i)=>({p:rotate(p,rot),start:6+Math.floor(i/2)*3}));
 const speed=rotate([0,8],rot);const tMax=entries.at(-1).start+5*1.5;
 const hits=[];for(const l of entries){for(let n=0;n<6;n++)hits.push({at:l.start+n*1.5,p:[l.p[0]+speed[0]*n,l.p[1]+speed[1]*n],first:n===0});}
 const times=[...new Set(hits.map(h=>h.at))].sort((a,b)=>a-b); const safe=rotate([12,3],rot),back=rotate([4,3],rot);
 // Use safe after first line passes beyond central seam. Genuine collision at each actual explosion; no predictive paths shown in challenge.
 const init=cluster(roles,[0,0]); const order=times.map((at,i)=>{const now=hits.filter(h=>h.at===at);const targets=cluster(roles,i<2?safe:back);const previous=times[i-1]||0;return step('地火',at-previous,targets,{...(i===0?{initial:init}:{}),boss:goldBoss,targetAt:i===0?((k,t)=>t<2?init[k]:targets[k]):undefined,cue:i===0?'看到第一批地火讀條和方向後，移到安全空間。練習中只出現已開始的第一格，沒有預測線。':'每輪爆炸走八米；上一格爆炸結束後，才能進去。觀察已出現的地火，不要跟著紅色圈跑。',propsAt:(mem,s,t)=>entries.filter(e=>e.start>=previous+t&&e.start-4<=previous+t).flatMap(e=>[{...prop(e.p,'',6,'#efb55d60'),kind:'circle'},{...prop(e.p,'',1.8,'#dca355'),kind:'directionArrow',a:Math.PI/2+rot}]),hazards:now.map(h=>col(h.p,6,'踩到連續地火',undefined,false)),});});
 return ['地火・代表性車道',...order];
}
// Complete list of Gold movement events in canonical cactbot order; still a
// representative Exaflare lane family and no actual HP/mitigation calculation.
function goldenTimeline(rand){
 const seq=[], initial=ring([0,0],7);let elapsed=0;
 function appendAt(steps,at){for(let j=0;j<steps.length;j++){const s={...steps[j]};delete s.initial;if(j===0)s.sec=at-elapsed;if(s.sec<=0)throw Error('Golden timeline order');seq.push(s);elapsed+=s.sec;}}
 function pair(n,afahAt,akhAt){const [,afah,...akh]=goldBuster(rand,n);if(afahAt!=null)appendAt([afah],afahAt);if(akhAt!=null)appendAt(akh,akhAt);}
 function exa(at){const [, ...moves]=goldExa(rand);const prepare=step('準備連續地火',at-elapsed,cluster(roles,[0,0]),{boss:goldBoss,cue:'集合靠場中，等待實際地火方向出現再移動。'});appendAt([prepare],at);for(const s of moves){delete s.initial;seq.push(s);elapsed+=s.sec;}}
 pair(1,6.1,12.5);exa(19);pair(2,null,44.3);pair(2,61.9,null);exa(68.2);
 pair(3,95.5,107.7);exa(118.4);pair(4,145.6,157.7);exa(169.5);pair(5,196.6,null);
 const final=positions([[0,-8],[0,5],[-8,9],[4,14],[8,9],[-8,0],[8,0],[-4,14]]);
 appendAt([step('Morn Afah Enrage',12.1,final,{boss:goldBoss,cue:'時間切れ前最後散位。練習沒有 DPS 與真實傷害量，不能當作通關。',advice:assignedNear(final,roles,3)})],208.7);
 seq[0].initial=initial;return ['金巴哈・連續時間軸（代表地火）',...seq];
}
const p5=rand=>({id:'p5',title:'P5 金巴哈',brief:M,waymarks:marks,sections:[goldenTimeline(rand),...Array.from({length:5},(_,i)=>goldBuster(rand,i+1)),goldExa(rand)]});
export function getPhases(seed){return [p1,p2,p3,p4,p5].map((fn,i)=>{const raw=fn(rng(String(seed)+':p'+(i+1))),steps=[],checkpoints=[];for(const [name,...ss] of raw.sections){checkpoints.push({name,index:steps.length,id:raw.id+'-'+checkpoints.length,brief:raw.brief});for(const s of ss){if(!roles.every(k=>Array.isArray(s.targets[k])&&s.targets[k].every(Number.isFinite)&&Math.hypot(...s.targets[k])<=R+1e-6))throw Error(raw.id+' invalid plan '+s.name);steps.push(s);}}return {...raw,arenaRadius:R,arenaShape:'circle',steps,checkpoints};});}

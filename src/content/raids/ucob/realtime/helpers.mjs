import {roles,dist,hit} from './rules.mjs';
export const R=22;
export const HS=['H1','H2','H3'];
export const DS=['D1','D2','D3'];
export const TS=['MT','ST'];
export const all=p=>Object.fromEntries(roles.map(k=>[k,[...p]]));
export const positions=(arr)=>Object.fromEntries(roles.map((k,i)=>[k,arr[i]]));
export const map=(ps,fn)=>Object.fromEntries(roles.map(k=>[k,fn(ps[k],k)]));
export const without=(...xs)=>roles.filter(k=>!xs.includes(k));
export const polar=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r];
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
export const rotate=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
export const shuffle=(arr,rand)=>{const a=[...arr];for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export const ring=(p,r)=>positions(roles.map((_,i)=>add(p,polar(r,-Math.PI/2+i*Math.PI/4))));
export const cluster=(keys,c)=>Object.fromEntries(keys.map((k,i)=>[k,add(c,polar(.55, i*2*Math.PI/keys.length))]));
export const col=(p,r,message,roles,show=false)=>({kind:'circle',x:p[0],y:p[1],r,message,roles,show});
export const prop=(p,label,r=1,color='#77d2a7')=>({kind:'circle',x:p[0],y:p[1],r,label,color});
export const line=(p,a,w,msg)=>({kind:'rect',x:p[0]+Math.cos(a)*30,y:p[1]+Math.sin(a)*30,w:60,h:w,a,message:msg});
// Reference illustration (not the original macro's exact coordinate preset).
// Macro positions: A north, 1 west/north, 2 east/north, 3 south, 4 center, B 2 o'clock, C 7 o'clock.
export const links=[[-7.57,-4.38],[7.57,-4.38],[0,8.75]];
export const marks=[['A',0,-19],['B',16.45,-9.5],['C',-9.5,16.45],['1',...links[0]],['2',...links[1]],['3',...links[2]],['4',0,0]];
export const linkProps=(n=3)=>links.slice(0,n).map(p=>prop(p,'',2,'#889aafad'));
export const marked=(keys,label)=>Object.fromEntries(keys.map(k=>[k,label]));
export const spread=(targets,rs,r,msg)=>({kind:'spread',roles:rs,r,message:msg});
export const stack=(rs,target,r=4)=>({kind:'stack',target,r,roles:rs,min:rs.length,max:rs.length,message:'分攤人數或位置錯誤'});
export function assignedNear(targets,keys,r=2){return (pos)=>keys.flatMap(k=>dist(pos[k],targets[k])<=r?[]:[{who:k,msg:'分工位置偏離'}]);}
export function towers(pos,towers){return towers.flatMap(p=>{const here=roles.filter(k=>dist(p,pos[k])<=3);return here.length!==1?(here.length?here:roles).map(k=>({who:k,msg:'踏塔人數錯誤'})):[];});}
export const base={arenaRadius:R,bossHeading:-Math.PI/2};
const visibleNames={
 '準備下一次旋風':'準備中','火球・七人分攤':'火球','雙塔・拉至 ':'雙塔尼亞',
 '黑炎・職能分側':'黑炎的三重奏','黑炎・四塔與分攤':'百萬核爆','黑炎・液體地獄 ':'液體地獄',
 '群龍・塔與最後點名':'群龍的八重奏','群龍・坦克 LB3':'群龍的八重奏','群龍・旋風離場':'旋風','群龍・旋風俯衝':'雙塔俯衝',
 '俯衝・第二批與坦克 LB3':'俯衝','俯衝・抗擊退':'奈爾','俯衝・第二位鎖定':'俯衝','俯衝第二點名・放黑洞':'俯衝','準備連續地火':'準備中',
 '白圈解除 ':'救贖之翼','檢查死之宣告':'死之宣告','最後八顆冰球':'冰球','魔力煉成・三黑球':'魔力煉成',
};
export function step(name,sec,targets,extra={}){
 const key=Object.keys(visibleNames).find(k=>k.endsWith(' ')?name.startsWith(k):k===name);
 const live=key?visibleNames[key]:name;return {...base,name,nameLive:live,challengeName:live,sec,targets,...extra};
}
export function dynamicCone(origin,p,roles,arc=Math.PI/2,msg='被地震圈波及'){return {kind:'cone',x:origin[0],y:origin[1],a:Math.atan2(p[1]-origin[1],p[0]-origin[0]),r:60,arc,roles,message:msg};}
export function twister({name='旋風',initial,targets,boss,sec=2.3,props=[],cue='看到旋風讀條，預留自己的方向，最後時刻離開原本站點。',extra={}}){
 const snap=Math.max(.1,sec-.6);return step(name,sec,targets,{initial,boss,props,cue, targetAt:(k,t)=>t<snap?initial[k]:targets[k],tickCheck(pos,mem,t){
  if(t>=snap&&!mem.twisterSnapshot)mem.twisterSnapshot=map(pos,p=>[...p]);return [];
 },hazardsAt(pos,mem){return Object.values(mem.twisterSnapshot||{}).map(p=>col(p,1.25,'踩中旋風'));},effects(pos,mem){mem.twisters=Object.values(mem.twisterSnapshot||{}).map(p=>col(p,1.25,'踩中旋風',undefined,true));delete mem.twisterSnapshot;}, ...extra});
}
export function twisterAvoid(pos,mem){return roles.flatMap(k=>(mem.twisters||[]).some(h=>hit(h,pos[k]))?[{who:k,msg:'踩中未消失的旋風'}]:[]);}
export function hatchChecks(pos,assign,allLinks,exempt=[]){const result=[];for(const [k,i] of Object.entries(assign)){const p=pos[k],n=allLinks[i];if(dist(p,n)>2)result.push({who:k,msg:'未在拘束器內承受黑球'});for(const r of roles)if(r!==k&&!exempt.includes(r)&&dist(pos[r],p)<=8)result.push({who:r,msg:'被黑球爆炸波及'});}return result;}

// Visibility graph routes AI around actual dropped Twisters. No movement teleport.
export function aroundTwisters(k,target,pos,mem){
 const hazards=mem.twisters||[]; if(!hazards.length)return target;
 const from=pos[k], nodes=[from,target,...hazards.flatMap(h=>Array.from({length:12},(_,i)=>add([h.x,h.y],polar(h.r+Math.max(.3,h.r*.06+.1),i*Math.PI/6))))];
 const clear=(a,b)=>hazards.every(h=>{const dx=b[0]-a[0],dy=b[1]-a[1],sq=dx*dx+dy*dy,u=Math.max(0,Math.min(1,sq?((h.x-a[0])*dx+(h.y-a[1])*dy)/sq:0));return dist([a[0]+u*dx,a[1]+u*dy],[h.x,h.y])>h.r+.04;});
 if(clear(from,target))return target;
 mem.twisterRoutes??={};
 if(!mem.twisterRoutes[k]){
  const best=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),seen=new Set();best[0]=0;
  for(let i=0;i<nodes.length;i++){
   let id=-1;for(let j=0;j<nodes.length;j++)if(!seen.has(j)&&best[j]<(id<0?Infinity:best[id]))id=j;
   if(id<0||id===1)break;seen.add(id);
   for(let j=1;j<nodes.length;j++)if(!seen.has(j)&&Math.hypot(...nodes[j])<R){const len=dist(nodes[id],nodes[j]);if(best[id]+len<best[j]&&clear(nodes[id],nodes[j])){best[j]=best[id]+len;previous[j]=id;}}
  }
  const path=[];let at=1;while(at>0&&previous[at]>=0){path.unshift(nodes[at]);at=previous[at];}mem.twisterRoutes[k]=at===0?path:[target];
 }
 const route=mem.twisterRoutes[k];while(route.length>1&&dist(from,route[0])<.12)route.shift();return route[0]||target;
}

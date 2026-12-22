import {obj,tank,roles,pairs,heals,dps,th,cards,corners,rotate,mul,add,dist,circle,hits,point} from './rules.mjs';
import {sticky} from './canvas.mjs';
import {cactusLayouts} from './cactus.mjs';
const cactus=p=>circle(...p,10,'仙人掌飛針');
export function desert(r){
 const spr=[tank[r(2)],dps[r(4)]],six=roles.filter(k=>!spr.includes(k)),stack=six.filter(k=>dps.includes(k))[r(3)];
 const style=r(4),pattern=cactusLayouts[style];
 const candidate=pattern.map(ps=>{
   const found=[];
   for(let y=-19;y<=-13;y++)for(let x=-18.5;x<=18.5;x+=.5){
    const clearance=Math.min(...ps.map(p=>dist(p,[x,y])));
    if(clearance>10.45)found.push({p:[x,y],clearance});
   }
   return found;
 });
 const paths=candidate.reduce((prev,w,i)=>w.map(({p,clearance})=>{
   const choices=prev.map(a=>({a,d:dist(a.p,p)})).filter(a=>a.d<(i===0?29:18.9)).sort((a,b)=>(a.a.cost+a.d*.15)-(b.a.cost+b.d*.15));
   const best=choices[0];
   if(!best)return null;
   const firstBias=i===0?(style===3?(p[0]<0?24:0):(p[0]>0?24:0)):0;
   return {p,cost:best.a.cost+best.d*.15+firstBias+(p[1]+19)*.1- Math.min(clearance-10,3),path:[...best.a.path,p]};
 }).filter(Boolean),[{p:[0,-16],cost:0,path:[]}]);
 const route=paths.sort((a,b)=>a.cost-b.cost)[0]?.path;
 if(!route)throw Error('No continuous cactus route: '+style);
 const waves=pattern.map((centers,i)=>({
   name:'仙人掌飛針 '+(i+1)+'/6',sec:i?3:5,arena:'sand',boss:[0,-15],targets:obj(()=>route[i]),
   props:[...centers.map(p=>point(p,1.45,'仙人掌',{grows:true})),...(pattern[i+1]||[]).map(p=>point(p,.82,'嫩芽'))],
   hazards:centers.map(cactus),status:obj(k=>spr.includes(k)?'熱積蓄（後續遠離人群）':k===stack?'重熱積蓄（後續六人分攤）':'')
 }));
 const last=waves.at(-1).targets.MT;
 const heat=obj(k=>k===spr[0]?[17,-2]:k===spr[1]?[-17,-2]:last);
 const heatStep={name:'熱積蓄：兩人散開、六人分攤',sec:4.5,arena:'sand',targets:heat,marks:[...spr,stack],apply({effect}){
   for(const k of spr)effect(k,15,1,'15m 熱積蓄炸到隊友',[k]);effect(stack,5,6,'5m 重熱積蓄需六人分攤',six);
 }};
 const bad=r(4);
 const heating=obj(k=>mul(corners[(bad+(k==='H1'?3:k==='H2'?1:2))%4],19.4));
 const center=circle(0,0,23,'中央流沙');
 // Base image illustrates NW locked; rotate the complete nine-cactus layout.
 const plants=[[-17,-17],[-17,-8.5],[0,-10.6],[17,-8.5],[-10.6,0],[10.6,0],[17,0],[0,10.6],[17,8.5]].map(p=>rotate(p,bad));
 const props=plants.map(p=>point(p,1.45,'仙人掌',{grows:true}));
 const big=[
   {name:'中央流沙：雙補熱積蓄',sec:8,arena:'sand',targets:heating,props,area:[center],marks:heals,apply({effect}){
    for(const k of heals)effect(k,15,1,'補師熱積蓄波及隊友',[k]);
   }},
   {name:'中央流沙：九株仙人掌飛針',sec:.8,arena:'sand',targets:heating,props,area:[center],hazards:plants.map(cactus),showHazards:true},
   {name:'中央流沙：飛針已結算，準備開始下沉',sec:.46,arena:'sand',targets:heating,area:[center]},
   {name:'中央流沙開始下沉：留在安全角',sec:4.02,arena:'sand',targets:heating,area:[center],quicksand:p=>hits(p,center)}
 ];
 const turn=r(2)*2,wing=(r(2)?dps:th);
 const sandPoint=rotate([0,-20],turn),sand=circle(...sandPoint,23,'流沙');
 const park=obj(k=>rotate([(pairs.findIndex(p=>p.includes(k))-1.5)*9,wing.includes(k)?5.5:-2.8],turn));
 const out=obj(k=>rotate([(pairs.findIndex(p=>p.includes(k))-1.5)*9,wing.includes(k)?6:4],turn));
 const bombProps=(mem,t,fly)=>{
   const f=fly?Math.min(1,t/1.5):1;
   return (mem.bombs||[]).map(([k,p],i)=>[k,p,(mem.bombsStart?.[i]?.[1]||p)]).map(([k,p,a])=>point(a.map((x,i)=>x+(p[i]-x)*f),1.4,wing.includes(k)?'翼彈':'爆彈'));
 };
 return [
  ['仙人掌與熱積蓄',[{name:'糖心繪景：酷暑',sec:4,arena:'sand',boss:[0,-15],targets:obj(()=>[0,-16])},...waves,heatStep]],
  ['黏黏慕斯怪',sticky(r)],
  ['流沙雙補分散',big],
  ['炸彈投入流沙',[
   {name:'雙手塗鴉：八人分散，翅膀組面向流沙',sec:9,arena:'sand',targets:park,area:[sand],marks:wing,status:obj(k=>wing.includes(k)?'翅膀爆彈怪：站外朝流沙':'普通爆彈怪：直接放入流沙'),apply({pos,facing,effect,mem}){
     for(const k of roles)effect(k,6,1,'軟糊怪分散重疊',[k]);
     mem.bombsStart=roles.map(k=>[k,[...pos[k]]]);
     mem.bombs=roles.map(k=>[k,wing.includes(k)?add(pos[k],mul(wing.includes(k)&&k===mem.hero?facing[k]:rotate([0,-1],turn),16)):[...pos[k]]]);
   }},
   {name:'炸彈已落點：流沙尚未下沉，立刻撤出',sec:2.5,arena:'sand',targets:out,area:[sand],
    liveProps:(mem,t)=>bombProps(mem,t,true),apply({mem,fail}){
     const bombs=mem.bombs||[];
     mem.unabsorbed=bombs.filter(([,p])=>!hits(p,sand));
     for(const [k] of mem.unabsorbed)fail(k,'炸彈未進流沙：檢查站位與面向');
    }},
   {name:'流沙開始下沉：未被吸收的炸彈即將爆炸',sec:3.2,arena:'sand',targets:out,area:[sand],quicksand:p=>hits(p,sand),
    liveProps:mem=>(mem.unabsorbed||[]).map(([,p])=>point(p,1.4,'未吸收爆彈')),
    apply({pos,mem,fail}){
     for(const [,p] of mem.unabsorbed||[]){
       const blast=circle(...p,15,'未吸收爆彈：15m 爆炸');mem.resolvedShapes.push(blast);
       for(const k of roles)if(hits(pos[k],blast))fail(k,'被未吸收的 15m 爆彈波及');
     }
    }},
   {name:'慕斯怪大雨：流沙消退',sec:3,arena:'sand',targets:out,area:[sand],quicksand:p=>hits(p,sand)}
  ]]
 ];
}

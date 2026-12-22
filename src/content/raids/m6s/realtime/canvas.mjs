import {obj,tank,roles,pairs,groups,heals,dps,cards,corners,rotate,mul,add,dist,circle,hits,point} from './rules.mjs';
const roleRing=['D3','D4','H2','D2','D1','H1'];
export function tbs(nb,previous={},boss=[0,3]){
 const near=!previous.MT||previous.MT!==nb?'MT':'ST';
 const far=near==='MT'?'ST':'MT';
 const targets=obj(k=>add(boss,k===near?[0,-2]:k===far?[7,0]:[0,4.8]));
 return {name:'色彩狂熱',sec:7,targets,boss,initialTint:previous,expectedTint:{[near]:nb,[far]:nb==='暖'?'冷':'暖'},cue:'高舉：'+nb+'色',apply({pos,mem,fail,effect}){
   const ranks=[...roles].sort((a,b)=>dist(pos[a],boss)-dist(pos[b],boss));
   for(const [k,color] of [[ranks[0],nb],[ranks.at(-1),nb==='暖'?'冷':'暖']]){
      if(!tank.includes(k))fail(k,'遠近死刑誤誘導');
      if(mem[k]===color)fail(k,'連吃同色死刑');
      effect(k,4,1,'遠近死刑波及隊友',[k]);mem[k]=color;
   }
 }};
}
export function sticky(r,rot=0,boss=[0,0]){
 const a=roleRing[r(6)],b=roleRing[(roleRing.indexOf(a)+1+r(5))%6];
 const marks=[a,b];
 const loc=[[-3,-7],[3,-7],[7,0],[3,7],[-3,7],[-7,0]];
 const initial=obj(k=>add(boss,k==='MT'?[-.7,0]:k==='ST'?[.7,0]:rotate(loc[roleRing.indexOf(k)],rot)));
 const rank=(k,m)=>((roleRing.indexOf(m)-roleRing.indexOf(k)+6)%6);
 const routes={MT:['D3','H1','D1','D2','H2','D4'],ST:['D4','H2','D2','D1','H1','D3']};
 const side=Object.fromEntries(roles.map(k=>[k,tank.includes(k)?routes[k].find(m=>marks.includes(m)):[...marks].sort((x,y)=>{
   const xRank=rank(k,x),yRank=rank(k,y);
   return Math.min(xRank,6-xRank)-Math.min(yRank,6-yRank)||xRank-yRank;
 })[0]]));
 const by=m=>roles.filter(k=>side[k]===m);
 const stacks=obj(k=>initial[side[k]]);
 return [
  {name:'黏黏慕斯怪：點名分散',sec:6.7,boss,bossFace:rotate([0,-1],rot),targets:initial,marks,apply({effect}){for(const k of marks)effect(k,4,1,'黏黏點名波及隊友',[k]);}},
  {name:'黏黏慕斯怪：四四分攤',sec:6,boss,bossFace:rotate([0,-1],rot),targets:stacks,marks,freeze:[],hold:marks,apply({effect}){for(const k of marks)effect(k,4,4,'黏黏爆炸需要四人分攤',by(k));}}
 ];
}
export const drawingDeck=(()=>{
 const palette=[
  {name:'塗鴉爆彈怪',p:[-8,0],hs:()=>[-17,0,17].map(y=>circle(-8,y,15,'塗鴉爆彈怪'))},
  {name:'翅膀爆彈怪',p:[-8,0],hs:()=>[-17,0,17].map(y=>circle(8,y,15,'翅膀爆彈怪'))},
  ...cards.flatMap((p,j)=>[
   {name:'魔界花',j,p:mul(p,20),hs:()=>[{kind:'cone',x:p[0]*20,y:p[1]*20,a:Math.atan2(-p[1],-p[0]),r:55,arc:100*Math.PI/180,desc:'魔界花吐息'}]},
   {name:'夢魔',j,p:mul(p,20),hs:()=>[circle(...mul(p,20),30,'夢魔暗霧')]}
  ])
 ];
 return palette.filter(x=>x.j!==1).flatMap(l=>palette.filter(x=>x.j!==3&&x.j!==undefined).flatMap(rr=>{
   const hs=[...l.hs(),...rr.hs()],safe=corners.filter(p=>hs.every(h=>!hits(mul(p,12),h)));
   return safe.length===1&&l.j!==rr.j?[{l,rr,hs,safe:safe[0]}]:[];
 }));
})();
export function wings(r){
 const pat=drawingDeck[r(drawingDeck.length)],two=r(2)===0,g=two?pairs:groups;
 const {l,rr,hs,safe}=pat;
 // Facing arena centre: inner is towards the boss; positive lateral is your left.
 const dir=mul(safe,Math.SQRT1_2),left=[-dir[1],dir[0]];
 const pointInCorner=(radial,lateral)=>add(mul(dir,radial),mul(left,lateral));
 const spots=two?[pointInCorner(15.5,0),pointInCorner(19.2,5.7),pointInCorner(19.2,-5.7),pointInCorner(23.3,0)]:
  [pointInCorner(19.2,4.1),pointInCorner(19.2,-4.1)];
 const targets=obj(k=>spots[g.findIndex(gr=>gr.includes(k))]);
 const markDps=two&&r(2)===1;
 const taking=g.map(gr=>gr.find(k=>two?(markDps?k[0]==='D':tank.includes(k)||heals.includes(k)):heals.includes(k)));
 const launchTargets=obj(()=>pointInCorner(19.2-34,0));
 const axes=(p,v)=>p[0]*v[0]+p[1]*v[1];
 const checkStrategy=(pos,fail)=>{
   const rank=(gr,v)=>gr.reduce((sum,k)=>sum+axes(pos[k],v),0)/gr.length;
   const error=(gr,text)=>gr.forEach(k=>fail(k,'MMW 站位：'+text));
   if(two){
     const [inner,mt,st,outer]=pairs;
     const [ri,rm,rs,ro]=pairs.map(gr=>rank(gr,dir));
     const [li,lm,ls,lo]=pairs.map(gr=>rank(gr,left));
     if(ri>=Math.min(rm,rs)-.6)error(inner,'H1／D3 在中間靠場心');
     if(ro<=Math.max(rm,rs)+.6)error(outer,'H2／D4 在中間靠場外');
     if(lm<=Math.max(li,lo)+.6)error(mt,'MT／D1 在面朝場心的左側');
     if(ls>=Math.min(li,lo)-.6)error(st,'ST／D2 在面朝場心的右側');
   }else if(rank(groups[0],left)<=rank(groups[1],left)+.6){
     error(groups[0],'四四分攤 MT 組在左、ST 組在右');error(groups[1],'四四分攤 MT 組在左、ST 組在右');
   }
 };
 const props=[point(l.p,1.8,l.name),point(rr.p,1.8,rr.name)];
 return [
  {name:'雙手塗鴉：看畫與連線，準備飛行',sec:12.6,targets:launchTargets,cue:two?'四槍：二二':'兩槍：四四',props},
  {name:'翅膀標記：向面朝方向飛行 34m',sec:1.8,flight:34,flyDir:dir,props},
  {name:'色彩衝擊：落地分攤',sec:1.2,targets,marks:taking,hazards:hs,props,apply({effect,pos,fail}){
    checkStrategy(pos,fail);
    for(let i=0;i<g.length;i++)effect(taking[i],6,g[i].length,'色彩衝擊分攤人數／分組錯誤',g[i]);
  }}
 ];
}

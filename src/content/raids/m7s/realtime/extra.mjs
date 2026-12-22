import {roles,dist,hit} from './rules.mjs';
const c=([x,y],r)=>({kind:'circle',x,y,r});
const pMap=p=>Object.fromEntries(roles.map(k=>[k,p]));
const stage=(name,sec,targets,more={})=>({name,sec,targets,showHazards:true,...more});
const rect=(x,y,w,h,a=0)=>({kind:'rect',x,y,w,h,a});
const groups=[['MT','H1','D1','D3'],['ST','H2','D2','D4']];
const who=(a,b)=>({...Object.fromEntries(groups[0].map(k=>[k,a])),...Object.fromEntries(groups[1].map(k=>[k,b]))});
const shapePlots=(positions)=>positions.map(p=>({...c(p,1.1),label:'孢'}));
const plants=(positions)=>positions.map(p=>({...c(p,2.1),label:'芽'}));
export const space=(phase)=>phase==='p2'?[12.5,25]:[20,20];
export const start=(steps)=>{steps[0].initial=steps[0].targets;return steps;};
export function spores(flip,alternate=false,wall=false){
 // XivStrat spore_case_1/2 and spore-sac_1-2..4-2 digitized against the 40m floor.
 const reflect=([x,y])=>[flip*x,y], cell=([x,y])=>reflect([(x-1.5)*11.1,(y-1.5)*11.1]);
 const source=[[0,1],[2,0],[3,2],[1,3]];
 const branches=alternate?[
   [[0,2],[1,2]],[[1,0],[0,0]],[[3,1],[2,1]],[[2,3],[3,3]]
 ]:[
   [[0,0],[0,2]],[[1,0],[2,1]],[[3,1],[3,3]],[[1,2],[2,3]]
 ];
 const landing=source.map(cell), ends=branches.flat().map(cell);
 const near=reflect([5.55,5.55]), farN=reflect([17.8,-17.8]),farS=reflect([-17.8,17.8]);
 const initial=Object.fromEntries(roles.map(k=>[k,['MT','ST','D1','D2'].includes(k)?near:(wall?(k==='D4'||(k==='H1'&&flip===1)||(k==='H2'&&flip===-1)):k[0]==='H')?farS:farN]));
 return {landing,ends,initial,steps:start([
   stage('孢囊：看四顆孢子落點',6.2,initial,{clear:true,hazards:landing.map(p=>c(p,8)),props:shapePlots(landing)}),
   stage('花粉：原點和藤蔓末端都爆炸',4,initial,{hazards:[...landing,...ends].map(p=>c(p,8)),props:landing.flatMap(([x,y],i)=>ends.slice(i*2,i*2+2).map((to,j,all)=>({x,y,r:1,kind:'fire',to,...(alternate&&j?{via:all[0],viaFraction:.5}:{}),label:'蔓'})))})
 ])};
}
export function movingPlants(landing){
 const goal=[[-10.4,-10.4],[10.4,10.4]], tankTargets={MT:goal[0],ST:goal[1]};
 return [
  stage('取得花芽仇恨：MT 拉西北、ST 拉東南，各到 1／3',6.4,{...who([-11,-11],[11,11]),...tankTargets},{
    p3Spawn:landing,p3Aggro:true,p3Track:true,p3Pull:goal,action:'取得自己兩隻花芽仇恨',actionRoles:['MT','ST']
  }),
  stage('石化波動：用兩組實際移動的花芽遮住視線',4.2,who([-13.5,-13.5],[13.5,13.5]),{
    boss:[0,0],p3Track:true,p3Cover:true
  })
 ];
}
export function sporeCloud(r,weapon){
 // Digitized the six by three spawn grid in XivStrat sporesplosion_pos.webp.
 // The diagram is horizontal, so its x-coordinate maps to world long-axis y.
 const locations=[-8.2,0,8.2].flatMap(x=>[-21,-12.6,-4.2,4.2,12.6,21].map(y=>[x,y]));
 const grid=[];for(let x=-12;x<=12;x+=1)for(let y=-24;y<=24;y+=1)grid.push([x,y]);
 function buildPath(batches){
   const safe=batches.map(batch=>grid.filter(p=>batch.every(q=>dist(p,q)>8.2)));
   // Start in a later puddle if reachable, then transfer into an earlier patch after it has resolved.
   const exit=weapon.targets.MT, bias=[0,Math.sign(weapon.bossFrom[1])*8], nearest=(points,origin,score)=>
   points.reduce((best,q)=>dist(origin,q)>12?best:best==null||score(q)<score(best)?q:best,null);
   let path=null,best=Infinity;
   for(const middle of safe[1]){
     const first=nearest(safe[0],middle,q=>dist(q,bias)+.13*dist(q,middle)-(batches[2].some(z=>dist(z,q)<8)?3:0));
     const third=nearest(safe[2],middle,q=>dist(q,exit)+.18*dist(q,middle)-(batches[0].some(z=>dist(z,q)<8)?3:0));
     if(!first||!third||dist(exit,third)>31.6)continue;
     const score=dist(bias,first)+dist(exit,third)+.22*(dist(first,middle)+dist(middle,third));
     if(score<best){best=score;path=[first,middle,third];}
   }
   return path;
 }
 let batches,path;
 for(let tries=0;tries<60&&!path;tries++){
   const order=[...locations];
   for(let i=order.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
   batches=[order.slice(0,6),order.slice(6,12),order.slice(12,18)];path=buildPath(batches);
 }
 if(!path)throw new Error('No reachable Spore Cloud path for this seed');
 const ah=batches.map(b=>b.map(p=>c(p,8)));
 const [safeA,safeB,safeC]=path;
 const {boss,bossFrom,cue,wallTell}=weapon;
 return start([
  stage('孢子雲：第一批落點',7,pMap(safeA),{clear:true,boss:bossFrom,floorDisplay:ah[0]}),
  stage('孢子雲：第二、三批陸續出現',2,pMap(safeA),{boss:bossFrom,floorDisplay:[...ah[0],...ah[1]]}),
  stage('第一批孢子判定',1,pMap(safeA),{boss:bossFrom,hazards:ah[0],floorDisplay:[...ah[1],...ah[2]]}),
  stage('第二批判定；王同時亮武器連到對側牆',2,pMap(safeB),{boss,bossFrom,wallTell,cue,hazards:ah[1],floorDisplay:ah[2]}),
  stage('第三批判定：穿回已爆的地板，留意王已換牆',2,pMap(safeC),{boss,cue,hazards:ah[2]}),
  {...weapon,name:'孢子雲後野蠻橫掃：先前記住的武器結算',sec:5.2,bossFrom:undefined,wallTell:undefined,clear:false}
 ]);
}
export function transition(from){
 if(from==='p2')return start([stage('強震衝：全員掉到 P3，不需跑特定點',6,pMap([0,0]),{clear:true,boss:[0,0]})]);
 const boss=[0,0], targets=pMap([0,-19]);
 // Floor destinations follow BossMod world bounds; push length is a practice approximation.
 return start([stage('新生超豪華野蠻大亂擊：靠北準備擊飛',8,targets,{
    clear:true,boss,knockback:{boss,distance:57,landing:{x:12.5,minY:-120,maxY:-70}},
    props:[{x:0,y:-18,r:2.8,label:'轉場',positive:true,kind:'spotlight'}]
 })]);
}
export const slideAOE=(wall,steel)=>steel?c(wall,25):{kind:'donut',x:wall[0],y:wall[1],inner:21.712,r:88};
export function wallSwing(r,stageId='open',previous){
 const walls=[[0,-25],[-12.5,-12.5],[12.5,12.5]];
 const steel=r()<.5;
 const source=previous||(stageId==='open'?walls[0]:walls[1+Math.floor(r()*2)]);
 const options=walls.filter(w=>dist(w,source)>.01&&(stageId==='later'||w[0]!==0));
 const boss=options[Math.floor(r()*options.length)], short=boss[0]===0;
 const longTransform=([x,y])=>boss[0]<0?[x,y]:[-x,-y];
 const inside=short?[0,-13]:longTransform([-6,-6]);
 const outside=short?[0,9]:longTransform([4,14]);
 const shortSpread=[[-9,-19],[9,-19],[-9,-10],[9,-10],[-9,1],[9,1],[-9,13],[9,13]];
 const longSpread=[[-8,-22],[5,-22],[-9,-3],[0,-2],[-9,7],[0,8],[-4,20],[8,19]].map(longTransform);
 const spread=Object.fromEntries(roles.map((k,i)=>[k,(short?shortSpread:longSpread)[i]]));
 const gaze=short?rect(0,0,14,50):rect(0,boss[1],25,14);
 return start([
  stage('石製武器：辨認手中的棒槌／長刀',4.6,pMap(short?[0,-4]:longTransform([0,3])),{clear:true,boss:source,cue:steel?'棍棒':'長刀'}),
  stage('野蠻橫掃：讀王牆線再跑安全區',7,pMap(steel?outside:inside),{boss,bossFrom:source,wallTell:boss,cue:steel?'棍棒':'長刀',hazards:[slideAOE(boss,steel)]}),
  stage('雷擊：八人各有半徑 6 米點名',6.2,spread,{boss,marks:roles,checks:[{kind:'spread',roles,r:6}],floorDisplay:[gaze]}),
  stage('野蠻怒視：雷擊後另判定 14 米直線',.16,spread,{boss,hazards:[gaze]}),
  stage('荊棘領域：全隊傷害，集合補血',5,pMap(short?[0,-10]:longTransform([-5,-5])),{boss})
 ]);
}

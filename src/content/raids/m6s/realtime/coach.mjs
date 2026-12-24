import {direction,pointOK} from '../m5s/coach.mjs';
import {dryRoute} from './lava-walk.mjs';
// Observe only canonical state: a new signal, not a countdown update, starts a
// new lesson. Changing target positions may update the marker without pausing.
export function zooLesson(s,hero,mem,t,pos,baseTarget,wave){
 const z=mem.zoo;
 if(!s.zoo)return null;
 if(!z||z.wave!==wave||t===0)return {
  key:'pre-wave',target:null,
  extra:[
   wave===1?(hero==='MT'?'松鼠由 MT 引導，與 ST 的羊保持距離。':hero==='ST'?'羊由 ST 引導，與 MT 的松鼠保持距離。':'先跟著隊伍打羊，再按分工轉火。'):
   wave===2?(hero==='D3'?'你負責西魚首擊。':hero==='H2'?'你負責東魚首擊。':'不要搶魚首擊，跟著隊伍轉火。'):
   wave===3?(s.marks?.includes(hero)?'你被馬點名：先到東南側，讓馬遠離你開始追擊。':hero==='ST'?'把羊拉到東側；其他隊友集火馬。':'馬是集火主目標，依序接暈。'):
   (s.marks?.includes(hero)?'你被馬點名：先到東南側，讓馬遠離你開始追擊。':hero==='D3'?'你負責西魚首擊。':hero==='D4'?'你負責東魚首擊。':'魚和馬同時在場；依分工引導並集火。'),
   'F 攻擊，E 切換敵人，空白鍵眩暈馬。'
  ]
 };
 const live=z.actors.filter(a=>a.alive),fish=live.find(a=>a.kind==='fish'&&(a.owner===hero||a.tether===hero)),horse=live.find(a=>a.kind==='horse');
 const nextStunner=horse&&(z.wave===3?['MT','D1','D2']:['ST','MT','D1'])[horse.stuns];
 const stunned=!!(horse&&horse.stunUntil>z.age);
 const ownFish=fish&&!fish.tether&&fish.owner===hero;
 const notes=[];
 if(horse?.owner===hero){
  if(horse.root)notes.push('你被馬束縛，等待隊友擊倒牠。');
  else notes.push('你被馬點名：先到東南側，讓馬遠離你開始追擊。');
 }
 if(fish){
  if(ownFish)notes.push('這是你的羽魟首擊；若需換目標按 E，再按 F 建立連線。');
  else if(fish.tether===hero)notes.push(fish.drop!==null?'水圈即將落在你的腳下，往北側正確位置放圈，生成後立即離開。':'你有羽魟連線，噴水會讓周圍玩家易傷，與隊友保持距離。');
 }
 if(live.some(a=>a.kind==='fish'&&!a.tether&&a.owner!==hero))notes.push('未被指定的羽魟先別攻擊，首擊會決定連線對象。');
 if(horse&&horse.owner!==hero){
  if(nextStunner===hero)notes.push(stunned?'你是下一位眩暈者；等前一次眩暈結束、靠近馬再按空白鍵。':'你是下一位眩暈者；馬開始追擊後靠近牠按空白鍵。');
  else notes.push('依 MMW 順序接暈；輪到你以前不要搶暈。');
 }
 if(live.some(a=>a.kind==='cat'&&a.hitAt))notes.push('貓的圓形攻擊即將結算，遠離落點並及時擊倒牠；只躲不打會狂暴。');
 if(!horse?.root||horse.owner!==hero)notes.push('F 攻擊目前目標，需要轉火時按 E；不要踩水圈。');
 const key=JSON.stringify([live.map(a=>a.id),fish?.tether??null,fish?.drops??null,fish?.drop!==null,horse?.root!=null,horse?.stuns??null,stunned,live.some(a=>a.kind==='cat'&&a.hitAt)]);
 return {key,target:horse?.owner===hero&&horse.root?null:baseTarget,extra:notes};
}
export function m6Guide(s,next,hero,mem,t,pos,wave){
 const raw=s.targetAt?.(hero,t,pos,mem)||s.targets?.[hero];
 let target=raw,extra=[],key='',face=null;
 const held=!!(s.hold?.includes(hero)||s.isHeld?.(hero,mem));
 if(s.flight){return {target:null,key:'flight',extra:['飛行已開始，現在不能調整方向；等落地再走位。'],held:true,face:null};}
 if(next?.flight){
  face=next.flyDirs?.[hero]||next.flyDir;
  if(pointOK(face))extra.push('到達標記後，看箭頭'+direction(face)+'向；點地板調整面向。飛行開始就不能轉向。');
 }
 if(s.lavaCheck&&pointOK(raw)){
  const waypoints=dryRoute(pos[hero],raw,s.lavaCheck);
  target=waypoints[0]||null;
  extra.push(waypoints.length?'跟青色標記沿可通行的路，避免橫穿熔岩；直接走向終點可能會踩進熔岩。':'目前沒有可通行的直達路徑；避免踏入熔岩。');
 }
 const zoo=zooLesson(s,hero,mem,t,pos,target,wave);
 if(zoo){target=zoo.target;key=zoo.key;extra.push(...zoo.extra);}
 if(s.action&&!s.zoo&&(s.actor===hero||s.anyAction))extra.push('輪到你時按畫面上的技能按鈕；留意距離與時機。');
 return {target:held?null:target,extra,key,held,face};
}

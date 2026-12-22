import {phase,rng,obj} from './rules.mjs';
import {tbs,sticky,wings} from './canvas.mjs';
import {desert} from './sand.mjs';
import {zoo} from './zoo.mjs';
import {river} from './river.mjs';
function raidwide(name,boss=[0,0]){return {name,sec:5,targets:obj(()=>[0,5]),boss};}
export function getPhases(seed){
 const r=rng(String(seed));
 const colors=Array.from({length:5},()=>r(2)?'暖':'冷');
 const initial=color=>({MT:color,ST:color==='暖'?'冷':'暖'});
 const a=initial(colors[0]),b=initial(a.MT==='暖'?'冷':'暖');
 return [
  phase('p1','P1 起稿',[
   ['開場',[raidwide('慕斯怪大雨',[0,3]),tbs(colors[0])]],
   ['雙手塗鴉與翅膀',wings(r)],
   ['黏黏慕斯怪與第二次死刑',[...sticky(r),tbs(colors[1],a,[0,0])]]
  ]),
  phase('p2','P2 赤陽灼沙',desert(r),b),
  phase('p3','P3 墨湧萬靈',[
   ['進動物園前：色彩狂熱',[tbs(colors[2],b)]],
   ...zoo(r),
   ['動物園後：色彩狂熱及團傷',[tbs(colors[3],a),raidwide('慕斯怪大雨')]]
  ],b),
  phase('p4','P4 溪橋燼雨',river(r),b),
  phase('p5','P5 完稿',[
   ['黏黏慕斯怪與色彩狂熱',[...sticky(r,r(4)),tbs(colors[4],b)]],
   ['翅膀、雙手塗鴉與色彩衝擊',wings(r)],
   ['藝術大亂鬥',[
    {name:'藝術大亂鬥：狂暴讀條',sec:8,targets:obj(()=>[0,0]),cue:'準備結算'},
    {name:'藝術大亂鬥：所有圖案同時結算，沒有安全區',sec:3,targets:obj(()=>[0,0]),cue:'狂暴結算',enrage:true}
   ]]
  ],b)
 ];
}

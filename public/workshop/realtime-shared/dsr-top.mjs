// DSR/TOP presentation mapping. Mechanics stay in the generated adapters
// and the existing canonical 2D getPhases()/resolve() modules.
import {mountRealtime} from './trainer.mjs';
import * as dsrEngine from './dsr.engine.generated.mjs';
import * as topEngine from './top.engine.generated.mjs';
import {realtimeLesson} from '../shared/realtime-lesson-2d.mjs';

const defaultMarks=[['A',0,-13],['B',13,0],['C',0,13],['D',-13,0],['1',9.192,-9.192],['2',9.192,9.192],['3',-9.192,9.192],['4',-9.192,-9.192]];
const dsrDoorMarks=[['A',-5,-8.5],['B',8.5,-5],['C',5,8.5],['D',-8.5,5],['1',5,-8.5],['2',8.5,5],['3',-5,8.5],['4',-8.5,-5]];

// Only known status/marker vocabulary, never an inferred job assignment or
// an imperative. Source status strings are mixed native UI and strategy notes.
// Keep native tokens verbatim in either locale; remove unknown mixed text.
const nativeTokens=/^(?:凍結|無法移動|Frozen|Cannot move|Deep Freeze|點名|Marked|黑洞點名|Black.?hole marker|藍點名|藍點|Blue marked|Blue marker|隕石點名|Meteor marker|雷點|Lightning marker|綠點|Green marker|連線|Tether|騎士連線|Knight tether|本體連線|Boss tether|分身連線|Clone tether|紅線|Red tether|藍線|Blue tether|綠線|Green tether|持線|Holding Tether|塔狀態已解除|Looper Cleared|冰線|Ice ?Tether|火線|Fire ?Tether|長綠線|Long green tether|已斷綠線|Broken green tether|紅綠線|Local tether|Remote tether|死之宣告|死宣|Doom|滅殺誓言(?:（毒）)?|Mortal Vow|球未成熟|Orb immature|球已成熟|Orb mature|蒼天刻印|Skyblind|[○〇□△▽×↑↓]|(?:連線|Tether) ?[○〇□△▽×]|[1-3] ?[○〇↑↓]|劍 ?[12]|Sword ?[12]|[1-4]號|[1-4]#|Ω-M|Ω-F|故障[：:] ?[遠中]|遠離故障|中間故障|Remote Glitch|Mid Glitch|聚光燈|Spotlight|攻擊 ?[1-5]|Attack ?[1-5]|鎖鏈 ?[12]|Bind ?[12]|禁止 ?[12]|Ignore ?[12]|藍毒|Blue rot|紅毒|Red rot|大圈|Defamation|近端世界|Hello, Near World|遠端世界|Hello, Distant World|幻象衝|Mirage Dive|個人圈|Spread AoE|藍拳|Blue fist|黃拳|Yellow fist|潛能量高漲 ?\d|Quickening Dynamis ?\d|Twice-come Ruin|初始甲蟲線|Initial Beetle tether|五人分攤點名|Five-player stack marker|分攤點名|Stack marker|距離衰減|Flare|魔數|Magic Number|波動砲分攤點名|Wave Cannon stack marker|波動砲點名|Wave Cannon marker|小電視[左右]?|Monitor(?: Left| Right)?|受盾擊|Beyond Defense target|Hit by Beyond Defense|麻將 ?[1-4]|First in Line|Second in Line|Third in Line|Fourth in Line|火 debuff|冰 debuff|Fire debuff|Ice debuff)$/iu;
function wrothStatus(value){
 const t=String(value??'');
 if(/^(?:分散 [1-4]|Spread [1-4])$/u.test(t))return '紫火';
 if(/^(?:分攤 鎖[12]|Stack chain [12])$/u.test(t))return '白火';
 return null;
}
export function nativeStatus(value,d,raid){
 if(raid==='dsr'&&d?.phase?.id==='p1'&&/^(?:蒼天熾焰實際分攤點名|Actual Heavensblaze stack marker)$/u.test(String(value)))return '蒼天熾焰點名';
 // Wrath targeting is in the source but an original visible debuff icon is not
 // established. Explicit practice target readouts stand in for those target cues.
 if(raid==='dsr'&&d?.phase?.id==='p5'){
  if(/^(?:四連火圈|Four fire AoEs)$/u.test(String(value)))return '聖壇火光（練習點名）';
  if(/^(?:五連地火|Five puddles)$/u.test(String(value)))return '蒼天火液（練習點名）';
 }
 if(d?.phase?.id==='p6'){
  // Source guide measures the real 12s debuff transition; show remaining
  // debuff duration, not the required movement/stop action or strategy route.
  if(raid==='dsr'&&/^(?:雙龍衝|Double Cauterize)/u.test(d.step?.name||'')){
   const v=String(value||''),fire=/^(?:火 debuff|Fire debuff)/u.test(v),ice=/^(?:冰 debuff|Ice debuff)/u.test(v),left=Math.max(0,12-(d.t||0));
   if(fire||ice){
    if(left<=0)return fire?'灼熱':'深度凍結';
    return (fire?'火 debuff':'冰 debuff')+' '+Math.ceil(left)+' 秒';
   }
  }
  const flame=wrothStatus(value);
  if(flame)return flame;
 }
 const native=String(value??'').replace(/小電視[1-3]\s*[·・]\s*([左右])/gu,'小電視$1').replace(/Monitor [1-3]\s*[·・]\s*(Left|Right)/giu,'Monitor $1').split(/\s*[·・｜|]\s*/u).map(v=>v.trim().replace(/^(Twice-come Ruin|火 debuff|冰 debuff|Fire debuff|Ice debuff|受盾擊|Beyond Defense target)[：:，,].*$/iu,'$1')).map(v=>raid==='top'&&d?.phase?.id==='p2'&&/^(?:二人分攤|Two-player Stack)$/u.test(v)?'分攤點名':v).filter(v=>{
   // TOP strategy uses optional party signs; these are not intrinsic encounter
   // markers. Keep actual circle/debuff labels instead of auto-assigned numbers.
   if(raid==='top'&&['p2','p5'].includes(d?.phase?.id)&&/^(?:攻擊|鎖鏈|禁止|Attack|Bind|Ignore) ?[1-5]$/iu.test(v))return false;
   return nativeTokens.test(v)||(raid==='top'&&d?.phase?.id==='p3'&&/^(?:分攤|Stack)$/u.test(v));
 });
 const energy=/(?:潛能量高漲|Quickening Dynamis) ?\d/iu,lastEnergy=native.findLast(v=>energy.test(v));
 return [...new Set(native.filter(v=>!energy.test(v)||v===lastEnergy))].join(' · ')||'—';
}
// Read the actual native Hraesvelgr pose and Nidhogg tell, never the
// Wroth strategy role-assignment suffix or a safe-location answer.
export function dsrChallengeCue(d){
 // P7 source explicitly says this is a seeded practice convention, not
 // live enmity-driven rotation. Reveal that fixed setup, not a safe destination.
 if(d?.phase?.id==='p7'){
  const sword=String(d.step.cue||'').match(/^(紅刀|藍刀|Red sword|Blue sword)(?:；|;|$)/u);
  if(sword)return sword[1];
  if(/^(?:第 [12] 次 Trinity|No\. [12] Trinity attacks|Trinity)$/u.test(String(d.step.cue||'')))return 'Trinity';
  const facing=(d.step.props||[]).map(p=>String(p.label||'').match(/^([北東南西]|North|East|South|West|N|E|S|W) (?:面向|facing)$/iu)).find(Boolean);
  return facing?'練習指定王面向：'+facing[1]+'（固定情境，非即時轉向）':'';
 }
 if(d?.phase?.id==='p2'){
  const first=String(d.step.cue||'').match(/^(先右後左|先左後右|Right then left|Left then right)$/u);
  if(first)return /^(?:先右|Right)/u.test(first[1])?'右側起手（練習讀招）':'左側起手（練習讀招）';
 }
 if(d?.phase?.id==='p3'){
  const order=String(d.step.cue||d.step.name||'').match(/^(銳牙／邪尾：(?:月環 → 鋼鐵|鋼鐵 → 月環)|Gnash\/Lash: (?:donut → point-blank|point-blank → donut))/u);
  return order?.[1]||'';
 }
 if(d?.phase?.id!=='p6')return '';
 const cue=String(d.step.cue||'');
 const wroth=cue.match(/^(?:邪龍|Nidhogg) (Hot Tail|Hot Wing)(?:；|;)/u);
 if(wroth)return wroth[1];
 if(/^(?:聖龍(?:抬頭|低頭)、(?:北|南)翼亮；邪龍(?:在(?:東|西)側俯衝| Hot (?:Wing|Tail))|Hraesvelgr · head (?:raised|lowered)、(?:North|South) wing glowing; Nidhogg (?:on (?:East|West) side dive|Hot (?:Wing|Tail)))$/u.test(cue))return cue;
 return '';
}
export function topChallengeCue(d){
 if(d?.phase?.id!=='p1')return '';
 const cue=String(d.step.cue||'');
 if(/^(?:順時針火焰|Clockwise flames?)(?:；|;|$)/iu.test(cue))return '火炎放射順時針（練習讀招）';
 if(/^(?:逆時針火焰|Counterclockwise flames?|Counter-clockwise flames?|CCW flames?)(?:；|;|$)/iu.test(cue))return '火炎放射逆時針（練習讀招）';
 return '';
}
function dragonTell(step,phase,p){
 if(phase.id!=='p6'||!/^(?:邪龍|Nidhogg)$/u.test(p.label||''))return p;
 const cue=dsrChallengeCue({phase,step});
 const match=cue.match(/Hot (Wing|Tail)$/);
 if(!match)return p;
 return {...p,label:p.label+' · Hot '+match[1],dragonTell:match[1].toLowerCase()};
}
// DSR's 2D sources explicitly label these as strategy heading/axis aids;
// the real 3D challenge should not draw them as fictitious visible objects.
export function nativeProp(p){return !/(?:面向|Facing|龍衝寬軸|龍衝窄軸|寬衝軸|窄衝軸|Wide (?:dragon )?dive axis|Narrow (?:dragon )?dive axis)/iu.test(p.label||'');}

export function adapterFor(raid){
 const cache=new WeakMap(),challengeCache=new WeakMap();
 return frame=>{
  const {phase,step}=frame;
  const selectedCache=frame.hints?cache:challengeCache;
  let renderStep=selectedCache.get(step);
  if(!renderStep){
   // Exactly the DSR 2D visibility rules: no invented boss during Eyes,
   // Intermission or Double Dragons unless the stage explicitly has one.
   // Wroth puddles persist after bait snapshot at their actual coordinates.
   renderStep=raid==='dsr'?{
     ...step,hideBoss:!step.boss&&['p4','p45','p6'].includes(phase.id),
     bossRadius:step.bossRadius??(phase.id==='p7'?8:5),
     persistentAt:mem=>phase.id==='p6'?(mem.wrothPuddles||[]).map(([x,y])=>({kind:'circle',x,y,r:6})):[],
   }:{...step};
   if(!frame.hints){
    const actualProps=step.propsAt;
    renderStep.props=(step.props||[]).filter(nativeProp).map(p=>raid==='dsr'?dragonTell(step,phase,p):p);
    if(actualProps)renderStep.propsAt=(mem,_s,t,pos)=>(actualProps(mem,step,t,pos)||step.props||[]).filter(nativeProp).map(p=>raid==='dsr'?dragonTell(step,phase,p):p);
   }
   selectedCache.set(step,renderStep);
  }
  return {...frame,phase:{...phase,waymarks:raid==='dsr'&&phase.id==='p1'?dsrDoorMarks:phase.waymarks||defaultMarks},step:renderStep};
 };
}

// Explicit event-name allowlist. These are actual mechanic names or physical
// objects in the source, not internal action labels. Fixed prep events and
// NPC/meteor proxy actions are marked as practice, not fictitious live casts.
const actionCasts=[
 [/^(?:無維空間、聖盾猛擊|Empty Dimension, Holy Shield Bash)/u,'無維空間／聖盾猛擊'],
 [/^(?:堅定信仰|Faith Unmoving)/u,'堅定信仰'],
 [/^(?:處刑|Execution)/u,'處刑'],
 [/^(?:至聖祥光|Holiest Hallowing)/u,'至聖祥光'],
 [/^(?:天踵|Heavenly Heel)/u,'天踵'],
 [/^(?:隕石 \d|八顆隕石|Meteor \d|Eight meteors)/u,'隕石'],
 [/^(?:追魂砲|Soul Tether)/u,'追魂砲'],
 [/^(?:戰女神之槍・擋槍|Spear of the Fury · block spear)/u,'戰女神之槍'],
 [/^(?:戰女神之槍・擊破|Spear of the Fury · destroy)/u,'戰女神之槍 · Pierce'],
 [/^(?:純潔心靈|Pure of Heart)/u,'純潔心靈'],
 [/^(?:冰火線 2|Wyrmsbreath 2)/u,'冰火線'],
 [/^(?:雙龍衝|Double Cauterize)/u,'雙龍衝'],
 [/^(?:死亡輪迴劍 \d+・換坦面向準備|Akh Morn's Edge \d+ · Tank swap and facing setup)/u,'死亡輪迴劍（練習準備）'],
 [/^(?:隕石前・換坦面向準備|Pre-Gigaflare · tank swap and facing setup)/u,'十億火光劍（練習準備）'],
 [/^(?:地火前・面向準備|Pre-exaflare · facing setup)/u,'百京火光劍（練習準備）'],
 [/^(?:死亡輪迴劍|Akh Morn's Edge)/u,'死亡輪迴劍'],
 [/^(?:擴散波動砲P|Diffuse Wave Cannon Kyrios)/u,'擴散波動砲P'],
 [/^(?:宇宙記憶|Cosmo Memory)/u,'宇宙記憶'],
 [/^(?:法系 LB3 ＋ 第一批個人隕石|遠敏 LB3 · 由 A 向 C|Caster LB3 \+ first four personal meteors|Physical ranged LB3 · A toward C)/u,'宇宙流星'],
 [/^(?:魔數|Magic Number)/u,'魔數']
];
export function nativeCastEvent(d){
 return actionCasts.find(([pattern])=>pattern.test(d.step?.name||''))?.[1]||'';
}
export function nativeActionEvent(d){
 return d.step?.action?.require?nativeCastEvent(d):'';
}
export function mountRaid3D(raid,phaseId){
 const dsr=raid==='dsr';
 if(!dsr&&raid!=='top')throw Error('Unsupported 3D raid');
 const extraNote=dsr?'TUUF 繁中 PF 預設打法；P6 冰火二固定／P7 332/116/116。另可選 Elemental 原版。「黑黑白白」具體分配仍待核實，未擅自補上。':'沿用本站莫古力打法；實戰未確認的判定請參考圖文攻略近似說明。',
 variants=dsr&&['p6','p7'].includes(phaseId)?[['tw-pf','繁中 PF'],['elemental','Elemental 原版']]:[];
 mountRealtime({raid,phaseId,engineModule:dsr?dsrEngine:topEngine,config:{
  variants,defaultVariant:dsr?'tw-pf':'moogle',extraNote,frameAdapter:adapterFor(raid),
  challengeName:(d,L)=>nativeCastEvent(d)||d.step.nameLive||L.judgment+' '+(d.index+1),challengeActionClock:d=>!!nativeActionEvent(d),challengeStatus:(value,d)=>nativeStatus(value,d,raid),challengeCue:dsr?dsrChallengeCue:topChallengeCue,hideChallengeAction:true,hideChallengeClock:true,hideChallengeDetails:true,
  lessonFor:d=>{const lesson=realtimeLesson({...d,raid});return lesson?{...lesson,pause:true}:null;},
 }});
}

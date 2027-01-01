import {dist,lcFacing,target} from '../../sims/tea/p3-inception/engine.mjs';
import {tcRouteCue,tcSkillCue} from './coach-tc.mjs';
// Coach reads the authoritative engine's timed route and live marks. It never
// mutates actors, clocks, skills or outcome; the player must resume and move.
function routeReason(g,a){const t=g.t,n=a.num;
 if(g.current==='stasis'){if(t<5){const link=g.links.find(x=>x.a===a||x.b===a);if(link?.color==='#7ee8a0')return '綠線要保持接近：到右側機體旁，坦補在北、DPS 在南，避免拉斷。';if(link?.color==='#82c9ff')return '藍線必須拉遠；飛機側稍靠近，引導最近三人扇形，正義號側在外側。';if(dist(target(a),[50,50])>32)return '加重罰不能吃額外傷害，到正義號外側，避開上下噴火及飛機扇形。';return '無標到左側機體旁；坦補在北、DPS 在南，引導扇形而不掃到加重罰。'}if(t>=34.6)return '三連槍結束，回中央集合補盾，準備時空潛行。';return a.i===0?'本體在場中重現，MT 獨自到 A 北側接神罰熱線與三連槍，讓本體朝北。':'本體在場中重現，副坦與補師、DPS 到本體南側集合，遠離 MT 的神罰熱線與三連槍。'}
 if(g.current==='inception'){if(t<14.5)return g.orbs.some(o=>o.a===a)?'綠球沿連線追蹤你，跑去對岸再接球，避免提早爆炸或殘圈重疊。':'在真心一側放審判結晶，四顆沿路排列且不可重疊，讓真心依次擦過。';if(t<22)return '結晶放下就遠離，集合本體側，讓真心擦中四顆結晶取得金心。';if(t<36)return a.i===0?'主坦站正義號靠中央處，作最近噴火引導。':a.i===1?'副坦站靠真心側，引導自己的噴火。':'其餘六人去本體側，接第三道噴火，別掃到兩坦。';if(t<52.1)return '以金心移動方向為新北，兩坦和集團罰 DPS 在左，補師及其他 DPS 在右。拉開藍線並躲中央聖禮。';if(t<61)return a.i===0?'主坦到遠處引導超級跳，避免落點波及其他人。':a.i===2||a.i===3?'補師與藍線 DPS 照固定方位靠近飛機，分開引導三扇。':'結束狀態判定後按固定分區移動，避開飛機最近三扇與超跳。';if(t>=83.2)return '第二次三連槍結束，回中央集合補盾，準備次元斷絕。';return a.i===1?'超級跳後本體在中央，ST 獨自到 A 北側接第二次神罰熱線與三連槍，讓本體朝北。':'超級跳後本體在中央，留在本體南側，遠離 ST 的神罰熱線及正面三連槍。'}
 if(g.current==='wormhole'){if(t<16.1)return '骰號公布後先留在中央，讓兩道飛輪鎖定；過早離開會讓飛輪偏離。';if(t<20)return '依奇西偶東分散：1、2 北側，3、4 南側，5～8 外側等候。先避開從北與東穿過的飛輪。';if(n<=2){if(t<23)return '1、2 號北側引導飛機，奇數面向場外；偶數可面向飛機或防擊退。等待末世宣言鎖定。';if(t<31)return '等廣扇鎖定後沿外圈離開，避免後續五次連續判定；不要提前吃懺悔。';return '第三次懺悔由 1、2 號踩；完成後回中央避開後續衝鋒。'}if(n<=4){if(t<24)return '3、4 固定南側引導，遠離正義號的一人承擔超級跳；跳後走外圈，避開廣扇。';if(t<34)return '接完自己的飛機後向外圈折走，避開十字聖禮與其他骰號的扇形／衝鋒。';return '第三次懺悔過後回中央集合。'}if(n<=6){if(t<26.4)return '5、6 號負責第一次懺悔，踩一次就離開，避開早期飛機與廣扇。';if(t<34)return '先沿外圈避十字，按奇數面向場外、偶數面向飛機或防擊退原則接自己的骰號。';return '自己的飛機判定結束後繞開懺悔圈，回中央。'}if(t<30.5)return '7、8 號等第一踩結束，負責第二次懺悔；靠圈邊減少被末世宣言及飛機誤掃。';if(t<35.9)return '沿外圈向南側引導自己的飛機，避開十字聖禮與提前踩第三圈。';return '7、8 號完成後回中央，準備全員分攤與三人圈。'}
 if(t<5.1)return g.enumMarks?.includes(a)?'DPS 人數圈依 D1→D4 優先序分北南；北組 MT/ST，南組 H1/H2，各三人；沒標 DPS 離圈。':a.i<4?'坦克北組、補師南組，與該側被標記的 DPS 三人一起站；不要混到另一個圈。':'未被標記的 DPS 離開兩個三人圈，避免多一人。';return '三體轉場集合補盾、減傷。輸出依飛機、正義號、本體順序以隊伍腳本示意；坦克需在神聖審判時使用 LB3。';
}
export function createCoach({locale=typeof document==='undefined'?'tc':document.documentElement.lang.toLowerCase().startsWith('en')?'en':'tc'}={}){let seen=new Set();const tc=locale==='tc';return {reset(){seen.clear()},update(g){if(g.done||g.mode!=='guided')return null;const a=g.actors[g.role],prefix=g.current+':',face=lcFacing(g,a),choices=[];const push=(id,title,reason,context=null,p=target(a))=>choices.push({id:prefix+id,title,reason:context?.action??reason,p:[...p],face:Number.isFinite(face)?face:null,...(context?{voiceContext:context}:{})});
 const skillCue=k=>tc?tcSkillCue(g,a,target(a),k):null;
 if(g.current==='finish'&&a.i<2&&g.t>=113.5&&g.lbAt==null)push('lb','坦克 LB3','神聖審判即將判定，繼續後按 F 施放坦克 LB3，太早會在判定前失效。',skillCue('lb'));
 if(a.armAt!=null&&g.t>=a.armAt&&a.armCd<=g.total)push('arm:'+a.armAt,'防擊退時機','繼續後按 Q，讓防擊退覆蓋自己的飛機判定；奇數仍要朝場外引導。',skillCue('arm'));
 if(a.sprintAt!=null&&g.t>=a.sprintAt&&a.sprintCd<=g.total)push('sprint:'+a.sprintAt,'疾跑時機','繼續後按 E 疾跑，沿外周移動，避免來不及躲避後續直線。',skillCue('sprint'));
 if(Number.isFinite(face))push('face:'+a.num,'確認面向',a.num%2?'奇數號請向場外，飛機出現在身後並朝外引導扇形；錯方向會誤掃隊友。':'偶數號請面向飛機，或確認防擊退仍生效；衝鋒會從前一位奇數的飛機位置而來。',skillCue('face'));
 if(tc){
  const waitingDice=g.current==='wormhole'&&g.t<8.4;
  const hiddenHeart=g.current==='inception'&&g.t>=36.1&&g.t<43.1;
  const staleHeart=g.current==='inception'&&a.cmd===4;
  // A numbered route command can contain several successive points. Each
  // current waypoint is a distinct walk, and the next cue is given only
  // once it actually becomes the engine's active waypoint.
  const sameHold=g.current==='wormhole'&&a.num<=2&&a.cmd===4;
  if(waitingDice)push('prepare','下一個站位','',tcRouteCue(g,a,[50,50]),[50,50]);
  else if(a.cmd>=0&&!g.locked&&!staleHeart&&!sameHold){
   const id='route:'+a.cmd+(a.wp?':'+a.wp:'')+(g.current==='inception'&&a.cmd===3?(hiddenHeart?':look':':marked'):'');
   const p=hiddenHeart?[...a.p]:target(a);
   push(id,'下一個站位','',tcRouteCue(g,a,p),p);
  }
 }else if(a.cmd>=0&&!g.locked)push('route:'+a.cmd,'下一個站位',routeReason(g,a));
 const choice=choices.find(x=>!seen.has(x.id));if(!choice)return null;seen.add(choice.id);return choice;
 },marker(g){if(g.mode!=='guided'||g.done||g.locked)return null;const a=g.actors[g.role];if(tc&&g.current==='inception'&&g.t>=36.1&&g.t<43.1)return null;return {p:[...target(a)],face:lcFacing(g,a)}}}}

import {mountLinaMentor,showLinaLesson,resetLinaLesson,watchLinaOutcome} from '../shared/lina-mentor.mjs';
import {friendlyInstruction} from '../shared/lina-mentor-tone.mjs';
// Coaching observes the canonical clock and pauses before role decisions.
// It must never issue a movement or skill on behalf of the trainee.
const $=id=>document.getElementById(id);
export function createTutorial(bridge,box){
  const card=document.createElement('section');card.id='p1-tutorial';card.className='p1-tutorial';card.hidden=true;card.setAttribute('role','region');card.setAttribute('aria-live','polite');card.setAttribute('aria-labelledby','p1-coach-title');
  const badge=document.createElement('strong');badge.textContent='教學暫停 · 倒數已凍結';
  const title=document.createElement('h2');title.id='p1-coach-title';
  const copy=document.createElement('div');copy.tabIndex=0;copy.className='p1-coach-copy';copy.setAttribute('aria-label','走位與原因');
  const move=document.createElement('p'),why=document.createElement('p');copy.append(move,why);
  const go=document.createElement('button');go.type='button';go.textContent='繼續演練';go.id='p1-tutorial-continue';card.append(badge,title,copy,go);box.append(card);mountLinaMentor(card);
  watchLinaOutcome(()=>$('tea-time'),()=>{const {state:s,mode}=bridge.read();return mode!=='tutorial'||s.state==='ready'?null:s.state==='failed'||s.mistakes.length?'fail':s.state==='passed'?'pass':null;});
  card.addEventListener('keydown',e=>e.stopPropagation());card.addEventListener('click',e=>e.stopPropagation());
  let serial=-1,active=null,seen=new Set();
  const bait=r=>['D3','D4','H2'].includes(r);
  function decisions(r){
    return [
      {at:0,goal:1,title:'第一次扇形死刑',move:r==='MT'?'留在本體外側，讀條前約 5–11 秒按 E 減傷。':'在本體背側等待，不要追到 MT 正面。',why:'扇形死刑朝仇恨目標；正面掃到隊友也算失誤。'},
      {at:19.50,goal:25,title:'瀑布 · 水柱及手分裂',move:r==='MT'?'三柱空缺是相對南，沿南側拉本體；分裂後 X 爆發。':r==='ST'?'按 Q 接手，留中央；分裂後 X 爆發。':bait(r)?'分裂後按 X 對本體爆發。以三柱空缺為相對南，D3 去北柱西側、D4 去西柱外側、H2 去東柱外側，等第一輪扇形預兆出現。':'分裂後 X 爆發，往相對南側本體背面集合。',why:'先拉開兩隻王，才能讓手張掌。這是小怪無視打法：只打人形本體，不打也不餵小怪（之後 H1 會單點引開一隻）。要在第二次苦痛之手前打倒本體。'},
      {at:30.5,goal:31,title:'手掌亮起',move:r==='MT'?'張掌後立即 Q 挑釁手，保持相對南。':r==='ST'?'等待 MT 接手後回到南側隊伍。':bait(r)?'站妥誘導位，等可見扇形真的亮起。':'留本體背面，近戰或法系準備 Q 手減傷。',why:'張掌距離判定要求本體與手集合，水扇尚未鎖定不能提早跑。'},
      {at:33.06,goal:34,title:'可見水扇已鎖定',move:r==='MT'?'兩王朝外，35 秒後、37.7 秒前按 Q 無敵。':r==='D3'?'沿相對南直下，避開可見扇，仍是北柱最近的人。':r==='D4'||r==='H2'?'貼自己的水柱南側離開可見扇，別提早回大隊。':'保持本體背面，DPS 在 30.5–42.8 秒按 Q 手減傷／團減。',why:'第一輪扇形必須躲掉；第二輪仍取最近者，只有一層水傷可承受。'},
      {at:38.72,goal:40,title:'不可見扇結算後集合',move:r==='MT'?'仍在空缺側等團隊治療；現在按 E 減傷。':r==='H1'?'按 E 將無敵後的坦克補滿；留南側。':r==='H2'?'回南側，按 Q 團盾，按 E 減傷。':'收南後按 E，仍未使用 Q 的 DPS 需及時交指定減傷。',why:'短盾在不可見扇結算之後才能完整保留；無敵不能扛苦痛之手。'},
      {at:41.62,goal:r==='H1'?42.2:43.5,title:'水球出現 · 苦痛之手',move:r==='H1'?'現在 Q 單點西南小怪，跟青色標記引離球線。':'留在南側吃完第一次苦痛之手；別提前移動王或穿過球線。',why:'水球已快照王的位置直線移動，高血量小怪、玩家或王碰球都會爆炸。'},
      ...(r==='H1'?[{at:43.02,goal:44,title:'小怪移出水球線',move:'確認小怪已跟隨，向南西再移一步；不要把小怪帶近本體或手。',why:'牠的蒸氣圓圈不可與另一輪重疊；保持安全距離並避球。'}]:[{at:45.31,goal:46,title:'苦痛之手後帶王避球',move:r==='MT'?'約一個 GCD 後沿南側外圈往相對西南拉王。':'沿外圈跟 MT 走，保持本體背面，不要直接切西南。',why:'水球沿原位置前進；移動太早或走直線可能撞球。'},{at:46.36,goal:47,title:'沿外圈前進',move:'保持外圈向西南走，避開水球路徑。',why:'不要從場中直接切西南；先確定已離開直線。'},{at:48.16,goal:49,title:'抵達西南側',move:'前往西南外側指定位置，保持王面向外緣。',why:'把王和隊伍移出水球路徑，避免後續蒸氣。'},{at:50.01,goal:50.8,title:'西南最後站位',move:'在西南指定點穩定站位，避開小怪蒸氣。',why:'下一輪蒸氣與雙死刑不能再累積失誤。'}]),
      {at:51,goal:54,title:'後續雙死刑',move:r==='MT'?'保持本體／手朝外，51–56.7 秒按 E。':'避開兩隻王的扇形正面，按 E 支援。',why:'第二輪死刑及蒸氣都已安排，仍需正常減傷；繼續只打本體。'},
    ];
  }
  function beforeTick(){
    const {state:s,role,mode,runSerial}=bridge.read();if(runSerial!==serial){serial=runSerial;seen.clear();active=null;card.hidden=true;resetLinaLesson(card);}
    if(mode!=='tutorial'||s.state==='ready'||s.state==='passed'||s.state==='failed'){card.hidden=true;active=null;return;}
    if(s.state!=='running')return;
    const row=decisions(role).find(d=>s.t+.00001>=d.at&&!seen.has(d.at));if(!row){card.hidden=true;return;}
    seen.add(row.at);active={...row,point:bridge.route(row.goal)};
    title.textContent=friendlyInstruction(row.title);move.textContent=friendlyInstruction(row.move);why.textContent=friendlyInstruction(row.why);copy.scrollTop=0;card.hidden=false;card.dataset.edge='top';bridge.pause();showLinaLesson(card,row.at);
  }
  go.addEventListener('click',()=>{if(bridge.read().state.state==='paused'){card.hidden=true;bridge.pause()}});
  const guide=()=>active&&bridge.read().mode==='tutorial'&&bridge.read().runSerial===serial?active.point:null;
  function place(x,y){if(!card.hidden&&Number.isFinite(y))card.dataset.edge=y>0?'bottom':'top';}
  const api={beforeTick,guide,place,snapshot:()=>({seen:[...seen],active:active?{...active}:null,blocked:!card.hidden})};
  window.__P1_TEACHING__=api;return api;
}

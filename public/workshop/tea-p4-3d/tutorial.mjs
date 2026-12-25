import {mountLinaMentor,showLinaLesson,resetLinaLesson,watchLinaOutcome} from '../shared/lina-mentor.mjs';
import {friendlyInstruction} from '../shared/lina-mentor-tone.mjs';
// Teaching only pauses before a decision; it never edits player positions,
// random assignments, timer values, AI paths or hit tests.
export function installTeaching(bridge,box){
  let enabled=false,current=null,seen=new Set();
  const layer=document.createElement('div');layer.className='p4-coach';
  const pin=document.createElement('div');pin.className='p4-coach-pin';pin.hidden=true;
  const card=document.createElement('section');card.className='p4-coach-card';card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','走位教學');
  const badge=document.createElement('span');badge.className='p4-coach-eyebrow';badge.textContent='教學 · 時間暫停';
  const title=document.createElement('strong'),why=document.createElement('p'),button=document.createElement('button');button.type='button';button.textContent='繼續演練';
  card.append(badge,title,why,button);layer.append(pin,card);box.append(layer);mountLinaMentor(card);
  watchLinaOutcome(()=>document.getElementById('tea-time'),()=>{const {state:s,demo}=bridge.read();return !enabled||demo?null:s.outcome==='fail'?'fail':s.outcome==='clear'?'pass':null;});
  const close=()=>{current=null;card.hidden=true;pin.hidden=true;};
  button.addEventListener('click',()=>{close();bridge.resume();box.querySelector('#p4-3d-canvas,canvas')?.focus({preventScroll:true});});
  const info=(id,t,point,head,body)=>({id,t,point,head,body});
  function stageLessons(s,c,p){
    const sword=(id,t,kind)=>info(id,t,null,kind==='motion'?'行動命令：持續移動或連跳':'靜止命令：收刀停手',kind==='motion'?'讀條結束的瞬間必須有主動移動或跳躍。站位已就緒時連跳可避免離開安全區，不要只靠強制移動。':'讀條結束時不能移動、連跳或開啟自動攻擊。按 E / Esc 收刀並放開移動鍵；不要用右鍵轉角色面向，即使原地平A也會失敗。');
    if(s.moduleId==='finalWord')return [
      info('fw-position',4.08,c.fw,'終審判決：依光暗身分就位','先看自己的光暗狀態：大光去北方 A 貼邊，大暗去南方 C 場標中心，小光、小暗都先去 C 上方。小光離北邊大光遠一點才不會被拉到碰死；小暗靠近大暗才不會被推到死亡牆。青圈是你這輪的指定站位。'),
      sword('fw-sword1',8,s.fwSword1),
      info('fw-march',10.2,c.fw,'第一次動靜劍結算後：補到強移位置','距強制移動還有約三秒；先完成親斥站位。強制移動啟動後會鎖定角色，不可依賴點擊吸附。'),
      sword('fw-sword2',17.1,s.fwSword2),
      ...s.fwGuidanceOrder.map((k,i)=>info('fw-guidance'+i,i===0?20.1:23.6,k==='stack'?c.stack:c.spread,k==='stack'?'制導：4／4 分攤':'制導：八人分散',k==='stack'?'以實際兩個點名為圓心，每組四人；同組雙點名時依本站分工交換一人。站進青圈，避免兩圈重疊。':'H1 固定場中，TH 北、DPS 南，依職能分開，避免個人範圍重疊。'))];
    if(s.moduleId==='alpha')return [
      info('alpha-position',15.52,c.alpha,'未來觀測 α：前往安全區','先找北邊兩個分身哪一個亮金光，再回想自己影子的罪罰特效。大圈獨自去金光分身前的小安全區，不貼場邊；其他七人去斜對角五邊形，面向場中央時，加重罪（電點名）站左側互相分散，集團罪（分攤）和三名無點名一起站右側。青圈是你這輪的位置。'),
      sword('alpha-sword1',19.55,s.alphaSword1),
      info('alpha-sentence',23.6,c.alpha,'罪罰：保持各自位置','大範圍必須與隊友隔離；集團罪需要四人，切勿把電點名包括進分攤。'),
      sword('alpha-sword2',26.05,s.alphaSword2)];
    if(s.moduleId==='beta')return [
      info('beta-start',12.55,c.beta,'未來觀測 β：依光暗與連線定位','先認光暗身分（小暗還要認綠色近線、藍白遠線或無線）。大光去 A 貼邊，大暗去 B；小光和近線小暗去大暗左上 2 點附近，遠線小暗去大暗左下 3 點附近，無線小暗去大暗正左。這樣四秒強制移動才會把你送往要解線或誘導的位置。'),
      info('beta-bait',23.05,c.bait,'強移後立即修位：五人分攤或誘導跳','大光、三名小光與近線小暗在 A 集合；大暗 B、遠線小暗 C、無線小暗 D 分別貼外周。近線要靠攏，遠線要拉遠；三個分身跳向最遠的人。'),
      info('beta-optical',28.25,s.betaIsShare?c.betaStack:c.spread,s.betaIsShare?'大綠球：光暗分攤':'小綠球：八人分散',s.betaIsShare?'光組往 A 偏場中、暗組往 C 偏場中，各以光暗親為分攤圓心，兩組不可重疊。':'依職能散開，H1 場中。分攤與誘導後不是立刻直衝月環，先處理本次綠球。'),
      info('beta-donut',32.45,c.donut,'鋼鐵／月環：衝進月環分身腳下','月環判定圓心跟隨剛才實際超級跳落點；只有月環內圈安全，避開其他兩個鋼鐵圓。')];
    if(s.moduleId==='exatrines')return [
      info('exa'+s.exaRound+'-start',s.exaRoundStart+3.26,c.exaFrom,'神聖大審判：站第三波起點','三組固定圓心、順序隨機。先找第一波與第三波相鄰位置，站第三波，第一波炸完才穿入。'),
      info('exa'+s.exaRound+'-cross',s.exaRoundStart+5.24,c.exaTo,'第一波炸完：直線穿進第一波','剛爆炸過的區域安全。不要對角或繞路，等第二、三波都炸完才能離開。'),
      info('exa'+s.exaRound+'-stack',s.exaRoundStart+9.24,{x:0,y:0},'第三波炸完：回中央分攤株連','八人分攤，走位驗收只判定是否進入集合範圍，不模擬傷害或減傷。')];
    if(s.moduleId==='prison')return [
      info('prison',Math.max(.2,(c.prison.spawnTime??3)-1.15),c.prison,p.prisonOrder===8?'時間牢獄：第八人留在中央偏北':'時間牢獄：依順位進入你的牢籠',p.prisonOrder===8?'你是第八順位，不用進牢籠。在場內中央偏北繼續輸出，別踏出場邊，也別搶前七人的牢籠。此練習不判定狂暴前輸出。':'牢籠從東北開始，順時針約每五秒落下一座。依自己的順位數籠，看到自己的黃色圓形預兆後就站進去，等牢籠落下鎖定。每座正好一人，鎖定後不能移動。青圈指出你的籠子。')];
    return [];
  }
  const api={
    get enabled(){return enabled;},
    setEnabled(v){enabled=!!v;close();seen.clear();resetLinaLesson(card);},
    reset(){close();seen.clear();resetLinaLesson(card);},
    active:()=>current,
    beforeStep(){
      if(!enabled||current)return false;
      const {state:s,transition}=bridge.read();if(transition)return false;
      const p=s.actors.find(a=>a.isPlayer),c=bridge.coach();
      const item=stageLessons(s,c,p).find(x=>s.simTime>=x.t&&!seen.has(x.id));if(!item)return false;
      seen.add(item.id);current=item;title.textContent=friendlyInstruction(item.head);why.textContent=friendlyInstruction(item.body);card.hidden=false;showLinaLesson(card,item.id);if(item.point){pin.hidden=false;}return true;
    },
    place(x,y,visible=true){
      if(!current?.point){pin.hidden=true;return;}
      pin.hidden=!visible;pin.style.left=x*100+'%';pin.style.top=y*100+'%';
      card.dataset.anchor=y<.52?'bottom':'top';
    }
  };
  window.__P4_TEACHING__=api;return api;
}

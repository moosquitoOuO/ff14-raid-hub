"use strict";
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const themeKey = "ff14-raid-portal-theme";
const arena = $("arena");
const center = [50, 50], boss = [50, 23];
const rolesLost = ["ST","D1","D2","D3"];
const gaolOrder = ["D4","H1","H2"];
const raises = {H1:"ST",H2:"D1",D4:"D2／D3"};
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
let mode = true, active = false, stages = [], stage = 0, answer = -1, choices = [], position = center;
let actor, side, jump, prisonHealer, queued = false;
let firstDodge;
const rand = n => Math.floor(Math.random() * n);
const clamp = ([x,y]) => {
  const d = Math.hypot(x-50,y-50);
  return d <= 42 ? [x,y] : [50+(x-50)*42/d,50+(y-50)*42/d];
};
function node(tag,attrs,text) {
  const n = document.createElementNS(NS,tag);
  for (const [key,value] of Object.entries(attrs)) n.setAttribute(key,value);
  if (text) n.textContent = text;
  $("scene").append(n);
}
const circle = ([cx,cy],r,cls) => node("circle",{cx,cy,r,class:cls});
const label = ([x,y],text) => node("text",{x,y},text);
const line = ([x1,y1],[x2,y2],cls) => node("line",{x1,y1,x2,y2,class:cls});
const titan = (xy = boss) => {circle(xy,6,"boss");label(xy,"泰坦")};
const flash = xy => {circle(xy,5,"orb");label(xy,"碎片")};
const points = () => [[50+side*4,32],[50+side*9,51],[50+side*15,69]];
const farRock = () => [50+side*21,79];
const gaols = (mud=false, showGaols=true) => {
  titan();
  circle(farRock(),5,"rock");label(farRock(),"落石");
  if (!showGaols) return;
  points().forEach((p,i)=>{
    if (mud) circle(p,12,"mud");
    circle(p,4,"gaol");
    if (mode) label(p,String(i+1)+" "+gaolOrder[i]);
  });
};
const ground = ([x,y],r=8) => circle([x,y],r,"hazard");
const laneWidth = 5;
const zones = ([origin,...ends]) => {
  ends.forEach(([x,y]) => node("line",{x1:origin[0],y1:origin[1],x2:x,y2:y,
    stroke:"#ef8675","stroke-opacity":".55","stroke-width":laneWidth,"stroke-linecap":"round"}));
};
const firstLanes = [[12,53],[25,77],[50,89],[75,77],[88,53]];
const laneAngles = firstLanes.map(([x,y]) => Math.atan2(x-boss[0],y-boss[1]));
// Alternate between consecutive first-wave lanes. The fan is schematic;
// its stroke and the validator share the same width and segment endpoints.
const secondLanes = laneAngles.slice(1).map((angle,i) => {
  const a=(angle+laneAngles[i])/2;
  return [boss[0]+66*Math.sin(a),boss[1]+66*Math.cos(a)];
});
function hitsLanes(pos,ends) {
  return ends.some(end => {
    const dx=end[0]-boss[0], dy=end[1]-boss[1];
    const mix=Math.max(0,Math.min(1,((pos[0]-boss[0])*dx+(pos[1]-boss[1])*dy)/(dx*dx+dy*dy)));
    return distance(pos,[boss[0]+mix*dx,boss[1]+mix*dy])<=laneWidth/2;
  });
}
const material = (title,cue,hint,good,options,reason,look=()=>titan()) => ({title,cue,hint,good,options,reason,look});
const move = (title,cue,hint,target,radius,reason,look=()=>titan(),spawn=center) => ({
  title,cue,hint,target,radius,reason,look,spawn
});
function createStages() {
  const sacrificed = rolesLost.includes(actor);
  const idx = gaolOrder.indexOf(actor);
  const tank = actor === "MT" || actor === "ST";
  const healer = actor === "H1" || actor === "H2";
  const nearGroup = [29,38], postGaols = [28,37], diagonal = [50-side*19,58];
  const waitRock = () => {
    titan();
    const rocks = [[21,64],[29,79],[44,85],[56,85],[71,79],[79,64]].filter((p,i)=>i!==(side===-1?1:4));
    rocks.forEach(p=>{circle(p,6,"rock");ground(p,7)});
    if(mode) {line([50+side*4,31],farRock(),"route");label(farRock(),"擊退落點")}
  };
  const earlyLanes = [[50-side*31,80],[50-side*15,79],[50,88],[50+side*18,78],[50+side*36,58]];
  const earlySafe = [50-side*27,49];
  let firstBeforeGaols, mtSecondDodge;
  const secondPreAwakeningLanes = [[12,35],[13,49],[28,74],[51,90],[77,71]];
  const burstAreas = [...points(),farRock()];
  const secondPreAwakeningScene = () => {
    gaols();
    zones([boss,...secondPreAwakeningLanes]);
    burstAreas.forEach(p=>circle(p,12,"hazard telegraph"));
  };
  const gaolPlacementScene = () => {
    gaols(false,false);
    if(mode) {
      earlyLanes.forEach(end=>line(boss,end,"route"));
      label([50-side*21,65],"第一拳已判定");
      points().forEach((p,i)=>label(p,String(i+1)+" "+gaolOrder[i]));
    }
  };
  const facing = [[50,11],[88,50],[50,89],[12,50]][jump];
  const retreat = [[50,85],[15,50],[50,15],[85,50]][jump];
  const jumpNames = ["北","東","南","西"];
  const firstLine = [50,58], interline = [61,58];
  const awakenedFist = (first) => {
    if(first) zones([boss,...firstLanes]);
    else if(mode) firstLanes.forEach(end=>line(boss,end,"route"));
    titan();
  };
  const opening = [
    {...move("泰坦落地","火神離場，中心出現距離傷害。","先離開中央；傷害過了才撿火神碎片。",[50,86],10,"離中心越遠傷害越低；任一外緣都可。",()=>ground(center,24)),accept:p=>distance(p,center)>=33,show:()=>circle(center,36,"ghost")},
    ...(actor==="D4"?[material("火神碎片","落地已過。你負責火神掉落的碎片。","新 Minto 巨集由 D4 撿這一份。","現在撿火神碎片",["留到泰坦倒下再撿","現在撿火神碎片","讓 MT 撿"],"D4 撿火神碎片，留給轉場法系 LB。",()=>flash([43,53]))]:[]),
    material("初次坦重擊","泰坦可選中，緊接左勾拳與山崩。",tank?"MT 先持仇開減傷；ST 不搶第一發。":"避開王的正面。",actor==="MT"?"建仇，轉王離開人群，減傷接第一組":"留在側後，讓 MT 接第一組",
      ["留在側後，讓 MT 接第一組","建仇，轉王離開人群，減傷接第一組","站進王面前幫分攤"],"兩下是對一仇方向的順劈，不是團隊分攤。"),
    move("第一波流沙","第一次流沙在原地亮起。","全員先避第一圈；不是這一波犧牲。",[31,55],7,"先離開第一圈，才到第二波的指定處理。",()=>{titan();ground(center,9)}),
  ];
  const core = [
    move("第二波流沙","第二次流沙已在新疊點亮起。",sacrificed?"你的職位留在第二圈，倒地後等復活邀請。":"你的職位要活著，離開第二圈。",sacrificed?[31,55]:center,8,sacrificed?"ST、D1、D2、D3 在第二圈犧牲。":"保留 MT、兩補與 D4，才能鎖定三個桶位。",()=>{titan();ground([31,55],9)},[31,55]),
    ...(sacrificed?[material("先不接受復活","復活邀請已經出現。石牢還沒點名。","點名未鎖定，這時不能接受。本站練習採連桶後再起的保守時點。","先等三連桶爆完",["立即起身加入跑位","先等三連桶爆完","拒絕邀請"],"太早起身會增加石牢候選，固定桶位就不成立。")]:[
      ...(raises[actor]?[material("確認復活分工","隊友倒地，但點桶還沒結算。","照本頁巨集施放復活，請對方先不要起身。",raises[actor],["ST","D1","D2／D3","等點桶前叫四人起身"],"此題確認對象，不模擬詠唱窗口；召喚第二個可留到安全的踩地板時機。")]:[]),
      move("第一次跳躍","泰坦突然轉向"+jumpNames[jump]+"方，然後起跳。","往面向的反方向避落地。",retreat,9,"移到對側，與落地點拉開距離。",()=>{titan(facing);ground(facing,16);label(center,"朝"+jumpNames[jump]+"起跳")}),
      move("五顆落石與強制擊退","落石出現，泰坦所在邊現在視為上方。","在身位圈朝人群側的箭頭，略偏缺口同側；讓擊退送你過去。",[50+side*4,31],3.6,"站太偏會被推進石頭；防擊退不會擋這次技能。",waitRock),
      move("回前斜引","擊退落到缺口，末顆落石即將補在這裡。","離開缺口再斜側引拳。圖只練「不把首拳引到桶線」。",diagonal,7,"缺口只暫時安全；依隊伍約好的側向帶出第一波衝拳。",()=>{gaols(false,false);if(mode)line(boss,diagonal,"route")},farRock()),
      {...move("先閃第一波衝拳","斜引完成，第一波線亮起，還沒判定。","先離開所有紅線；下一步才站桶位。",earlySafe,4,
        "第一波衝拳還在打，不能留在紅線上，也不必搶著去放桶。",()=>{gaols(false,false);zones([boss,...earlyLanes])},diagonal),
        accept:p=>!hitsLanes(p,earlyLanes), after:p=>{firstBeforeGaols=p}},
      {...(idx>=0
        ? move("第一拳後排桶","第一波已判定。你腳下被點名。","線已落地，現在依距離排桶："+["最近王","中間","最近末顆落石"][idx]+"。",points()[idx],5,"新 Minto 由王往外是 D4、H1、H2。近王的人不能離王太遠。",gaolPlacementScene)
        : move("第一拳後讓出桶線","第一波已判定。MT 沒有桶點名。","留出王到末顆落石的桶線，在旁側等隊友。",nearGroup,7,"不要把桶線占住，也不要在連桶前把泰坦拉走。",gaolPlacementScene)),
        lately:()=>firstBeforeGaols},
      idx<0
        ? {...move("封桶後的第二次衝拳","三個人已被關。泰坦又出了有預兆的衝拳，仍未覺醒。","MT 躲開實線紅區，也離開即將引爆的虛線圓；不要動王或靠近桶線。",[28,55],3,
            "石牢內的人免疫這次衝拳，MT 沒有。要同時避開衝拳和將要連爆的位置。",secondPreAwakeningScene,nearGroup),
          accept:p=>!hitsLanes(p,secondPreAwakeningLanes)&&burstAreas.every(c=>distance(c,p)>12),
          after:p=>{mtSecondDodge=p}}
        : material("封桶後的第二次衝拳","你已被關，泰坦又出了有預兆的衝拳，仍未覺醒。","三名石牢內玩家對這發衝拳免疫。等連爆放人，出去再避泥。","留在石牢，等連爆",
            ["留在石牢，等連爆","拖著石牢躲第二次衝拳","把這次當覺醒雙衝拳，先進紅線"],
            "已被封進石牢，不能再移位；這發有預兆的衝拳不是後面的覺醒雙衝拳。",secondPreAwakeningScene),
      {...move("桶開立刻離泥","落石引爆三桶，地上留下泥。","離開連線區，到側邊集合；王留在泥裡。",postGaols,6,"玩家不能踩泥。泰坦要等泥的四跳；離開太早就未覺醒。",()=>gaols(true),idx>=0?points()[idx]:nearGroup),
        lately:()=>idx<0?mtSecondDodge:points()[idx]},
    ]),
    ...(sacrificed?[material("封桶後的第二次衝拳","三人已被關，泰坦再出一輪有預兆的衝拳。","這不是覺醒後的無預兆第二波。本練習採保守復活時點。","等三桶連爆，再接受復活",
      ["等三桶連爆，再接受復活","把這輪當成覺醒雙衝拳"],"這輪仍在覺醒前。已有約定的隊伍可較早起身；本站示範保守的桶爆後起身。",secondPreAwakeningScene),
    material("看到三桶連爆後起身","末顆落石已沿桶線傳到泰坦，連踩要開始了。","現在接受復活，先不要打掉復活保護。","現在起身，離泥集合",["現在起身，離泥集合","繼續躺到第二次起跳","起身直接站泥裡輸出"],"桶爆後才起身，離泥疊在團隊附近給補師抬血。",()=>gaols(true))]:[]),
    material("連踩與覺醒","三桶已開，泰坦要八連踩。",healer?"補盾與團減交錯，顧剛復活隊友。":"離泥集合，等王疊滿四層。","離泥集合，等王在泥中疊四層",
      ["全隊踩泥幫王疊層","立即把王拉離泥","離泥集合，等王在泥中疊四層"],"只有泰坦要踩泥；一層不等於完成覺醒。",()=>gaols(true)),
  ];
  const woken = [
    {...move("覺醒衝拳：第一波","第一波線在讀條，尚未打到。","避開所有紅線；黃圈只是安全位置示例。",interline,3,"還沒判定時，任何一條紅線亮著的範圍都不能踩。",()=>awakenedFist(true),[50,72]),
      accept:p=>!hitsLanes(p,firstLanes), after:p=>{firstDodge=p}},

    {...move("覺醒衝拳：第二波","第一波已判定，第二波沒有新預兆。","回到第一波打過的任一條線，別貼著扇形集中交會的王腳。",firstLine,2.5,"要踩進第一波已打過的線，且不能站在第二波的線（兩波在王腳附近會重疊）。",()=>awakenedFist(false),interline),
      accept:p=>hitsLanes(p,firstLanes)&&!hitsLanes(p,secondLanes), retryScene:()=>zones([boss,...secondLanes]), lately:()=>firstDodge},

    move("第二次跳躍","泰坦再次轉向"+jumpNames[(jump+1)%4]+"方並起跳。","場地再次變小；讀新的面向，不回上一次的位置。",[[15,50],[50,15],[85,50],[50,85]][jump],9,"方向以本次起跳前的面向為準。",()=>{const next=[[88,50],[50,89],[12,50],[50,11]][jump];titan(next);ground(next,16)}),
    material("單補師石牢","這次點名 "+prisonHealer+"，不是三連桶。",actor===prisonHealer?"讓隊友夠得到你。":healer?"另一位補師被關時先保隊伍。":"石牢可被攻擊，不用等爆石。",actor===prisonHealer?"到隊伍可打的位置等救援":healer?"維持隊伍血線，協助救人":"立刻轉火打破單人石牢",
      ["等落石像剛才那樣爆開","到隊伍可打的位置等救援","維持隊伍血線，協助救人","立刻轉火打破單人石牢"],"後半單牢要主動打破，讓補師趕得及閃雙衝拳。",()=>{titan();circle(center,5,"gaol");label(center,prisonHealer)}),
    material("後半重擊","單補牢、雙衝拳及連踩後，泰坦接坦重擊。","確認新 Minto 的山崩順序（或按隊伍約定掩護）。","MT → ST → MT",["ST → MT → ST","MT → ST → MT","三發全部由人群分攤"],"第二組由 ST 承傷（或約好掩護），第三組回 MT。"),
    move("四落石與三波流沙","中央連落四顆石頭，流沙追著人群。","跟團沿外圍引，不抄過中央。",[77,68],8,"外圈留出路線；後面仍要照第一波躲、第二波回的規則。",()=>{titan();[[44,44],[56,44],[44,56],[56,56]].forEach(p=>{circle(p,4,"rock");ground(p,8)});ground([72,45],7);if(mode)line([72,45],[77,68],"route")},[72,45]),
    material("階段交接","覺醒泰坦倒下，亮點落在場上。","依本頁巨集確認近戰碎片。",actor==="D1"?"撿泰坦碎片，再回隊集合":"讓 D1 撿泰坦碎片，全隊集合",
      ["撿泰坦碎片，再回隊集合","讓 D1 撿泰坦碎片，全隊集合","可以不撿，直接打神兵"],"採這份宏 D1 帶碎片進轉場，留給近戰 LB3；拿過其他碎片的人不要重撿。",()=>flash([50,25])),
  ];
  return $("section").value==="gaol"?core:$("section").value==="woken"?woken:[...opening,...core,...woken];
}
function locate(next) {
  position = clamp(next);
  $("player").setAttribute("transform","translate("+position.join(" ")+")");
}
function show() {
  const s = stages[stage];
  $("progress").textContent = (stage+1)+"／"+stages.length;
  $("mechanic").textContent = s.title;
  $("cue").replaceChildren();
  const heading = document.createElement("strong");
  heading.textContent = actor+"｜"+(s.target?"移動到位後結算":"選擇行動後結算");
  $("cue").append(heading,s.cue);
  $("hint").textContent = s.hint;
  $("hint").hidden = !mode;
  $("scene").replaceChildren();
  s.look();
  if (s.target && mode) (s.show || (()=>circle(s.target,s.radius,"callout")))();
  $("choices").replaceChildren();
  answer = -1;
  choices = [];
  if (s.options) {
    choices = s.options.slice();
    for (let i=choices.length-1;i>0;i--) {const j=rand(i+1);[choices[i],choices[j]]=[choices[j],choices[i]];}
    choices.forEach((text,i)=>{
      const b = document.createElement("button");
      b.type = "button"; b.textContent = text; b.setAttribute("aria-pressed","false");
      b.onclick = () => {
        answer = i;
        [...$("choices").children].forEach((other,k)=>other.setAttribute("aria-pressed",String(k===i)));
        arena.focus();
      };
      $("choices").append(b);
    });
  }
  $("player").style.display = s.target?"":"none";
  locate(s.lately?.() || s.spawn || center);
  $("resolve").disabled = false;
}
function start() {
  actor = $("actor").value;
  const pattern = $("pattern").value;
  side = pattern==="left" ? -1 : pattern==="right" ? 1 : rand(2)*2-1;
  jump = rand(4);
  prisonHealer = ["H1","H2"][rand(2)];
  stages = createStages();
  stage = 0; firstDodge = undefined; active = true;
  $("cover").hidden = true;
  $("result").hidden = true;
  show();
  arena.focus();
}
function finish(success,comment) {
  active = false;
  $("resolve").disabled = true;
  [...$("choices").children].forEach(b=>b.disabled=true);
  $("resultTitle").textContent = success ? "練習完成" : "判定失敗："+stages[stage].title;
  $("resultText").textContent = comment;
  $("result").classList.toggle("error",!success);
  $("result").hidden = false;
  $("retry").focus();
}
function resolve() {
  if (!active) return;
  const s = stages[stage];
  if (!s.target && answer<0) {
    $("cue").firstChild.textContent = "先選一項，再結算";
    $("choices").firstElementChild?.focus();
    return;
  }
  const pass = s.target ? (s.accept ? s.accept(position) : distance(position,s.target)<=s.radius) : choices[answer]===s.good;
  if(!pass) {
    s.retryScene?.();
    return finish(false,s.reason+(s.retryScene?" 紅線顯示此處的第二波示意範圍。":""));
  }
  s.after?.(position);
  if(stage===stages.length-1) return finish(true,"通過此段全部練習節點。實戰以隊伍巨集及技能動畫為準。");
  stage++;
  show();
  arena.focus();
}
function reset() {
  active=false;
  $("cover").hidden=false;
  $("result").hidden=true;
  $("hint").hidden=true;
  $("resolve").disabled=true;
  $("choices").replaceChildren();
  $("scene").replaceChildren();
  $("player").style.display="";
  $("progress").textContent="準備就緒";
  $("mechanic").textContent="等待開始";
  $("cue").textContent="選職位、缺口和段落後開始。";
  locate(center);
}
function setMode(next) {
  mode=next;
  $("guided").setAttribute("aria-pressed",String(mode));
  $("challenge").setAttribute("aria-pressed",String(!mode));
  if(active){
    const before=position;
    show();
    locate(before);
  }
}
function tap(e) {
  if (!active || !stages[stage].target) return;
  const mat = arena.getScreenCTM();
  if (!mat) return;
  const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(mat.inverse());
  locate([p.x,p.y]);
}
arena.addEventListener("pointerdown",e=>{
  if(e.button!==0 || !active) return;
  queued=true;
  arena.setPointerCapture(e.pointerId);
  arena.focus();
  tap(e);
});
arena.addEventListener("pointermove",e=>{if(queued)tap(e)});
for(const event of ["pointerup","pointercancel","lostpointercapture"]) arena.addEventListener(event,()=>queued=false);
const directions = {w:[0,-1],arrowup:[0,-1],a:[-1,0],arrowleft:[-1,0],s:[0,1],arrowdown:[0,1],d:[1,0],arrowright:[1,0]};
window.addEventListener("keydown",e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches("select,input,textarea"))return;
  const k=e.key.toLowerCase();
  if(k===" "&&active&&!e.target.matches("button,summary")){e.preventDefault();if(!e.repeat)resolve();return}
  if(k==="r"&&!e.repeat){e.preventDefault();start();return}
  if(active&&stages[stage].target&&directions[k]){
    const d=directions[k]; e.preventDefault(); locate(position.map((p,i)=>p+d[i]*1.5));
  }
});
$("start").onclick=start;
$("reset").onclick=start;
$("retry").onclick=start;
$("resolve").onclick=resolve;
for(const id of ["actor","pattern","section"]) $(id).addEventListener("change",reset);
$("guided").onclick=()=>setMode(true);
$("challenge").onclick=()=>setMode(false);
const theme = value=>{document.documentElement.dataset.theme=value==="light"?"light":"dark"};
$("theme").onclick=()=>{
  const value=document.documentElement.dataset.theme==="light"?"dark":"light";
  theme(value);
  try{localStorage.setItem(themeKey,value)}catch{}
};
window.addEventListener("storage",e=>{if(e.key===themeKey)theme(e.newValue)});

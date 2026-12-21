"use strict";
const $ = (id) => document.getElementById(id);
const ui = ["arena","scene","player","progress","mechanic","cover","coverTitle","cue","hint","selection","actor","pattern","inceptionTarget","inceptionDebuff","inceptionSelectors","guided","challenge","kb","sprint","resolve","log","logPanel","result","resultTitle","resultText","next"].reduce((out,key)=>(out[key]=$(key),out),{});
const ROLES = ["MT","ST","H1","H2","D1","D2","D3","D4"];
const DRILLS = [["full","全程"],["stasis","時停"],["inception","時空潛行"],["wormhole","斷絕 34 固定"],["finish","三體轉場"]];
const LABELS = Object.fromEntries(DRILLS);
const CASES = [
  ["左側正義號／球・藍線例",true,1,2],
  ["右側正義號／結晶・集團罰例",false,3,1],
  ["左側正義號／結晶・雷例",true,0,3],
  ["右側正義號／球・普通例",false,2,0]
];
const BUFFS = ["無標","綠線","藍線","雷"];
const P = { c:[50,50], N:[50,19], E:[81,50], S:[50,81], W:[19,50], NW:[26,26], NE:[74,26], SW:[26,74], SE:[74,74] };
const crossHazards = [[45,8,55,91],[20,68,80,77]];
const state = { collision:false, drill:"full", role:"D1", no:1, scenario:0, guided:true, stage:0, mode:"ready", player:[...P.c], kb:false, sprint:false, choice:null, history:[], steps:[] };
const keyboard = new Set();
let drag = null, anim = 0;
const esc = (x) => String(x).replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const mirror = ([x,y]) => [100-x,y];
const move = (p) => {
  const r = Math.hypot(p[0]-50,p[1]-50);
  const next = r <= 43 ? p : p.map(v=>50+(v-50)*43/r);
  // Sample every pointer/keyboard segment to catch a jump across the displayed
  // schematic cross; these are training zones, not exported game hitboxes.
  if (state.mode==="play" && state.steps[state.stage]?.avoidCross) {
    const prev=state.player, samples=Math.max(1,Math.ceil(Math.hypot(next[0]-prev[0],next[1]-prev[1])));
    for(let i=0;i<=samples;i++){
      const x=prev[0]+(next[0]-prev[0])*i/samples, y=prev[1]+(next[1]-prev[1])*i/samples;
      if(crossHazards.some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b)){state.collision=true;break;}
    }
  }
  state.player = next;
  ui.player.setAttribute("transform","translate("+state.player.join(" ")+")");
};
const step = (name,cue,target,why,details={}) => ({name,cue,target,why,...details});
const boss = (x,y,t,style="boss") => ({x,y,t,style});
const isDps = (role) => role.startsWith("D");
function temporal(role, scenario, assignment) {
  const isD = isDps(role), left = scenario[1], c = assignment ?? scenario[2], good = [];
  const robots = [boss(50,15,"本體","anchor"),boss(28,50,left?"正義":"飛機"),boss(72,50,left?"飛機":"正義")];
  if(c===0) good.push([28,isD?64:36]);
  if(c===1) good.push([72,isD?64:36]);
  if(c===2) good.push([isD?(left?84:91):(left?9:16),50]);
  if(c===3) good.push([left?12:88,62]);
  const explanation = [
    "你是無標。左機上下引扇，坦補在上，DPS 在下。",
    "你是綠線。跟另一端靠在同一隻右機，上下分開引扇。",
    "藍線要拉遠。飛機那一側還需要比旁人更靠近飛機，才會接第三扇。",
    "雷走正義號外側的安全區，避免吃到兩隻機器的扇形。"
  ];
  return [
    step("時間停止","你身上的狀態："+BUFFS[c]+"。以圖上方本體為準，機器人左右會互換。",good[0],explanation[c],{actors:robots,r:5}),
    step("坦重擊＋三連槍","時間恢復。現在練習隊伍避開面向 A 的槍擊。",null,"坦面北，其他人不站在本體正面；無敵或換坦看團隊宏。",{actors:[boss(50,45,"本體")],choice:["坦依約處理，其他人避開正面","全團留在本體北面"],answer:0})
  ];
}
function inception(role, scenario, assignment) {
  const left = scenario[1], sample = scenario[3], isD = isDps(role), tank = role==="MT"||role==="ST";
  // The initial mark and the follow-up debuff are separate lesson inputs, not
  // derived from role/parity. Full route uses explicitly sampled combinations.
  const crystal = assignment?.crystal ?? (sample===1||sample===3);
  const status = isD ? (assignment?.status ?? ["none","shared","blue","lightning"][sample])
    : tank ? (assignment?.status ?? (sample===2?"blue":"none")) : "none";
  const flip = !left, rot = (p)=>flip?[100-p[0],100-p[1]]:p;
  const ref = (p)=>left?p:mirror(p);
  const onHigh = ROLES.indexOf(role)%2===0, startLeft = left===onHigh;
  const orbIn = startLeft ? [14,onHigh?37:50] : [86,onHigh?37:50];
  const orbOut = startLeft ? [77,onHigh?44:27] : [23,onHigh?44:27];
  const cTarget = [onHigh?42:58, isD ? 80 : 64];
  const group = [boss(...rot(P.N),"本體"),boss(...rot(ref([16,50])),"正義"),boss(...rot(ref([84,50])),"飛機")];
  const four = [[42,64],[58,64],[42,80],[58,80]].map(p=>boss(...rot(p),"","crystal"));
  const debuff = ({shared:"集團罰",blue:"藍線",lightning:"雷",none:"無標"})[status];
  const sharedWest = tank || status==="shared";
  return [
    step("時空潛行：投放","你被點名："+(crystal?"結晶":"綠球連線")+"。以此時的本體當 12 點。",rot(crystal?cTarget:orbOut),crystal?"在本體對面填入空的晶點，留直線縫給真心。太貼會重疊，太開會漏晶。":"先找球的原位，去對岸並交換上下。讓球長距離移動，最後才在自己的落點接住。",{
      actors:[...group,...(crystal?four.filter(x=>Math.hypot(x.x-rot(cTarget)[0],x.y-rot(cTarget)[1])>1):[boss(...rot(orbIn),"你的球","orb"),...four])],r:5,
      ...(crystal?{actorR:7}:{link:rot(orbIn)})
    }),
    step("結晶爆破：撤離","四晶落地後，金心由對面進場。",rot([50,24]),"走到本體側，拉遠結晶距離傷害，也讓補師把全團補滿。",{actors:[...four,boss(...rot([50,86]),"真心","heart"),boss(...rot(P.N),"本體")],actorR:7,r:8}),
    step("正義號噴火 ×3","分三線引導。這一段使用日版參考宏。",rot(ref([27,role==="MT"?50:role==="ST"?72:30])),"六人靠本體側，MT 中段，ST 真心側。讓三個噴火扇形離開彼此，不要兩扇同吃。",{actors:group,r:5}),
    step("金心指路：狀態分組","金心停在新的 12 點。你這輪的分組身分："+debuff+"。",ref(sharedWest?[15,53]:[85,53]),"面向金心的新 12 點：雙坦加集團罰 DPS 去 9 點；雙補和剩餘 DPS 去 3 點。藍線拉遠，雷遠離分攤。",{
      actors:[boss(...ref(P.N),"金心（新12點）","heart")],r:6
    }),
    step("飛機三扇＋超跳","回到地圖 A 北。場上是飛機和西側正義號。",role==="MT"?[90,50]:role==="H1"?[40,50]:role==="H2"?[50,61]:isD&&status==="blue"?[50,39]:[69,50],
      role==="MT"?"此宏 MT 到正東最遠處引超跳。不是最遠的人不靠近落點。":role==="H1"?"H1 貼飛機西側，進最近三人引扇。":role==="H2"?"H2 貼飛機南側，進最近三人引扇。":isD&&status==="blue"?"剛才的藍線 DPS 貼飛機北側，進最近三人引扇。":"ST 和其他 DPS 在東側，讓三位引扇人更近，也別跟 MT 站太近。",
      {actors:[boss(50,50,"飛機"),boss(15,50,"正義")],r:5}),
    ...temporal(role,scenario).slice(1)
  ];
}
function wormhole(no, scenario) {
  const left=scenario[1], odd=no%2===1, side=(p)=>odd?p:mirror(p);
  const start=npos(no), northBait=[25,22], alternate=scenario===CASES[1]||scenario===CASES[2];
  const platformY=alternate?[54,46]:[46,54];
  const soak=(turn)=>[odd?14:86,platformY[odd?0:1]+(turn===3?0:odd?2:-2)];
  const jumping=left?4:3, ray=left?1:2;
  const roster=[boss(50,88,"本體"),boss(left?25:75,24,"正義"),boss(left?75:25,24,"飛機")];
  const pads=[boss(14,platformY[0],"懺悔","orb"),boss(86,platformY[1],"懺悔","orb")];
  const first=step("雙飛輪：中央誘導","頭上骰號 "+no+"。先把兩個飛輪誘成十字。",P.c,"號碼看完一定回中央。過早出發會把整條飛輪帶歪。",{actors:roster,r:5});
  const redDot = no===3||no===4;
  const begin=step("飛輪鎖定：分到初位","飛輪只鎖定路徑，還沒飛過。你的骰號："+no+"。",
    redDot?side([32,64]):start,no<=2?"1、2 先到北側紅點，讓第一組飛機打在對的位置。":redDot?"先在南半場避開兩條飛輪線等候。看到飛輪的預兆消失，再踩自己的紅點。":"5–8 先等在偏北外側，留開飛輪和 1／2 的衝鋒，不要直接站最終紅點。",{actors:[...roster,...pads],zone:"saws",r:redDot?3.5:no>=5?4.7:5});
  const atDot=step("飛輪通過：踩紅點","飛輪已飛過，現在才上固定紅點。",start,
    "3 固定西南、4 固定東南。站紅點中央附近，並看北側正義號；不因它換邊而互換。",
    {actors:[...roster,boss(...start,"","anchor")],r:4.1});
  const defenses={actors:[...roster,...pads],skill:"kb",r:5};
  const stepSoak=(turn)=>step("懺悔第 "+turn+" 踩","兩側懺悔圈出現。你在 "+(odd?"西":"東")+" 側。",soak(turn),turn===3?"1／2 處理完前面的誘導後負責第三踩。":"貼自己這側懺悔圈外緣，避免進到正義號的廣扇。",{actors:[...roster,...pads],r:4.6});
  const out=step("分攤：回到中央","飛機跑完、第三踩結束，全團分攤將至。",P.c,"沿安全路線回中。最後回來的人容易漏補，中央等隊友到齊。",{r:8});
  if(no<=2) return [first,begin,
    step("第一組飛機","看自己的骰號準備防擊退。",no===1?northBait:start,odd?"1 的扇往外且稍偏北，不要掃到等飛輪的 5／7；接著躲 2 的直線。":"在北側紅點接 2 的衝鋒，別把直線拉向隊友。",no===1?{...defenses,r:2.8}:defenses),
    ...(no===1?[step("2 號直線：閃開再留位","1 號的扇已打完；輪到 2 號直線。",null,
      "閃開飛機朝 2 號的直線，而不是往中央跑。保留西北外側位置，因為你可能還要接正義號的廣扇。",
      {actors:roster,choice:["側移避開直線，留在西北外側","橫切場中去找 2 號"],answer:0})]:[]),
    step("末世宣言：留位","正義號落地後準備向最遠的人開廣扇。",start,no===ray?"你是這個鏡像的主要誘導者。別早跑，等扇形鎖定再走外圈。":"同樣留位等廣扇鎖定；平行使用固定跑法，不必反應切換。",{actors:[...roster,boss(...npos(jumping),"落點","anchor")],r:6}),
    stepSoak(3),out];
  if(no<=4) return [first,begin,atDot,
    step("超級跳後外移",no===jumping?"正義號跳向你。":"正義號跳向另一側。請看北側正義號的起跳動作，不要等它跳到你身上。",
      side([21,76]),no===jumping?"看正義號的超級跳，先開防擊退，再從紅點向外一步準備接飛機。":"你不引跳，也要看正義號的動作作為時機；開防擊退、往外一步，再等自己的飛機。不要等一個不會來的落地圈。",
      {actors:[...roster,boss(...npos(jumping),"落點","anchor")],r:4.8,skill:"kb"}),
    step("第二組飛機","輪到你的骰號。",side([21,76]),odd?"3 引扇之後立刻脫離接著來的直線，再沿外側上移。":"4 接完直線立刻沿外側上移，十字很快落下；疾跑可以幫忙。",{...defenses,skill:undefined}),
    step("十字聖禮：先脫離","飛機判定結束，本體的十字即將發射。",side([15,71]),
      "立即取同側外緣。先離開十字的預告區，不要朝場中央切。",{actors:[...roster,...pads],zone:"crossTell",r:2.8}),
    step("十字聖禮：沿外緣北移","十字判定已出，延續同側外緣往北。",side([17,55]),
      "沿外側到 9 點／3 點附近。這一步會檢查移動路線，不能穿越圖上的十字再回安全區。",{actors:[...roster,...pads],zone:"cross",avoidCross:true,r:4}),out];
  const turn=no<=6?1:2, pair=side(no<=6?[26,26]:[26,74]);
  return [first,begin,
    ...(turn===2?[step("讓出第一踩","第一輪是 5、6。",side([18,51]),"先在自己一側外緣等第一輪，不要搶踩，也別往內走進廣扇。",{actors:[...roster,...pads],r:4.5})]:[]),
    stepSoak(turn),
    step("輪到你的飛機","懺悔判定已過，飛機下一輪跟你。",pair,turn===1?"5、6 去北側接自己的飛機。5 可以疾跑補移動，防擊退不要開太早。":"7、8 去南側接自己的飛機。8 要及時回中，但不要把直線拉過隊友。",defenses),
    out];
}
function npos(n){return [P.NW,P.NE,P.SW,P.SE,[17,41],[83,41],[17,41],[83,41]][n-1];}
function finish(role, scenario) {
  const targetRoles=scenario[1]?["D2","D4"]:["D1","D3"];
  const target=role.startsWith("D")?targetRoles.indexOf(role):-1, tank=role[0]==="M"||role[0]==="S";
  const group=tank||target===0?P.N:role[0]==="H"||target===1?P.S:[70,55];
  const text=tank||target===0?"兩坦加順序偏北的被點 DPS 湊三人。":role[0]==="H"||target===1?"兩補加順序偏南的被點 DPS 湊三人。":"沒被點名的 DPS 退出兩圈，別多塞一個人。";
  return [
    step("三人圈 ×2","本輪點名："+targetRoles.join("、")+"。按日版參考宏處理。",group,text,{r:group===P.N||group===P.S?7:9,actors:[boss(50,19,"北圈","orb"),boss(50,81,"南圈","orb")],actorR:8}),
    step("大聖光 ×2","人數圈完畢，兩次團傷連發。",P.c,"集中接團補、盾及團減。接著三體落地另有團傷。",{r:9}),
    step("三體：優先處理誰？","飛機與本體都在讀狂暴，正義號團傷越疊越痛。",null,"飛機快狂暴先殺，正義號第二、本體最後才可打。",{choice:["飛機 → 正義號 → 本體","正義號 → 本體 → 飛機","本體 → 飛機 → 正義號"],answer:0,actors:[boss(27,69,"正義"),boss(73,69,"飛機"),boss(50,22,"本體")]}),
    step("轉場：神聖審判","本體被壓完，轉場開始倒數。",null,"滿血、群盾及減傷，坦克按隊伍約好的倒數開 LB3 才能進 P4。",{choice:["集合上盾、倒數交坦 LB3","分散到外圈，不用盾","先用 DPS LB，再等坦減"],answer:0})
  ];
}
function pick(drill,role,no,pattern,local) {
  const sc=CASES[pattern];
  if(drill==="stasis")return temporal(role,sc,local);
  if(drill==="inception")return inception(role,sc,local);
  if(drill==="wormhole")return wormhole(no,sc);
  if(drill==="finish")return finish(role,sc);
  return [...temporal(role,sc),...inception(role,sc),...wormhole(no,sc),...finish(role,sc)];
}
function scenarioOptions(){
  if(state.drill==="wormhole") return ["正義號西北／西圈偏北","正義號東北／西圈偏南","正義號西北／西圈偏南","正義號東北／西圈偏北"];
  if(state.drill==="stasis") return ["正義號在左","正義號在右"].flatMap(side=>BUFFS.map(buff=>side+"・"+buff));
  if(state.drill==="inception") return ["本體北・正義號相對左","本體南・正義號相對右"];
  if(state.drill==="finish") return ["人數圈點 D2、D4","人數圈點 D1、D3"];
  return CASES.map(x=>x[0]);
}
function renderActors(s) {
  const circle=(x,y,r,cls)=>'<circle class="'+cls+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  const txt=(x,y,t)=>'<text x="'+x+'" y="'+y+'">'+esc(t)+'</text>';
  let art="";
  if(s.zone==="saws") art+='<path class="hazard" d="M46 8H54V92H46Z M8 46H92V54H8Z"/>';
  if(s.zone==="cross"||s.zone==="crossTell"){
    const cls=s.zone==="cross"?"hazard":"hazard telegraph";
    art+=crossHazards.map(([l,t,r,b])=>'<rect class="'+cls+'" x="'+l+'" y="'+t+'" width="'+(r-l)+'" height="'+(b-t)+'"/>').join("");
  }
  for(const item of s.actors??[]) {
    art+=circle(item.x,item.y,item.style==="crystal"||item.style==="orb"?(s.actorR??5):4,item.style);
    if(item.t) art+=txt(item.x,item.y,item.t);
  }
  if(s.link) art+='<line class="boss-line" x1="'+s.link[0]+'" y1="'+s.link[1]+'" x2="'+state.player[0]+'" y2="'+state.player[1]+'"/>';
  if(s.target&&state.guided&&state.mode==="play") {
    art+=circle(...s.target,s.r??5,"ghost")+circle(...s.target,1.05,"callout");
    const lx=s.target[0], ly=s.target[1];
    art+='<path class="guide-line" d="M'+state.player.join(" ")+' L'+lx+' '+ly+'"/>';
  }
  ui.scene.innerHTML=art;
}
function choose(text) {
  if(state.mode!=="play")return;
  state.choice=text;
  update();
}
function update() {
  const s=state.steps[state.stage];
  ui.cover.hidden=state.mode!=="ready";
  ui.coverTitle.textContent=LABELS[state.drill]+" · 站位練習";
  ui.progress.textContent=state.mode==="ready"?"準備就緒":(state.stage+1)+"／"+state.steps.length;
  ui.mechanic.textContent=s.name;
  const isFull=state.drill==="full", isWorm=state.drill==="wormhole" || isFull;
  ui.selection.innerHTML=(state.drill!=="wormhole"?'<span class="chip">'+esc(state.role)+'</span> ':"")+
    (isWorm?'<span class="chip">骰 '+state.no+'</span> ':"")+'<span class="chip">ぬけまる參考宏</span>';
  ui.cue.textContent=state.mode==="ready"?"選擇位置或變體，按開始即可。":s.cue;
  ui.hint.hidden=!state.guided||state.mode!=="play";
  ui.hint.textContent=s.why;
  ui.guided.setAttribute("aria-pressed",String(state.guided)); ui.challenge.setAttribute("aria-pressed",String(!state.guided));
  ui.resolve.disabled=state.mode!=="play"||!!s.choice&&state.choice===null;
  ui.kb.disabled=ui.sprint.disabled=state.mode!=="play";
  ui.kb.setAttribute("aria-pressed",String(state.kb)); ui.sprint.setAttribute("aria-pressed",String(state.sprint));
  ui.kb.title="按一下切換，代表在本次判定前使用；不模擬冷卻";
  ui.sprint.title="加快走位；不模擬原遊戲冷卻";
  ui.cue.querySelector(".choices")?.remove();
  if(s.choice&&state.mode==="play") {
    const wrap=document.createElement("div");wrap.className="choices control-group";
    s.choice.forEach((label,index)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.setAttribute("aria-pressed",String(state.choice===index));b.onclick=()=>choose(index);wrap.append(b);});
    ui.cue.append(wrap);
  }
  ui.log.innerHTML=state.history.slice(-18).map(text=>'<li>'+esc(text)+'</li>').join("");
  ui.result.hidden=!(state.mode==="fail"||state.mode==="done");
  ui.result.classList.toggle("error",state.mode==="fail");
  ui.next.hidden=state.mode!=="done"||state.drill==="full"||state.drill==="finish";
  renderActors(s);
}
function reset(ready = false) {
  let id=state.scenario, local;
  if(state.drill==="stasis"){local=id%4;id=id>=4?1:0;}
  if(state.drill==="inception")local={crystal:ui.inceptionTarget.value==="crystal",status:ui.inceptionDebuff.value};
  state.steps=pick(state.drill,state.role,state.no,id,local);
  Object.assign(state,{stage:0,mode:ready?"ready":"play",kb:false,sprint:false,choice:null,collision:false,history:[]});
  keyboard.clear();drag=null;move([...P.c]);
  update();
  if(!ready)ui.arena.focus({preventScroll:true});
}
function fail(s,reason) {
  state.mode="fail";state.history.push("✗ "+s.name+"："+reason);
  ui.resultTitle.textContent="✗ 本步失敗";ui.resultText.textContent=reason+" "+s.why;
  update();ui.resultTitle.setAttribute("tabindex","-1");ui.resultTitle.focus({preventScroll:true});
}
function resolve(){
  if(state.mode!=="play")return;
  const s=state.steps[state.stage];
  if(s.avoidCross&&state.collision)return fail(s,"移動路線穿過十字；即使最後站在安全處也不通過。");
  if(s.choice) {
    if(state.choice===null)return;
    if(state.choice!==s.answer)return fail(s,"順序或分工不對。");
  } else {
    const dist=Math.hypot(state.player[0]-s.target[0],state.player[1]-s.target[1]);
    if(dist>(s.r??5)) return fail(s,"結算時不在這一步的安全／誘導區。");
    if(s.skill==="kb"&&!state.kb)return fail(s,"這一步沒開防擊退。");
  }
  state.history.push("✓ "+s.name);
  if(state.stage===state.steps.length-1) {
    state.mode="done";ui.resultTitle.textContent="✓ 練習通過";
    ui.resultText.textContent="完成本站的站位與決策檢查。飛輪與飛機直線以讀圖、等待點和選擇題練習，不判每一段碰撞；實戰仍要看讀條。";
  } else {state.stage++;state.kb=false;state.sprint=false;state.choice=null;state.collision=false;}
  update();
  if(state.mode==="done"){ui.resultTitle.setAttribute("tabindex","-1");ui.resultTitle.focus({preventScroll:true});}
}
function updateInceptionDebuff(){
  const prev=ui.inceptionDebuff.value;
  const opts=isDps(state.role)?[["none","無標"],["shared","集團罰"],["blue","藍線"],["lightning","雷"]]:
    state.role[0]==="H"?[["none","無標"]]:[["none","無標"],["blue","藍線"]];
  ui.inceptionDebuff.innerHTML=opts.map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join("");
  ui.inceptionDebuff.value=opts.some(([k])=>k===prev)?prev:"none";
}
function selectOptions(){
  document.querySelectorAll("#drills button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.drill===state.drill)));
  const w=state.drill==="wormhole", f=state.drill==="full";
  document.querySelector('label[for="actor"]').textContent=w?"骰號":f?"職能／斷絕骰號":"職能";
  const options=w?Array.from({length:8},(_,i)=>""+(i+1)):f?ROLES.flatMap(role=>Array.from({length:8},(_,i)=>role+" / "+(i+1))):ROLES;
  ui.actor.innerHTML=options.map(out=>'<option>'+out+'</option>').join("");
  ui.actor.value=w?String(state.no):f?state.role+" / "+state.no:state.role;
  ui.pattern.innerHTML=scenarioOptions().map((out,i)=>'<option value="'+i+'">'+esc(out)+'</option>').join("");
  ui.pattern.value=String(state.scenario);
  ui.inceptionSelectors.hidden=state.drill!=="inception";
  updateInceptionDebuff();
}
function selectDrill(drill){
  state.drill=drill;state.scenario=0;selectOptions();reset(true);
}
for(const [id,label] of DRILLS) {
  const b=document.createElement("button");b.type="button";b.textContent=label;b.dataset.drill=id;b.onclick=()=>selectDrill(id);$("drills").append(b);
}
ui.actor.onchange=()=>{
  const val=ui.actor.value;
  if(state.drill==="wormhole")state.no=+val;
  else if(state.drill==="full"){const [role,no]=val.split(" / ");state.role=role;state.no=+no;}
  else state.role=val;
  updateInceptionDebuff();
  reset(true);
};
ui.pattern.onchange=()=>{state.scenario=+ui.pattern.value;reset(true);};
ui.inceptionTarget.onchange=ui.inceptionDebuff.onchange=()=>reset(true);
ui.guided.onclick=()=>{state.guided=true;update();};
ui.challenge.onclick=()=>{state.guided=false;update();};
$("theme").onclick=()=>{
  const n=document.documentElement.dataset.theme==="light"?"dark":"light";
  document.documentElement.dataset.theme=n;
  try {localStorage.setItem("tea-sim-theme",n);}catch{}
};
window.addEventListener("storage",e=>{if(e.key==="ff14-raid-portal-theme")document.documentElement.dataset.theme=e.newValue==="light"?"light":"dark";});
$("start").onclick=()=>reset();
$("reset").onclick=()=>reset();
$("retry").onclick=()=>reset();
ui.next.onclick=()=>selectDrill(DRILLS[DRILLS.findIndex(x=>x[0]===state.drill)+1][0]);
ui.resolve.onclick=resolve;
ui.kb.onclick=()=>{if(state.mode==="play"){state.kb=!state.kb;update();ui.arena.focus({preventScroll:true});}};
ui.sprint.onclick=()=>{if(state.mode==="play"){state.sprint=!state.sprint;update();ui.arena.focus({preventScroll:true});}};
const movement={w:[0,-1],arrowup:[0,-1],a:[-1,0],arrowleft:[-1,0],s:[0,1],arrowdown:[0,1],d:[1,0],arrowright:[1,0]};
function keydown(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches("select,input,textarea"))return;
  const k=e.key.toLowerCase();
  if(k==="r"){e.preventDefault();if(!e.repeat)reset();return;}
  if(state.mode!=="play" || e.target.matches("button,summary"))return;
  if(k in movement){e.preventDefault();keyboard.add(k);}
  if(k===" "){e.preventDefault();if(!e.repeat)resolve();}
  if(k==="q"){e.preventDefault();if(!e.repeat)ui.kb.click();}
  if(k==="e"){e.preventDefault();if(!e.repeat)ui.sprint.click();}
}
window.addEventListener("keydown",keydown);
window.addEventListener("keyup",e=>keyboard.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>keyboard.clear());
function tick(t){
  if(state.mode==="play"&&keyboard.size){
    const n=[0,0];
    for(const key of keyboard){const v=movement[key];n[0]+=v[0];n[1]+=v[1];}
    const length=Math.hypot(...n) || 1;
    const dt=Math.min(t-anim,45)/1000;
    move(state.player.map((v,i)=>v+n[i]/length*dt*(state.sprint?63:38)));
    renderActors(state.steps[state.stage]);
  }
  anim=t;requestAnimationFrame(tick);
}
const pointer=(e)=>{
  if(state.mode!=="play")return;
  const area=ui.arena.getBoundingClientRect();
  if(area.width&&area.height) {
    move([(e.clientX-area.left)/area.width*100,(e.clientY-area.top)/area.height*100]);
    renderActors(state.steps[state.stage]);
  }
};
ui.arena.addEventListener("pointerdown",e=>{
  if(e.button!==0||!e.isPrimary||state.mode!=="play")return;
  ui.arena.focus({preventScroll:true});drag=e.pointerId;ui.arena.setPointerCapture(drag);pointer(e);e.preventDefault();
});
ui.arena.addEventListener("pointermove",e=>{if(drag===e.pointerId)pointer(e);});
for(const name of ["pointerup","pointercancel","lostpointercapture"])ui.arena.addEventListener(name,e=>{if(e.pointerId===drag)drag=null;});
selectOptions();reset(true);requestAnimationFrame(tick);

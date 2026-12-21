"use strict";
const $=id=>document.getElementById(id);
const roleNames=["MT","ST","H1","H2","D1","D2","D3","D4"];
const chapters=[["all","全段"],["ann","爆擊"],["sup","亂擊"],["boom","紫球"],["final","家長會"]];
const zones={
 north:[260,64,"2／北團"], northInnerW:[202,135,"北側內緣・偏西"], northInnerE:[316,135,"北側內緣・偏東"], southInnerW:[188,340,"南側內緣・偏西"], southInnerE:[332,340,"南側內緣・偏東"], an:[181,88,"A 北"], a:[260,122,"A"], b:[440,205,"B"], c:[260,435,"C"], d:[82,215,"D 內側"],
 ne:[390,117,"AB"], nw:[119,108,"AD"], se:[385,350,"BC"], sw:[129,349,"CD"], three:[414,159,"3"], mid23:[337,105,"2・3 之間"],
 mid:[260,240,"★／中間"], mt:[282,296,"MT 位"], st:[198,177,"ST 位"], west:[163,201,"王前西"], east:[349,206,"王前東"],
 green:[339,157,"綠球出生側"], intercept:[353,262,"攔球（選工作）"], south:[241,376,"南側獨立"], dodge:[147,265,"沖拳移位"], nwest:[171,63,"北組・偏西"], neast:[351,63,"北組・偏東"], swest:[135,382,"南側・偏西"], seast:[385,382,"南側・偏東"]
};
const action={
 hold:"就位／等結算",move:"跟團移動",stack:"和大隊分攤",take:"接球",solo:"個人減傷接球",avoid:"離開球範圍",
 line:"拉線／單獨處理",heal:"團補／上盾",self:"自保、避免炸到隊友",volley:"地板引在一起",
 lb3:"坦克 LB3",lb1:"坦克 LB1",mit:"安排團減",wait:"被關：等隊友救",free:"集火破牢",return:"合流／準備全體傷害",
 sprint:"疾跑一起移動",finish:"全力輸出",holdUntil:"不回團，等熱風消失",offtank:"離隊吃二仇雷射", holdDodge:"留在這格，等追加沖拳", inside:"稍往內，避外圈", orb1:"觸碰這組第 1 顆", orb2:"觸碰這組第 2 顆", doneOne:"只碰一顆就走", recover:"確認血量／減傷再往下一組", intercept:"看球方向、減傷後攔截", camp:"留在出生側等球", near:"留在王身邊、等甜甜圈過", leave:"提前離開王身邊", selfShield:"先給自己盾／減傷", shieldLine:"先自保，再拉線", holdRain:"留南等羽雨叫聲", evadeRain:"聽到叫聲才移位，仍不回團"
};
let role="MT",chapter="all",hint=true,started=false,finished=false,index=0,spot=null,work=null,steps=[],scenario,errors=0;
const arena=$("arena");
const range=["H1","H2","D1","D2","D3","D4"];
const choose=a=>a[Math.floor(Math.random()*a.length)];
const heal=()=>role.startsWith("H");
const tank=()=>role==="MT"||role==="ST";
const hot=()=>role===scenario.hot;
const jailed=()=>role===scenario.jailed;
const green1=()=>["MT","ST","D1"].includes(role);
const names={g:"風神",f:"火神",t:"土神"};
function takeSteps(){
 const r=role, order=scenario.order;
 const add=(ch,title,cue,why,where,act,zones2,acts)=>({ch,title,cue,why,where,act,zones:[...new Set([where,...zones2])],acts:[...new Set([act,...acts])]});
 const ifritEast=scenario.ifritEast;
 const dodgeSpot=hot()?(ifritEast?"seast":"swest"):(ifritEast?"nwest":"neast");
 const oppositeDodge=hot()?(ifritEast?"swest":"seast"):(ifritEast?"neast":"nwest");
 const innerSpot=hot()?(ifritEast?"southInnerE":"southInnerW"):(ifritEast?"northInnerW":"northInnerE");
 const innerOpposite=hot()?(ifritEast?"southInnerW":"southInnerE"):(ifritEast?"northInnerE":"northInnerW");
 const hotCue=()=>`熱風點名：${scenario.hot}。`;
 const other=()=>hot()?"south":"north";
 const picked=()=>r==="MT"?"mt":r==="ST"?"st":"mid";
 const boom=()=>r==="MT"?"ne":r==="ST"?"se":"sw";
 const diagram=()=>{
 return [
 add("ann","王移北・第一輪地板","貼北側神兵的面前集合。第一個地板預兆已出在王前東。","第一輪往西；不要在不同地方把地板鋪開。","west","volley",["east","mid","north"],["hold","stack","solo"]),
 add("ann","火球分攤・還在第一輪回避後","火球要結算。第二輪地板與風神外環就快到，還不是取線的時機。","站在王前西跟團分攤，別為了接球或接線先出去。","west","stack",["east","green","south"],["hold","take","stack","line"]),
 add("ann","第二輪地板・第一個風神甜甜圈","西側腳下已鎖定。風神甜甜圈與第二輪地板接著結算，綠①和第一條線還沒出。","往另一側避地板，但仍待在王判定圈附近躲外環。等外環過、看見球和線，就要分流。","east","near",["west","green","south","north"],["near","leave","line"]),
 add("ann","第一次中高壓・綠球①・同時躲第三輪地板","第一條線和第一顆綠球已出現：球出在王左腳、偏東南側（王面朝南）。第三輪地板也即將結算，不用等它打完才走。","D3 搶線離團往南；MT／ST／D1 接綠①；H1／H2／D2／D4 先在王前西側集合避第三輪地板，等羽雨叫聲才去北點；此時不要先跑北方。",r==="D3"?"south":green1()?"green":"west",r==="D3"?"line":green1()?"take":"avoid",["south","green","west","north","mid"],["line","take","avoid"]),
 add("ann","羽雨後・綠球②",`${hotCue()} 羽雨叫聲後可以分流；第 2 顆綠球即將出現。`,"剛才的西組和其餘非熱風成員去北點 2；熱風補去南。只有 MT 接綠②。熱風補離團，另一補要顧集團及 MT。",r==="MT"?"green":other(),r==="MT"?"solo":hot()?"self":heal()?"heal":"avoid",["green","north","south"],["take","avoid","heal","self","solo"].filter(x=>x!==(r==="MT"?"take":"solo")).slice(0,3)),
 add("ann","火神衝線・土神第一段沖拳",`${hotCue()} 火神出在${ifritEast?"東南":"西南"}、土神在另一側。火神直衝後有十字；場上可見的沖拳預兆已亮。`,"北團看可見沖拳，移到線外；這兩個例子是鏡像示意。南側熱風補往火神出現那一側避開，別穿回北團。",dodgeSpot,"move",[oppositeDodge,"north","south"],["move","holdDodge","inside"]),
 add("ann","不可見的第二段沖拳",`${hotCue()} 第一段已過，第二段沒顯示預兆，但尚未結算。`,"這套北團走法先留在第一段躲好的位置，不往剛清掉的線裡折返。南側補也留在這個例子的分離側。",dodgeSpot,"holdDodge",[oppositeDodge,"north","south"],["move","holdDodge","inside"]),
 add("ann","綠球③・看球移動","第 3 顆綠球出生後已朝一位玩家移動。第二段沖拳已過、風神甜甜圈即將來；熱風仍在，第二條線尚未出現。","MT 看球的實際移動方向，開減傷在球和目標之間攔截；別在出生點等，也別衝進熱風或尚未結束的沖拳。這格「攔球」只代表工作，不是實戰站位。",r==="MT"?"intercept":other(),r==="MT"?"intercept":hot()?"holdUntil":"avoid",["green","north","south","intercept"],r==="MT"?["intercept","camp","solo","avoid"]:["holdUntil","avoid","line"]),
 add("ann","沖拳已結算・風神甜甜圈",`${hotCue()} 火神的追加十字與土神第二段已過；綠③已開始處理，風神甜甜圈結算。`,"從剛才避沖拳的那一側往內收，不踩最外緣，也不必橫穿到另一側；北側大隊仍與南側熱風補分離。",innerSpot,"inside",[innerOpposite,dodgeSpot,"mid","north","south"],["move","holdDodge","inside"]),
 add("ann","看見第二條中高壓",`第二條線已出現。${hotCue()} 這條通常在最後一顆綠球附近出現，判線的預兆，不背球與線誰先結算。`,"只有熱風補在南拉走第二條線；在線落下前先上個人盾／減傷或補足血量。其他人維持原來分組，別進南側熱風圈。",other(),hot()?"shieldLine":"hold",["green","north","south"],["line","hold","return","shieldLine"]),
 add("ann","綠球④・中高壓後接全體傷","核對最後一顆綠球。第二次中高壓後要接魔導全體傷，羽雨尚未叫，熱風還在。","MT 維持減傷接最後的球，接完趕快回北邊。熱風補在南先給自己盾／減傷、回好血，別指望北團的治療一定打得到；有技能就在線落下前預鋪。",r==="MT"?"green":other(),r==="MT"?"solo":hot()?"selfShield":heal()?"heal":"avoid",["green","north","south"],r==="MT"?["return","solo","avoid"]:hot()?["return","selfShield","holdRain"]:["return","heal","avoid"]),
 add("ann","魔導全體傷後・羽雨尚未叫",`${hotCue()} 熱風仍在，還沒聽到羽雨叫聲。`,"熱風補留南，先等羽雨落點鎖定；還不要朝北團跑。北團也等叫聲再一起移。",other(),hot()?"holdRain":"hold",["green","north","south"],["hold","holdRain","return","evadeRain"]),
 add("ann","羽雨叫聲・先移位再合流",`${hotCue()} 羽雨剛叫，落點已鎖。熱風圖示還沒消失。`,"聽聲後移一小步避開落點；南補待在南側，看到熱風消失才回大隊。這格判分組與時機，不判位移距離。",other(),"evadeRain",["north","south","green"],["holdRain","return","evadeRain"]),
 add("ann","熱風消失・先躲間場甜甜圈","熱風圖示已解除，神兵可再攻擊，間場先出另一次風神甜甜圈。","先留在判定圈內側躲外圈；甜甜圈過後才各自處理下一個二仇雷射。","mid","near",["b","south","north"],["near","leave","offtank"]),
 add("ann","間場甜甜圈結束・二仇雷射","王已回場中。熱風已解除；追蹤雷射鎖定第二仇恨。","ST 提前做好二仇、離開團隊吃重擊；這一格的 B 側只示意離團。",r==="ST"?"b":"mid",r==="ST"?"offtank":"return",["b","mid","south"],["hold","offtank","return"]),
 add("sup","亂擊・固定起手站位", "西北風神、東北神兵、西南土神、東南火神；分身出現，地火尚未開始。","坦各站分身近側扛風槍第一擊；補與 DPS 在中央偏內，讓石牢好破。",picked(),"hold",["mt","st","mid","d"],["move","hold","lb3"]),
 add("sup","第一輪地火預兆","第一個橙色地火亮起；石牢尚未束縛。","MT 現在開第一次 TLB3；補與團減持續，不能只倚賴 LB。",picked(),r==="MT"?"lb3":r==="ST"||r==="D3"?"mit":heal()?"heal":"hold",["mt","st","mid","a"],["lb3","mit","heal","hold"]),
 add("sup","第一次 TLB3 尚剩約 2 秒",`石牢已束縛：${scenario.jailed}；還不能打。第一次坦 LB 狀態將結束。`,"MT 續第二次 LB；已被關的人暫時不能跑或打牢。其他人保住血線。",picked(),r==="MT"?"lb3":jailed()?"wait":heal()?"heal":"hold",["mt","st","mid","a"],["lb3","wait","heal","hold"]),
 add("sup","羽雨叫聲・往 A",`石牢：${scenario.jailed}。雨點將落，牢仍未被擊破。非石牢隊員走 A 側。`,"大隊從 ★ 往 A 帶離羽雨；被關隊員必須等救，不能選 A 假裝自己可以移動。",jailed()?"mid":"a",jailed()?"wait":"move",["a","mid","d"],["free","wait","move"]),
 add("sup","石牢可破・到 D 內側",`石牢：${scenario.jailed}。隊友可鎖定石牢；東北有雷射，不要堵在場中。`,"沒被關的人邊往 D 內側邊集火。被關的人須等這格結算隊友破牢後才可移動。",jailed()?"mid":"d",jailed()?"wait":"free",["a","mid","d"],["free","wait","move"]),
 add("sup","已解牢・沖拳、分攤、中高壓","石牢已破。隊伍在 D 內側引沖拳；此格判沖拳處理後的分攤與取線。","ST 持低氣壓離團去 AD；其餘七人一起分攤。別走到外沿羽毛爆炸處。",r==="ST"?"nw":"d",r==="ST"?"line":"stack",["nw","d","mid","dodge"],["line","stack","wait","heal"]),
 add("sup","羽雨後靠中・究極讀條","全體大傷後神兵回中，開始讀「究極」。","ST 要在「究極」讀條前半開 TLB3，不等到最後一刻，也不是剛才的 MT 續開。其他人靠近上團減與盾，讓全員及時吃到保護。","mid",r==="ST"?"lb3":r==="MT"?"mit":heal()?"heal":"return",["mid","d","nw"],["lb3","mit","heal","return"]),
 add("boom","乙太波動擊退前","究極已結算、乙太波動要擊退。這格只選將要負責的落點方向。","ST 現在是 TLB1，不是 TLB3。其他人先準備自己的第一組紫球。",boom(),r==="ST"?"lb1":"hold",["ne","nw","se","sw"],["lb1","lb3","hold","take"]),
 add("boom","紫球第一站・第 1 顆","擊退後四組紫球逐漸靠在一起。準備在自己的區域觸碰第一顆。","兩顆互撞會滅團。MT 先 AB、ST BC、補與輸出合團 CD。坦先開個人減傷，這格只拆第一顆。",boom(),"orb1",["ne","nw","se","sw"],["orb1","orb2","doneOne"]),
 add("boom","紫球第一站・第 2 顆","剛拆了第一顆，同組還有第二顆。","同組兩顆都要觸碰引爆；只碰一顆就跑不算拆完。",boom(),"orb2",["ne","nw","se","sw"],["orb1","orb2","doneOne"]),
 add("boom","去剩下的一組之前","三組已各拆完兩顆。只剩 AD，MT 繼續處理，其他人合流。","MT 在 AB→AD 間確認血量、補盾和個人減傷，別空血硬接。AD 對應二運第一顆綠球，兩紫球離得較遠，留了一點時間。",r==="MT"?"ne":"mid",r==="MT"?"recover":"return",["ne","nw","se","sw","mid"],["recover","orb1","return"]),
 add("boom","AD 第 1 顆","MT 已補位往西北 AD；其他人留團。","AD 只交給 MT，其他人留團準備家長會。",r==="MT"?"nw":"mid",r==="MT"?"orb1":"hold",["ne","nw","mid"],["orb1","orb2","hold","doneOne"]),
 add("boom","AD 第 2 顆","MT 拆掉了 AD 第 1 顆，還有最後 1 顆。","完成 AD 的兩顆，才算四組全部處理。別提早衝離自己負責的那組。",r==="MT"?"nw":"mid",r==="MT"?"orb2":"hold",["ne","nw","mid"],["orb1","orb2","hold","doneOne"]),
 ];
 };
 const timeline=diagram();
 order.forEach((p,i)=>{
   const lead=`第 ${i+1} 隻：${names[p]}。首隻：${names[order[0]]}。`;
   if(p==="g"){
    timeline.push(add("final","風神・貼身圓",lead+"風神的貼身圓還在。","貼身圓還在就別急著進 A；等它結算。","an","hold",["an","a","north","three"],["hold","move","stack"]));
    timeline.push(add("final","風神・甜甜圈",lead+"貼身圓消失，外圈馬上來。","現在一起進內圈 A，讓炸彈在人群中分攤。","a","stack",["an","a","north","three"],["hold","move","stack"]));
    timeline.push(add("final","風神・羽雨",lead+"聽見羽雨叫聲。","落點鎖定才移到 2，否則跑到哪裡都可能把羽雨帶過去。","north","move",["an","a","north","three"],["hold","move","stack"]));
   }
   if(p==="f"){
    timeline.push(add("final","火神・地火起手",lead+"先把地火引在同一塊。","站 2 聚在一起，別替地火分散。","north","volley",["a","north","three","mid23"],["volley","move","sprint"]));
    timeline.push(add("final","火神・地火亮起",lead+"地火預兆已亮。","全團疾跑去 3，火神直衝和追加十字前不要落單。","three","sprint",["a","north","three","mid23"],["volley","move","sprint"]));
   }
   if(p==="t"){
    const start=order[0]==="g"?"three":"north";
    timeline.push(add("final","土神・第一輪地板",lead+"起點跟首隻有關。","風起手時剛從火神跑到 3；別反射性地跑到 2。",start,"volley",["north","three","mid23"],["volley","hold","move"]));
    timeline.push(add("final","土神・第二輪地板",lead+"第一輪已鎖，整隊一起換位。","移去 2 和 3 之間，集中落點才能把最後一輪帶回原地。","mid23","move",["north","three","mid23"],["volley","hold","move"]));
    timeline.push(add("final","土神・第三輪地板",lead+"第二輪已鎖，回土神的起點。","回原地分攤炸彈；別跟隊友走相反方向。",start,"stack",["north","three","mid23"],["volley","hold","stack"]));
   }
 });
 timeline.push(add("final","回北・最後輸出","三隻已結束，神兵回北、乙太上升。","趁還沒被拘束把傷害打完。此練習不模擬輸出量或狂暴。","north","finish",["north","three","mid"],["finish","hold","heal"]));
 return chapter==="all"?timeline:timeline.filter(x=>x.ch===chapter);
}
function initialize(){
 const settings=[
   {hot:"H1",jailed:"D3",ifritEast:true,order:["g","f","t"]},
   {hot:"H2",jailed:"H1",ifritEast:false,order:["f","g","t"]},
   {hot:"H2",jailed:"D1",ifritEast:true,order:["t","f","g"]}
 ];
 const sample=$("sample").value;
 scenario=sample==="random"?{hot:choose(["H1","H2"]),jailed:choose(range),ifritEast:choose([true,false]),order:choose(settings).order}:settings[Number(sample)];
 steps=takeSteps(); index=0; started=true; finished=false; errors=0; spot=null; work=null;
 $("attempts").replaceChildren(); $("result").textContent=""; render();
}
const ns="http://www.w3.org/2000/svg";
function svg(tag,attrs,text=""){
 const node=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(text)node.textContent=text;
 return node;
}
function draw(){
 arena.replaceChildren(svg("circle",{cx:260,cy:252,r:209,fill:"#252c36",stroke:"#a48858","stroke-width":2}),svg("circle",{cx:260,cy:252,r:152,fill:"none",stroke:"#685e48","stroke-dasharray":"6 8"}),svg("path",{d:"M 260 43 V 460 M 51 252 H 469",stroke:"#514b40",fill:"none"}));
 const step=steps[index];
 if(!started||finished){
  arena.append(svg("text",{x:260,y:248,fill:"#e6c278","text-anchor":"middle","font-weight":650},finished?"本段演練完成":"北 ↑"));
  return;
 }
 const pattern=step.title.includes("沖拳")?[[scenario.ifritEast?376:144,322,"火神","#efa396"],[scenario.ifritEast?144:376,322,"土神","#84dba7"]]:[];
 if(step.title==="火神衝線・土神第一段沖拳"){const x=scenario.ifritEast?334:186;arena.append(svg("path",{d:`M 260 252 L ${x} 49`,stroke:"#efa396","stroke-opacity":.55,"stroke-width":28,fill:"none"}));}
 const decor=step.ch==="ann"?[[260,151,"神兵","#eaa398"],[260,399,"風神","#95c4e4"],...pattern]:step.ch==="sup"?[[360,165,"神兵","#eaa398"],[150,155,"風神","#95c4e4"],[155,321,"土神","#a7d3a0"],[365,321,"火神","#eaa398"]]:[];
 for(const [x,y,label,fill] of decor)arena.append(svg("text",{x,y,fill,"text-anchor":"middle","font-size":14},label));
 for(const name of step.zones){
  const [x,y,label]=zones[name];
  const b=svg("g",{"data-zone":name,tabindex:"0",role:"button","aria-label":label,"aria-pressed":String(spot===name),class:`zone${hint&&name===step.where?" hint":""}${spot===name?" picked":""}`});
  const width=Math.max(48,label.length*15+14);
  b.append(svg("rect",{x:x-width/2,y:y-18,width,height:36,rx:8}),svg("text",{class:"arena-label",x,y:y+5,fill:"#f3ead6","text-anchor":"middle","font-size":15},label));
  b.addEventListener("click",()=>selectSpot(name));
  b.addEventListener("keydown",e=>{
   if(e.key==="Enter"){e.preventDefault(); selectSpot(name,true); return;}
   const v={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
   if(!v)return;
   e.preventDefault();
   const next=step.zones.filter(z=>z!==name).map(z=>{const [u,w]=zones[z];const dx=u-x,dy=w-y,dot=dx*v[0]+dy*v[1];return [z,dot,Math.hypot(dx,dy)/Math.max(.01,dot)]}).filter(z=>z[1]>0).sort((a,b)=>a[2]-b[2]||a[1]-b[1])[0];
   if(next)selectSpot(next[0],true);
  });
  arena.append(b);
 }
}
function selectSpot(zone,focus=false){spot=zone;draw();if(focus)arena.querySelector(`[data-zone="${zone}"]`)?.focus(); updatePick();}
function selectWork(act){work=act;const buttons=$("actions").querySelectorAll("button");buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.action===act)));updatePick();}
function updatePick(){$("pick").textContent=started&&!finished?`站位：${spot?zones[spot][2]:"未選"} ｜ 工作：${work?action[work]:"未選"}`:"";}
function render(){
 const step=steps[index];
 $("overlay").hidden=started;
 $("status").textContent=finished?"本段演練完成":started?`${index+1}／${steps.length}　${step.title}`:"準備就緒";
 $("cue").textContent=finished?"可換職能、選一段重練，或關提示再試。":started?step.cue:"在右欄選職能與練習段，按開始。";
 $("why").textContent=started&&!finished&&hint?`${step.why} 這格選：${zones[step.where][2]}｜${action[step.act]}。`:"";
 $("confirm").disabled=!started||finished;
 $("actions").replaceChildren();
 if(started&&!finished){
  // Sort the work choices independently of which answer is correct.
  const options=[...step.acts].sort((a,b)=>a.localeCompare(b)).slice(0,4);
  if(!options.includes(step.act))options[options.length-1]=step.act;
  options.forEach((act,i)=>{
   const b=document.createElement("button");b.type="button";b.dataset.action=act;b.setAttribute("aria-pressed",String(act===work));
   b.textContent=`${i+1}. ${action[act]}`;b.onclick=()=>selectWork(act);$("actions").append(b);
  });
 }
 draw();updatePick();
}
function confirm(){
 if(!started||finished)return;
 const cur=steps[index], result=$("result");
 if(!spot||!work){result.className="fail";result.textContent="先選站位和工作。";return;}
 if(spot!==cur.where||work!==cur.act){
  errors++;result.className="fail";
  result.textContent=(spot!==cur.where?"站位未通過。":"")+(work!==cur.act?"工作未通過。":"")+" "+cur.why;
  return;
 }
 const li=document.createElement("li");li.textContent=`${cur.title} ✓`;$("attempts").append(li);
 index++;spot=null;work=null;
 finished=index===steps.length;
 result.className="pass";result.textContent=finished?`通過 ${steps.length} 格，${errors} 次判定錯誤。`:`這格通過。${cur.why}`;
 render();
}
function setupPills(host,items,selected,onClick){
 const box=$(host);items.forEach(([value,label])=>{
  const b=document.createElement("button");b.type="button";b.dataset.value=value;
  b.textContent=label;b.setAttribute("aria-pressed",String(selected===value));
  b.onclick=()=>{onClick(value);[...box.children].forEach(n=>n.setAttribute("aria-pressed",String(n===b)));if(started)initialize();};
  box.append(b);
 });
}
setupPills("roles",roleNames.map(r=>[r,r]),role,v=>role=v);
setupPills("chapters",chapters,chapter,v=>chapter=v);
$("start").onclick=()=>{initialize();arena.querySelector("[data-zone]")?.focus();};
$("reset").onclick=initialize;
$("sample").onchange=()=>{if(started)initialize();};
$("hint").onclick=()=>{hint=!hint;$("hint").setAttribute("aria-pressed",String(hint));$("hint").textContent=`分鏡提示：${hint?"開":"關"}`;$("result").textContent="";render();};
$("confirm").onclick=confirm;
window.addEventListener("keydown",e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;
 if(e.key.toLowerCase()==="r"){e.preventDefault();initialize();}
 if(e.code==="Space"&&!e.target.closest("button")&&started&&!finished){e.preventDefault();confirm();}
 if(/^[1-4]$/.test(e.key)){const b=$("actions").children[Number(e.key)-1];if(b){e.preventDefault();b.click();}}
});
const THEME="ff14-raid-portal-theme";
function theme(value){if(value==="light"||value==="dark")document.documentElement.dataset.theme=value;}
try{theme(new URLSearchParams(location.search).get("theme")||localStorage.getItem(THEME));}catch{}
$("theme").onclick=()=>{const next=document.documentElement.dataset.theme==="dark"?"light":"dark";theme(next);try{localStorage.setItem(THEME,next);}catch{}};
window.addEventListener("storage",e=>{if(e.key===THEME)theme(e.newValue);});
window.addEventListener("message",e=>{if(e.source===window.parent&&e.origin===location.origin&&e.data?.type==="ff14-raid-portal-theme")theme(e.data.theme);});
render();

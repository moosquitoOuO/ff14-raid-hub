// Read-only teaching cues; replay never advances or changes the trial.
// Future hidden attacks and target assignments are not exposed in markers.
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const xy=p=>[p.x,p.y];
const clamp=(n)=>Math.max(0,Math.min(1,n));
const segment=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],k=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1));return distance(p,[a[0]+k*dx,a[1]+k*dy]);};
const inside=(p,s,pad=0)=>s.kind==="circle"?distance(p,[s.x,s.y])<=s.r+pad:s.kind==="line"?segment(p,[s.x1,s.y1],[s.x2,s.y2])<=s.width/2+pad:false;
function findSpot(s,want,seconds,extra=()=>true,require=[]){
 const here=xy(s.player);let chosen,cost=Infinity;
 for(let x=-84;x<=84;x+=2)for(let y=-84;y<=84;y+=2){
  const p=[x,y];
  if(Math.hypot(x,y)>s.radius-3||distance(p,here)>29*seconds-.4||s.activeDangers.some(d=>inside(p,d.shape,1))||!extra(p)||require.length&&!require.some(d=>inside(p,d,-2)))continue;
  const score=distance(p,want)+.08*distance(p,here);
  if(score<cost){chosen=p;cost=score;}
 }
 return chosen;
}
let lastRun="",lastTime=-1,spotCache=new Map();
const coach=(s)=>{
 if(s.status!=="running")return null;
 const run=s.role+"-"+s.chapter+"-"+s.seed;
 if(run!==lastRun||s.time<lastTime){spotCache.clear();lastRun=run;}
 lastTime=s.time;
 const t=s.time+({all:0,gaol:26,woken:61}[s.chapter]??0);
 const k=((s.seed>>>3)&3)*Math.PI/2,C=Math.round(Math.cos(k)),S=Math.round(Math.sin(k));
 const p=(x,y)=>[C*x-S*y,S*x+C*y],m=s.seed&1?-1:1;
 const dead=["ST","D1","D2","D3"].includes(s.role),g=["D4","H1","H2"].indexOf(s.role),mt=s.role==="MT";
 const rock=p(m*19,55),barrels=[p(0,-38),p(0,-2),p(m*17,31)],side=p(m*62,4),group=p(-53,29),placement=barrels[g]??side;
 const hint=(id,title,text,mark,r=3)=>({id,title,text,...(mark?{marker:{x:mark[0],y:mark[1],r}}:{})});
 const evade=(want,end,extra,require)=>{const key=end; if(!spotCache.has(key))spotCache.set(key,findSpot(s,want,end-t,extra,require));return spotCache.get(key);};
 const past=()=>s.activeZones.filter(z=>z.shape.kind==="line").map(z=>z.shape);
 const oldLane=(id,end,want)=>{
  const here=xy(s.player);let target,best=Infinity;
  for(const q of past())for(let i=51;i<=119;i++){
   const candidate=[q.x1+(q.x2-q.x1)*i/151,q.y1+(q.y2-q.y1)*i/151];
   const d=distance(candidate,here);
   if(d>29*(end-t)-.4||Math.hypot(...candidate)>s.radius-4||s.activeDangers.some(z=>inside(candidate,z.shape,1)))continue;
   if(d<best){target=candidate;best=d;}
  }
  return hint(id,"回到第一波","第二波沒有預兆，回到剛才判定過的紅線中央，避免靠線邊。",target);
 };
 if(t<5.2)return hint("drop","遠離落地點","泰坦在中央落地，先到外圈減少距離衰減傷害。",p(0,76));
 if(t<8)return hint("light","落地後回位",s.role==="D4"?"撿起火神覺醒碎片，再回隊伍。":mt?"主坦回到王正面，準備承受死刑。":"回到王背後，讓 D4 拾取火神碎片。",s.role==="D4"?p(1,17):mt?p(0,-21):p(0,21));
 if(t<10.65)return hint("position","坦克分位","主坦到王正面，其餘隊員到王背後躲順劈。",mt?p(0,-21):p(0,21));
 if(t<13.6)return mt?hint("guard","使用減傷","按 2 減傷，留在正面承受左勾拳與山崩。",p(0,-21)):null;
 if(t<15.6)return hint("stack1","集中大地重壓","四人的腳下會被鎖定，集合讓橙圈集中。",p(0,23));
 if(t<17.6)return hint("weight1","離開橙圈","落點已鎖定；所有人躲開第一輪大地重壓。",evade(p(-29,47),17.6));
 if(t<19.5)return hint("stack2","第二輪集合","再次集合，使四個橙圈重疊，犧牲組才能一起倒地。",p(-18,32));
 if(t<22)return dead?hint("sacrifice","犧牲組","本打法刻意讓 ST、D1、D2、D3 倒地，留在第二輪大地重壓橙圈。",s.activeDangers.filter(d=>d.shape.kind==="circle").map(d=>xy(d.shape)).sort((a,b)=>distance(a,xy(s.player))-distance(b,xy(s.player)))[0]):hint("weight2","存活組","第二輪只有犧牲組倒地；存活組離開所有橙圈。",evade(p(-24,52),22));
 if(dead&&t>=22&&t<49.12)return hint("awaitRaise","等待連爆","現在保持倒地。石牢連爆後才按 E 接受復活。");
 if(t<26)return hint("jump1","第一次跳躍","遠離泰坦新的落地點，減少距離衰減傷害。",p(0,49));
 if(t<28.31)return hint("rocks","觀察落石","接近王身位圈箭頭，等五顆落石顯示後找外排缺口。",p(0,-34));
 if(t<31.56)return hint("gap","缺口與擊退","在王身位圈箭頭稍偏缺口側，擊退才會落在空隙。",p(m*3.9,-38),1.5);
 if(t<32.25)return null;
 if(t<34.25)return hint("bait","擊退後立即斜引","同側斜前跑，避免最後一顆落石；三位石牢角色同時準備各自落點。",p(m*48,22));
 if(t<37.37){
  const here=xy(s.player);
  return hint("fan1","第一波衝拳已鎖",mt?"朝側邊讓出石牢連線，先繞開紅線與補落石。":"朝自己石牢的位置移動，先繞開紅線與補落石；按 3 提供分配好的復活。",evade(placement,37.35,q=>segment(rock,here,q)>29));
 }
 if(t<40.25)return hint("place","三連石牢落點",mt?"讓出石牢連線並留在外側，之後引導第二波衝拳。":g===0?"D4 在近標放牢，泥才能覆蓋泰坦腳下。":g===1?"H1 在中央 1 標放牢，把近牢與遠牢連起來。":"H2 在遠標靠缺口一側，讓末顆落石炸到你的石牢。",placement,2);
 if(t<43.1)return null;
 if(t<49.1){
  if(!mt)return null;
  const gaols=s.units.filter(u=>/^gaol[0-2]$/.test(u.id)).map(xy);
  return hint("fan2","第二波與連爆","留在同側外圍，避開衝拳，避開三座石牢與末顆落石的連爆範圍。",evade(p(m*60,28),47.55,q=>m*(q[0]*C+q[1]*S)>=43&&distance(q,rock)>29&&gaols.every(x=>distance(q,x)>39)));
 }
 if(t<55.1){
  if(dead&&s.player.locked)return hint("raise","接受復活","按 E 起身；有短暫保護，迅速離開泥地。");
  // Same outer bypass used by the phase's MT NPC. Do not cut through sludge.
  const mark=mt&&m>0?t<50.85?p(55,55):t<52.65?p(0,77):t<54.3?p(-53,55):group:group;
  const id=mt&&m>0?("regroup"+(t<50.85?0:t<52.65?1:t<54.3?2:3)):"regroup";
  return hint(id,"連爆後集合","繞開紫泥，面向王看左側集合；泥留給泰坦疊覺醒。",mark,6);
 }
 if(t<61)return hint("tumult","八連踩集合","八次全體傷害，留在隊伍身邊接受治療。",group,10);
 if(t<62)return hint("wakeStack","覺醒後集合","再次集中腳下大地重壓，橙圈鎖定後才跑。",group);
 if(t<63.55)return hint("wakeWeight1","第一輪大地重壓","躲開橙圈，為下一輪留下移動空間。",evade(p(m*44,8),63.55));
 if(t<64.15)return null;
 if(t<65.65)return hint("wakeWeight2","第二輪大地重壓","再次躲開新鎖定的腳下橙圈。",evade(p(m*33,25),65.65));
 if(t<66)return null;
 if(t<69)return hint("wake1","覺醒衝拳第一波","躲開看得到的紅線，記住它們的位置。",evade(p(m*41,16),69));
 if(t<71)return oldLane("wake2",71,p(m*41,16));
 if(t<73)return null;
 if(t<77)return hint("jump2","第二次跳躍","泰坦跳往側邊，離開新的落地點，不要追王。",p(-53,16));
 if(t<79)return null;
 if(t<82)return hint("single","單補石牢","被點名的補師靠近大隊，讓隊友打破石牢。",p(-43,16),8);
 if(t<84.5){
  const u=s.units.find(u=>u.id==="single");
  return u&&s.role.startsWith("D")?hint("break","攻擊石牢","靠近石牢按 1 兩次，救出補師後躲衝拳。",xy(u),12):null;
 }
 if(t<87.5)return s.player.locked?null:hint("singleFan","覺醒衝拳第一波","躲開第一波紅線；不要留在剛才的石牢旁。",evade(p(-43,16),87.5));
 if(t<89.5)return oldLane("singleFan2",89.5,p(-43,16));
 if(t<92.65){
  const target=t<91.4?"MT":"ST";
  return s.role===target?hint("guard"+target,"山崩輪替","按 2 減傷；此輪是你的坦克死刑。"):null;
 }
 const per=i=>{const a=-.86+(mt?-1:1)*i*.66;return p(75*Math.sin(a),-75*Math.cos(a));};
 if(t<96)return hint("kartStart","外圈集合","全隊先在外圈集中第一輪重量，避免中央落石。",per(0));
 if(t<98)return hint("kart1","外圈分流",mt?"主坦逆時針走外圈，別讓自己的橙圈蓋住大隊。":"大隊順時針走外圈，別切過中央落石。",per(1));
 if(t<98.1)return null;
 if(t<100.1)return hint("kart2","第二輪外圈跑","新橙圈已鎖，繼續沿相同方向走，不要回頭。",per(2));
 if(t<100.2)return null;
 if(t<101.1)return hint("kart3","第三輪外圈跑","仍沿原方向走；注意下一次覺醒衝拳。",per(3));
 if(t<104.1)return hint("kartFan","外圈與衝拳重疊","同時避開橙圈和第一波紅線，保持離中央落石。",evade(per(3),Math.min(104.1,t<103.5?103.5:104.1)));
 if(t<106.1)return oldLane("kartFan2",106.1,per(3));
 if(t>=108&&s.role==="D1")return hint("titanLight","拾取泰坦碎片","泰坦擊倒後，D1 走入覺醒光柱。",p(0,-62),7);
 return null;
};
export default coach;

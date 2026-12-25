// Continuous rehearsal for the New Minto endgame. All dimensions are drill-space.
const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const C=(x,y,r)=>({kind:'circle',x,y,r}), R=(x,y,inner,r=180)=>({kind:'ring',x,y,inner,r});
const L=(x1,y1,x2,y2,width)=>({kind:'line',x1,y1,x2,y2,width});
const in3=new Set(['MT','ST','D1']);
const N=[0,-90], MID=[0,0], W=[-28,-46], E=[27,-46], S=[0,68], G=[25,-37], G2=[31,-40], GREEN1_AFTER=[0,-58], D3_ISOLATE=[-10,3];
const WEST_WAIT=[-58,-36], D3_ARC1=[63,17], D3_ARC2=[64,-67];
const A=[0,-36], AN=[0,-53], M2=[0,-92], M3=[65,-63];
const mix=([ax,ay],[bx,by],f)=>[ax+(bx-ax)*f,ay+(by-ay)*f];
const color=r=>r.startsWith('H')?'#68dcad':r.startsWith('D')?'#ff9c92':'#88b9fb';
export default {
 staticWaymarks:true,
 title:'究極武器後半｜新 Minto',
 description:'從爆擊 3111 到家長會連續實跑。隊友會自行處理分工；判定是本站示意範圍，不等於遊戲伺服器快照。',
 chapters:[{id:'all',label:'後半全段'},{id:'ann',label:'二運・爆擊'},{id:'sup',label:'三運・亂擊'},{id:'boom',label:'乙太波動・紫球'},{id:'final',label:'家長會'}],
 build({role,chapter='all',seed,api}) {
  const healer=role.startsWith('H'), T=role==='MT'||role==='ST';
  const hotRole=((seed>>>2)&1)?'H1':'H2', hot=role===hotRole;
  const east=((seed>>>1)&1)===0, side=east?1:-1;
  const orb3Route=(seed>>>10)%3;
  const jailRole=roles[2+((seed>>>4)%6)], jailed=role===jailRole;
  const order=[['g','f','t'],['f','g','t'],['t','f','g']][(seed>>>8)%3];
  const spawn=chapter==='ann'||chapter==='all'?W:chapter==='sup'?(role==='MT'?[18,26]:role==='ST'?[-29,-28]:MID):chapter==='boom'?[0,0]:M2;
  const p={...Object.fromEntries(roles.map((r,i)=>[r,{x:spawn[0]+Math.cos(i)*4,y:spawn[1]+Math.sin(i)*4,goal:spawn}]))};
  for(const r of roles)if(r!==role)api.unit('bot-'+r,{x:p[r].x,y:p[r].y,label:r,color:color(r),radius:2.4});
  const bots=(w,pos,targets=roles)=>{for(const r of targets)if(r!==role)p[r].goal=typeof pos==='function'?pos(r):pos};
  let offset=0,mode=''; const greens=[],pairs=[],flags={};
  const at=(t,fn)=>api.at(offset+t,fn);
  const cue=(t,message)=>at(t,w=>w.cue(message));
  const rule=(t,label,test)=>api.check(offset+t,label,test);
  const hazard=(start,end,shape,label,opts={})=>api.danger({start:offset+start,end:offset+end,shape,label,...opts});
  const unit=(w,id,x,y,label,color='#ffc486',radius=6)=>w.unit(id,{x,y,label,color,radius});
  const remove=(w,...ids)=>ids.forEach(id=>w.remove(id));
  const near=(w,[x,y],r)=>w.distance(x,y)<=r;
  const guarded=(w,full,protectedDamage,label)=>w.hurt(w.has('guard')||w.has('shield')?protectedDamage:full,label);
  const partyCount=(x,y,r)=>roles.filter(q=>q!==role&&Math.hypot(p[q].x-x,p[q].y-y)<=r).length;
  const snap=(key,t,lead,r,label,fixed=null,params={})=>{
   at(t,w=>{const loc=fixed||[w.player.x,w.player.y];flags[key]=loc});
   hazard(t,t+lead,w=>C(...(flags[key]||[w.player.x,w.player.y]),r),label,params);
  };
  const feather=(key,t,lead,move,label='羽雨',params={})=>{
   at(t,w=>{w.sound();w.cue('羽雨叫聲：落點已鎖，立刻移位。','羽雨叫聲');if(move)bots(w,move)});
   snap(key,t,lead,10,label,null,params);
  };
  const setLine=(w,id,x,y,target)=>unit(w,id,x,y,target,'#c6a1ff',4);
  const orb=(w,i,x,y,tx,ty,deadline)=>{
   greens.push({i,x,y,tx,ty,deadline,done:false});
   unit(w,'green'+i,x,y,'綠'+i,'#69f497',4.1);
  };
  const sections=chapter==='all'?['ann','sup','boom','final']:[chapter];
  for(const section of sections){
   if(section==='ann'){
    // New Minto TC D3 firsthand route: W → E → W, stack before splitting
    // for the final Weight bait and branches. Bait
    // locks and subsequent damage are separate (training-clock approximation).
    at(0,w=>{mode='ann';unit(w,'boss',0,-53,'神兵');unit(w,'garuda',0,86,'風神','#82e7db');bots(w,W);if(role==='D3')w.buff('低氣壓',45);w.cue('爆擊之究極幻想');});
    cue(1.9,'第一輪重量出現。');
    snap('a1',1.9,1.65,15,'第一輪重量');
    at(1.9,w=>bots(w,E));
    at(4.25,w=>{bots(w,W);w.cue('第二輪重量、風神外環。')});
    snap('a2',4.25,1.9,14,'第二輪重量');
    hazard(4.95,6.15,R(0,-47,50),'第一個風神甜甜圈');
    rule(5.95,'火球分攤沒跟上隊伍',w=>partyCount(w.player.x,w.player.y,20)===7);
    snap('a3',6.15,3.8,14,'第三輪重量');
    at(6.15,w=>{bots(w,r=>r==='D3'?D3_ISOLATE:in3.has(r)?G:WEST_WAIT);w.cue('火球分攤已結算，第三輪重量鎖在原地。');});
    at(7.9,w=>{w.unit('line1',{x:0,y:86,tetherTo:'D3',visible:false,color:'#78dc78'});orb(w,1,G[0],G[1],G[0],G[1],w.t+5.3);w.cue('第一條中高壓與綠①出現。');});
    // The first Mesohigh impact precedes the third Weight impact (cactbot).
    rule(9.05,'D3 沒帶開第一條中高壓',w=>role==='D3'?(near(w,D3_ISOLATE,21)&&partyCount(w.player.x,w.player.y,17)===0):w.distance(p.D3.x,p.D3.y)>17);
    at(9.05,w=>{remove(w,'line1');bots(w,D3_ARC1,['D3']);if(role==='D3'){guarded(w,32,15,'中高壓');w.buff('低氣壓',0);w.note('低氣壓已解除');w.cue('第一條中高壓已結算。');}});
    at(11.4,w=>bots(w,D3_ARC2,['D3']));
    rule(13.15,'要等羽雨才由王西去北 2',w=>role==='D3'||in3.has(role)||near(w,WEST_WAIT,24));
    feather('a-feather',13.4,1.6,r=>r===hotRole?S:r==='MT'?G2:N);
    at(9.95,w=>{if(hot)w.buff('熱風',24.55);w.note(hotRole+' 中灼熱。');});
    at(14.4,w=>orb(w,2,G[0],G[1],G2[0],G2[1],w.t+4.9));
    at(18.1,w=>{if(!hot&&w.player.y<-42)w.heal(23);});
    const safeNorth=[-side*28,-77], safeSouth=[side*31,71], innerNorth=[-side*27,-48], innerSouth=[side*29,47];
    at(18.3,w=>{unit(w,'ifrit',side*65,54,'火神','#fa785f');unit(w,'titan',-side*58,54,'泰坦','#ebbc68');bots(w,r=>r===hotRole?safeSouth:safeNorth);w.cue('火神直衝、泰坦第一段：讀地上的線。熱風補朝火神那一側躲。','火神、泰坦現身。');});
    hazard(18.3,21.0,L(side*65,54,side*65,-90,19),'火神第一下直衝');
    hazard(18.6,21.4,L(-side*58,54,side*24,-100,23),'第一段沖拳');
    hazard(18.6,21.4,L(-side*58,54,-side*57,-95,17),'第一段外側沖拳');
    hazard(21.4,23.0,L(-side*58,54,side*22,-100,22),'不可見的第二段沖拳',{hidden:true});
    hazard(21.4,23.0,L(-side*58,54,-side*65,-95,15),'不可見的第二段沖拳',{hidden:true});
    hazard(21.1,23.3,L(-95,0,95,0,17),'火神追加十字');
    hazard(21.1,23.3,L(0,-95,0,95,15),'火神追加十字');
    at(23.1,w=>{orb(w,3,side*52,-35,-side*[24,18,38][orb3Route],[-56,-39,-61][orb3Route],w.t+5.4);bots(w,r=>r===hotRole?innerSouth:innerNorth);w.cue('綠③已在移動。MT 看軌跡攔；風神甜甜圈將結算，兩組都往各自那一側內收。','綠③出現。');});
    hazard(23.35,26.35,R(0,0,67),'第二個風神甜甜圈');
    at(26.65,w=>{orb(w,4,-side*46,-42,-side*26,-62,w.t+5.0);setLine(w,'line2',side*26,47,'中高壓');w.cue('綠④、第二條中高壓：只有熱風補留南拿線，先準備盾。','綠④、第二條中高壓。');});
    rule(29.6,'熱風補未在南側獨接第二線',w=>!hot||(w.player.y>33&&partyCount(w.player.x,w.player.y,26)===0));
    at(29.6,w=>{remove(w,'line2');if(hot)guarded(w,51,18,'中高壓');});
    at(31.0,w=>{if(role==='MT'&&Math.hypot(w.player.x-p[hotRole==='H1'?'H2':'H1'].x,w.player.y-p[hotRole==='H1'?'H2':'H1'].y)<44)w.heal(26);});
    at(31.4,w=>{w.cue('魔導全體傷後先等羽雨。熱風還在，南補不要往北。','魔導全體傷害。');guarded(w,hot?55:30,hot?25:13,'魔導全體傷害');});
    feather('a-feather2',32.35,1.4,r=>r===hotRole?[side*24,60]:[-side*31,-61]);
    rule(34.2,'灼熱未消就回團',w=>!hot||w.player.y>=26);
    at(34.5,w=>{if(hot)w.buff('熱風',0);remove(w,'ifrit','titan','garuda');bots(w,MID);unit(w,'boss',0,0,'神兵');w.heal(22);w.cue('熱風消失。回到王內圈，先躲間場外環。','熱風消失。');});
    hazard(35.1,38.0,R(0,0,57),'間場風神甜甜圈');
    at(38.4,w=>{bots(w,r=>r==='ST'?[49,0]:[4,2]);w.cue('二仇誘導雷射：ST 離團開個人減傷。','誘導射線');});
    at(41.15,w=>{if(role==='ST'){if(partyCount(w.player.x,w.player.y,24))w.fail('二仇雷射炸到隊友');else guarded(w,104,34,'二仇誘導雷射')}else if(Math.hypot(w.player.x-p.ST.x,w.player.y-p.ST.y)<24)w.hurt(100,'誤站二仇雷射');});
    at(41.8,w=>{w.heal(26);bots(w,MID)});
    offset+=45;
   }
   if(section==='sup'){
    const positions=r=>r==='MT'?[17,26]:r==='ST'?[-28,-25]:[0,0];
    at(0,w=>{mode='sup';flags.lb3=0;flags.lbEnd=0;flags.jailHP=0;flags.rockOpen=false;flags.stUlt=0;
     unit(w,'boss',61,-61,'神兵');unit(w,'garuda',-57,-57,'風神');unit(w,'titan',-53,53,'泰坦');unit(w,'ifrit',56,56,'火神');bots(w,positions);w.cue('亂擊：MT 偏南、ST 偏西北，其餘靠中央 ★。','亂擊之究極幻想');});
    rule(3.5,'沒有就位：風槍需要雙坦擋在團隊前',w=>near(w,positions(role),T?22:19));
    at(4.0,w=>{flags.lbWindow=1;flags.sl1=[w.player.x,w.player.y];w.cue('第一輪地火預兆：MT 現在開第一個坦 LB3（3）。','第一輪地火預兆。');});
    hazard(4.0,6.0,w=>C(...(flags.sl1||[w.player.x,w.player.y]),19),'第一輪地火',{damage:0,onHit:w=>guarded(w,74,19,'第一輪地火')});
    rule(5.9,'第一次坦 LB3 沒有覆蓋第一輪地火',w=>role!=='MT'||flags.lb3===1);
    at(6.9,w=>{w.cue(jailRole+' 被石牢關住，還未可攻擊。');flags.jailHP=3;const j=jailed?w.player:p[jailRole];flags.rock=[j.x,j.y];if(jailed)w.player.locked=true;unit(w,'rock',j.x,j.y,'石牢','#d8ab74',5);});
    at(8.9,w=>{flags.lbWindow=2;w.cue('第一次 LB 增益即將結束：MT 接第二個坦 LB3（3）。','');});
    rule(11.1,'第二個坦 LB3 沒有接上',w=>role!=='MT'||flags.lb3===2);
    for(const [t,label] of [[8,'第二輪地火'],[11.8,'風槍與地火'],[13.4,'羽雨前傷害']])at(t,w=>{
     const lb=role==='MT'?flags.lbEnd>w.t:true;w.hurt(lb?(w.has('guard')||w.has('shield')?10:17):75,label);
    });
    feather('sfirst',13.9,1.8,()=>[-2,-36],'羽雨',jailed?{damage:0,onHit:w=>{w.hurt(17,'被關期間以團坦 LB 承受羽雨');}}:{});
    at(15.1,w=>{flags.rockOpen=true;flags.rockOpened=w.t;w.cue('石牢可被打（1）：未被關的隊友沿 A 走向 D 內側，路過時轉火。','石牢可被攻擊。');});
    at(16.3,w=>bots(w,[-36,0]));
    hazard(14.5,17.75,L(61,-61,-65,69,14),'東北神兵直線雷射');
    rule(18.9,'石牢沒有及時打破',w=>flags.jailHP===0);
    // Minto's source diagram baits the first fan at D, steps west,
    // then returns into its spent lane for the invisible awakened follow-up.
    const supD=[-36,0], supAD=[-38,-38], source=[-72,72], dodge=[-61,0];
    const fan=(angle,width)=>L(...source,source[0]+190*Math.cos(angle),source[1]+190*Math.sin(angle),width);
    const theta=Math.atan2(supD[1]-source[1],supD[0]-source[0]);
    at(19.0,w=>{bots(w,dodge);w.cue('泰坦第一段沖拳');});
    for(const a of [-.69,0,.69])hazard(19.0,21.4,fan(theta+a,26),'泰坦第一段沖拳');
    at(21.401,w=>{bots(w,r=>r==='ST'?supAD:supD);w.cue('泰坦第一段沖拳');});
    for(const a of [-1.04,-.345,.345,1.04])hazard(21.4,22.9,fan(theta+a,22),'泰坦追加沖拳',{hidden:true});
    at(21.55,w=>setLine(w,'supLine',...supAD,'中高壓'));
    rule(24.0,'ST 要在 AD 拉開中高壓；其餘留 D 內側分攤',w=>role==='ST'?(near(w,supAD,17)&&partyCount(w.player.x,w.player.y,19)===0):partyCount(w.player.x,w.player.y,21)>=4);
    at(24.05,w=>remove(w,'supLine'));
    feather('slast',24.6,1.55,r=>r==='ST'?[-61,-38]:[-65,0]);
    at(26.16,w=>bots(w,MID));
    at(27.6,w=>{w.heal(28);unit(w,'boss',0,0,'神兵');remove(w,'ifrit','titan','garuda');flags.ultimaWindow=true;w.cue('究極開始讀條：ST 在前半開坦 LB3（3）；其餘靠中。','究極開始讀條。');});
    at(29.7,w=>flags.ultimaWindow=false);
    rule(31.25,'究極：ST 沒有在讀條前半提供坦 LB3，或有人離隊太遠',w=>(role!=='ST'||flags.stUlt)&&(near(w,MID,47)));
    at(31.3,w=>w.heal(65));
    offset+=34;
   }
   if(section==='boom'){
    // From the 3111 New Minto frame: NW pair ~12s, other pairs ~4s.
    // Seconds after spawn remain source-derived; positions/HP are drill scale.
    const centers={AB:[43,-44],AD:[-39,-40],BC:[43,43],CD:[-43,39]};
    const inv=Math.SQRT1_2,axes={AB:[inv,inv],AD:[inv,-inv],BC:[inv,-inv],CD:[inv,inv]};
    const teams={AB:['MT'],AD:['MT'],BC:['ST'],CD:roles.filter(r=>r!=='MT'&&r!=='ST')};
    const mine=role==='MT'?['AB','AD']:role==='ST'?['BC']:['CD'];
    at(0,w=>{mode='boom';flags.purpleLB=false;flags.purpleAB=false;flags.purpleHealReady=false;unit(w,'boss',0,0,'神兵');bots(w,r=>r==='MT'?[19,-18]:r==='ST'?[20,17]:[-18,18]);w.cue('乙太波動');});
    rule(3.9,'ST 沒有在乙太波動擊退前開坦 LB1',w=>role!=='ST'||flags.purpleLB);
    at(4,w=>{
     w.knockback(0,0,24);
     // Each teammate is physically pushed as well, rather than teleporting
     // toward an orb after the selected player has already been knocked back.
     for(const r of roles){if(r===role)continue;const q=p[r],d=Math.hypot(q.x,q.y)||1;q.x+=24*q.x/d;q.y+=24*q.y/d;q.goal=[q.x,q.y];w.unit('bot-'+r,{x:q.x,y:q.y});}
     w.cue('乙太波動已結算。');
    });
    at(4.8,w=>{for(const [name,[x,y]] of Object.entries(centers)){
     const duration=name==='AD'?12:4, axis=axes[name], separation=name==='AD'?30:12;
     const pair={name,x,y,start:w.t,duration,axis,separation,resolved:false,team:teams[name],assigned:mine.includes(name)};
     pairs.push(pair);
     for(const j of [0,1])w.unit('purple'+name+j,{x:x+axis[0]*(j?separation:-separation),y:y+axis[1]*(j?separation:-separation),label:'紫球',color:'#df9bff',radius:4.2,...(j===0?{tetherUnit:'purple'+name+1}:{})});
    }
    bots(w,r=>centers[r==='MT'?'AB':r==='ST'?'BC':'CD']);w.cue('紫球出現。');});
    at(22.9,w=>{w.heal(52);bots(w,M2);w.cue('紫球結束，跟團準備下一隻蠻神。','紫球已消失。');});
    offset+=26;
   }
   if(section==='final'){
    const names={g:'風神',f:'火神',t:'泰坦'};
    // Three distinct Viscous Aetheroplasm targets are assigned together,
    // with different expirations. Match original New Minto lesson ordering;
    // the rounded cactbot Titan entry places Aetheroplasm slightly earlier,
    // so exact drill times are not asserted as server timings.
    const bombRoles=[roles[seed%8],roles[(seed+3)%8],roles[(seed+6)%8]];
    const partyDamage=(w,r,label)=>{
     const q=r===role?w.player:p[r];
     const joined=w.distance(q.x,q.y)<=24&&partyCount(q.x,q.y,24)>=4;
     if(!joined){w.fail('家長會分攤沒有跟上隊伍');return;}
     guarded(w,24,11,label);
    };
    at(0,w=>{mode='final';flags.dps=0;flags.finalBuff=0;unit(w,'boss',0,-53,'神兵','#ffd0a2',8);bots(w,M2);
     if(bombRoles.includes(role)){const i=bombRoles.indexOf(role);w.buff('乙太炸彈',1+15*i+({g:6.1,f:7.4,t:10.6}[order[i]]));}
     w.cue('乙太炸彈：'+bombRoles.join(' / '));});
    order.forEach((what,i)=>{
     const t=1+15*i, bombRole=bombRoles[i];
     const partyPos=what==='g'?AN:what==='t'&&order[0]==='g'?M3:M2;
     at(t,w=>{bots(w,partyPos);if(what!=='t')unit(w,'primal',0,0,names[what],what==='g'?'#82e7db':'#ff856d');
      if(what==='f'){unit(w,'ifritEast',93,0,'火神','#ff856d');unit(w,'ifritSouth',0,93,'火神','#ff856d');}
      if(what!=='t')w.cue(names[what]+'出現');});
     const burst=(when)=>at(t+when,w=>{if(role===bombRole)w.buff('乙太炸彈',0);partyDamage(w,bombRole,'乙太炸彈 '+bombRole);});
     const raid=(when,label)=>at(t+when,w=>{guarded(w,33,14,label);w.heal(30)});
     if(what==='g'){
      hazard(t+1.5,t+4.8,C(0,0,40),'風神鋼鐵');
      at(t+4.8,w=>{bots(w,A);w.cue('風神鋼鐵');});
      burst(6.1);
      hazard(t+4.8,t+7.1,R(0,0,41),'風神外圈',{hidden:true});
      raid(8.7,'風神全體傷');
      feather('fg'+i,t+10.0,1.6,()=>M2);
     }else if(what==='f'){
      snap('ff'+i,t+3.5,3.1,19,'火神地火');
      at(t+3.5,w=>{bots(w,M3);w.cue('火神地火');});
      // Two cardinal clones, central cross-shaped charge coverage;
      // the native tell is the clones, not predictive lanes.
      hazard(t+5.0,t+6.6,L(0,99,0,-99,96),'火神衝鋒',{hidden:true});
      hazard(t+5.0,t+6.6,L(-99,0,99,0,96),'火神衝鋒',{hidden:true});
      burst(7.4);
      raid(11.1,'火神全體傷');
     }else{
      const between=mix(M2,M3,.5);
      snap('ft'+i,t+3,2,12,'第一輪重量');
      at(t+3,w=>{bots(w,between);w.cue('第一輪重量');});
      at(t+3.7,w=>unit(w,'primal',0,0,names[what],'#ffd079'));
      snap('ftb'+i,t+5.55,2,12,'第二輪重量');
      at(t+5.55,w=>{bots(w,partyPos);w.cue('第二輪重量');});
      snap('ftc'+i,t+8.3,2,13,'第三輪重量');
      at(t+8.3,w=>{bots(w,between);w.cue('第三輪重量');});
      burst(10.6);
      raid(11.7,'泰坦全體傷');
     }
     at(t+12.6,w=>{remove(w,'primal','ifritEast','ifritSouth');});
    });
    at(46.3,w=>{unit(w,'boss',0,-58,'神兵','#ffd0a2',8);bots(w,[0,-39]);flags.enrage=true;w.cue('神兵回到北方。進攻擊距離按 1 輸出，在後半狂暴前收掉。','神兵回到北方。');});
    rule(56,'狂暴：未在時間內輸出',w=>flags.dps>=(healer?2:3));
    offset+=57;
   }
  }
  const finishRock=w=>{flags.jailHP=0;flags.rockOpen=false;remove(w,'rock');if(jailed)w.player.locked=false;w.note('石牢被打破。');};
  api.onAction((w,action)=>{
   if(action==='guard'&&w.use('guard',5)){
    w.buff('guard',3.2);
    if(healer){w.heal(24);w.buff('shield',5);}
   }
   if(action==='utility'&&!w.player.locked){
    if(mode==='sup'&&role==='MT'&&flags.lbWindow>flags.lb3){
     flags.lb3=flags.lbWindow;flags.lbEnd=w.t+7.2;w.buff('shield',7.2);w.note('坦克 LB3 生效。');return;
    }
    if(mode==='sup'&&role==='ST'&&flags.ultimaWindow){
     flags.stUlt=true;w.buff('guard',6);w.note('坦克 LB3 已覆蓋究極。');return;
    }
    if(mode==='boom'&&role==='ST'&&pairs.length===0&&!flags.purpleLB&&w.use('lb1',24)){
     flags.purpleLB=true;w.buff('guard',5);w.note('坦克 LB1 生效。');return;
    }
    if(!T&&w.use('utility',10)){w.buff('shield',5);w.heal(healer?28:7);}
   }
   if(action==='hit'&&!w.player.locked){
    if(mode==='sup'&&flags.rockOpen&&near(w,flags.rock,36)&&w.use('hit',.72)){
     flags.jailHP--;if(flags.jailHP===0)finishRock(w);return;
    }
    if(mode==='final'&&flags.enrage&&near(w,[0,-58],29)&&w.use('hit',.85))flags.dps++;
   }
  });
  api.onTick((w,dt)=>{
   for(let i=0;i<roles.length;i++){
    const r=roles[i];if(r===role)continue;const bot=p[r],x=bot.goal[0]+Math.cos(i)*4,y=bot.goal[1]+Math.sin(i)*4;
    if(mode==='sup'&&r===jailRole&&flags.jailHP>0)continue;
    const d=Math.hypot(x-bot.x,y-bot.y), step=Math.min(1,dt*(mode==='ann'&&r==='D3'&&w.t>=9.05&&w.t<18.3?43:30)/Math.max(.001,d));bot.x+=(x-bot.x)*step;bot.y+=(y-bot.y)*step;
    w.unit('bot-'+r,{x:bot.x,y:bot.y,label:r,color:color(r),radius:2.4});
   }
   if(mode==='sup'&&flags.rockOpen){
    if(jailed&&flags.jailHP>0){
     if(flags.autoRock===undefined)flags.autoRock=w.t+2.1;
     if(w.t>=flags.autoRock)finishRock(w);
    }else if(flags.jailHP===3&&w.t>flags.rockOpened+1.3){
     // The two other DPS hit independently. Your attack still matters.
     flags.jailHP--;
    }else if(flags.jailHP===2&&w.t>flags.rockOpened+2.15)flags.jailHP--;
   }
   if(mode==='ann'){
    if(hot&&flags.aFeatherTime!==undefined&&w.t>flags.aFeatherTime+3&&w.t<34.5&&w.player.y<18){w.fail('熱風帶進大隊');return;}
    for(const o of greens){
     if(o.done)continue;
     if(o.i===2&&!flags.aFeatherTime)flags.aFeatherTime=w.t;
     const d=Math.hypot(o.tx-o.x,o.ty-o.y),speed=o.i===3?13:o.i===1?0:o.i===2?8:5.8;
     if(d>.025){const n=Math.min(1,dt*speed/d);o.x+=(o.tx-o.x)*n;o.y+=(o.ty-o.y)*n;}
     w.unit('green'+o.i,{x:o.x,y:o.y,label:'綠'+o.i,color:'#69f497',radius:4.1});
     const playerNear=w.distance(o.x,o.y)<8.7, mine=o.i===1?in3.has(role):role==='MT';
     if(playerNear&&!mine){w.fail('碰到不是自己負責的綠球 '+o.i);return;}
     // The first two orb explosion areas are much larger than their
     // contact triggers (north-up New Minto source frames, approximate).
     const blast=o.i<=2?42:13, botHits=partyCount(o.x,o.y,blast);
     const enough=o.i===1?botHits===(mine?2:3):botHits===(mine?0:1);
     const botMayHit=!mine&&w.t>o.deadline-2.15&&(o.i<=2?enough:true);
     if((mine&&playerNear&&enough)||botMayHit){
      if(!mine&&o.i<=2&&w.distance(o.x,o.y)<=blast){w.fail('綠球爆炸波及非分工者 '+o.i);return;}
      o.done=true;remove(w,'green'+o.i);if(o.i===1)bots(w,GREEN1_AFTER,[...in3]);if(o.i===2)bots(w,N,['MT']);if(mine){
       guarded(w,o.i===1?30:38,14,'綠球 '+o.i);
       if(o.i===4)w.cue('綠④已接，MT 往北回；兩組仍要保持距離。','綠④已結算。');
      }
     }else if(w.t>o.deadline){w.fail('綠球 '+o.i+' 未按 3111 攔住，或隊友太近');return;}
    }
   }
   if(mode==='boom')for(const pair of pairs){
    if(pair.resolved)continue;
    const t=w.t-pair.start;
    // At convergence, the wipe resolves before a last-moment body contact.
    if(t>=pair.duration){w.fail(pair.name+' 紫球未處理；兩球已匯合');return;}
    const radius=pair.separation*(1-t/pair.duration);
    const points=[-1,1].map(dir=>[pair.x+dir*pair.axis[0]*radius,pair.y+dir*pair.axis[1]*radius]);
    points.forEach(([x,y],j)=>w.unit('purple'+pair.name+j,{x,y}));
    const playerContact=points.find(([x,y])=>w.distance(x,y)<7.6);
    if(playerContact&&!pair.assigned){w.fail('撞錯紫球分組／順序：'+pair.name);return;}
    // Selected role must perform the assigned contact. Other sectors can be
    // resolved only by an actual occupying bot in their assigned team.
    const npcContact=!pair.assigned&&points.find(([x,y])=>pair.team.some(r=>Math.hypot(p[r].x-x,p[r].y-y)<7.6));
    const contact=playerContact||npcContact;
    if(!contact)continue;
    const [x,y]=contact;
    if(pair.name==='AD'&&(!flags.purpleAB||!flags.purpleHealReady)){w.fail('必須完成 AB 並補血後才接 AD');return;}
    const teamNear=pair.team.every(r=>r===role?w.distance(x,y)<=24:Math.hypot(p[r].x-x,p[r].y-y)<=24);
    if(!teamNear){if(playerContact){w.fail('紫球分攤組未集合：'+pair.name);return;}continue;}
    if(!pair.assigned&&w.distance(x,y)<=24){w.fail('紫球爆炸波及非分工者：'+pair.name);return;}
    const wrongBot=roles.some(r=>r!==role&&!pair.team.includes(r)&&Math.hypot(p[r].x-x,p[r].y-y)<=24);
    if(wrongBot){if(playerContact){w.fail('紫球爆炸波及非分工者：'+pair.name);return;}continue;}
    // One collision resolves the sector and removes both tethered bodies.
    pair.resolved=true;remove(w,'purple'+pair.name+0,'purple'+pair.name+1);
    if(playerContact)guarded(w,T?43:25,T?18:11,'紫球 '+pair.name);
    if(pair.name==='AB'){
     flags.purpleAB=true;
     api.at(w.t+.85,q=>{flags.purpleHealReady=true;if(role==='MT'){q.heal(48);q.note('AB 已拆完，補血後移往 AD。','生命回復。');}bots(q,[ -39,-40 ],['MT']);});
    }
   }

  });
  return{duration:offset,spawn,actions:{hit:'攻擊／破石牢',guard:healer?'護盾／回復':'個人減傷',utility:T?'限時坦 LB':'團減／補盾'}};
 }
};

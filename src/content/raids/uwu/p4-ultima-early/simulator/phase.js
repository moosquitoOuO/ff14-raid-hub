const roles=['MT','ST','H1','H2','D1','D2','D3','D4'];
const tint={MT:'#73abff',ST:'#73abff',H1:'#7ce3ae',H2:'#7ce3ae',D1:'#fca185',D2:'#fca185',D3:'#fca185',D4:'#fca185'};
const center=[0,0];
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const circle=([x,y],r)=>({kind:'circle',x,y,r});
const ring=([x,y],inner,r)=>({kind:'ring',x,y,inner,r});
const line=([x1,y1],[x2,y2],width)=>({kind:'line',x1,y1,x2,y2,width});
const diagSafe=[34,-34], diagSecond=[24,-47];
const patternData=[
 {garuda:[-15,11],titan:[-88,-17],ifrit:[69,66],ultima:[65,-64],
  first:[11,-91], second:[-9,-91], inward:[-6,-51],
  fire1:[[[-28,-108],[104,24],25], [[-106,-26],[25,106],25]],
  earth1:[[[-106,-13],[106,-13],30]],
  earth2:[[[-108,0],[88,-71],29], [[-108,0],[91,61],30]]},
 {garuda:[12,11],titan:[89,15],ifrit:[-65,63],ultima:[60,-60],
  first:[-91,-4], second:[-91,8], inward:[-51,6],
  fire1:[[[-106,103],[103,-106],28]],
  earth1:[[[-107,12],[107,12],18], [[95,14],[-31,-104],33], [[95,14],[13,107],31]],
  earth2:[[[-110,-23],[108,61],38], [[-110,87],[108,2],36]]}
];
const chapters=[
 {id:'all',label:'完整流程',description:'四連極限爆發 → 神兵開場 → 追擊 → 一運後'},
 {id:'lb',label:'轉場：四連極限爆發',description:'做自己職位的工作；限時排出法、補、近、坦四段接力。'},
 {id:'opening',label:'神兵開場：掛彈及二仇',description:'雙坦建立仇恨並各自離隊，依判定對象處理雷射與爆彈。'},
 {id:'predation',label:'一運：追擊十字無視',description:'兩種配置、每種四個方位。第一拍全閃，第二拍帶減傷吃十字。'},
 {id:'post',label:'1.5 運：地火、雙地裂、換坦',description:'兩人誘導、東北切線，原主坦帶彈單吃並復位。'}
];
export default {
 staticWaymarks:true,
 title:'究極武器前段｜新 Minto',
 description:'按開始後全程照時間跑。其他七職由隊友模型補位；相對走位、點名、觸及範圍與順序會實際判定，不重現遊戲伺服器判定框、精確秒數或技能循環。',
 chapters,
 build({role,chapter,seed,api}) {
  const enabled=id=>chapter==='all'||chapter===id;
  let tail=0;
  const plans=[];
  for(const [id,span] of [['lb',30],['opening',22],['predation',21],['post',46]]) if(enabled(id)){plans.push([id,tail]);tail+=span}
  const isTank=role==='MT'||role==='ST', isHeal=role[0]==='H';
  const bots=roles.filter(r=>r!==role);
  const homes=Object.fromEntries(roles.map((r,i)=>[r,[((i%3)-1)*5, 6+Math.floor(i/3)*4]]));
  const targets={...homes};
  const pick=patternData[(seed>>>2)&1];
  const rotate=([x,y])=>{for(let i=0;i<(seed&3);i++) [x,y]=[-y,x];return [x,y]};
  const bossId='ultima';
  const player=w=>[w.player.x,w.player.y];
  const coord=(w,r)=>r===role?player(w):[w.units.get(r)?.x??targets[r][0],w.units.get(r)?.y??targets[r][1]];
  const moveBots=(dest,radii=1)=>{bots.forEach((r,i)=>{const k=i*Math.PI*2/bots.length;targets[r]=[dest[0]+Math.cos(k)*radii,dest[1]+Math.sin(k)*radii]})};
  const place=(w,id,[x,y],label,color,radius=5)=>w.unit(id,{x,y,label,color,radius,visible:true});
  const health=(w,amount,label)=>w.hurt(amount*(w.has('減傷')?.48:1),label);
  const got=(w,id)=>Boolean(w.state[id]);
  const groupNear=(w,p,r)=>bots.filter(x=>length(coord(w,x),p)<=r).length;
  const pooled=(w,target,r)=>roles.filter(x=>x!==target&&length(coord(w,x),coord(w,target))<=r);
  const killTargets=(w)=>{for(const id of ['garuda','titan','ifrit',bossId,'laha']) w.remove(id)};
  const exact=(at,label,test)=>api.check(at,label,test);
  const event=(at,fn)=>api.at(at,fn);
  const danger=(start,end,shape,label,opts={})=>api.danger({start,end,shape,label,...opts});
  bots.forEach(r=>api.unit(r,{x:homes[r][0],y:homes[r][1],label:r,color:tint[r],radius:3.1}));
  api.onTick((w,dt)=>{
   for(const r of bots){
    const u=w.units.get(r); if(!u)continue;
    const [x,y]=targets[r], dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);
    const v=Math.min(d,32*dt);
    if(v>.001)w.unit(r,{x:u.x+dx*v/d,y:u.y+dy*v/d});
   }
   if(w.state.follow){
    const b=w.units.get(bossId); if(!b)return;
    const p=coord(w,w.state.aggro||'MT'), dx=p[0]-b.x,dy=p[1]-b.y, d=Math.hypot(dx,dy);
    const s=Math.min(Math.max(0,d-10),13*dt);
    if(s>.001)w.unit(bossId,{x:b.x+dx*s/d,y:b.y+dy*s/d});
   }
  });
  api.onAction((w,action)=>{
   if(action==='guard'&&w.use('guard',5)){
    w.buff('減傷',4.5);
    if(isHeal || role==='D3'||isTank)w.buff('團減',4.5);
    w.note(isHeal?'護盾已生效':'減傷已生效');
   }
   if(action==='hit'&&w.use('hit',.5)){
    if(w.state.bits){for(const bit of w.state.bits){if(bit.hp>0&&w.distance(...bit.p)<=17){bit.hp--;if(!bit.hp)w.remove(bit.id);break}}}
    if(w.state.laha && w.distance(0,0)<=21){w.state.laha=Math.max(0,w.state.laha-1);if(!w.state.laha)w.remove('laha')}
   }
   if(action==='utility'){
    const s=w.state;
    if(isHeal&&w.use('utility',3.5)){w.heal(46);return}
    if(!isTank||!s.window||!w.use('utility',.55))return;
    if(s.window==='open'){
     s.aggro='MT';s.off='ST';s.openAssigned=true;w.note(role==='MT'?'主坦一仇已建立':'副坦二仇已建立');
    }else if(s.window==='swap'&&s.bomb){
     if(role==='ST'&&s.aggro==='MT'){s.aggro='ST';s.off='MT';w.note('爆彈已掛；ST 接一仇')}
     if(role==='MT'&&s.aggro==='ST'){w.note('保持二仇，射線與爆彈未結算。','二仇。')}
    }else if(s.window==='confirm'&&role==='ST'){
     s.aggro='ST';s.off='MT';w.note('挑釁已生效，但爆彈還沒掛在原 MT。');
    }else if(s.window==='bombPending'&&role==='MT'){
     s.aggro='MT';s.off='ST';w.note('爆彈還沒炸，過早重置仇恨。','仇恨已變更。');
    }else if(s.window==='restore'&&role==='MT'){
     s.aggro='MT';s.off='ST';w.note('兩道已結算；恰好接回主坦仇恨');
    }else if(s.window==='restore'&&role==='ST'){
     w.note('現在讓 MT 接回一仇。','');
    }else w.note('爆彈還沒確認，現在不交換仇恨。','仇恨未變。');
   }
   if(action==='interact'&&w.state.lb&&w.state.lb.role===role&&w.state.lbGauge>=3){
    const lb=w.state.lb;
    if(lb.id==='caster'&&w.distance(0,0)>26){w.note('放在六座浮游砲中心附近。');return}
    if(lb.id==='melee'&&w.distance(0,0)>22){w.note('靠近拉哈布雷亞才打得到。');return}
    if(lb.id==='healer'&&w.state.down){w.note('先等自身行動恢復。');return}
    lb.cast(w);
   }
  });
  for(const [id,t] of plans){
   if(id==='lb'){
    const bits=Array.from({length:6},(_,i)=>{const a=Math.PI*2*i/6;return {id:'bit'+i,p:[Math.cos(a)*46,Math.sin(a)*46],hp:3}});
    const charge=(w,cost=3,refund=true)=>{w.state.lbGauge-=cost;if(refund)w.state.lbGauge+=cost;w.state.lb=null};
    const open=(at,who,id,cast)=>{
     event(t+at,w=>{w.state.lb={role:who,id,cast}});
     if(role!==who)event(t+at+1.35,w=>{if(w.state.lbGauge>=3&&w.state.lb?.id===id)cast(w)});
    };
    event(t,w=>{w.state.lbGauge=3;w.cue('泰坦已倒下。距離衰減標記在四周，先回中央。','泰坦倒下。');moveBots(center,6)});
    const corners=[[68,68],[-68,68],[-68,-68],[68,-68]];
    for(const pt of corners)danger(t+0.8,t+4.8,circle(pt,52),'浮游砲落地：離外側衰減標記遠一點');
    event(t+4.9,w=>{
     w.state.bits=bits; for(const b of bits)place(w,b.id,b.p,'砲','#c6aff8',4);
     w.cue('六座浮游砲落地；D4 在中央附近以 E 放法系 LB3。','六座浮游砲落地。');
    });
    open(4.9,'D4','caster',w=>{
     for(const b of bits){ b.hp=Math.max(0,b.hp-2);if(!b.hp)w.remove(b.id)}
     charge(w);w.state.bitsLB=true;w.note('法系 LB3 命中六座浮游砲。覺醒效果重新填滿極限槽。');
    });
    event(t+9.1,w=>{if(got(w,'bitsLB'))for(const b of bits){b.hp=0;w.remove(b.id)}});
    exact(t+10,'未及時在中央用法系 LB3 清浮游砲',w=>w.state.bitsLB&&bits.every(b=>!b.hp));
    event(t+10.1,w=>{w.player.hp=1;w.player.locked=true;w.state.down=true;w.cue('全隊剩 1 HP、帶即死倒數；等待行動恢復。','全隊剩 1 HP、帶即死倒數。');});
    event(t+12.3,w=>{w.player.locked=false;w.state.down=false;w.cue('行動恢復。H2 立刻以 E 使用補師 LB3。','行動恢復。');});
    open(12.4,'H2','healer',w=>{charge(w);w.state.doomGone=true;w.heal(100);w.note('補師 LB3 解掉即死，極限槽回滿。')});
    exact(t+16.4,'補師未在即死倒數前使用 LB3',w=>got(w,'doomGone'));
    event(t+16.5,w=>{w.state.laha=6;place(w,'laha',center,'拉','#bb9bec',8);w.cue('拉哈布雷亞現身。D1 靠近後按 E 釋放近戰 LB3。','拉哈布雷亞現身。');});
    open(16.5,'D1','melee',w=>{charge(w);w.state.meleeLB=true;w.state.laha=Math.max(0,w.state.laha-5);if(!w.state.laha)w.remove('laha');w.note('近戰 LB3 命中，剩下的血交給隊友補刀。','近戰 LB3 命中。')});
    event(t+21.9,w=>{if(w.state.meleeLB){w.state.laha=0;w.remove('laha')}});
    exact(t+22.8,'拉哈布雷亞讀完滅團技：未完成近戰 LB3 接力',w=>w.state.meleeLB&&!w.state.laha);
    event(t+22.9,w=>{place(w,bossId,center,'王','#89d5ff',11);w.cue('究極讀條。首棒坦克為 MT：按 E 放坦克 LB3。','究極讀條。');});
    open(22.9,'MT','tank',w=>{charge(w,3,false);w.buff('坦克 LB3',8);w.note('坦克 LB3 生效。')});
    exact(t+27.9,'第一次究極：未被坦克 LB3 覆蓋',w=>w.has('坦克 LB3'));
    event(t+28,w=>{health(w,35,'第一次究極');w.cue('究極已結算；本體即將可選取。','究極已結算。')});
   }
   if(id==='opening'){
    event(t,w=>{
     killTargets(w);place(w,bossId,center,'王','#89d5ff',11);moveBots([0,18],5);
     w.state.window='open';w.state.aggro='MT';w.state.off='ST';w.state.openAssigned=!isTank;
     w.cue('本體可攻擊，魔導火光將至。雙坦以 3 建立各自的仇恨，補師盾與團補。','神兵可攻擊。');
    });
    event(t+4.4,w=>{health(w,42,'魔導火光');});
    event(t+5.2,w=>{w.heal(47);});
    exact(t+5.5,'雙坦尚未建立一、二仇',w=>got(w,'openAssigned'));
    event(t+5.6,w=>{
     w.state.window='earlyBomb';
     targets.MT=[-34,-12];targets.ST=[37,-11];
     w.cue('吸附彈即將掛在一仇；主坦與隊伍分開，副坦去另一側等二仇射線。','吸附式爆彈');
    });
    api.zone({start:t+5.6,end:t+9.8,shape:w=>circle(coord(w,'MT'),17),color:'#b65b35',label:'掛彈範圍'});
    api.zone({start:t+10.4,end:t+13.2,shape:w=>circle(coord(w,'ST'),20),color:'#b65b35',label:'二仇雷射'});
    api.zone({start:t+13.28,end:t+17.6,shape:w=>circle(coord(w,'MT'),22),color:'#b65b35',label:'爆彈範圍'});
    exact(t+9.8,'吸附式爆彈掛到隊友：一仇附近沒清空',w=>pooled(w,'MT',17).length===0);
    event(t+9.9,w=>{if(role==='MT')w.buff('吸附式爆彈',8.5);w.cue('主坦爆彈已掛。接著二仇射線；受擊坦提前開減傷。','主坦爆彈已掛。');});
    exact(t+13.2,'二仇誘導射線波及隊友',w=>pooled(w,'ST',20).length===0);
    event(t+13.25,w=>{if(role==='ST'){if(!w.has('減傷'))w.fail('誘導射線：副坦沒有減傷');else health(w,70,'誘導射線');}w.cue('二仇射線完成；主坦爆彈稍後才炸，輪到主坦減傷。','誘導射線已結算。');});
    exact(t+17.6,'爆彈爆炸時一仇仍靠近隊友',w=>pooled(w,'MT',22).length===0);
    event(t+17.65,w=>{if(role==='MT'){if(!w.has('減傷'))w.fail('吸附式爆彈未覆蓋重減傷');else health(w,80,'吸附式爆彈');}w.state.window='';moveBots([0,6],5);w.cue('雙坦傷害已結算，回中央準備追擊。','吸附式爆彈已結算。');});
   }
   if(id==='predation'){
    const p1=rotate(pick.first),p2=rotate(pick.second),inner=rotate(pick.inward);
    const garuda=rotate(pick.garuda),boss=rotate(pick.ultima);
    const keyed=[['garuda',garuda,'風','#7ce3ae'],['titan',rotate(pick.titan),'土','#ffe293'],['ifrit',rotate(pick.ifrit),'火','#ffad95'],[bossId,boss,'王','#89d5ff']];
    const crossX=line([-105,0],[105,0],33),crossY=line([0,-105],[0,105],33);
    event(t,w=>{w.heal(100);killTargets(w);w.cue('追擊之究極幻想。隊伍在中央，留意風神和泰坦現身。','追擊之究極幻想');moveBots(center,5);w.state.crossHit=false;});
    event(t+2,w=>{for(const [id,p,l,c] of keyed)place(w,id,p,l,c,id==='garuda'?5:8);moveBots(p1,1.5);w.cue('先找風神斜對面的兩個正點，跟團選避開泰坦的那一處；第一拍直衝和地裂全閃。','三蠻神與神兵現身。');});
    for(const [a,b,wd] of pick.earth1)danger(t+4.9,t+7.1,line(rotate(a),rotate(b),wd),'泰坦第一拍地裂');
    for(const [a,b,wd] of pick.fire1)danger(t+4.9,t+7.1,line(rotate(a),rotate(b),wd),'火神第一拍直衝，不能硬吃');
    danger(t+4.9,t+7.1,circle(garuda,48),'風神第一拍鋼鐵');
    event(t+7.13,w=>{moveBots(p2,2);w.cue('第一拍已過。避開泰坦補刀及神兵近身圈；貼正點；MT、H2、D3 分配盾與團減（按 2）。隊伍一起接十字。','第一拍已結算。');});
    for(const [a,b,wd] of pick.earth2)danger(t+7.2,t+9.9,line(rotate(a),rotate(b),wd),'泰坦第二拍覺醒地裂',{hidden:true});
    danger(t+7.2,t+9.9,circle(boss,62),'神兵近身圈',{hidden:true});
    danger(t+7.2,t+9.9,ring(garuda,15,98),'風神第二拍大月環',{hidden:true});
    for(const shape of [crossX,crossY])danger(t+7.2,t+9.9,shape,'火神覺醒十字',{hidden:true,damage:0,onHit:w=>{
     if(w.state.crossHit)return;w.state.crossHit=true;
     if(groupNear(w,player(w),29)<3){w.fail('火神十字：離隊太遠，吃不到已排定的團盾與團減');return;}
     const required=role==='MT'||role==='H2'||role==='D3';
     if(required&&!w.has('團減')){w.fail('火神十字：輪到你的預排盾／團減沒有生效');return;}
     w.hurt(54,'火神十字在全隊護盾及團減下結算'); w.note('十字硬吃成功；用剩餘空間躲地裂和神兵圈。','火神十字已結算。');
    }});
    exact(t+9.92,'本練習採十字無視；未與隊伍接到覺醒十字',w=>got(w,'crossHit'));
    event(t+10.4,w=>{killTargets(w);w.heal(36);w.cue('敵人消失。與團隊留在原地，等羽雨叫聲鎖落點。','敵人消失。');});
    exact(t+13.0,'羽雨鎖定前已離團，落點會散在下一段路上',w=>groupNear(w,player(w),25)>=4);
    event(t+13.03,w=>{w.state.predRain=player(w);w.sound();moveBots(inner,4);w.cue('鳥叫，現在動！別站在羽雨鎖定的位置。','羽雨叫聲');});
    danger(t+13.03,t+14.18,w=>circle(w.state.predRain??p2,13),'追擊羽雨');
    event(t+16.4,w=>{moveBots([0,6],5);w.cue('羽雨結束，回場中；遠隔準備下一段地火。','羽雨結算。');});
   }
   if(id==='post'){
    const mtTank=role==='MT',offTank=role==='ST';
    const baitTracks={D3:[[-38,59],[-57,44],[-72,24],[-79,2]],D4:[[38,59],[57,44],[72,24],[79,2]]};
    const fire=[0,-78];
    event(t,w=>{
     w.heal(100);w.state.window='';w.state.bomb=false;w.state.aggro='MT';w.state.off='ST';
     place(w,'ifrit',fire,'火','#ffad95',8);place(w,bossId,[12,-17],'王','#89d5ff',9);
     moveBots([0,-9],7);targets.D3=baitTracks.D3[0];targets.D4=baitTracks.D4[0];
     w.cue('北面火神準備四輪地火：D3／D4 到南邊外側；其他人留中偏北，別搶最遠。','火神現身。');
    });
    for(let i=0;i<4;i++){
     const at=t+4.9+i*2.48, key='eruption'+i;
     event(at,w=>{
      const rank=roles.map(r=>[r,coord(w,r)]).sort((a,b)=>length(b[1],fire)-length(a[1],fire));
      w.state[key]=rank.slice(0,2);
      if(i<3){targets.D3=baitTracks.D3[i+1];targets.D4=baitTracks.D4[i+1];}
      else {moveBots([16,-24],7);targets.MT=[20,-28];}
      if(i===0)w.cue('四輪地火鎖定最遠兩人，看到前兆就沿外側繼續走。','地火預兆');
     });
     exact(at+.03,'地火誘導錯人：最遠兩名應該是 D3、D4',w=>w.state[key].every(([r])=>r==='D3'||r==='D4'));
     for(let j=0;j<2;j++){
      danger(at,at+1.58,w=>circle(w.state[key]?.[j]?.[1]??[0,0],14),'地火爆炸');
      exact(at+1.59,'地火炸到隊友：誘導點太靠近人群',w=>bots.every(r=>r==='D3'||r==='D4'||length(coord(w,r),w.state[key][j][1])>13));
     }
    }
    event(t+14.4,w=>{w.remove('ifrit');w.state.follow=true;w.cue('四輪地火已過，炎獄之鎖前收隊。MT 把神兵帶至中心稍偏東北。','地火已結算。');});
    event(t+18.1,w=>{
     const b=w.units.get(bossId), inNE=b&&b.x>=5&&b.y<=-4;
     if(!inNE&&mtTank){w.fail('神兵沒有帶到中央偏東北，泰坦落點與隊伍站位被打亂。');return}
     w.state.follow=false;
     place(w,bossId,[26,-27],'王','#89d5ff',9);place(w,'titan',[-67,65],'土','#ffe293',9);
     moveBots(diagSafe,2.3); w.cue('外圍火圈亮起、落石將到，先進東北凹位內側。','外圍火圈出現。');
    });
    danger(t+18.1,t+21.0,ring(center,59,105),'外環火圈');
    danger(t+19.7,t+21.0,circle([-10,11],35),'中央落石');
    const slide1a=line([-73,73],[96,-27],23), slide1b=line([35,-68],[-86,57],18);
    const slide2=line([-70,72],[92,-92],19);
    danger(t+21.1,t+24.2,slide1a,'泰坦第一拍地裂');
    danger(t+21.1,t+24.2,slide1b,'神兵第一拍地裂（不會再補）');
    event(t+21.1,w=>w.cue('兩道地裂一起亮：先站在線外的東北凹位。','兩道地裂預兆。'));
    event(t+24.22,w=>{moveBots(diagSecond,3);w.cue('第一拍落地了，往場地線左側切入剛打完的跡地；只有泰坦會補第二拍。','第一拍已結算。');});
    danger(t+24.24,t+25.95,slide2,'泰坦第二拍覺醒地裂',{hidden:true});
    event(t+26.0,w=>{w.remove('titan');moveBots([0,-6],6);targets.MT=[40,18];targets.ST=[0,-13];w.state.window='confirm';w.cue('多段團傷開始。掛彈還沒落在 MT，ST 先不要挑釁。','多段團傷開始。');});
    for(let i=0;i<7;i++)event(t+26.4+i*.68,w=>{health(w,8,'多段團傷');if(!isHeal&&i%2)w.heal(13);});
    api.zone({start:t+26.0,end:t+29.0,shape:w=>circle(coord(w,'MT'),17),color:'#b65b35',label:'掛彈範圍'});
    api.zone({start:t+29.2,end:t+33.0,shape:w=>circle(coord(w,w.state.off||'ST'),20),color:'#b65b35',label:'二仇雷射'});
    api.zone({start:t+33.1,end:t+35.7,shape:w=>circle(coord(w,'MT'),21),color:'#b65b35',label:'爆彈範圍'});
    exact(t+29.0,'掛彈瞬間 MT 太接近隊伍',w=>w.state.aggro==='MT'&&pooled(w,'MT',17).length===0);
    event(t+29.1,w=>{
     w.state.bomb=true;if(mtTank)w.buff('吸附式爆彈',6.63);w.state.window='swap';w.cue('已確認 MT 掛彈。ST 現在挑釁，原 MT 成為二仇並離隊等兩道結算。','主坦爆彈已掛。');
     if(!offTank){w.state.aggro='ST';w.state.off='MT';}
    });
    exact(t+32.7,'誘導射線前副坦沒有接走一仇',w=>w.state.aggro==='ST'&&w.state.off==='MT');
    exact(t+33.0,'二仇雷射炸到團隊：原 MT 應在外停好',w=>pooled(w,'MT',20).length===0);
    event(t+33.05,w=>{
     w.state.window='bombPending';
     if(mtTank){if(!w.has('減傷'))w.fail('原 MT 沒有在二仇雷射前先準備預排無敵／重減傷');else health(w,62,'誘導射線');}
     w.cue('二仇雷射已過，原 MT 爆彈還沒炸，先不換回。','誘導射線已結算。');
    });
    exact(t+35.7,'原 MT 的爆彈未結算：別過早換回，也別靠近隊伍',w=>w.state.aggro==='ST'&&pooled(w,'MT',21).length===0);
    event(t+35.72,w=>{
     if(mtTank){if(!w.has('減傷'))w.fail('引爆前原 MT 沒有有效減傷，別提早收掉');else health(w,65,'吸附式爆彈');}
     w.state.bomb=false;w.state.window='restore';if(!mtTank){w.state.aggro='MT';w.state.off='ST';}
     moveBots([3,-2],5); w.cue('雷射與爆彈都已結算。MT 現在接回一仇，其他人準備兩次羽雨。','雷射與爆彈已結算。');
    });
    exact(t+38.7,'第二運前要恢復 MT 一仇、ST 二仇',w=>w.state.aggro==='MT'&&w.state.off==='ST');
    for(let i=0;i<2;i++){
     const start=t+39.1+i*2.5, key='fall'+i;
     event(start,w=>{w.sound();w.state[key]=player(w); w.cue('鳥叫：羽雨已鎖落點，跟團離開。','羽雨叫聲');moveBots(i?[0,4]:[17,-1],4)});
     danger(start,start+1.06,w=>circle(w.state[key]??center,13),'連續羽雨');
    }
    event(t+44.5,w=>{w.state.window='';w.cue('爆擊之究極幻想開始；一運及 1.5 運已完成。','爆擊之究極幻想');});
   }
  }
  return {duration:tail,spawn:chapter==='post'?(role==='D3'?[-28,33]:role==='D4'?[28,33]:[0,-6]):[0,5],
    actions:{hit:enabled('lb')?'攻擊（靠近機關）':false,guard:chapter==='lb'?false:'減傷／盾',utility:chapter==='lb'||chapter==='predation'?false:isTank?'仇恨技能':isHeal?'治療':false,interact:enabled('lb')&&['D4','H2','D1','MT'].includes(role)?'使用你的 LB3':false}};
 }
};

// The coach only reads the canonical snapshot; it never moves an actor,
// uses an action, or changes a hazard. Coordinates mirror phase.js.
const HEALERS=['H1','H2'];
const DPS=['D1','D2','D3','D4'];
const BAIT=['D3','D4'];
const mod=n=>(n%8+8)%8;
const heading=(i,r)=>[Math.sin(i*Math.PI/4)*r,-Math.cos(i*Math.PI/4)*r];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const lengths={entry:20,nails:39,awake:26,dash:21.4,tail:32};
const sections=Object.entries(lengths);
const stageAt=(chapter,time)=>{
  if(chapter!=='all')return [chapter,time];
  let start=0;
  for(const [id,duration] of sections){if(time<start+duration-1e-6)return [id,time-start];start+=duration;}
  return ['tail',lengths.tail];
};
function lesson(section,id,title,text,goal,r=5){
  return {id:section+'-'+id,title,text,...(goal?{marker:{x:goal[0],y:goal[1],r}}:{})};
}
export default function coach(s){
  if(!s||s.status!=='running')return null;
  const role=s.role,raw=s.seed>>>0,start=(raw>>>5)%8;
  const lanes=[5,2,7,0].map(o=>mod(start+o));
  const diagonal=start%2?start:mod(start-1);
  const blueIndex=(raw>>>11)%4;
  const entry=((raw>>>2)%4)*2,entrySafe=mod(entry+((raw&2)?2:6));
  const nailHot=HEALERS[(raw>>>9)&1],firstHot=HEALERS[(raw>>>13)&1],secondHot=HEALERS.find(x=>x!==firstHot);
  const chained=DPS[(raw>>>16)%4],nailIndex=DPS.indexOf(role),baitIndex=BAIT.indexOf(role);
  const nails=lanes.map((lane,i)=>heading(lane,i<2?68:57));
  const [section,t]=stageAt(s.chapter,s.time);
  const show=(id,title,text,goal,r)=>lesson(section,id,title,text,goal,r);
  if(section==='entry'){
    const party=heading(entry+4,17),tank=heading(entry,29);
    if(t<5.35)return show('gap','入場：辨認真缺口','火神衝鋒的終點是假缺口：即使地面沒有炎柱，也會被直衝命中。另一個缺口在衝鋒軸的左或右側，疾跑過去，留到炎柱爆炸為止。',heading(entrySafe,80),17);
    if(t<7)return show('return','炎柱已結算','等直衝與炎柱都判定後，才回王附近；接地獄火焰及擊退。',heading(entry+4,12));
    if(t<8.2)return show('burst','全體攻擊與擊退',role==='ST'?'靠王附近接團傷，保持 HP。防護留給稍後三連焚燬。':'靠王附近，可按 2 防護／防擊退，補師用 3 回血補盾。被擊退後不要留在外圈。',party);
    if(t<10.8)return show('position','第一輪三連焚燬',role==='ST'?'副坦把王正面帶離人群，站在指定方向；稍後用職能技能建立仇恨、開防護。':'除了副坦，全員留在王背面，不要被正面扇形波及。',role==='ST'?tank:party);
    if(t<12.8&&role==='ST')return show('aggro','ST：建立仇恨','按 3 挑釁／接仇，保持王正面遠離隊友。',tank);
    if(t<15.2&&role==='ST')return show('guard','ST：三連死刑','現在按 2 開防護，使三次焚燬都被覆蓋；保持站位，不過人群。',tank);
    if(t>=15.2)return show('swap','第三下已結算',role==='MT'?'按 3 接回仇恨，ST 留二仇。':'主坦接回仇恨；在王附近集合，為四柱與地火預留走位。',role==='ST'?party:party);
    return show('position','第一輪三連焚燬','王正面由副坦承接，其他人避開正前扇形。',party);
  }
  if(section==='nails'){
    if(t<17.2){
      if(baitIndex>=0){
        const dir=baitIndex===0?1:-1,near=lanes[baitIndex],far=near+2*dir;
        const points=[[near-dir*.38,72],[near+dir*.35,72],[far-dir*.40,66],[far+dir*.18,66],[far+dir*.24,28]];
        const starts=[0,4.81,7.61,12.11,15.01];
        const i=starts.findLastIndex(a=>t>=a);
        const titles=['近柱：第一圈鎖定前','近柱：第二圈鎖定前','遠柱：第三圈鎖定前','遠柱：第四圈鎖定前','四圈完成：撤回內側'];
        const texts=[
          '站在所屬外側近柱前方，成為離王最遠的兩人之一。圈鎖定才前進；前兩圈都須覆蓋近柱，但中心位置不同。',
          '第一圈已鎖定，沿外側同一方向前進到第二個位置。舊圈留在身後，不能回踩原地。',
          '近柱完成兩圈，繼續沿同側向遠柱前進。第三圈覆蓋遠柱，不折返、不穿過另一個誘導位。',
          '第三圈已鎖定，立即繼續向前，讓第四圈也覆蓋遠柱。保持移動避開第三圈，不能等到爆炸才跑。',
          '第四圈已鎖定，從自己這側向內撤離，不踩身後地火。四柱各吃兩次後才可以拆柱。',
        ];
        return show('bait'+i,titles[i],texts[i],heading(...points[i]));
      }
      if(role===nailHot)return show('heat','熱風補：寬邊外側','熱風會反覆擊退周圍隊友，必須遠離大團及引導位；注意自己 HP，按 3 治療。',heading(start+4,86),7);
      return show('stay','不搶遠隔地火',role==='ST'||role===chained?'貼王保留 D3／D4 為最遠兩人。炎獄之鎖連接 ST 與隨機 DPS，能靠近就靠近，但不要破壞地火誘導。':'留在王附近，不能搶最遠地火，也不能靠近熱風補。四柱各吃兩次後才依序拆柱。',[0,0],9);
    }
    if(t<36){
      if(nailIndex>=0){
        const target=s.units.find(u=>u.id==='nail'+nailIndex);
        if(target){
          const from=20+nailIndex*4.2;
          if(t<from-1.4)return show('prep','拆柱：靠近自己的柱','四柱都必須已養成。先靠近自己負責的火柱，依 D1、D2、D3、D4 順序；禁止提前打爆。',nails[nailIndex],11);
          return show('kill','輪到自己的逆 Z 火柱','等上一柱爆完、確認團血安全後，24 格內按 1 擊殺自己的柱。兩柱連爆太快會失敗。',nails[nailIndex],11);
        }
        return show('back','自己的柱已拆掉','回到王附近，讓補師回團血；其他柱依原順序繼續拆。',[0,0],9);
      }
      const n=[20,24.2,28.4,32.6].findLastIndex(a=>t>=a);
      if(HEALERS.includes(role)&&n>=0)return show('heal'+n,'拆柱團傷：補血','每拆一柱都有團傷。按 3 回血，確保下一柱爆炸前 HP 足夠。',[0,0],9);
      return show('killwait','逆 Z 拆柱','柱子各養兩次後依 D1 → D2 → D3 → D4 拆除；留在團內，不能搶打。',[0,0],9);
    }
    return show('transition','覺醒：準備地獄火焰','四柱拆完，確認火神覺醒。回中央補血，記住第四柱原方向。',[0,0],9);
  }
  if(section==='awake'){
    const group=heading(diagonal,42),tank=heading(diagonal,55),hot=heading(diagonal+4,84);
    const road=[5,6,7,8].map(k=>heading(diagonal+k,83));
    const stack=heading(diagonal,38);
    const baitPoint=i=>role==='D4'?add(road[i],heading(diagonal+i+5,2)):road[i];
    if(t<5.6){
      // The first Searing Wind is actually shown at 4.1s. Do not reveal the
      // selected healer by reading the seed early. Both healers can prepare
      // from centre; the next distinct cue is triggered by the visible unit.
      if(HEALERS.includes(role)){
        const heatMark=s.units.find(u=>u.id==='heat-H1'||u.id==='heat-H2');
        if(!heatMark)return show('draw-healer-wait','覺醒：找第四柱側斜角','兩位補師先在場中央接團傷、補血，等熱風真的出現再分流。先不用猜誰會中。',[0,0],5);
        const marked=heatMark.id==='heat-'+role;
        return show('draw-healer-reveal','熱風補：依實際點名分流',marked?'你中了熱風，現在往隊伍正對面走，和隊友拉開距離，別穿過大團。':'另一位補師中了熱風；你到 MT 所在的斜角跟大隊補血，不要跟著熱風補跑。',marked?hot:group,marked?7:5);
      }
      return show('draw','覺醒：找第四柱側斜角',role==='MT'?'按 3 接回仇恨，帶王到第四柱側的斜角。第四柱若在正點，先到鄰近斜角避開正點十字。':'雙遠隔到隊伍對側偏順時針 45° 起跑，其餘跟隨 MT；這輪正點十字會衝過，別把隊伍留在正點。',role==='MT'?tank:baitIndex>=0?baitPoint(0):group,5);
    }
    if(t<15.35){
      if(baitIndex>=0){
        const i=[5.61,8.26,10.91,13.56].findLastIndex(a=>t>=a)+1;
        return show('routed'+i,i===4?'地火已鎖：回斜角':'沿外圈引下一發地火',i===4?'最後一圈已鎖定，回隊伍斜角。避開身後地火和正點十字衝。':'每次地火鎖定就沿外圈順時針前進。D3／D4 同路誘導，不返回舊圈。',i===4?stack:baitPoint(i));
      }
      if(role===firstHot)return show('hot','第一位熱風補','熱風補留在對側外圈，其他六人維持斜角；不要因為十字衝而穿過人群。',hot,7);
      return show('cross','正點十字衝','留在斜角，地火由兩位遠隔引走。十字衝判定完才進六人分攤。',role==='MT'?tank:group);
    }
    if(t<20.2){
      if(role===firstHot||role===secondHot){
        const p=role===firstHot?heading(diagonal+6,81):heading(diagonal+2,82);
        return show('rotate','雙熱風：分開到不同空位','另一位補師也收到熱風，兩位補師都沿外圈順時針各移約 90°，不能加入六人分攤。留意自己的 HP。',p,7);
      }
      return show('stack','六人分攤','雙坦及四名 DPS 進六人分攤。兩個熱風補在外圈分隔；別把熱風帶進人群。',stack,12);
    }
    return show('next','第四柱原方向就位',role===secondHot?'後熱風補仍未解除，站隊伍正對面，四連衝仍要一起順時針跑。':'先熱風已解除；其餘六人與補師集合第四柱原方向，準備四連衝。',heading(start+(role===secondHot?4:0),73),8);
  }
  if(section==='dash'){
    const shift=role===secondHot?4:0;
    if(t<5.44)return show('start','四連衝：第四柱原方向','依逆 Z 拆柱順序衝鋒。看藍火與起點同為正點／斜點則要跑 90°；不同類型跑 45°。第一衝判定前不要動，後熱風補仍與團隊對站。',heading(start+shift,73),7);
    if(t<8.24)return show('first','第一衝已過：順時針 45°','沿外側順時針走第一段，避開還未判定的第二條線。後熱風補維持對站，同步走。',heading(start+shift+1,73),7);
    const extra=blueIndex%2;
    if(t<17.44)return show('remaining',extra?'第二衝已過：再順時針 45°':'保持第一段位置',extra?'同類方向的藍火要總共跑 90°，現在再移 45°，等待追加十字完全結算。':'不同類方向的藍火只跑 45°，留在這側等四衝和追加十字，別提前回中。',heading(start+shift+1+extra,73),7);
    return show('clear','追加十字已結算','確認藍火追加十字和後熱風結束，才回中央。',[0,0],9);
  }
  if(section==='tail'){
    const tankHeading=mod(diagonal+4),team=heading(tankHeading+4,24),tank=heading(tankHeading,29),road=[0,1,2,3].map(i=>heading(tankHeading+2+i,79));
    const retreat=heading(tankHeading+2,88);
    if(t<3.7)return show('tank','第二輪三連焚燬',role==='MT'?'主坦把王面向離開人群的方向；稍後開防護接三連死刑。':'除了主坦，全員留王背面，不要踏進死刑扇形。',role==='MT'?tank:team);
    if(t<6.55)return show('guard','第二輪三連死刑',role==='MT'?'現在按 2 防護，守住此站位讓全部三發判定都被覆蓋。':'繼續留王背面，等三發判定後才移動。',role==='MT'?tank:team);
    if(t<18.1&&baitIndex>=0){
      const i=[9.06,11.66,14.26,16.86].findLastIndex(a=>t>=a)+1;
      return show('bait'+i,i===4?'尾段地火結束':'尾段四輪地火',i===4?'最後一圈鎖定，回王腳下集合，不要經過舊圈。':'繼續在外側成為最遠兩人，地火鎖定後往前走，其他人留在王附近。',i===4?team:road[i]);
    }
    if(t<20.95)return show('group','尾段分攤','四輪地火後，全隊進王腳下分攤。',team,12);
    if(t<25.72)return show('leave','土神落地：距離衰減','火神倒下，全體先到外側，等土神落地判定。即使看見覺醒光，D4 也不能提前拾取。',retreat,8);
    if(role==='D4'){
      const light=s.units.find(u=>u.id==='light');
      if(light)return show('pickup','D4：拾取覺醒光','土神距離衰減已判定，回到火神死去的位置，走到光上自動拾取。',[light.x,light.y],8);
      return show('done','覺醒光已拾取','D4 已完成拾取，等轉場。',null);
    }
    return show('wait','覺醒光留給 D4','其他人留在外側，不能踩掉 D4 的覺醒光。',retreat,8);
  }
  return null;
}

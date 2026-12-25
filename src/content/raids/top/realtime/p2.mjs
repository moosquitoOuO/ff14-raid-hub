import {roles,dist,polar,rotate,shuffle,byRole,prop,circle,cone,donut,rect,near,stack,spread} from './helpers.mjs';
import {angle,hit} from './rules.mjs';
import {priority} from './p1.mjs';
const err=(who,msg)=>({who,msg}), rank=k=>priority.indexOf(k), rnd8=rng=>Math.floor(rng()*8)*45, at=polar, deg=d=>(d-90)*Math.PI/180;
const base=byRole(k=>[-7+rank(k)*2,-5]), groupPos=(group,p,spacing=.35)=>Object.fromEntries(group.map((k,i)=>[k,[p[0]+(i%2-.5)*spacing,p[1]+(Math.floor(i/2)-.5)*spacing]]));
const sides=(l,r,lp,rp,s=.35)=>({...groupPos(l,lp,s),...groupPos(r,rp,s)});
const mGroup=['MT','H1','H2','D3'], fGroup=['ST','D1','D2','D4'];
const bossProps=[prop([-8,0],'Ω-M','#b6a3db',2),prop([8,0],'Ω-F','#a3c9de',2)];
function firewall(rng){
 const flip=rng()<.5?-1:1, m=[-8*flip,0], f=[8*flip,0], props=[prop(m,'Ω-M','#b6a3db',2),prop(f,'Ω-F','#a3c9de',2)];
 const p={...sides(mGroup.filter(k=>k!=='MT'),fGroup.filter(k=>k!=='ST'),[-11*flip,4],[11*flip,4],1.1),MT:[-8*flip,-5],ST:[8*flip,-5]};
 return ['防禦程式／太陽射線', {name:'防禦程式：分組與雙坦死刑',sec:8,initial:base,targets:p,props,status:byRole(k=>mGroup.includes(k)?'Ω-M組（範例）':'Ω-F組（範例）'),challengeStatus:byRole(k=>mGroup.includes(k)?'Ω-M':'Ω-F'),cue:'確認自己能攻擊的王；坦克彼此分開。模擬固定分組。',
 custom(pos,mem){const errors=[];for(const [group,b] of [[mGroup,m],[fGroup,f]]){const tank=group[0],other=b===m?f:m;for(const k of group)if(dist(pos[k],b)>dist(pos[k],other))errors.push(err(k,'與指定王分區相反'));mem.resolvedShapes.push(circle(pos[tank],5));for(const k of roles)if(k!==tank&&dist(pos[k],pos[tank])<=5)errors.push(err(k,'被太陽射線波及'));}return errors;}}];
}
const SYMBOL=['○','×','△','□'];
function synergy(rng){
 const shuffled=shuffle(roles,rng), pairs=Array.from({length:4},(_,i)=>shuffled.slice(i*2,i*2+2).sort((a,b)=>rank(a)-rank(b)));
 const index=k=>pairs.findIndex(x=>x.includes(k)), left=pairs.map(x=>x[0]),right=pairs.map(x=>x[1]), remote=rng()<.5, eye=rnd8(rng), map=p=>rotate(p,eye);
 const status=byRole(k=>SYMBOL[index(k)]+' · '+(remote?'遠離故障':'中間故障'));
 const laserPos=byRole(k=>{const l=left.includes(k),i=index(k),j=remote&&!l?3-i:i;return map([l?-11:11,-15+j*10].map((v,n)=>n===0&&remote&&j>0&&j<3?Math.sign(v)*17.5:v));});
 // Remote corners also need >=34: opposing symbol combination spans vertical 30 yards, so x22 yields 37.2.
 const axis=rnd8(rng), m=at(axis,10), f=at(axis+180,10), shield=rng()<.5,staff=rng()<.5;
 const hazards=[shield?donut(m,40,10):circle(m,10)];
 const a=deg(axis);
 if(staff)hazards.push(rect(f,a,80,10),rect(f,a+Math.PI/2,80,10));
 else {const offset=[Math.cos(a+Math.PI/2)*22,Math.sin(a+Math.PI/2)*22];hazards.push(rect([f[0]+offset[0],f[1]+offset[1]],a,80,36),rect([f[0]-offset[0],f[1]-offset[1]],a,80,36));}
 let candidates=[];for(let x=-18;x<=18;x+=.5)for(let y=-18;y<=18;y+=.5){let q=[x,y];if(Math.hypot(x,y)<18.5&&hazards.every(h=>!hit(h,q)&&Array.from({length:8},(_,i)=>[x+.6*Math.cos(i*Math.PI/4),y+.6*Math.sin(i*Math.PI/4)]).every(v=>!hit(h,v))))candidates.push(q);}
 candidates.sort((p,q)=>dist(p,[0,-6])-dist(q,[0,-6]));const safe=candidates[0]||[0,0];
 const stacks=shuffle(roles,rng).slice(0,2),L=[...left],R=[...right];
 if(stacks.every(k=>L.includes(k))||stacks.every(k=>R.includes(k))){
 const move=stacks.reduce((v,k)=>rotate(laserPos[k],-eye)[1]>rotate(laserPos[v],-eye)[1]?k:v), partner=pairs[index(move)].find(k=>k!==move);
 const one=L.includes(move)?L:R,two=L.includes(move)?R:L;one[one.indexOf(move)]=partner;two[two.indexOf(partner)]=move;
 }
 const north=rnd8(rng),kbL=at(north-90,remote?5:3),kbR=at(north+(remote?90:180),remote?5:3);
 const start=sides(L,R,kbL,kbR,.05), after=byRole(k=>{const p=start[k],n=dist(p,[0,0]);return p.map(v=>v*(n+13)/n);});
 const cloneAngles=[-45,0,45,135,225].map(d=>north+d),clones=cloneAngles.map(d=>at(d,12)), cloneProps=clones.map(p=>prop(p,'Ω-M','#b5a2dd',1.5));
 const line=rect(map([0,0]),deg(eye),80,16,{message:'被光學射線F命中'});
 const distCheck=(p)=>{const errors=[];for(const [l,r] of pairs){const d=dist(p[l],p[r]);if(remote?(d<34||d>50):(d<20||d>26))errors.push(err(l,'故障連線距離不符'));}return errors;};
 return ['協作程式PT（眼睛與連線）',
  {name:'配對符號：排隊',sec:5,initial:base,targets:base,status,props:[],cue:'面向A按優先順序排隊；確認圖形、連線。',links:pairs.map(x=>[...x,'#ed85bc'])},
  {name:'男女分身組合',sec:7,targets:groupPos(roles,safe,.12),status,props:[prop(m,shield?'Ω-M 盾':'Ω-M 劍','#a9b4df',2),prop(f,staff?'Ω-F 杖':'Ω-F 腿','#dba6bc',2)],hazards:hazards.map(h=>({...h,message:'被男女分身組合範圍命中'})),cue:'觀察分身武器。盾：靠近；劍：離開。杖：十字；腿：兩側。',links:pairs.map(x=>[...x,'#ed85bc'])},
  {name:'光學射線F／八人散開',sec:6,targets:laserPos,status,props:[prop(at(eye,19.5),'眼睛','#ff5960',1.4)],hazards:[line],checks:[spread(roles,7,'個人圈波及他人')],custom:distCheck,cue:'以眼睛方向為新北，避開眼睛雷射並保持配對距離。',links:pairs.map(x=>[...x,'#ed85bc'])},
  {name:'能量放出：集合準備擊退',sec:6.6,targets:start,status:byRole(k=>status[k]+(stacks.includes(k)?' · 聚光燈':'')),props:[...cloneProps,prop([0,0],'擊退','#fa6d46',1.2)],cue:'改以三隻男分身方向為新北。若同側兩個分攤，較靠後者與圖形伙伴交換。',
  effects(pos){for(const k of roles){const p=pos[k],r=dist(p,[0,0]);if(r>0)pos[k]=p.map(v=>v*(r+13)/r);}}},
  {name:'聚光燈／劍連擊B',sec:4.1,targets:after,status:byRole(k=>status[k]+(stacks.includes(k)?' · 聚光燈':'')),props:cloneProps,hazards:clones.map(p=>circle(p,10,{message:'被男分身劍連擊B命中'})),
   checks:stacks.map(k=>stack(L.includes(k)?L:R,6,k,'聚光燈必須四人分攤')),custom:distCheck,cue:'兩組在擊退落點分攤，不要撞進男分身範圍。'}
 ];
}
function lb(rng){
 const up=rng()<.5?45:315, down=up+180, top=at(up,17), bot=at(down,17), source=at(rnd8(rng),18), nt=roles.filter(k=>!['MT','ST'].includes(k)),north=[0,-14];
 const initial=groupPos(roles,north,.2), grab={...groupPos(nt,north,.2),MT:top.map(v=>v*.8),ST:bot.map(v=>v*.8)};
 const target=roles[Math.floor(rng()*roles.length)];
 const arrowShape=p=>{const a=angle(p,source[0],source[1]);return rect([source[0]+20*Math.cos(a),source[1]+20*Math.sin(a)],a,40,10);};
 const expected=arrowShape(initial[target]);
 const tankCandidates=(dir)=>[19.8,19.4,19,18,17,16].flatMap(r=>[0,-5,5,-10,10,-15,15,-20,20,-25,25,-30,30,-35,35,-40,40,-45,45,-50,50,-55,55,-60,60].map(d=>at(dir+d,r))).filter(p=>!hit(expected,p));
 let dodge;
 outer:for(const MT of tankCandidates(0))for(const ST of tankCandidates(180)){
  const h1=cone(top,angle(MT,top[0],top[1]),40,Math.PI/2),h2=cone(bot,angle(ST,bot[0],bot[1]),40,Math.PI/2);
  if(hit(h1,ST)||hit(h2,MT))continue;
  for(let r=0;r<=12;r+=1)for(let a=0;a<360;a+=15){const p=at(a,r);if([expected,h1,h2].every(h=>!hit(h,p)&&Array.from({length:8},(_,i)=>at(i*45,.8).map((v,j)=>v+p[j])).every(q=>!hit(h,q)))){dodge={...groupPos(nt,p,.25),MT,ST};break outer;}}
 }
 if(!dodge)dodge={...groupPos(nt,[0,0],.25),MT:at(0,18),ST:at(180,18)};
 const shieldAngle=rnd8(rng), shield=at(shieldAngle,16), map=p=>rotate(p,shieldAngle), mt=map([-4,-13]), st=map([4,-13]), shieldTargets={...groupPos(nt,[0,0],.4),MT:mt,ST:st};
 const hitTank=rng()<.5?'MT':'ST',flare=shuffle(roles,rng).slice(0,3),stackers=roles.filter(k=>k!==hitTank), seven={...groupPos(stackers,[0,0],.4),[hitTank]:map([0,12])};
 return ['協作程式LB（極限技）',
  {name:'歐米茄射手天箭：集合引導',sec:5,initial,targets:initial,props:[prop(source,'射手','#aa82bf',1.4)],cue:'全團 A 疊在目標圈外側引導天箭，等它鎖定。',effects(p,m){m.arrow=arrowShape(p[target]);}},
  {name:'刀光劍舞：上下接線',sec:4.5,targets:grab,props:[prop(top,'線分身','#df817f',1.4),prop(bot,'線分身','#df817f',1.4),prop(source,'射手','#aa82bf',1.4)],links:[[top,'MT','#ef6471'],[bot,'ST','#ef6471']],cue:'天箭已鎖定，MT取上方線、ST取下方線。',persistentAt:m=>m.arrow?[{...m.arrow,show:true}]:[],
   custom(p,m){const errors=[];for(const [tank,src] of [['MT',top],['ST',bot]])if(roles.some(k=>k!==tank&&dist(p[k],src)<dist(p[tank],src)))errors.push(err(tank,'沒有靠近指定線分身接線'));return errors;}},
  {name:'天箭／刀光劍舞判定',sec:4.5,targets:dodge,props:[prop(top,'線分身','#df817f',1.4),prop(bot,'線分身','#df817f',1.4)],links:[[top,'MT','#ef6471'],[bot,'ST','#ef6471']],cue:'看到天箭方向後移開；雙坦固定A、C拉線。',
   hazardsAt:(p,m)=>m.arrow?[{...m.arrow,show:true,message:'被歐米茄射手天箭擊中'}]:[],
   custom(p,m){const errors=[];for(const [k,src] of [['MT',top],['ST',bot]]){const h=cone(src,angle(p[k],src[0],src[1]),40,Math.PI/2);m.resolvedShapes.push(h);for(const j of roles)if(j!==k&&hit(h,p[j]))errors.push(err(j,'被別人的刀光劍舞波及'));}return errors;}},
  {name:'盾連擊S：雙坦引導',sec:9,targets:shieldTargets,props:[prop(shield,'盾分身','#a9b7dc',1.5)],cue:'盾分身出現，兩坦靠近分列兩側；隨機一人受擊。',
   custom(p,m){const errors=[],closest=[...roles].sort((a,b)=>dist(p[a],shield)-dist(p[b],shield)).slice(0,2);if(!closest.includes('MT')||!closest.includes('ST'))errors.push(err(closest[0],'最靠近盾分身的兩人必須是坦克'));m.hitTank=closest.includes(hitTank)?hitTank:closest[0];m.resolvedShapes.push(circle(p[m.hitTank],5));for(const k of roles)if(k!==m.hitTank&&dist(p[k],p[m.hitTank])<=5)errors.push(err(k,'盾連擊S波及他人'));return errors;}},
  {name:'能量投射／歐米茄隕石流星',sec:4.5,targets:seven,status:byRole(k=>(k===hitTank?'受盾擊 · 離群':'集合分攤')+(flare.includes(k)?' · 隕石點名':'')),props:[prop(shield,'盾分身','#a9b7dc',1.5)],cue:'受盾擊的坦克離群，其餘七人分攤並開團減。',
   custom(p,m){const h=m.hitTank||hitTank,rs=roles.filter(k=>k!==h),nearest=[...roles].sort((a,b)=>dist(p[a],shield)-dist(p[b],shield))[0],errors=[];m.resolvedShapes.push(circle(p[nearest],6,{positive:true}));for(const k of rs)if(dist(p[k],p[nearest])>6)errors.push(err(k,'能量投射缺少分攤成員'));if(dist(p[h],p[nearest])<=6)errors.push(err(h,'剛受盾擊的坦克不可分攤'));return errors;}},
  {name:'宇宙記憶',sec:6,targets:groupPos(roles,[0,0],.45),cue:'全場傷害：安排團減及補血。雷射驟雨完成前打倒Ω-F；本練習不演算血量與DPS。'}
 ];
}
function transition(rng){
 const k=shuffle(roles,rng), sort=rs=>[...rs].sort((a,b)=>rank(a)-rank(b));
 // Assign role-number within each actual status class. Two players have no status.
 const single=sort(k.slice(0,4)), pairTarget=sort(k.slice(4,6)), partner=sort(k.slice(6,8));
 const marks=Object.fromEntries([...single.map((k,i)=>[k,'攻擊'+(i+1)+' · 個人圈']),...pairTarget.map((k,i)=>[k,'鎖鏈'+(i+1)+' · 二人分攤']),...partner.map((k,i)=>[k,'禁止'+(i+1)+' · 無狀態搭檔'])]);
 const intended=[270,225,135,90,335,25], groups=[...single.map(k=>[k]),[pairTarget[0],partner[0]],[pairTarget[1],partner[1]]], seq=[];
 const offset=Math.floor(rng()*60), arms1=[offset,offset+120,offset+240].map(d=>at(d,20)),arms2=[offset+60,offset+180,offset+300].map(d=>at(d,20)),armShapes=arms=>arms.map(p=>circle(p,11,{message:'被手臂巨大爆炸命中'}));
 const angles=[offset-15,offset+15,offset+105,offset+135,offset+225,offset+255],norm=d=>((d%360)+360)%360,distance=(a,b)=>Math.abs(((a-b+540)%360)-180),ideal=groups.map((g,i)=>({g,i,d:intended[i]})).sort((a,b)=>norm(a.d)-norm(b.d)),sorted=[...angles].sort((a,b)=>norm(a)-norm(b));
 let best=Infinity,mapped=[];
 for(let j=0;j<6;j++){const ds=ideal.map((x,i)=>sorted[(i+j)%6]);const cost=ds.reduce((v,d,i)=>v+distance(d,ideal[i].d)**2,0);if(cost<best){best=cost;mapped=ds;}}
 const finalAngles=Object.fromEntries(ideal.flatMap((x,i)=>x.g.map(k=>[k,mapped[i]])));
 const marksPos=byRole(role=>at(intended[groups.findIndex(g=>g.includes(role))],16.5));
 const boss=prop([0,0],'Ω','#a3dce8',2),propArms=(ps,l)=>ps.map(p=>prop(p,l,'#d6a4d4',1.3));
 const voidzone=circle([0,0],6,{show:true,message:'中央持續傷害區'});
 const ring=i=>i===0?circle([0,0],6):donut([0,0],6*(i+1),6*i);
 for(let wave=0;wave<2;wave++)for(let i=0;i<4;i++){
 const p=wave===0?byRole(role=>at(intended[groups.findIndex(g=>g.includes(role))],i===3?15:19)):byRole(role=>at(finalAngles[role],i===2?8.5:16.5));
 // first wave outer ring requires inward move, third ring at <18 so r19 safe for earlier pulses.
 const final=wave===1&&i===3;
 const hazards=[{...ring(i),message:'被擴張波動命中'},voidzone,...(wave===1&&i===2?armShapes(arms1):final?armShapes(arms2):[])];
 seq.push({name:'轉場擴張波動 '+(wave+1)+'-'+(i+1),sec:wave===0&&i===0?8:2.35,initial:wave===0&&i===0?marksPos:undefined,targets:p,status:marks,
  props:[boss,...propArms(arms1,'手臂①'),...(wave||i>=1?propArms(arms2,'手臂②'):[])],hazards,cue:wave===0?'先記住第一批、第二批手臂；跟著擴張波動進出。':i===2?'第一批手臂炸下來，移入內圈。':final?'進入第一批手臂留下的空間，依標記接圈。':'避開擴張波動；保持各組相對次序。',
  persistentAt:()=>[...(wave||i>0?[voidzone]:[]),...(wave===1&&i===1?armShapes(arms1).map(h=>({...h,show:true})):wave===1&&i===2?armShapes(arms2).map(h=>({...h,show:true})):[])],
  // Bleeding starts after the opening expanding hit; stepping through the center counts even if the next snapshot is safe.
  tickCheck:wave||i>0?p=>roles.filter(k=>dist(p[k],[0,0])<=6).map(who=>({who,msg:'穿越中央持續傷害區'})):undefined,
  checks:final?[spread(single,6,'狙擊砲個人圈波及他人'),...pairTarget.map((t,j)=>stack([t,partner[j]],6,t,'狙擊砲必須與無狀態者二人分攤'))]:[]});
 }
 return ['P2.5 小運動會（轉場）',...seq];
}
export default rng=>[{id:'p2',title:'P2 · 歐米茄-M／歐米茄-F',brief:'莫古力協作程式PT、協作程式LB；含小運動會轉場站位。',sections:[firewall(rng),synergy(rng),lb(rng),transition(rng)]}];

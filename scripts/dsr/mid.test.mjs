import assert from 'node:assert/strict';
import mid from '../../src/content/raids/dsr/realtime/mid.mjs';
import {rng,resolve,roles,dist} from '../../src/content/raids/dsr/realtime/rules.mjs';
const clone=structuredClone;
function move(pos,dest,dt){for(const k of roles){const p=pos[k],d=dist(p,dest[k]),r=Math.min(1,6.4*dt/(d||1));pos[k]=[p[0]+(dest[k][0]-p[0])*r,p[1]+(dest[k][1]-p[1])*r];}}
function replay(phase,steps,seed){
 let pos=clone(steps[0].initial||steps[0].targets),mem={};
 for(const raw of steps){
  const s={arenaShape:phase.id==='p4'?'square':'circle',arenaRadius:21,...raw};
  assert.ok(!s.name.startsWith('連續火圈練習'),`seed ${seed} fire planner fallback`);
  let elapsed=0;
  while(elapsed<s.sec){const dt=Math.min(.05,s.sec-elapsed);elapsed+=dt;const targets=Object.fromEntries(roles.map(k=>[k,s.targetAt?.(k,elapsed,pos,mem)||s.targets[k]]));move(pos,targets,dt);assert.deepEqual(s.tickCheck?.(pos,mem,elapsed,s)||[],[],`${seed} ${s.name} continuous hazard`);}
  mem.facing=s.facing;
  mem.action=Object.fromEntries((s.action?.roles||[]).map(k=>[k,s.sec-.01]));
  assert.deepEqual(resolve(s,pos,mem),[],`${seed} ${phase.id} ${s.name} snapshot`);
  s.effects?.(pos,mem,s);
  for(const k of roles){const [x,y]=pos[k];assert.ok((s.arenaShape==='square'?Math.max(Math.abs(x),Math.abs(y)):Math.hypot(x,y))<=21.001,`${seed} ${s.name} ${k} arena`);}
 }
}
for(let seed=0;seed<300;seed++){
 const phases=mid(rng(seed));assert.deepEqual(phases.map(p=>p.id),['p4','p45','p5']);
 for(const phase of phases){for(const [, ...steps] of phase.sections)replay(phase,steps,seed);replay(phase,phase.sections.flatMap(s=>s.slice(1)),seed);}
}
const [p4,p45,p5]=mid(rng('negative checks'));
const init=p4.sections[0].find(s=>s.name==='邪龍爪牙・紅藍線');
const swap=p4.sections[0].find(s=>s.name==='中央交換');
const red=roles.filter(k=>init.status[k]==='紅線');
const badRole=red.find(k=>k.startsWith('D'));
assert.ok(badRole);
let mem={};init.effects(init.targets,mem,init);
const badSwap=clone(swap.targets);badSwap[badRole]=[18,18];
assert.ok(resolve(swap,badSwap,mem).some(e=>e.who===badRole&&e.msg.includes('換線')));
swap.effects(badSwap,mem,swap);assert.ok(mem.eyeRed.includes(badRole));
// Regression: the cold audit's all-eight stack must not pass or preserve correct colors.
const cold=mid(rng('cold-a'))[0],coldInit=cold.sections[0].find(s=>s.name==='邪龍爪牙・紅藍線'),coldSwap=cold.sections[0].find(s=>s.name==='中央交換');
const stacked=Object.fromEntries(roles.map(k=>[k,[0,0]]));mem={};coldInit.effects(coldInit.targets,mem,coldInit);
const coldRed=[...mem.eyeRed];const coldErrors=resolve(coldSwap,stacked,mem);
assert.ok(coldErrors.some(e=>e.msg.includes('不應換線')),'all-eight stack was incorrectly accepted');
assert.notDeepEqual([...mem.eyeRed].sort(),[...coldRed].sort(),'unwanted contacts must actually alter colors');
// Actual three-second lock: touching again before expiration does not swap back; after it, it does.
mem={};coldInit.effects(coldInit.targets,mem,coldInit);coldSwap.tickCheck(stacked,mem,.1,coldSwap);const once=[...mem.eyeRed].sort();
coldSwap.tickCheck(stacked,mem,1.9,coldSwap);assert.deepEqual([...mem.eyeRed].sort(),once);
coldSwap.tickCheck(stacked,mem,3.2,coldSwap);assert.deepEqual([...mem.eyeRed].sort(),[...coldRed].sort());
// Cold C: fixed 6y orb area, not a radius measured around the assigned player.
const coldOrb=mid(rng(0))[0],blueOrb=coldOrb.sections[0].find(s=>s.name?.startsWith('藍球變大')),yellowOrb=coldOrb.sections[0].find(s=>s.name?.startsWith('黃球變大'));
const badBlue=clone(blueOrb.targets);badBlue.D1=[-13.7,-8];badBlue.MT=[-6.5,-8];
assert.ok(resolve(blueOrb,badBlue,{eyeRed:['D1','D2','D3','D4']}).some(e=>e.who==='MT'&&e.msg.includes('固定球心')));
const badYellow=clone(yellowOrb.targets);badYellow.D1=[-13,5.5];assert.ok(resolve(yellowOrb,badYellow,{eyeRed:['MT','ST','H1','H2']}).some(e=>e.who==='D1'&&e.msg.includes('固定球心')));
assert.ok(resolve(blueOrb,blueOrb.targets,{eyeRed:['D2','D3','D4','MT']}).some(e=>e.who==='D1'&&e.msg.includes('藍線玩家')));
const premature={eyeRed:['D1','D2','D3','D4']};assert.ok(blueOrb.tickCheck(blueOrb.targets,premature,.1,blueOrb).some(e=>e.msg.includes('提前碰撞')));assert.ok(resolve(blueOrb,blueOrb.targets,premature).some(e=>e.msg.includes('已被提前碰撞')));
// Mature contact snapshots are immutable: a late arriving second player cannot rescue an earlier one-person yellow pop.
const lateYellow=clone(yellowOrb.targets);lateYellow.H1=[-4,0];const lateMem={eyeRed:['MT','ST','H1','H2']};yellowOrb.tickCheck(lateYellow,lateMem,yellowOrb.orbReadyAt+.1,yellowOrb);assert.ok(resolve(yellowOrb,yellowOrb.targets,lateMem).some(e=>e.who==='H1'&&e.msg.includes('固定球心')));
const lb=p45.sections[0].find(s=>s?.name==='戰女神之槍・擋槍');assert.ok(resolve(lb,lb.targets,{action:{}}).some(e=>e.who==='MT'));
// Cold E corrected true world orientation: H/R east relative to the west ring center, M/T west; actual nearest-target cone and saved drop positions punish wrong execution.
const p45Steps=p45.sections[0];
for(let round=1;round<=4;round++){
 const put=p45Steps.find(s=>s.name===`蒼天刻印 ${round}・放置`),group=[['H1','H2'],['D1','D2'],['D3','D4'],['MT','ST']][round-1],side=round%2?1:-1;
 assert.ok(group.every(k=>Math.sign(put.targets[k][0]+11)===side));
 const wrong=clone(put.targets);wrong[group[1]][0]=-22-wrong[group[1]][0];assert.ok(resolve(put,wrong,{}).some(e=>e.who===group[1]&&e.msg.includes('同往')));
}
const firstBright=p45Steps.find(s=>s.name==='光翼閃 1'),firstPut=p45Steps.find(s=>s.name==='蒼天刻印 1・放置'),firstBlast=p45Steps.find(s=>s.name==='蒼天刻印 1・爆炸');
const actualCone=clone(firstBright.targets);actualCone.H1=[-13.8,6.9];actualCone.D1=[-16.3,7.5];assert.ok(resolve(firstBright,actualCone,{}).some(e=>e.who==='D1'&&e.msg.includes('實際引導')));
const alteredDrop=clone(firstPut.targets);alteredDrop.H1=[-3,1];mem={};firstPut.effects(alteredDrop,mem,firstPut);const blastFail=clone(firstBlast.targets);blastFail.D1=[-1.8,.7];assert.ok(resolve(firstBlast,blastFail,mem).some(e=>e.who==='D1'&&e.msg.includes('實際放置')));
// True-west Planar Prison persists continuously until Pure of Heart, then releases for spear attack.
const pull=p45Steps.find(s=>s?.name?.startsWith('空間牢獄')),pure=p45Steps.find(s=>s?.name?.startsWith('純潔心靈')),spearKill=p45Steps.find(s=>s?.name==='戰女神之槍・擊破');
const pulled=clone(pull.initial);pull.effects(pulled,{},pull);assert.ok(roles.every(k=>dist(pulled[k],[-11,0])<2));
const badRing=clone(firstBright.targets);badRing.D1=[0,0];assert.ok(firstBright.tickCheck(badRing,{},.5,firstBright).some(e=>e.who==='D1'&&e.msg.includes('牢獄')));assert.ok(resolve(firstBright,badRing,{}).some(e=>e.who==='D1'&&e.msg.includes('牢獄')));
assert.ok(pure.hazards.some(h=>h.kind==='donut'&&h.x===-11&&h.y===0&&h.inner===9.3));assert.ok(!spearKill.hazards?.some(h=>h.message?.includes('牢獄')));
const [, ...wrath]=p5.sections[0];const reveal=wrath.find(s=>s.name.includes('揭示'));const fire=wrath.find(s=>s.name==='蒼天火液 1');
mem={};reveal.effects(reveal.targets,mem,reveal);const liquid=roles.find(k=>fire.status[k]==='五連地火');
let badFire=clone(fire.targets);badFire[liquid]=clone(reveal.targets[liquid]);assert.ok(resolve(fire,badFire,mem).some(e=>e.who===liquid&&e.msg.includes('火液')));
// A bad green dive bait at the WAR must make at least one final stack player fail the 48x20 lanes.
const endWrath=wrath.find(s=>s.name.includes('雙龍衝'));const war=endWrath.props.find(p=>p.label==='斧騎');
assert.ok(resolve(endWrath,endWrath.targets,{wrathGreen:[war.x,war.y]}).some(e=>e.msg.includes('雙龍俯衝')));
const [, ...death]=p5.sections[1];// Cold H: a near-slot position can still clip the actual 10y diagonal lane or 20y central lane.
const charge=death.find(s=>s.name.includes('雷暴及龍衝'));assert.equal(charge.hazards.filter(h=>h.kind==='rect').length,3);
let clipFound=false;for(const k of roles){for(let deg=0;deg<360&&!clipFound;deg+=15){const t=deg*Math.PI/180,bad=clone(charge.targets);bad[k]=[bad[k][0]+1.8*Math.cos(t),bad[k][1]+1.8*Math.sin(t)];if(resolve(charge,bad,{}).some(e=>e.who===k&&e.msg.includes('死刻')&&e.msg.includes('衝命中'))){assert.ok(dist(bad[k],charge.targets[k])<2);clipFound=true;}}}assert.ok(clipFound,'no near-slot charge collision was detected');
const gaze=death.find(s=>s.name.startsWith('PS 標記'));const gazeProps=gaze.props.filter(p=>p.label.includes('視線'));const actor='MT';const p=gaze.targets[actor];const facing={...gaze.facing,[actor]:Math.atan2(gazeProps[0].y-p[1],gazeProps[0].x-p[0])};assert.ok(resolve(gaze,gaze.targets,{facing}).some(e=>e.who===actor&&e.msg.includes('視線')));
const cleanse=death.find(s=>s.name.includes('白圈'));assert.ok(resolve(cleanse,cleanse.targets,{cleansePuddles:[[0,0]]}).some(e=>e.msg.includes('白圈')));
const bait=death.find(s=>s.name.startsWith('誘導圈'));const doomed=roles.filter(k=>bait.status[k]==='死之宣告');const badBait=clone(bait.targets);badBait[doomed[1]]=[20,0];assert.ok(resolve(bait,badBait,{}).some(e=>e.msg.includes('誘導圈')));
// Cold M: all three early special marks dodge true clockwise around their actual radial positions,
// not a shared northeast displacement. A different legal clockwise tangent is accepted.
const wrath7=mid(rng(7))[2].sections[0],initial7=wrath7.find(s=>s?.name==='風槍・白龍相對北'),twist7=wrath7.find(s=>s?.name==='俯衝與旋風');
const cwRoles=roles.filter(k=>initial7.status[k].includes('藍點')||initial7.status[k].includes('連線'));
const turn=(p,deg)=>{const a=deg*Math.PI/180;return [p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)]};
mem={};initial7.effects(initial7.targets,mem);const alternative=clone(twist7.targets);for(const k of cwRoles)alternative[k]=turn(initial7.targets[k],12);
assert.deepEqual(resolve(twist7,alternative,mem),[],'legal true-CW alternative should pass');
const wrongTurn=clone(twist7.targets);for(const k of cwRoles)wrongTurn[k]=turn(initial7.targets[k],-10);assert.ok(resolve(twist7,wrongTurn,mem).filter(e=>e.msg.includes('順時針')).length>=3);
const white=initial7.props.find(p=>p.label==='白龍'),a=Math.atan2(white.x,-white.y)*180/Math.PI,wrongLegacy=clone(twist7.targets);
for(const k of cwRoles.filter(k=>initial7.status[k].includes('連線'))) {const v=turn([2,-2.1],a),q=initial7.targets[k];wrongLegacy[k]=[q[0]+v[0],q[1]+v[1]];}
assert.ok(resolve(twist7,wrongLegacy,mem).some(e=>e.msg.includes('順時針')),'legacy shared offset must fail southern tether positions');
const shifted=clone(initial7.targets),k=cwRoles[0];shifted[k]=turn(shifted[k],4);initial7.effects(shifted,mem);assert.deepEqual(twist7.targetAt(k,.2,shifted,mem),turn(shifted[k],10),'bot dodge is based on actual snapshot');
const reveal7=wrath7.find(s=>s?.name?.includes('揭示'));const crossing=clone(reveal7.targets);crossing.D1=clone(initial7.targets.D2);initial7.effects(initial7.targets,mem);assert.ok(reveal7.tickCheck(crossing,mem).some(e=>e.who==='D1'&&e.msg.includes('旋風')),'twister persists until reveal');
// Three separate dynamic 50y/60-degree cleaves after each trio.
for(const section of mid(rng(7))[2].sections){const hits=section.filter(s=>s?.name?.startsWith('阿斯卡隆之威・第'));assert.equal(hits.length,3);for(const s of hits){const tooFar=clone(s.targets);tooFar.H1=[0,20.5];assert.ok(resolve(s,tooFar,{}).some(e=>e.who==='H1'&&e.msg.includes('實際方向')));const safeSide=clone(s.targets);safeSide.H1=[6,7];assert.deepEqual(resolve(s,safeSide,{}),[]);const changed=clone(s.targets);changed.MT=[5,0];changed.H1=[20.5,0];assert.ok(resolve(s,changed,{}).some(e=>e.who==='H1'&&e.msg.includes('實際方向')));}}
// Cold P: liquid voidzones are still damaging after the donut and throughout Quaga.
const persistentP5=mid(rng(1))[2],wrathP=persistentP5.sections[0],deathP=persistentP5.sections[1];
const finalP=wrathP.find(s=>s?.name?.includes('月環、雷光鏈')),quagaP=wrathP.find(s=>s?.name==='古代地震・團傷');
const badDonut=clone(finalP.targets);badDonut.H1=[3.2,13.3];const fireMem={wrathFire:{persistent:[{p:[0,18],r:6}]}};
assert.ok(resolve(finalP,badDonut,fireMem).some(e=>e.who==='H1'&&e.msg.includes('持續蒼天火液')));
assert.ok(finalP.tickCheck(badDonut,fireMem,.9).some(e=>e.who==='H1'));
const badQuaga=clone(quagaP.targets);badQuaga.H1=[0,18];assert.ok(quagaP.tickCheck(badQuaga,fireMem,6.9).some(e=>e.who==='H1'));
assert.ok(resolve(quagaP,badQuaga,fireMem).some(e=>e.who==='H1'&&e.msg.includes('持續蒼天火液')));
quagaP.effects(quagaP.targets,fireMem);assert.deepEqual(fireMem.wrathFire.persistent,[]);assert.equal(fireMem.wrathFire.expired,true);
const lastFlareMem={wrathFire:{persistent:[],pendingFlare:{p:[0,18],r:8},flareResolved:false}};
assert.deepEqual(quagaP.tickCheck(badQuaga,lastFlareMem,1.3),[]);
assert.ok(quagaP.tickCheck(badQuaga,lastFlareMem,1.4).some(e=>e.who==='H1'&&e.msg.includes('最後聖壇火光')));
assert.deepEqual(quagaP.tickCheck(badQuaga,lastFlareMem,1.7),[]);assert.ok(resolve(quagaP,quagaP.targets,lastFlareMem).some(e=>e.msg.includes('最後聖壇火光')));
const initialP=wrathP.find(s=>s?.name==='風槍・白龍相對北'),badWhite=clone(initialP.targets);badWhite.MT=[0,0];assert.ok(resolve(initialP,badWhite,{}).some(e=>e.who==='MT'&&e.msg.includes('白龍旋風衝直線')));
// Death twisters activate after escape grace and persist through ring five +0.6s.
const ring2=deathP.find(s=>s?.name?.includes('雷暴及龍衝')),escapeP=deathP.find(s=>s?.name?.includes('躲旋風・死宣')),ring4=deathP.find(s=>s?.name==='無死宣入第三環'),ring5=deathP.find(s=>s?.name==='重踏第五環'),circleBait=deathP.find(s=>s?.name?.startsWith('誘導圈'));
const twisterMem={};ring2.effects(ring2.targets,twisterMem);const badEscape=clone(escapeP.targets);badEscape.D1=clone(ring2.targets.D2);
assert.deepEqual(escapeP.tickCheck(badEscape,twisterMem,.9),[]);assert.ok(escapeP.tickCheck(badEscape,twisterMem,1.2).some(e=>e.who==='D1'));
for(const ring of [ring4,ring5])assert.ok(ring.tickCheck(badEscape,twisterMem,1).some(e=>e.who==='D1'&&e.msg.includes('未消失')));
assert.ok(circleBait.tickCheck(badEscape,twisterMem,.5).some(e=>e.who==='D1'));assert.deepEqual(circleBait.tickCheck(badEscape,twisterMem,.7),[]);circleBait.effects(circleBait.targets,twisterMem);assert.equal(twisterMem.deathTwistersExpired,true);assert.deepEqual(twisterMem.deathTwisters,[]);
console.log('DSR mid: 300 seeds, full-phase and checkpoint movement replay, dynamic swaps/fire/cleanses, gaze and LB failures passed.');

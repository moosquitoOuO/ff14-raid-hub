import test from 'node:test';
import assert from 'node:assert/strict';
import {getPhases,islands} from '../../src/content/raids/m8s/realtime/phases.mjs';
import {resolve,islandAt,roles} from '../../src/content/raids/m8s/realtime/rules.mjs';

test('MMW roster, orb sequence, Alice north-island variants and 81128 order',()=>{
 const north=new Set(), face=new Set(), queueShapes=new Set(), wolfTypes=new Set();
 for(let i=0;i<110;i++){
  const phases=getPhases('m8-'+i);
  assert.deepEqual(phases.map(p=>p.id),['p1','p2','p3','p4','p5','p6','p7']);
  for(const ph of phases)for(const s of ph.steps)if(s.targets)for(const k of roles)
      assert.ok(s.targets[k]?.every(Number.isFinite),ph.id+'/'+s.name+'/'+k);
  const adds=phases[1].steps.filter(s=>s.contacts);
  assert.deepEqual(adds.map(s=>s.contacts.id),['風0','土0','風1','土1','風2','土2']);
  assert.equal(new Set(adds.map(s=>s.contacts.role)).size,6);
  assert.ok(adds.every(s=>resolve(s,s.targets,{}).some(f=>f.who===s.contacts.role)));
  for(const s of adds) {
    const a=s.contacts, mem={contacts:{[a.id]:true}};
    assert.equal(resolve(s,s.targets,mem).length,0);
    assert.notDeepEqual(a.orb(0),a.orb(2));
    wolfTypes.add(a.role);
  }
  const magic=phases[3].steps.find(s=>s.marks?.length===5);
  assert.equal(new Set(magic.marks.map(k=>islandAt(magic.targets[k],islands))).size,5);
  const positions=structuredClone(magic.targets);
  positions[magic.marks[0]]=positions[magic.marks[1]];
  assert.ok(resolve(magic,positions,{}).length);
  queueShapes.add(magic.marks.join(','));
  const curse=phases[5].steps[1], slash=phases[5].steps[2];
  north.add(curse.checks[0].x);
  face.add(slash.props[0].x+','+slash.props[0].y);
  assert.equal(resolve(curse,curse.targets,{}).length,0);
  assert.equal(resolve(slash,slash.targets,{}).length,0);
  assert.ok(resolve(curse,phases[5].steps[0].initial,{}).length);
  const final=phases[6].steps, destroy=final.filter(s=>s.breaking!==undefined);
  assert.equal(destroy.length,4);
  assert.equal(final.filter(s=>s.name.includes(' 下')).length,40);
  assert.deepEqual(final.filter(s=>s.name.endsWith('第 8 下')).map(s=>s.checks[0].roles.length),[8,1,1,2,8]);
  assert.deepEqual(destroy.map((s,j)=>s.removed.length),[0,1,2,3]);
  assert.ok(destroy.every(s=>roles.every(k=>islandAt(s.targets[k],islands)===(s.breaking+1)%5)));
 }
 assert.equal(north.size,2);assert.equal(face.size,5);assert.equal(queueShapes.size,8);assert.equal(wolfTypes.size,6);
});

test('Windfang rejects swapping merged pairs; Lightstream erupts at island center, not tank',()=>{
 for(let i=0;i<24;i++){
  const phases=getPhases(i), wind=phases[0].steps.find(s=>s.name==='風之魔技');
  if(wind){
   assert.equal(resolve(wind,wind.targets).length,0);
   const p=structuredClone(wind.targets);
   for(const [a,b] of [['MT','ST'],['D3','D4']])[p[a],p[b]]=[p[b],p[a]];
   for(const k of ['MT','ST','D3','D4'])assert.ok(resolve(wind,p).some(f=>f.who===k));
  }
  const slash=phases[5].steps.find(s=>s.name==='鎧袖一觸・看王新朝向');
  const stack=phases[6].steps.find(s=>s.name==='八連光彈・第 2 輪 第 1 下');
  const tank=stack.checks[0].roles[0], [x,y]=islands[stack.checks[0].island];
  assert.equal(phases[6].steps[0].targets.MT[1],slash.props[0].y);
  const pos=structuredClone(stack.targets);
  pos[tank]=[x-7.9,y];assert.equal(resolve(stack,pos).length,0);
  pos.D1=[x+7.9,y];assert.ok(resolve(stack,pos).some(f=>f.who==='D1'));
 }
});

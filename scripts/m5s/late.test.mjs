import assert from 'node:assert/strict';
import {test} from 'node:test';
import {late} from '../../src/content/raids/m5s/realtime/late.mjs';
import {resolve, roles, dist, hit} from '../../src/content/raids/m5s/realtime/rules.mjs';

test('P2 and P3 nominal MMW paths resolve with continuous finite-speed movement', ()=>{
  const observed = new Map();
  for(let seed=0;seed<512;seed++){
    const scenarios=late(seed);
    assert.deepEqual(scenarios.map(p=>p.id),['waves','frog-lanes','disco-frogs','encore','frog-finale','final-floor']);
    for(const phaseGroup of [scenarios.slice(0,4),scenarios.slice(4)]){
      let pos=Object.fromEntries(roles.map(k=>[k,[0,0]]));
      let frozen=new Set();
      const mem={};
      for(const p of phaseGroup){
        const variants=observed.get(p.id)??new Set();
        variants.add(JSON.stringify(p.steps.map(s=>s.hazards)));
        observed.set(p.id,variants);
        for(const s of p.steps){
          assert.ok(s.sec>0);
          for(const k of roles){
            const p0=pos[k], goal=s.targets[k], d=dist(p0,goal), reach=Math.max(0,s.sec-(frozen.has(k)?1:0))*6.4;
            assert.ok(goal.every(c=>Number.isFinite(c)&&Math.abs(c)<=19.8));
            pos[k]=d>reach?goal.map((v,i)=>p0[i]+(v-p0[i])*reach/d):goal;
          }
          assert.deepEqual(resolve(s,pos,mem),[],`${seed} / ${p.id} / ${s.name}`);
          frozen=new Set(s.freeze??[]);
        }
      }
    }
  }
  for(const [id,set] of observed) assert.ok(set.size>1,`${id} must have seeded variations`);
});

test('wrong lane, stacked spread, wrong light, wrong frog and clipped cone all fail', ()=>{
  const p=late(0), checks=(s,role,p,mem)=>resolve(s,{...s.targets,[role]:p},mem).some(f=>f.who===role);
  const wave=p[0].steps.find(s=>s.hazards.length); const hot=wave.hazards[0];
  assert.ok(checks(wave,'MT',[hot.x,hot.y]));
  const spread=p.flatMap(k=>k.steps).find(s=>s.checks.some(c=>c.kind==='spread'));
  assert.ok(checks(spread,'MT',spread.targets.D1));
  const disco=p[2].steps[0], light=disco.checks.find(c=>c.kind==='near');
  assert.ok(checks(disco,light.roles[0],[0,0]));
  const frog=p[4].steps.find(s=>s.checks.some(c=>!c.fixed&&c.kind==='bait'));
  const bait=frog.checks.find(c=>c.kind==='bait'), wrong=roles.find(r=>r!==bait.role);
  assert.ok(checks(frog,wrong,[bait.x,bait.y]));
  const hitFirst=p[3].steps[0],after=p[3].steps[1],m={};
  assert.deepEqual(resolve(hitFirst,hitFirst.targets,m),[]);
  assert.ok(m.cone);
  const prev=hitFirst.checks[0].role;
  const damagePoint=roles.map(r=>hitFirst.targets[r]).find(q=>hit(m.cone,q));
  assert.ok(checks(after,prev,damagePoint,m));
});

test('late cadence has separate 4s floor pulses, eight queued cardinals, seeded text', ()=>{
  const a=late('Cyrus'), b=late('MMW');
  assert.notDeepEqual(a,b);
  assert.deepEqual(late('Cyrus'),a);
  const finale=a.find(p=>p.id==='final-floor');
  let elapsed=0;
  const pulses=finale.steps.flatMap(s=>{
    elapsed+=s.sec;
    return s.name==='熱舞場地 · 交替跳格'?[[elapsed,s.hazards[0]]]:[];
  });
  assert.equal(pulses.length,8);
  assert.equal(pulses[0][0],5.237);
  for(let i=1;i<pulses.length;i++){
    assert.ok(Math.abs(pulses[i][0]-pulses[i-1][0]-4)<0.101);
    assert.notDeepEqual(pulses[i][1],pulses[i-1][1]);
  }
  const remix=a.find(p=>p.id==='encore').steps.filter(s=>s.name.startsWith('徹夜狂歡'));
  assert.equal(remix.length,8);
  remix.forEach((s,i)=>{
    assert.equal(s.props.length,8);
    assert.ok(s.props.every((p,j)=>p.y===s.props[0].y&&(j===0||p.x>s.props[j-1].x)));
    assert.deepEqual(s.props.map(p=>p.active),Array.from({length:8},(_,j)=>j===i));
  });
});

test('solo and combined Hustle boss arrows match the actual swept half', ()=>{
  const bossSides=new Set(), sameFrogs=new Map(), frogCombinations=new Set();
  for(let seed=0;seed<80;seed++){
    const stages=late(seed).find(p=>p.id==='frog-finale').steps;
    const solo=stages.find(s=>s.name==='王的左右刀'), combo=stages.find(s=>s.name.includes('同時左右刀'));
    for(const s of [solo,combo]){
      const h=s.hazards.at(-1);
      assert.equal(s.cue,h.x>0?'→':'←');
      assert.ok(hit(h,[h.x,0]));
      assert.ok(!hit(h,[-h.x,0]));
      assert.ok(Object.values(s.targets).every(xy=>s.hazards.every(o=>!hit(o,xy))));
    }
    bossSides.add(combo.cue);
    const spawns=combo.props.map(p=>Math.sign(p.x));
    assert.equal(spawns[0],spawns[1]);
    frogCombinations.add(spawns[0]+':'+Math.sign(combo.targets.MT[1]));
    const key=combo.props.map(p=>`${p.x},${p.y},${p.label}`).join(';');
    (sameFrogs.get(key)??sameFrogs.set(key,new Set()).get(key)).add(combo.cue);
  }
  assert.deepEqual(bossSides,new Set(['←','→']));
  assert.equal(frogCombinations.size,4,'both adjacent east/west frog pairs can leave A or C safe');
  assert.ok([...sameFrogs.values()].some(s=>s.size===2),'independent boss side must remain visible for identical frog patterns');
});

test('Waves begins with a persistent A/B recording and moves the boss south', ()=>{
  for (const seed of ['left','right','record','disco']) {
    const waves=late(seed)[0].steps;
    const [setup,first]=waves, second=waves.find(w=>w.waveSecond);
    const face=setup.name.match(/放入 ([AB]) 面/)[1];
    assert.equal(first.status.MT,`已錄入 ${face} 面`);
    assert.equal(second.status.D4,`已錄入 ${face} 面`);
    assert.ok(waves.some(s=>s.name.includes(`播放 ${face} 面`)));
    assert.deepEqual(setup.boss,[0,0]);
    assert.ok(setup.bossTo[1]>0);
    assert.deepEqual(first.boss,setup.bossTo);
    assert.deepEqual(second.boss,first.boss);
    assert.equal(second.bossTo[0],0);
    assert.equal(waves[waves.indexOf(second)+1].boss[0],0);
  }
});

test('P2 frog and lamp share a radial: bait outward clips the dancer, correct off-axis bait passes', ()=>{
  for(const seed of [0,1,2,3,4,5]){
    const disco=late(seed).find(p=>p.id==='disco-frogs').steps.slice(0,2);
    for(const s of disco){
      const frog=s.checks.find(c=>c.kind==='bait');
      const lamp=s.checks.find(c=>c.kind==='near'&&Math.abs(c.x*frog.y-c.y*frog.x)<1e-6&&c.x*frog.x+c.y*frog.y>0);
      assert.ok(lamp,'matching same-color spotlight radial');
      const wrong={[frog.role]:[frog.x*1.5,frog.y*1.5]};
      assert.ok(resolve(s,{...s.targets,...wrong}).some(f=>f.who===lamp.roles[0]),'outward cone must clip its spotlight dancer');
      assert.deepEqual(resolve(s,s.targets),[]);
    }
  }
});

test('concurrent floor casts retain an upcoming parity early enough to cross, poses freeze just the dancers', ()=>{
  for(const seed of ['lights','rhythm','floor']){
    const p=late(seed), floor=p.find(x=>x.id==='final-floor').steps;
    const tiles=floor.filter(s=>s.name.includes('交替跳格'));
    assert.equal(tiles.length,8);
    for(const s of tiles) assert.deepEqual(s.floorDisplay,s.hazards);
    const casts=floor.filter(s=>s.name.includes('4 拍')||s.name.includes('8 拍')||s.name.includes('鋼鐵')||s.name.includes('月環'));
    assert.equal(casts.length,4);
    for(const s of casts){
      assert.ok(s.sec>=5/6.4,'at least one full-tile crossing once upcoming parity first appears');
      assert.deepEqual(s.floorDisplay,floor[floor.indexOf(s)+1].hazards);
    }
    assert.ok(floor.filter(s=>s.name.includes('歡慶時刻')).every(s=>!s.floorDisplay));
    const rounds=p.find(x=>x.id==='disco-frogs').steps.slice(0,2);
    for(const s of rounds){
      assert.deepEqual(s.freeze,s.checks.filter(c=>c.kind==='near').flatMap(c=>c.roles));
      assert.equal(s.freeze.length,4);
    }
    assert.equal(new Set(rounds.flatMap(s=>s.freeze)).size,8);
  }
});

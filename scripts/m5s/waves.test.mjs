import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolve, roles, dist} from '../../src/content/raids/m5s/realtime/rules.mjs';
import {waveSteps} from '../../src/content/raids/m5s/realtime/waves.mjs';
test('both numbered gaps and both rhythms work at real player speed, but crossing a live row fails',()=>{
  for(const variant of [false,true]) for(const pair of [false,true]) for(const a of [false,true]) for(const b of [false,true]) {
    const steps=waveSteps(variant,pair,a,b);
    const pos=Object.fromEntries(roles.map(r=>[r,[0,0]]));
    let t=228.804, row=0, beat=0, castStart=null, previousField=null;
    for(const s of steps) {
      assert.ok(s.sec>0.005);
      if (s.status?.MT && castStart===null) castStart=t;
      t+=s.sec;
      for(const k of roles){
        const src=pos[k], dst=s.targets[k], reach=s.sec*6.4, gap=dist(src,dst);
        pos[k]=gap<=reach?dst:dst.map((v,j)=>src[j]+(v-src[j])*reach/gap);
      }
      assert.deepEqual(resolve(s,pos),[]);
      if(row>0) assert.ok(s.hazards.length||s.floorDisplay?.length,'active fire overlay cannot disappear between packets');
      if(s.fireRow===8){
        assert.equal(beat,2);
        assert.ok(Math.abs(t-(236.304+8*2.1))<0.001);
        const expected=previousField.filter(h=>h.y<17.5).map(h=>({...h,y:h.y+5}));
        assert.deepEqual(s.hazards,expected);
        assert.ok(s.hazards.every(h=>h.y>-17.5));
        const {x,y}=s.hazards.find(h=>h.y===7.5);
        assert.ok(resolve(s,{...pos,D1:[x,y]}).some(f=>f.who==='D1'));
        assert.ok(previousField.some(h=>h.x===s.targets.D1[0]&&h.y===s.targets.D1[1]));
      } else if(s.hazards.length) {
        previousField=s.hazards;
        assert.equal(s.checks.length,0);
        assert.equal(s.fireRow,row);
        assert.ok(s.hazards.every(h=>h.y<=5*row-17.5));
        assert.ok(Math.abs(t-(236.304+row*2.1))<0.001);
        const gap=s.hazards.filter(h=>h.y===5*row-17.5).map(h=>(h.x+17.5)/5+1);
        if(row>0) {
          const previous=s.hazards.find(h=>h.y===5*(row-1)-17.5);
          assert.ok(previous);
          assert.ok(resolve(s,{...pos,D4:[previous.x,previous.y]}).some(f=>f.who==='D4'));
          assert.equal(s.hazards.filter(h=>h.y===-17.5).length,row===7?6:8);
        }
        const north=variant?[4,7]:[2,5], south=[3,6];
        const safe=row<4?north:row===4?[...new Set([...north,...south])].sort((a,b)=>a-b):south;
        assert.deepEqual([1,2,3,4,5,6,7,8].filter(col=>!gap.includes(col)),safe);
        const {x,y}=s.hazards[0];
        assert.ok(resolve(s,{...pos,D4:[x,y]}).some(f=>f.who==='D4'));
        row++;
      } else if (s.checks.length) {
        assert.ok(Math.abs(t-castStart-5)<0.001);
        assert.equal(s.status.MT,'王正在讀條：'+((beat ? !pair : pair) ? '4 拍節奏' : '8 拍節奏'));
        castStart=null;
        assert.ok(Math.abs(t-[242.454,250.611][beat++])<0.001);
        assert.ok(s.checks.length>0);
        assert.equal(new Set(s.floorDisplay.map(h=>h.y)).size,beat===1?4:8);
        assert.ok(resolve(s,{...pos,H1:[19.7,19.7],H2:[19.7,19.7]}).length>0);
      }
    }
    assert.equal(row,8);
    assert.equal(steps.filter(s=>s.fireRow!==null).length,9);
    assert.ok(Math.abs(t-253.760)<0.001);
    assert.equal(beat,2);
  }
});

test('assembled P2 preserves both the rhythm cast and loaded record for each role',async()=>{
  const {late}=await import('../../src/content/raids/m5s/realtime/late.mjs');
  for(let seed=0;seed<24;seed++){
    const phase=late(seed).find(p=>p.id==='waves');
    let t=0, cast=null, hits=0;
    for(const s of phase.steps){
      if(!s.name.includes('地火')&&!s.name.includes('拍節奏')) { t+=s.sec; continue; }
      for(const role of roles) assert.match(s.status[role],/已錄入 [AB] 面/);
      const visible=s.status.MT.match(/王正在讀條：([48]) 拍節奏/);
      if(visible && !cast) cast={time:t,beat:visible[1]};
      t+=s.sec;
      if(s.name.includes('拍節奏')){
        assert.ok(cast,'cast not surfaced in the assembled P2 steps');
        assert.ok(Math.abs(t-cast.time-5)<0.001);
        assert.match(s.name,new RegExp(cast.beat+' 拍節奏'));
        cast=null;
        hits++;
      }
    }
    assert.equal(hits,2);
  }
});

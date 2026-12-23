import test from 'node:test';import assert from 'node:assert/strict';
import p2 from '../../src/content/raids/top/realtime/p2.mjs';import {roles,resolve,rng,dist} from '../../src/content/raids/top/realtime/rules.mjs';
test('P2 variants and P2.5 actual hazards resolve across 128 seeds',()=>{
 const types=new Set();for(let i=0;i<128;i++)for(const section of p2(rng(i))[0].sections){const m={};for(const s of section.slice(1)){const p=structuredClone(s.targets);assert.deepEqual(resolve(s,p,m),[],s.name+' seed '+i);s.effects?.(p,m,s);if(s.name==='男女分身組合')types.add(s.props.map(x=>x.label).join(','));}}assert.equal(types.size,4);
});
test('P2 eye laser, incorrect pairing and arm/center violation fail based on actual coordinates',()=>{
 const sec=p2(rng('bad'))[0].sections,laser=sec[1].find(s=>s.name?.includes('八人散開')),p=structuredClone(laser.targets);p.MT=[0,0];assert(resolve(laser,p,{}).some(e=>e.who==='MT'&&e.msg.includes('光學射線')));
 const final=sec[3].at(-1),q=structuredClone(final.targets);q.H1=[0,0];assert(resolve(final,q,{}).some(e=>e.who==='H1'&&e.msg.includes('中央')));
 const spreader=roles.find(k=>final.status[k].includes('個人圈')),other=roles.find(k=>k!==spreader);const r=structuredClone(final.targets);r[other]=r[spreader];assert(resolve(final,r,{}).some(e=>e.who===other&&e.msg.includes('個人圈')));
});

test('P2.5 center is persistent after opening hit, including transient entry and safe exit',()=>{
 const steps=p2(rng('5:p2'))[0].sections[3].slice(1);
 assert(!steps[0].tickCheck); // not created until opening hit
 for(const s of steps.slice(1)){
  const transit=structuredClone(s.targets), exit=structuredClone(s.targets);
  transit.ST=[0,0];exit.ST=[-19,0];
  assert(s.tickCheck(transit,{},s.sec/2,s).some(e=>e.who==='ST'&&e.msg.includes('穿越中央')));
  assert(!s.tickCheck(exit,{},s.sec,s).some(e=>e.who==='ST'));
  assert(s.persistentAt({},s,0).some(h=>h.kind==='circle'&&h.x===0&&h.y===0&&h.r===6));
 }
});
test('Moogle source P2.5: white stack target is Bind, unmarked partner is Ignore; match equal numbers',()=>{
 for(let seed=0;seed<128;seed++){
 const s=p2(rng(seed))[0].sections[3].at(-1);
 const white=roles.filter(k=>s.status[k].includes('二人分攤')),partner=roles.filter(k=>s.status[k].includes('無狀態搭檔'));
 assert.equal(white.length,2);assert.equal(partner.length,2);
 for(const k of white){
  const n=s.status[k].match(/^鎖鏈([12])/)[1],other=partner.find(r=>s.status[r].startsWith('禁止'+n));
  assert(other);assert.deepEqual(s.targets[k],s.targets[other]);
  assert(s.checks.some(c=>c.kind==='stack'&&c.target===k&&c.roles.includes(other)));
 }
 }
});

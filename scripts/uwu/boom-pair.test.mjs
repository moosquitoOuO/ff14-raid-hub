import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrial,roles} from '../../src/content/raids/uwu/realtime/engine.js';
import phase from '../../src/content/raids/uwu/p5-ultima-late/simulator/phase.js';
const T=(role,seed=0)=>{const q=createTrial(phase,{role,seed,chapter:'boom'});q.start();return q;};
const move=(q,until,loc)=>{
 while(q.data().status==='running'&&q.data().time<until-1e-8){const p=q.data().player,goal=typeof loc==='function'?loc(q.snapshot()):loc||[p.x,p.y],dx=goal[0]-p.x,dy=goal[1]-p.y,d=Math.hypot(dx,dy),dt=Math.min(.02,until-q.data().time),k=Math.min(1,d/(29*dt));q.advance(dt,d?{x:dx/d*k,y:dy/d*k}:{});}
};
const unit=(s,id)=>s.units.find(u=>u.id===id);
const pair=(s,name)=>s.units.filter(u=>u.id.startsWith('purple'+name));
const logs=(s,name)=>s.logs.filter(l=>l.type==='damage'&&l.text.includes('紫球 '+name+' · '));
const nearest=(s,name)=>{
 const v=pair(s,name).sort((a,b)=>Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y))[0];
 return v?[v.x,v.y]:[s.player.x,s.player.y];
};
const prep=(q,xy)=>{move(q,2.5,xy);if(q.data().role==='ST')q.action('utility');move(q,4,undefined);const p=q.snapshot().player;assert.equal(pair(q.snapshot(),'').length,0);move(q,4.8,undefined);return p;};
const sector=r=>r==='MT'?'AB':r==='ST'?'BC':'CD';
const start=r=>r==='MT'?[17,-17]:r==='ST'?[16,17]:[-16,17];
test('3111 source deadlines and live tethers: knockback first, four pairs only, AD long',()=>{
 const q=T('MT');const old=start('MT');move(q,3.99,old);const pre=q.snapshot().player;move(q,4,undefined);const post=q.snapshot().player;assert.ok(Math.abs(Math.hypot(post.x-pre.x,post.y-pre.y)-24)<.02);assert.equal(pair(q.snapshot(),'').length,0);move(q,4.8,undefined);
 const s=q.snapshot();assert.equal(pair(s,'').length,8);for(const name of ['AB','AD','BC','CD']){const a=unit(s,'purple'+name+0),b=unit(s,'purple'+name+1);assert.equal(a.tetherUnit,b.id);assert.equal(b.tetherUnit,undefined);assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-(name==='AD'?60:24))<.02);}
});
for(const role of roles)for(const seed of [0,2584])test(role+' seed '+seed+' assigns exactly one damage per pair, both vanish while other pairs resolve',()=>{
 const q=T(role,seed),first=sector(role);prep(q,start(role));q.action('guard');
 move(q,8.79,s=>nearest(s,first));let s=q.snapshot();assert.equal(s.status,'running',s.resolution);assert.equal(pair(s,first).length,0);assert.equal(logs(s,first).length,1);assert.ok(logs(s,first)[0].time<8.8);
 if(role==='MT'){move(q,12.5,s=>nearest(s,'AD'));q.action('guard');move(q,16.79,s=>nearest(s,'AD'));s=q.snapshot();assert.equal(s.status,'running',s.resolution);assert.equal(pair(s,'AD').length,0);assert.equal(logs(s,'AD').length,1);assert.ok(logs(s,'AD')[0].time<16.8);}
 move(q,26,[0,-70]);s=q.snapshot();assert.equal(s.status,'cleared',s.resolution);assert.equal(pair(s,'').length,0);assert.equal(s.logs.filter(l=>l.type==='damage'&&/紫球 (AB|AD|BC|CD) · /.test(l.text)).length,role==='MT'?2:1);
});
test('undetonated AB pair converges at source 4 seconds, not delayed',()=>{
 const q=T('MT');prep(q,start('MT'));move(q,8.799,undefined);assert.equal(q.snapshot().status,'running');move(q,8.81,undefined);const s=q.snapshot();assert.equal(s.status,'failed');assert.match(s.resolution,/AB 紫球未處理/);assert.ok(Math.abs(s.time-8.8)<.02);
});
test('AD remains independent: after AB succeeds, unused NW window expires at 12s',()=>{
 const q=T('MT');prep(q,start('MT'));q.action('guard');move(q,8.7,s=>nearest(s,'AB'));assert.equal(pair(q.snapshot(),'AB').length,0);move(q,16.79,undefined);assert.equal(q.snapshot().status,'running');move(q,16.82,undefined);assert.match(q.snapshot().resolution,/AD 紫球未處理/);assert.ok(Math.abs(q.snapshot().time-16.8)<.02);
});
test('MT cannot contact AD out of order',()=>{
 const q=T('MT');prep(q,[-18,-18]);move(q,8.79,s=>nearest(s,'AD'));assert.equal(q.snapshot().status,'failed');assert.match(q.snapshot().resolution,/必須完成 AB/);
});
test('ST physically touching NE instead of own SE is rejected',()=>{
 const q=T('ST');prep(q,[17,-17]);move(q,8.79,s=>nearest(s,'AB'));assert.equal(q.snapshot().status,'failed');assert.match(q.snapshot().resolution,/非分工者|撞錯紫球/);
});
test('CD early solo hit before team gathers is rejected',()=>{
 const q=T('H1');prep(q,[-30,18]);move(q,5.04,s=>nearest(s,'CD'));assert.equal(q.snapshot().status,'failed');assert.match(q.snapshot().resolution,/紫球分攤組未集合/);
});

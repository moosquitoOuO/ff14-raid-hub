import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { makeGame,step,SPEED,SPRINT,applyHit } from '../../public/workshop/tea1211-3d/rules.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const expected=JSON.parse(fs.readFileSync(new URL('./reference-1211-traces.json',import.meta.url),'utf8'));
const canonical=a=>a.map(n=>(Math.abs(n)<1e-9?0:n).toFixed(7)).join(',');
const input=(extra={})=>({mx:0,my:0,face:null,turn:0,demo:false,...extra});
function row(g,n){
 return [g.pattern,n,g.t,...g.actors.flatMap(a=>[a.x,a.y,a.face,a.vulnUntil,a.armUntil,a.mistakes.length,+a.dead]),g.booms.filter(b=>b.done).length,g.lcs.filter(l=>l.doneC).length,g.lcs.filter(l=>l.doneD).length,+g.over];
}
test('Generated model remains exactly the pinned validated TS model',()=>{
 execFileSync(process.execPath,[path.join(root,'scripts/workshop/generate-1211-rules.mjs'),'--check'],{cwd:root,stdio:'inherit'});
});
for(let p=1;p<=4;p++)for(let n=1;n<=8;n++)test('Validated demo trace '+p+'/'+n,()=>{
 const g=makeGame(p,n,true), samples=[];let j=0;
 while(!g.over&&j<5000){step(g,1/120,input({demo:true}));if(++j%60===0||g.over)samples.push(canonical(row(g,n)))}
 const e=expected.traces[p+'/'+n];
 assert.equal(samples.length,e.rows);assert.equal(createHash('sha256').update(samples.join('\n')).digest('hex'),e.sha256);
 assert.ok(g.over);assert.ok(g.actors.every(a=>!a.dead&&a.mistakes.length===0));assert.ok(g.booms.every(b=>b.done));assert.ok(g.lcs.every(l=>l.doneC&&l.doneD));
});
test('Manual movement, facing, immunity, vulnerability and failure',()=>{
 let g=makeGame(2,1,false),a=g.actors[0],x=a.x,y=a.y;
 for(let j=0;j<120;j++)step(g,1/120,input({mx:1}));
 assert.ok(Math.abs(Math.hypot(a.x-x,a.y-y)-SPEED)<1e-9);assert.equal(a.face,Math.PI/2);
 step(g,.02,input({turn:2.6}));assert.ok(Math.abs(a.face-(Math.PI/2+.052))<1e-9);
 x=a.x;y=a.y;a.sprintUntil=g.t+10;step(g,.02,input({my:1}));assert.ok(Math.abs(Math.hypot(a.x-x,a.y-y)-SPEED*SPRINT*.02)<1e-9);
 g=makeGame(2,1,false);while(!g.over)step(g,1/120,input());assert.ok(g.actors[0].dead);
 g=makeGame(1,1,false);a=g.actors[0];Object.assign(a,{x:.90,y:0,face:Math.PI/2});applyHit(g,a,{x:.78,y:0},true,'追擊者扇形斬');assert.ok(g.over&&a.dead&&a.kb?.left>0);
 g=makeGame(1,1,false);a=g.actors[0];Object.assign(a,{x:.90,y:0,face:Math.PI/2,armUntil:6});applyHit(g,a,{x:.78,y:0},true,'追擊者扇形斬');assert.ok(!g.over&&!a.kb);applyHit(g,a,{x:.78,y:0},true,'追擊者突進');assert.ok(g.over&&a.dead);
 g=makeGame(1,2,false);a=g.actors[1];Object.assign(a,{x:0,y:.55,face:0});applyHit(g,a,{x:0,y:.8},true,'追擊者突進');assert.ok(!g.over&&!a.kb);
 g=makeGame(1,4,true);a=g.actors[3];applyHit(g,a,{x:.2,y:0},false,'追擊者扇形斬');assert.ok(!g.over&&a.mistakes.length>0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline='2ed4766af3764d30655e68ec3484985412699ba8';
const paths=[
 'p1-living-liquid/simulator/index.html',
 'p15-1211/simulator/tea-1211-simulator.html',
 'p2-sep/simulator/index.html',
 'p3-inception/simulator/index.html',
 'p4-perfect/simulator/ff14-tea-p4-simulator.html'
].map(x=>'src/content/raids/tea/'+x);
const sha=s=>createHash('sha256').update(s).digest('hex');
const scripts=s=>Array.from(s.matchAll(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/g),m=>m[0]).filter(x=>!x.startsWith('<script id="tea-shell-theme">')).map(x=>sha(x));
test('all 5 source entries contain the same DSR-style shell and original executable scripts exactly',()=>{
 const css=readFileSync('src/content/raids/tea/simulator-shell.css','utf8').trimEnd();
 for(const path of paths){
  const old=execFileSync('git',['show',baseline+':'+path],{encoding:'utf8'});
  const fresh=readFileSync(path,'utf8');
  assert.notEqual(old,fresh,path+' should be redesigned');
  assert.deepEqual(scripts(fresh),scripts(old),path+' original script bytes/attributes changed');
  if(path.includes('/p3-'))assert.equal(fresh.match(/<script id="tea-shell-theme">([^<]*)<\/script>/)?.[1],'window.addEventListener("storage",e=>{if(e.key==="ff14-raid-portal-theme"&&(e.newValue==="light"||e.newValue==="dark"))document.documentElement.dataset.theme=e.newValue;});');
  else assert.ok(!fresh.includes('<script id="tea-shell-theme">'));
  assert.equal(fresh.match(/<style id="tea-shared-shell">\n([\s\S]*?)\n<\/style>/)?.[1],css,path+' stale CSS');
  // All original static IDs survive, even P2 status/cast nodes moved to readout.
  const removeScripts=s=>s.replace(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>/g,'').replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/g,'');
  const ids=s=>Array.from(removeScripts(s).matchAll(/\bid="([^"]+)"/g),m=>m[1]).sort();
  assert.deepEqual(ids(fresh).filter(x=>!['tea-shared-shell','tea-settings-open','tea-shell-theme'].includes(x)),ids(old));
  assert.equal(fresh.match(/class="tea-shell-heading"/g).length,1);
 }
});
test('no engine or original bundled source changed (including the human-validated 1211 source)',()=>{
 const files=[
 'p15-1211/simulator/sim_app.tsx','p15-1211/simulator/sim_entry.tsx',
 'p3-inception/simulator/engine.mjs','p3-inception/simulator/app.js','p3-inception/simulator/styles.css',
 'p4-perfect/simulator/simulator.tsx','p4-perfect/simulator/grok-canvas.ts','p4-perfect/simulator/entry.tsx'
 ].map(x=>'src/content/raids/tea/'+x);
 for(const path of files){
   const old=execFileSync('git',['show',baseline+':'+path]);
   const fresh=readFileSync(path);
   assert.equal(sha(fresh),sha(old),path);
 }
});

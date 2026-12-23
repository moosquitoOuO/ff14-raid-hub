import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline='84e96f42c07946b0688bfc887829ab6bc1d02bed';
const phases=[
 ['p1','p1-living-liquid/simulator/index.html'],
 ['p15','p15-1211/simulator/tea-1211-simulator.html'],
 ['p2','p2-sep/simulator/index.html'],
 ['p3','p3-inception/simulator/index.html'],
 ['p4','p4-perfect/simulator/ff14-tea-p4-simulator.html']
];
const sha=s=>createHash('sha256').update(s).digest('hex');
const path=rel=>'src/content/raids/tea/'+rel;
const strip=s=>s.replace(/<!-- TEA-NATIVE:START -->[\s\S]*?<!-- TEA-NATIVE:END -->/g,'');
const scripts=s=>Array.from(strip(s).matchAll(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/g),m=>sha(m[0]));
const old=rel=>execFileSync('git',['show',baseline+':'+path(rel)],{encoding:'utf8'});
const fresh=rel=>readFileSync(path(rel),'utf8');
test('native presentation script and CSS are identical across all five standalone engines',()=>{
 const css=fresh('simulator-shell.css').trimEnd(), native=fresh('native-shell.js').trimEnd();
 for(const [phase,rel] of phases){
   const before=old(rel),now=fresh(rel);
   assert.equal(now.match(/<style id="tea-shared-shell">\n([\s\S]*?)\n<\/style>/)?.[1],css,phase);
   assert.equal(now.match(/<!-- TEA-NATIVE:START --><script>([\s\S]*?)\n<\/script><!-- TEA-NATIVE:END -->/)?.[1],native,phase);
   assert.equal(now.match(/<!-- TEA-HEADING:START -->/g).length,1,phase);
   const ids=s=>Array.from(s.replace(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>/g,'').replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/g,'').matchAll(/\bid="([^"]+)"/g),m=>m[1]).sort();
   for(const id of ids(before))assert.ok(ids(now).includes(id),phase+' missing original engine ID '+id);
   if(['p1','p15'].includes(phase))assert.deepEqual(scripts(now),scripts(before),phase+' human-validated or unchanged engine script should be byte-identical');
 }
});
test('1211 all original engine source and standalone bundled script retained byte-identically',()=>{
 for(const rel of ['p15-1211/simulator/sim_app.tsx','p15-1211/simulator/sim_entry.tsx'])assert.equal(sha(fresh(rel)),sha(old(rel)),rel);
 const rel=phases.find(([p])=>p==='p15')[1];
 assert.deepEqual(scripts(fresh(rel)),scripts(old(rel)));
});

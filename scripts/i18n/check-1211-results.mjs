import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import {root} from "./paths.mjs";
const simulator="sims/tea/p15-1211/tea-1211-simulator.html";
const tc=fs.readFileSync(path.join(root,"dist",simulator),"utf8"),en=fs.readFileSync(path.join(root,"dist/en",simulator),"utf8");
// Exercise the actual compiled result function, not a reimplementation of the counters.
// If the standalone bundle is recompiled and minified identifiers change, this test
// intentionally fails rather than silently accepting unmatched display-message logic.
function summary(s){
 const i=s.indexOf("function Hm("),j=s.indexOf("var Qm=",i);assert.ok(i>=0&&j>i,"Update fixture for recompiled validated 1211 bundle");
 return vm.runInNewContext(s.slice(i,j)+";Hm",{Wm:()=>""});
}
const tcFn=summary(tc),enFn=summary(en);
for(const fail of [
 {id:1,tc:"被第1次爆炸擊中",en:"Hit by explosion #1"},
 {id:5,tc:"被第5次爆炸擊中",en:"Hit by explosion #5"},
 {id:0,tc:"帶著魔法受傷又被追擊者擊中（死亡）",en:"Hit again with Magic Vulnerability Up (dead)"},
])for(const role of [1,2]){
 const state={t:20,pattern:0,lcs:Array.from({length:4},()=>({doneC:true,doneD:true,cleave:6,dash:7})),booms:Array.from({length:10},(_,i)=>({idx:i+1,done:i<5,centers:i===4||i===9?[0]:[0,1]}))};
 const logTC={text:role+"號"+(role===1?"未開防擊退 (Q)，被":"沒有面向追擊者、也未開防擊退 (Q)，被")+"追擊者擊退"};
 const logEN={text:role+"#"+(role===1?"No knockback immunity (Q), knocked back by ":"Not facing Cruise Chaser and no knockback immunity (Q), knocked back by ")+"Cruise Chaser"};
 const a=tcFn({...state,result:"失敗 — "+fail.tc,log:[logTC]},{n:role,mistakes:[]},"挑戰");
 const b=enFn({...state,result:"Failed — "+fail.en,log:[logEN]},{n:role,mistakes:[]},"Challenge");
 assert.deepEqual(Array.from(a.checks,c=>c.ok),Array.from(b.checks,c=>c.ok));
 assert.equal(a.count,b.count);assert.equal(b.reasons[0],fail.en);assert.match(b.checks[2].detail,/1 times/);
 if(fail.id===1)assert.match(b.checks[4].detail,/Hit 1 times/);
 if(fail.id===5)assert.match(b.checks[5].detail,/Hit 1 times/);
 if(fail.id===0)assert.equal(b.checks[0].ok,false);
}
assert.match(en,/Time\\s\*\(\[\\d\.\]\+\)/,"English timer regex missing");
console.log("PASS 1211 canonical vs English failure counters: odd/even outer, center and double-hit deaths; localized timer regex present");

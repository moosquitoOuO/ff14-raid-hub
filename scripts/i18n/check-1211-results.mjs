import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {root} from "./paths.mjs";
const simulator="sims/tea/p15-1211/tea-1211-simulator.html";
const tc=fs.readFileSync(path.join(root,"dist",simulator),"utf8"),en=fs.readFileSync(path.join(root,"dist/en",simulator),"utf8");
// The reviewed 2D teaching recompile changes minified names but leaves these
// two source sections byte-for-byte identical to the pre-teaching validated model
// (2d82dbb). Keep an explicit source guard as well as the compiled fixture.
const source=fs.readFileSync(path.join(root,"src/content/raids/tea/p15-1211/simulator/sim_app.tsx"),"utf8");
for(const [start,end,expected] of [
 ["// ===== 機制資料","// ===== 早八健康步道｜統一風格","1f308bf4e94742d66a3d5cbe69c193b6782e30ee04cab14fb183f899744ed95c"],
 ["const LINE_OF:","const PATTERN_NAMES","a758ca5b4df1c81737585c3ae807f1c1011ecae6f6905575feb941e32e3418fd"]
]){
 const i=source.indexOf(start),j=source.indexOf(end,i);assert.ok(i>=0&&j>i,"Validated 1211 source boundary changed");
 assert.equal(createHash("sha256").update(source.slice(i,j)).digest("hex"),expected,"Validated 1211 source changed; review mechanics/result fixtures");
}
// Exercise the actual compiled result function, not a reimplementation of the counters.
// If the standalone bundle is recompiled and minified identifiers change, this test
// intentionally fails rather than silently accepting unmatched display-message logic.
function summary(s){
 const i=s.indexOf("function nt("),j=s.indexOf("let rt=",i);assert.ok(i>=0&&j>i,"Update fixture for recompiled validated 1211 bundle");
 return vm.runInNewContext(s.slice(i,j)+";nt",{et:()=>""});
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

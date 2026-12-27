import assert from "node:assert/strict";
import {test} from "node:test";
import {parseNetworkLog, players, playerEvents, deathContext,repeatedDeathSources,MAX_FILE_BYTES,MAX_LINES,parseNetworkLogAsync,LogError,elapsed} from "../../src/lib/logAnalysis.ts";
import {fixture,SELF,OTHER,BOSS,line,snapshot,result,cast,death} from "./fixture.mjs";
test("segments complete fight by line 260, actor ID and job, action/resolve sequence match per target",()=>{
 const a=parseNetworkLog(fixture),f=a.fights[0];
 assert.equal(a.fights.length,2); assert.equal(f.kind,"combat"); assert.equal(f.exactStart,true);assert.equal(f.exactEnd,true);assert.equal(players(f)[0].id,SELF);assert.equal(players(f)[0].job,21);
 const own=playerEvents(f,SELF);
 const r=own.find(e=>e.type==="resolve"&&e.sequence==="1234");
 assert.equal(r.hp,2000);assert.equal(r.maxHp,5000);assert.equal(r.shield,20);assert.equal(r.target,SELF);assert.equal(r.source,BOSS);assert.ok(r.matchedLine);
 const unmatched=own.find(e=>e.sequence==="FF");assert.equal(unmatched.source,undefined);
 const d=own.filter(e=>e.type==="death");assert.equal(d.length,2);assert.equal(repeatedDeathSources(f,SELF)[0][1],2);
 assert.ok(deathContext(f,SELF,d[0]).every(e=>e.t<=d[0].t&&e.line<d[0].line));assert.equal(elapsed(d[0].t,f.start),"0:07.0");
 assert.equal(a.fights[1].events.filter(e=>e.type==="death")[0].target,OTHER);
});
test("no 260: partial zone segment; ambiguous and cross-segment resolutions never joined",()=>{
 const a=parseNetworkLog([line("01",0,"AB","Zone A"),line("02",0,SELF,"Synthetic Self"),snapshot(1,"AA",SELF),snapshot(2,"AA",SELF),result(3,"AA",SELF,"0"),line("01",4,"AC","Zone B"),result(5,"AA",SELF,"0"),death(6,SELF)].join("\n"));
 assert.equal(a.fights.length,2);assert.equal(a.fights[0].kind,"segment");assert.equal(a.fights[0].exactStart,false);
 assert.equal(a.fights[0].events.at(-1).matchedLine,undefined);assert.equal(a.fights[1].events[0].matchedLine,undefined);
});
test("reject malformed formats and oversized input; invalid rows do not produce fake numeric values",()=>{
 assert.throws(()=>parseNetworkLog("Not a log"), e=>e instanceof LogError&&e.code==="format");
 assert.throws(()=>parseNetworkLog("x".repeat(MAX_FILE_BYTES+1)), e=>e.code==="size");
 const a=parseNetworkLog([cast(2),result(3,"11",SELF,"99999","101"),result(1,"11",SELF,"0"),"25|malformed"].join("\n"));
 assert.equal(a.invalid,2);assert.equal(a.fights[0].events[1].hp,undefined);assert.equal(a.fights[0].events[1].shield,undefined);
});
test("untrusted names and labels remain literal strings, no interpretation",()=>{
 const a=parseNetworkLog(fixture);assert.ok(a.fights[0].events.some(e=>e.ability==="<img src=x onerror=alert(1)>"));assert.ok(a.fights[0].events.some(e=>e.type==="status-add"));
});
test("strict player prefix, no silent loss outside game combat, and first clipped combat is partial",()=>{
 const alt="1F000001";
 const a=parseNetworkLog([line("01",0,"AB","Zone"),line("02",0,alt,"Not player"),line("02",0,SELF,"Synthetic Self"),
  line("260",0,"0","0","1","1"),death(1,SELF),death(2,alt),
  line("260",3,"1","1","1","1"),cast(4),line("260",5,"0","0","1","1"),
  death(6,SELF),line("260",7,"1","0","1","0"),death(8,SELF)].join("\n"));
 assert.deepEqual(a.fights.map(f=>f.kind),["outside","combat","outside"]);
 assert.equal(a.fights[0].events.length,2); assert.equal(a.fights[2].events.length,2);
 assert.deepEqual(players(a.fights[0]).map(p=>p.id),[SELF]); assert.equal(a.invalid,1);
 const b=parseNetworkLog([line("260",0,"1","1","1","1"),cast(1),line("260",2,"0","0","1","1")].join("\n"));
 assert.equal(b.fights[0].exactStart,false);
});
test("same-key adversarial volume is linear and ambiguous; expired old candidate permits unique recent one",()=>{
 const count=20_000, repeated=Array.from({length:count},(_,i)=>snapshot(1,"ABCD",SELF,`Synthetic attack ${i}`));
 const start=performance.now();
 const a=parseNetworkLog([cast(0),...repeated,result(2,"ABCD",SELF,"0")].join("\n"));
 const elapsed=performance.now()-start; assert.equal(a.fights[0].events.length,count+2);assert.equal(a.fights[0].events.at(-1).matchedLine,undefined);
 assert.ok(elapsed<10000,`20k same-key rows took ${elapsed.toFixed(0)}ms`);
 const b=parseNetworkLog([snapshot(1,"ABCD",SELF),snapshot(34,"ABCD",SELF),result(35,"ABCD",SELF,"0")].join("\n"));
 assert.equal(b.fights[0].events.at(-1).matchedLine,2);
 const dup=parseNetworkLog([snapshot(1,"ABCD",SELF),snapshot(1,"ABCD",SELF),result(2,"ABCD",SELF,"0")].join("\n"));
 assert.equal(dup.fights[0].events.at(-1).matchedLine,1);
});

test("invalid future rows cannot poison subsequent valid evidence",()=>{
 const a=parseNetworkLog([cast(1),line("20",59,"invalid","bad"),cast(2),line("25",58,"invalid","bad"),death(3,SELF)].join("\n"));
 assert.equal(a.invalid,2); assert.equal(a.fights[0].events.length,3); assert.equal(a.fights[0].events.at(-1).type,"death");
});

test("strict calendar, clock and civil timezone offsets; leap days and valid offset are accepted",()=>{
 const row=(date)=>cast(1).replace("2026-12-01T12:00:01.0000000+00:00",date);
 const a=parseNetworkLog([
  row("2026-02-28T12:00:01.0000000+00:00"),
  row("2026-02-30T12:00:01.0000000+00:00"),
  row("2026-02-28T24:00:00.0000000+00:00"),
  row("2026-02-28T12:00:01.0000000+14:01"),
  row("2026-02-28T12:00:01.0000000+00:60"),
  row("2026-02-28T12:00:01.0000000+15:00"),
  row("2026-02-28T12:00:01.0000000+00:00"),
 ].join("\n"));
 assert.equal(a.invalid,5);assert.equal(a.fights[0].events.length,2);
 const b=parseNetworkLog([row("2024-02-29T01:00:01.0000000-08:00"),row("2024-03-01T00:00:01.0000000+14:00"),row("2024-03-01T00:00:02Z")].join("\n"));
 assert.equal(b.invalid,0);assert.equal(b.fights[0].events.length,3);
 assert.equal(b.fights[0].events[0].t,Date.parse("2024-02-29T09:00:01Z"));
 const c=parseNetworkLog([row("1900-02-29T00:00:00Z"),row("2000-02-29T00:00:00Z")].join("\n"));
 assert.equal(c.invalid,1);assert.equal(c.fights[0].events.length,1);
});

test("blank-line storm bounded, line numbers and CRLF/BOM semantics preserved",()=>{
 assert.throws(()=>parseNetworkLog("\n".repeat(MAX_FILE_BYTES)), e=>e instanceof LogError&&e.code==="lines");
 assert.throws(()=>parseNetworkLog("\n".repeat(MAX_LINES)+cast(1)),e=>e.code==="lines");
 const a=parseNetworkLog("\uFEFF\r\n\r\n"+cast(1)+"\r\n"+death(2,SELF)+"\n");
 assert.deepEqual(a.fights[0].events.map(e=>e.line),[3,4]);
 const b=parseNetworkLog("x".repeat(32769)+"\n"+cast(1)); assert.equal(b.skipped,1); assert.equal(b.fights[0].events[0].line,2);
});
test("async parser yields and cancellation stops scan before result",async()=>{
 const input=Array(10000).fill(cast(1)).join("\n");
 let cancelled=false;setTimeout(()=>{cancelled=true;},0);
 assert.equal(await parseNetworkLogAsync(input,()=>cancelled),undefined);
 assert.deepEqual(await parseNetworkLogAsync(fixture,()=>false),parseNetworkLog(fixture));
});
test("zone metadata does not multiply across 999 tiny combats; referenced actors retain job metadata",()=>{
 const metadata=(actor,name,job,t=0)=>line("03",t,actor,name,job,"100","00","0","","0","0","5000","5000","0","0","","","0","0","0","0");
 const unrelated=Array.from({length:1998},(_,i)=>metadata("10"+(i+100).toString(16).padStart(6,"0").toUpperCase(),"Synthetic unrelated "+i,"15"));
 const pulls=Array.from({length:999},(_,i)=>[line("260",1,"1","1","1","1"),cast(1),line("260",1,"0","0","1","1")].join("\n"));
 const a=parseNetworkLog([line("02",0,SELF,"Synthetic Self"),...unrelated,...pulls].join("\n"));
 assert.equal(a.fights.length,999);assert.equal(a.fights.reduce((n,f)=>n+f.actors.size,0),1998);
 assert.ok(a.fights.every(f=>players(f).length===1&&players(f)[0].id===SELF));
 const b=parseNetworkLog([line("02",0,SELF,"Synthetic Self"),metadata(SELF,"Synthetic Self","15"),line("260",0,"0","0","1","1"),line("260",1,"1","1","1","1"),cast(2),line("260",3,"0","0","1","1"),metadata(SELF,"Synthetic Self","24",4),line("260",5,"1","1","1","1"),cast(6),line("260",7,"0","0","1","1")].join("\n"));
 assert.equal(players(b.fights[0])[0].job,0x15);assert.equal(players(b.fights[1])[0].job,0x24);
});

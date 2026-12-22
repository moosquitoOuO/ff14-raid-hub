import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
const code=fs.readFileSync(new URL("../src/content/raids/tea/p1-living-liquid/simulator/index.html",import.meta.url),"utf8").split("<script>")[1].split("const CN=")[0];
function run(body){let c={document:{getElementById:()=>({getContext:()=>({}),value:"0"})},console};vm.createContext(c);return JSON.parse(vm.runInContext(code+"\n"+body,c));}
test("Every role's timed route with actual human movement, skill input, all six ball pairs and eight rotations",()=>{
 const result=run(`
let result=[];for(const r of roles)for(let pattern=0;pattern<360;pattern+=45)for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
 selected=r;mode="challenge";let s=make();s.state="running";s.deg=pattern;s.orbPair=[i,j];
 // Use actual manual control interface, not auto-player mode; at each input frame move to the next strategy waypoint.
 while(s.state==="running"&&s.t<71){autoActions(s,r);tick(s,.02,route(r,s.t+.02));}
 result.push({r,pattern,i,j,state:s.state,mistakes:s.mistakes,t:s.t});
}JSON.stringify(result)`);
 for(const row of result)assert.equal(row.state,"passed",JSON.stringify(row));assert.equal(result.length,384);
});
test("Stationary tank without mitigation fails opening and missing hand pickup fails palm",()=>{
 let result=run(`selected="MT";mode="challenge";let s=make();s.state="running";while(s.state==="running"&&s.t<13)tick(s,.02);let first=s.mistakes;
 selected="ST";s=make();s.state="running";while(s.state==="running"&&s.t<36){tick(s,.02,route("ST",s.t));}JSON.stringify([first,s.mistakes])`);
 assert.match(result[0].join(),/未開減傷/);assert.match(result[1].join(),/張掌/);
});
test("Missing movement, missing invuln, late shield, missing doll pull, unsafe ball contact",()=>{
 let result=run(`let results={};for(const [r,scenario] of [["D3","still"],["MT","inv"],["H2","shield"],["H1","doll"],["D1","orb"]]){
 selected=r;mode="challenge";let s=make();s.state="running";s.orbPair=[1,2];
 while(s.state==="running"&&s.t<71){if(scenario==="inv")s.actors[r].uses.autoinv=true;if(scenario==="shield")s.actors[r].uses.autoshield=true;if(scenario==="doll")s.actors[r].uses.autodoll=true;
 autoActions(s,r);let goal=route(r,s.t+.02);
 if(scenario==="still"&&s.t>33&&s.t<38)goal=V[0];
 if(scenario==="orb"&&s.t>41.7&&s.t<49)goal=s.orbs[0]?.p||goal;
 tick(s,.02,goal);}
 results[scenario]=s.mistakes;
 }JSON.stringify(results)`);
 assert.match(result.still.join(),/可見扇/);assert.match(result.inv.join(),/無敵/);assert.match(result.shield.join(),/團盾/);assert.match(result.doll.join(),/小怪/);assert.match(result.orb.join(),/水球/);
});
test("Cardinal geometry is orthogonal, second Exhaust persists, and H1 can physically feed a high-HP doll",()=>{
 const result=run(`selected="H1";mode="challenge";let s=make();s.state="running";s.orbPair=[0,2];
 const geometry=s.cols;
 while(s.state==="running"&&s.t<54){autoActions(s,selected);let goal=s.t>42?add(s.body.p,[0,.07]):route(selected,s.t+.02);tick(s,.02,goal);}
 const feed=s.mistakes;
 s=make();s.state="running";for(const r of roles)s.actors[r].p=[0,.95];
 s.actors.H1.p=copy(s.dolls[0].p);s.t=39.7;steam(s);const first=s.actors.H1.exhaust;
 s.t=50.3;steam(s);JSON.stringify({geometry,first,second:s.actors.H1.exhaust,feed,steam:s.mistakes})`);
 assert.deepEqual(result.geometry,[[0,-.76],[-.76,0],[.76,0]]);
 assert.equal(result.first,1);assert.equal(result.second,2);assert.match(result.steam.join(),/跨輪/);
 assert.match(result.feed.join(),/高血量小怪/);
});

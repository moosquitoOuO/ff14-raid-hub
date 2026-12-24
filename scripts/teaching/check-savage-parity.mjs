// Compares the original and coached challenge UI's actual fixed-step simulation.
// DOM display methods are inert; original engine modules are imported unchanged.
// Run npm run sync-content first.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const BASE=process.env.PARITY_BASE||'2d82dbb312de0f2bfb695b7a2dbadca7aba9081f';
const stable=x=>JSON.stringify(x,(_,v)=>v instanceof Set?[...v]:v instanceof Map?[...v]:typeof v==='function'?v.toString():v);
function dom(){
 const elements=new Map();
 const get=id=>{
  if(!elements.has(id))elements.set(id,{value:'',textContent:'',dataset:{},children:[],replaceChildren(...x){this.children=x;this.value=x[0]?.value||'';},prepend(x){this.children.unshift(x);},focus(){},addEventListener(){},getContext(){return {};},setAttribute(){}});
  return elements.get(id);
 };
 return {getElementById:get,documentElement:{dataset:{}},addEventListener(){},querySelectorAll(){return []},createElement(){return get(Symbol());}};
}
async function compile(raid,source){
 const synced=path.resolve('public/sims',raid);
 let parameters=[],vals=[];
 for(const mm of source.matchAll(/^import \{([^}]+)\} from '([^']+)';?/gm)){
  const m=await import(pathToFileURL(path.resolve(synced,mm[2])).href);
  for(const binding of mm[1].split(',').map(s=>s.trim())){parameters.push(binding);vals.push(m[binding]);}
 }
 const sim=source.substring(0,source.indexOf('function circle(')).replace(/^import .*$/gm,'');
 const tail=raid==='m6s'?',facing,paths,lost':raid==='m8s'?',gate':'';
 const setup=new Function(...parameters,'document','location','Option','addEventListener','coach',sim+
  `setPhases(q.get('phase'));start();
   return {input(n){keys.clear();if(n%320<60)keys.add('KeyW');else if(n%320<120)keys.add('KeyD');if(n%47===0){${raid==='m6s'?"action('attack');":raid==='m7s'?'raidAction();':raid==='m8s'?'provoke();':''}}},
   tick,done:()=>state==='done',read:()=>({state,elapsed,index,t,pos,fails,mistakes,mem,flash,frozen${tail}})};`);
 return (phase,role,seed)=>setup(...vals,dom(),{search:'?phase='+phase+'&role='+role+'&seed='+seed},class Option{constructor(text,value){this.text=text;this.value=value;}},()=>{}, {enabled:false,paused:false,reset(){},updateOutcome(){}});
}
let checks=0,fullRuns=0;
for(const [raid,n] of Object.entries({m5s:3,m6s:5,m7s:3,m8s:7})){
 const file='src/content/raids/'+raid+'/realtime/ui.mjs';
 const before=await compile(raid,execFileSync('git',['show',BASE+':'+file],{encoding:'utf8'}));
 const after=await compile(raid,fs.readFileSync(file,'utf8'));
 for(let p=1;p<=n;p++){
  const full=(raid==='m5s'&&p===2)||(raid==='m6s'&&[3,4].includes(p))||(raid==='m7s'&&p===3)||(raid==='m8s'&&[2,5,7].includes(p));
  for(const role of full?['MT','D4']:['H2']){
   const a=before('p'+p,role,'82117'),b=after('p'+p,role,'82117');
   assert.equal(stable(a.read()),stable(b.read()));
   let i=0;for(;i<(full?150000:480)&&!a.done();i++){
    a.input(i);b.input(i);a.tick();b.tick();
    if(i%120===0||a.done()){assert.equal(stable(a.read()),stable(b.read()),raid+'/p'+p+' '+role+' tick '+i);checks++;}
   }
   if(full){assert.ok(a.done()&&b.done(),'full run');fullRuns++;}
   console.log(raid+'/p'+p,role,i,'ticks match');
  }
 }
}
console.log({checks,fullRuns});

// Produce a pure adapter around the existing authoritative FRU fixed-tick
// engine. Changes are limited to input/face handling and replacing UI logging
// with result records. The canonical 2D source remains unmodified.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const source=new URL('../../src/content/raids/fru/realtime/ui.mjs',import.meta.url);
const target=new URL('../../public/workshop/fru-shared/engine.generated.mjs',import.meta.url);
const original=fs.readFileSync(source,'utf8');
function between(a,b){
 const start=original.indexOf(a),end=original.indexOf(b,start+1);
 if(start<0||end<=start||original.indexOf(a,start+1)!==-1)throw Error('FRU adapter source anchor changed: '+a);
 return original.slice(start,end);
}
function once(src,a,b){
 if(src.split(a).length!==2)throw Error('FRU adapter source anchor changed: '+a);
 return src.replace(a,b);
}
const home=between('const home=','function setPhases(');
let init=between('function reset(){','let partyStatusSignature');
init=once(init,"index=+$('checkpoint').value", "index=checkpoint");
init=once(init," hero=$('role').value;\n","");
init=once(init," keys.clear();clicks.clear();$('log').replaceChildren();$('result').textContent='';delete $('result').dataset.result;\n $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();"," last=null; lockedFace=null;syncStatus();");
let motion=between('function motion(','function tick(){');
motion=once(motion,'mem.facing[k]=Math.atan2(v[1],v[0]);','mem.facing[k]=k===hero&&Number.isFinite(lockedFace)?lockedFace:Math.atan2(v[1],v[0]);');
let tick=between('function tick(){','function circle(');
tick=once(tick,'function tick(){','function tick(input=[0,0],facing=null){\n if(state!==\'running\')return null;\n lockedFace=Number.isFinite(facing)?facing:null;\n if(lockedFace!==null)mem.facing[hero]=lockedFace;');
tick=once(tick,' let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}\n v=v.map(x=>Math.sign(x)*6.4*DT);',' let v=input.map(x=>(Number.isFinite(x)?x:0)*6.4*DT);');
// Keep all resolve/effect/failure/carry ordering before this presentation-only
// tail. Only replace the DOM log strings; all counter semantics are retained.
const tail=between(' const involved=result.filter(f=>f.who===hero);','function circle(');
tick=once(tick,tail,` const involved=result.filter(f=>f.who===hero);
 if(result.length){if(involved.length)mistakes++;fails++;}
 if(guidance.length){deviations++;if(guidance.some(g=>g.who===hero))myDeviations++;}
 last={index,name:s.name,result,guidance,involved};
 if(index===phase.steps.length-1){state='done';syncStatus();return last;}
 index++;t=0;slide=carrySlides(slide);mem.action={};mem.arenaFaults=new Set();mem.liveFaults=new Map();syncStatus();return last;
}
`);
// Only mirror the pure role status calculation, not DOM-only cast labels or
// coaching/hint controls that may precede it in renderStatus.
const statusValues=between(' const values=roles.map(',' const sign=JSON.stringify');
const statusFn='function syncStatus(){const step=phase.steps[index];\n'+statusValues+' return values; }\n';
const hash=createHash('sha256').update(original).digest('hex');
const generated=`// Generated from canonical FRU 2D ui.mjs SHA256 ${hash}
// Run node scripts/workshop/generate-fru-3d-engine.mjs [--check].
import {roles,dist,resolve,actorSlide,carrySlides,slideActive} from '../../sims/fru/rules.mjs';
import {getPhases} from '../../sims/fru/phases.mjs';
export {roles,getPhases};
export const DT=1/120;
${home}
export function createEngine({seed,phaseId,role='MT',checkpoint=0}){
 const phase=getPhases(String(seed)).find(p=>p.id===phaseId);
 if(!phase)throw Error('Unknown FRU phase: '+phaseId);
 if(!roles.includes(role))throw Error('Unknown FRU role: '+role);
 if(!phase.checkpoints.some(c=>c.index===checkpoint))throw Error('Unknown FRU checkpoint: '+checkpoint);
 const hero=role;
 let index,t,elapsed,state,pos,fails,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last,lockedFace;
 ${statusFn}
 ${init}
 ${motion}
 ${tick}
 function start(){reset();state='running';syncStatus();}
 function pause(){if(state==='running'){state='paused';syncStatus();}}
 function resume(){if(state==='paused'){state='running';syncStatus();}}
 function face(a){if(state==='running'&&Number.isFinite(a)){mem.facing[hero]=a;syncStatus();}}
 function action(){
   const a=phase.steps[index].action;
   if(state!=='running'||!a?.roles?.includes(hero)||Number.isFinite(mem.action[hero]))return false;
   mem.action[hero]=t;syncStatus();return true;
 }
 function view(){return {phase,step:phase.steps[index],index,t,elapsed,state,pos,fails,hero,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last};}
 reset();
 return Object.freeze({start,pause,resume,reset,tick,face,action,view,status:syncStatus});
}
`;
if(process.argv.includes('--check')){
 if(fs.readFileSync(target,'utf8')!==generated)throw Error('FRU 3D canonical adapter drift');
 console.log('FRU source adapter exact: '+hash);
}else{fs.writeFileSync(target,generated);console.log('Generated FRU source adapter '+hash);}

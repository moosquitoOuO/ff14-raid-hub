// Adapter generation from authoritative 2D UI motion and resolution logic.
// Only camera-relative input, presentation logging, and public methods differ.
// Fail loudly on changed anchors; run --check in tests.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
for(const raid of ['ucob']){
 const top=true;
 const source=new URL('../../src/content/raids/'+raid+'/realtime/ui.mjs',import.meta.url);
 const target=new URL('../../public/workshop/realtime-shared/'+raid+'.engine.generated.mjs',import.meta.url);
 const original=fs.readFileSync(source,'utf8');
 function between(a,b){const i=original.indexOf(a),j=original.indexOf(b,i+1);if(i<0||j<=i||original.indexOf(a,i+1)!==-1)throw Error(raid+' source anchor changed: '+a);return original.slice(i,j);}
 function once(src,a,b){if(src.split(a).length!==2)throw Error(raid+' source anchor changed: '+a);return src.replace(a,b);}
 const home=between('const home=','function setPhases(');
 let init=between('function reset(){','let partyStatusSignature');
 init=once(init,"index=+$('checkpoint').value","index=checkpoint");
 init=once(init," hero=$('role').value;\n","");
 init=once(init," keys.clear();clicks.clear();$('log').replaceChildren();$('result').textContent='';delete $('result').dataset.result;\n $('brief').textContent=phase.checkpoints?.find(x=>x.index===index)?.brief||phase.brief||'';ss();"," last=null; lockedFace=null;"+(top?"":" slide={};deviations=myDeviations=0;"));
 let motion=between('function motion(','function tick(){');
 motion=once(motion,'mem.facing[k]=Math.atan2(v[1],v[0]);','mem.facing[k]=k===hero&&Number.isFinite(lockedFace)?lockedFace:Math.atan2(v[1],v[0]);');
 let tick=between('function tick(){','function circle(');
 tick=once(tick,'function tick(){',"function tick(input=[0,0],facing=null){\n if(state!=='running')return null;\n lockedFace=Number.isFinite(facing)?facing:null;\n if(lockedFace!==null)mem.facing[hero]=lockedFace;");
 tick=once(tick,' let v=[0,0];for(const k of new Set([...keys,...clicks.values()])) {const a=movement[k];v=[v[0]+a[0],v[1]+a[1]];}\n v=v.map(x=>Math.sign(x)*6.4*DT);',' let v=input.map(x=>(Number.isFinite(x)?x:0)*6.4*DT);');
 const tail=between(' const involved=result.filter(f=>f.who===hero);','function circle(');
 tick=once(tick,tail,` const involved=result.filter(f=>f.who===hero);
 if(result.length){if(involved.length)mistakes++;fails++;}
 ${top?'if(guidance.length){deviations++;if(guidance.some(g=>g.who===hero))myDeviations++;}':'const guidance=[];'}
 last={index,name:s.name,result,guidance,involved};
 if(index===phase.steps.length-1||phase.checkpoints.some(cp=>cp.index===index+1)){state='done';return last;}
 index++;t=0;${top?'slide=carrySlides(slide);mem.action={};mem.actionPosition={};':'mem.action={};'}mem.arenaFaults=new Set();mem.liveFaults=new Map();return last;
}
`);
 let status=between('function renderStatus(step){',' const sign=JSON.stringify');
 status=once(status,"function renderStatus(step){\n const assistance=coach.enabled||$('hints').checked;","function status(assistance=false){const step=phase.steps[index];")+" return values; }\n";
 const hash=createHash('sha256').update(original).digest('hex');
 const generated=`// Generated from canonical ${raid} 2D ui.mjs SHA256 ${hash}
// Run node scripts/workshop/generate-ucob-3d-engine.mjs [--check].
import {roles,dist,resolve${top?',actorSlide,carrySlides,slideActive':''}} from '../../sims/${raid}/rules.mjs';
import {getPhases} from '../../sims/${raid}/phases.mjs';
export {roles,getPhases};
export const DT=1/120;
${home}
export function createEngine({seed,phaseId,role='MT',checkpoint=0,variant='${top?'minto-h3':'tw-pf'}'}){
 const phase=getPhases(String(seed),variant).find(p=>p.id===phaseId);
 if(!phase)throw Error('Unknown phase: '+phaseId);
 if(!roles.includes(role))throw Error('Unknown role: '+role);
 if(!phase.checkpoints.some(c=>c.index===checkpoint))throw Error('Unknown checkpoint: '+checkpoint);
 const hero=role;
 let index,t,elapsed,state,pos,fails,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last,lockedFace;
 ${status}
 ${init}
 ${motion}
 ${tick}
 function start(){reset();state='running';}
 function pause(){if(state==='running')state='paused';}
 function resume(){if(state==='paused')state='running';}
 function face(a){if(state==='running'&&Number.isFinite(a))mem.facing[hero]=a;}
 function action(){
   const a=phase.steps[index].action;
   if(state!=='running'||!a?.roles?.includes(hero)||Number.isFinite(mem.action[hero]))return false;
   mem.action[hero]=t;${top?'mem.actionPosition??={};mem.actionPosition[hero]=[...pos[hero]];':''}return true;
 }
 function view(){return {phase,step:phase.steps[index],index,t,elapsed,state,pos,fails,hero,mem,flash,mistakes,deviations,myDeviations,frozen,slide,last};}
 reset();
 return Object.freeze({start,pause,resume,reset,tick,face,action,view,status});
}
`;
 if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==generated)throw Error(raid+' 3D canonical adapter drift');}
 else fs.writeFileSync(target,generated);
 console.log(raid+' source adapter exact: '+hash);
}

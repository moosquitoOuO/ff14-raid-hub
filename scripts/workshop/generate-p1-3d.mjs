// Generate the visual adapter from the authoritative P1 2D simulator.
// Only the seed source, presentation, manual input and optional coaching differ.
// Every route, tick, cast, action and collision remains from the validated source.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const source=new URL('../../src/content/raids/tea/p1-living-liquid/simulator/index.html',import.meta.url);
const target=new URL('../../public/workshop/tea-p1-3d/index.html',import.meta.url);
const original=fs.readFileSync(source,'utf8').replace(/\/\*TEA2D_START\*\/[\s\S]*?\/\*TEA2D_END\*\//g,'').replace(/<!--TEA2D_START-->[\s\S]*?<!--TEA2D_END-->/g,'');
let generated=original;
function once(a,b){if(generated.split(a).length!==2)throw Error('P1 workshop adapter anchor changed: '+a);generated=generated.replace(a,b);}
const hash=createHash('sha256').update(original).digest('hex');
once('<title>','<!-- Generated from P1 source SHA256 '+hash+'; run node scripts/workshop/generate-p1-3d.mjs -->\n<title>');
// Resolve the theme before first paint. The immutable iframe query is only its
// starting value; if the parent toggled during the document fetch, its current
// dataset wins. An early storage listener and parent observer keep a live run.
once('<title>',`<script>
(function(){
  const key="ff14-raid-portal-theme",localKey="p1-tea-theme",root=document.documentElement;
  const valid=t=>t==="light"||t==="dark",apply=t=>{if(valid(t))root.dataset.theme=t;};
  let parentRoot=null;
  try{if(parent!==window)parentRoot=parent.document.documentElement;}catch{}
  const syncParent=()=>{const t=parentRoot?.dataset.theme;if(valid(t)){apply(t);return true;}return false;};
  let query=null,stored=null;
  try{query=new URLSearchParams(location.search).get("theme");}catch{}
  try{stored=localStorage.getItem(parent===window?localKey:key);}catch{}
  if(!syncParent())apply(parentRoot?(valid(stored)?stored:query):(valid(query)?query:stored));
  window.addEventListener("storage",e=>{if(e.key===key&&!syncParent())apply(e.newValue);});
  let observer=null;
  if(parentRoot){observer=new MutationObserver(syncParent);observer.observe(parentRoot,{attributes:true,attributeFilter:["data-theme"]});}
  window.addEventListener("pagehide",()=>observer?.disconnect(),{once:true});
})();
</script>
<title>`);
once('try{theme(localStorage.getItem(parent===window?"p1-tea-theme":themeKey));}catch{}theme(new URLSearchParams(location.search).get("theme"));','// Workshop theme was synchronized in the head before the trainer or its CSS loaded.');
once('window.addEventListener("storage",e=>{if(e.key===themeKey)theme(e.newValue);});','');
once('</head>','<link rel="stylesheet" href="./p1-3d.css">\n</head>');
once('</body>','<script type="module" src="./p1-3d.mjs"></script>\n</body>');
once('絕亞 P1 活水・小怪無視模擬器</title>','絕亞 P1 活水・小怪無視 3D 模擬器</title>');
once('let selected="MT",mode="guide",g=null,keys=new Set(),pointer=null,last=0;','let selected="MT",mode="challenge",g=null,keys=new Set(),pointer=null,last=0;\nlet view3D=false,runSerial=0;\nconst seedParam=new URLSearchParams(location.search).get("seed");\nlet seed=seedParam!==null&&/^\\d+$/.test(seedParam)&&Number(seedParam)<=4294967295?Number(seedParam)>>>0:crypto.getRandomValues(new Uint32Array(1))[0];\nfunction seededRandom(n){return()=>{n=(n+0x6D2B79F5)>>>0;let t=Math.imul(n^n>>>15,n|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}');
once('function make(){\n let deg=', 'function make(){\n const random=seededRandom(seed);\n let deg=');
once('Math.floor(Math.random()*8)*45','Math.floor(random()*8)*45');
once('const first=Math.floor(Math.random()*3),second=(first+1+Math.floor(Math.random()*2))%3;','const first=Math.floor(random()*3),second=(first+1+Math.floor(random()*2))%3;');
once('<button data-mode="guide" aria-pressed="true">引導</button><button data-mode="challenge" aria-pressed="false">挑戰</button>','<button data-mode="guide" aria-pressed="false">引導</button><button data-mode="challenge" aria-pressed="true">挑戰</button><button data-mode="tutorial" aria-pressed="false">全程教學</button>');
once("buttonSelect('模式','mode','#modes button',n=>n.dataset.mode,n=>({guide:'練習（有提示）',challenge:'正式挑戰（無提示）',demo:'自動示範'}[n.dataset.mode]||n.textContent))","buttonSelect('模式','mode','#modes button',n=>n.dataset.mode,n=>({guide:'練習（有提示）',challenge:'正式挑戰（無提示）',tutorial:'全程教學（暫停提示）',demo:'自動示範'}[n.dataset.mode]||n.textContent))");
once('p1:[\'P1 活水・小怪無視\',','p1:[\'P1 活水・小怪無視 3D\',');
once('function reset(start=false){g=make();','function reset(start=false){runSerial++;g=make();');
once('if(dist(p,a.p)>.00001)a.face=unit(sub(p,a.p));','if(dist(p,a.p)>.00001)a.face=(r===selected&&mode!=="demo"?window.__P1_CAMERA_INPUT__?.lockedFacing():null)??unit(sub(p,a.p));');
// Render the floor/cues in the existing coordinate transform. Keep 2D fallback
// pixel-identical except the optional coaching marker before each decision.
once('circle(d.p,.047,"#7b3d30","#ffaf89");text(d.p,"怪","#ffe7c4",12);','if(!view3D){circle(d.p,.047,"#7b3d30","#ffaf89");text(d.p,"怪","#ffe7c4",12);}');
once('circle(o.p,.045,"#76d9f5","#eaffff",3);','if(!view3D)circle(o.p,.045,"#76d9f5","#eaffff",3);');
once('for(const b of [g.body,...(g.split?[g.hand]:[])])','if(!view3D)for(const b of [g.body,...(g.split?[g.hand]:[])])');
once('if(mode!=="challenge"&&g.state==="running"){let p=route(selected,g.t);','if(mode==="guide"&&g.state==="running"){let p=route(selected,g.t);');
once('for(const r of roles.filter(r=>r!==selected).concat(selected)){','if(!view3D)for(const r of roles.filter(r=>r!==selected).concat(selected)){');
once('human?"#89f7ff":"#fff5e3",13);}\n}', 'human?"#89f7ff":"#fff5e3",13);}\n if(!view3D){const p=window.__P1_TEACHING__?.guide();if(p){circle(p,.055,"#56edf522","#56edf5",4);}}\n}');
once('if(g.state==="running"){let v=[Number(keys.has("d"))-Number(keys.has("a")),Number(keys.has("s"))-Number(keys.has("w"))];let input=Math.hypot(...v)>0?add(g.actors[selected].p,mul(ROT(unit(v),-g.deg),.2)):pointer;while(dt>.00001){let step=Math.min(dt,.02);tick(g,step,input);dt-=step;} }','window.__P1_TEACHING__?.beforeTick();if(g.state==="running"){let v=[Number(keys.has("d"))-Number(keys.has("a")),Number(keys.has("s"))-Number(keys.has("w"))];v=window.__P1_CAMERA_INPUT__?.movement(v)??v;let input=Math.hypot(...v)>0?add(g.actors[selected].p,mul(ROT(unit(v),-g.deg),.2)):pointer;while(dt>.00001){let step=Math.min(dt,.02);tick(g,step,input);dt-=step;window.__P1_TEACHING__?.beforeTick();if(g.state!=="running")break;} }');
once('reset();requestAnimationFrame(frame);',`// Workshop bridge: only canonical manual movement, original Pause/Reset and read-only views.
window.__P1_VIEW__={
 read:()=>({state:g,roles,role:selected,mode,runSerial,seed}),
 route:t=>route(selected,t),
 rotate:(p,deg)=>ROT(p,deg),
 target:p=>{if(g.state==="running"&&mode!=="demo"&&p.length===2&&p.every(Number.isFinite)){keys.clear();pointer=clamp(p);}},
 stop:()=>{pointer=null;keys.clear();},
 face:p=>{if(g.state==="running"&&mode!=="demo")g.actors[selected].face=unit(p);},
 pause, seed:n=>{if(Number.isInteger(n)&&n>=0&&n<=4294967295){seed=n;reset();}},
 reroll:()=>{seed=crypto.getRandomValues(new Uint32Array(1))[0];reset();},
 use3D:v=>{view3D=!!v;draw();},
};
const paramMode=new URLSearchParams(location.search).get("mode");if(["guide","challenge","tutorial","demo"].includes(paramMode)){mode=paramMode;document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));}
reset();requestAnimationFrame(frame);`);
once('    if(phase===\'p2\'){\n      const seed=create(','    if(phase===\'p1\'){\n      const seedInput=create("input",{id:"p1-seed",type:"number",min:"0",max:"4294967295",inputmode:"numeric",value:String(window.__P1_VIEW__.read().seed)}), label=create("label",{for:"p1-seed"},"種子"); label.dataset.extra=""; label.append(seedInput); controls.append(label); seedInput.addEventListener("change",()=>{if(seedInput.value.trim()!=="")window.__P1_VIEW__.seed(Number(seedInput.value));seedInput.value=String(window.__P1_VIEW__.read().seed);});\n      const reroll=makeButton("換種子",()=>{window.__P1_VIEW__.reroll();seedInput.value=String(window.__P1_VIEW__.read().seed);});reroll.dataset.extra="";controls.append(reroll);\n    }\n    if(phase===\'p2\'){\n      const seed=create(');
once('if(start)cv.focus();','if(start)(document.getElementById("p1-3d-canvas")??cv).focus();');
once('g.state="running";cv.focus();','g.state="running";(document.getElementById("p1-3d-canvas")??cv).focus();');
once('const focusBoard = (show=false) => {board.tabIndex=0;board.focus({preventScroll:true});','const focusBoard = (show=false) => {const activeBoard=document.getElementById("p1-3d-canvas")??board;activeBoard.tabIndex=0;activeBoard.focus({preventScroll:true});');
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==generated)throw Error('P1 workshop generated HTML drift');console.log('P1 3D HTML matches the 2D authoritative model plus the workshop adapter.');}
else {fs.writeFileSync(target,generated); console.log('Generated '+hash);}

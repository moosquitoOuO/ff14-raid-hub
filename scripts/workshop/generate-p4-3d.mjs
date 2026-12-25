/**
 * Build the P4 workshop directly from the canonical 2D TSX source. No changes to
 * the original simulator. Exact anchor checks fail loudly if the source evolves.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {rolldown} from 'rolldown';
const sourceDir=new URL('../../src/content/raids/tea/p4-perfect/simulator/',import.meta.url);
const sourcePath=fileURLToPath(new URL('simulator.tsx',sourceDir));
const htmlSource=new URL('ff14-tea-p4-simulator.html',sourceDir);
const outDir=new URL('../../public/workshop/tea-p4-3d/',import.meta.url);
const input=readFileSync(sourcePath,'utf8').replace(/\/\*TEA2D_START\*\/[\s\S]*?\/\*TEA2D_END\*\//g,'');
let source=input;
function once(a,b){if(source.split(a).length!==2)throw Error('P4 bridge anchor changed: '+a);source=source.replace(a,b);}
once('function shuffle<T>(arr: T[]): T[] {',`let rngState=1;
function seedRng(seed:number){rngState=seed>>>0||1;}
function seededRandom(){rngState=(rngState+0x6D2B79F5)>>>0;let t=rngState;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
function shuffle<T>(arr: T[]): T[] {`);
source=source.replaceAll('Math.random()','seededRandom()');
once('const [speedMult, setSpeedMult] = useState<number>(0.7);','const [speedMult, setSpeedMult] = useState<number>(1.0);');
once('const speedRef = useRef<number>(0.7);','const speedRef = useRef<number>(1.0);');
once('const [showHints, setShowHints] = useState<boolean>(true);','const [showHints, setShowHints] = useState<boolean>(false);');
once('const showHintsRef = useRef<boolean>(true);','const showHintsRef = useRef<boolean>(false);');
once('const simRef = useRef<SimState>(createInitialSim("finalWord", "D4", "random", "rolePriority"));',`const fullRef=useRef(true);
  const completedRef=useRef<ModuleId[]>([]);
  const transitionRef=useRef<ModuleId|null>(null);
  const interludeRef=useRef({left:0,total:0});
  const fullElapsedRef=useRef(0);
  const faceChangedAtRef=useRef(-100);
  const seedRef=useRef(Number(new URLSearchParams(location.search).get("seed"))>>>0||crypto.getRandomValues(new Uint32Array(1))[0]||1);
  const choicesRef=useRef({slot:"D4" as SlotId,role:"random",prison:"rolePriority"});
  const initialRef=useRef<SimState|null>(null);
  if(!initialRef.current){seedRng(seedRef.current);initialRef.current=createInitialSim("finalWord","D4","random","rolePriority");}
  const simRef=useRef<SimState>(initialRef.current);`);
once('const nextSim = createInitialSim(mod, slot, role, pChoice);',`if(fullRef.current){mod="finalWord";role="random";pChoice="rolePriority";setModuleId(mod);setRoleChoice(role);setPrisonChoice(pChoice);}
      choicesRef.current={slot,role,prison:pChoice};
      completedRef.current=[];transitionRef.current=null;interludeRef.current={left:0,total:0};fullElapsedRef.current=0;faceChangedAtRef.current=-100;
      (window as any).__P4_TEACHING__?.reset();
      seedRng(seedRef.current);
      const nextSim = createInitialSim(mod, slot, role, pChoice);`);
once('const handleModuleChange = (nextMod: ModuleId) => {','const handleModuleChange = (nextMod: ModuleId) => {\n    fullRef.current=false;');
once('if (sim.moduleId !== "prison" || sim.outcome !== "playing" || !showHintsRef.current) return;','if (fullRef.current || sim.moduleId !== "prison" || sim.outcome !== "playing" || !showHintsRef.current) return;');
once('if (sim.outcome !== "playing") return;\n      sim.outcome = "clear";',`if(sim.outcome!=="playing")return;
      if(fullRef.current){
        const order:ModuleId[]=["finalWord","alpha","beta","exatrines","prison"];
        const idx=order.indexOf(sim.moduleId);
        if(idx!==completedRef.current.length)throw Error("Non-sequential P4 completion");
        completedRef.current.push(sim.moduleId);
        if(idx<4){
          transitionRef.current=order[idx+1];
          // Preserve the phase transitions. Tank attacks after alpha/beta are
          // presentation-only (no cooldown/HP checks in the canonical trainer).
          interludeRef.current={left:idx===1||idx===2?9:3,total:idx===1||idx===2?9:3};
          addLog(sim,"本段走位完成，接續下一階段。","ok");
          return;
        }
        title="P4 全程走位通關！";
        detail="終審判決、未來觀測 α／β、兩輪神聖大審判與時間牢獄均已完成。坦克死刑為演出，未模擬輸出與減傷。";
      }else{
        title="分段練習完成："+title;
      }
      sim.outcome = "clear";`);
once('return m.actualSpeed <= 5 && !m.isJumping && !autoAttackRef.current;','return m.actualSpeed <= 5 && !m.isJumping && !autoAttackRef.current && simRef.current.simTime-faceChangedAtRef.current>0.08;');
once('if (dx !== 0 || dy !== 0) {\n            const len',`({x:dx,y:dy}=(window as any).__P4_CAMERA_INPUT__?.movement(dx,dy)??{x:dx,y:dy});
          if (dx !== 0 || dy !== 0) {
            const len`);
once('if (motionRef.current.actualSpeed > 5) player.facing = Math.atan2(player.y-prevPy, player.x-prevPx);','if (motionRef.current.actualSpeed > 5) player.facing = (window as any).__P4_CAMERA_INPUT__?.lockedFacing()??Math.atan2(player.y-prevPy, player.x-prevPx);');
once('if(Math.hypot(player.x-prevPx,player.y-prevPy)>0.1) player.facing=Math.atan2(player.y-prevPy,player.x-prevPx);','if(Math.hypot(player.x-prevPx,player.y-prevPy)>0.1) player.facing=(window as any).__P4_CAMERA_INPUT__?.lockedFacing()??Math.atan2(player.y-prevPy,player.x-prevPx);');
once('const stepSimulation = (dt: number) => {',`// Read-only geometry for workshop renderer and teaching markers.
    (window as any).__P4_VIEW__={
      read:()=>({state:simRef.current,seed:seedRef.current,full:fullRef.current,completed:[...completedRef.current],
        totalTime:fullElapsedRef.current+simRef.current.simTime,transition:transitionRef.current,interlude:interludeRef.current.left,
        started:startedRef.current,demo:demoRef.current,attack:autoAttackRef.current,jump:jumpTimerRef.current,showHints:showHintsRef.current,
        roles:SLOTS,colors:SLOT_COLORS,alphaClones:ALPHA_CLONES,exaTiles:EXA_TILES,exaWaves:EXA_WAVES}),
      floor:()=>floorRef.current,
      coach:()=>{
        const s=simRef.current,p=s.actors.find(a=>a.isPlayer)!;
        const light=p.betaRole==="bigLight"||p.betaRole==="smallLight";
        const north=light||p.betaRole==="smallDarkNear";
        const bait=north?{x:0,y:-235}:p.betaRole==="bigDark"?{x:240,y:0}:p.betaRole==="smallDarkFar"?{x:0,y:240}:{x:-240,y:0};
        const c=s.betaJumpCenters[s.betaDonutClone]??getBetaDonutCenter(s.betaDonutClone);
        const [a,b]=EXA_ROUTE[s.exaPattern];
        return {fw:getFwStandTarget(p,s.actors),stack:{x:0,y:s.fwNorth.includes(p.slot)?-165:165},
          spread:getGuidanceSpreadTarget(p.slot),alpha:getAlphaSafeTarget(p,s),beta:getBetaStartTarget(p,s),bait,
          betaStack:{x:0,y:light?-145:145},donut:moveToward(c.x,c.y,0,0,26),
          exaFrom:EXA_TILES[a],exaTo:EXA_TILES[b],prison:s.cages[(p.prisonOrder??8)-1]??{x:0,y:-95}}
      },
      target:(x:number,y:number)=>{if(startedRef.current&&simRef.current.running&&simRef.current.outcome==="playing"&&!demoRef.current&&Number.isFinite(x)&&Number.isFinite(y))pointerTargetRef.current=clampToArena(x,y,10);},
      face:(a:number)=>{const s=simRef.current,p=s.actors.find(x=>x.isPlayer);if(startedRef.current&&s.running&&s.outcome==="playing"&&!demoRef.current&&p&&Number.isFinite(a)){const old=p.facing??-Math.PI/2;const delta=Math.atan2(Math.sin(a-old),Math.cos(a-old));if(Math.abs(delta)>.005)faceChangedAtRef.current=s.simTime;p.facing=a;}},
      mode:(v:string)=>{fullRef.current=v!=="practice";demoRef.current=v==="demo";setDemo(demoRef.current);const hints=v==="practice"||v==="tutorial"||v==="demo";showHintsRef.current=hints;setShowHints(hints);(window as any).__P4_TEACHING__?.setEnabled(v==="tutorial");const cfg=choicesRef.current;restartSim(fullRef.current?"finalWord":simRef.current.moduleId,cfg.slot,fullRef.current?"random":cfg.role,cfg.prison,false);},
      seed:(n:number)=>{if(Number.isInteger(n)&&n>=0&&n<=4294967295){seedRef.current=n>>>0||1;const cfg=choicesRef.current;restartSim(simRef.current.moduleId,cfg.slot,cfg.role,cfg.prison,false);}},
      resume:()=>{if(startedRef.current&&simRef.current.outcome==="playing"){keysRef.current.clear();pointerTargetRef.current=null;simRef.current.running=true;setPaused(false);}},
    };
    const stepSimulation = (dt: number) => {`);
once('if (startedRef.current && !sim.running && sim.outcome === "playing") return;',`if (startedRef.current && !sim.running && sim.outcome === "playing") return;
      if(startedRef.current&&sim.running&&transitionRef.current){
        const trans=interludeRef.current;
        trans.left-=dt;
        // Interlude is a playable regrouping window, not a position reset. Use
        // the same canonical move speed, clamp and click target as live sections.
        const movingActor=sim.actors.find(a=>a.isPlayer)!;
        let ix=Number(keysRef.current.has("right"))-Number(keysRef.current.has("left"));
        let iy=Number(keysRef.current.has("down"))-Number(keysRef.current.has("up"));
        ({x:ix,y:iy}=(window as any).__P4_CAMERA_INPUT__?.movement(ix,iy)??{x:ix,y:iy});
        const inputLength=Math.hypot(ix,iy),speed=sprintTimerRef.current>0?SPRINT_SPEED:BASE_SPEED;
        if(sprintTimerRef.current>0)sprintTimerRef.current=Math.max(0,sprintTimerRef.current-dt);
        if(sprintCdRef.current>0)sprintCdRef.current=Math.max(0,sprintCdRef.current-dt);
        if(demoRef.current){const to=moveToward(movingActor.x,movingActor.y,0,0,speed*dt);movingActor.x=to.x;movingActor.y=to.y;}
        else if(inputLength){const to=clampToArena(movingActor.x+ix/inputLength*speed*dt,movingActor.y+iy/inputLength*speed*dt,10);movingActor.x=to.x;movingActor.y=to.y;}
        else if(pointerTargetRef.current){const to=moveToward(movingActor.x,movingActor.y,pointerTargetRef.current.x,pointerTargetRef.current.y,speed*dt);movingActor.x=to.x;movingActor.y=to.y;}
        for(const a of sim.actors){if(a.isPlayer)continue;
          const buster=trans.total===9&&trans.left>2.4;
          const tank=buster&&(sim.moduleId==="alpha"?(a.slot==="MT"||a.slot==="ST"):a.slot==="ST");
          const targetY=buster?(tank?-145:60):0;
          const to=moveToward(a.x,a.y,0,targetY,BASE_SPEED*dt);a.x=to.x;a.y=to.y;}
        sim.simTime+=dt;
        sim.phase=trans.total===9?(sim.moduleId==="alpha"?"第一次死刑：雙 T 分攤、ST 換坦（演出）":"第二次死刑：ST 無敵單吃、MT 換坦（演出）"):"準備下一階段";
        sim.castName=trans.total===9?(trans.left>3?"加重誅罰（三連）":"誅罰"):"準備下一階段";
        sim.castKind=trans.total===9?"danger":"normal";sim.castRemaining=Math.max(0,trans.left);sim.castProgress=1-Math.max(0,trans.left)/trans.total;
        if(trans.left<=0){
          const next=transitionRef.current;
          fullElapsedRef.current+=sim.simTime;faceChangedAtRef.current=-100;
          const cfg=choicesRef.current;
          const n=createInitialSim(next,cfg.slot,next==="exatrines"?"twoRounds":"random",cfg.prison);
          // Retain world positions rather than auto-moving the player across sections.
          for(const a of n.actors){const old=sim.actors.find(x=>x.slot===a.slot)!;a.x=old.x;a.y=old.y;a.facing=old.facing;}
          n.logs=[...n.logs,...sim.logs].slice(0,14);simRef.current=n;setModuleId(next);setRoleChoice(next==="exatrines"?"twoRounds":"random");transitionRef.current=null;
          pointerTargetRef.current=null;keysRef.current.clear();jumpTimerRef.current=0;
        }
        return;
      }
      if(startedRef.current&&sim.running&&sim.outcome==="playing"&&(window as any).__P4_TEACHING__?.beforeStep()){sim.running=false;setPaused(true);keysRef.current.clear();pointerTargetRef.current=null;return;}`);
once('sim.moduleId === "prison" &&\n            sim.outcome === "playing" &&','!fullRef.current && sim.moduleId === "prison" &&\n            sim.outcome === "playing" &&');
once('const canvasRef = useRef<HTMLCanvasElement | null>(null);',`const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const floorRef=useRef<HTMLCanvasElement|null>(null);
  if(!floorRef.current){floorRef.current=document.createElement("canvas");floorRef.current.width=CANVAS_SIZE;floorRef.current.height=CANVAS_SIZE;}`);
once('      // === DRAW ALL 8 ACTORS ===',`      // Copy the exact canonical floor BEFORE drawing flat party tokens.
      // Live 3D bodies and billboards replace those tokens, not the geometry.
      const floor=floorRef.current,fc=floor?.getContext("2d");
      if(fc){fc.clearRect(0,0,CANVAS_SIZE,CANVAS_SIZE);fc.drawImage(canvas,0,0);}
      // === DRAW ALL 8 ACTORS ===`);

const bundle=await rolldown({input:fileURLToPath(new URL('entry.tsx',sourceDir)),platform:'browser',transform:{jsx:'react-jsx',define:{'process.env.NODE_ENV':'"production"'}},plugins:[{name:'p4-workshop-bridge',load(id){if(id===sourcePath)return source;}}]});
const generated=await bundle.generate({format:'iife',minify:true,comments:false});
const js=generated.output.find(x=>x.type==='chunk').code.replace(/<\/script/gi,'<\\/script');
await bundle.close();
const original=readFileSync(htmlSource,'utf8').replace(/<!--TEA2D_START-->[\s\S]*?<!--TEA2D_END-->/g,'');
// The 2D document lives under sims/tea/p4-perfect, whereas the workshop
// document lives under workshop/tea-p4-3d. Rebase its editorial stylesheet
// explicitly and preserve the native cascade order: P4-specific, then editorial.
const editorial2d='<link rel="stylesheet" href="../../../workshop/tea-shared/editorial.css">';
if(original.split(editorial2d).length!==2)throw Error('P4 editorial stylesheet anchor changed');
let html=original.replace(editorial2d+'\n','').replace(/<script>\n[\s\S]*?\n<\/script>/,()=>'<script>\n'+js+'\n</script>');
const hash=createHash('sha256').update(input).digest('hex');
html=html.replace('<title>','<!-- P4 Workshop generated from canonical TSX SHA256 '+hash+' -->\n<title>').replace('FF14 絕亞歷山大 P4（完美亞歷山大）互動模擬器 — 子言/魚子醬攻略','FF14 絕亞歷山大 P4 3D 模擬器 — 魚子醬打法').replace('</head>','<link rel="stylesheet" href="./p4-3d.css">\n<link rel="stylesheet" href="../tea-shared/editorial.css">\n</head>');
// Default to full challenge. Existing shell owns all role, phase and speed controls;
// substitute only the workshop modes and checkpoint visibility.
function shell(a,b){if(html.split(a).length!==2)throw Error('P4 shell anchor changed: '+a);html=html.replace(a,b);}
shell("p4:['P4 完美亞歷山大・魚子醬','選擇練習段、職能及點名。WASD／方向鍵或觸控走位；E／Esc 收刀、Shift 疾跑、Space 跳躍。']","p4:['P4 完美亞歷山大・魚子醬・3D','全程走位練習或分段練習；E／Esc 收刀、Shift 疾跑、Space 跳躍。']");
shell("buttonSelect('練習段','checkpoint','.p4-pills button',n=>n.dataset.testid.replace('tab-','')),","buttonSelect('練習段','checkpoint','.p4-pills button',n=>n.dataset.testid.replace('tab-',''),n=>n.textContent.trim(),()=>!window.__P4_VIEW__?.read().full),");
shell("()=>!!$('[data-testid=\"role-select\"]')","()=>!window.__P4_VIEW__?.read().full&&!!$('[data-testid=\"role-select\"]')");
shell("()=>!!$('[data-testid=\"prison-select\"]')","()=>!window.__P4_VIEW__?.read().full&&!!$('[data-testid=\"prison-select\"]')");
shell("customSelect('模式','mode',modeOptions,()=>pressed($('[data-testid=\"btn-demo\"]'))?'demo':pressed($('[data-testid=\"btn-hints-off\"]'))?'challenge':'guide',v=>click('[data-testid=\"'+({guide:'btn-hints',challenge:'btn-hints-off',demo:'btn-demo'}[v])+'\"]')),","customSelect('模式','mode',[['challenge','全程挑戰（無提示）'],['tutorial','全程教學（暫停提示）'],['practice','分段練習'],['demo','全程自動示範']],()=>window.__P4_TEACHING__?.enabled?'tutorial':window.__P4_VIEW__?.read().demo?'demo':window.__P4_VIEW__?.read().full?'challenge':'practice',v=>window.__P4_VIEW__?.mode(v)),");
html=html.replace('</body>','<script type="module" src="./p4-3d.mjs"></script>\n</body>');
const target=new URL('index.html',outDir);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==html)throw Error('P4 generated source drift');}
else writeFileSync(target,html);
console.log('P4 3D generated from '+hash);

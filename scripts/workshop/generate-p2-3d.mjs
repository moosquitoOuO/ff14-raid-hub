// Produce a perspective presentation of the existing P2 HTML without editing its gameplay engine.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const source=new URL('../../src/content/raids/tea/p2-sep/simulator/index.html',import.meta.url);
const target=new URL('../../public/workshop/tea-p2-3d/index.html',import.meta.url);
const original=fs.readFileSync(source,'utf8').replace(/\/\*TEA2D_START\*\/[\s\S]*?\/\*TEA2D_END\*\//g,'').replace(/<!--TEA2D_START-->[\s\S]*?<!--TEA2D_END-->/g,'');
const insert='  document.querySelector(".left-panel").append(...document.querySelector(".right-panel").children);';
if(original.split(insert).length!==2)throw Error('P2 source bridge insertion point changed');
const bridge=`  // 3D presentation bridge only; existing state, controls and tick remain authoritative.\n  window.__P2_VIEW__ = {\n    read: () => ({state,roles: ROLES,roleColor: ROLE_COLOR,roleGroup: ROLE_GROUP,poisonMeta: POISON_META}),\n    coach: () => ({targets:getCanonicalTargets(state.stageIdx),partner:getCurrentStagePartner(state.playerRole,state.stageIdx),active:isPlayerActivePasser(state.playerRole,state.stageIdx),edge:getChakramEdgePos(state.playerRole),earth:EARTH_BAITS[state.playerRole],mine:MINE_BAITS[state.playerRole],queueSlots:STAGE11_SLOTS,queueTolerance:FINAL_QUEUE_ROW_TOLERANCE,stageTitle:STAGES[state.stageIdx].title,compass:compassLabel,steer:goal=>safetySteer(state.playerRole,goal),escape:()=>escapeTornado(state.players[state.playerRole]),mineApproach:m=>mineApproach(state.players[state.playerRole],m)}),\n    face: (angle) => {\n      if (!state.running || state.ended || state.waitingStart || state.paused || state.demoMode || !Number.isFinite(angle)) return;\n      state.players[state.playerRole].facing=angle;\n    },\n    target: (x,y) => {\n      if (!state.running || state.ended || state.waitingStart || state.paused || !Number.isFinite(x) || !Number.isFinite(y)) return;\n      const point=clampToArena(x,y),me=state.players[state.playerRole];me.tx=point.x;me.ty=point.y;renderArena();\n    }\n  };\n`;
const hash=createHash('sha256').update(original).digest('hex');
let generated=original.replace('<title>','<!-- Generated from P2 source SHA256 '+hash+'; run node scripts/workshop/generate-p2-3d.mjs -->\n  <title>').replace('絕亞歷山大 P2 sep改 互動式模擬器</title>','絕亞歷山大 P2 sep改 3D 即時模擬器</title>').replace(insert,bridge+insert).replace('</head>','<link rel="stylesheet" href="./p2-3d.css">\n</head>').replace('</body>','<script type="module" src="./p2-3d.mjs"></script>\n</body>');
// Workshop-specific configuration, not gameplay rules: a fresh visit always awaits Start
// in full challenge; explicitly requested practice/demo still open in a ready state.
function once(a,b){if(generated.split(a).length!==2)throw Error('P2 workshop UI anchor changed: '+a);generated=generated.replace(a,b);}
// Workshop iframe query is an immutable initial hint; the live parent theme
// can already have changed before this HTML or the renderer arrives.
once(`  <script>
    /* 主題：?theme= → 整合站 ff14-raid-portal-theme → 自己的 tea-sim-theme → 預設 dark */
    (function () {
      var t = null;
      try { t = new URLSearchParams(location.search).get("theme"); } catch (e) {}
      try { t = t || localStorage.getItem("ff14-raid-portal-theme") || localStorage.getItem("tea-sim-theme"); } catch (e) {}
      document.documentElement.dataset.theme = (t === "light") ? "light" : "dark";
    })();
  </script>`, '  <script src="../shared/initial-theme.js" data-local-key="tea-sim-theme"></script>');
once(`  window.addEventListener("storage", function (e) {
    if (e.key === "ff14-raid-portal-theme" && (e.newValue === "light" || e.newValue === "dark")) applyTheme(e.newValue);
  });`, '');
once('if (modeParam === "challenge") {','if (modeParam !== "practice" && modeParam !== "guide" && modeParam !== "demo") {');
once('const autoStartParam = params.get("autostart") === "1";', 'const autoStartParam = false; // workshop always awaits user Start');
once('  startFresh(seedParam, autoStartParam);','  startFresh(seedParam, autoStartParam);\n  if (modeParam === "demo") { state.demoMode=true; updateStageUI(); renderAll(); }');
once("[['guide','分段練習'],['challenge','正式挑戰（無提示）'],['demo','自動示範']]", "[['guide','分段練習（可開提示）'],['challenge','全程挑戰（無提示）'],['demo','自動示範（可選段）']]");
once('正式挑戰（全流程・無提示）','全程挑戰（無提示）');
// Teaching observes the canonical clock immediately before each real frame. It can
// pause using the original pause control, but never change movement/geometry/validation.
once('try { tickBody(now); } catch (err) {','try { window.__P2_TEACHING__?.beforeTick(); tickBody(now); } catch (err) {');
once("[['guide','分段練習（可開提示）'],['challenge','全程挑戰（無提示）'],['demo','自動示範（可選段）']]", "[['guide','分段練習（可開提示）'],['challenge','全程挑戰（無提示）'],['tutorial','全程教學（暫停提示）'],['demo','自動示範（可選段）']]");
once("()=>pressed($('#demoBtn'))?'demo':$('#modeSelect').value==='challenge'?'challenge':'guide',v=>{", "()=>window.__P2_TEACHING__?.enabled?'tutorial':pressed($('#demoBtn'))?'demo':$('#modeSelect').value==='challenge'?'challenge':'guide',v=>{\n          if(v==='tutorial'){if(pressed($('#demoBtn')))click('#demoBtn');click('#modeSeg button[data-mode=\"challenge\"]');window.__P2_TEACHING__?.setEnabled(true);return;}\n          window.__P2_TEACHING__?.setEnabled(false);");
// Workshop-only input basis: transform keyboard input before the existing normalized
// movement calculation; the original 2D engine and all mechanic logic stay unchanged.
once('        if (kx !== 0 || ky !== 0) {', '        ({x:kx,y:ky}=window.__P2_CAMERA_INPUT__?.movement(kx,ky)??{x:kx,y:ky});\n        if (kx !== 0 || ky !== 0) {');
once('          me.facing = Math.atan2(ky,kx); me.x = clamped.x; me.y = clamped.y;', '          me.facing = window.__P2_CAMERA_INPUT__?.lockedFacing()??Math.atan2(ky,kx); me.x = clamped.x; me.y = clamped.y;');
once('          p.facing = Math.atan2(proposed.y-p.y,proposed.x-p.x);', '          p.facing = (isMe && !state.demoMode ? window.__P2_CAMERA_INPUT__?.lockedFacing() : null)??Math.atan2(proposed.y-p.y,proposed.x-p.x);');
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==generated)throw Error('P2 3D derived HTML source drift');console.log('P2 3D HTML is the exact validated P2 source plus presentation bridge, workshop entry/mode UI and camera-relative manual-input adapter.');}
else{fs.writeFileSync(target,generated); console.log('Generated P2 3D HTML source '+hash);}

// Idempotently inline the same native presentation adapter and styling into every
// standalone TEA simulator. Existing engine script bytes are not transformed by this generator.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const tea=resolve(root,'src/content/raids/tea');
const css=(await readFile(resolve(tea,'simulator-shell.css'),'utf8')).trimEnd();
const native=(await readFile(resolve(tea,'native-shell.js'),'utf8')).trimEnd();
export const entries=[
 ['p1','p1-living-liquid/simulator/index.html','P1 活水・小怪無視','らげクワ式；選擇職能與水柱方位。WASD／方向鍵或按住場地走位，七名隊友同步演練。'],
 ['p15','p15-1211/simulator/tea-1211-simulator.html','P1.5 限制解除・1211（上方＝頭）','畫面上方為頭的方向。選擇骰號與模式。WASD／方向鍵移動、J／L 轉身、Q 防擊退、E 疾跑。'],
 ['p2','p2-sep/simulator/index.html','P2 雙體・SEP 改 D找TH','選擇職能、練習段與三傳打法。WASD／方向鍵或拖曳場地移動，依時間軸自動判定。'],
 ['p3','p3-inception/simulator/index.html','P3 本體・斷絕 34 固定','選擇練習段、角色與骰號。WASD／方向鍵或拖曳場地移動，依時間軸自動判定。'],
 ['p4','p4-perfect/simulator/ff14-tea-p4-simulator.html','P4 完美亞歷山大・魚子醬','選擇練習段、職能與點名。WASD／方向鍵或拖曳場地移動，E／Esc 停手、Shift 疾跑。']
];
for(const [phase,rel,title,desc] of entries){
  const path=resolve(tea,rel);const original=await readFile(path,'utf8');
  const bare=original
    .replace(/\n?<!-- TEA-SHELL:START -->[\s\S]*?<!-- TEA-SHELL:END -->\n?/,'')
    .replace(/\n?<!-- TEA-HEADING:START -->[\s\S]*?<!-- TEA-HEADING:END -->\n?/,'')
    .replace(/\n?<!-- TEA-NATIVE:START -->[\s\S]*?<!-- TEA-NATIVE:END -->\n?/,'')
    .replace(/<body data-tea-shell="[^"]+">/,'<body>');
  if(!bare.includes('</head>')||!bare.includes('<body>'))throw Error(rel+' missing shell anchors');
  const themeBridge=phase==='p3'?'<script id="tea-shell-theme">window.addEventListener("storage",e=>{if(e.key==="ff14-raid-portal-theme"&&(e.newValue==="light"||e.newValue==="dark"))document.documentElement.dataset.theme=e.newValue;});</script>':'';
  const styled=bare.replace('</head>',()=>'\n<!-- TEA-SHELL:START --><style id="tea-shared-shell">\n'+css+'\n</style>'+themeBridge+'<!-- TEA-SHELL:END -->\n</head>')
    .replace('</body>',()=> '\n<!-- TEA-NATIVE:START --><script>'+native+'\n</script><!-- TEA-NATIVE:END -->\n</body>')
    .replace('<body>',()=>'<body data-tea-shell="'+phase+'">\n<!-- TEA-HEADING:START --><header class="tea-shell-heading"><h1>TEA · '+title+' 模擬器</h1><p>'+desc+'</p><label class="tea-settings-switch"><input type="checkbox" id="tea-settings-open" aria-label="顯示職能與練習設定"><span>職能／練習設定</span></label></header><!-- TEA-HEADING:END -->\n');
  if (process.argv.includes('--check')) { if(styled!==original)throw Error(rel+' has stale inlined presentation shell'); }
  else if(styled!==original)await writeFile(path,styled);
}

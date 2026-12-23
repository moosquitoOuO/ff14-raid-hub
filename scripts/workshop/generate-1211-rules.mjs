// Extract the exact validated 1211 gameplay model; do not edit a second copy of its mechanics.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const original = path.join(root,'src/content/raids/tea/p15-1211/simulator/sim_app.tsx');
const output = path.join(root,'public/workshop/tea1211-3d/rules.mjs');
const source = fs.readFileSync(original,'utf8');
const start = source.indexOf('// ===== 機制資料');
const end = source.indexOf('// ===== 早八健康步道｜統一風格');
if(start < 0 || end <= start) throw new Error('Validated model extraction boundaries changed');
const body = source.slice(start,end);
const exports = 'export { D,D1,DT,det,hitT,END_T,TELE,FLASH,LINGER,SPEED,SPRINT,PR,CONE_HALF,CONE_LEN,DASH_HALF,KB_DIST,P,norm,dist,makeGame,groupPos,ccPos,step,note,applyHit,cueFor };\n';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'tea1211-extract-'));
try {
  const input = path.join(tmp, 'rules.mts');
  fs.writeFileSync(input,body+exports);
  execFileSync(process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),'--ignoreConfig','--strict','--noEmitOnError','--target','ES2022','--module','NodeNext',input],{stdio:'inherit'});
  const generated = '// Generated verbatim from validated sim_app.tsx model. Run node scripts/workshop/generate-1211-rules.mjs.\n'
    + '// Model SHA-256: '+createHash('sha256').update(body).digest('hex')+'\n'
    + fs.readFileSync(path.join(tmp,'rules.mjs'),'utf8');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(output,'utf8')!==generated) throw Error('Generated 3D rules drift from the validated source');
    console.log('Validated 1211 model exactly matches generated rules.');
  } else {
    fs.writeFileSync(output, generated);
    console.log('Generated exact 1211 gameplay model.');
  }
} finally { fs.rmSync(tmp,{recursive:true,force:true}); }

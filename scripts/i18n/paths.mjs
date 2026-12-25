import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
function walk(p) {
  if(!fs.existsSync(p)) return [];
  return fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):e.isFile()?[path.join(p,e.name)]:[]);
}
export function guidePaths(){
  const data=fs.readFileSync(path.join(root,"src/data/raids.ts"),"utf8");
  return [...new Set([...data.matchAll(/from\s+["']\.\.\/(content\/raids\/[^"']+\.md)\?raw["']/g)].map(m=>"src/"+m[1]))];
}
// Include actual runtime entry trees and guide diagrams referenced by imported Markdown.
export function guideImagePaths(){
  const all=[];
  for(const p of guidePaths()){
    const guide=fs.readFileSync(path.join(root,p),"utf8");
    const matches=[...guide.matchAll(/!\[[^\]]*\]\(\s*<?([^\s)>]+)>?(?:\s+"[^"]*")?\s*\)/g),...guide.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)];
    for(const m of matches){const rel=m[1].replace(/^\.\//,"");if(!/^(?:https?:|data:|\/)/i.test(rel))all.push(path.posix.normalize(path.posix.join(path.posix.dirname(p),rel)));}
  }
  return [...new Set(all)].filter(p=>fs.existsSync(path.join(root,p)));
}
export function literalPaths(){
  const dirs=["src/components","src/pages","src/data","src/hooks","src/lib","public/workshop"];
  const raids=fs.readdirSync(path.join(root,"src/content/raids"),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name);
  const realtime=raids.map(raid=>"src/content/raids/"+raid+"/realtime");
  const tea=["src/content/raids/tea/p1-living-liquid/simulator/index.html","src/content/raids/tea/p15-1211/simulator/tea-1211-simulator.html","src/content/raids/tea/p2-sep/simulator/index.html","src/content/raids/tea/p4-perfect/simulator/ff14-tea-p4-simulator.html",...walk(path.join(root,"src/content/raids/tea/p3-inception/simulator")).map(f=>path.relative(root,f))];
  const uwu=walk(path.join(root,"src/content/raids/uwu")).map(f=>path.relative(root,f)).filter(p=>p.includes("/simulator/"));
  const files=["src/styles/global.css","src/styles/editorial.css","src/content/raids/tea/simulator-shell.css","index.html","src/main.tsx","src/App.tsx",...tea,...uwu,...guideImagePaths(),...[...dirs,...realtime].flatMap(d=>walk(path.join(root,d)).map(f=>path.relative(root,f).replaceAll("\\","/")))];
  return [...new Set(files)].filter(p=>fs.existsSync(path.join(root,p))&&/\.(?:html|svg|mjs|js|jsx|ts|tsx|css)$/.test(p)&&!p.endsWith(".test.mjs")&&p!=="src/lib/markdown.ts"&&!p.includes("/vendor/")&&!p.includes("three.core.min")&&!p.includes("three.module.min"));
}
export function rasterPaths(){return guideImagePaths().filter(p=>/\.(?:png|jpe?g|webp)$/i.test(p));}

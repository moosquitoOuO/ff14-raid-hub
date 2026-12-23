import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {parse} from "@babel/parser";
import {root,guidePaths,literalPaths,rasterPaths} from "./paths.mjs";
import {dictionary} from "./dictionaries.mjs";
import {applyLiterals,inventory,extractTokens,hasHan} from "./tokens.mjs";
const preview=process.argv.includes("--preview");
const localeRoot=path.join(root,"locales/en"),stage=path.join(root,".locale-build/en");
const json=p=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,"utf8")):{};
const read=p=>fs.readFileSync(p,"utf8");
const markdownHelper=read(path.join(root,"src/lib/markdown.ts"));
const aliasMatch=/const LEGACY_GUIDE_ANCHORS[^=]+?=\s*({[\s\S]*?});/.exec(markdownHelper);
if(!aliasMatch)throw Error("Missing canonical guide anchor map");
const aliasAst=parse("("+aliasMatch[1]+")",{plugins:["typescript"]}).program.body[0].expression;
const aliases=Object.fromEntries(aliasAst.properties.map(prop=>[prop.key.value??prop.key.name,prop.value.value]));
const slug=s=>s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-+|-+$/g,"");
function headingRows(s){
 return s.split(/\r?\n/).flatMap((l,i)=>{
   const m=/^(#{2,3})\s+(.+?)\s*$/.exec(l);return m?[{line:i,level:m[1].length,text:m[2]}]:[];
 });
}
function stableIds(s){
 const counts={};return headingRows(s).map(({text})=>{
  const clean=text.replace(/（v\d+(?:-[A-Za-z0-9]+)*）/g,"").replace(/\(v\d+(?:-[A-Za-z0-9]+)*\)/g,"").replace(/\bv\d+-(?:styled|polish|audited|concise)\b/gi,"").replace(/統一風格版?/g,"").replace(/[*_`]/g,"").trim();
  const stage=/^階段\s*(\d+)/.exec(clean);
  const base=stage?"stage-"+stage[1]:(aliases[slug(clean)]??slug(clean))||"section";
  counts[base]=(counts[base]??0)+1;return counts[base]===1?base:base+"-"+counts[base];
 });
}
function linkTargets(s){return [...s.matchAll(/!?\[[^\]\n]*\]\(\s*(<?[^\s)>]+>?)(?:\s+"[^"]*")?\s*\)/g)].map(m=>m[1]).sort();}
function htmlAnchors(s){return [...s.matchAll(/<a\s+id=["']([^"']+)["']/g)].map(m=>m[1]).sort();}
function stampGuide(tc,en,p){
 const t=headingRows(tc),e=headingRows(en),ids=stableIds(tc);
 if(t.length!==e.length||t.some((h,i)=>h.level!==e[i].level))throw Error("Heading sequence mismatch "+p);
 for(const [name,get] of [["link destinations",linkTargets],["HTML anchors",htmlAnchors]])if(JSON.stringify(get(tc))!==JSON.stringify(get(en)))throw Error(name+" mismatch "+p);
 const lines=en.split(/\r?\n/);e.forEach((h,i)=>lines[h.line]=lines[h.line].trimEnd()+" <!--guide-id: "+ids[i]+"-->");
 return lines.join("\n");
}
const missing=[];
const overlays=new Map();
for(const p of literalPaths()){
 const original=read(path.join(root,p));
 const alt=path.join(localeRoot,"images",p);
 if(p.endsWith(".svg")&&fs.existsSync(alt)){const translated=read(alt);const residual=extractTokens(translated,p).map(t=>t.source).filter(k=>!Object.hasOwn(dictionary(p).keep,k));if(residual.length)missing.push({file:p,keys:[...new Set(residual)]});overlays.set(p,translated);continue;}
 const dict=dictionary(p);
 const res=applyLiterals(original,p,dict,{strict:false});
 if(res.missing.length)missing.push({file:p,keys:res.missing});
 // Reparse every translated source; only explicitly kept/missing Han literals can remain.
 const residual=extractTokens(res.source,p).map(t=>t.source).filter(k=>!Object.hasOwn(dict.keep,k)&&!res.missing.includes(k));
 if(residual.length)throw Error("Unaccounted translated Han tokens in "+p+": "+[...new Set(residual)].join(" | "));
 if(res.source!==original)overlays.set(p,res.source);
}
for(const p of guidePaths()){
 const canonical=read(path.join(root,p));
 const translated=path.join(localeRoot,"markdown",p);
 if(!fs.existsSync(translated)){missing.push({file:p,keys:["complete English Markdown"]});continue;}
 overlays.set(p,stampGuide(canonical,read(translated),p));
}
const rasterPolicies=json(path.join(localeRoot,"raster-policy.json"));
for(const p of rasterPaths()){
 const alt=path.join(localeRoot,"images",p),policy=rasterPolicies[p];
 if(policy==="replace"&&fs.existsSync(alt)){
  const original=fs.readFileSync(path.join(root,p)),replacement=fs.readFileSync(alt);
  if(p.endsWith(".png")&&(!original.subarray(0,8).equals(replacement.subarray(0,8))||original.readUInt32BE(16)!==replacement.readUInt32BE(16)||original.readUInt32BE(20)!==replacement.readUInt32BE(20)))throw Error("PNG replacement changed source dimensions/type "+p);
  overlays.set(p,replacement);continue;
 }
 if(policy!=="reuse")missing.push({file:p,keys:["raster text review: explicit reuse or translated replacement"]});
}
const report={preview,missingFiles:missing.length,missingKeys:missing.reduce((n,m)=>n+m.keys.length,0),missing};
console.log("English locale coverage: "+report.missingKeys+" unresolved entries in "+report.missingFiles+" files");
if(missing.length&&!preview){
 console.error(JSON.stringify(report,null,2));
 throw Error("English translation incomplete; publishing blocked");
}
fs.rmSync(stage,{recursive:true,force:true});
fs.mkdirSync(stage,{recursive:true});
for(const p of ["src","public","scripts","index.html","vite.config.ts","tsconfig.json","package.json","package-lock.json"])fs.cpSync(path.join(root,p),path.join(stage,p),{recursive:true});
fs.symlinkSync(path.join(root,"node_modules"),path.join(stage,"node_modules"),process.platform==="win32"?"junction":"dir");
for(const [p,data] of overlays){const out=path.join(stage,p);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,data);}
const index=path.join(stage,"index.html");
fs.writeFileSync(index,read(index).replace('<html lang="zh-Hant"','<html lang="en"').replace('content="zh_TW"','content="en_US"').replace(/(<link rel="canonical" href="|property="og:url" content=")https:\/\/moosquitoouo\.github\.io\/ff14-raid-hub\/"/g,'$1https://moosquitoouo.github.io/ff14-raid-hub/en/"'));
for(const p of literalPaths().filter(p=>p.endsWith(".html")&&p!=="index.html")){
 const target=path.join(stage,p);fs.writeFileSync(target,read(target).replace(/(<html\b[^>]*\blang=["'])zh(?:-[A-Za-z-]+)?(["'])/i,"$1en$2"));
}
fs.writeFileSync(path.join(stage,"translation-report.json"),JSON.stringify(report,null,2));
const npm=process.platform==="win32"?"npm.cmd":"npm";
const run=spawnSync(npm,["run","build"],{cwd:stage,env:{...process.env,FF14_LOCALE:"en",VITE_DUAL_LOCALE:"1"},stdio:"inherit",shell:process.platform==="win32"});
if(run.error||run.status!==0)throw Error("English build failed "+(run.error??run.status));
const dest=path.join(root,"dist/en");fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(path.dirname(dest),{recursive:true});fs.cpSync(path.join(stage,"dist"),dest,{recursive:true});
console.log((preview?"INCOMPLETE LOCAL PREVIEW ONLY: ":"English production: ")+dest);

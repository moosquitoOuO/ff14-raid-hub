import fs from "node:fs";
import path from "node:path";
import { inventory } from "./tokens.mjs";
import { root,guidePaths,literalPaths,rasterPaths } from "./paths.mjs";
import {dictionary,groupFor} from "./dictionaries.mjs";
const args=process.argv.slice(2);
const group=args.includes("--group")?args[args.indexOf("--group")+1]:null;
const arg=group?"":args.find(x=>!x.startsWith("--"))??(args.includes("--summary")?"--summary":"");
const unresolved=args.includes("--untranslated");
const files={};
for(const p of literalPaths().filter(p=>(!group||groupFor(p)===group)&&(!arg||arg==="--summary"||p.startsWith(arg)))){
  const map=inventory(fs.readFileSync(path.join(root,p),"utf8"),p);
  if(unresolved){const d=dictionary(p);for(const k of Object.keys(map))if(Object.hasOwn(d.translations,k)||Object.hasOwn(d.keep,k))delete map[k];}
  if(Object.keys(map).length)files[p]=map;
}
if(arg==="--summary"){
  console.log(JSON.stringify({literalFiles:Object.keys(files).length,literalKeys:Object.values(files).reduce((n,m)=>n+Object.keys(m).length,0),guides:guidePaths().length,raster:rasterPaths().length,counts:Object.fromEntries(Object.entries(files).map(([p,m])=>[p,Object.keys(m).length]))},null,2));
}else {
 const keys={};for(const [p,rows] of Object.entries(files))for(const [k,value] of Object.entries(rows)){(keys[k]??={})[p]=value;}
 console.log(JSON.stringify({...(group?{group,keys}:{literals:files}),markdown:guidePaths().filter(p=>(!arg||p.startsWith(arg))&&(!group||groupFor(p)===group)),raster:rasterPaths().filter(p=>(!arg||p.startsWith(arg))&&(!group||groupFor(p)===group))},null,2));
}

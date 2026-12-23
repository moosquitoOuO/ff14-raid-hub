import fs from "node:fs";
import path from "node:path";
import {root} from "./paths.mjs";
const localeRoot=path.join(root,"locales/en");
function load(file){return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):{};}
export function groupFor(p){return p.startsWith("src/content/raids/")?p.split("/")[3]:p.startsWith("public/workshop/")?"workshop":"portal";}
function merge(...sources){
 const out={translations:{},keep:{}};
 for(const src of sources){
  for(const [k,v] of Object.entries(src.translations??{})){out.translations[k]=v;delete out.keep[k];}
  for(const [k,v] of Object.entries(src.keep??{})){out.keep[k]=v;delete out.translations[k];}
 }
 return out;
}
const shared=()=>load(path.join(localeRoot,"shared.json"));
function group(g){return load(path.join(localeRoot,"groups",g+".json"));}
function local(p){return load(path.join(localeRoot,"literals",p+".json"));}
export function dictionary(p){
 const g=groupFor(p);
 // P2 generated 3D HTML incorporates exact 2D strings; permit safe inherited display strings.
 const inherited=p==="public/workshop/tea-p2-3d/index.html"?merge(group("tea"),local("src/content/raids/tea/p2-sep/simulator/index.html")):{};
 return merge(shared(),inherited,group(g),local(p));
}

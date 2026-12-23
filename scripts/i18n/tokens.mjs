import {parse} from "@babel/parser";
const HAN = /[\p{Script=Han}]/u;
const jsExt = /\.(?:[cm]?js|jsx|tsx?|mts|cts)$/i;
const htmlExt = /\.(?:html|svg)$/i;
export const hasHan = (s) => HAN.test(s);
const escHtml = s => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const escAttr = (s,q) => escHtml(s).replaceAll(q,q === '"' ? "&quot;" : "&#39;");
const escJsx = s => escHtml(s).replaceAll("{","&#123;").replaceAll("}","&#125;");
const escTemplate = s => s.replaceAll("\\","\\\\").replaceAll("`","\\`").replaceAll("${","\\${");
function token(out, source, start, end, kind, encode, offset=0, decoded) {
  let raw=decoded??source.slice(start,end);
  if(!hasHan(raw)) return;
  // Trim only actual text whitespace; preserve exact boundary whitespace.
  if(kind==="jsx-text" || kind==="html-text") {const a=raw.match(/^\s*/)[0].length,b=raw.match(/\s*$/)[0].length; start+=a;end-=b;raw=source.slice(start,end);}
  if(raw && hasHan(raw))out.push({start:start+offset,end:end+offset,source:raw,kind,encode});
}
function jsTokens(source,path,offset=0) {
  const ext=path.toLowerCase();
  const plugins=[...(ext.endsWith(".ts")||ext.endsWith(".tsx")||ext.endsWith(".mts")||ext.endsWith(".cts")?["typescript"]:[]),...(!ext.endsWith(".ts")?["jsx"]:[])];
  const sf=parse(source,{sourceType:"unambiguous",plugins,allowReturnOutsideFunction:true,allowAwaitOutsideFunction:true,errorRecovery:true});
  const out=[];
  function walk(n,parent) {
    if(!n||typeof n!=="object")return;
    if(Array.isArray(n)){for(const item of n)walk(item,parent);return;}
    const a=n.start,b=n.end;
    if(n.type==="StringLiteral") {
      const q=source[a];
      if(parent?.type==="JSXAttribute")token(out,source,a+1,b-1,"jsx-attribute",s=>escAttr(s,q),offset,n.value);
      else token(out,source,a+1,b-1,parent?.type==="ObjectProperty"&&parent.key===n?"js-property-name":"js-string",s=>s.replaceAll("\\","\\\\").replaceAll(q,"\\"+q).replaceAll("\r","\\r").replaceAll("\n","\\n"),offset,n.value);
    } else if(n.type==="RegExpLiteral") {
      // Regexes may parse localized display messages (e.g. 1211 failure counters).
      // Keep flags, groups, escapes and metacharacters; translators supply a reviewed exact pattern.
      const decodedPattern=n.pattern.replace(/\\u(?:\{([0-9a-fA-F]+)\}|([0-9a-fA-F]{4}))/g,(match,a,b)=>{const cp=Number.parseInt(a??b,16);return cp>=0x3000&&cp<=0x10ffff&&!(cp>=0xD800&&cp<=0xDFFF)?String.fromCodePoint(cp):match;});
      if(hasHan(decodedPattern))out.push({start:a+1+offset,end:b-(n.flags?.length??0)-1+offset,source:n.pattern,kind:"js-regex-pattern",encode:v=>v});
    } else if(n.type==="TemplateElement") token(out,source,a,b,"js-template-fragment",escTemplate,offset,n.value?.cooked??n.value?.raw);
    else if(n.type==="JSXText") token(out,source,a,b,"jsx-text",escJsx,offset);
    for(const [key,value] of Object.entries(n))if(!["loc","start","end","extra","leadingComments","trailingComments","innerComments","comments","tokens","errors"].includes(key)&&typeof value==="object")walk(value,n);
  }
  walk(sf,null);return out;
}
function cssTokens(source,offset=0){
 const out=[];const re=/\bcontent\s*:\s*(["'])([\s\S]*?)\1/g;
 for(const m of source.matchAll(re)){const start=m.index+m[0].indexOf(m[1])+1;const q=m[1];const value=m[2].replace(/\\([0-9a-fA-F]{1,6})(?:\s)?/g,(all,hex)=>String.fromCodePoint(Number.parseInt(hex,16)));token(out,source,start,start+m[2].length,"css-content",v=>v.replaceAll("\\","\\\\").replaceAll(q,"\\"+q),offset,value);}
 return out;
}
function htmlTokens(source,path) {
  const out=[];
  // Process scripts using AST; preserve script/style tags and attributes.
  const blocks=/<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*?>([\s\S]*?)<\/\1\s*>/gi;
  const portions=[]; let start=0;
  for(const m of source.matchAll(blocks)){
    portions.push([start,m.index]);
    const p=m.index+m[0].indexOf(">")+1;
    if(m[1].toLowerCase()==="script")out.push(...jsTokens(m[2],path+".js",p));
    else out.push(...cssTokens(m[2],p));
    start=m.index+m[0].length;
  }
  portions.push([start,source.length]);
  for(const [a,b] of portions) {
    const chunk=source.slice(a,b);
    const parts=/<!--[\s\S]*?-->|<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/g;
    for(const m of chunk.matchAll(parts)){
      if(m[0].startsWith("<!--"))continue;
      if(!m[0].startsWith("<")){
        token(out,chunk,m.index,m.index+m[0].length,"html-text",escHtml,a);continue;
      }
      // Standard visible/accessibility text and meta content. Value/data attributes
      // are also inventoried when Han exists: mark non-display values as keep.
      const attrs=/\b(title|aria-label|aria-description|alt|placeholder|label|content|value|data-[\w-]+)\s*=\s*(["'])([\s\S]*?)\2/gi;
      for(const x of m[0].matchAll(attrs)){
        const offset=m.index+x.index+x[0].indexOf(x[2])+1;
        token(out,chunk,offset,offset+x[3].length,"html-attribute",s=>escAttr(s,x[2]),a);
      }
    }
  }
  return out;
}
export function extractTokens(source,path) {
  return (jsExt.test(path)?jsTokens(source,path):htmlExt.test(path)?htmlTokens(source,path):/\.css$/i.test(path)?cssTokens(source):[]).sort((a,b)=>a.start-b.start);
}
export function inventory(source,path) {
  const keys={};for(const t of extractTokens(source,path)){
    const row=keys[t.source]??={kinds:[],lines:[]};
    if(!row.kinds.includes(t.kind))row.kinds.push(t.kind);
    row.lines.push(source.slice(0,t.start).split("\n").length);
  }return keys;
}
export function applyLiterals(source,path,dict,{strict=true}={}){
  const tokens=extractTokens(source,path), missing=[], used=new Set();let result=source;
  for(const t of [...tokens].reverse()){
    const key=t.source;used.add(key);
    if(Object.hasOwn(dict.translations??{},key)){
      const en=dict.translations[key];if(typeof en!=="string")throw Error(path+": invalid translation "+key);
      if(!en.trim() && !["js-string","js-template-fragment"].includes(t.kind))throw Error(path+": empty visible translation "+key);
      if(hasHan(en))throw Error(path+": translation still contains Han text; classify intentional original names using keep: "+key);
      result=result.slice(0,t.start)+t.encode(en)+result.slice(t.end);
    }else if(!Object.hasOwn(dict.keep??{},key)){
      if(!missing.includes(key))missing.push(key);
    }else if(typeof dict.keep[key]!=="string"||!dict.keep[key].trim()) throw Error(path+": unexplained keep "+key);
  }
  const stale=[...Object.keys(dict.translations??{}),...Object.keys(dict.keep??{})].filter(k=>!used.has(k));
  if(strict&&(missing.length||stale.length))throw Error(path+": missing "+missing.length+" stale "+stale.length);
  return {source:result,missing,stale};
}

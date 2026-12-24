// Compile the two standalone React hosts, leaving gameplay rules and HTML shell intact.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {rolldown} from 'rolldown';
for(const [folder,entry,name,adapter] of [
 ['p15-1211','sim_entry.tsx','tea-1211-simulator.html','tea-p15-2d.mjs'],
 ['p4-perfect','entry.tsx','ff14-tea-p4-simulator.html','tea-p4-2d.mjs']
]){
 const dir=new URL('../../src/content/raids/tea/'+folder+'/simulator/',import.meta.url);
 const b=await rolldown({input:fileURLToPath(new URL(entry,dir)),platform:'browser',transform:{jsx:'react-jsx',define:{'process.env.NODE_ENV':'"production"'}}});
 const g=await b.generate({format:'iife',minify:true,comments:false});
 const js=g.output.find(x=>x.type==='chunk').code.replace(/<\/script/gi,'<\\/script');
 await b.close();
 const file=new URL(name,dir),original=fs.readFileSync(file,'utf8');
 if(!js.includes('__TEA2D_BRIDGE__')||!/<script>\s*(?:"use strict";)?(?:\(\(\)=>\{|\(function\(\)\{)/.test(original))throw Error('Missing canonical 2D bundle anchor '+name);
 const source=original.replace(/<!--TEA2D_START-->[\s\S]*?<!--TEA2D_END-->/g,'').replace(/<script>\s*(?:"use strict";)?(?:\(\(\)=>\{|\(function\(\)\{)[\s\S]*?<\/script>/,()=>'<script>\n'+js+'\n</script>').replace('</body>','<!--TEA2D_START--><script type="module" src="../../../workshop/shared/'+adapter+'"></script><!--TEA2D_END--></body>');
 if(process.argv.includes('--check')){if(original!==source)throw Error('2D standalone bundle drift '+name)}
 else fs.writeFileSync(file,source);
}

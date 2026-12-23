import {spawnSync} from "node:child_process";
import {root} from "./paths.mjs";
const npm=process.platform==="win32"?"npm.cmd":"npm";
const args=process.argv.includes("--preview")?["run","build:en:preview"]:["run","build:en"];
for(const command of [["run","build"],args]){
 const run=spawnSync(npm,command,{cwd:root,env:{...process.env,VITE_DUAL_LOCALE:"1"},stdio:"inherit",shell:process.platform==="win32"});
 if(run.error||run.status!==0)throw Error("Bilingual build failed "+(run.error??run.status));
}

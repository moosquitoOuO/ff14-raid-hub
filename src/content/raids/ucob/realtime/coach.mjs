export function ucobLesson({phase,step,index,t,pos,mem,hero}){
 const target=step.targetAt?.(hero,t+.01,structuredClone(pos),structuredClone(mem))??step.targets[hero];
 const status=step.status?.[hero];
 const lines=[status?`你身上有「${status}」！先看清楚點名。`:'先看看場上已出現的讀條、王與標記。',step.cueForRole?.(hero)??step.cue,'你這次是 '+hero+'，朝青色提示點移動。'];
 if(step.action?.roles.includes(hero))lines.push('在技能判定前按 Q 使用 '+step.action.label+'。');
 return {key:`${phase.id}:${index}`,title:step.name,body:lines.join('\n'),target};
}

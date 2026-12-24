import {createEngine,DT,roles} from '../../public/workshop/fru-shared/engine.generated.mjs';
import {lessonFor} from '../../public/workshop/fru-shared/coach.mjs';
const reports=[];
for(const [seed,ids] of [['5',['p1','p2','p25','p3','p4','p5']],['1',['p4']],['17',['p4']]]){
 for(const phaseId of ids){
  let clear=0,done=0;
  for(const role of roles){
   let engine=createEngine({seed,phaseId,role}),lesson=null,lastIdx=-1,n=0,errors=[];
   engine.start();
   while(engine.view().state==='running'){
    const v=engine.view(),{step,t,pos,mem}=v;
    if(v.index!==lastIdx||n%6===0){lesson=lessonFor(v);lastIdx=v.index;}
    if(lesson.action&&step.sec-t<=Math.min(.25,step.sec/2))engine.action();
    let input=[0,0];
    if(lesson.target){const dx=lesson.target[0]-pos[role][0],dy=lesson.target[1]-pos[role][1],d=Math.hypot(dx,dy),scale=Math.max(d,6.4*DT);input=[dx/scale,dy/scale]}
    const last=engine.tick(input,lesson.facing);
    if(last?.result?.length)errors.push({index:last.index,step:last.name,result:last.result,rolePos:[...v.pos[role]],target:lesson.target});
    n++;
   }
   let v=engine.view();done++;clear+=!v.fails;
   const r={seed,phaseId,role,ticks:n,fail:v.fails,mine:v.mistakes,adv:v.deviations,ctClean:v.mem.ctClean?.length,errors};
   reports.push(r);if(v.fails)console.log('FAIL',JSON.stringify(r));
  }
  console.log('group',seed,phaseId,clear,'/',done);
 }
}
console.log('TOTAL',reports.filter(r=>!r.fail).length,'/',reports.length);
if(reports.some(r=>r.fail))process.exitCode=1;

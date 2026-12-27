import * as engineModule from '../../sims/m9s/engine.mjs';
import {mountRealtime} from '../realtime-shared/trainer.mjs';
export function mountHeavyweight({raid,phaseId}){
 const trainer=mountRealtime({raid,phaseId,engineModule,config:{hideChallengeAction:true,alwaysChallengeAction:true,hideChallengeClock:true,hideChallengeDetails:true,showPostHitGuidance:true,
  extraNote:'MMW 先行練習，只有明列的機制封包；不同於實機全程通關。未核實的機制與輸出／回復不演算。'+(phaseId==='m9-cage'?' 踩塔失誤後，後續牢籠仍按攻略指定角色近似續練，不會重現實際錯誤踩塔後的牢籠狀態；建議用同配置重練。':''),
  lessonFor:f=>({key:f.phase.id+':'+f.index,title:f.hero+' · '+f.step.name,body:f.step.lesson.body,why:f.step.lesson.why,target:f.step.targets[f.hero],facing:f.step.facingTargets?.[f.hero]}),
 }});
 document.querySelector('#mode option[value=challenge]').textContent='分段挑戰（無走位提示）';
 document.querySelector('#mode option[value=teach]').textContent='分段教學';
 return trainer;
}

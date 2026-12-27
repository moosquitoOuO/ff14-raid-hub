import {mountRealtime} from './trainer.mjs';
import * as engineModule from './ucob.engine.generated.mjs';
import {ucobLesson} from '../../sims/ucob/coach.mjs';
export function mountUCoB3D(phaseId){
 mountRealtime({raid:'ucob',phaseId,engineModule,config:{hideChallengeAction:true,alwaysChallengeAction:true,hideChallengeClock:true,hideChallengeDetails:true,defaultVariant:'minto-h3',extraNote:'新敏都 H3（兩坦三補三輸出）・分段練習，非完整時間軸。請參考攻略的未核實與近似說明。',frameAdapter:d=>d.step.marksAt?{...d,step:{...d.step,marks:d.step.marksAt(d.mem,d.step,d.t,d.pos)}}:d,lessonFor:d=>ucobLesson(d)}});
 document.querySelector('#mode option[value=challenge]').textContent='分段挑戰（無走位提示）';
 document.querySelector('#mode option[value=teach]').textContent='分段教學';
}

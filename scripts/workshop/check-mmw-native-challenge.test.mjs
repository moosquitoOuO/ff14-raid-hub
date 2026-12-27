import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeCue,nativeRoleStatus,nativeLiveStatus,nativeProp,nativeBossFace,challengeTitle} from '../../public/workshop/mmw-shared/challenge.mjs';
test('strict native cues retain real cast and marker text but reject strategy solution',()=>{
 for(const cue of ['先閃六個落雷圈，保留到指定島／橋的路','雙坦靠內，補師與 DPS 靠外','用切口縮小到兩角，再選靠 × 光牙的外角','Four cardinal safe positions','Tanks inner, healers/DPS outer'])assert.equal(nativeCue({cue}),'');
 for(const cue of ['棍棒','Club','→','高舉：冷色','Raised hand: Cool colour','Donut · Fangs: +'])assert.equal(nativeCue({cue}),cue);
 assert.equal(challengeTitle(8),'機制 9');
 for(const cue of ['兩槍：四四','Two shots: 4+4'])assert.equal(nativeCue({cue}),'兩槍');
 for(const cue of ['四槍：二二','Four shots: 2+2'])assert.equal(nativeCue({cue}),'四槍');
 for(const cast of ['內翻外轉','外翻內轉'])assert.equal(nativeCue({name:'熱舞地板｜任意策略｜讀條 '+cast}),cast);
 for(const cast of ['Inside Out','Outside In'])assert.equal(nativeCue({name:'Dance floor | arbitrary solution | cast '+cast}),cast);
 assert.equal(nativeCue({name:'熱舞地板｜準備 B 面 3 連指向'}),'');
 assert.equal(nativeCue({cue:'雷＋箭'}),'雷＋箭');
});
test('native role chips preserve observed states and never show inferred assignment',()=>{
 const check=(r,status,expected)=>assert.equal(nativeRoleStatus(r,{status:{D3:status}},'D3',{}),expected);
 check('m5s','舞姿倒數・聚光燈','舞姿倒數');
 check('m5s','α 18 秒','α 18 秒');
 check('m5s','Back-up Dance cones · find same-colour frog','伴舞扇形');
 check('m6s','重熱積蓄（後續六人分攤）','重熱積蓄');
 check('m6s','MMW：飛往南島','');
 check('m7s','分散','');
 check('m8s','連線：拉到對側，偏離對面狼嘴','連線');
 check('m8s','Go northern island on wind-marked side','');
 assert.equal(nativeLiveStatus('馬點名：往東南　噴水易傷　攻擊目標：貓'),'馬點名　噴水易傷');
 assert.equal(nativeLiveStatus('Jabberwock marker: go SE　Water splash vulnerability'),'馬點名　Water splash vulnerability');
 for(const label of ['D3','D4','分攤島','Stack island','王正面','Boss front'])assert.equal(nativeProp({label}),false);
 assert(nativeProp({label:'石柱'}));assert.deepEqual(nativeBossFace([{label:'王正面',x:4,y:8}]),[4,8]);
});
test('late M5 native beat and radial tells omit grouping and safe route',()=>{
 for(const name of ['4 拍節奏 · 雙人','熱舞場地 · 4 拍分攤','Quarter Beats · pairs','Funky Floor · Quarter Beats stacks'])assert.equal(nativeCue({name}),'4 拍節奏');
 for(const name of ['8 拍節奏 · 分散','熱舞場地 · 8 拍分散','Eighth Beats · spread','Funky Floor · Eighth Beats spreads'])assert.equal(nativeCue({name}),'8 拍節奏');
 for(const name of ['外側 · 鋼鐵','熱舞場地 · 鋼鐵','返場夜狂熱 · 鋼鐵 · D3 扇形','Out · point-blank','Funky Floor · point-blank'])assert.equal(nativeCue({name}),'鋼鐵');
 for(const name of ['內側 · 月環','熱舞場地 · 月環','返場夜狂熱 · 月環 · MT 扇形','In · donut','Funky Floor · donut'])assert.equal(nativeCue({name}),'月環');
});
test('M6 Heat debuff survives until the resolution but does not leak unrelated roles',()=>{
 const previous={status:{MT:'熱積蓄（後續遠離人群）',D3:'重熱積蓄（後續六人分攤）'}};
 const step={name:'熱積蓄：兩人散開、六人分攤',marks:['MT','D3']};
 assert.equal(nativeRoleStatus('m6s',step,'MT',{},previous),'熱積蓄');
 assert.equal(nativeRoleStatus('m6s',step,'D3',{},previous),'重熱積蓄');
 assert.equal(nativeRoleStatus('m6s',step,'ST',{},previous),'');
 assert.equal(nativeRoleStatus('m6s',{name:'下一機制'},'MT',{},previous),'');
});
test('M8 exact opposite slash pose and earth mark retain real distinction not grouping',()=>{
 for(const cue of ['斬空劍切口：左上↘右下','斬空劍切口：左下↗右上','Titanic Pursuit slash: NW ↘ SE','Titanic Pursuit slash: SW ↗ NE'])assert.equal(nativeCue({cue}),cue);
 assert.equal(nativeRoleStatus('m8s',{status:{D3:'土印：六人分攤'}},'D3',{}),'土印');
 assert.equal(nativeRoleStatus('m8s',{status:{D3:'Earth mark: six-player stack'}},'D3',{}),'土印');
});

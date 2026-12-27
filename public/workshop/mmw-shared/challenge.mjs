// 3D presentation boundary only. Original 2D simulator state and rules remain
// unchanged. Challenge never derives labels from authored strategy names.
const nativeCues=new Set([
 '→','←','高舉：冷色','高舉：暖色','兩槍','四槍','火＋箭','雷＋箭',
 '棍棒','近側','遠側冰花','長刀','遠側','團傷','狂暴',
 '鋼鐵・光牙：X','月環・光牙：十字','正三角','倒三角',
 '斬空劍切口：左上↘右下','斬空劍切口：左下↗右上','右半刀＋鋼鐵','左半刀＋鋼鐵','左刀＋月環','右刀＋月環','逆時針','順時針',
]);
export function nativeCue(step){
 const text=String(step.cue||'');
 // The source label encodes the shot animation AND the strategy's answer.
 // Preserve only the observable number of shots.
 if(/^(?:兩槍：四四|Two shots: 4\+4)$/u.test(text))return '兩槍';
 if(/^(?:四槍：二二|Four shots: 2\+2)$/u.test(text))return '四槍';
 // M5S source stores the native cast as a suffix on a strategy-stage name.
 // Extract that exact cast token, never the preceding stage or solution.
 const cast=String(step.name||'').match(/(?:｜讀條 | \| cast )(內翻外轉|外翻內轉|Inside Out|Outside In)$/u);
 if(cast)return cast[1];
 // Some late M5S source step names combine observable cast with the
 // solution wording. Retain only the spell/beat count and radial type.
 const name=String(step.name||'');
 if(/^(?:4 拍節奏 · 雙人|Quarter Beats · pairs|Quarter Beats · pair stacks|熱舞場地 · 4 拍分攤|Funky Floor · Quarter Beats stacks)$/u.test(name))return '4 拍節奏';
 if(/^(?:8 拍節奏 · 分散|Eighth Beats · spread|Eighth Beats · spread all|熱舞場地 · 8 拍分散|Funky Floor · Eighth Beats spreads)$/u.test(name))return '8 拍節奏';
 const radial=name.match(/^(?:熱舞場地 · |Funky Floor · |外側 · |Out · |內側 · |In · |返場夜狂熱 · |Arcady Night Encore · )(鋼鐵|月環|point-blank|donut)(?: · .*|$)/iu)||
   name.match(/^(鋼鐵|月環|point-blank|donut)(?:＋扇形|\+ cone| \+ cone)/iu)||
   name.match(/^(?:內翻外轉|外翻內轉|Inside Out|Outside In)(?:｜| \| )(鋼鐵|月環|Point-blank|Donut)$/iu);
 if(radial)return /^(?:鋼鐵|point-blank)$/iu.test(radial[1])?'鋼鐵':'月環';
 if(nativeCues.has(text)||/^(?:[左右](?:半)?刀＋(?:鋼鐵|月環)|[鋼鐵月環]+・光牙：[X十字]+|近側冰花)$/u.test(text)||/^(?:Raised hand: (?:Cool|Warm) colour|(?:Fire|Lightning) \+ arrows|Club|Sword|Nearest|Farthest|Far flowers|Near flowers|Raidwide|Enrage|Point-blank · Fangs: X|Donut · Fangs: \+|Upright triangle|Inverted triangle|Titanic Pursuit slash: (?:NW ↘ SE|SW ↗ NE)|(?:Right|Left) half cleave＋Point-blank|(?:Right|Left) cleave＋Donut|CCW|CW)$/u.test(text))return text;
 if(/^(?:大勁風：|Aero III:)/u.test(text))return '大勁風';
 return '';
}
export function nativeRoleStatus(raid,step,hero,mem,previous){
 const text=String(step.status?.[hero]||'');
 if(raid==='m5s'){
  if(/^(?:(?:[αβ]|內翻外轉) )?\d+ ?(?:秒|s)$/.test(text))return text;
  if(/(?:王正在讀條：4 拍節奏|Boss casting: Quarter Beats)/u.test(text))return '王正在讀條：4 拍節奏';
  if(/(?:王正在讀條：8 拍節奏|Boss casting: Eighth Beats)/u.test(text))return '王正在讀條：8 拍節奏';
  if(/(?:舞姿倒數|Dance timer)/u.test(text))return '舞姿倒數';
  if(/(?:伴舞扇形|Back-up Dance cones)/u.test(text))return '伴舞扇形';
 }
 if(raid==='m6s'){
  // Preserve the same already-disclosed debuff until the heat resolution.
  if(!text&&/^(?:熱積蓄：兩人散開、六人分攤|Heat: two spreads and six-player stack)$/u.test(step.name||'')){
   return nativeRoleStatus(raid,previous||{},hero,mem);
  }
  if(!text&&/^(?:中央流沙：雙補熱積蓄|Central quicksand: healer heat spreads)$/u.test(step.name||'')&&step.marks?.includes(hero))return '熱積蓄';
  if(/^(?:重熱積蓄|Heavy heat)/u.test(text))return '重熱積蓄';
  if(/^(?:熱積蓄|Heat accumulation)/u.test(text))return '熱積蓄';
  if(/^(?:翅膀爆彈怪|Heaven bomb)/u.test(text))return '翅膀爆彈怪';
  if(/^(?:普通爆彈怪|Normal paint bomb)/u.test(text))return '普通爆彈怪';
  if(/^(?:點名：|Marked:)/u.test(text))return '點名';
 }
 if(raid==='m7s'){
  const actual=step.statusLive?.[hero];
  if(/^(?:近側揮打|遠側揮打|Smash Here|Smash There)$/u.test(actual||''))return actual;
 }
 if(raid==='m8s'){
  if(/(?:土詛咒|EarthCurse)/u.test(text))return '土詛咒';
  if(/(?:風詛咒|WindCurse)/u.test(text))return '風詛咒';
  if(/^(?:風印：|Wind mark:)/u.test(text))return '風印';
  if(/^(?:土印：|Earth mark:)/u.test(text))return '土印';
  if(/^(?:連線：|Tether:)/u.test(text)||text==='連線'||text==='Tether')return '連線';
  if(/^(?:近線|遠線|藍標|狂風分散點名|Close tether|Distant tether|Blue marker|Gust spread marker)$/u.test(text))return text;
 }
 return '';
}
export function nativeLiveStatus(text){
 return String(text||'').split('　').map(s=>/^(?:馬點名：|Jabberwock marker:)/u.test(s)?'馬點名':s)
 .filter(s=>/^(?:束縛：馬正追你|馬點名|水圈將在[0-9.]+s 落腳下|羽魟連線：[0-9.]+s 大水花|噴水易傷|被貓打中：HP 上限／攻擊下降|Bind: Jabberwock is chasing you|Jabberwock marker|Water puddle drops in [0-9.]+s.*|Feather Ray tether: [0-9.]+s.*|Water splash vulnerability|Hit by Gimme Cat: reduced max HP and damage)$/.test(s)).join('　');
}
export function challengeTitle(index){return '機制 '+(index+1);}
export function syncChallengeControls(doc,challenge){
 const hints=doc.getElementById('hints');
 hints.disabled=challenge;
 hints.closest('label').hidden=challenge;
 hints.closest('label').style.display=challenge?'none':'';
 if(challenge)hints.checked=false;
 const brief=doc.getElementById('brief');
 brief.hidden=challenge;
 if(challenge)brief.textContent='';
}
export function nativeProp(p){
 return !/^(?:D[34]|王正面|Boss front|分攤島|Stack island|Stack platform)$/iu.test(p.label||'');
}

export function nativeBossFace(props){const p=(props||[]).find(x=>/^(?:王正面|Boss front)$/u.test(x.label||''));return p?[p.x,p.y]:undefined;}

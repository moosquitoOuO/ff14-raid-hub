import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { guideSections, roleMatches, rolesForGuide, type GuideRole } from "../lib/guideSections";
import { hasRoleBrief, roleGuideStatus, pendingRoleReason, roleBrief, type BranchGroup, type BriefCard } from "../lib/roleBriefs";

function BranchPicker({group,renderCard}: {group:BranchGroup;renderCard:(card:BriefCard)=>React.ReactNode}) {
  const [selected,setSelected]=useState('');
  const choice=group.choices.find(c=>c.key===selected);
  return <div className="role-branch">
    <label>{group.title}<select value={selected} onChange={e=>setSelected(e.target.value)}>
      <option value="">選擇實際點名／條件</option>
      {group.choices.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}
    </select></label>
    {choice ? choice.cards.map(renderCard) : <details><summary>查看全部條件</summary>{group.choices.flatMap(c=>c.cards).map(renderCard)}</details>}
  </div>;
}

export function RoleFocus({ markdown, strategy, guideKey }: { markdown: string; strategy: string; guideKey:string }) {
  const [role, setRole] = useState<GuideRole | null>(null);
  const sections = useMemo(() => guideSections(markdown), [markdown]);
  const location = useLocation();
  const english=document.documentElement.lang.startsWith('en');
  const status=roleGuideStatus(guideKey);const reason=pendingRoleReason(guideKey,english);
  const brief=useMemo(()=>role?roleBrief(guideKey,markdown,role,english):null,[guideKey,markdown,role,english]);
  const matches = role ? sections.filter(section => roleMatches(section.text + "\n" + section.content, role)) : [];
  const sectionPath = (id: string) => {
    const search = new URLSearchParams(location.search);
    search.set("section", id);
    return { pathname: location.pathname, search: "?" + search.toString() };
  };
  const renderCard=(card:BriefCard)=><article className="role-duty" key={card.anchor+card.title}>
    <h4>{card.title}</h4><p>{card.text}</p>
    <Link to={sectionPath(card.anchor)}>看原攻略與圖解 <span aria-hidden="true">↗</span></Link>
  </article>;
  return <section className="role-focus" aria-labelledby="role-focus-title">
    <div className="role-focus-heading"><div><span className="role-focus-kicker">本站採用打法</span><strong>{strategy}</strong></div><span className="role-focus-badge">{status==="conditions" ? "身份／條件指南" : hasRoleBrief(guideKey) ? "已整理分工" : "未整理分工"}</span></div>
    <h2 id="role-focus-title">依自己的職能查看</h2>
    <div className="role-focus-options" role="group" aria-label="職能篩選">
      <button type="button" className={!role ? "selected" : ""} aria-pressed={!role} onClick={() => setRole(null)}>全隊</button>
      {rolesForGuide(guideKey).map(item => <button type="button" key={item} className={role === item ? "selected" : ""} aria-pressed={role === item} onClick={() => setRole(item)}>{item}</button>)}
    </div>
    {role ? <div className="role-focus-results" aria-live="polite" key={role}>
      {brief ? <div className="role-brief">
        <div className="role-brief-intro"><strong>{role} · {brief.scope}</strong><p>{brief.caveat}</p></div>
        {brief.cards.length>0 && <><h3>{brief.kind==="conditions"?"按實際身份與條件處理":"你的分工與路線"}</h3><div className="role-duty-list">{brief.cards.map(renderCard)}</div></>}
        {brief.branches.length>0 && <><h3>依當次隨機條件判斷</h3><div className="role-branches">{brief.branches.map(g=><BranchPicker key={g.title} group={g} renderCard={renderCard}/>)}</div></>}
        <p>共通機制、完整圖解與來源仍保留於下方，請一併閱讀。</p>
      </div> : <p className="role-unverified">{reason||"此階段的逐職能路線尚未核實整理。下列只是原攻略章節索引，並非已驗證的職能攻略。"}</p>}
      <details className="role-index"><summary>原攻略相關章節</summary>
        <p>以下章節在原攻略明確提及 {role} 或所屬職能。共同機制與其他變體仍需閱讀，完整攻略保留於下方。</p>
        {matches.length ? <ul>{matches.map(section => <li key={section.id}><Link to={sectionPath(section.id)}>{section.text}<span aria-hidden="true"> ›</span></Link></li>)}</ul>
          : <p>沒有明確職能標記，請參照下方完整分工與圖解。</p>}
      </details>
    </div> : <p className="role-focus-help">{status==="conditions" ? "本階段主要依隨機身份或部分已知角色分組，尚非完整固定職能路線。選擇職能查看有來源的條件。" : hasRoleBrief(guideKey) ? "先選擇職能，查看已整理分工、站位與隨機分支；完整攻略仍保留於下方。" : (reason||"此階段尚未整理逐職能分工。可先選職能查閱相關原攻略，全隊機制仍在下方。")}</p>}
  </section>;
}

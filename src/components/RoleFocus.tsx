import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { guideSections, roleMatches, roles, type GuideRole } from "../lib/guideSections";

export function RoleFocus({ markdown, strategy }: { markdown: string; strategy: string }) {
  const [role, setRole] = useState<GuideRole | null>(null);
  const sections = useMemo(() => guideSections(markdown), [markdown]);
  const location = useLocation();
  const matches = role ? sections.filter(section => roleMatches(section.text + "\n" + section.content, role)) : [];
  const sectionPath = (id: string) => {
    const search = new URLSearchParams(location.search);
    search.set("section", id);
    return { pathname: location.pathname, search: "?" + search.toString() };
  };
  return <section className="role-focus" aria-labelledby="role-focus-title">
    <div className="role-focus-heading"><div><span className="role-focus-kicker">本站採用打法</span><strong>{strategy}</strong></div><span className="role-focus-badge">攻略索引</span></div>
    <h2 id="role-focus-title">依自己的職能查看</h2>
    <div className="role-focus-options" role="group" aria-label="職能篩選">
      <button type="button" className={!role ? "selected" : ""} aria-pressed={!role} onClick={() => setRole(null)}>全隊</button>
      {roles.map(item => <button type="button" key={item} className={role === item ? "selected" : ""} aria-pressed={role === item} onClick={() => setRole(item)}>{item}</button>)}
    </div>
    {role ? <div className="role-focus-results" aria-live="polite">
      <p>以下章節在原攻略明確提及 {role} 或所屬職能。共同機制與其他變體仍需閱讀，完整攻略保留於下方。</p>
      {matches.length ? <ul>{matches.map(section => <li key={section.id}><Link to={sectionPath(section.id)}>{section.text}<span aria-hidden="true"> ›</span></Link></li>)}</ul>
        : <p>沒有明確職能標記，請參照下方完整分工與圖解。</p>}
    </div> : <p className="role-focus-help">先選擇職能，直接跳到原攻略相關章節。不更改原打法，也不隱藏全隊共同機制。</p>}
  </section>;
}

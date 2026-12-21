import { Link, useSearchParams } from "react-router-dom";
import { getPhase, getRaid } from "../data/raids";

const publicSite = "https://moosquitoOuO.github.io/ff14-raid-hub/";
const issueRoot = "https://github.com/moosquitoOuO/ff14-raid-hub/issues";
const categories = [
  { id: "guide", form: "01-guide.yml", title: "攻略有誤", detail: "機制、站位、分工、圖片或打法解說與實戰不符。" },
  { id: "sim", form: "02-simulator.yml", title: "模擬器判定有誤", detail: "招式時序、範圍、隊友跑位、安全點或成功／失敗判定與實戰不符。" },
  { id: "website", form: "03-website.yml", title: "網站或操作問題", detail: "載入失敗、破圖、按鈕無法使用、畫面卡頓或手機排版等問題。" },
] as const;

export function FeedbackPage() {
  const [params] = useSearchParams();
  const raid = getRaid(params.get("raid") ?? "");
  const phase = raid ? getPhase(raid.id, params.get("phase") ?? "") : undefined;
  const view = params.get("view");
  const hasContext = raid && phase?.status === "live" &&
    ((view === "guide" && phase.guide) || (view === "sim" && phase.simulator));
  const returnTo = hasContext ? `/raid/${raid.id}/${phase.id}/${view}` : "/";
  const context = hasContext ? `${raid.name} · ${phase.code} ${phase.name}` : "";
  const issueUrl = (category: typeof categories[number]) => {
    const query = new URLSearchParams({ template: category.form });
    if (hasContext && (category.id === view || category.id === "website")) {
      query.set("page", `${publicSite}#${returnTo}`);
      if (category.id !== "website") query.set("phase", context);
    }
    return `${issueRoot}/new?${query}`;
  };

  return (
    <main className="page feedback-page">
      <Link className="back-link" to={returnTo}>{hasContext ? "返回原頁面" : "返回副本總覽"}</Link>
      <h1>回報問題</h1>
      {hasContext ? <p>目前頁面：{context} · {view === "sim" ? "模擬器" : "攻略"}</p> : null}
      <p className="feedback-notice">
        回報會在 GitHub 公開顯示，提交前須登入 GitHub。請勿附上電郵、帳號資料、未公開連結或未遮蓋個資的截圖。
      </p>
      <ul className="feedback-options">
        {categories.map((category) => (
          <li key={category.id}>
            <a className="ghost-btn" href={issueUrl(category)}>回報{category.title}</a>
            <p>{category.detail}</p>
          </li>
        ))}
      </ul>
      <p className="muted">
        機制問題請盡量附上角色、出現的組合及影片時間點。網站問題請寫下操作步驟和使用的裝置。
      </p>
      <p><a href={`${issueRoot}/new/choose`}>也可直接在 GitHub 選擇回報表單</a></p>
    </main>
  );
}

export function phaseFeedbackPath(raidId: string, phaseId: string, view: "guide" | "sim") {
  return `/feedback?${new URLSearchParams({ raid: raidId, phase: phaseId, view })}`;
}

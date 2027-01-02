import { Link } from "react-router-dom";
import { readRecentPractice, resumeHref } from "../lib/practiceHistory";

export function RecentPracticeCard() {
  const recent = readRecentPractice();
  if (!recent) return <div className="practice-continue empty"><strong>繼續練習</strong><p>開始任一模擬器後，這裡會記住上次的練習設定。只儲存在此裝置。</p></div>;
  const mode = ["teaching", "guided", "teach", "practice", "guide", "hints"].includes(recent.mode || "") ? "教學" : recent.mode === "challenge" ? "挑戰" : recent.mode === "demo" ? "示範" : recent.modeLabel || "";
  return <div className="practice-continue"><div><span>上次練習</span><strong>{recent.title}</strong>
    <p>{[recent.roleLabel || recent.role,mode].filter(Boolean).join(" · ") || "再開啟練習"}</p></div><Link className="solid-btn" to={resumeHref(recent)}>繼續練習 ›</Link></div>;
}

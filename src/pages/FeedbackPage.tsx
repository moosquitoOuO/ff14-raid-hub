import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getPhase, getRaid } from "../data/raids";
import { workshopTools } from "../data/workshop";
import { canonicalGuideAnchor, extractToc, playerFacingMarkdown } from "../lib/markdown";

const endpoint = "https://ff14-raid-hub-feedback-cyrus.tenaciousode8.chatgpt.site/api/feedback";
const categories = [
  { id: "guide", title: "攻略有誤", detail: "請寫出哪個機制或站位有誤、正確做法；如有公開影片，可附連結和時間點。" },
  { id: "sim", title: "模擬器判定有誤", detail: "請寫出練習職能（MT、H1、D1 等）、出現的組合、實際發生的判定和你的預期。" },
  { id: "website", title: "網站或操作問題", detail: "請寫下操作步驟、看到的問題，以及裝置或瀏覽器。" },
] as const;
type Kind = typeof categories[number]["id"];
type View = "guide" | "sim";
type ReportContext = { raid: string; phase: string; view: View; label: string; workshopId?: string };

// Use the catalog's explicit guide route, never infer a phase from the file
// name (e.g. UWU p5-3d is P4B). Only a live, registered sim is reportable.
function workshopReportContext(toolId: string): ReportContext | null {
  const tool = workshopTools.find(item => item.id === toolId);
  const match = tool?.guidePath.match(/^\/raid\/([a-z0-9]+)\/([a-z0-9]+)\/guide$/);
  if (!tool || !match) return null;
  const raid = getRaid(match[1]);
  const phase = raid && getPhase(raid.id, match[2]);
  if (!raid || !phase?.guide || !phase.simulator) return null;
  return { raid: raid.id, phase: phase.id, view: "sim", label: tool.name, workshopId: tool.id };
}

export function workshopFeedbackPath(toolId: string): string | null {
  const context = workshopReportContext(toolId);
  if (!context) return null;
  const params = new URLSearchParams({ raid: context.raid, phase: context.phase, view: context.view, workshop: toolId });
  return `/feedback?${params}`;
}

export function FeedbackPage() {
  const [params] = useSearchParams();
  const raid = getRaid(params.get("raid") ?? "");
  const phase = raid ? getPhase(raid.id, params.get("phase") ?? "") : undefined;
  const view = params.get("view");
  const normalContext: ReportContext | null = raid && phase?.status === "live" &&
    ((view === "guide" && phase.guide) || (view === "sim" && phase.simulator))
    ? { raid: raid.id, phase: phase.id, view, label: `${raid.name} · ${phase.code} ${phase.name}` }
    : null;
  const workshop = params.has("workshop") ? workshopReportContext(params.get("workshop") ?? "") : null;
  // A forged/stale workshop link degrades to a generic report. Never attach
  // a 2D phase or a 3D label to inconsistent query parameters.
  const context = params.has("workshop")
    ? workshop && normalContext?.raid === workshop.raid && normalContext.phase === workshop.phase
      && normalContext.view === "sim" ? workshop : null
    : normalContext;
  // Resolve a bundled guide heading, never trust the raw query as report text.
  const sectionId = canonicalGuideAnchor(params.get("section") ?? "");
  const section = sectionId && context?.view === "guide" && phase?.guide
    ? extractToc(playerFacingMarkdown(phase.guide.markdown)).find(({ id }) => id === sectionId)
    : undefined;
  const returnTo = context?.workshopId ? `/workshop/${context.workshopId}`
    : context
      ? `/raid/${context.raid}/${context.phase}/${context.view}${section ? `?${new URLSearchParams({ section: section.id })}` : ""}`
    : "/";

  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "auto" }); }, [returnTo]);

  return (
    <main className="page feedback-page">
      <Link className="back-link" to={returnTo}>{context ? "返回原頁面" : "返回副本總覽"}</Link>
      <h1>回報問題</h1>
      {context && <p className="feedback-context">目前頁面：{context.label}{context.workshopId ? " · 工作坊" : <> · {context.view === "sim" ? "模擬器" : "攻略"}{section ? ` · ${section.text}` : ""}</>}</p>}
      {context?.workshopId && (
        <div className="feedback-workshop-note">
          <p>若從模擬器開啟回報，原本的練習仍在上一個分頁。關閉此分頁即可繼續；返回原頁面會另開一份練習。</p>
          <button className="ghost-btn" type="button" onClick={() => window.close()}>關閉回報分頁</button>
        </div>
      )}
      <p className="feedback-notice">
        無需登入，回報內容不會公開。請勿填寫電郵、帳號資料或未公開連結。
      </p>
      <FeedbackForm key={returnTo} context={context} sectionLabel={section?.text} />
    </main>
  );
}

function FeedbackForm({ context, sectionLabel }: { context: ReportContext | null; sectionLabel?: string }) {
  const [kind, setKind] = useState<Kind | "">(context?.view ?? "");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState("");
  const successRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (status !== "sent") return;
    // The shorter receipt replaces a tall form. Reset scroll *after* the
    // replacement has committed; otherwise scroll anchoring can leave the
    // return link covered by the sticky header on a small screen.
    successRef.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [status]);
  const inFlight = useRef(false);
  const retry = useRef<{ payload: string; id: string } | null>(null);
  const chosen = categories.find((category) => category.id === kind);
  // The existing server accepts only a canonical raid/phase/view; retain that
  // classification and include source labels in the existing description.
  // The heading comes from the same validated, localized TOC as the visible context.
  const sourcePrefix = context?.workshopId ? `[Workshop 3D: ${context.workshopId}]\n`
    : sectionLabel ? `[攻略小節：${sectionLabel}]\n` : "";
  const bodyLimit = 4000 - sourcePrefix.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !chosen) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const body = String(data.get("body") ?? "").trim();
    const seed = kind === "sim" ? String(data.get("seed") ?? "").trim() : "";
    if ([...title].length < 8 || [...body].length < 20) {
      setMessage("請填寫至少 8 字的標題和 20 字的說明。");
      return;
    }
    if (body.length > bodyLimit) {
      setMessage("問題說明超出字數限制。");
      return;
    }
    const payload = JSON.stringify({
      kind, raid: context?.raid ?? "", phase: context?.phase ?? "", view: context?.view ?? "",
      title, body: sourcePrefix + body, seed, website: String(data.get("website") ?? ""),
    });
    const id = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID();
    retry.current = { payload, id };
    inFlight.current = true;
    setStatus("sending");
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...JSON.parse(payload), id }),
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        setMessage(response.status === 429
          ? "回報暫時太多，請稍後再試。你填的內容仍在。"
          : "暫時無法送出。你填的內容仍在，請稍後再試。");
        setStatus("idle");
        return;
      }
      const result = await response.json();
      if (result.ok !== true || result.id !== id) throw new Error("Unconfirmed feedback receipt");
      setReceipt(id);
      retry.current = null;
      setStatus("sent");
    } catch {
      setMessage("未能確認是否送出。你填的內容仍在，可以重試。");
      setStatus("idle");
    } finally {
      inFlight.current = false;
    }
  }

  return status === "sent" ? (
    <section ref={successRef} tabIndex={-1} className="feedback-success" role="status">
      <h2>已收到回報</h2>
      <p>回報編號：<code>{receipt}</code></p>
      <button className="ghost-btn" onClick={() => { setKind(context?.view ?? ""); setStatus("idle"); }}>再填一份</button>
    </section>
  ) : (
    <form className="feedback-form" onSubmit={submit} aria-busy={status === "sending"}>
      <fieldset disabled={status === "sending"}>
        <label htmlFor="feedback-kind">問題類型</label>
        <select id="feedback-kind" name="kind" value={kind} required
          onChange={(event) => setKind(event.target.value as Kind | "")}>
          <option value="" disabled>選擇類型</option>
          {categories.map(({ id, title: label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <label htmlFor="feedback-title">標題（8 至 120 字）</label>
        <input id="feedback-title" name="title" minLength={8} maxLength={120} required />
        <label htmlFor="feedback-body">{sourcePrefix ? <>問題說明（20 至 {bodyLimit.toLocaleString()} 字）</> : "問題說明（20 至 4,000 字）"}</label>
        {sourcePrefix && <p className="feedback-source">來源會自動附在說明：<code>{sourcePrefix.trim()}</code></p>}
        <textarea id="feedback-body" name="body" rows={6} minLength={20} maxLength={bodyLimit} required aria-describedby="feedback-hint" />
        <p id="feedback-hint">{chosen?.detail ?? "請寫下副本、階段，以及你看到的問題。"}</p>
        {kind === "sim" && <div className="feedback-seed">
          <label htmlFor="feedback-seed">種子碼（選填）</label>
          <input id="feedback-seed" name="seed" maxLength={80} autoComplete="off" />
        </div>}
        <div className="feedback-trap" aria-hidden="true">
          <label htmlFor="feedback-website">此欄留空</label>
          <input id="feedback-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <button type="submit" className="ghost-btn">{status === "sending" ? "正在送出…" : "送出回報"}</button>
      </fieldset>
      {message && <p className="feedback-error" role="alert">{message}</p>}
    </form>
  );
}

export function phaseFeedbackPath(raidId: string, phaseId: string, view: View, section?: string) {
  const params = new URLSearchParams({ raid: raidId, phase: phaseId, view });
  if (view === "guide" && section) params.set("section", section);
  return `/feedback?${params}`;
}

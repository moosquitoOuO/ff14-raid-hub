import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { assetUrl } from "../lib/assetUrl";
import { NAME_LIMIT, WISH_LIMIT, WISH_ENDPOINT, workshopWishPayload } from "../lib/workshopWish";

export function WorkshopWish() {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState("");
  const [character, setCharacter] = useState("");
  const [wish, setWish] = useState("");
  const inFlight = useRef(false);
  const retry = useRef<{ payload: string; id: string } | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const characterRef = useRef<HTMLInputElement>(null);
  const resetFocus = useRef(false);

  useLayoutEffect(() => {
    if (status === "sent") successRef.current?.focus();
    if (status === "idle" && resetFocus.current) {
      resetFocus.current = false;
      characterRef.current?.focus();
    }
  }, [status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    const fields = workshopWishPayload(character, wish, String(form.get("website") ?? ""));
    if (!fields) {
      setMessage("請填寫有效的遊戲角色名稱和願望，並確認字數。");
      return;
    }
    const payload = JSON.stringify(fields);
    const id = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID();
    retry.current = { payload, id };
    inFlight.current = true;
    setStatus("sending");
    setMessage("");
    try {
      const response = await fetch(WISH_ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, id }),
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        setMessage(response.status === 429
          ? "目前許願太多了，請稍後重試。你填寫的內容仍在。"
          : "暫時無法送出願望。你填寫的內容仍在，請稍後重試。");
        setStatus("idle");
        return;
      }
      const result = await response.json();
      if (result.ok !== true || result.id !== id) throw new Error("Unconfirmed wish receipt");
      setReceipt(id);
      setCharacter("");
      setWish("");
      retry.current = null;
      setStatus("sent");
    } catch {
      setMessage("尚未確認願望是否送出，你填寫的內容仍在，可以重試。");
      setStatus("idle");
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <section className={`workshop-wish card${expanded ? " is-expanded" : ""}`} aria-labelledby="workshop-wish-title">
      <div className="workshop-wish-intro">
        <img className="workshop-wish-portrait"
          src={assetUrl("workshop/shared/lina-encourage.webp")}
          width={480} height={536} decoding="async" alt="" />
        <div className="workshop-wish-copy">
          <p className="section-kicker">WISHING WELL</p>
          <h2 id="workshop-wish-title" className="section-title" tabIndex={-1}>璃娜的許願池</h2>
          <p>想練習哪個機制？有什麼小工具想加入工作坊？把你的想法告訴璃娜吧。</p>
          <div className="workshop-wish-actions">
            <span className="workshop-wish-badge">早八健康步道 · 固團專屬</span>
            <button className="ghost-btn workshop-wish-toggle" type="button" aria-expanded={expanded}
              aria-controls="workshop-wish-content" disabled={status === "sending"}
              onClick={() => setExpanded(previous => !previous)}>{expanded ? "收起許願池" : "打開許願池"}</button>
          </div>
        </div>
      </div>
      <div id="workshop-wish-content" className="workshop-wish-content" hidden={!expanded}>
        <p id="workshop-wish-privacy" className="workshop-wish-notice">
          角色名稱與願望僅供站主私下核對及審閱，不會公開。只會考慮固團成員的願望；填寫角色名稱不代表已驗證身分，也不保證實現。請勿填寫真實姓名、帳號或其他個人資料。
        </p>
        {status === "sent" ? (
          <div className="workshop-wish-success" ref={successRef} tabIndex={-1} role="status">
            <h3>願望已送出</h3>
            <p>將由站主核對固團身分並審閱。</p>
            <p className="workshop-wish-receipt">願望編號：<code>{receipt}</code></p>
            <button type="button" className="ghost-btn" onClick={() => {
              setReceipt("");
              resetFocus.current = true;
              setStatus("idle");
            }}>再許一個願望</button>
          </div>
        ) : (
          <form onSubmit={submit} aria-describedby="workshop-wish-privacy" aria-busy={status === "sending"}>
            <fieldset disabled={status === "sending"}>
              <label htmlFor="wish-character">遊戲角色名稱（必填）</label>
              <input ref={characterRef} id="wish-character" name="character" autoComplete="off" required maxLength={NAME_LIMIT}
                value={character} onChange={event => setCharacter(event.target.value)} placeholder="你在固團使用的角色名稱" />
              <label htmlFor="wish-body">你的願望（必填）</label>
              <textarea id="wish-body" name="wish" rows={4} required maxLength={WISH_LIMIT}
                value={wish} onChange={event => setWish(event.target.value)}
                placeholder="例如：希望能練習某個階段的特殊分工……" />
              <p className="workshop-wish-counter">{wish.length} / {WISH_LIMIT}</p>
              <div className="feedback-trap" aria-hidden="true">
                <label htmlFor="wish-website">此欄留空</label>
                <input id="wish-website" name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <button className="ghost-btn" type="submit">{status === "sending" ? "正在送出願望…" : "許下願望"}</button>
            </fieldset>
            {message && <p className="feedback-error" role="alert">{message}</p>}
          </form>
        )}
      </div>
    </section>
  );
}

# 早八健康步道｜FF14 攻略與模擬器 統一風格與 UX 模板（Unified Style & UX Template）

> 適用對象：`1211simubot`（P1.5 骰子 1211式模擬器）、`絕亞p2`（P2 sep改 攻略＋模擬器）、`p4teasim`（P4 完美亞歷山大 攻略＋模擬器）
> 目的：讓三組各自完成的攻略與模擬器，在 **早八健康步道** FF14 整合站（`ff14-raid-hub`）裡看起來、用起來像同一套產品；之後新增 P1、P3 或其他絕本／零式時也直接沿用本模板。
> 原則：**所有風格調整都由各編輯成員自己動手**。整合負責人只提供模板、整合與驗收，不會直接修改任何攻略或模擬器。
> 本模板只規範「外觀、版面、操作慣例、文件結構」，**不規範機制內容**。

---

## 0. 零改動原則（Zero-regression Rule）

1. **只改 CSS／版面／UI 外框／文件排版與樣式**。
2. **絕不改動**已驗證的遊戲物理、碰撞判定（hitbox）、座標、機制時間軸、判定條件、隨機規則、職能／號碼分配邏輯。
3. **攻略內容事實不改**：站位、機制說明、影片依據、滅團條件維持原樣；只調整標題層級、提示框寫法、表格樣式、圖片外框與導覽。
4. 調整後請**重跑你們原本的驗證**（截圖比對、自動測試或逐階段手動試玩），確認判定結果與調整前完全一致。
5. 若某個樣式調整「不得不」碰到判定邏輯（例如把結果文字搬到新的結果橫幅），只搬「顯示位置」，不改「顯示內容的產生方式」。

---

## 1. 評比結論與基準挑選

從「人類玩家實際使用」的角度比較：看得懂嗎、找得到按鈕嗎、一畫面內能操作嗎、失敗後能不能一秒重來、深淺色與手機是否可用。

### 1.1 三個模擬器比較

| 面向 | P1.5 1211式（`1211simubot`） | P2 sep改 v2（`絕亞p2`） | P4 完美亞歷山大（`p4teasim`） |
|---|---|---|---|
| 版面 | 大標題＋說明段在上；左畫布、右側欄很長（設定、提示、操作說明、重點、紀錄） | 精簡頂欄＋左（小隊列表／狀態／操作）／中（場地）／右（圖例／日誌）三欄 | 標題列＋階段分頁＋設定列；左畫布、右 HUD |
| 一畫面內完成操作 | 否：右側欄延伸到畫面下方，紀錄需捲動 | 大致可以（桌面寬螢幕） | 大致可以，但上方有三層控制列 |
| 角色／階段選擇 | 下拉選單 | 下拉選單 | **藥丸按鈕（pills）**：階段分頁＋MT～D4 一鍵切換，狀態一眼可見 |
| 練習／正式模式 | 「練習模式（失誤不結束）」核取方塊 | **「正式挑戰（無提示）／分階段練習」**模式選單，語意最清楚 | 「攻略提示：開／關」切換，關閉時會隱藏答案（HUD 改中性文字） |
| 操作方式 | WASD／方向鍵、J/L 轉身、Q/E 技能、空白鍵暫停、R 重置 | 點擊場地移動、WASD／方向鍵微調、空白鍵結算 | WASD／方向鍵／點擊拖曳移動、Space 跳躍、Shift 疾跑、E/Esc 收刀、R 重開 |
| 觸控／滑鼠 | 滑鼠只用來面向游標 | 點擊移動（觸控可用） | 點擊／拖曳移動（觸控可用） |
| 開始前引導 | 無，需自己按「開始」 | 無 | **「準備就緒」覆蓋層＋開始按鈕＋快捷鍵說明** |
| 結果回饋 | 畫布底部文字＋側欄文字 | **置中結果視窗**，列出失敗原因，可「重試本階段／從頭挑戰／檢視場地」 | 右側結果卡片＋「再練一次 (R)」 |
| 深／淺色 | 只有深色（棕黑色系） | 只有深色（藍灰＋天藍強調色） | **有深／淺色切換並記住選擇** |
| 與整合站配色接近度 | 棕色系，偏離 | 藍色系，偏離 | 金色強調，最接近但底色偏紫、淺色主按鈕是黑色 |

**模擬器基準：P4 完美亞歷山大模擬器。**
- 控制項最「看得到、點得到」：階段與職能用藥丸按鈕，不必打開下拉選單找。
- 有開始前的「準備就緒」覆蓋層與快捷鍵說明，第一次使用的人不用猜。
- 三者中唯一支援深／淺色切換並記住偏好，且有滑鼠／觸控拖曳移動。
- 提示開關能切換「有提示練習」與「無提示自測」，結果卡片附一鍵重來。
- 需要補強的地方：吸收 **P2 的精簡頂欄、清楚的「正式挑戰／分階段練習」命名、列出失敗原因的結果視窗與「重試本階段」**，以及 **P1.5 的即時提示文字與下一步倒數**。

### 1.2 兩份攻略比較

| 面向 | P2 sep改 v2（`絕亞p2`） | P4 完美亞歷山大（`p4teasim`） |
|---|---|---|
| 內容結構 | 總覽與核心規則 → 13 階段逐階段詳解 → **全 8 職能一頁式速查表**；每階段有「關鍵注意與滅團紅線」 | 導覽與時間軸總覽 → 場地與場標 → 5 大階段（流程／原理／站位／第一視角示範）→ **P4 戰鬥速查卡** |
| 原理說明 | 規則表清楚，偏「怎麼做」 | **講清楚「為什麼這樣站、要看什麼」**，對開荒理解最有幫助 |
| 提示框 | 只有藍色引言框，滅團紅線寫在條列裡，不夠醒目 | **三種彩色提示框**（重點提示／補充說明／滅團警示），一眼分得出重要性 |
| 導覽 | 頂部 3 個連結＋首屏 13 個階段藥丸 | **左側固定目錄**（含小節、捲動時標示目前章節）、手機可收合 |
| 深／淺色 | 只有深色（藍灰系） | **有深／淺色切換** |
| 圖片 | 卡片＋置中圖說，點擊放大，Esc 關閉 | 卡片＋圖說，點擊放大，Esc 或點擊關閉，有關閉按鈕 |
| 場標顏色 | A 紅、B 黃、C 藍、D 紫（圖中數字點 4 紫、3 藍） | A 紅、B 黃、C 藍、D 紫；1 紅、2 黃（與標準一致） |

**攻略基準：P4 完美亞歷山大圖文攻略。**
- 左側固定目錄＋章節高亮，長攻略中隨時知道自己在哪、能快速跳轉。
- 三種提示框把「重點、補充、滅團」分色，讀者掃一眼就能抓到紅線。
- 支援深／淺色，且內容以「原理 → 站位 → 為什麼」組織，最適合人類學習。
- 需要補強的地方：吸收 **P2 的首屏階段藥丸、每階段固定列出的「滅團紅線」、全職能一頁式速查表**。

---

## 2. 全站統一視覺規範（Design Tokens）

以下數值**直接取自整合站** `src/styles/global.css`，請原樣使用。為了讓大家習慣的命名也能用，另外提供別名（alias），兩者指向同一個顏色。

### 2.1 顏色變數（完整 CSS）

```css
/* ===== 深色（預設）：亞歷山大齒輪／黃銅金 × 深岩 ===== */
:root,
html[data-theme="dark"] {
  /* 整合站原始變數 */
  --bg: #0f1218;
  --bg-elevated: #171c26;
  --bg-card: #1c2330;
  --bg-soft: #222a3a;
  --line: rgba(212, 168, 83, 0.22);
  --line-strong: rgba(230, 194, 120, 0.45);
  --text: #f3ead6;
  --text-muted: #b7ad97;
  --text-faint: #8d8473;
  --brass: #d4a853;
  --brass-bright: #e6c278;
  --brass-deep: #9a7428;
  --danger: #e07a6a;
  --ok: #7dcea0;
  --shadow: 0 18px 50px rgba(0, 0, 0, 0.38);
  --header-bg: rgba(15, 18, 24, 0.88);
  --code-bg: #121722;
  --callout-tip: rgba(212, 168, 83, 0.12);
  --callout-note: rgba(125, 176, 206, 0.12);
  --callout-warning: rgba(224, 122, 106, 0.14);
  --focus: #e6c278;

  /* 別名（方便對照本模板用語） */
  --surface: var(--bg-card);
  --surface-elevated: var(--bg-elevated);
  --border: var(--line);
  --border-strong: var(--line-strong);
  --accent-gold: var(--brass);
  --accent-gold-hover: var(--brass-bright);
  --warn: #e6c278;          /* 整合站沒有獨立 warn，統一用黃銅亮色 */
  --on-accent: #1b1408;     /* 金色按鈕上的文字色 */
  --arena-bg: #0b0d12;      /* 場地畫布外框底色（畫布內部繪圖維持原樣） */
}

/* ===== 淺色：羊皮紙 × 黃銅 ===== */
html[data-theme="light"] {
  --bg: #f6f0e4;
  --bg-elevated: #fffaf1;
  --bg-card: #fffdf8;
  --bg-soft: #efe4cf;
  --line: rgba(122, 90, 28, 0.18);
  --line-strong: rgba(154, 116, 40, 0.4);
  --text: #241c12;
  --text-muted: #5d5344;
  --text-faint: #7a6f5e;
  --brass: #9a7428;
  --brass-bright: #b8892f;
  --brass-deep: #7a5a1c;
  --danger: #b42318;
  --ok: #1f7a4d;
  --shadow: 0 16px 40px rgba(70, 50, 16, 0.12);
  --header-bg: rgba(246, 240, 228, 0.9);
  --code-bg: #f3ead8;
  --callout-tip: rgba(184, 137, 47, 0.12);
  --callout-note: rgba(47, 102, 144, 0.1);
  --callout-warning: rgba(180, 35, 24, 0.1);
  --focus: #9a7428;

  --warn: #8a5a00;
  --on-accent: #1b1408;
  --arena-bg: #0b0d12;      /* 淺色模式下，場地畫布仍維持深色底，確保機制顏色對比 */
}
```

使用規則：
- 所有 UI 顏色一律改用變數，**不要寫死色碼**（例如 `#38bdf8`、`#2563eb`、`#17140f`）。
- **場地畫布內部**（Boss、AoE、玩家點、場標）的繪圖顏色屬於機制辨識的一部分，**維持原樣**，不要為了配合主題改掉。
- 職能色（坦藍、補綠、近戰紅、遠敏橘）若原本就有，可以保留在畫布與小隊列表中。

### 2.2 字型

```css
:root {
  --font-sans: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "WenQuanYi Micro Hei", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
}
body { font-family: var(--font-sans); line-height: 1.7; }
.mono, .timer, kbd { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
```

- 內文 15～17px；輔助文字 12～13px；模擬器標題 18～21px；攻略 h1 約 1.8rem、h2 約 1.45rem。
- 計時器、讀條秒數、座標、快捷鍵用等寬字，避免數字跳動。
- 快捷鍵寫成 `<kbd>R</kbd>` 樣式：

```css
kbd {
  font-family: var(--font-mono); font-size: 0.82em;
  padding: 1px 6px; border-radius: 6px;
  border: 1px solid var(--line-strong); background: var(--code-bg); color: var(--text);
}
```

### 2.3 圓角、間距、陰影

| 用途 | 數值 |
|---|---|
| 小元件（輸入框、kbd） | `--radius-sm: 8px` |
| 按鈕、卡片內區塊 | `--radius-md: 12px` |
| 卡片、面板、圖片框 | `--radius-lg: 16px` |
| 大型面板（hero、階段標頭） | `--radius-xl: 20px` |
| 藥丸按鈕、徽章、分頁 | `--radius-pill: 999px` |
| 間距級距 | 4 / 8 / 12 / 16 / 22 / 28 px |
| 陰影 | `var(--shadow)` |

### 2.4 按鈕層級

```css
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border-radius: 999px; border: 1px solid var(--line);
  background: var(--bg-elevated); color: var(--text);
  padding: 7px 14px; font-size: 0.88rem; font-weight: 650; cursor: pointer;
}
.btn:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }

/* Primary：每個畫面最多一個主要動作（開始／重新開始） */
.btn-primary { background: linear-gradient(180deg, var(--brass-bright), var(--brass)); color: var(--on-accent); border-color: transparent; }
.btn-primary:hover { filter: brightness(1.05); }

/* Secondary：一般動作（暫停、確認站位、技能按鈕） */
.btn-secondary { background: var(--bg-soft); border-color: var(--line-strong); }
.btn-secondary:hover, .btn-secondary[aria-pressed="true"] { color: var(--brass-bright); background: rgba(212, 168, 83, 0.16); }

/* Ghost：次要或導覽（檢視場地、收合、主題切換） */
.btn-ghost { background: transparent; color: var(--text-muted); }
.btn-ghost:hover { border-color: var(--line-strong); color: var(--brass-bright); }

/* Danger：重置全部、放棄等破壞性動作（少用） */
.btn-danger { background: transparent; color: var(--danger); border-color: var(--danger); }
```

- 選取中的藥丸／分頁：`background: rgba(212,168,83,.16); border-color: var(--line-strong); color: var(--brass-bright);`，並加上 `aria-pressed="true"`。
- 按鈕被點過後**要失去焦點**（`blur()`），避免之後按空白鍵又觸發同一個按鈕（P4 已有這個處理，請保留）。

### 2.5 深／淺色切換與整合站同步

整合站用 `<html data-theme="dark|light">`，並把選擇存在 `localStorage` 的 `ff14-raid-portal-theme`。模擬器是用 iframe 嵌入，和整合站同一個網域，因此建議：

```js
// 讀取順序：網址參數 ?theme= → 整合站儲存值 → 自己的儲存值 → 預設 dark
(function () {
  var q = new URLSearchParams(location.search).get("theme");
  var t = q;
  try { t = t || localStorage.getItem("ff14-raid-portal-theme") || localStorage.getItem("tea-sim-theme"); } catch (e) {}
  document.documentElement.dataset.theme = (t === "light") ? "light" : "dark";
})();
function toggleTheme() {
  var r = document.documentElement, n = r.dataset.theme === "light" ? "dark" : "light";
  r.dataset.theme = n;
  try { localStorage.setItem("tea-sim-theme", n); } catch (e) {}
}
```

- 主題切換按鈕放在頂欄右側，文字用「◐ 主題」或「☾ 深色／☀ 淺色」。
- 若獨立開啟（不在整合站內）也要能自己切換。

---

## 3. 模擬器統一 UI/UX 模板（Simulator Standard）

### 3.1 版面骨架

目標：**桌機 1366×768（扣掉整合站外框後約 1366×680）一畫面內完成操作，不需捲動。**

```
┌──────────────────────────────────────────────────────────────────────┐
│ 頂欄 HUD（高約 48～56px）                                              │
│ [徽章] 標題・階段名   [階段 pills] [職能/號碼 pills] [模式切換] [速度]  │
│                                        [◐主題] [重新開始 (R)]          │
├────────────────────────────────────────────┬─────────────────────────┤
│ 場地資訊列：階段 x/n ・目前機制 ・讀條 ・倒數   │ 你的狀態（chips）        │
│                                            │  角色 / 點名 / Buff      │
│          ┌──────────────────┐              ├─────────────────────────┤
│          │                  │              │ 即時提示（練習模式才顯示）│
│          │   正方形場地畫布   │              ├─────────────────────────┤
│          │  （置中、1:1）    │              │ 結果橫幅（結束時出現）    │
│          │                  │              │  ✓ 通過 / ✗ 失敗＋原因    │
│          └──────────────────┘              │  [再練一次 (R)] [下一階段]│
│ 操作列：[技能按鈕] … [暫停]   快捷鍵說明      ├─────────────────────────┤
│                                            │ 判定紀錄（可收合）        │
└────────────────────────────────────────────┴─────────────────────────┘
```

- 畫布：正方形、置中，尺寸 `min(可用高度, 可用寬度, 680px)`，保持 1:1。
- 右側控制面板寬 300～360px；窄螢幕（≤ 980px）改成上下排列，允許捲動。
- 長篇說明（操作說明、打法重點）改成**可收合區塊**或放在「？說明」按鈕裡，不要一直佔版面。
- 大標題與長段落說明縮小成頂欄的一行標題＋小字副標。

### 3.2 標準控制項與操作慣例

| 項目 | 統一規格 |
|---|---|
| 深／淺色 | 頂欄右側「◐ 主題」，依 2.5 節同步整合站 |
| 移動 | `WASD` ＋ 方向鍵；滑鼠點擊／拖曳移動（原本支援者保留）；觸控點擊／拖曳（`touch-action: none`） |
| 確認／技能鍵 | 保留各自原有按鍵（例如 P1.5 的 Q/E、P4 的 Space/Shift/E/Esc、P2 的空白鍵結算），只統一「顯示方式」：在操作列與開始覆蓋層用 `<kbd>` 列出 |
| 暫停 | `空白鍵`（若空白鍵已被機制使用，例如 P4 跳躍、P2 結算，就維持原本用途，另提供暫停按鈕） |
| 重來 | **`R` ＝ 重新開始**，三個模擬器一致；結果橫幅上也要有「再練一次 (R)」按鈕 |
| 模式切換 | 兩段式分段按鈕：**「練習（有提示）」／「正式挑戰（無提示）」**。正式挑戰時隱藏建議站位、路線、答案文字；練習模式可再細分階段 |
| 階段／職能選擇 | 用**藥丸按鈕**（pills），選取中要明顯；選項超過 8 個時才用下拉選單 |
| 速度 | 次要按鈕或下拉，顯示目前倍率（例如「速度 1.0x」） |
| 開始 | 首次進入顯示「準備就緒」覆蓋層：階段名、簡短說明、快捷鍵、「▶ 開始」按鈕 |
| HUD 狀態 chips | 時間、階段、Buff/Debuff、技能冷卻，用小膠囊顯示；成功色 `--ok`、警告 `--warn`、失敗 `--danger` |
| 結果回饋 | 清楚的**通過／失敗橫幅**：大字標題（✓ 通過／✗ 失敗）、**失敗原因條列**、按鈕「再練一次 (R)」＋「下一階段」（有多階段時）＋「檢視場地」（可選） |
| 判定紀錄 | 放在右側面板底部，可收合，最多顯示最近 10～20 筆 |

### 3.3 可直接複製的模擬器外框（HTML/CSS 骨架）

> 只是外框範例：把現有畫布與控制項「搬進」對應位置即可，**不要改動畫布繪圖與判定程式**。React 版請把同樣的 class 套到現有 JSX 上。

```html
<!DOCTYPE html>
<html lang="zh-Hant" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>早八健康步道｜絕亞歷山大 ○○ 模擬器</title>
  <link rel="stylesheet" href="theme.css" /><!-- 放入第 2 節的變數 -->
  <style>
    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--font-sans);
           display: flex; flex-direction: column; overflow: hidden; }

    .sim-topbar { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
      padding: 8px 14px; background: var(--header-bg); border-bottom: 1px solid var(--line); }
    .sim-title { font-weight: 800; font-size: 1rem; margin-right: auto; }
    .sim-badge { border-radius: 999px; padding: 2px 10px; font-size: .75rem; font-weight: 750;
      color: var(--brass-bright); background: rgba(212,168,83,.12); border: 1px solid var(--line); }

    .pills { display: inline-flex; gap: 6px; flex-wrap: wrap; }
    .pill { border-radius: 999px; border: 1px solid var(--line); background: var(--bg-elevated);
      color: var(--text); padding: 5px 12px; font-weight: 700; font-size: .84rem; cursor: pointer; }
    .pill[aria-pressed="true"], .pill.active { background: rgba(212,168,83,.16);
      border-color: var(--line-strong); color: var(--brass-bright); }

    .segmented { display: inline-flex; border: 1px solid var(--line); border-radius: 999px; overflow: hidden; }
    .segmented button { border: 0; background: transparent; color: var(--text-muted); padding: 6px 12px; cursor: pointer; font-weight: 700; }
    .segmented button[aria-pressed="true"] { background: rgba(212,168,83,.18); color: var(--brass-bright); }

    .sim-main { flex: 1 1 auto; min-height: 0; display: grid;
      grid-template-columns: minmax(0, 1fr) clamp(300px, 26vw, 360px); gap: 12px; padding: 12px; }
    .arena-col { min-height: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .arena-info { width: 100%; display: flex; justify-content: space-between; gap: 8px; font-size: .86rem; color: var(--text-muted); }
    .arena-box { position: relative; flex: 1 1 auto; min-height: 0; aspect-ratio: 1 / 1; max-width: 100%;
      display: flex; align-items: center; justify-content: center; }
    .arena-box canvas, .arena-box svg { height: 100%; width: auto; max-width: 100%; aspect-ratio: 1 / 1;
      border-radius: 12px; background: var(--arena-bg); border: 1px solid var(--line); touch-action: none; display: block; }
    .control-dock { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px; }
    .keyhelp { font-size: .8rem; color: var(--text-muted); }

    .side-dock { min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow: auto; }
    .card { background: linear-gradient(180deg, var(--bg-card), var(--bg-elevated));
      border: 1px solid var(--line); border-radius: 16px; padding: 12px; }
    .card h3 { margin: 0 0 6px; font-size: .82rem; color: var(--brass-bright); letter-spacing: .04em; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { border-radius: 999px; padding: 2px 9px; font-size: .78rem; background: var(--bg-soft); border: 1px solid var(--line); }
    .chip.ok { color: var(--ok); } .chip.warn { color: var(--warn); } .chip.danger { color: var(--danger); }

    .result { border-radius: 16px; padding: 12px 14px; border: 1px solid var(--line); }
    .result.pass { background: rgba(125,206,160,.14); border-color: var(--ok); }
    .result.fail { background: var(--callout-warning); border-color: var(--danger); }
    .result .rt { font-size: 1.15rem; font-weight: 800; }
    .result.pass .rt { color: var(--ok); } .result.fail .rt { color: var(--danger); }
    .result ul { margin: 6px 0; padding-left: 18px; font-size: .86rem; }
    .result .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }

    .ready-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 12px; text-align: center; padding: 16px; border-radius: 12px;
      background: rgba(9, 8, 14, .62); color: #f3ead6; }

    @media (max-width: 980px) {
      body { overflow: auto; }
      .sim-main { grid-template-columns: 1fr; }
      .arena-box { width: 100%; }
    }
  </style>
</head>
<body>
  <header class="sim-topbar">
    <span class="sim-badge">TEA P?</span>
    <span class="sim-title">絕亞歷山大 ○○ 模擬器</span>
    <div class="pills" role="group" aria-label="階段">
      <button class="pill" aria-pressed="true">階段 1</button>
      <button class="pill" aria-pressed="false">階段 2</button>
    </div>
    <div class="pills" role="group" aria-label="職能">
      <button class="pill" aria-pressed="true">MT</button>
      <button class="pill" aria-pressed="false">ST</button>
      <!-- H1 H2 D1 D2 D3 D4，或 1～8 號 -->
    </div>
    <div class="segmented" role="group" aria-label="模式">
      <button aria-pressed="true">練習（有提示）</button>
      <button aria-pressed="false">正式挑戰（無提示）</button>
    </div>
    <button class="btn btn-ghost" id="themeBtn" aria-label="切換深淺色">◐ 主題</button>
    <button class="btn btn-primary">重新開始 (R)</button>
  </header>

  <main class="sim-main">
    <section class="arena-col">
      <div class="arena-info"><span>階段 1 / n ・ 目前機制</span><span class="mono">剩餘 15.0s</span></div>
      <div class="arena-box">
        <!-- 既有的 canvas / svg 放這裡 -->
        <canvas width="680" height="680" tabindex="0"></canvas>
        <div class="ready-overlay">
          <div style="font-size:20px;font-weight:700">準備就緒</div>
          <div class="keyhelp" style="color:#f3ead6">WASD／方向鍵移動 ・ R 重新開始</div>
          <button class="btn btn-primary">▶ 開始</button>
        </div>
      </div>
      <div class="control-dock">
        <button class="btn btn-secondary">技能按鈕</button>
        <button class="btn btn-ghost">暫停</button>
        <span class="keyhelp"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移動 ・ <kbd>R</kbd> 重新開始</span>
      </div>
    </section>

    <aside class="side-dock">
      <div class="card"><h3>你的狀態</h3><div class="chips"><span class="chip">角色</span><span class="chip warn">點名</span></div></div>
      <div class="card"><h3>即時提示（練習模式）</h3><div>……</div></div>
      <div class="result fail" role="status">
        <div class="rt">✗ 失敗</div>
        <ul><li>失敗原因 1</li></ul>
        <div class="actions">
          <button class="btn btn-primary">再練一次 (R)</button>
          <button class="btn btn-secondary">下一階段</button>
          <button class="btn btn-ghost">檢視場地</button>
        </div>
      </div>
      <details class="card"><summary>判定紀錄</summary></details>
      <details class="card"><summary>操作說明與打法重點</summary></details>
    </aside>
  </main>
</body>
</html>
```

### 3.4 模擬器驗收清單

- [ ] 1366×768 與 1920×1080 桌機下，不捲動就能看到畫布、主要控制與結果橫幅。
- [ ] 深色與淺色都清楚可讀；場地畫布內的機制顏色沒有改變。
- [ ] `R` 可重新開始；WASD 與方向鍵都能移動。
- [ ] 「練習（有提示）／正式挑戰（無提示）」切換正常，正式挑戰不洩漏答案。
- [ ] 通過／失敗橫幅清楚，並附失敗原因與「再練一次 (R)」。
- [ ] 調整前後，所有階段、職能、模式的判定結果完全一致（零改動原則）。
- [ ] 交付的是可獨立開啟的單一 HTML（或原本的檔案組合），路徑與檔名依第 5 節。

---

## 4. 圖文攻略統一格式與版面模板（Guide Standard）

### 4.1 Markdown 結構標準

```markdown
# 絕亞歷山大（TEA）P?「○○」圖文攻略（vN）

> **適用打法**：○○式／sep改／……
> **適用對象**：全 8 職能開荒或複習玩家
> **資料來源**：影片 BV……／……
> **版本**：vN（YYYY-MM-DD）

---

## 一、攻略總覽與時間軸
### 完整時間軸總覽
（表格：順序｜階段｜俗稱｜核心考點）

## 二、場地標點與核心機制原理
### 場地與場標
### 核心機制原理
> [!TIP]
> **核心原則**：一句話記住最重要的原則。

## 三、分階段圖文詳解
### 階段 1：……
![圖 01｜說明](images/fig01_xxx.png)
- 站位與做法
> [!WARNING]
> **滅團紅線**：……
> [!NOTE]
> **實戰技巧**：……

## 四、常見滅團紅線總整理
（表格或條列，彙整各階段紅線）

## 五、實戰速查
### 30 秒速查表／全職能速查卡
（表格）
```

說明：
- 章節編號可用「一、二、三」或「0、1、2」，但**同一份攻略內要一致**，且 `##` 是大章、`###` 是小節（整合站左側目錄只收 `##` 與 `###`）。
- 標題文字不要放 HTML；整合站會自動由標題產生錨點。

### 4.2 提示框（Callout）統一寫法

整合站與 P4 攻略都支援 GitHub 式提示框語法。統一對應如下：

| 用途 | Markdown 寫法 | 顯示標籤 | 顏色 |
|---|---|---|---|
| 核心原則／重點 | `> [!TIP]` 後接 `**核心原則**：…` | 提示 | 黃銅金 |
| 補充說明 | `> [!NOTE]` | 筆記 | 藍灰 |
| 滅團紅線 | `> [!WARNING]` 後接 `**滅團紅線**：…` | 注意 | 紅 |
| 必須做到 | `> [!IMPORTANT]` | 重要 | 紅 |

```markdown
> [!TIP]
> **核心原則**：動靜劍永遠優先於光暗站位。

> [!WARNING]
> **滅團紅線**：冰圈沒凍住 D 點水龍卷，會直接判定失敗。

> [!NOTE]
> **實戰技巧**：水分攤時呈小三角微分散，避免撞異色毒。
```

- P2 目前的 `> **適用對象**` 這類引言框可以保留在開頭當資訊摘要；但「滅團紅線」「技巧」請改用上表的語法，才會變成彩色提示框。
- 獨立 HTML 版請把三種提示框做成左側粗邊＋淡色底（樣式見 4.5）。

### 4.3 表格格式

- 一律使用 GFM 表格，第一列為表頭；表頭簡短（例如：階段｜要看什麼｜怎麼做｜常見死因）。
- 職能欄順序固定：**MT、ST、H1、H2、D1、D2、D3、D4**。
- 寬表格外層要能橫向捲動（整合站已自動處理；獨立 HTML 請包 `<div class="table-wrap">`）。
- 關鍵字用 `**粗體**`，不要用顏色字或 HTML。

### 4.4 圖片與戰術圖規範

- 每張圖都要有圖說，格式：`![圖 NN｜一句話說明](路徑)`，整合站會把 alt 顯示為圖說。
- 編號連續、與階段順序一致；不要更改既有檔名與路徑（整合站依原路徑載入）。
- 戰術圖風格：
  - 背景統一**深岩色**（約 `#0b0d12` ～ `#111a2e`），圓形場地線清楚。
  - 文字為**繁體中文**，字級足夠大、與底色高對比（淺色字或黃銅色字）。
  - **場標顏色標準**：A＝紅、B＝黃、C＝藍、D＝紫；1＝紅、2＝黃、3＝藍、4＝紫。
  - 玩家點標示職能縮寫（MT/ST/H1…），「你」的位置加外框強調。
  - 同一份攻略內，場地方向（上北）、比例、圖例位置保持一致。
- 只在圖片**風格明顯不一致**時才重繪，且重繪不得改變站位內容；重繪屬於內容作者的決定。

### 4.5 獨立 HTML 外殼標準

獨立 HTML 版（`index.html`）統一具備：
1. **左側固定目錄**（sticky），列出 `##`／`###`，捲動時標示目前章節；≤ 900px 改為「☰ 目錄」按鈕展開。
2. **深／淺色切換**，使用第 2 節變數並記住選擇。
3. **點擊圖片放大（Lightbox）**，按 `Esc`、點背景或按「×」關閉。
4. 首屏可放**階段藥丸**快速跳轉（P2 的做法，建議保留）。
5. 配色、字型、圓角與整合站一致。

可直接參考的外殼 CSS（節錄）：

```css
body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--font-sans); line-height: 1.75; }
.top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 12px; height: 56px;
  padding: 0 18px; background: var(--header-bg); backdrop-filter: blur(12px); border-bottom: 1px solid var(--line); }
.layout { display: grid; grid-template-columns: 260px minmax(0, 1fr); max-width: 1280px; margin: 0 auto; }
.toc { position: sticky; top: 56px; height: calc(100vh - 56px); overflow: auto; padding: 18px 12px;
  border-right: 1px solid var(--line); }
.toc a { display: block; color: var(--text-muted); text-decoration: none; padding: 5px 8px; border-radius: 8px; font-size: .86rem; }
.toc a.l3 { padding-left: 20px; font-size: .8rem; }
.toc a.active, .toc a:hover { color: var(--brass-bright); background: rgba(212,168,83,.1); }
main { padding: 28px 36px 80px; min-width: 0; max-width: 1040px; }
h2 { margin-top: 2rem; padding-bottom: .35rem; border-bottom: 1px solid var(--line); }
h3 { color: var(--brass-bright); }
.callout { margin: 1rem 0; padding: 12px 16px; border-radius: 12px; border: 1px solid var(--line); border-left: 4px solid var(--brass); }
.callout.tip { background: var(--callout-tip); }
.callout.note { background: var(--callout-note); border-left-color: #7db0ce; }
.callout.warning { background: var(--callout-warning); border-left-color: var(--danger); }
.table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; }
th { background: var(--bg-soft); color: var(--brass-bright); }
figure { margin: 1.1rem 0 1.4rem; padding: 10px; background: var(--bg-elevated); border: 1px solid var(--line); border-radius: 14px; }
figure img { display: block; width: 100%; height: auto; border-radius: 10px; cursor: zoom-in; background: #0b0d12; }
#lb { position: fixed; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center;
  background: rgba(6,8,12,.86); cursor: zoom-out; }
#lb[hidden] { display: none; }
#lb img { max-width: 96vw; max-height: 86vh; border-radius: 10px; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .toc { display: none; } .toc.open { display: block; position: fixed; inset: 56px 0 auto 0; } }
```

```js
// Lightbox：Esc 關閉
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") document.getElementById("lb").hidden = true;
});
```

### 4.6 攻略驗收清單

- [ ] 結構符合 4.1：總覽時間軸 → 原理 → 分階段詳解 → 滅團紅線整理 → 速查表。
- [ ] 滅團紅線、核心原則、實戰技巧使用統一提示框語法。
- [ ] 左側目錄、深／淺色、圖片放大與 Esc 關閉都可用（獨立 HTML）。
- [ ] 圖片檔名、路徑、數量與內容不變；圖說格式統一。
- [ ] 文字內容（機制、站位、數字）與調整前逐字一致，只改格式與樣式。

---

## 5. 各組員具體調整清單（Action Checklist）

> 共通提醒：**只改風格、版面、排版，不改已驗證的機制邏輯與攻略事實。** 請把調整後的成果**另存成新版本**，不要覆蓋已驗證的舊版，方便整合站比對後重新接入。

### 5.1 `1211simubot`（P1.5 骰子階段 1211式模擬器）

- [ ] 配色：把寫死的棕黑色（`#17140f`、`#241f18`、`#2b2620`、`#4a4030` 等）改成第 2 節變數；畫布內繪圖顏色維持原樣。
- [ ] 新增深／淺色切換（目前只有深色），並依 2.5 節同步整合站主題。
- [ ] 版面：把大標題與說明段縮成頂欄一行；右側欄的「操作」「1211式重點」「紀錄」改成可收合，讓桌機一畫面內看得到畫布與控制。
- [ ] 「我的號碼 1～8」改成藥丸按鈕；「爆炸模式」「速度」可保留下拉。
- [ ] 模式：把「練習模式（失誤不結束）」「顯示建議站位與路線」「示範模式」整理成清楚的 **「練習（有提示）」／「正式挑戰（無提示）」** 分段切換；示範模式保留為次要按鈕。**只改呈現方式，不改 lenient／guide／demo 的實際作用。**
- [ ] 結果：成功／失敗時，除了畫布底部文字，另在右側顯示結果橫幅，附「再練一次 (R)」按鈕。
- [ ] 可選：加入「準備就緒」開始覆蓋層與快捷鍵說明（WASD／方向鍵、J/L、Q、E、空白鍵、R）。
- [ ] 保留：原本的鍵盤操作、Q 防擊退、E 疾跑、計時與提示文字邏輯。
- [ ] 交付：另存新版 `sim_app.tsx` 與單一檔案 `tea-1211-simulator.html`（建議檔名加 `-styled` 或版本號），並附調整前後截圖（深色、淺色各一）。

### 5.2 `絕亞p2`（P2 sep改 攻略 v2 ＋ 模擬器 v2）

**模擬器**
- [ ] 配色：把藍灰＋天藍強調色（`--accent: #38bdf8`、藍色主按鈕 `#2563eb` 等）換成第 2 節黃銅金 token；職能色與場地內顏色可保留。
- [ ] 新增深／淺色切換。
- [ ] 「職能」下拉改成 MT～D4 藥丸按鈕；「模式」下拉改成 **「練習（有提示）」／「正式挑戰（無提示）」** 分段切換（命名可沿用你們原本清楚的「正式挑戰（無提示）」）。
- [ ] 加入 `R` 重新開始快捷鍵（目前只有空白鍵結算），結果視窗加「再練一次 (R)」提示。
- [ ] 結果視窗保留（它的失敗原因條列與「重試本階段」很好），只換配色與按鈕層級：主要＝再練一次／重試本階段，次要＝從頭挑戰，Ghost＝檢視場地。
- [ ] 左欄「操作說明」改為可收合；確認三欄版面在 1366×768 不需捲動。
- [ ] 可選：首次進入加「準備就緒」覆蓋層。
- [ ] 保留：13 階段流程、點擊移動、空白鍵結算、特殊動作按鈕、判定邏輯。
- [ ] 交付：另存 `simulator/` 新版（`index.html`、`styles.css`、`app.js`）或單一檔案 HTML，放在 `deliverables/` 並加版本號（例如 `tea-p2-sep-simulator-v3-styled.html`）。

**攻略**
- [ ] 獨立 HTML 配色換成第 2 節 token，新增深／淺色切換。
- [ ] 加入**左側固定目錄**（含 13 個階段小節、目前章節高亮、手機收合）；首屏階段藥丸可保留。
- [ ] 把各階段的「滅團紅線」「技巧」改成 `> [!WARNING]`／`> [!NOTE]` 提示框；核心規則可用 `> [!TIP]`。
- [ ] 補上「常見滅團紅線總整理」小節（彙整既有文字即可，不新增或修改內容）。
- [ ] Lightbox 加上 `Esc` 以外的關閉按鈕（可選），確認點背景可關閉。
- [ ] 圖片：確認場標顏色符合 A 紅、B 黃、C 藍、D 紫；若不需重繪就不要動圖。
- [ ] 保留：全部文字、10 張圖、速查表內容不變。
- [ ] 交付：另存 `tea-p2-sep-guide.md` 與 `index.html` 新版到 `deliverables/`（例如 `-v3-styled`），圖片維持原檔名。

### 5.3 `p4teasim`（P4 完美亞歷山大 攻略 ＋ 模擬器）

**模擬器（基準版本，只需微調）**
- [ ] 配色：把 `grok-canvas.ts` 的主題色換成第 2 節 token（深色底改 `#0f1218` 系、淺色底改 `#f6f0e4` 系；淺色主按鈕改為黃銅金漸層，不要黑色）。
- [ ] 主題儲存：除了原本的 `tea-p4-theme`，也讀取整合站的 `ff14-raid-portal-theme`（見 2.5 節）。
- [ ] 版面：把「標題列＋階段分頁＋設定列」三層合併為一～兩層頂欄，確保桌機一畫面內不捲動。
- [ ] 「攻略提示：開／關」改為 **「練習（有提示）」／「正式挑戰（無提示）」** 分段切換（行為不變）。
- [ ] 結果卡片保留「再練一次 (R)」，若該階段有後續可加「下一階段」；建議補上失敗原因條列。
- [ ] 按鈕統一為藥丸圓角與第 2.4 節層級。
- [ ] 保留：五階段機制、點名分配、動靜判定、快捷鍵（含 Esc/E 收刀）、所有已修正的行為。
- [ ] 交付：另存新版 `simulator.tsx`、`entry.tsx`、`grok-canvas.ts` 與單一檔案 `ff14-tea-p4-simulator.html`（加 `-styled` 或版本號）。

**攻略（基準版本，只需微調）**
- [ ] 獨立 HTML 配色換成第 2 節 token（目前偏中性灰黑／橘金）。
- [ ] 開頭補上資訊摘要：適用打法、適用對象、資料來源、版本（可用引言框）。
- [ ] 在結尾「P4 戰鬥速查卡」前或後，補上「常見滅團紅線總整理」（彙整既有 WARNING 內容即可）。
- [ ] 提示框內容前加上「**核心原則**」「**滅團紅線**」「**實戰技巧**」粗體標籤，統一用語。
- [ ] 圖片圖說統一為「圖 NN｜說明」格式（不改檔名）。
- [ ] 保留：全部文字、37 張圖、左側目錄、深淺色、Lightbox 行為。
- [ ] 交付：另存新版 `notes.md` 與獨立 HTML（加 `-styled` 或版本號），圖片維持原檔名與位置。

---

## 6. 交付後的整合流程

1. 各組員完成風格調整並自行驗證「判定／內容零改動」。
2. 通知整合負責人，附上新版檔案位置與深／淺色截圖。
3. 整合負責人唯讀檢查：配色是否符合 token、版面是否一畫面、功能是否正常，再接入 `ff14-raid-hub` 並重新部署。
4. 本模板之後也作為 P1、P3 與其他副本的預設風格規範。

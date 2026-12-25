# 如何新增階段或副本

這個網站用資料驅動。畫面會讀 `src/data/raids.ts`，內容檔放在 `src/content/raids/<raid-id>/<phase-id>/`。模擬器本體請保持原樣接入，不要改判定、座標或操作邏輯。

新增或改版攻略／模擬器時，請先遵循 [UNIFIED_STYLE_TEMPLATE.md](./UNIFIED_STYLE_TEMPLATE.md)，讓版面、提示框、深淺色與操作慣例和現有 TEA 內容一致。整合站只負責外層導覽與主題同步，不改寫已驗證的攻略原文或模擬器判定。

## 目錄約定

```
src/data/siteConfig.ts          固團名稱、編輯名單
src/data/raids.ts               副本與階段 registry
src/content/raids/<raid-id>/<phase-id>/
  guide/                        圖文攻略 markdown 與圖
  simulator/                    模擬器原始檔與可獨立開啟的 HTML
public/sims/...                 建置時由 scripts/sync-content.mjs 同步出去的模擬器
public/guides/...               建置時同步出去的攻略圖
```

`npm run sync-content` 會在 `dev` / `build` 前自動執行。同步新的攻略或模擬器後，請跑 `npm run check`，確認圖片、內部連結、公開頁過濾與正式建置都通過。

## 新增一個 TEA 階段（例如 P1 活水）

1. 建立資料夾：
   - `src/content/raids/tea/p1-living-liquid/guide/`
   - `src/content/raids/tea/p1-living-liquid/simulator/`
2. 放入完整 markdown。不要刪減表格、標點或圖說。
3. 圖檔路徑要跟 markdown 一致：
   - 若 markdown 寫 `images/fig01.png`，就把圖放在 `guide/images/`
   - 若 markdown 寫 `00_arena.png`，就把圖放在 `guide/` 底下
4. 放入已驗證的模擬器：
   - React/TSX：保留原始 `*.tsx`，並提供一份可獨立開啟的 HTML
   - 原生 HTML/JS：保留 `index.html`、`styles.css`、`app.js`
5. 在 `scripts/sync-content.mjs` 補上同步規則，讓 HTML 與圖片進到 `public/`。
6. 在 `src/data/raids.ts` 找到對應 phase，改成：

路徑請用 `assetUrl()`，這樣本機與 GitHub Pages 子路徑都能載入。

```ts
status: "live",
guide: {
  title: "P1 活水圖文攻略",
  markdown: p1GuideMarkdown,
  imageBase: assetUrl("guides/tea/p1-living-liquid"),
  diagramCount: 8,
},
simulator: {
  title: "P1 活水模擬器",
  src: assetUrl("sims/tea/p1-living-liquid/index.html"),
  kind: "iframe-html",
},
```

7. 若 markdown 是新檔，在 `raids.ts` 頂部加一行：

```ts
import p1GuideMarkdown from "../content/raids/tea/p1-living-liquid/guide/p1-guide.md?raw";
```

P1.5 目前只有模擬器。之後補圖文攻略時，同樣新增 `guide/` 並填上 `guide` 欄位即可，畫面會自動出現「攻略 / 模擬器」切換。

## 新增另一個絕本或零式（例如 DSR）

1. 在 `src/content/raids/dsr/<phase-id>/` 依階段放入 guide 與 simulator。
2. 在 `src/data/raids.ts` 把該副本的 `status` 改成 `"live"`，並填入 `phases` 陣列。
3. 同步腳本補上該副本的 `public/sims/dsr/...` 與 `public/guides/dsr/...`。
4. 首頁目錄會自動出現這張卡片，不必改頁面元件。

目前 `dsr`、`top`、`fru` 已有籌備中卡片，可直接沿用這些 id。

## 模擬器接入原則

- 優先使用已通過測試的獨立 HTML，以 iframe 掛進入口網站。這樣鍵盤、樣式與判定都留在原本的文件裡。
- 不要改模擬器的物理、座標、hitbox、時序或勝負規則。
- iframe 需要 `allow-scripts allow-same-origin`，P4 主題與本機儲存才能運作。
- 入口網站只負責外層導覽、主題切換與全螢幕，不重寫模擬器內部 UI。

## 圖文攻略接入原則

- P2 與 P4 都走同一個 `GuideReader`。
- 不要改寫、摘要或省略 `tea-p2-sep-guide.md`、`notes.md` 的事實內容。
- 圖片必須能以原始解析度開啟 lightbox。
- 新增圖之後，用瀏覽器確認沒有破圖。

## 站務資料

固團名稱與編輯名單在 `src/data/siteConfig.ts`：

```ts
editors: [
  { name: "霜璃娜", role: "編輯" },
  { name: "新成員", role: "編輯" },
]
```

改這裡就會同步到頁首、首頁製作團隊與頁尾。

## 更新紀錄

新增或修改玩家可見的內容時，請在同一次改動中更新 [首頁雙語更新紀錄](docs/CHANGELOG.md)，並執行 `npm run check:changelog`。

# 早八健康步道｜FF14 高難度副本攻略與模擬器整合站

固定團「早八健康步道」的高難度副本入口。第一階段收錄絕亞歷山大（TEA）：

- P1.5 骰子階段 1211式模擬器（統一風格）
- P2 sep改圖文攻略 v3-styled 與模擬器 v3
- P4 完美亞歷山大圖文攻略與模擬器（統一風格）

P1 活水、P3 時空潛行，以及 DSR / TOP / FRU 都已預留欄位。

線上版：https://moosquitoOuO.github.io/ff14-raid-hub/

## 本機開發

```bash
npm install
npm run dev
```

正式建置：

```bash
npm run build
npm run preview
```

同步攻略或模擬器之後、部署之前，跑一次入口網站檢查：

```bash
npm run check
```

`npm run check` 會做四件事：用內建樣本確認偵測器能抓到破圖、壞連結與內部版本字樣；檢查入口網站實際使用的攻略 Markdown 圖片與內部連結（含 `/ff14-raid-hub/` 與相對路徑、標題錨點）；用 `src/lib/markdown.ts` 的公開過濾結果確認沒有洩漏 `> **版本**：...`、標題版本後綴或作者內部備註；最後跑 `npm run build`（含 TypeScript）。任一項失敗會以非零結束碼離開。這支指令只檢查入口網站與建置結果，作者原稿維持原樣。

推到 `main` 後，GitHub Actions 會先跑 `npm run check`，通過後再部署到 GitHub Pages。

## 內容原則

三份模擬器與兩份攻略都已通過測試。入口網站只負責整合與導覽，不改模擬器判定，也不改寫攻略原文。

新增階段或副本請看 [ADDING_NEW_CONTENT.md](./ADDING_NEW_CONTENT.md)。攻略與模擬器的外觀與操作慣例請遵循 [UNIFIED_STYLE_TEMPLATE.md](./UNIFIED_STYLE_TEMPLATE.md)。

## 製作團隊

- 固定團：早八健康步道
- 編輯：霜璃娜

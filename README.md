# 早八健康步道｜FF14 高難度副本攻略與模擬器整合站

固定團「早八健康步道」的高難度副本入口。

## 絕亞歷山大（TEA）

- P1 活水・小怪無視：圖文攻略與跑位練習
- P1.5 骰子 1211：圖文攻略與既有模擬器
- P2 sep 改・D 找 TH：圖文攻略與互動模擬器
- P3 ぬけまる式・斷絕 3、4 固定：圖文攻略與跑位練習
- P4 魚子醬：圖文攻略與模擬器

P1／P3 是單人位置與分工練習，不重現伺服器判定時間或八人完整互動。

## 絕究極神兵（UWU）

依新 Minto：火神逆 Z、泰坦三連石牢自殺、追擊十字無視、爆擊 3111、亂擊坦 LB。風神只有圖文攻略；火神、泰坦與神兵前後段有即時單人模擬器。開始後全段自動推進：可用 WASD／方向鍵或觸控走位，招式依倒數與實際位置判定，不需要按下一步。

DSR／TOP／FRU 仍預留欄位。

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

入口網站負責整合與導覽。校訂機制時要分清實戰規則、隊伍打法與單機簡化，並按 [絕亞打法與驗收](./docs/TEA_QA.md) 和 [絕神兵打法與驗收](./docs/UWU_QA.md) 留下驗證結果。

新增階段或副本請看 [ADDING_NEW_CONTENT.md](./ADDING_NEW_CONTENT.md)。攻略與模擬器的外觀與操作慣例請遵循 [UNIFIED_STYLE_TEMPLATE.md](./UNIFIED_STYLE_TEMPLATE.md)。

## 製作團隊

- 固定團：早八健康步道
- 編輯：霜璃娜

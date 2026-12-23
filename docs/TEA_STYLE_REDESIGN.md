# TEA 五階段共用模擬器外框（獨立審查分支）

此版本僅供驗收，**不得合併至 main**，不取代正式站原本的攻略／模擬器。
基準：`2ed4766af3764d30655e68ec3484985412699ba8`。

## 目前變更
- P1 活水、P1.5 1211、P2 SEP 改 D找TH、P3 斷絕 34 固定、P4 魚子醬全部採用同一組 DSR 模擬器版面規格：1120px 內容區、場地置左、狀態／提示／紀錄置右；窄螢幕依序排列，場地保持正方形。深色岩墨、金色主操作、米黃淺色及共用焦點樣式。
- 手機預設收起職能與練習設定；點「職能／練習設定」即展開本來的角色、點名、重試與主題控制。沒有新增假按鈕；仍直接使用各階段的原本控制。
- P2 雙王讀條與引導提示移到狀態欄，但保留所有原 ID、事件及 prompt；避免額外讀條把場地推得太低。
- P3 補上同網域 portal 主題 storage 事件（視覺專用），切換不重載或重開本次練習。
- 現有 Canvas／SVG 原始尺寸、繪畫、技能、鐘、移速、AI、RNG、機制判定、實際鍵盤及滑鼠輸入原封不動。P1.5 已由人類驗證的 1211 JS bundle／TSX 無一個 byte 更動。P2 分階段練習原本自動開始、P4 原有技能和階段功能保持原樣，各階段操作快捷鍵仍不完全相同。

## 維護方式
編輯 `src/content/raids/tea/simulator-shell.css`，再執行
```
npm run tea:refresh-shell
npm run check:tea-style
npm run build
npm run preview
# 另一終端（需 Chromium）：
npm run check:tea-style:browser
npm run check:tea
```
共用 CSS／標題及手機設定開關會直接嵌入各原本獨立 HTML，不需額外下載檔案，保留 1211/P4 單檔開啟功能、現有 sync-content 與 portal 路由。若 P4 重新編譯 React bundle，原來的 standalone 建置器只換 script，不會刪掉共用外框。

分支專屬的靜態回歸測試比較舊基準的所有 inline scripts、原始引擎和 React TSX，與原有靜態 ID 集合，明確限制這次重做不得變更機制。未來若需要改正判定，應在獨立變更先取得同意並更新測試基準；這個視覺分支不應通過刪除保護來偷渡判定異動。

## 驗收
- `npm run check:tea-style`：五個原有 script 區塊保持相同雜湊、既有 ID 不變、原本引擎及 TSX byte-identical、共享外框 idempotent。
- `npm run check:tea-style:browser`：經真實 portal iframe 瀏覽器驗證全部五個階段；1440×900 的桌面 arena 完整可視、390×844 進入手機後場地可見、設定展開與收合、深淺色不重載、無橫向溢出；1211 以實際 canvas 玩家外環像素驗證 WASD 位移、選號、Q、Space 暫停、R 歸零。
- `npm run check:tea`：原 17 項 P1／P3 機制及 AI 測試。
- 原 `check-tea-p1-browser.mjs`、`verify-tea-p2.mjs`、`check-tea-p3-portal.mjs`：實際 iframe 操作及既有判定回歸。
- P2 `verify-tea-p2-sweep.mjs`：兩種三傳打法各 64 個種子（角色循環），128 場連續示範全部通關。
- P4 的原 `verify-tea-p4-alpha.mjs` 手機測試使用新的「職能／練習設定」控制，其他判定及位置條件不變；完整測試已通過手機 320／390、Alpha 各職能與點名、Exatrines 六排列／兩輪及反例、Final Word、Beta、牢籠判定等。
- `npm run check`：圖解連結、公開路由文字與正式建置全部通過。

本改版不宣稱新的機制、精確度或人類實戰驗證；目標是從既有引擎上疊同一套可使用的外框。任何現有戰鬥錯誤需另行研究及修正。

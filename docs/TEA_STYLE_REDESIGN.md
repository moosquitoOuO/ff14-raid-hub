# TEA 五階段原生操作介面重做（使用者驗收分支）
基準為 `84e96f42c07946b0688bfc887829ab6bc1d02bed`。此分支待使用者實際試玩與獨立冷審；未獲同意前不合併 main。

## 統一介面
以 DSR／FRU 實際模擬器為基準，而非只改配色。五個 TEA 頁面共享一套實際可操作的控制列、場地及右側資訊欄：
- 下拉選擇職能（1211 為骰號）、練習段、點名／打法變體、模式、速度；P2 額外可輸入或重抽種子，P3 可重新抽籤。
- 統一左方正方形場地、右方目前機制／時間／進度／點名／隊伍狀態／開始、暫停、重試與機制技能。原本詳細角色狀態、完整機制紀錄、攻略與結果仍可開啟；沒有把原本的判定改成問答。
- 五階段首次進入均先準備，P2 配置與跳段不再自動消耗時間。重試方式依各原引擎定義，保留相同配置或重抽的原本規則。
- 手機先顯示角色、模式與場地；其他控制可展開；觸控方向鍵、1211 與 P3 轉向鍵及當前技能在場地下方。從資訊欄開始／重試會讓場地回到可視區。
- 內嵌版使用入口站深／淺色切換，獨立開啟時仍有主題按鈕。玩家驗證過的 1211 地板線、場標、圖形、引擎及套件不變；各階段保留遊戲本身場地辨識線索，而非把地板顏色硬套到不同戰鬥。

`native-shell.js` 以各引擎既有的 DOM 狀態及原事件為唯一資料來源。它產生共用標準控制元件、狀態／操作欄及觸控輸入；所有改動仍透過各原按鈕、原控制的 change 或原鍵盤事件進入原機制。這不是另一個會偷偷改變判定的引擎。對 React 單檔保留原本的機制控制來源，不複製判定；P1.5 的 inline 原始 bundle、TSX 與場地繪製均完全同基準 SHA。P1 inline script 亦不變。P2/P3/P4 僅有下列另經研究的精度修正。

## 精度修正與來源
- **P2 SEP 改 D找TH**：第一拍黃圈與相隔兩秒的地雷分別依當下正義號最遠兩人鎖定，D3/D4 先分開、往彼此靠近、第二拍鎖定後才轉北。地雷使用實際引導座標，ST 須減傷且不能炸到隊友。依 [SEP改原攻略 §2.1](https://bbs.tggfl.com/topic/25/sep%E6%94%B9-%E4%BA%9A%E5%8E%86%E5%B1%B1%E5%A4%A7%E7%BB%9D%E5%A2%83%E6%88%98p2-separe%E5%BC%8F%E4%BC%98%E5%8C%96%E6%94%BB%E7%95%A5)、[正義號及飛機機制原理](https://www.icy-veins.com/ffxiv/the-epic-of-alexander-ultimate-guides-brute-justice-and-cruise-chaser) 與 [cactbot 事件時間軸](https://raw.githubusercontent.com/OverlayPlugin/cactbot/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt)。雙重判定與人數圈的事件間隔依時間軸，範圍／模擬座標為近似值。
- **P3 斷絕 34 固定**：飛機出現在奇數玩家背後，扇形按實際面向判定；偶數面向前一輪飛機可避免擊退，或依技能時機防擊退。補上光束第 1 次判定，共五次。依[斷絕實戰記錄](https://jp.finalfantasyxiv.com/lodestone/character/29855765/blog/5384593/)、[時間軸](https://raw.githubusercontent.com/OverlayPlugin/cactbot/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt) 及 [TUUF 本體機制說明](https://ffxiv.tuufless.com/elemental/tea/03_alex_prime/)，仍採原 34 固定站位。
- **P4 魚子醬 β**：第一次 Shared Sentence 五人分攤實際以唯一沒有連線的小光點名者為中心（不是大光）；後續 Optical Sight 4/4 光暗分攤分別以兩名大點名者為中心，核對各自四名及重疊；魚子醬位置攻略的站位容差另行判定，不取代實際範圍。詳見 [P4 機制驗證](../src/content/raids/tea/p4-perfect/MECHANICS-AUDIT.md) 及其來源。保留既有魚子醬分工與固定方位，沒有把其他攻略混入。

P1 小怪無視及 P1.5 的機制不變；其餘變體與圖文只修改已核實的錯誤。所有模擬器仍為走位與技能時序練習，無精確遊戲封包時採近似判定，不等同完整實戰輸出、減傷及補量。

## 建置與驗證方式
```sh
npm run tea:refresh-shell   # 從上面的單一來源重新內嵌 CSS + JS
npm run check:tea-style     # idempotent；查全部原控制 ID；驗證 P1/1211 原 bundle 未變
npm run check:tea           # P1、P3 及 P4 β 單元／機制回歸
npm run check               # 圖文、路由與正式建置
npm run preview
# 另一終端：CHROME_PATH 與 PREVIEW_URL 按環境設置
npm run check:tea-style:browser
node scripts/check-tea-p1-browser.mjs
node scripts/verify-tea-p2.mjs
node scripts/check-tea-p2-mines.mjs
node scripts/verify-tea-p2-sweep.mjs
node scripts/check-tea-p3-portal.mjs
node scripts/verify-tea-p4-alpha.mjs
npm run check:browser
```
所有冷審及正式發佈須鎖定同一確切檔案樹；在使用者核准前不要合併。

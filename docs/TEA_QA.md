# 絕亞歷山大：打法依據與驗收

這份文件記錄站內採用的打法、查證邊界與發布驗收。招募文只用來確認台服變體名稱，不拿它推論站位。站位從原作者示範及同變體實戰取得，技能事件先後則可用紀錄交叉核對。

| 階段 | 本站目標打法 | 主要依據與變體界線 |
| --- | --- | --- |
| P1 | 小怪無視 | [らげクワ原影片](https://www.youtube.com/watch?v=GXMSDLwm8Bs)、[採用該版的繁中團](https://forum.gamer.com.tw/C.php?bsn=17608&snA=29547)、[同版指向示意](https://2aka-ff14.hatenablog.com/entry/2024/05/22/192815)。小怪無視不等於風圈不誘導，也不等於每種壓階段打法都有相同的補師分工。 |
| P1.5 | 1211 | [台服全號碼實戰](https://www.youtube.com/watch?v=IEBln4h0pzI)、[arcobaleno TV 全號碼實戰](https://www.youtube.com/watch?v=MXepWrplLNI)。攻略核對 1–8 號與四種起點；保留既有模擬器。 |
| P2 | sep 改 D 找 TH | [sep 改原文](https://bbs.tggfl.com/topic/25/sep%E6%94%B9-%E4%BA%9A%E5%8E%86%E5%B1%B1%E5%A4%A7%E7%BB%9D%E5%A2%83%E6%88%98p2-separe%E5%BC%8F%E4%BC%98%E5%8C%96%E6%94%BB%E7%95%A5)、[魚子醬 P2 示範](https://www.bilibili.com/video/BV1Hd4y1S7yg/)、[同變體台服 D1 實戰](https://www.youtube.com/watch?v=c0wN8_y_RmQ)。D 找 TH 與疫苗找毒分開；第三次雷的接手方式也要單獨核對，不由「sep 改」三字推定。 |
| P3 | ぬけまる式，斷絕 3・4 固定 | [ぬけまる原影片](https://www.youtube.com/watch?v=3wtfeXognIY)、[對應日文實戰筆記](https://neko14.com/?p=7895)、[台服 MT 實戰](https://www.youtube.com/watch?v=8VlaqYMG-MA&t=288s)。隊伍巨集可能更換個別站位，例如時停、誘導及分攤指派；原版與團隊變體不混寫。 |
| P4 | 魚子醬 | [魚子醬原影片](https://www.bilibili.com/video/BV1DD4y1t7LZ/)、[同變體台服實戰](https://www.youtube.com/watch?v=c0wN8_y_RmQ)、[cactbot 技能事件表](https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt)。事件表用來交叉驗證先後，不用來推定台服站位。 |

## 每批更動怎麼驗

- 在已確認的基底上製作分支；記下要驗收的 commit。更動現成模擬器時，同時確認整合站實際載入的離線 HTML；只改原始碼而未重建，不算修好。
- 攻略每節回答「看哪個訊號」「我是誰、要做什麼」「為什麼這樣做」「做錯會怎樣」。圖文、遊戲畫面與模擬器不能用混在一起的不同打法。
- 每個受影響模式至少要驗一個正例及相對應的反例。具有分支的機制，角色輪換、鏡像或方位、觸發順序都要可重現。簡化的單人練習要明說沒有驗哪些事情；不能把「抵達示意點」標成「完整團隊機制通過」。
- `npm run check` 和瀏覽器入口檢查是基本條件，不代表機制正確。再從入口網站操作受影響攻略與模擬器，查手機、深淺色、鍵盤及觸控／滑鼠、重試與無提示變體。
- 由至少兩位沒有看過前文、沒有參與該更動的審查者，對同一個候選 commit 獨立查證，至少涵蓋機制、攻略與遊戲畫面的對應，以及實際操作。分開保留各自的範圍、證據、測試及未解事項。不解決會誤導玩家的分歧，就不合併；改了相關檔案後，要重新審查新版。

## 影片核對錨點

- [魚子醬 P2，15:00](https://www.bilibili.com/video/BV1Hd4y1S7yg/?t=900)：D 找 TH 的固定／移動方；[18:40](https://www.bilibili.com/video/BV1Hd4y1S7yg/?t=1120)：從冰塊往北排藍、橙、綠、紫；[19:20](https://www.bilibili.com/video/BV1Hd4y1S7yg/?t=1160)：終審閉庭要求八人有疫苗及相應毒。該片另聲明三傳、三雷要按地區調整。
- [魚子醬 P4，3:50](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=230)：光暗判定之後開始第二劍讀條；[8:10](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=490)：α 大圈不貼邊、電左分攤右；[13:55](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=835)：β 分散時留中央給補師；[16:45](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=1005)：地火以實際示意點觀察三波，不能當三欄。

驗收補充：`npm run check:browser` 檢查各入口、圖、iframe 和基本操作；另跑 `node scripts/verify-tea-p2.mjs`、`node scripts/verify-tea-p4-alpha.mjs` 做特定機制的正反例。先啟動預覽，依環境設定 `PREVIEW_URL` 和 `CHROME_PATH`。重建 P4 離線頁時，在 P4 模擬器目錄依 lockfile 執行 `npm ci` 後跑 `node build-standalone.mjs`。

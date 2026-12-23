# 絕 歐米茄驗證戰｜莫古力攻略組（TOP）

## 來源與範圍

- 基準是[莫古力原攻略上篇](https://www.bilibili.com/video/BV1Fk4y1n7MD/)、[下篇](https://www.bilibili.com/video/BV1vz4y1B7xP/)、[原作者巨集](https://docs.qq.com/doc/DSlBpR0JqSElVelhH)與[原作者完整圖解](https://www.bilibili.com/opus/800287973844189204)。參考[原作者上篇文字整理](https://www.bilibili.com/opus/797334393569935413)。站內圖是獨立繪製的走位示意，而不是搬運來源的圖。
- 繁中服實際採用的證據：[六月招募一](https://forum.gamer.com.tw/C.php?bsn=17608&snA=30746)、[六月招募二](https://forum.gamer.com.tw/C.php?bsn=17608&snA=30802)、[繁中服莫古力全套首通 H2 視角](https://www.youtube.com/watch?v=qYGJLpwXfsU)。不宣稱這就是所有當期野團唯一主流。其他攻略（日野／Lily Doll、TUUF 等）不混入。
- [繁中客戶端副本名表](https://github.com/thewakingsands/ffxiv-datamining-tc/blob/main/ContentFinderCondition.csv) ID 908 為「絕 歐米茄驗證戰」；名稱參考[技能](https://github.com/thewakingsands/ffxiv-datamining-tc/blob/main/Action.csv)及[敵人](https://github.com/thewakingsands/ffxiv-datamining-tc/blob/main/BNpcName.csv)資料；英文對照來自[國際客戶端技能表](https://github.com/xivapi/ffxiv-datamining/blob/master/csv/en/Action.csv)及[狀態表](https://github.com/xivapi/ffxiv-datamining/blob/master/csv/en/Status.csv)。
- 實戰觀測機制、相對時間及判定：[cactbot TOP timeline](https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/06-ew/ultimate/the_omega_protocol.txt)、[BossMod TOP 觀察模型](https://github.com/awgil/ffxiv_bossmod/tree/master/BossMod.Ultimate/Endwalker/Ultimate/TOP)。這些來源只用於核對遊戲機制，並非套用它們的隊伍站位或連接遊戲客戶端。
- 單機練習：八職能、隨機種子、七名隊友依指定打法連續走位、實際座標幾何判定與分段開始。未核實的範圍與相對練習秒數採近似模型並在各攻略披露。特別是 P5 Delta 藍線／綠線斷線距離及易傷等待時間採練習推估；Omega 分身範圍／同時判定採同形模型，甲蟲雙線採實際穿線接取與 15 碼傷害，接取容差與取得後的鎖線為訓練近似。未模擬真正的仇恨、傷害、治療、減傷、輸出及實際職業技能軸，不保證完整副本的通關能力。
- 測試：`npm run check:top`、`node scripts/top/bot-trace.mjs`、`npm run check`；正式入口瀏覽器檢查參見 `scripts/verify-portal.mjs` 與 TOP 瀏覽器驗收腳本。

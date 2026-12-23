# 魚子醬 P4 模擬器：機制查核與數值範圍

## 資料來源與可靠度

- 原策略：現有攻略與站位圖所引用的 [魚子醬 P4](https://www.bilibili.com/video/BV1DD4y1t7LZ/)（大圈站位約 8:10，地火約 16:45–17:50）。本次重查時影片索引無法讀取，Bilibili API 回應 412。保留原攻略的隊伍分工與魚子醬四條地火路線與兩個補足排列；**沒有重播原片逐幀驗證**，也沒有從別的攻略換成另一套打法。
- 事件順序：[cactbot TEA timeline](https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt) 的 P4 實際技能事件。α 順序為動靜、罪罰、第二劍同十字雷射；β 實際在 1081.5 分攤、1082.5 跳、1088.6 制導傷害、1093.5 月環；地火三波間隔 2 秒、株連緊隨第三波；牢獄每 5 秒左右鎖下一位。
- 討伐玩家原攻略：[Az Learza](https://jp.finalfantasyxiv.com/lodestone/character/24746153/blog/4296537/) 說明發動後小光向親移動不可接觸，小暗向外跑不可過遠，兩親固定；β 强移後可手動修位，跳的落點會影響最後月環位置，並且光暗分組大球分攤。此來源僅核對共同機制，不替換魚子醬站位。
- 實戰玩家經驗：[Nyoryuhu Sumikka](https://jp.finalfantasyxiv.com/lodestone/character/41355234/blog/5409457/) 指出闇子近線角度不足造成連線失敗，及三次坦克減傷順序；[Korurin Whismur](https://jp.finalfantasyxiv.com/lodestone/character/40600925/blog/5710528/) 提供外周誘導、治療及強移前後節奏。

## 本次調整

- 終審：4 秒強移；按每位小光／小暗的實際親斥方向更新人物，所有子均進行碰親、過遠與推進場外的檢查。動靜劍採判定當幀的主動位移／跳及靜劍自動攻擊狀態，不能以較早移動通過。制導分攤檢查實際人數。
- α：四種角色，兩把劍各自獨立隨機；觀測 8 個影子，罪罰實際檢查大圈隔離、加重罰為單體點名、四人分攤；最後共用實際雷射方向與顯示寬度。
- β：六種站位身分、兩條實際配對近／遠線，所有影子中能看到配對；四秒依初始方向物理移動，不再以容錯區域自動送到正確點。強移後自行修位，先近遠線及五人分攤，再隔一秒三跳，跳落點記錄為後續鋼鐵／月環中心。最後的月環檢查與繪製使用同一內圈半徑。
- 地火：維持魚子醬六條 3 穿 1 教學路線（不是整個遊戲所有可能的通過路徑）；每波實際圓形命中與顯示半徑一致。最後回中株連的容許時間刻意放寬，是位置練習而非實戰減傷窗口。
- 時間牢獄：依 5 秒間隔鎖定；實際盤點每個籠子內的人，空／多於一人失敗；已入獄者不能再移動。全部七座都鎖後才結算；不模擬 DPS 狂暴擊殺。
- 統一 P1.5 1211 的青色玩家環、黃色朝向與暖銅色圓形地面。正向示範使用同一判定（AI 代走），不增加玩家通關統計。提示、無提示、示範、暫停、重試均可選。

## 未精確校準的數值及範圍

座標為 640×640 Canvas，場地半徑 260 像素，不是遊戲碼數。α 射線半寬 34、罪罰大圈 235、分攤 48；β 強移距離 180、近線 54、遠線 350、跳危險半徑 82、月環內圈 84；地火 25 個圓心、半徑 83.2；牢籠半徑 40。上述皆以既有圖示與可玩幾何推定，並非封包實測。時間軸保留獨立小節、為教學給予部分額外走位時間。制導 H1 場中、TH 北 DPS 南的職能分工、α 面向場中的左右側，以及六條地火示例是本站／原策略約定，並非遊戲強制分工。地火提供單輪及兩輪連續練習，兩輪第一波間隔 45.5 秒（依事件軸），各自隨機圖案；中間三段加重誅罰與誅罰僅演出，坦克死刑、治療和減傷不作傷害／技能冷卻模擬。不能作為尚未人類驗證的逐幀實戰判定器。

## 第二次查核

- [Tuufless 原攻略](https://ffxiv.tuufless.com/elemental/tea/04_perfect_alex/) 及其三張 Exatrine 圖 [1](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_01.jpg)、[2](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_02.jpg)、[3](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_03.jpg) 確認三組固定、順序隨機。依圖推得 5×5 圓心格距104、半徑83.2，場邊圓可部分超出場地；固定組合 9/8/8，六排列皆能 3 穿 1。保留魚子醬四路線，增中先的兩個直線相鄰走法。
- [Untoko Dokkoisho 實戰紀錄](https://jp.finalfantasyxiv.com/lodestone/character/6463428/blog/4299906) 與 Tuufless 都確認 β 分身跳向距其最遠玩家，重複跳會致死，月環隨實際跳點。α 加重罰是單體傷害，不是假造 AoE；集團罰實際圓形範圍計數，修正同組四人目標的位置讓任何分配均可通過。動靜依 Tuufless 的全員處理記載。
- 終審制導兩個隨機標記依 [Az Learza](https://jp.finalfantasyxiv.com/lodestone/character/24746153/blog/4296537/) 確認；若同 TH/DD 組，實作調換一人（教學約定，並非遊戲點名規則）。
- 坦克技能與團隊減傷仍未納入傷害模型：獨立的走位練習，並非完整戰鬥技能模擬器。

## β 分攤圓心修正

- [Az Learza 實戰攻略](https://jp.finalfantasyxiv.com/lodestone/character/24746153/blog/4296537/) 與 [Tuufless FAQ](https://ffxiv.tuufless.com/elemental/tea/04_perfect_alex/#frequently-asked-questions) 確認 β 光暗雙分攤各以對應的判決親為目標，和開場隨機標記不同。第一個五人集團罰與後續光暗雙分攤是不同點名；[Untoko Dokkoisho 實戰解析](https://jp.finalfantasyxiv.com/lodestone/character/6463428/blog/4599872) 確認集團罰由黃色孩子持有，[實戰攻略機制分配](https://www.icy-veins.com/ffxiv/the-epic-of-alexander-ultimate-guides-perfect-alexander) 確認三名移動小光分別獲得近線、遠線、集團罰，並由 [cactbot 戰鬥記錄觸發規則 TEA Beta Shared Sentence（orangeNoTether）](https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.ts#L2401-L2409) 交叉佐證點名者，故第一個五人分攤以無線小光的實際位置為圓心；先驗證魚子醬 A/C 站位，再檢查實際圈內人員與排他性。圈半徑仍為重建估算，不宣稱實測。

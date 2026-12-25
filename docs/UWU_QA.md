# 絕究極神兵｜新 Minto 來源與驗收

## 採用哪一套

全程新 Minto：**火神逆 Z、泰坦第二輪重量自殺、追擊十字照團減、爆擊 3111、亂擊坦 LB**。[繁中團用巨集](https://forum.gamer.com.tw/C.php?bsn=17608&snA=28918)與 [新 Minto 取向的繁中 MT 實戰](https://www.youtube.com/watch?v=4I789E_sdkc)是本站職能表的主要參考。正 Z、三連牢正常隨機順位、綠球 2211／3311 不是本站的打法；名字相近也不能混用。

| 頁面 | 對照來源 | 容易混淆的地方 |
| --- | --- | --- |
| 風神（只有攻略） | [新 Minto 風神原影片](https://www.youtube.com/watch?v=Sb6NfNCUWtM)／[MT 第一視角筆記](https://pakiraff14.mara-atelier.com/ultima-garuda/) | 消低氣壓的輪次、隊伍分工和留給神兵階段的層數要一起看。 |
| 火神 | [新 Minto 火神原影片](https://www.youtube.com/watch?v=qoI6B2QZxb8)／[逐段站位對照](https://2aka-ff14.hatenablog.com/entry/2024/05/05/200719) | 入場真／假缺口與先衝後炸要分開。逆 Z 的四楔編號、各自吃兩次火圈、分開擊破，是三件事；四連突進要看外圈分身，別把楔子圖當成衝鋒路線。 |
| 泰坦 | [繁中 H2 實戰](https://www.youtube.com/watch?v=tcX4OcNr4Lw)／[新 Minto 自殺法逐段記錄](https://2aka-ff14.hatenablog.com/entry/2024/05/06/075121) | 指定四人只在第二輪重量倒地；三位石牢由近到遠另有固定順位。 |
| 神兵開場與追擊 | [新 Minto 神兵前半原影片](https://www.youtube.com/watch?v=iSZOcsMIKhQ)／[逐段站位對照](https://2aka-ff14.hatenablog.com/entry/2024/05/09/211104) | 追擊先認風神與神兵；十字打法不是忽略衝鋒、地火或羽雨。 |
| 爆擊、亂擊與收尾 | [新 Minto 神兵收尾原影片](https://www.youtube.com/watch?v=gQK6JOK7nZw)／[Lily Doll 的新 Minto 巨集](https://na.finalfantasyxiv.com/lodestone/character/34120564/blog/5248065) | 3111 指的是綠球分擔；後面的紫球是另一套對色與地標分工。坦 LB 的輪次也不能換成跑圈法的記法。 |

[原始戰鬥事件表](https://raw.githubusercontent.com/OverlayPlugin/cactbot/main/ui/raidboss/data/04-sb/ultimate/ultima_weapon_ultimate.txt)核對招式順序；它不是隊伍站位表，也不拿它推定台服巨集。遊戲技能譯名可能與影片字幕不同，頁上優先用繁中常用名稱，必要時並列俗稱。

## 三隻蠻神都要覺醒

從風神到泰坦不能只看血量：三隻都需先讓機制正確觸發覺醒，再擊倒。覺醒掉落由不同的預定職能拿，才能在轉場支援連續 LB。本站巨集依風神／火神／泰坦分派 H2／D4／D1；轉場使用順序是法系、補師、近戰、坦克。盾補若不是 H2，要在開打前講清楚誰接這份工作；能雙復活的 D4 亦是這套泰坦分工的前提。模擬器分頁不保留實戰隊伍的增益、層數和 LB 槽。

## 怎麼驗收

- 驗收風神只有攻略，站內沒有風神模擬器入口；火神、泰坦、神兵前後段都從實際站內入口打開試玩。
- 不只看通關：把正 Z、未等楔子覺醒、漏切換誘導、泰坦錯人倒地、踏進衝拳線或站錯順位、神兵漏處理負責的紫球對或撞錯組或錯交 LB 都列在相應關卡的反例。不能只測「點顯示的答案」。
- 對照符號、鏡像和角色分工，從桌面以及一種手機尺寸確認操作與圖。練習頁只判定畫面展示的任務，沒有實機判定、整場輸出或完整八人互動時要寫明。
- 分支上的確切版本由至少兩位沒有看過撰寫過程的審查者各自複核。若發現會教錯或錯誤通過，先修正、跑正反例，再重新複核；不要只看建置綠燈就發布。

## 即時模擬器的驗收方式

- 開始後不用按「下一步」或回答選項。時間軸會自行經過讀條、預兆和結算。按住 WASD／方向鍵或用觸控移動；角色任務有需要時才使用場上技能鍵。
- 不能用「不同按鍵代表答案」代替走位。必須以連續座標和當下有效的範圍判定，驗證站在預兆內會中、踩到歷史預兆不一定會中。重練能用同一個隨機種子重新走；切換章節或角色在開場前進行。
- 機制順序、相對站位和角色分工對照前述實戰來源。單人模擬使用練習尺度和隊友代理，並非每個職業的完整技能、八人連線、逐影格實機 hitbox。
- 本機先執行 `GITHUB_ACTIONS=true npm run check`，再開 `GITHUB_ACTIONS=true npm run preview`。以 `PREVIEW_URL` 指向完整預覽站基底（含 `/ff14-raid-hub`），以 `CHROME_PATH` 指向 Chromium。
- 用 `npm run check:uwu` 驗收範圍邊界、隱形攻擊、時序及擊退；再用 `npm run check:browser` 驗證入口與實際 iframe；`node scripts/verify-uwu-realtime.mjs` 驗證時鐘、長按移動、鍵盤放開、同配置重試和手機觸控。

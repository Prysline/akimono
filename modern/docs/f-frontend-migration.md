# F 前端移植清單 — F1（候選，非整合或正式玩家驗收）

## 固定起點與權威

正式基線 08fdd3b31ff130e66d0337360430fda3d73fdc8d / 9a6c0d5837042c276eda13f78394025016d332b5；P5 原始 CI 45727603147/job139601279098 JS1329/1329、Perl2456/2456、actual checkout tree 相同。
D50 #27 6440e6b371881be102e21eac0c0552d167d7ef7c / efc7533224860eb962998fa4cc9c17cfaf9d8f84；run46047734854/job140671101920 原始 JS1446/1447，not ok1062 registration state reuses initializer，Perl 未到。不是 F 缺陷，不能稱起點綠燈。
A39 #22 f8046acd349f9d569f0c3bdb2d746f7be7c1c6a6 / fbd60aa681e5db7a8cb1f28436c2faf972436a7a；B #18 90513578681edecbabbe145654d9c0f90ff5630c / 4ce64744f86eb659bb2a3187dc58b5f71024955d；C #26 f39457c5b333c12c7e106c3b1227871d4395e4b6 / 7d9a0dee7fd95bff00644e60880dd229537002a0。不是 A/B 完成度或 CI 宣告。
F 唯一工作分支 work/r4-frontend-ui；Draft 對 D integration branch，以便隔離差分。D 挑選整合，F 不合併。D 後端、CAS、session、v2、正式基線不改。F1 只更動 UI 與測試/文件；不引入瀏覽器保存權威。

## 第一輪頁面及契約對照（逐步補完，不是全面原版審核）

| 原版來源/選單 | D50 UI | D50 HTTP 依賴 / 進度 |
|---|---|---|
| sindex.html / index.cgi 登記登入與街案內 | setup，本機初始化/開店，不是原版帳號 | POST initialize {} / open-shop {expectedRevision,ownerName,shopName}; 待 D 真 session/registration |
| custom/inc-menu.cgi 自店 main | shop，店主、展示架、行動時間、小幫手 | GET state；F1 補 stocked shelf link |
| stock / item / inc-sc.cgi / sc-s.cgi | stock、item、USE 與結果 | POST showcase {expectedRevision,itemId,per?,priceOverride?,shelf?}; discard {expectedRevision,itemId,count}; use {expectedRevision,itemId,useId,requestedCount} |
| sweep / other / LogOut | disabled/缺入口 | A 有候選；D 尚無正式端點，待接線，不冒用 reset |
| balance | 收支 | GET state；更多圖表/稅額 A 候選待整合 |
| shop-m | 市場 | POST buy {expectedRevision,itemId,requestedCount,marketShelf,expectedPrice} |
| shop-a / req / palace | disabled | B 有外部候選；D 未接 |
| town / log | disabled | B 風景、A 新聞候選；D GET 尚缺 |
| custom/library.cgi | library | GET library 或 ?t=0..7；D29 原版文字，唯讀 |
| lord / gd / slime / army / hometown | disabled | B 候選；D 未開正式端點 |
| letter / dwarf / treebbs / wis | disabled | 原版選單存在，待逐頁來源/契約 |
| 現代本機維護（非原版流程） | save/load/reset；快轉開發區 | POST save {expectedRevision,expectedGeneration}, load {}, reset {confirm,expectedWorldId,expectedRevision,expectedGeneration}, advance-reviewed-time {expectedRevision,minutes}；原 /api/supply、/api/advance-time D50 拒絕，待整理提示 |

所有路由沿用 D50，未發明 API。GET state 是顯示權威；POST 回傳 ok/code/details/state，拒絕需呈現且不自行提交、重試或調整 revision。C 歷史 R1-HTTP-01 已在 D13 獨立驗證修正，B41 時間拒絕歷史保留；F 不改 guard。C 最新全留言和原版各頁尚待逐項審。

## F1 施工：展示架商品連結

實讀 A39 app.js、A 來源差分測試、凍結來源測試副本 core-inc-sc.cgi blob 2e328443f3f83bd862f56a540e1357b31917651d：只有有庫存的商品生成 no/sc/pr/bk link，sc 為一基；D UI 零基。移植 A 的連結及同商品兩架價格、返回店內、空架選擇一次性保留。D 無 reviewedFullCommerce flag，故依既有 server snapshot 的合法陳列資料產生只讀連結，不擴大交易能力；既有 showcase offer / POST / CAS 仍原樣。使用 D 原版 skin、CSS 不動。新測試為實際 Perl 產生 HTML 差分及 JS 函式受控測試；不是瀏覽器或正式玩家。CI 待驗。A 完整模式的 HTTP 測試不直接移植，D 尚未啟用同契約。

## 素材清單與導入規範（F 建議，尚未匯入）

D50 tree 無 PNG/GIF/JPG/WebP 遊戲素材；index.html portrait-placeholder 是文字。sindex.html 引用 logo.gif/bg.gif/mark.png；skin.pl 明列背景提供者，不代表再散布授權。A39 已有 owner-icon projection/HTTP tests，須核對實際 IDs 與 D 的私有身分契約，不能自行假設新增 ID 可被接受。
每個素材建議記錄 kind、原版語意 ID（字串且不重排）、來源/作者、授權及證據、檔名、尺寸、透明/裁切、hash、公開許可、後端允許的 ID、fallback、對應測試。新增玩家頭像只可採經確認的新 ID，不覆用或位移舊 ID；不以陣列位置當身分、存檔或權威。頭像可保持原尺寸或等比縮放，透明 PNG；缺圖安全文字替代，不影響存檔與遊戲資格。不導入未授權原版圖，不假造角色 ID，不改原版素材語意。D 權威未接前只可做隔離素材/預覽。

## 狀態 / 後續

F1 來源已核對（限展示架連結）；前端候選；受控 CI 待驗；沿用既有 API（未新增）；瀏覽器、整合回歸、D 收錄、C 驗證、正式玩家驗收均待。尚需 F2 共用提交鎖與拒絕提示；續作來源對照、A/B UI 選擇性整合、待接線頁面與素材。
容器 git DNS 無法解析 GitHub；Node22/Perl5.40 可用但未有完整 repo；GitHub connector 可讀寫，CI 為完整驗證。無法核對使用者本機 worktree；不宣稱本機全測。

## F2 — 共用提交與錯誤呈現（候選）
D50 app.js 原 call 未限制同時 POST，reset 另有獨立 handler；初次 GET 可和操作競跑，catch 亦將已提交但畫面失敗當普通失敗。F2 增加全頁 single-flight（含 reset）、初次讀取防競跑、revision conflict 明示重新確認、斷線/JSON 未確認結果不誤判已拒絕、不自動重試、已確認提交但畫面失敗另提示。沿用全部原請求欄位、CAS、state 及確認 reset；不修改後端權限、不創建新儲存。新增受控函式測試：並發、初讀、stale、斷線、render failure，reset wiring。此為前端保護，不代表 server transaction 成功率或正式玩家驗收。F1 run46061544570 最後查詢 in_progress；F2 CI 待查。

## F3 — 原版丟棄／解雇表單（限 D50 bounded discard contract）
實讀 D50 core-item-detail.cgi 及 A39 pinned core-inc-item-throw.cgi 714e623b9fd1f40ce7c51b89503d2a801330f1bb：t/notrash 禁止表單、h/human 解雇、1/10/100/1000/10000/全部或全員及零預設。前端依 server catalog/owned 呈現選項；不自行改庫存、金錢、垃圾或批發。維持 D50 POST discard {expectedRevision,itemId,count} 及 count<=owned，沒有模擬原版超量裁切、垃圾、批發、log 或 lastlogin。A 已有完整 source runtime/quote，D 尚未接，整合後應採 D projection 而非平行權威。新增原版 Perl 頁面選項差分與 t/h 呈現測試；CI 待驗。F1/2 受控實跑結果見 PR28 留言；非完整 Node/HTTP/browser。

## F4 — 市場進貨成功的後續入口（候選）
實讀 pinned buy-s.cgi 6ba8df9a733ed16c490389414cd94934fe1185ca，DataCommitOrAbort 後原版市場回 stock 或 shop-m（其他商店是 shop-a，尚未接線）。F4 在既有回饋區補前往倉庫／繼續進貨，僅 /api/buy 成功且 state 已呈現、玩家仍在市場時可見；拒絕、未確認或新操作／離開頁面不留舊連結。不改 API、回饋收據或交易權威。測試來源 pin 與顯示/導航契約，瀏覽器待驗。
F3 原版 Perl pin 在本機 git hash-object 核對，18/18 stock × human 差分與遠端 JS V8 投影一致；不代表 HTTP runtime 完成。

## F5 — F1–F4 CI 核證及 F4 測試接線修復
F1 46061544570/job140716742570 checkout 159bcc2e3f1efaa40b8f9883df807b10a2d52a39 tree 4db7ec4dd60910dccf6ca7ffdcaba6a2bec08d26，JS1448/1449；F2 46061657798/job140717110907 checkout 22ed33fe28089a96022a446ba8a2981f40aec5e4 tree 94306e3fe3bd4e90520f7ffce0391679e4329b47，JS1453/1454。兩者唯一失敗為 D50 registration state 多出 moneystock，Perl 未到。F3 46061962955/job140718108656 checkout a0a558657059733a1a35ab55a20822b3245c9ba6 tree 93ca3ca2f07bd8e57768be02a0e36bfcd69abf51，JS1455/1456（skip1）、Perl2829/2829。F4 46062159175/job140718754509 checkout 1bb91147208a992f6da7e7fdfcd765cba2b7474c tree 8de0bec3687167650dbeba1a286621f1843f14a7，JS1457/1458、Perl 未到；F3/F4 CI base 為 D 05738aa85652354469b780e0b9f76adb28be1954，非 F branch tree。F4 唯一失敗為 r4-unified-buy-form-ui.test.mjs 的 VM 未注入 showMarketResultActions。補測試 fixture 並核對第四參數為同一 callback，不刪除既有 CAS/拒絕/數量斷言，不改 runtime 或 D 登記。新 CI 待核證。
遠端 F4 head/tree 及正式基線 head/tree 與交接一致。A43 f365dc7222774b54235976901f94ab2ce9059d9f / 428084eba95dd38fe7500a7b9563a99cb323faa0；B bf11e46390d0415cf712d37934c1bfffa5b6e70e / 44e3a526ba172db9a1bc79b1c8154eb30c54b147；C83 3cba667f7f252a3047609f1e2f88c58bb80565fc / 9582e3b33e5b21316933fc7d5c3387f19c78f56a；D73 cff202ececdd3762974dd0958c7474f6a7bfb770 / 6ac49595a0bc516c246c7cdebdbf9ec174d6cceb。以上只核對提交及摘要，不是其完整 CI 驗收。
附件 ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0 實讀相符；公開 repo 不含未確認公開再散布權的圖片；先導入素材查核與配色，不複製 offline.js。

## F6 — 素材隔離匯入及來源清冊
使用者附件原件 SHA256 與 #7259259868 完全一致；實際 Pillow 解碼與清冊 SHA/尺寸 275/275、65 HTML（64 coverage + catalog）、79 商品 32×32、25 頭像 48×48、10 職業圖；C scene 18 PNG（12 characters、4 props、2 scene）、根部 logo/bg/mark 3 raster。清冊 SHA256 a856b690539a438d7cc97d8c103f0e20d0c8176fb0c2e6db21cf54f1ddb5e84b；coverage SHA256 3b02a46ed0d76758c62ccb97b1a95fc2c6c7aa28441e6247593471402be0f98c。
新增 modern/scripts/f-import-ui-assets.py（Python3.11+，標準函式庫），預設只查核，--private-output 指定 repo 外的新目錄才解出 296 raster；固定 ZIP hash、路徑白名單、拒絕重複 member、清冊尺寸/hash、原檔名、拒絕 repo 內輸出及覆寫，不解 HTML/JS/CSS、無交易。實際使用附件執行成功、私用輸出 296 files、錯 ZIP／repo 內目錄／既有輸出均拒絕。原檔名 item-no-N/kaoN/job*.gif 保留；頭像與職業的後端合法 ID 仍由 D，不以檔名推定授權。
GitHub repo 實查 public；不提交圖片本體或公開再散布。現行 dev-local 靜態服務精確 map 只提供 HTML/JS/CSS，F 不擅改 D HTTP；私用素材路徑尚未由正式 server 提供，之後需 D 協調唯讀白名單和授權。此階段不是正式素材已顯示。

## F7 — 050330 共用配色第一批
實讀 ZIP preview-assets/market/theme.css SHA256 b122a4563ae5d06b99302ad43b7cbd9d72a247796d0bfd806964a8e80a1d0964；採用 #E3DBCD 底、#302D28 字、#4D5B42 深橄欖、#F0E9DB 表格、#ECE3D4 偶列、#b8ad9d 表格底、#a99d8e 邊線及原來源輸入/焦點色。只在既有 style.css 末尾覆寫配色，保留 DOM、五分類導航、640px responsive frame、隱藏/開發工具、API 與交易，未引入外部資源。選中/停用按鈕與錯誤色為對現有語意的同色系適配，不重做整頁。新增 Node 靜態契約測試，CI/實際瀏覽器視覺比較待驗；非首頁或 C 店內完成。後續 F8 首頁/場景 DOM、私用素材接線待 D 靜態服務介面協調，不可載入離線 JS/示範狀態。

## F8 — 首頁獨立殼層（候選、待正式 API）
實讀 ZIP index.html/home coverage，保留品牌、街道（風景/新聞/圖書館）、開店區、前五排名順序及 543px/120px home-brand source geometry。無 shop 且自店首頁才顯示街道入口，有 shop 即恢復店內，library/其他頁不重疊。圖書館走既有 data-go-tab；正式帳號/剩餘名額/排行/風景/新聞不造 API 或資料，標待接線；原本本機初始化、開店、存讀檔入口仍保留。Logo 未載入而使用文字替代，不把離線表單、cookie 或示範排名複製進 runtime。新增 VM 可見性與 DOM 契約測試；未執行真瀏覽器。此為首頁可獨立施工部分，不是正式帳號或排名已整合。

## F9 — C 版場景商品投影及 F7 測試範圍修復
實讀 main/main-empty/main-full 與 shop-c.css SHA256 5a90890e5a0a4ae3ef4e2ea3caffada1dbb4e53c4ebddd590eba276e9651b82b。先落地 C 版 304×192 場景殼、倉庫入口、商品層及文字替代。以 s.shop.showcase、stock、itemCatalog 投影真商品；只對原有合法 shelf target 開啟商品明細，原 ID 1..79 映射 image/item-no-N.png，不重排。同商品多架保留架位與實價；無效、售罄、缺 catalog 不顯示。不引入示範顧客、金幣公式、垃圾、NPC 事件或假交易；目前資料層只寫安全 dataset，不請求未開放圖片。圖層實際 raster/render、頭像/職業、事件與 D 正式靜態資源接線仍待。
F7 靜態測試在 F8 後誤將後續 CSS display 納入禁止清單；以明確 palette end marker 限定原有測試意圖，不刪斷言。F5 市場既有 VM 兩案、F8 兩案已用遠端實際程式的 V8 受控執行通過；F7 初次 1/2（測試範圍缺陷），本批修正後待重驗。非完整 Node/Perl/HTTP/browser。

## F10 — C 版倉庫熱區與既有版面契約調和
F9 遠端實際程式及測試用 V8 受控 8/8（F5 2、F7 2、F8 2、F9 2）。另檢查 B40 原版版面測試發現舊「店內不得有任何 data-go-tab」與使用者新增主要視覺來源 main.html 的 C 場景倉庫熱區明確衝突。調整該一處契約為：只允許 C scene 內唯一 stock 熱區；其餘重複 in-shop navigation 仍禁止，並要求熱區存在且恰一個。不改交易或原斷言其他範圍。此為依新增視覺依據有意變更既有呈現契約，不是為掩蓋功能紅燈。CI 待驗。

## F11 — 清掃頁來源及 D58/D74 現有 local HTTP 契約候選
實讀附件 sweep.html、D74 frozen core-sweep.cgi 720d950c288c44b2ac664193a7c9e96c5a2b18d0、core-sweep-s.cgi cecf6b31bfb231ca4b98b37082076171b1e9577c、original-r4-sweep.mjs、dev-local GET state.sweep／POST /api/sweep、D58 HTTP 測試。前端只呈現 D projection garbageKg/estimatedHours/availableHours/canSweep/options，未接或無 shop 停用入口；原始 preset＋自訂時數，僅正整數與 revision，送 requestedHours/expectedRevision，未自訂上限或清掃公式，伺服器裁切。成功才用原 receipt source r4-frozen-sweep-s.v1 的實際時數/垃圾量顯示報告。不建立 stable account HTTP，不改 D 後端或本機 F50 API；F branch 舊 base 不提供 sweep，合併候選需 D 收錄驗證，不能宣告已串接正式帳號。新增受控 projection、CAS payload、拒絕與 receipt 測試，CI/真 browser 待。
F10 既有 local-original-ui-layout 實讀遠端 21/21 受控 V8 靜態斷言通過。F6 script 本機 git hash-object 97752966a0c115c40d6c7f7c6c640866c09ae2c9 等於遠端 blob，296 檔私用輸出實跑。
最新跨窗核對：A43 f365dc7222774b54235976901f94ab2ce9059d9f tree428084eba95dd38fe7500a7b9563a99cb323faa0（C #7235934992 記錄 full1610/1610 Perl2778/2778）；B 34e911aaef09cb3d39ff8ce371685282941ab4a9 tree d29dd955b465732fe77c07db6ce3b9d703b763cd，最新 hometown/church；C83 3cba667f7f252a3047609f1e2f88c58bb80565fc tree9582e3b33e5b21316933fc7d5c3387f19c78f56a；D74 fe524215212dcb21ad82a2c3119b041530f202af tree d1cc74b17f9468a5ea169980b10c0dcfe01f0632。讀 D #7259354350，D68–70 exact green、D71–74 CI 待驗，stable account HTTP 尚未開通。上述其他窗 CI 是其交接摘要非 F 重跑。F 不改別窗。

## F12 — GPT 素材來源更正與正式匯入模式
使用者 2026-11-30 明確說明「只要是有顯示在網頁中的圖片都是GPT製作的」，並同意直接繼續。先前 F6 私用限制不再適用於本次固定 SHA-256 的附件 raster；不延伸至其他來源。新增 --repo-output，固定目標 modern/local-ui/assets，僅匯出 296 raster 與 manifest.json（原路徑、SHA256、尺寸、來源），不複製離線 HTML/JS、無覆寫、不改遊戲資料或交易。預設純檢查及 private 模式保留。此提交不含圖片二進位；容器 GitHub DNS 無法解析，GitHub connector 僅接受文字或逐 blob base64，無本機檔案批次傳輸介面。不可宣告圖片已在遠端或可由 HTTP 取得。D 待協調同源 /assets/<manifest path> 明確白名單，不暴露任意檔案；頭像與職業 ID 仍由 D 驗證。F5/F6 原始 CI 已查：46286949606/job141421643492 JS1499/1499、Perl2829/2829，actual e1784de5156463a30daaa304ed30a948e6047795；46287100871/job141422125826 JS1500/1500、Perl2829/2829，actual 52e22fc3d4c46da05c0c5e051388ae9252e3f4a9。兩批零 fail/skip/cancel/todo，非 F11 exact tree。F12 尚待 CI。

## F13 — 正式同源圖片載入候選（不改 D HTTP）
實讀附件 index.html logo.gif、main.html 及 preview-assets/shop-c/scene/shop-c.css；新增固定 /assets 路徑 logo、C background/counter、實際展示架商品 1..79 的 16px icon。只允許三固定檔名與合法 item ID，不接受任意 URL；載入成功才隱藏文字替代，失敗保持可操作。保留實價/架位與既有倉庫熱區；顧客、店主、職業、金幣、垃圾未以假資料補齊。F12 本機實際匯入 296/296、Pillow 解碼與清冊驗證通過，錯 ZIP/既有目錄拒絕；另產生可 git apply 的 binary patch。遠端未含圖片本體，D 靜態服務未接，故 F13 仍為 UI 候選，未宣告完整場景或 HTTP。新增受控 image load/error/白名單契約測試。

## F14 — C 版固定圖層與店家資訊排列
實讀同一 pin ZIP main-empty/main/main-full：c-s0 店員為三狀態固定裝飾、mailbox/newspaper/c-s11 固定入口，非玩家身分或顧客事件。按原 shop-c.css 304×192+29px 邊、clerk133/54、stock247/18 47×52、mail309/bottom1、news52/35、dwarf211/35、items74/89；店員位於櫃檯後，店家資料與場景並列、窄畫面局部橫捲不壓縮素材。三未接入口保持 disabled，倉庫唯一實際導覽；背景載入後才隱藏倉庫文字，仍有 aria-label/focus。動態顧客/金幣/垃圾未造資料。新增受控2/2；非真實 HTTP/browser。附件 patch SHA256 476a524b1e5134515ed817980cd835e6475df83ddc448b3050a9c3661efeb2d5 本窗重新 git apply，296/296 與 ZIP 原 bytes 及 manifest SHA256 一致。遠端仍 0 raster；git DNS 不通，未作二進位提交。F8 raw46287308986/job141422761409 actual c2abe13：JS1503/1504，F7 palette 範圍唯一失敗，F9 已修；F9 raw46287469267/job141423268915 actual deaa498：JS1505/1506，舊版 layout 不允許 C stock hotspot 唯一失敗，F10 已修；兩批未跑 Perl。待 F10+ 完整 CI 證實。

## F15 — 經營頁面共用商品圖片
實讀 ZIP stock.html、item.html、main.html、shop-m.html：各商品名稱旁原尺寸16×16；保留現有倉庫保管/販賣分類、展示架真連結、實際市場 offer 及商品明細，加入共用 prependSourceItemIcon 只接受 1..79 整數。圖片為純裝飾 alt=""，名稱永遠存在，載入失敗移除而不改操作。商品分類圖、供需、銷售稅等另須原版契約，不從離線樣本取值。新增受控2/2（逐79個 ID、錯誤路徑與 fallback；真 HTTP/browser 尚未驗）。未擴大市場/USE/交易/存檔權威。

## F16 — 實際 CSS 尺寸差分與資源引用補漏
F15 初版誤採 HTML class i 16px 舊樣式；附件 theme.css 的實際 cascade 明確為一般 watlas-item-icon 32×32 pixelated、僅 C scene 16×16 auto、首頁 ranking 24×24（尚未接）。更正 F15 CSS/test，C scene 尺寸保持。重新逐65 HTML/CSS/JS 的直接 src/background/url raster 引用核對，原296檔漏了 town/hometown grass.png 與舊 body background wall.png（目前 theme.css 覆蓋背景仍保存原件）；補入匯入器白名單，共298。未引用的 screenshots、比較圖、職業素材原稿、其他備用 preview 素材不匯入。F16 補丁 SHA256 2512423e6ed074ee2733c24296af7a597e7b5e73fb14221df62ae14918562ab9，本機 git apply、298/298 實際 ZIP bytes、manifest SHA256、Pillow 完整解碼與尺寸一致。取代 F12 296檔 patch；遠端仍未含任何 binary，無真正式 HTTP。F15 圖示 32/16 回歸檢查保留動作契約。

## F17 — D63 收支來源投影
實讀 D74 original-r4-balance-view.mjs、D63 HTTP test 與 core-inc-info.cgi d365aa83da571ce3029589f4c547d0940310e6f3，對照附件 balance.html。消費 state.balance source r4-frozen-inc-info-independent.v1：創業經過時間、累計+展示架維護費、前期費/稅、基本稅率及模式、熟練度合計、爵位/經驗、職業、優勝回數，點數仍既有 shopSummary。缺 projection 不捏造新增欄位，保留舊基底既有收支；不改帳本或稅計算。F17 受控2/2。F10/F12/F13/F14/F15/F16 原始 CI 已重查，實際均 D74 合併候選，JS1506/1506、1508/1508、1510/1510、1511/1512（乳牛死亡實驗無命中 skip1）、1514/1514、1514/1514；Perl皆2829/2829，fail0。F16 actual03c1363087c5fcc73148554d8bc4814081912f0b/job141432377558。非 F17 CI 或正式玩家證據。

## F18 — 原版 DevelopImage 真資金/垃圾視覺投影
實讀 D74 pinned core-inc-main.cgi 5cd020011f6676ec4a8a202ab1bb28b90515ce8d sub DevelopImage：gold=int(money/5000000) clamp0..6；bags=int(0.9+trush/1000000) clamp0..6；C附件 props 14×12 /19×27、gold242/77、袋244/142 起底列、115上列。僅顯示已提交 shop.money/trush，非離線 demo JS 或金錢/垃圾/時間變更；缺或不合法不猜。垃圾數字/清潔標籤取 D58 sweep projection；原版 sweep 熱區依真 bags 顯示且有 projection 才能進入，不新增交易。更新 F10/F14 版面契約只允許原倉庫與條件掃除兩入口。新增真 Perl DevelopImage 80組對照（待CI）及V8邊界5/5；未宣告瀏覽器或後端真交易。顧客仍缺 source-backed 事件/投影。

## F19 — D64 丟棄／解雇來源契約
實讀 D74 original-r4-discard.mjs、r4-d64-discard-sweep-http.test.mjs 與原版 core-inc-item-throw.cgi/core-item-t.cgi。state.discardOffers 存在時使用匹配 itemId/owned/human/options 的投影，缺項/不合法拒絕，不回退；只在未接 D64 的舊基底使用 F3 bounded contract。D64 正式投影允許 requestedCount 超量，由伺服器裁切；送原 CAS expectedRevision/itemId/count，不自行計算丟棄、批發、垃圾或紀錄。成功真 receipt source r4-frozen-item-t-no-guild.v1 顯示實際 discardedCount，拒絕不偽造結果。受控2/2。更新 F3 舊 bounded 靜態斷言保留未接 D64 時上限。未開放公會補助/正式帳號 HTTP。

## F20 — 正式提交 298 圖片及 manifest
本窗實際從原始附件 F16 binary patch 還原 298 raster + manifest。容器 git apply 並對原 ZIP 逐檔 byte、SHA256、Pillow decoded dimension 全數一致（patch SHA256 2512423e6ed074ee2733c24296af7a597e7b5e73fb14221df62ae14918562ab9，ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0）。透過 GitHub connector 分批逐 Git blob base64 建立原始二進位，299/299 回傳 SHA 與 git patch 精確一致，單次 tree/commit/FF，未透過第三方服務。manifest 路徑 modern/local-ui/assets/manifest.json；只匯入已確認 GPT 圖片及清冊，不含示範 HTML/JS 或第三方原版。新增真 Node asset byte/hash/size/inventory 驗證測試，CI 待證實。D 靜態 HTTP 尚需收錄；不聲稱遊戲已可讀取。F17–19 前端候選依原版 projection，另見對應測試；本批不改規則、後端或 workflow。

## F21 — D62 展示架銷售稅投影
實讀 D74 original-r4-showcase-view.mjs 5d95208a9326cdae1a7ebe393781cd5747007c4d 與 core-inc-sc.cgi 2e328443f3f83bd862f56a540e1357b31917651d，附件 main/full 的稅欄。增加原版架數、銷售稅、稅率、稅模式欄；僅採 source r4-frozen-inc-sc.v1 且全架 index/itemId/空架一致、數字合法的 state.showcaseView，缺或不符顯示—，不同架同品保持各自稅值。F21 受控2/2，未重算稅或改交易。F17/18/19 原始 CI 查核 actual37bcc6328dc30adadaee02d87c101b23ed5e793e/job141602212574 JS1515/1516（乳牛skip1）、actual d74bc75528a0ebdc5a5a1375f8ec57797e0e5bb0/job141602597009 JS1518/1518、actual c1c9472dd596118666a64b05a51c62d6c151983f/job141603022013 JS1520/1520，皆 Perl2829/2829、fail0。F20 CI 46346482310 仍待。

## F22 — D62 原版倉庫行、垃圾阻擋與分類
實讀 D74 original-r4-warehouse-view.mjs ac2b63fbb1ad1b9a605a8b7b8511b5c97438faee、core-stock.cgi 8465b8dd3c0d2ef8c81078b617806fcc9ed469ae、D62 test 與附件 stock.html。state.warehouse 有效時保留其排序、storage、typeId、compiledCost、standardPrice、count/limit、soldToday/Yesterday、EXP、marketPrice/balance；count=0 但銷售/EXP仍列名，不生成商品明細連結。10分類只過濾販售，保管不受影響。D62 blocked 遮蔽表格，已接 sweep 時可進入打掃。存在但不合法的投影不回退；只有舊未接 projection 基底顯示既有持有列。新增供需文字/市價及分類圖，不計算供需/行情/交易，圖形原版 bar 另接。受控2/2，完整CI待核證。

## F23 — D62 原版商品詳情及供需圖
實讀 D74 core-item-detail.cgi 9b4db56d6702d6b3475af0331fdcf1a27ed8d3c8、D62 warehouse marketItems、原版 GetMarketStatusGraph 差分測試及附件 item.html。一般販售商品顯示來源市價／最低／最高，無市價依原版顯示沒有販售店舖；保管商品隱藏行情，照來源 saleWarning 顯示不可/幾乎不可販售。實際 row count/price/cost/limit/scale 來自已提交 snapshot，類別圖原 ID。供需圖使用 D62 graph type/left/bar/right 與原 b/r/t.gif、標籤順序，僅將原始負 spacer 轉為不顯示的無效 CSS 長度，不改 source point/percent；庫存與詳情共享投影。不創建價格或交易權威。受控2/2；完整CI及真 HTTP/browser 待核證。

## F24 — 原版店主／職業／小幫手圖片
實讀 A43 original-r4-owner-icon.mjs 96a3c710f9615a20a0a4365f56512d64542ae56a、inc-func.cgi e7a8add7b0291901e71fe797783b664dff1568a0 GetTagImgKao/GetTagImgJob、A owner icon 原版差分及 F20 manifest；只依 committed shop.icon 1..25 整數、原 job 8 code 或空字串自由業，顯示 48×48 / 32×48 原圖，未知值留安全 fallback。小幫手圖只在真 ownerHelp 有值時顯示，不猜身分或選擇隨機圖示；header、店內、收支接線。F24 受控2/2，逐25 icon、9合法 job 對遠端 manifest。A 的修改頭像／登記表單仍需 D HTTP 契約，不虛構端點或修改後端。

## F25 — D62 原版商店街行情調查唯讀子頁
實讀 D74 core-shop-c.cgi 2cfdc8acbae1b2259cbf966d8e490b6a6329355f、state.warehouse.survey/marketItems 來源及附件 shop-c.html。只顯示 D62 真實陳列有庫存 rows，匹配 itemId、marketItems 欄位與 server pageRows；獨立於垃圾阻擋的倉庫列，沿用 sourcePage/pageNumbers，原供需圖及價格/銷售數。尚未開放 shop-a/shop-b 及其他店舖交易，故暫用原版交易群的明示「行情調查」入口（有真 projection 才啟用），不冒充完整商店街；無搜索或交易假表單。受控2/2；D 靜態 HTTP 與正式多人仍待，完整CI待。


### F26 — 清掃入口載圖降級保護
- 保留 F18 來源袋數與 D 清掃投影授權；垃圾袋圖片未載入或全部失敗時仍顯示「打掃」，任一圖片成功才隱藏備援文字；零袋不出現入口。
- 不改清掃規則、不增加交易權限；V8 受控測試 2/2，新增 Node 測試待 CI。

## F27 — C68/C71 交易回應遺失修正
C #26 run46400727860/job141786202645 原始固定 F2 bcd058b4cdd38f98da8b3e82addbc4387171e1c6：原5/5、strict 1/4，gateway 502 JSON、缺 outcome、缺 state 三案失敗。run46400727657/job141786201406 固定 F4 1a9e9ad59cd91c5814e68f22a822c06c856a2a9e Chromium 真市場後 controlled post-commit response loss 失敗。F26 同缺陷仍存在。F27 共用 POST/reset response envelope：只認有效明示結果；5xx、缺漏、矛盾、非法 state 不更新畫面、不執行 success callback、不自動重送，提示結果未能確認。明示合法拒絕仍可更新 server snapshot；reset 成功另要求 world=null 與 deletedSlots。保留 CAS/原交易/既有測試。F2 5 舊＋F27 2 新受控 V8 7/7，完整 CI、C exact F27 重驗待證。F21–26 原始 CI 均 D74 merge candidate，JS 1523/1523、1525/1525、1527/1527、1528/1529（1 skip）、1531/1531、1533/1533；Perl各2829/2829，0 fail。未改圖片或 D 後端。

## F28 — B 原版風景與住宅地 DTO 前端候選
B pin 2c5afad2ae00909502f64f3b2361dab13cba2041：original-r4-town-scenery.mjs blob 537874b71195662724f103607a7f3ec2bfa53e76、original-r4-shared-house-views.mjs blob 67dcd801ce5d754c0478d001aea320b8d84a48e3；pinned-town-scenery.cgi 07cf4cf8fe3b3c9ada166d0f75bdf76c884b8244、pinned-hometown.cgi cb1fa718d210d7fae5ef8ee01f9bdc29d276f251。以 B 的有序 slots/tiles、roadAssets/road、bubbles/characters、guest route、activeText、住宅 link 欄位作顯示權威，不在瀏覽器判斷發展度、治安、時間、住戶或授權。來源 table row/span 與圖檔尺寸保留，DOM textContent、精確圖路徑，現有 market/library 僅在來源 link 存在才導航，其餘設施/住宅 link 暫不可操作，不發明 HTTP。提案 D GET state 欄位 townScenery/hometownView（尚未接正式 DTO；非新增 API）；缺/不合法不顯示，入口 disabled。新版附件 SHA256 a87ec9efbcbc3eceed44f46067442b047e5692e90794b412b81d973d303c45f1；地圖已提交圖檔抽查 16hex SHA 前綴及尺寸一致，新增 preview-assets/map/facilities 9、shadows 10 尚未在正式 manifest，不重新匯入 298 或複製 demo JS；先用既有 house/mapshop 原版語意圖，新增素材待獨立 hash/bytes/manifest 接入。B 原文 tooltip/訊息不自行改寫；boardMtime 尚未取得正式格式契約。F28 僅候選視覺，真 HTTP/browser 待 D。 受控 V8 3/3（非正式 Node/browser）。

### F29 — 地圖圖層載入退化與原版名稱顯示

原版設施名稱以 tooltip 呈現；F28 的常駐標籤改為載入備援，須待該設施所有既有 raster 成功載入才隱藏。載入未完成／缺檔保留可辨識名稱與原按鈕權限，不改位置、道路、發展度或 route。首頁風景入口取得有效投影後移除待接線提示。新增受控回歸，正式 HTTP/Chromium 尚待 D 接線及 CI。

## F30 — 已提交十張新增陰影原始位元組；F27–29 CI 核證
新版附件與 F29 delta ZIP SHA256 c10bff78b13bb569047f5660fcb42ceb093de13ae741b61a1bd0013c3680405d 實讀一致；本機 Pillow 解碼及 19/19 SHA256、尺寸、Git blob SHA1 逐檔核證。十張 shadows 透過 GitHub connector 原始 base64 建 blob，10/10 精確匹配（consul 初傳字串誤差重傳修正，錯 blob 未引用）；原 F20 298 raster 不改，manifest 新增 mapArtDelta provenance 及 10 keys，inventory test 308 全檔 hash/尺寸及 298+10 分組。9 張較大 facilities 尚未傳輸，不降畫質替代或虛構已入庫，不先把不配對的 shadows 套到舊設施圖片。原版玩法/權限/HTTP 不改。F27 raw job141947916263 actual f7016fb1716c47e1b199501e59167480d8278fce JS1541/1541；F28 job141950075263 actual e2b8b3944178585c4a4bdf1391f9f858fbb91e73 JS1544/1544；F29 job141952968951 actual e7f9e81c5b3539ec60eb9767d91cba6ee27565ed JS1547/1547；Perl各2829/2829 無fail/skip，前二與D79、F29與D80合併候選。C87 exact F27 Chromium job141954452503 原始日誌核證成功。非正式玩家驗收。

## F31 — 原版開發人員名錄及 skin 著作權標示

實讀 B exact/frozen custom/staff.cgi a784fefb17c75b5f0f40158e5c09f21c6ae1a648 與 skin.pl a20135286747afed155775df03dd0ad350cc9409。保留所有原版製作、原作、商品 icon、logo/job、追加 icon、地圖人物、音樂及背景作者與歷史 URL；footer 固定入口不受 shop/session 影響，與原 staff guest 可閱及不得移除/淡化連結的要求一致。案內人使用已核准的 GPT kaoguide.png，缺圖仍有文字。外鏈僅使用來源固定 URL，不傳 query/密碼、noopener noreferrer/no-referrer，沒有外部請求或音樂自動播放；不宣稱連結現仍有效或第三方原素材授權。另標明本移植使用 GPT 替代圖片，原版名錄仍保留。無新增後端路由或交易。新增靜態契約測試，完整 CI 待核證。

## F32 — 原版風景日期與 spacer 還原

實讀 custom/inc-town.cgi d579a5bec7ae71706ba8161790d2760033fd2f93、custom/inc-hometown.cgi 0c05ed554306830c78262e7f7ce71ee49fd6e671、plug/time.cgi e164091d4dc6de084bb4770e0b9b4bf6005d9f3f。留言板 mtime=0 依原版 --/--；有效可信 mtime 和 world.nowSeconds／DTO nowSeconds 按 UTC+9、嚴格 >NOW_TIME-12h 或同 JST 日顯示 HH:mm，其他 MM/dd；缺可信時鐘不猜、不讀 Date.now()。恢復源 $space/$vspace 寬度、左右道路對齊、叛亂兩個人物垂直排列、原版留言板時間文字。角色、時間、發展、權限仍由 B/D projection，F 不生成事件；DTO nowSeconds 為後續 D 接線提案。新增受控回歸，完整 CI／實際地圖 HTTP/Chromium 待核證。

## F33 — 正式入庫的領主邸陰影接線（純視覺）

實讀新版 ZIP town.html 的 map-shadow-host CSS（240×80 sprite＋8px、height80、left/bottom0、isolation、pointer-events:none）。本機逐 SHA256 核對原 manifest consul.png ff0f5a0cb4d8df20fb33ab79fcacb350d913ffabd2b9c22bc5843c1ef2676bd4、consul2.png ba50fd21dcffb3edd840442f9c1208cda2fe8061af76a417302d21a1d673c447 與 F30 shadow 4ba68509ede53b6dc3a9e148cd451a4b5521cf694bd10d9eb3aa5078006af756 三者與新版 ZIP 完全相符。僅配對已提交的領主邸原正常/叛亂圖片；圖載入成功才啟用陰影，缺圖仍保留 F29 文字備援；不在舊 arena/army/guild/market/request/library 造配對。D 原版投影決定 consul/consul2，瀏覽器不判斷叛亂、不擴大操作權限。新增受控回歸；真 HTTP/Chromium 與完整 CI 待核證。

## F34 — B 郵局來源投影前端候選（唯讀、未接正式交易）

實讀 B 2c5afad original-r4-postal-views.mjs 8fd9dd30d06a35639bdad2e610e315b438b119a0 及原版 letter.cgi 85f616d09a3bf5a76e36169152eff4245e626565、inc-letter.cgi 89a5f523c47d9a4c6659a91ebf310dfac662af07、inc-letter-form.cgi 7293ab673685b0fa9545f43fb2924fb84ebebc9a。保留收信/寄信/寫信、原排序、未讀、完整標題與內容 inline（不造 detail route）、peer/town、48h/5 封來源資訊、刪除 checkbox、回信、寫信原 select/text 欄與確認/重編輯；所有未接操作 disabled，無 native form submit 或發明 endpoint。只接受 D 後續提供的 state.postalView DTO，缺/不合法則停用並清空；D 必須在 ACL 及原 read command 成功發布後才回 pre-read inbox，F 不自行判斷身分、改已讀或刪通知。此欄名是提案，非正式 API；未接郵局交易、未開真 HTTP/browser。原文內容全部 textContent，禁止 raw HTML。受控測試待完整 CI。

## F35 — C91 歷史住宅 reform=0 單格缺圖降級

實讀 C91 #7284618725、B 2c5afad original-r4-shared-house.mjs / original-r4-shared-house-views.mjs 與原版 pinned hometown 契約：reader 容許 reform 0/a，建造寫 a；歷史 built 0 投影 house20.png，但核對 F34 manifest 無該圖。僅容許精確來源路徑 map/house20.png，以 128px 原住宅格及持續可見原名稱備援，不請求不存在的圖片、不替換為 a/b、不拒絕全張地圖；保留原 owner/detail link 且未接 route 仍 disabled；不改歷史存檔、不認定合法玩家可自然產生該值。F28–35 DOM 受控測試 7/7（V8 mock harness，非 Node/Chromium/正式驗收）。F30 raw 46459818982/job141992633430 actual 5876867319e182da57f197a15e46680abff7fc33/tree97ceb8c08749bf1fc56767cc891b11cf13d01732 JS1547/1547；F31 raw 46460179188/job141993937345 actual a35f4e5904778d110cf6b171fa7d520d044ee292/treebdc15779ca4af6c28d1bc35b4641690dc01327c5 JS1549/1549；兩者 D80 merge、Perl2829/2829、fail/skip/cancel/todo 0。F32–34 查時原始 log 尚不可讀，待核證。308 raster 不改。

## F36 — 原版郵局 NewLform 收件者欄組

實讀 B 2c5afad original-r4-postal-views.mjs 及 pinned-inc-letter-form.cgi 7293ab673685b0fa9545f43fb2924fb84ebebc9a NewLform：原 OtherDir 順序，每欄 int(N/2+0.5) 至少1，兩欄表格，標題/內容各跨兩欄，滿額刪寄件提示。依 B recipientColumns/column 驗證精確欄組、來源順序、唯一街道代碼及固定 form/check 欄位；不自行選收件人、不改文字長度判定或寄信規則、不造請求；所有操作仍 disabled。保留 40/60 input size，source preview 原文不變。新增 F36 受控回歸，F34–36 郵局 DOM V8 4/4，非 Node/真 HTTP/browser/正式驗收。D postalView publication/ACL/正式操作契約未到，不擴權。無圖片或後端修改。

## F37 — D80 帳號入口候選（獨立於 ID1）

實讀 D80 exact 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08 r4-account-http.mjs / r4-account-world-publisher.mjs / registration command / D80 actual process test，及原版 index.cgi 508b5cc、sindex.html 1234593、custom/inc-new.cgi b58cb54、inc-menu.cgi 53e8e64：新增 account-entry.html/js 與 client 固定 D80 status/commerce/register/login/logout，原名稱/密碼、店名/頭像/確認欄與登出；不把舊 dev:local 當帳號權威。只用同源 HttpOnly session，不保存原版明文 cookie，不把 token/ID 傳入 body，不以零元工具代替登記。確認成功後重新讀取，5xx/壞 envelope/連線錯誤一律未知且不重送；拒絕與未知均需手動重新讀取才解鎖，伺服器決定 ACL/版本。正式名額/隨機頭像預選未有 DTO，不自造；1..25 explicit approved manifest icons。僅顯示真 commerce 的店主/店名/資金/時間；完整 shop UI 不冒充已接。D80 尚不提供靜態頁/asset route，D 待選擇性收錄 serving；不更改舊 UI、伺服器、規則或存檔。F37 V8 受控 4/4（非 Node 真 HTTP/Chromium，完整 CI 待）。F33 原始 CI 46460696669/job141995792231 actual 03ffe16e2925bccd24c8f6e01f8a2803d7c699f3/tree8f8389ff25ce683d76826a1c50c5610cddb080c5 D80 merge JS1551/1551 Perl2829/2829、0 fail/skip/cancel/todo。

## F38 — 原版手續 repass 接 D80 既有密碼更新端點

實讀 D80 pinned/core-other.cgi 2463a62fb4cac2364a7c8c7f8f0823d619396157（pw1/pw2 兩欄 size/max12）、original-r4-account-password-command.mjs 6c3511c、publisher changePassword：只在真 commerce session 與 revision 下送 D80 /api/account/password 的 expectedRevision/password/confirmation，成功後 server 清除 session cookie，重讀後回登入；不送舊密碼、owner ID、token，不自行校驗原版密碼規則。清除三表單密碼欄，未知操作提示跨手動讀取仍保留，避免把 GET 當成特定 mutation 成功。其餘手續（評語、改頭像、改名、再出發、閉店）未有 D80 正式 HTTP 不發明。不改既有 ID1 或後端。F37–38 V8 5/5、browser JS 語法解析通過；實際帳號 UI serving/Chromium/完整 CI 待。F38 不變更任何 raster。

## F39 — stable account 掃除介面候選
實讀 D83 `101ee4e757ea5116e4947dcf54257ed53cea18ff` 的 r4-account-http.mjs、publisher、original-r4-sweep.mjs 與 frozen core-sweep.cgi（720d950c288c44b2ac664193a7c9e96c5a2b18d0）。採用真 sweep DTO garbageKg/estimatedHours/availableHours/canSweep/options，原版 preset 與自訂時數，POST /api/account/sweep 僅 expectedRevision/requestedHours，沿用單次提交、unknown/recovery/拒絕；不自行清掃或裁切。修復 F38 將絕對 shop.time 誤作可用行動時間；改顯示 source sweep.availableHours（整小時），無 DTO 不顯示假數字。提交成功顯示真 receipt effectiveHours/timeSpentSeconds，重新讀取；未改原版規則、ID1 flow、後端、素材。受控 V8 3/3（非真 HTTP/browser），完整 CI 待證。D83 靜態同源 serving 仍待 D。市場／USE／丟棄／展示架／倉庫／收支及 B 畫面未在本切片宣告完成。

## F40 — stable account 市場及 USE 接線（候選）
D83 實讀 r4-account-http/publisher/standard-street-module、dev-local-account sourcePaths、original-r4-buy-form、core-shop-m/core-item-form。實際市場 offer 保留來源順序、shelf、price、marketStock/owned/canBuy，零庫存不列假商品；D83 帳號程序未供原版 buy form sourcePaths，故無 form 時僅原版自訂數量欄，不另造數量 preset、分頁或預檢公式。來源 USE offer 保留 canUse、maxUseCount、單次旗標、費用/時間，#79/0–4 用 /gift，#63/0–7、#13/0–1 用 /use；不送 ID/世界/RNG、不擴大後端能力。真 receipt 綁定 item/use/price，另核對目前 ownerId，未知不重送，成功重新讀取。原版 USE 完整材料、說明、預設數量仍待 DTO 接線；無 D83 正式靜態 serving。受控 V8 4/4、syntax parse，CI 待證，非真 HTTP/Chromium。未改素材、規則、舊 ID1 或後端。

## F41 — stable account 倉庫、丟棄／解雇、展示架及收支候選
D83 readOwnerCommerce 的 warehouse/storage/rows、discardOffers、showcase rows＋shop prices、balance 明確投影；讀 frozen core-stock、core-inc-item-throw、core-inc-sc、core-inc-info、core-item-detail、sc-s 與 upstream `inc-item-show.cgi` blob 040665122724efadf530bd935ac448c680ec44bd。商品名稱唯一來源為原版 ITEM DSL blob 7a18185e98b32aee82ca1ce30d6f3c395157dbcb，79 ID 靜態名稱（非庫存或價格權威）。保管／販賣分開、垃圾封鎖、真 stock/limit/EXP/銷售/相場、丟棄／解雇原版 preset 自訂、展示架百分比50–120及自訂價/停止陳列；僅傳 revision＋D83 body，不在前端計算交易。收支只呈現 D balance 有的維持費、稅、爵位、職業等，不捏造本期收入/支出、排行、點數。原版倉庫分類按鈕、商品詳細頁、完整圖層/稅圖、正式端點靜態 serving 仍待；受控 V8 5/5（source pin 由 connector metadata，另1案 Node crypto 待 CI），syntax parse，非真 HTTP/browser。未改 D/B/A/C、原規則或308素材。


### F42 — B 矮人宅急便來源畫面候選
- 依 B `2c5afad2ae00909502f64f3b2361dab13cba2041` 的 `original-r4-dwarf-views.mjs`、來源差分測試及其 DTO：收件/寄件清單、到期標籤、四種狀態圖片、可選收取/拒收/刪除列、寄送表單、確認與滿額拒絕。保留順序、數量/貨款來源；不在前端計價或推導權威。
- `dwarfView` 未提供或不合法時禁用選單與店內宅配入口；表單唯讀且不建立原生 form/action、沒有交易送出。D 尚未接正式授權 DTO/路由，不能宣稱整合完成。
- 既有四張 dwfsign 原圖直接使用；未新增或改寫素材。受控 V8 DOM 3/3、語法檢查；Node/Perl CI 與真實瀏覽器待證。


### F43 — B 教會、共用倉庫與住宅來源畫面候選
- B `2c5afad2ae00909502f64f3b2361dab13cba2041` 的 `original-r4-shared-house-views.mjs`：教會介紹、夫婦名錄（原始順位缺口、點數、狀態、保管物品）、求婚、建築、會員共用倉庫與動作表單。費用、資金、上限由來源投影提供，不在前端推導；會員欄位與不合法 DTO 拒絕。
- `houseView` 是提案 envelope；住宅地教會入口僅於合法 church DTO 開放，其他房屋/空地連結及表單保持禁用，不發出請求；不宣稱授權讀取、建築、結婚或離婚交易已整合。
- 沿用已入庫素材；受控 V8 DOM 3/3、語法檢查，Node/Perl CI 與真實瀏覽器待證。

## F44 — D85–D90 正式帳號精確時間及真 HTTP 測試候選
實讀 D90 b8258364339eda3982dae366573480f7486f9c68 的 account static allowlist、dev-local-account、publisher、original-r4-settlement-menu 及 D85 real process test。消費 ownerClock source/remaining/display/label，核對 nowSeconds-shop.time 與來源72h cap/負時間等待；以來源 label 顯示、不使用瀏覽器時鐘，舊 D 無 clock 時保留 sweep.availableHours 的整時回退。新增實際同源 HTTP 測試：直接讀 served F JS，以真 client register/login/gift/discard/正價 buy/stale CAS/logout，僅在無 D85 static authority 的歷史 checkout 明示 skip；本窗未執行真 process，不冒充通過。V8 時間受控1/1、語法通過；CI 待證。F39 raw job142024205422 JS1568/1568、F41 raw job142027933513 JS1578/1578，Perl皆2829/2829，0 fail/skip；均 D84 merge checkout。F40/F42 查時仍執行，F43 未見 run。未改後端、素材、規則。

## F45 — stable account 倉庫分類／來源商品詳情與 USE 材料
D90 原版 warehouse rows/types 與 marketItems、standard-street-module 的 materials/materialRoutes/proficiency/maxUseCountReason。十類僅過濾販售倉庫、不動保管倉庫；有持有才顯示原版商品詳情，以匹配 itemId/count/storage 的來源 marketItems 顯示標準價、維持費、相場、上下價及警告。無完整79列 DTO 不捏造詳情。USE 保留每次材料需求/持有/不足、熟練度與限制理由，不推導配方或擴權。D85 靜態白名單仍只含 logo/頭像，未請求未允許的供需 GIF 或商品圖。受控 V8 3/3、語法通過，非真 DOM/HTTP；CI 待核證。

## F46 — F42 原始 CI 紅燈修正
F42 run46470571347/job142030979505 actual 0d00077，JS1579/1581，兩失敗 f14-shop-c-fixtures / local-original-ui-layout 仍限定2個 hotspot；Perl未執行。原版 C scene 既有矮人宅急便圖層與 B 已審閱 dwarfView 支援合法第三入口，故更新兩測試為精確 dwarf/stock/sweep 順序、原始 disabled，保留幾何、其他入口禁止、無交易副作用等全部原斷言；另新增實際 syncSourceDwarf 有效/缺失/不合法/清除四態測試，受控 F42+F46 4/4。無放寬交易/後端/素材。F40 raw run46469017389/job142025488053 JS1571/1572、0 fail、1 skip P4 牛隻自然死亡未命中，Perl2829/2829；D84 merge。F42 修正版完整 CI 待證，不掩蓋歷史紅燈。

## F47 — B 委託所來源畫面候選
實讀 B 2c5afad2ae00909502f64f3b2361dab13cba2041 original-r4-request-board-views.mjs。清單保留商品/資金、來源價、委託者、狀態、期限及 raw mode owner thank link；詳細頁保留撤回／達成與已達成區分；新委託三原版交換／販賣／收購表單、容量1、48h、真來源稅率、單價及數量欄位。requestView 是提案 envelope；合法 list 才開風景 req 導覽，所有非正式切換及寫入仍 disabled、無原生 form/action、無自行計價。受控 V8 DOM 3/3，語法通過，Node/Perl CI待核證；不改原規則、後端、素材。

## F48 — B 領主邸公開財政／軍事與政務來源畫面候選
實讀 B 2c5afad2ae00909502f64f3b2361dab13cba2041 original-r4-lord-views.mjs、original-r4-lord-guard.mjs、pinned-lord-public.cgi 與 core-detail GetRankMessage。保留真領主/NPC、稱號/評語、人口/政策/資金/稅/開拓/治安、免倍稅店、護衛軍/叛軍及首領；原 b/r/t.gif 依 source filled/empty、mobile 顯示（僅無效負 spacer 不畫），既有 kaobal 原圖加精確白名單。政務 quote 與六種原表單模式按 B 允許欄位呈現，所有操作 disabled，無自造金額/軍力、無 HTTP/原生 form。lordView 是提案 envelope，合法公開 projection 才開風景領主邸導覽。受控 V8 DOM 3/3、語法通過；完整 CI/真 HTTP 待證。未改素材及後端。

## F49 — D92 正式帳號時鐘強制契約一致化
收尾實讀 D92 d5649e3838f516fbbdb105bb09ef9c8fc8aa8436 / 4a0b2ffad2373891eeb04189f1a252e12352d984 的 F39 selective integration、D92 真 HTTP 測試及強制 D85 clock。F44 舊 D80 相容回退與 D92 強制 contract 衝突，故移除回退：OWNER_COMMERCE 必須同時具有真 nowSeconds、shop.time、source ownerClock 且 remaining/display 一致才可登入經營 UI；缺失/偽造/錯值拒絕整包，不僅隱藏時間。保留 source 欄及精確 label，掃除可用整時另標示。F37/39/40/41/44/45 fixtures 升級為 D85 真形狀（無改原斷言交易權威）；舊 D84 server 不再作正式帳號 UI 相容目標。D92 自有舊 fixtures 缺 nowSeconds，合併時需保留本版修正與 D92 額外測試；不修改 D 分支、不自行合併。受控 V8 21/21（含先前回歸、未執行 Node crypto/真 HTTP），完整 CI待證。無素材、後端、玩法修改。

## F50 — D92 真 HTTP 掃除測試來源修正及 D93 測試保留
D94 exact 4f07d6c24a69e5fbb9ad09c9fa1c9bdb22bc7b08 / 7b3a5592a8c7d3b9cad1925f043a326927a8545e；D92 full 46475962250/job142050075244 JS1520/1521，focused job142050032384 24/25；D93 full46476686422/job142052636553 JS1531/1532，focused job142052588310 35/36；D94 focused job142053549844 36/37。全為 D92 test line243 canSweep false，D93 市場/USE/倉庫/陳列實際 HTTP test 在後三份 logs 通過；full 未達 Perl。F43–49 exact workflow runs 皆0。來源 pin ITEM 7a18185e98b32aee82ca1ce30d6f3c395157dbcb：登記5禮物卷，#79/0 消耗2，丟棄5裁至3、price10000*3/5=6000，未達 sweep 10000。合法取得 #9/#12 地圖各1、各標準價10000，再丟棄各1達10000。新增 F50 真 HTTP 測試保留 D92 gift、超量裁切、正向掃除、1320秒回執、stale CAS、登出斷言，增加裁切與門檻反例、真原始 DTO 垃圾/時鐘；D93 整段保留。F 歷史 base 無 D85 static handler 時明示 skip，D 正式整合不得 skip；F50 本身未重跑真 process。F49 clock/F45 UI 不被舊 D client 覆蓋，不改 runtime、規則或素材。D 選擇性收錄時替換 D92 fixture（不要重複計數 D93），保留 D85/D94 其他測試。新 CI 待證。

## F51 — 原版進貨表單存在時的 fail-closed 契約
實讀 D94 original-r4-buy-form.mjs、standard-street-module quoteMarketOffer、dev-local-account sourcePaths；正式帳號尚未提供 originalBuyFormSource，D94 缺 form 時仍保留既有自訂數量契約。F 原有 marketView 將不合法的已提供 form 與缺欄位混同，會錯誤退回可進貨自訂欄。現在核對 r4-frozen-buy-form.v1、可用旗標、來源理由、遞增唯一正整數選項及市場存量；保留來源標籤與順序，不自行產生 preset/計價。不合法 form 只停用受影響列、不送買入；明示重新讀取；合法拒絕仍停用、真正缺 form 維持 D94 bounded custom。新增 client/renderCommerce regression。V8 controlled adapter 8 checks passed；完整 Node/HTTP/Chromium 待核證。D 待啟用同一 source form pins，F 不修改後端。

## F52 — B 傭兵所來源候選
實讀 B 2c5afad2ae00909502f64f3b2361dab13cba2041 original-r4-army-view.mjs、original-r4-army-conflict.mjs、原版 army.cgi ed89b1213ec236eb224dac048314be4073c30566。armyView={facility,conflict?} 為提案 envelope；保留爵位經驗、最大兵力、實際兵力、狀態、來源單價、招募/解雇可用旗標與原順序數量選項；可選 conflict 來源才顯示蜂起、加勢、護衛協力已核對資格的表單，全 disabled、無 native form/HTTP。原版爵位稱號及 hire 最大標籤（headroom/affordable 分別）尚未由 B DTO 提供，不猜；B facility 僅受控 ID1 independent，非正式帳號授權。沿用已入庫 kaoarmy 與原風景 army 路徑，未加圖或錯配陰影。V8 DOM 2/2、移除既有 import 的語法解析通過；真 HTTP/browser、Node/Perl CI 待證。


## F53 — B 公會大廳來源畫面候選及 D95/C106 回證
實讀 B original-r4-guild-hall-view.mjs 97097d5c128485ab05db6c639583be9043242f5b、gd.cgi 8eea04ea3109a3751186c505e70561dec099c1ff；guildView={hall} 提案，保留 list/headquarters/forming、原順序/rank、赤字、支配、攻防來源 bar、收支、折扣/會費、會員與原文；內部 repairNeededCodes 不傳入 renderer，不觸發修復、無 raw URL/HTML；負 bar 不設非法寬度，來源值仍文字；對抗戰保留來源秒數（未取得原格式 label），source 分頁、詳細/HP/所有操作 disabled；公會徽章/完整指令尚缺契約，不猜。沿用已入庫四張 guild 圖及 b/t.gif。V8 DOM 2/2、移除既有 import 語法解析通過，非 HTTP/Chromium。D95 raw 46693286665/job142806262526 stable-source 37/37、0 fail/skip；C106 raw 46693869083/job142808362646 exact D95 2/2 + F50 test intake 2/2 零 fail/skip，真 HTTP，非 F52/53 renderer。D95 已獨立修正 #9/#14，F50 #9/#12 另證；整合保留 D95 原測試、D93、D85/D94 其他項，不重複計數。F51 client/renderCommerce 2/2 V8 執行通過。308 raster 尚未修改；F29 delta ZIP 未取得。
## F54 — A49 正式帳號完整收支來源投影候選
實讀 A49 8702e90a245783b3c8618add40f9217e199e57cb original-r4-balance-view.mjs 1c742e34db24f3726e127823531133de7dcabdd0、原 inc-info.cgi d365aa83da571ce3029589f4c547d0940310e6f3、A49 oracle。account commerce.balance 新接受 r4-frozen-inc-info-owner.v1；綁 shopId/店主/店名/資金及同包必備 ownerClock、垃圾值（有來源時），保留原始 rank/point/本前期銷售、支付、稅、決算會費估計與 mobile 差異，無另算費用或稅/點數。人氣與垃圾只顯示來源數值，原 GetRankMessage/GetCleanMessage label 尚缺；不猜。原 independent DTO 不變，缺欄位不造收入或支出；錯誤 owner 投影拒絕該區。D98 CLI 仍舊 projection，這是選擇性接線候選非正式供應。受控 V8 adapter/renderer 2/2。D95 raw 142806331002 JS1532/1533 skip1 fail0 Perl2829/2829；C108 raw142814694093 D3/3 B40/40 F4/4 intake2/2 0 fail/skip；D98 raw142815758527 stable39/39，offline raw142815758406 D96 PRIVATE_REAL_DIRECTORY_REQUIRED 0/1，交 D 修正不繞過。

## F55 — A49 正式帳號完整展示架來源契約候選
實讀 A49 original-r4-showcase-view.mjs、原 inc-sc.cgi 2e328443f3f83bd862f56a540e1357b31917651d、A49 oracle。新 owner source r4-frozen-inc-sc-owner.v1 綁 shopId、架數、零基 shelf、item、價，驗證有庫存的原版 1基 itemLink、售罄仍 removeLink、空架無 remove。原 independent DTO 不變。完整欄位售價/標準價/販售稅與稅率/庫存/本前期銷售；有來源 itemLink 且對應 marketItems 才展開唯讀細節，缺資料不造連結。停止陳列沿用正式 CAS 既有 POST，不用原 CGI link 或傳 owner ID；不自行計算稅。原 mobile flag 保留，呈現為同一安全表格，未宣稱原 mobile skin 完成。V8 client/renderer 2/2，真 D 尚未供應 A49 owner projection。未改原版/後端/素材。

## F56 — F 分支獨立 CI 與 D98 真靜態供應候選
重新查 PR28 mergeable=false / merge_commit_sha=null，branch runs 最後 F42 46470571347 failure；F43+ 無 exact/branch runs。既有 verify-modernization.yml pull_request + 單一 baseline push trigger 不變，不自行 merge/rebase D 或改弱測試。新增 F 專用 push workflow，exact F 全 Node + audit、獨立原 Perl baseline；第三 job pin D98 adf5f439721d207ae7e48415521120ac7de3fadd/tree1a80df56fbf75ff0d1566ec37e5db229e3b34cfa，CI 暫存 checkout 僅 copy F 4個靜態文字檔、核對其他 D tracked bytes 不變、logo+25頭像 bytes 相同，非提交/合併 D。保留 F44/F50 真 HTTP 3/3 零 skip 必要斷言，依 C104 已核證 Chromium 流程改為真正由 D98 static handler 供應 exact F renderer/client，新增 F45 十分類真 DOM 與核對所有批准頭像 GET/HEAD、未批准 manifest/item/map 404。F54/55 A49 owner projection 仍無 D98 正式 DTO，明示非已接。CI 未執行，V8 僅語法解析；禁止以本 commit 宣稱綠燈。A49 raw46794736728/job143165911619 JS1621/1621 Perl2778/2778 零 fail/skip，兩個 A49 oracle 皆通過；非 F live integration。

## F57/F58 — B 公會詳細及競技場公開來源候選
B exact 6e237fb9253e742cb463680c7a094c352cb0b135。F57 實讀 original-r4-guild-detail-view.mjs 3a966100cc7e509df38242669376782a55fff093、gd-o.cgi f3ef00c7c518f9c59d571867303674673db7b889、B oracle；guildView={detail} 與 {hall} 互斥，來源跨街團長名稱、軍師、活動/入團條件、原街順位缺口/箭頭、會員陳列順序含重複、創業/評語及頁碼。HP/shop-b 與換頁只呈現 disabled，無 native link/私有檔案讀取；原職業數值/爵位經驗顯示，無完整稱號/徽章/個別架圖契約不猜。
F58 實讀 original-r4-dragon-public-view.mjs 8c2d7f84b17ec3b46ef5715909ca82f126ae4707、slime-l.cgi a1f615108e614196255097c03aff13ea0f09081f、inc-dragon-rd.cgi 9694f6c4d704382c56f66e3e9ecb09fc44a3c119 及 B oracle；arenaView={public} 提案，八 mode、兩組24場原順序、原始頁碼/頁控次數、來源表格欄位、status snapshot/weather、detail popup disabled、實況作不執行的原文 pre；原 HTML 待 D 結構化後再還原，不能直接 innerHTML。沿用已入庫 20 dragon、2 weather、slime2/6 及 guildprize；無新 sprite、無 RNG/賽程初始化/報名/育成/交易。僅合法 source DTO 才開地圖 slime 及競技場入口。V8 三項 DOM/shape 3/3，app import-stripped 語法通過；尚無正式 DTO/HTTP/browser。

## F59 — B 交流來源畫面（街道留言板／公會作戰室／私訊）
實讀 B exact 6e237fb9253e742cb463680c7a094c352cb0b135 original-r4-exchange-views.mjs cc595063c221d030fae37dcdef95625fbdd18b48、B oracle、原 tree/gd-bbs/wis source field contract。streetBoardView、wisView、互斥 guildView={board} 提案；來源主題/回覆順序、depth、分類、新標記、來源文章 typed text/break/link、回覆原 38/10x62/11分類、原 guild 50/180及 wis 60/72 欄/目標順序。全部 game navigation/form disabled，不掛 hidden 欄或 CGI action；來源 HTTP(S) 外鏈僅無 credentials 的保守 host 語法，noopener/noreferrer/no-referrer，用戶點擊才開；其他來源 link 保留文字。無 raw HTML、私有 host/address、發文/私訊/已讀/修復權威。source 分頁顯示、正式換頁尚待 D；V8 DOM 2/2、app import-stripped syntax；非正式 HTTP/Chromium。

## F60 — 原版交流頁順序與文章編號補核
實讀 B pinned-inc-treebbs-list.cgi be119c36717ea8dbc620444970029dd4f27b1d58、all bcc70d4e7e3ec88c3906622b0a481845fce96e10、view 5b76a9fed1ea370c8873ca7747580e8cf5266563、gd-bbs.cgi、wis.cgi。修復 F59 list 漏 No.、原六欄與 admin/name/樹符號、page controls 重複；msgview 原 article→related（selected No.）→reply；allread 只對同 DTO 內文章建立本地 hash anchor，非新 API。公會作戰室原 form→page→rows→page；私訊說明原欄組、既有案內圖。仍無 game mutation/native form；外鏈保守條件維持。F60 DOM3/3、F59回歸2/2，V8 非真 browser；未改玩法/後端/素材。


### F61 exact browser oracle correction
F56 run 46915364669 / browser job 143581748886 raw: actual D98 HTTP F44/F50 intake 3/3, fail 0, skip 0; real Chromium reached initial commerce after served-byte, registration and login checks, then exact clock text failed because the test carried C104's unprefixed label while F account-entry.js intentionally renders `行動時間：` before the source clock. Correct the test expectation to the full exact F label; no renderer, source clock, eligibility or transaction assertion weakened. Subsequent stages still require actual rerun; do not claim browser acceptance from this correction.

## F62 — Exact CI failure repairs (candidate)
F61 exact run46917556988 / tree be4e3303cdcc25eb9c7bdd5dcdde179031bc7993: Node job143589664733 1557/1562, fail2 skip3; Perl job143589665196 Files88 Tests2799 FAIL, B-28 virtual loader exit2 after 20 assertions. Both hit scalar open under restricted @INC. Preload core PerlIO::scalar before isolation; preserve real require, cache, exact bodies, unknown-path rejection and every existing assertion. Local Perl 5.40.1 minimal scalar-open smoke passes with preload (also without it; runner failure not reproduced locally). Registration test imports exact D corrected oracle blob 2161a1c11f750ace98ad55cd1a1f2ee014c18f25 from c0fc6626e92bb6b2c329cd245e5066722bb79b48; F and D new.cgi/inc-func.cgi/registration state/wrapper blobs match. Original runtime moneystock=0 is not in 32 persisted fields; assert it independently and compare all remaining keys. No runtime changes. F61 actual D98 HTTP job143589665270 3/3 zero fail/skip; Chromium completes ACTUAL_COMMERCE_HTTP rev10/posts10/positivePrice14851/shelves2; artifact15627802231. A49 live remains false, formal player acceptance false. New exact CI pending; no claims of full green. No workflow/skip or frozen source changes.

## F63 — A49 mobile owner showcase source presentation
Frozen inc-sc.cgi 2e328443f3f83bd862f56a540e1357b31917651d and locale a512f6887cee214e66828769a382ad2b18bcd5b3: mobile has no desktop header, per-cell labels 售價:/標準:/稅額:/庫存:/本售:/昨售:, original 下架; source mobile flag preserved, empty shelf retains blank cells, sold-out retains zero stock/removal, existing detail gating and zero-based CAS unchanged. Desktop and independent fallback unchanged. A49 DTO lacks item scale/standalone maintenance amount; do not invent units, costs, assets or live authority. New F55 companion test exercises adapter + actual table renderer, 6 isolated V8 renderer checks passed, not full Node/Chromium. D101 still has no live A49 owner showcase source intake established. F56–F60 raw exact Node respectively 1549/1554,1552/1557,1554/1559,1557/1562 (each 2 fail/3 skip), Perl each Files88 Tests2799 FAIL same loader; real D98 HTTP each 3/3, browser pre-F61 failed. F61 green browser does not clear Node/Perl. F62 repair CI pending.

## F64 — B headquarters source command preview
Read B 9600a1fa0dac9f64388117aeb81d7fb9efd9f574 original-r4-guild-command-forms.mjs and original inc-gd source da98ed860da73f6e4d8853d9dd3971e4c016ed0f, zh_TW locale a512f6887cee214e66828769a382ad2b18bcd5b3. Optional guildView.commands only in headquarters, validates source fund options/reasons, break target order and 10800 seconds, force null/role-limited 1/4 treasury, literal text. Source translations, six controls disabled, no submit, CGI action or hidden credentials, no invented authority; absent/malformed data hides forms and preserves fallback. B command DTO has no authenticated owner ID; D must establish same-session headquarters context before live use. Unit tests added; isolated V8 6 checks, not full Node/Chromium or player acceptance. No frozen source/asset/runtime mutation.

## F65 — Preserve existing F53 extraction boundary
F64 self-review identified that existing F53 test extracts sourceGuildModel through syncSourceGuild; placing the new helper before that boundary would cause a ReferenceError for headquarters. Move declarations inside the existing extraction interval (function hoisting preserves runtime behavior) and align only the new F64 test start. Existing F53 file untouched. Executed complete F53 and F64 synchronous test bodies in V8 with local strict/deep equality and DOM stubs; 4 tests passed. This is not Node test runner/Chromium evidence. No CI, rules, auth or asset changes.

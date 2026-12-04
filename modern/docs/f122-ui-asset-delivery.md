# F122 正式 UI／素材交付清冊（起始切片）

基準 F121 30b4abedb615c06cee46fa6a0d77dd646e46c08e / 4a111aaf9fc1a6ed92adfda0d81e4bb9c92e5727。設計紀錄 PR28 comment 7259259868：ZIP 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0，65 HTML、64 coverage、12 screenshots。原 ZIP 未取得，不能重建 64 筆原始 coverage。下表僅依已入庫 index.html/app.js/style.css、正式 account-entry HTML/JS、manifest 與已知歷史設計紀錄分列；非 coverage 全數、非完成率。保留 f116 九層清冊。

| 原版/已知設計領域 | 早期 UI | 正式入口 F122 候選 | 正式資料/操作 | 素材引用/核證 | 缺口 |
|---|---|---|---|---|---|
| 首頁、登入、登記 | street-home | 原正式表單、五分類 | 既有 account client | logo 既有 | 完整首頁構圖與設計截圖待補 |
| 自店/店內 | C scene | 復用場景 geometry、店家資訊 | 真 shop/showcase；倉庫及新聞熱區既有入口 | C 背景/櫃檯/固定裝飾店員/信箱/報紙、展示商品、金幣；native CI 待 | 動態顧客、垃圾、矮人、未讀、商品熱區細節、完整頁面分離待 |
| 倉庫/商品/USE/展示架/掃除/收支/手續 | stock/item/use/shop/sweep/balance | 既有正式區塊及導航 | 既有受限 API | 逐項圖片及頁面待 | 完整商品詳細、相場、正常經營其餘功能 |
| 市場/商店街/宮殿 | market、候選設施 | 已有正式按鈕及導航 | 既有正式唯讀與受限交易 | 分類圖既有；逐商品/宮殿圖待 | 多店交易、相場獨立頁、使命寫入 |
| 新聞/圖書館/風景 | library/town | 新聞圖書館既有，風景未接 | 既有新聞/圖書館 | 圖書館員既有；地圖未接 | 風景及圖像 |
| 領主邸/公會/競技場/傭兵所/住宅地/教會 | 早期候選 | 領主、傭兵唯讀及導航 | 現行正式權威，非寫入 | 既有領主/傭兵圖；其餘待 | B/D 正式依賴 |
| 郵局/宅配/留言板/私訊 | 早期候選 | 未開放，導航禁用 | 未接 | 入庫不等於展示 | B/D/E committed common.box 等 |
| 主帳號/多街 | 無正式整合 | 未接 | E/D | 待 | E 平台權威 |

## 素材服務
manifest.assets 308 筆、mapArtDelta.assets 10 筆已在主清冊內，不另加總。改由固定入庫 manifest 精確 allowlist，啟動核對 SHA256、PNG/GIF signature/dimensions；只 GET/HEAD、原有 host/origin/loopback/CSP/精確 URL 不變。不開放 manifest 本身、任意資料或 query。先前 74 張為 P 的靜態白名單盤點，不等於畫面顯示。全部 308 張 native GET/HEAD/bytes/hash/MIME 新斷言待 GitHub Actions；未宣稱實際核證或全部渲染。C scene 僅由 native root capability header 啟用，D98 歷史配對維持舊窄白名單，不試探未提供的圖片。固定裝飾店員非玩家/NPC 權威；金幣只依正式 shop.money 及早期 sourceSceneProps 公式；商品只採正式 stock-positive showcase，無假角色/交易。正式場景可見與 decode、倉庫熱區測試待原始結果。

F122 仍保留原正式區塊的可見性及所有既有操作；五分類導覽先接既有區塊/讀取按鈕，不冒稱完成逐頁分離。完整共用頁面架構、回返/焦點細節、桌面/手機截圖、精確 ZIP 視覺差分待下一切片。沒有變更 GameCore、交易、時間、權限、保存、遷移簽章或 E 平台。未取得原始 ZIP 的頁面未知項目不補造。真玩家驗收與必要整合分列。

## F122.1 商品正式引用與視覺證據施工
依實際 DTO itemId（1–79）在進貨、物品使用、倉庫、展示架接商品專屬圖，保留原繁中名稱、表單與提交權威；圖片是裝飾，不由顯示名稱重編 ID。native root capability 啟用時才載圖，歷史 D98 不新增未提供資源請求。倉庫分類重繪與 refresh 重建，既有 F45 受控 renderer 不需要新外部依賴。
原 native Chromium 合法登記、取得禮物卷、陳列、下架流程新增場景/倉庫/展示架 #79 實際 decode、下架場景清除、正式圖片 4xx/5xx 拒絕斷言，保留原 POST/版本/保存/ACL 斷言。新增 1280×900 與 390×844 正式入口及店內場景 PNG artifacts（原三模式各自分名），只用測試帳號；未取得 CI 截圖或實際解碼結果前均為候選，不宣稱設計符合或手機驗收通過。F122 的逐頁分離仍待施工。

提交前靜態核對 strict client：舊 r4-frozen-inc-sc.v1 列無 stock 欄；場景由同 revision 已驗證 warehouse.rows count 補足，無已知庫存不顯示商品或冒稱空架。full owner shelf DTO 有 stock 則優先使用。未變更 strict DTO client。

## F122.2 原始 CI 修正
F122.1 native job144843826226 真 HTTP3/3、三模式各308張精確HTTP與 #79 場景/倉庫/展示架 decode、career1/1；Node144843826229 1717/1720，F51/F55/F63 三個受控 DOM fixture 缺 setAttribute，並非瀏覽器失敗。補 fixture 的 attributes/setAttribute 並新增真 ID 與空架不設 ID 斷言，所有原本交易、來源與拒絕斷言保持。新 exact CI 待證。F122 144842017708 Node1720/1720；F121 144837187904 負現金專項1/1。跨版拒絕未改。

## F123 原生玩家頁面分離候選
正式 account native owner：店內、倉庫及使用、展示架、掃除、收支、手續、市場、商店街、宮殿、新聞/近況、領主、傭兵所及共用圖書館依頁面分離；頂端固定返回店內/登出及位置。只改展示與導覽，不改現有 ID/API/表單/拒絕/交易；同一 owner refresh 保留核心頁面，登出/身分改變重設；外部頁面 refresh 清舊資料並回店內。歷史 D98 舊靜態配對保留 flat fallback；訪客首頁及登記尚待下一切片。Native Chromium 原流程改由真選單切換，加入頁面排他可見斷言、保留 API/revision/POST/資源與原功能測試。F81 真市場/USE 操作也改以選單導航。尚未取得新 CI，不代表已達既定全設計。

## F124 店內來源圖層及跨頁狀態候選
實讀 frozen core-inc-main.cgi DevelopImage（blob 5cd020011f6676ec4a8a202ab1bb28b90515ce8d）及 readOwnerCommerce：shop.garbage 即同 revision s.trush，strict client 僅選收已驗證非負安全整數 sceneGarbage；不以掃除 rounded kg 推算、unknown 不造0。垃圾袋原版 int(0.9+trush/1000000) cap6，復用早期 C 版圖層；熱區只進現有正式掃除頁，不提交。矮人 c-s11 裝飾採原早期設計，未接宅配保持 disabled，無動態客人。跨頁店名/資金/行動時間 status strip 與返回/登出在 header，資料來自同一已驗證 owner DTO，登出/失敗清除。原生瀏覽器按真 wire 核對袋數/解碼及 header 值/清除，另有受控 source formula 與 malformed/absent 測試。正值垃圾袋真流程是否命中待 CI；不宣稱完整 C scene、職業/頭像或宅配功能。無核心/entry/migration 改動。


## F125 候選：正式首頁區塊與店內商品熱區
實際下載並目視 F122.1 artifact15820613729、F123 artifact15840737956、F124 artifact15840719346，各12張（3模式×桌機/手機×entry/scene）。F122.1 店內混入圖書館；F123 排他 pane 已改善；F124 狀態列及矮人裝飾可見，但首頁橫幅仍占店內空間。原設計 ZIP 未取得，未宣稱逐像素相符。F125 native owner 隱藏訪客橫幅（保留 notice/refresh），訪客登入/登記分成有標題的區塊，非獨立登入/登記頁，仍待完整改版。復用 app.js sourceSceneItems/renderShopScene、frozen core-inc-main.cgi DevelopImage（5cd020011f6676ec4a8a202ab1bb28b90515ce8d）stock-positive 規則：只有同次有效 owner warehouse detail、非垃圾阻擋、正庫存、非保管且 itemLink 非明確 null 的商品可點；導往既有倉庫詳情並展開，不創造新商品資料/價格/API/交易，不新增權威。無明細維持純圖片。保留原生/歷史 intake 能力界線。新增真 Chromium 訪客區塊、店內橫幅隱藏、合法禮物卷點擊/回返/無 POST/revision 不變斷言；新CI待證。原有素材服務不變。


## F127：原有行情調查正式獨立入口（候選）
復用 F88–F90 已有正式 owner/public GET、strict client、原版 shop-c renderer、分類圖及供需圖，不重建計算。五分類交易直接行情調查按鈕（owner/guest）；native owner 排他 survey pane 與原 shop-a/shop-b 搜尋返回 streets，guest 復用既有公開區塊，歷史窄白名單仍維持 flat renderer。使用同一 revision 和 request sequence，登出/未知清除，不加 POST/假市價。Chromium 原 F89 owner/guest 原斷言保留到對應 pane，新增真商品連結返回、直接導覽、排他 pane、零 POST/revision 不變；CI 待證。F125.1 UI 和308圖片服務不改，不宣稱所有頁面完工。


## F129：平台訪客首頁與獨立主帳號登入/登記（候選）
新增固定 HTTPS 首頁、獨立 /platform/login、/platform/register、/platform/streets，復用真 E master/streets/select/reconcile/logout wire，僅 textContent 顯示真街 ID/registrationState、沒有假店名/店主 session/交易，未接新開店表單（缺可信當前 D revision 契約）。米色及深橄欖綠、手機表單、非既有 ZIP 逐像素對照；原 F 店內 UI、308 張素材服務不改。受控真 Chromium mobile/desktop 平台 screenshot 待 Actions 原始，非正式玩家驗收。原 ZIP 仍缺，不捏造64 coverage。

F129.1 主帳號表單無 JS 時提交 disabled，預設 POST 而非 GET；登入/登記 pattern 與 E 原始契約一致。新無 JS Chromium 斷言待核。


## F132 — native full item detail candidate
- Source-backed warehouse inline detail and scene hotspot preserved; explicit full detail pane reuses the validated same-revision product rows and frozen ITEM description. Separate native pane, back to warehouse, mobile 44px back button, clear on refresh/exit. Existing approved item raster reused, no new asset entries or fake data. Browser adds #79 source fields, image decode, 390px width, back/clear and revision/POST invariance; requests mobile item detail capture. Pending exact CI and actual screenshot review; original ZIP still unavailable.


## F134 — native warehouse / USE page separation (candidate)
- Preserve five primary categories; add explicit USE under self and warehouse navigation, with independent native pane, back action and mobile touch target. All existing source-backed options, inputs, item art and committed result rendering retained; no new capability, no simulated result, no changed POST. Legacy narrow capability remains flat. True Chromium adds navigation and state invariance assertions and retains all earlier actions; exact CI pending. Minimal layout selection, not original ZIP pixel verification.

## F135 — original browser red retained
F130 native three modes and career original evidence available; F132/F133/F134 native detail stage false !== true (no precise line in old log). Add exception stack output without dropping any existing browser assertions; keep item and warehouse/USE panes. F45 isolated renderer harness supplies the lookup dependency and additionally checks native full-detail action exact row identity, storage/filter/zero/denial. Actual new screenshot and browser success remain pending; no ZIP coverage change.

## F138 — F137 actual visual evidence
Downloaded artifact15876918796 (15 PNG) and 15875783936 (2 PNG), SHA256 and CRC verified; reviewed decoded contact sheets for all images. F137 exact Chromium three modes and HTTPS suite passed. 354x354 mobile item detail is legible, source gift data/raster and back button visible; platform mobile/desktop shows real selected street and committed binding with explicit game-entry not yet open. Scene still not full C owner/career layering; item action completeness and external pages pending, original design ZIP unavailable. This is controlled browser evidence, not full visual design acceptance or actual ordinary player platform entry.

## F139 — native full item operation continuity (candidate)
Add existing warehouse actions to the independent detail pane using the same factory, and direct links to the matching rendered USE/market row when present. Preserve prior return, exact accessible heading, source data/art, pending/unknown cleanup. Mobile 44px controls and wrapping, no new behavior or fake offers. Native browser asserts same shelf options, real detail #9 discard in two modes and #79 navigation without POST or revision change; default retains warehouse submission. New screenshot and exact CI pending. Placement is a minimal independent UI decision, not recovered original ZIP coverage.

## F140 — true committed owner portrait / original job art candidate
Reuse original 48x48 kao and 32x48 job GIF assets in shop information and balance pages from authenticated committed actor's reviewed identity keys. No guessed job/portrait, no static demo identity, no extra request or asset manifest change. Clear on logout/unknown; unknown/legacy data hide art. F81 controlled actual cow career and native register icon verify wire/art; no new claim of production ordinary clock or complete C-sprite mapping. New screenshot/CI pending.

## F143 — P visual-restoration correction: formal platform four-page composition (candidate)
P requires whole-page restoration, not perpetual widget additions to the old account layout. Original ZIP akimono-standard-050330-ui.zip SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0 still absent after current Project/Library search, mounted file check and exact F5 source comment 7259259868; that comment contains no attachment link. Request original archive (all HTML/CSS, coverage.json, screenshots, asset inventory and raster files). Do not invent missing visual evidence or 64-page coverage.
Actual source subset: checked-in style.css F7 lines 321–369 palette, F8 lines 373–383 street-home brand geometry, early index.html street-home, approved assets/manifest.json logo.gif 543×181 SHA256 29f48e398c7782f980b290727db7a1b637af55f28e713a4317e71fab834f02e0. Replace the separate minimal platform form layout with the common compact product frame, source palette and full logo-based homepage, dedicated login/register panels, and street selection/binding page, desktop/mobile responsive. Platform is a newer E flow; no claim of a one-to-one ZIP page. New fixed logo route verifies exact approved bytes/dimensions; CSP adds only self images. Existing E master/streets/select/reconcile/logout client unchanged; no fake street or account, no shop registration/session bridge, no new authority. No broad asset serving, no changed raw API routing, host/origin, TLS, CSRF, cookies or form security. Original test assertions retained; new actual logo SHA and rejection tests, mobile/desktop home/login/register/unbound plus existing committed-street screenshots requested. F143 original CI and actual screenshots pending; full design fidelity NOT accepted.

## F144 — recovered original design, formal whole-shop layout (candidate)
Original ZIP now physically obtained, SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0, CRC clean; 65 HTML, 64 coverage, 2 CSS, 12 screenshot PNG (1000×850), 275 inventory checked, 334 PNG/GIF decoded. Reopened exact main.html/main-empty.html/main-full.html, menu.html, theme.css, shop-c.css and actual main screenshot bcd9808035bf2558ad55bf0b2c589114441e20b130971a3308761d257e148d7c, empty c621ea75a95ac064555a26105260383ab9f96c26a46653c33fbf929209071fad, full e049dee39658fc4cf9130b78ab605950220dd7b36ee6f82293fce424b260f9a6. All 65 HTML parsed for title, sections, forms and raster references (not all individually fidelity-reviewed). Exact visual hierarchy: transparent beige page, compact header career/5 categories/second-line nav, shop-specific title, helper portrait and guide, 304×192 scene plus 29px mailbox margin beside 278px owner facts table, shelf table below, shop events below. F144 changes actual account-entry HTML/JS/CSS to match this overall composition; reuses single shelf rows DOM and exact controls in either shop/shelves page (no duplicated transaction buttons/authority); actual owner topic GET with same revision, owner, request-generation checks, no preview state. Real header career and portrait use F140 reviewed ownerArtwork; helper is static design text and true library link. Rank/popularity/garbage shown only when validated A49 owner DTO provides values; raw values explicitly labeled, no invented percentages; comment unavailable, no fake visitors, fixed eight shelves, preview time, demo character selector, simulated operations or source clock. Header status kept on other pages, native shop uses facts. Mobile stacks scene and table; table-local scroll, no page overflow. Existing D98 narrow-capability fallback kept. Existing native and F81 tests adapt exact job location, preserve actual asset and transaction assertions; add full-page desktop/mobile screenshot, geometry and actual topic row checks, no false visual completion. Need compare actual CI screenshots to originals including source field/visitor/clock/comment gaps. F143 platform adaptation is not a ZIP-matched page and remains provisional. Next priority index.html/new.html/menu exact whole-page street entrance and separate registration, then stock/item/use/market.


## F145 management handoff — E owns future upper-platform UI, F retains ingress/game assembly
Exact candidate, API/security/dependency and evidence handoff: [f145-e-platform-ui-handoff.md](f145-e-platform-ui-handoff.md). F143 unchanged; F144 game-only successor. No new platform visual scope, no deletion, no second authority. Independent platform design confirmation then E implementation, F exact mature intake. Game UI and other mature integration continue independently. Prior nine-layer/visual evidence remains.

## F146 — original street-internal index/new page restoration (candidate)
Actual ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0, CRC clean. Exact index.html SHA256 bedaf66f942b706083f421af67eec5ca03e16221496df843f6a3ffa8a8bde487, new.html f926c44498a3fa1c4bcfb5eaad9d3e7282d348053a69b2943483e30e4b27f258, theme.css b122a4563ae5d06b99302ad43b7cbd9d72a247796d0bfd806964a8e80a1d0964, screenshots/home.png f662de684cc68c63cee5955baf322c1c93c135d20685d82c5e6b93a4db97b933. Visually inspected original home: guest career header, compact 352px logo, credentials/preview role choice before TOP, wide real ranking region, divider and credit. Native account-entry now guest header + true credentials before true TOP, distinct new shop page with original guide and genuine 25-icon selector, no preview actor picker, no password persistence, fake remaining slots/decision date/audio/CPU, demo ranks or preview links. Old historical D98 capability fallback keeps forms; genuine owner five category remains. Mobile local ranking scroll and touch target, separate registration clears secrets on navigation. Existing public list/survey/news/library/lord and all registration/ACL/CAS assertions retained; native test now uses guest navigation/registration and captures desktop/mobile home/new, no POST/revision change on navigation and logout cleanup. F81 clicks real registration link. Await own CI/real captures, no visual acceptance yet. new.html has no supplied PNG; compare HTML/CSS and request original render evidence, do not invent screenshot. This is street-internal gameplay (F), not E upper platform; no platform files changed.

## F147 — original stock.html/stock-empty.html whole warehouse composition (candidate)
Source ZIP exact, stock.html SHA256 9ae16389d95c527cd773b3a1714801a4907b9b23ad403a8e3c94beb00e1e55a7, screenshots/stock.png 2fee9885930ee3afb9479099b17aa2967e17850b69624e68b10abb0f73ea244a visually inspected. Restore two compact tables, divider, true category icons, source column order, product links directly opening the complete detail. Header rank/points only from validated A49 full balance; native old snapshot absent fields hidden. Reuse exact existing market survey graph validator for the full warehouse graph, allow only three known raster names and exact raw source widths/text, reject altered full projection; legacy projection keeps text, not guessed graph. Actual mutations use the existing exact detail action factory (discard/showcase/USE/market), no extra duplicated inline forms in native list, no new command/publisher. If detail unknown, separately reviewed existing actions stay in compact fallback, never invent details. Existing D98/controlled harness legacy layout remains. Native source scene links directly to full detail, back focuses actual item, no POST/revision changes. Native Chromium actual original command assertions retained, adapted to new detail location; new stock desktop/mobile captures, source graph/category verification, strict tamper test. No fake data/rules, no platform change. Pending exact CI and actual visual comparison, source status/points only when full authority. 

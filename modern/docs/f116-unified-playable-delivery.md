# F116 統一可玩版本交付清冊（2026-12-04 UTC+8）

依 P 最新管理方向：F 為唯一完整遊戲組裝及交付窗，D 保留唯一 GameCore、交易、身分、時間、保存及正式後端權威，E 保留唯一主帳號與多街平台權威。D 不必收回全部 F 前端或素材。歷史 F116 當時無正式合併權；2026-12-05 使用者正式裁定（02－akimono－專屬工程契約 §0）已精確取代此限制：F 為唯一完整遊戲最終組裝及成熟版本正式程式合併責任窗；F 仍無其他窗分支寫入權。只依最新 migration/standard-street-s1、完整相容閉包、exact 必要 CI、保護及正常 PR 合併，不直接推正式或合併歷史目標 #28/#29、CI-only #25；公開發布／部署另行授權。P 不作逐批批准關卡。

## 固定版本與啟動

現行玩家操作見 [README](../README.md#現行玩家啟動指引f180-候選非公開發布)；以下固定版本為歷史證據，不代表最新候選。F183 已核 F181/F182 全量修復及 PR30 正式合併（見本檔末節）；完整玩家組裝仍未完成。

- 歷史有完整 exact CI 的有限可玩候選 F97: 9059d52d6d8f46de30059f632f59ea511579c82c/tree 0b275da4cb6f7688d1b6ae09b2361ab5d0e851ad，run 47164743897：Node1686/1686、Perl2829/2829、focused54/54、E配對1/1、D98 HTTP3/3、native HTTP3/3、三模式與career1/1。原始核證由 F106–109 保存7391111140，非本輪重跑；此舊候選不包含後續全部功能。
- 歷史施工候選 F115: 3a77e785f6e50faef2faf08b66bef7ca1404a658/tree 1d036a39d50789bd0f6d72310593519e2ae1263f，run47200598554，尚無新通過結果。F116 僅本文件。不得把歷史可玩證據升格為 F115/F116 綠燈。
- F183 現行正式基線 `5326944a31b8ed8d5efe10a12494d4064d4747cb` / tree `76893392ac1d29c1e3e1d80cdaa9aca38d7af5a9`（[PR #30](https://github.com/Prysline/akimono/pull/30) 正常合併，僅 E30 來源身分閉包）。歷史 F116 正式基線 `08fdd3b31ff130e66d0337360430fda3d73fdc8d` / tree `9a6c0d5837042c276eda13f78394025016d332b5` 仍為此前證據及歷史 pins，不取代其版本。
- 凍結原版 katelynn620/akimono-core@738d71a2985fd088f2ca90f25145706392ee2365。

對應候選 checkout 完整 repository（含 frozen fixtures），Node 22（歷史 CI v22.23.5）、Perl 供來源驗證。從 repository 的 modern 目錄，在 Bash 使用獨立新私人空目錄：

```sh
cd modern
AKIMONO_SAVE_DIR="$(mktemp -d)" AKIMONO_PORT=4173 npm run dev:account
```

保存首次所用目錄路徑，停機後以同一 exact checkout、同一 save dir、同一 review flags 重啟。開啟實際輸出的 AKIMONO_ACCOUNT_READY loopback URL；僅127.0.0.1，非公開部署。不得把舊存檔或正式資料直接交給新候選。若埠占用可用 AKIMONO_PORT=0 並讀實際輸出。F115 entry 已靜態實讀：明確需要 AKIMONO_SAVE_DIR，拒 fixture/legacy modes；owner information、USE result、career change 為獨立 0/1 review flags（AKIMONO_REVIEWED_OWNER_INFORMATION、AKIMONO_REVIEWED_USE_RESULT、AKIMONO_REVIEWED_CAREER_CHANGE），非正式部署授權，需按 exact CI 模式驗證，不能任意組合並宣稱相容。不要用 dev:local legacy comparison 取代正式 account 入口。以上為原始程式契約及歷史 CI 說明，本窗未本機啟動。

## 交付矩陣

來源=原版來源移植/差分；D=正式整合候選收錄（非正式基線發布）；E=平台收錄；F=實際接線；必要整合、Chromium、C、真人、正式發布分列。歷史證據不代表本版通過；「待」不等同未移植。

| 功能群 | 來源 | D | E | F | 必要整合 | Chromium | C | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 登記/登入/登出/密碼 | 已審 | 0/1店候選 | 首店保留ID/管理候選 | account真入口 | F97歷史、F106 HTTP3/3 | F97歷史；F115待 | 歷史局部 | 待 | 未發布 |
| 批發採購/USE/打工/清掃/丟棄/陳列/改架 | A來源結案、非所有接線 | 多項已收，逐功能核 | 不適用 | 真入口多項 | F97歷史；全功能待 | F97歷史 | C131 F105局部 | 待 | 未發布 |
| 店主資訊/時間/資產/倉庫/商品詳細 | A49/A52、原版item | 倉庫候選；A49等逐項 | 不適用 | F113五欄、F114 79說明及單位 | 新測試待 | F114待 | 局部 | 待 | 未發布 |
| 全街相場/商店街 | A/B來源 | 0/1店只讀 | 不適用 | 有限查詢及列表 | 歷史真HTTP；多人待 | 歷史局部 | 待 | 待 | 未發布 |
| 新聞/入賞/排名/爵位/TOP | A44–46/53等 | D130排名選收；正式多人待 | 不適用 | F115 DTO修正、F112渲染 | F106非空解碼紅；F115待 | F103–106紅；F115待 | C133/134局部、C137候選 | 待 | 未發布 |
| NeverR未讀 | A54來源 | 真郵件權威待 | 不適用 | 未接假值 | 待 | 待 | 待 | 待 | 未發布 |
| 保存/重啟/遷移 | D來源契約 | 既有同版保存；跨版需審 | 私有保存配對候選 | 同版歷史；F migration pin不符 | F97歷史；新遷移待 | F97歷史 | C112限定遷移 | 待 | 未發布 |
| 負現金發布/外設讀 | B/D來源及受控 | D128/B19合法經營未達負值 | 不適用 | F107受控讀非正式持久化 | D128/B19紅；B23新策略待 | 負債分支待命中 | 待 | 待 | 未發布 |
| 公會/宮殿/領主/軍事/外設 | B來源候選 | 有限只讀；正式交易權威待 | 不適用 | 有限只讀 | 真副作用待 | 局部歷史 | 待 | 待 | 未發布 |
| 主帳號/registry/選街/店鋪歸屬/管理 | E平台契約 | managed factory/首店 | E2.14.5矩陣候選 | 歷史 E 配對，未完整玩家入口 | E/D配對非正式發布 | E配對局部 | 待 | 待 | 未發布 |
| 自然時間/同街多店/多街經營 | D/B/E來源及候選 | D132 signed multi非committable；D134歷史時鐘待核 | E3.7/E4.6待正式能力 | 尚未完整接線 | 待 | 待 | 待 | 待 | 未發布 |

## 新紅燈與責任

F106 native run47194027265/job144566997288 actual0c85980d099482634beaaca8148fd465e38ac06f/tree823fcafa5fb5f0beb902dcf8f1ae866375c8eb45：HTTP3/3零fail，真登記後 revision2 TOP nonempty DTO row 沒有 mobile（envelope mobile:false），client要求 row.mobile=false 而回 unknown。F115移除錯誤欄位要求但仍exact row、envelope、ACL/asset/revision guard，直接原始 DTO fixture及八種拒絕測試。F111競態修正不等於唯一根因；F115仍待實際Chromium。F103–105 timeout保留。

D128 standalone job144542094237及B19 overlay job144559607920均0/1：cash1770→174、costyesterday1596，未產生負現金，後續未執行，非已觀測外設錯誤。已通知D7391915564/B7391916843/C7391918225。B23新策略未核證。D134 HEAD5184d9e994b6a9b22ca17a9ba1e062571b0ce442/treee74a1507c62f7255fc4cb27cc2261560314c5078 為 history preflight clock lineage 差分，未選收；C137 283d90fb64f6fe951657b93248cbd8992d7b33db/treeb651943b0958bd34dca19285762aa3803835597d 新 D131 ranking獨立候選，未核原始。

F migration NEW_ENTRY 30f11960f4280ff342f1bb9ae69d6cfb93ce6c94 != entry blob edd3ee2b36a8ad2005fe126c6e8802fcbff1c7e5；D/E 審查 runtime fingerprint、兩歷史 migration jobs、正式平台 deployment pin，不自行重簽或解除拒絕。保留歷史紅燈及所有原始斷言。無完整真人驗收或正式發布。

## 收束優先

先核F106–115/116原始CI及F115實際修復，固定新候選後更新本矩陣；逐函式選收 D/E/B 可證契約，保留 F 獨有功能、核准素材與實際前端；依正式權威實作 NeverR、完整商品詳細、相場、正常經營、外部交易/設施、主帳號/選街/歸屬、自然時間、多店與多街。來源/收錄/接線/驗證/發布分開，C真人長程不阻擋無關施工。F唯一分支 expected-SHA non-force FF；不改其他分支、不自行merge、不改凍結原版與平衡。

## F117 後續核證（2026-12-04 UTC+8；保留上述 F116 歷史快照）

**最新已核證有限可玩候選為 F115** `3a77e785f6e50faef2faf08b66bef7ca1404a658` / tree `1d036a39d50789bd0f6d72310593519e2ae1263f`。沿用本文件的 fresh private save directory、同版 checkout/重啟、loopback 及已核 review flags 契約。不是跨版本存檔相容、完整多街或正式發布。F97 歷史固定點保留。F116 `4ecf79352ddeaf3de4a474f3da45125f852e27b9` / tree `e3c67db0cbed7de2c0a6c4b7383cf9689abbd026` 的原生與 focused 已證，但全量 Node cancelled，不能以 F115 全量結果代替 F116。

| 原始 exact CI | F115 run 47200598554 | F116 run 47201016348 |
|---|---|---|
| Node 全量 | 144590831626：1700/1700，fail/cancel/skip/todo 0 | 144592349072：operation canceled，無最終 TAP，非綠 |
| Perl | 144590831461：88 files、2829/2829 PASS | 144592348595：88 files、2829/2829 PASS |
| focused | 144590831792：10+2+3+18+13+28 = 74/74 | 144592349138：同六組 74/74 |
| native | 144590831447：HTTP 3/3、Chromium 三模式、career 1/1 | 144592349436：同三模式、HTTP 3/3、career 1/1 |
| E2.7 paired | 144590831489：1/1 | 144592349355：1/1 |
| D98 paired | 144590830985：HTTP 3/3 + Chromium | 144592349520：HTTP 3/3 + Chromium |
| historical D80 offline | 144590831674：0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT | 144592349238：0/1 同拒絕 |
| historical D101 offline | 144590831426：0/1 同拒絕 | 144592349414：0/1 同拒絕 |

直接讀取上述 16 份 GitHub Actions raw，成功 TAP 組 fail/cancel/skip/todo 0；四遷移組 fail1、skip/cancel/todo0。Native raw 實際 exact SHA/tree、Chromium 141.0.7390.37，三模式均 revision10/posts10/positivePrice14851/shelves2，formalStaticServing=true/exactFRenderer=true/exactFClient=true/temporaryD98StaticIntake=false/formalPlayerAcceptance=false；F81 legal guide purchase/career change/same revision USE/durable reload（controlled clock）。F115 修復 F106 真非空榜單 row.mobile gate 已通過原生既有登記後 TOP、guest/owner ranking/dignity/TOP、F113 owner 五欄、F114 禮物卷詳細及保存重啟的整段未弱化瀏覽器腳本；不代表已命中所有條件式負債/排名變動分支，不抹除 F103–106 紅。E paired 固定 E2.7 ae3429c2bed67647852ab1468a2a670dfa021f46/tree cdd191ae79a87b05768cf8494a366a32329dd719；D98 adf5f439721d207ae7e48415521120ac7de3fadd/tree 1a80df56fbf75ff0d1566ec37e5db229e3b34cfa，temporaryD98StaticIntake=true，非最新 D/E。

C139 independent exact 47201273722/job144593267675：C 73f040f8d2bd33b5be6c77bdae1a2c1f5c92cc75/tree f63bb31afc9011b606bec6f8721c5c4f57a18bdf + F116 exact tree，raw TAP 1/1 全零；實際 served client/HTTP 與來源榜單驗證，不是獨立 Chromium 或真人長程。

遷移原始紅已由預測升為實證：D80 歷史 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08/tree 410b3058771c6bd2e9d27bc12ac9d5713b7fc2e2、D101 c0fc6626e92bb6b2c329cd245e5066722bb79b48/tree 3bbd3b1c9701281ee9654aae795fa5b6a8a9a5f8；四原始同 D96 entrypoint 拒絕。F NEW_ENTRY 30f11960f4280ff342f1bb9ae69d6cfb93ce6c94 != edd3ee2b36a8ad2005fe126c6e8802fcbff1c7e5。依 D/E 審查，不擅換 pin、重簽、解除拒絕、接舊存檔或升部署。

B23 raw 47199979798/job144588612272：B 5f547bb0360d3af6082e477ca22b36dbc6584694/tree 2e2b661ffd9b775077c124e450abe21f0582245b + D132 9cc4deb35918faaaff29ba5837799e08f67983f2/tree 3b2724d3fe3e8904d3109b550261c1866358adda，overlay 432e6f64d655561b35516606b5573b13f38bb3bf。合法 #32 買8、paid1768、cash1770→2→-1597（costyesterday1599），新負現金前置確實達成；checkExternal line194 / caller221 TypeError publisher[method] is not a function，0/1 fail1、skip/cancel/todo0。不是完整19 readers/HMAC/recovery/next Turn 通過；不能單憑此將某外設 runtime 定性損壞。D128/B19 正174歷史仍保留。

### 九層清冊的本輪更新（其餘列與歷史限制不變）
| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 新聞/榜單/爵位/TOP | A44–46/53 | D130候選 | 不適用 | F115 strict row 修正 | F115/116 focused及native HTTP綠 | F115/116三模式綠 | C139 F116 HTTP 1/1 | 待 | 未發布 |
| 店主/倉庫詳細 | A49/52及原版item | 局部候選 | 不適用 | F113/114 | F115/116 focused綠 | F115/116五欄及禮物卷詳細 | 局部 | 待 | 未發布 |
| 同版保存與重啟 | D契約 | 0/1店候選 | paired舊E | F115/116同版 | native綠 | native綠 | C139局部 | 待 | 未發布 |
| 舊版遷移 | D96/97/102/123 | F entry pin未審 | 待審 | 離線工具、嚴格拒絕 | F115/116四專項紅 | 不適用 | C112歷史有限 | 待 | 未發布 |
| 負現金及外部讀 | B/D來源 | D133候選 | 不適用 | F107受控讀 | B23負債前置達、外設方法缺失 | 負債分支待 | 待 | 待 | 未發布 |

開工遠端實查 A 884bf16195586382adfa1dcdf50ca600e8bf1b49/2b0d624c2582d8d64022e07b7386dbd1cf3ac59a；B e1225d8ac95bbebf023b22443918d89715a91cfb/ed35bd25ad977fce03408f6343741753c14255a6；C 73f040f8d2bd33b5be6c77bdae1a2c1f5c92cc75/f63bb31afc9011b606bec6f8721c5c4f57a18bdf；D 5184d9e994b6a9b22ca17a9ba1e062571b0ce442/e74a1507c62f7255fc4cb27cc2261560314c5078；E 7c2c709e1c4793def5ccffea47959549260e3643/6cdb7300987813b464cd7943d0aa9bd72145799e。正式基線不變。B24.1 傭兵所 read adapter、D134 history preflight、E3.7.1 master service 尚非 F 已接線或已正式核證；保留各窗權威。

## F120–F121 接續清冊（2026-12-04 UTC+8；上列保留歷史）

本輪實讀 F117–119、F113–116、F110–112、F106–109 完整保存，及 A57/B26.1/C142/D135–136/E3.7.3 完整交付。下列四版各八個 Actions job 原始日誌已取得；成功 TAP 組 fail/cancel/skip/todo=0，非整體 workflow 綠燈。

| 原始證據 | F117 47248033156 | F118 47248352490 | F118.1 47248434481 | F119 47249166246 |
|---|---|---|---|---|
| Node | 144756238860 1700/1700 | 144757302938 1700/1701 fail1 | 144757581962 1701/1701 | 144760122564 cancelled，無最終 TAP |
| Perl | 144756238717 2829 | 144757302924 2829 | 144757581971 2829 | 144760122366 2829 |
| focused | 144756238690 74/74 | 144757302556 74/75 fail1 | 144757582044 75/75 | 144760122091 91/91 |
| native | 144756238635 HTTP3/3、三模式、career1/1 | 144757302796 同 | 144757582118 同 | 144760122418 同 |
| E2.7 paired | 144756238430 1/1 | 144757302985 1/1 | 144757581758 1/1 | 144760122542 1/1 |
| D98 paired | 144756238796 HTTP3/3 | 144757302997 同 | 144757582035 同 | 144760122701 同 |
| D80 migration | 144756238944 0/1 | 144757302889 0/1 | 144757582036 0/1 | 144760122696 0/1 |
| D101 migration | 144756238865 0/1 | 144757302843 0/1 | 144757581972 0/1 | 144760122798 0/1 |

Exact F117 395ea1a13e9c3327a12cee3087dddae16a98756f/tree9f451cb9452d7906664a06d4ba5a3cdb5efbc3a3；F118 d44048f25092de42d83f113a3c54300fc26d6957/tree54b8f8988386c7fe4bd59daea5ab0b85b0413fa0；F118.1 c54c1ef869d661b44b7191ba8f5a104f4f71f382/tree452a8d0e5b85636a235be137db8129a0cc32c1ca；F119 30cdd69835805a6a2eaef0d0e3d15689deb3507f/tree1c978a4c753b86d486fa03186cbd627f198c2ce6。F118 新聞 hash test 額外逸出 NUL 導致 expected830196aa4a1b10f26934ec34675a239b19d822f8 != actual94843b13c61d090157e70a56471adb7762d7a320；F118.1 原始 focused/全量修復已證，歷史紅保留。F119 Node 20min 取消、P4 bounded cow 未命中保留。八遷移紅皆 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT，加 F110–116 14 組共22組原始0/1；NEW_ENTRY30f11960f4280ff342f1bb9ae69d6cfb93ce6c94 != F119/F120 實際666d0b913c3160c02049ed278958e8957e8dde9d。未重簽、換 pin、解除拒絕或升部署。

最新有完整上述原始非遷移必要整合的有限候選為 F118.1；F115 固定點保留。僅 fresh private save/同版重啟/loopback/已核模式，不含舊版遷移、完整自然時間、多人或正式發布。F120 b9f2ce0093a26eb21da1c3c2cc77b9ca847b0d60/tree70d6c8f63e3987b8300487610a88d83818db11bf，run47271323921：新 owner-only 傭兵所 client、UI、核准 portrait 及原生 Chromium 斷言已提交，原始待核，不等於通過。F119 read-only native HTTP/來源16/16含不存在 army 檔案語義，非軍事交易。

F121：逐函式實讀 D131 clock、D132 signed multi wire、D133 legal gift #79/4 livestock、D134 structural history preflight patch。F120 七既有 blob 與 D130 完全相同，僅選八個已核 D134 blob（含一新 D133 standalone test）；未覆蓋 F 特有入口/publisher/前端。D132 raw144577517726 stable88/88、144577518081 multi11/11；D134 raw144590626666 stable88/88、144590626546 multi12/12。D133 raw144588460814、D134 raw144590625818 各1/1：合法 cash1770→-321、costyesterday2091、next Turn cash-321 gen/rev36。皆 exact D tree/受控時鐘，非 F 或正式多人證據。D132 signed multi wire 仍 noncommittable；D134 preflight 非正式第二店 admission；F 新 dedicated exact debt job 原斷言不變。F121 尚待自身 CI。

### 九層更新
| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 新聞/排行/TOP | A來源、原版 | 局部 | 不適用 | F117–118.1 | F118.1 focused75/75、全量1701/1701 | F118.1三模式 | C139局部 | 待 | 未發布 |
| 傭兵所 | B24.1 | 局部只讀 | 不適用 | F119 HTTP、F120 owner UI | F119 source/HTTP16/16；F120待 | F120待 | C141待 | 待 | 未發布 |
| NeverR未讀 | A54、B26.1 | common.box/mtime/目錄權威待 | source street code待 | 不造0 | 待 | 待 | 待 | 待 | 未發布 |
| 負現金/外設 | B/D來源 | D133/134 1/1 | 不適用 | F121 exact test intake | F121待；B23方法缺失紅 | 待 | C142待 | 待 | 未發布 |
| 歷史時鐘/多店wire | D131/132/134 | 結構及非committable wire已證 | 待 | F121選收 | F121待 | 待 | 待 | 待 | 未發布 |
| 自然時間 | D/B來源 | D138私有候選 | E營運綁定待 | F116實測紅；F120未改 | C140原始0/1，303秒未推進 | 待 | 已證缺陷 | 待 | 未發布 |
| 主帳號/選街/營運 | E來源 | 正式actor/session/time待 | E3.7.3候選 | 未完整實接 | E舊配對不替代 | 待 | 待 | 待 | 未發布 |
| 遷移 | D96/97/102/123 | F entry/runtime待審 | 待 | 嚴格拒絕 | 22原始0/1 | 不適用 | C112歷史限定 | 待 | 未發布 |

C140 raw144755910422 F116 exact：wall elapsed303>300，HTTP200 OWNER_COMMERCE，mtime/worldNow/revision/generation 仍1796349612/1796349612/3/3、slotsUnchanged=true，真自然時間缺口。B23 已達 -1597，publisher[method] is not a function 保留；C142 靜態診斷 readMarketSurvey 缺 originalWholesalePageSource+originalWholesaleLocaleSource，四變體 CI 待，並非修復。B26.1郵件投影需 D/E 同 revision 權威 common.box bytes/mtime、absent vs unknown、真 sourceStreetCode（不是 rule ID）、完整目錄；不接假未讀值。E3.7.3 createPlatformHttpEndpoint/isPlatformHttpRequest 候選需實際整合及 exact CI，不自行建立第二主帳號/路由權威。

刷新 A884bf16195586382adfa1dcdf50ca600e8bf1b49/tree2b0d624c2582d8d64022e07b7386dbd1cf3ac59a；B2a2d66493e66276f6478cf62ad4f6aedd1ec50f3/tree536a57fc131755c64bde4053ef13264a9a9af895；C84129dee6a0fe425d10312b8f43415a947e9d4e6/tree0e3052ed931d27f3cba4df649c686efdf5185517；D30ae43e79f43165c2b596c07bd184c199cbd8fa7/tree3dc05ee1a84b50b3791c2a5eebd1a631a73efbed；E24b8ddbc6f4273b053a32a1d4243c2ff0ae9d188/tree896369bf8a9849da4ba0f77f95530ffd08c6a464。正式基線不變。D138新commit/tree已取，尚未核原始或收錄。下一步優先F120/121原始、真郵件/商品詳細/倉庫/相場/正常經營、剩餘新聞安全呈現、B外設與D/E正式權威。C受控/HTTP/Chromium/真人各自記錄。無本機checkout/test、merge、force、原版改動或正式發布。


## F125 接續（候選，未發布）
| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 店內商品明細熱區 | frozen DevelopImage / 既有 F9/F23 | 既有正式 owner warehouse projection | 不適用 | F125 導既有正庫存明細 | 新CI待 | 新斷言待 | 待 | 待 | 未發布 |
| 訪客登入登記區塊及店內配置 | F8/F123及實際截圖 | 既有 account client | 主帳號未接 | F125區塊分離（非完整獨立頁） | 待 | 待 | 待 | 待 | 未發布 |
F124 exact Node 原始 job144991773119 1721/1721、native144991773447 HTTP3/3、三模式308素材與商品圖、career1/1；E歷史配對144991773372 0/1 AKIMONO_PERL_UNAVAILABLE（JSON::PP/native hash 3秒逾時，未到配對測試實質）；D80/D101 144991773196/144991773222 兩原始0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT。F122.2/F123 Node 原始取消無終TAP。原有有限F122 pin及歷史紅保留，非完整交付。三份視覺artifact已實際檢視，原ZIP仍缺；無本機 checkout/test、無重簽/換pin/部署。


## F126 — D137–D138 正式私有時間入口選收（未核證候選）
依 P F125 補充恢復功能整合。來源 D137 ff20b20cd8b8187e85e0e65a916dedebff6310af、D138 30ae43e79f43165c2b596c07bd184c199cbd8fa7/tree3dc05ee1a84b50b3791c2a5eebd1a631a73efbed。D138 raw144835037448 native 真 wall 1/1、rev/gen3→4 reloadVerified；E3.7.6 exact9f628dae576e3afd1f7b05f44a7b25b8f43ea43f raw144991631321 unit73/73、144991632738 +D138 2/2；B29 raw144989732097 10/10、144989730801 18/18。保留歷史紅。將 D137 lease-gated publisher port 及 D138 V2 factory/source route pins/replay opt-in 逐段選收進 F，保留 F wholesale、owner information/career、USE result、library、static manifest 及原 UI。只 V2 明確 supervisor callback 有私有 submit，ordinary CLI/V1 沒有 live trigger；D138 not-due verified unchanged receipt 契約保留，E3.7.6 可正規化，不混用未核 F 的 D140/E3.7.7 契約。無公開 POST/背景 scheduler/第二權威。原樣收 D138 native test blob 1186f47d477091f43d73cb5c5c8f0cd3b1a1a932 並加入 F exact CI 專項。真 E+F 配對、F 玩家自然時間、第二店及平台 ingress 仍待，不能由私有 port 代證；B common.box/dwarf 真權威缺口保留，未開放端點。新 entry/runtime fingerprint 會變，未換 migration pin、未重簽或部署；F124/F122 舊證與有限可玩 pin 不變。F125.1 UI/素材全數保留。

| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| V2私有時間 | D137–138 | D138 native 1/1 | E3.7.6+D138 2/2 | F126 publisher/factory | F exact 待；真E+F待 | 不代表玩家main | 待 | 待 | 未發布 |


## F127 行情調查直接玩家入口（候選）
| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 行情調查獨立導覽 | F88–90/A52 | 既有 committed survey | 不適用 | F127 native owner survey pane、guest direct link | 既有 GET；新差分待 | 新斷言待 | 待 | 待 | 未發布 |
F126 D138 private V2 後接 F127 可見 UI；不重做來源或圖片服務，不把兩線互為前置。


## F128 — E3.7.6 平台正式服務選收（待 F 核證）
選收 E3.7.6 exact 9f628dae576e3afd1f7b05f44a7b25b8f43ea43f/tree9efed20dcbdee279f3593934e8bf99e86efd3547 的 13 個 platform runtime modules、9 個 unit test files、原 native e-managed-v2-time.mjs、e3-master-platform-service.md，全部原樣 blob，無覆寫 F 既有 paths。E raw unit144991631321 73/73、native144991632738 2/2、Full144991665577 1667/1667 + Perl2829/2829。使用 F126 已選收的 D138 private V2 contract（包括 unchanged not-due receipt），不混用 D140/E3.7.7 successor。F 現有 entry factory 即 E initializer import 的實際 D runtime，E master store/session/registry/intent/binding/lease/HTTP endpoint 可由原 E trusted factory 組合，未另造平台身份、交易或時間權威。新 F exact CI 驗全部24 blobs、73 unit及2 native，包含原 E 真 filesystem faults/隔離/重啟斷言，非歷史 D138 overlay，未宣稱已通過。F 公開 ingress、TLS/瀏覽器 cookie、主帳號 UI、D owner session 綁定、正式第二店/自然 main 仍未接；未改任何部署 pin/遷移/重簽/資料。原 308 素材及 F127 行情 UI 全留。

| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 主帳號、街道 registry/租約、私有時間管理 | E3.7.6 | D138 V2候選 | E exact 原始綠 | F128 原E service/HTTP modules 與 F126 factory 組合候選 | F exact 73+2 待 | F ingress/UI未接 | 待 | 待 | 未發布 |


## F129 — F 直接 HTTPS 入口與主帳號玩家頁（候選）
F 自有 startFPlatformHttps 明確由可信配置供 HTTPS origin、TLS key/cert、E namespace/modes/reviewed runtimePin，原 E3.7.6 createPlatformService/createPlatformHttpEndpoint 原樣組裝；raw /api/platform 優先、無 rewrite、未知拒絕、其餘固定白名單、8KiB header、timeouts、先 drain endpoint 再 close E。沒有 D proxy、actor/session、公開私有 origin、部署 pin 或第二權威。主帳號首頁/獨立登入登記/選街/歸屬及 pending reconcile 真 E API，cookie 不進 JS，明確拒絕不自動重送。E select DTO 不含當前 D world revision，不能以 lifecycleRevision/初始1代正式開店；玩家開店表單與 D owner login bridge 尚待契約，CI fresh world 以原 E/D 測試契約驗證真正 registration wire。新 F exact TLS CA 驗證、Chromium 自簽測試、兩帳隔離、重啟與截圖待原始 CI。保留全部 F128/E/D 原檔與原斷言、歷史紅、有限 F122 pin。

| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| HTTPS ingress、主帳號、選街/歸屬 | E3.7.6 transport/service | D138 原 factory | F128 exact E | F129 真入口、登入登記/選街/歸屬 | 新 TLS/真E+D wire 待 | 新自簽受控瀏覽器待 | 待 | 待 | 未發布 |
| 玩家新開店、店主 session | E/D 契約 | 當前 revision/actor bridge 待 | E register/reconcile | 尚未接玩家表單及 D entry | fresh world API test 待，非正式玩家開店 | 待 | 待 | 待 | 未發布 |

F129.1 靜態安全補核：登入/登記預設 POST 到拒絕非 API mutation 的固定頁，JS 事件掛載前提交 disabled；E 帳號 pattern exact，防 JS 缺失時密碼落入 GET URL。新 Chromium 無 JS 斷言，不改原 wire/TLS/ACL/receipt 斷言。待原始 CI。


## F130 — B30 郵件／宅配來源閉包選收（非正式交易接線）
B31 完整保存 7414826345、B31 manifest at 23112e7ea06e1dc4d3bf7a142520e6d66f451ede/tree4647e62ed81d568c3891dc8029f3df50ec4cea45；source B30 fac5ab251f3ae8fcf25482dc9684ed1b6d6ce97a/tree5e93b2b94b8e48291ddd1c2c342ac4f1ebef917b。原始 B30.1 F overlay 47353043237/job145110220417 實讀45110 chars、actual F125.1 b69b295ae244c63344484c1bed9e3f06d0516abd/treec207339c32171c64be21684ab2b4b07f7132f979 overlayfc5d37321f3705431a1ac6e485b87762b45ec571、31/31（16受控+15原版差分）全零。最新 F129.2 tree 完整比對33/33 source pins，10 same/23 absent/0 different，僅 exact 23 缺檔入庫，不覆寫 F 現有或原版。六 suite及原始probe/pinned fixture 不變；新增 F exact CI 33 pins/31 tests。F130 尚未取原始 CI，舊 overlay 不代證。
D/E 真共同權威、committed common.box bytes/mtime/absence、完整原序 OtherDir、真 sourceStreetCode、global CAS/history/replay/recovery、真 dwarf snapshot/catalog/terms/tax 仍未接；E3.7.8 SCRIPT_NAME/MYDIR 候選並非已部署或全局目錄。NoticeDwarf 共同先提交後街道稅拒絕原序保留。不開新 HTTP/玩家交易，不把 private plan 當 commit，不造 NeverR 0，不改 D publisher/entry/時間/遷移。F129.2 表單 HTML v pattern literal hyphen 以 hex escape 保留 E 語意。F128/129 exact CI 未核證，F122 有限 pin 不擅升。

| 功能 | 來源 | D收錄 | E收錄 | F接線 | 必要整合 | Chromium | C獨立 | 真人長程 | 正式發布 |
|---|---|---|---|---|---|---|---|---|---|
| 郵件/宅配/NeverR | B26–30 31/31 overlay | 真共同/街道 publisher 待 | E3.7.8 mapping 候選 | F130 原樣六 runtime+測試閉包，未開路由 | F exact source 待，HTTP/CAS未接 | 未接 | 待 | 待 | 未發布 |


## F131 — D140 / E3.7.7 managed time contract intake (candidate)
- Source pair E `b7df225090afafb6034d8cc608ba893c52d38130` / tree `3a7bdf68a89614f9c0ceb22c489918726b390c16`, D `ca7d68bb003ae6dcb87fdc1f4fd325e35bc78531` / tree `451eba251896546026b930cdd5894a69ba9c0d2d`: original [Actions job](https://github.com/Prysline/akimono/actions/runs/47348622455/job/145094830798) read directly, 2/2, fail/skip/cancel/todo 0. A/C revision and generation 3→4; stopped B unchanged; scoped receipt reloadVerified; fault isolation. This is source-pair evidence, not F exact or ordinary player time.
- Intake only the D140 private managed submission block, keeping F's distinct wholesale/UI/read methods and ordinary main unchanged; exact no-due denial without receipt, exact +1/+1 committed reload or uncertainty fence. Exact D native test and three E3.7.7 blobs (initializer, paired native test, platform contract); retain other E pins, B33 pins and all historical red evidence. CI checks updated E pins and unchanged 73+2 assertions; F own exact result pending. Later-store registration, E3.7.8 source mapping, actor/session bridge, live revision for player registration, natural ordinary time, migration and publication are not declared complete. No deployment or migration pin change.


## F132 — native owner item detail page (candidate)
- Retains the previous scene→warehouse inline detail path and all transaction/ACL checks. A new explicit full detail action opens one exclusive native pane using the same authenticated commerce object, exact item/count/storage and reviewed static description; no POST, new API or new pricing/stock authority. Refresh, logout and leaving the pane clear it. Browser asserts existing inline route, independent pane, real #79 details/image, mobile width, back, cleared pane and unchanged revision/POST count. Screenshot requested; exact F CI and actual image still pending. Not a complete original ZIP layout or all product-detail routes.


## F133 — E3.7.8 source identity exact intake (candidate)
- Direct original E evidence: exact 2b78dd6f0cc40d0d5a9525a9e7609874b4d79228 / tree 58f8ac947ff0c0219048fcb28eeb3ed9747b4d85 unit 75/75 (145111193560, previously read), managed D140 pair 2/2 (145111193462), D111 97+1 and D126 105+1 (145111196046 / 145111196393); all terminal TAP counters zero for fail/skip/cancel/todo. Source evidence only, not F exact.
- Exact E platform service, sourceStreetIdentity reader, source identity unit test, native master integration test and E contract documentation selected (five blobs). F's existing direct HTTPS constructor already passes explicit trusted serviceOptions. Optional CGI path bindings only, admin-private, current durable active world checks, unknown fails closed. No actual deployment map, public route, global common snapshot, common CAS, game session, live registration revision or publication is invented. Existing 24 E pins become 27, with exact source 75 unit + 2 managed pair + 1 native master test on F runtime; F CI pending. E3.7.9–10 not selected until its exact closure/evidence is reviewed. B32 3/3 source-only effect not a committed transaction.


## F134 — separate native owner USE pane (candidate)
- Existing warehouse inventory/discard/showcase and source USE offers retain IDs, request bodies, order, strict client, revision/CAS, committed result and refusal behavior. Native owner USE is its own pane via self submenu or warehouse action; return to warehouse, same-owner refresh retains USE, committed result remains in USE pane, logout/unknown clears the existing result. Old narrow static intake remains flat. Browser asserts native warehouse/USE exclusivity, back and unchanged revision/POST, then existing gift, shelf expansion and controlled career actions via actual USE. No change to item rules, acquisition, authority, HTTP or assets. Exact CI pending.

## F135 — exact red triage and harness repair (candidate)
- F134 exact run 47378692665: direct Node 1826/1827 (F45 isolated renderer missing $), focused 28/29 same failure, Perl 88 files/2829 PASS, B source 31/31, E 75+2+1 all zero, native HTTP 3/3 then F132 detail false !== true, HTTPS 0/1 TLS hostname check before wrong-HTTP-Host 403, private-time pre-test stale D138 blob pin (no TAP). No promotion to playable or formal acceptance.
- Preserve legacy F45 assertions, supply the lookup dependency in the narrow renderer harness and add native capability/exact row identity coverage. HTTPS controlled wire separates certificate identity (verified origin IP) from HTTP Host under test; chain and hostname validation remain mandatory. Correct private-time pin to exact D140 blob 009f9cf59d67d1c0bbb6c990e709f5baf8b01268, identical to D140 ca7d68bb003ae6dcb87fdc1f4fd325e35bc78531, not a changed test or runtime pin. Native browser prints original exception stack without weakening assertions. New exact evidence pending. No product authority or deployment change.

## F136 — exact E3.7.11 and B32/B33 mature source closures (candidate)
- E3.7.11 653ee1834b87e090c6d8dc62272e968327c6437a / 9ec6777a5c1f1c844cdbc545303ac133e60c500e direct raw jobs 145200035146 79/79, 145200035196 exact D140 2/2, 145200036961 D111 101+1, 145200037132 D126 109+1 all zero. Reviewed E3.7.9–11 five changed paths; exact replacements of prior E3.7.8 only, all 27 previous source pins compared, updated to E3.7.11. Explicit per-CGI OtherDir order, admin-only active identity list noncommittable; private read-only durable deployment config, reject duplicate decoded keys and recheck directory identity. Existing HTTPS serviceOptions preserved; no production config, global snapshot, owner actor/session or registration revision invented. F exact CI now 79+2+1.
- B33 a13393a8640a524ffd364b9b5cd16757d24795ce / c99033ab843dfaf84892eb8c9c36e0248af8ff8b direct raw 145201041659 7/7 (B32 3+B33 4), D147 145202174535 1+3 all zero controlled. Retain all 33 earlier exact pins; add exact B32 effect and B33 DTO modules/tests (4 blobs), F exact 37 pins and 38 tests. No route activation, no publisher substitution, no common or dwarf fake data; local HTTP DTO requires actual D readOwnerDwarf/mutateOwnerDwarfLocal and committed projection. NoticeDwarf ordering, global authority and original DataWrite remain outstanding. F own new CI pending.

## F138 — F137 exact evidence and B34/B35 request board source intake (candidate)
- F137 82af2019f018df242927e85b7fdc28e112938a23 / 94c8e6a7cf30d1f95f64043539b6be529d3a20af run47396017678: direct raw Node145261618612 1839/1839, Perl145261618825 88files/2829 PASS, B145261618607 38/38, E145261619422 79+2+1, HTTPS145261619046 1/1, managed time145261619204 1/1, native145261618692 HTTP3/3 + all 3 Chromium modes and F81 1/1; fail/skip/cancel/todo zero in these suites. Earlier F135 harness corrections and F137 heading now have exact F evidence. D80 job145261618884 and D101 job145261618089 each 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT, retained. No widening of migration pins or actual re-sign. F source and native are not full player acceptance.
- F137 native artifact15876918796 1635698 bytes SHA256 d2bb80ac1cf6a0d283d0a39f92004e9a4ba013b967086c9aeb9be48ec43148b2; platform15875783936 59562 bytes SHA256 b1b7ba015c27571b3afeda28264aeff1d5964baba65d4a0901337eb4a28ef420. Both downloaded, hashes match raw, CRC clean, 15+2 PNG decoded and visually reviewed as contact sheets. Three native modes each desktop/mobile entry/scene and 354x354 mobile detail: readable detail fields, exact gift raster and return; platform 1280x900/390x844 street selection explicitly says player entry not open. Not original ZIP 64-page verification or complete UI. No new deployment.
- B34 exact b9aa55046776672d9fc248f1aad0ae54e4a2a00a / ae7e5db6d9202b8d680abed5d1875c82b86d8373 raw145256693227 11/11 (7 original differential +4 effect), B35 bff39172932ccfc32e50fe9a8477afc327e5d357 / faa652e01c2d4c4cf71ca82b3b70de568448bc5e raw145304220913 8/8 (4 effect+4 DTO), zero failures/skips/cancel/todo. Compared B manifest 19 exact mode/blob pins, F 9 same/10 absent, no overwrites. Added missing original source/test closure plus exact four B34/B35 modules/tests and three integration docs. Dedicated 23-pin/15-test F CI, unchanged prior B37/E27 jobs. Source stages request-stage/data-write/commit-request/unlock, closed rows, confirmed absent vs unknown, strict owner identity/body and guest list retained. Not actual request.cgi live file, public route, or publisher: D must supply true file bytes/status/mtime, scoped actor, clock, CAS, HMAC/history/replay/recovery. No separate authority, no fake transactions.

## F139 — independent item detail existing operation controls (candidate)
The F137 actual detail remains intact. Reuse the identical warehouse discard and showcase form factory, with the same validated commerce row/options/revision and existing strict client, not copied HTML, additional price computation or new API. Exact item navigation to existing USE/market rows only when that row exists in the current validated render; no POST during navigation, no unsupported offer. Existing refresh/logout/unknown and leaving pane clear stale detail; pending disables its controls. Native browser retains default real warehouse discard; owner-info/public-market variants perform the identical #9 discard through detail, preserve no-showcase and actual CAS receipt. Three modes add exact shelf option equivalence and real #79 USE focus/read-only navigation and existing mobile width/capture. No rule or authority change; exact F CI pending.

## F140 — authenticated owner portrait and career source art (candidate)
F-specific read-only ownerArtwork DTO on the already authenticated committed actor row (shopId, original icon and job keys), bound to the same shop/revision response; explicit 1..25 and reviewed job keys, no credential/index/world data and no inferred default if absent. Source frozen inc-func.cgi e7a8add7b0291901e71fe797783b664dff1568a0 GetTagImgKao/GetTagImgJob and core-inc-info.cgi d365aa83da571ce3029589f4c547d0940310e6f3; reuse F24 exact asset filenames and approved manifest. Native owner shop/balance art, clear on logout/unknown, older narrow static capability unchanged; no c-s-number mapping invented. F81 controlled actual career #78/cow now asserts same committed DTO and changed job raster, default native registered icon and no-job art, strict malformed/foreign DTO test. Only read projection, no authority/state/command/clock/history change; migration/fingerprint refusal preserved. New F exact pending.

## F141 — B37 stable army personnel source closure (candidate)
- B37 exact feb0081d8715c8d7f29ab6322d78813188f30e79 / 19814b00d682038c49a518a2d2857db88a020774, direct raw [47409180228/job145307771595](https://github.com/Prysline/akimono/actions/runs/47409180228/job/145307771595): 24/24 (17 frozen handler differential cases, two source/boundary tests, five stable multi-shop tests); fail/cancelled/skipped/todo 0. B39 fixed overlay manifest at 90fe1ba6d0e142e3719d1c56c7a3cafd5be0a47e, checked all 12 paths by mode and blob against exact F140 and B37 trees: seven same, five absent, zero different. Add only five missing source/test paths and exact B37 integration note; no overwrite of shared GameCore, ordinary policy, rebel, original source or prior F contracts. B39 isolated native F overlay was queued at intake; F141 own dedicated 12-pin/24-test native-import job and full regression must provide separate evidence, not assumed successful.
- Preserve legacy single-shop raw handler time-debt distinction, normal owner full-time gate, exact actor/expected revision, full rows, original active ID pruning and peer ARMY/RIOT, explicit absence versus unknown, original log calls/stage order and noncommittable guard. No new public route, military transaction, publisher, source clock, session, replay or save authority. Formal personnel operation awaits D committed army bytes/status/mtime, trusted locale/log and CAS/history/HMAC/replay/recovery and F actual UI/HTTP.
- F138 exact direct raw request 145306135336 15/15; native 145306135111 HTTP 3/3, three modes 308 rasters each, F81 1/1, all applicable TAP fail/skip/cancel/todo zero. F139 and F140 priority raw retrieval returned BlobNotFound while queued, not failure or success. No new artifact visual inspection claimed. Preserve historical D96/D80/D101 red, C ordinary-time red, original ZIP coverage limits and unchanged migration/deployment pins.
- D154 exact source command has additional later-registration clock, reviewed lifecycle header and multi-shop projection, but dependent disk/history/publisher/actor changes and D152 source-file generation red require precise closure; F registration and publication guards unchanged, no second shop advertised. E scope and committed binding/session bridge still outstanding.

## F142 — B36/B38 shared house source, effect and DTO intake (candidate)
- Direct raw B36 8c351cdf45e170a9615f1ab0341d0563a7ca16dd/tree fb5eebdb69c73cc9d557a6e2bcd7e3c2580fbeb3 [47408419551/job145305094519](https://github.com/Prysline/akimono/actions/runs/47408419551/job/145305094519) 10/10; B38 70963d941ed0bc5bb5bf1b71cc963bc39207f642/tree e139d641c2129f6916037a7500e92234fe691628 [47409647014/job145309406652](https://github.com/Prysline/akimono/actions/runs/47409647014/job/145309406652) 8/8; fail/cancel/skip/todo 0. 25 unique pins (original 21 + B36 two + B38 two) compared by exact mode/blob against F141 and B38 trees, 11 same/14 absent/0 different; add the 14 absent files and three source integration documents, append dedicated 25-pin/14-test F job and this inventory. No existing source overwritten or prior F tests weakened. Retain original proposal/accept/withdraw/reject fees, zero maximum, zero slot, construction/expansion/divorce, sparse rank, source map ordering/characters, full rows and closed rows, exact stage/log order and absent vs unknown, strict nested member-only DTO, public church-only guest, no hidden actor ID, one-shot request. No committed house, new route, source clock or separate publisher; D true bride bytes/status/mtime, trusted source log/locale, CAS/history/replay/HMAC/recovery and F real UI remain required.
- B39 exact F140 overlay 145311552293 tree 386def4d375a6b773231cb3078d7e3d0a9a2b82c and D153 overlay 145311552927 tree 5ffc61d9ece61c7ce70ac1fad692fabd0b3db722 each 24/24 zero counters, directly read. Not F141 own CI. F138 own raw full Node 1854/1854, Perl 2829/2829, B postal 38/38, HTTPS 1/1, D time 1/1, D80/D101 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT; F139 Perl 2829/2829 and same D80/D101 red; prior F138 native and request evidence preserved. F140/F141 own full evidence pending; no migration or deployment pin change.

## F143 — formal player visual restoration method corrected (candidate)
Actual platform HTML/CSS replaced as four complete pages based on exact retained F7/F8 design references and approved 543×181 logo; new fixed verified GIF route and self-only image CSP. Same existing E client and security/authority contract; no fake opening, shop session, D registration or deployment. See independent UI inventory F143 for source and missing ZIP, exact screenshot requirements. New GitHub Actions F129 original security and true E/D controlled wire retained, additional mobile/desktop page captures and asset/overflow assertions. No claim of visual acceptance until actual renders and original design are compared. Full game integration continues alongside UI.

## F144 — first original-design-based whole-page formal player restoration
Original ZIP recovered and SHA/CRC verified (see F144 UI inventory). Actual native account entry rebuilt main page hierarchy against main/empty/full originals; one live shelf renderer under the shop scene, same reviewed owner facts/art, true same-revision topic events, no new mutation or authority. Source gap labels retained. Exact full-page captures and adapted original assertions via GitHub Actions pending, not visual acceptance. No deployment or migration pins changed.


## F145 management handoff — E owns future upper-platform UI, F retains ingress/game assembly
Exact candidate, API/security/dependency and evidence handoff: [f145-e-platform-ui-handoff.md](f145-e-platform-ui-handoff.md). F143 unchanged; F144 game-only successor. No new platform visual scope, no deletion, no second authority. Independent platform design confirmation then E implementation, F exact mature intake. Game UI and other mature integration continue independently. Prior nine-layer/visual evidence remains.


## F146 — street-internal home and registration restoration
Actual ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0, CRC clean. Exact index.html SHA256 bedaf66f942b706083f421af67eec5ca03e16221496df843f6a3ffa8a8bde487, new.html f926c44498a3fa1c4bcfb5eaad9d3e7282d348053a69b2943483e30e4b27f258, theme.css b122a4563ae5d06b99302ad43b7cbd9d72a247796d0bfd806964a8e80a1d0964, screenshots/home.png f662de684cc68c63cee5955baf322c1c93c135d20685d82c5e6b93a4db97b933. Visually inspected original home: guest career header, compact 352px logo, credentials/preview role choice before TOP, wide real ranking region, divider and credit. Native account-entry now guest header + true credentials before true TOP, distinct new shop page with original guide and genuine 25-icon selector, no preview actor picker, no password persistence, fake remaining slots/decision date/audio/CPU, demo ranks or preview links. Old historical D98 capability fallback keeps forms; genuine owner five category remains. Mobile local ranking scroll and touch target, separate registration clears secrets on navigation. Existing public list/survey/news/library/lord and all registration/ACL/CAS assertions retained; native test now uses guest navigation/registration and captures desktop/mobile home/new, no POST/revision change on navigation and logout cleanup. F81 clicks real registration link. Await own CI/real captures, no visual acceptance yet. new.html has no supplied PNG; compare HTML/CSS and request original render evidence, do not invent screenshot. This is street-internal gameplay (F), not E upper platform; no platform files changed.

## F147 — original stock.html/stock-empty.html whole warehouse composition (candidate)
Source ZIP exact, stock.html SHA256 9ae16389d95c527cd773b3a1714801a4907b9b23ad403a8e3c94beb00e1e55a7, screenshots/stock.png 2fee9885930ee3afb9479099b17aa2967e17850b69624e68b10abb0f73ea244a visually inspected. Restore two compact tables, divider, true category icons, source column order, product links directly opening the complete detail. Header rank/points only from validated A49 full balance; native old snapshot absent fields hidden. Reuse exact existing market survey graph validator for the full warehouse graph, allow only three known raster names and exact raw source widths/text, reject altered full projection; legacy projection keeps text, not guessed graph. Actual mutations use the existing exact detail action factory (discard/showcase/USE/market), no extra duplicated inline forms in native list, no new command/publisher. If detail unknown, separately reviewed existing actions stay in compact fallback, never invent details. Existing D98/controlled harness legacy layout remains. Native source scene links directly to full detail, back focuses actual item, no POST/revision changes. Native Chromium actual original command assertions retained, adapted to new detail location; new stock desktop/mobile captures, source graph/category verification, strict tamper test. No fake data/rules, no platform change. Pending exact CI and actual visual comparison, source status/points only when full authority. 

## F148 — mature D139/D140 source registration disk closure (candidate, not admission)
D140 ca7d68bb003ae6dcb87fdc1f4fd325e35bc78531/tree451eba251896546026b930cdd5894a69ba9c0d2d raw [47348085971/job145092963738](https://github.com/Prysline/akimono/actions/runs/47348085971/job/145092963738) stable-multi 12/12, exact D109 test and all five registration tests pass, zero fail/cancel/skip/todo; D155 2dfbf690c2b90f0f661a9e21b3ef968b36d596e2/tree029ac199503d6f410100cef5b4840830f529350d actual PR merge 305918a0f5575c2a121ab5582f8854d748c35436 same tree parents formal baseline 08fdd3b31ff130e66d0337360430fda3d73fdc8d+D155, raw [47412294401/job145318739177](https://github.com/Prysline/akimono/actions/runs/47412294401/job/145318739177) Node1634/1634 all zero Perl2829 PASS, D152 private multi-store actual v2 save reload ok1041 and D109 ok1242. D155 fixed replay-verified object/disk-clock red in D; NOT F proof/second store formal publication. 
17 exact dependencies match mode/blob D140/F147. Select exact stable-registration-play blob 15c415d2e3f9c2fb9f1dec75267792febb878ac4 (also D155), D140 test blob 578955943a4b1a3f400aee1161ea7f15ad7f25d0 reconstructed by adding only D139 import/variable/27-line controlled disk assertions to F, exact equality checked. Add exact D140 projectRegistrationAnnouncement helper to F disk, reuse existing single-owner announcement; preserve F career use/wholesale and all gates. Actual shared projectIndependentSourceFileWrite already present; no IO, no second authority, committable:false, worldStateWritten:false. Preserve source NOW_TIME vs DTlasttime, exact play/log order, backup/generations and invalid prior clock/review rejection. Existing f71 focused and full Node already run registration tests; F exact raw pending. 
D155 new actual multi-world replay/canonical disk/save lineage cannot be blindly copied: F current registration command0331d5d19ff70ab704e24fab2e754b0c586773f9 vs D155795ba84f878b09926678021fa1a342e8a0122907, F history2a96bea050a8f0f5d15a51845138d6822e321446 vs D155a08616cc7d10604ca3638bc809cb52697ef346e8, plus F disk/career, F registration publication and D147–154 source effects. Need exact D141–155 function closure/replay contract merge, not wholesale. D162 scoped read source still own CI pending, B40/41/42 own raw queued. Preserve D96 migration and C140 ordinary clock reds. No platform visual changes or deployment/migration pin. 

## F149 — original item detail whole page (candidate)
Physically read original item.html SHA256 6afffa7b5095f41d248779dde3f2bfb67bd4aee774d537e57fbef9d5bba47bf5, item-books.html f9d5249cb893de886e6051965ea9dd52f81caaab230d75e200bf1e9de9a97f73, item-herbs.html a449f5064ac402f0daa82481fca5041fae050ca12d9b81a4e36d90d05b74302d, item-toolkit.html 425aa2d750db6dc2276e56d6ba15189e43a96861e8daebe98cfea1fc30093c08, item-use.html fcf44fa51f86bccc7ba3044bd73a7bb0988554d7364ea85c1c3adbaa33df0b99. No supplied original screenshot for these pages; reference is source HTML/CSS, not generated fake screenshot. Actual F item pane restores centered item/type icons, dark olive label facts table, source ordered showcase/discard forms and named actual USE navigation, top/bottom return, mobile wrap. Same source details, real offer, item/actor/revision guard, safe source description text/B, exact form node/handler, no fake offers or mutation in navigation. Full owner marketItems graph validated with existing F147 exact graph validator; unknown/legacy uses original validated text. Old generic full detail card removed for native. All prior functional tests adapted to semantic table & exact controls, adds original named offers count and desktop/mobile full page captures; no source screenshot/final visual acceptance yet. Separate USE execution form composition next, no E platform files changed.


## F150 — game UI selected source USE form (candidate)
Source archive exact and coverage item-use=63/1, no original screenshot; see f122 independent UI inventory. Actual native existing offers use a single selected page, exact same form/API/actor/ACL/CAS/receipt and reviewed USE guards; legacy fallback unchanged. Existing list, named detail route, denied state, return and result preserved. Browser and F81 adapted to exact new navigation while keeping source values, request payload, revision, ACL, replay and all existing functional assertions; desktop/mobile source #63 captures requested. New CI not yet evidence. F141 direct original HTTPS job145319690188 1/1 and B37 army job145319690284 24/24, zero fail/skip/cancel/todo; F142 offline-D80 job145340554097 and offline-D101 job145340554111 each 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT, historical migration safety failure still present, not bypassed. F143–149 jobs were all queued on pre-work refresh, no artifact listed for those runs, no new visual acceptance. F149 starting HEAD b194e257c27e9597e9513a499b19e8a5d2a8f582/tree f98f364373721405cfe4e7a65446abce3cd9b3d0. B latest observed B47 80faf701a2b4657cefade0a08d05e5006b589295/tree19302be6dbd41265ff4a5da3a4f210072e45f174 not mature merely by ref. No D/E/B core intake, migration pin, other branch, platform, frozen source or publication change.


## F151 — native market list / confirmation / committed receipt
Source UI inventory updated with exact source archive HTML/PNG evidence; real owner market offers now compact original four-column table and single selected buy page, same validated item/shelf/price/presets/custom count, CAS/auth/receipt, denial and unknown contract; actual receipt uses committed economic fields only, same actor. No player-store trading or new backend authority, public market/legacy unchanged. Native Chromium + F81 controlled career purchase navigation updated, existing exact payload/ACL/persistence assertions retained; add desktop/mobile list/buy/result, true fields/back/no POST/focus/receipt. F51 extracted renderer supplies capability/selection variables missing after F150; not claiming CI-confirmed red or test pass. F150 6b5d68ec32dfab964f3ffe1f725c0b4a0d8b4f38/tree44a1498f68e6cfeb170fb6386785f10d4c23feb4 run47426797009 queued at refresh, no F150 own raw/visual acceptance. No formal publish/merge/migration or platform change.


## F152 — original shop-a/shop-b/shop-c owner read composition (candidate)
Exact recovered ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0, CRC clean. Read original shop-a.html, shop-b.html, shop-c.html and theme.css. Actual native owner: centered search controls, source eleven categories with original icons and current server filter, compact original five-/four-/seven-column tables, source item rasters and existing validated survey graph. Existing navigation labels retained for accessibility. Category and search use existing exact read selectors; no inferred pagination/price/stock/owner, no peer buy, no fake rows/POST, no change to client DTO or server. Public/legacy branch unchanged. Mobile local table scroll; original a/b/c supplied HTML/CSS but no source PNG. Browser assertions retain earlier fields, ACL and revision; add real category selection, exact rasters, actual survey values and desktop/mobile three-page capture. New CI and actual render pending. No platform, core or migration change.
F151 exact run47427947431: raw Node job145373294728 1894/1894, Perl145373294841 2829/2829 (88 files), native145373294436 HTTP3/3 + three ACTUAL_COMMERCE_HTTP modes + F81 controlled1/1. F150 Node145369307331 1892/1894, fail1 skip1, F51 renderer ReferenceError; successor full Node passed. F151 offline D80/D101 jobs145373294784/145373294592 each 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT, not bypassed. F151 native artifact15901180803 downloaded, 7388677 bytes SHA256 c71db9467d1c1d3ca7b964148824989dcbe88250c98d4c5a2be46bc06543794d, CRC clean, 69 PNG decoded. Not full visual, independent player or release acceptance.


## F153 — source balance and procedures page composition (candidate)
Source ZIP SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0 CRC clean. Read balance.html 7e55cc85ca022c3a937ea70687c85a32524c73b2f11c8eb6e8bbe47f81f92aab, other.html ed73fec52a653d10a96c65e2b9c4a25c5af88e70d624abe11576eee003232c9a and inspected original balance.png 2faa61f03d17cb251df5dfb5df8f4959a5964331cc31ce3683efbf9497a211a5. Actual native balance compact source-ordered paired ledger, same validated shop/clock/common and A49 full fields; missing full owner values absent, raw popularity/garbage labeled rather than guessed bars/percent. Existing owner artwork and legacy projection unchanged. Mobile stacks pairs, no overflow; native full b.mobile omits previous ledger. Procedure source sections explicitly unavailable where no formal contract, no disabled fake forms or CGI action; existing true password change only, existing security and response handling unchanged. Original other.html lacks password preview; current supported password is retained as a necessary integration adaptation. Browser new captures and exact source field/absence, decoded art, real navigation no POST/revision assertions; no existing gameplay assertion dropped. Not pixel-perfect or release acceptance.
F152 exact run47463873061 native145495723272 HTTP3/3 three modes+F81 1/1, Perl145495723279 2829/2829, Node145495723454 1893/1894 fail1 skip0: historical P3 #66 advanced source recipes source period budget exhausted minutes0 boundary59 remaining69771 (tick support line56), not new UI assertion. No RNG/clock/period budget alteration or hidden retry. D80/101 145495722920/145495723367 same D96 UNREVIEWED_ACCOUNT_ENTRYPOINT, not bypassed. F153 new CI pending.

## F154 — exact B47 private dragon target identity source closure (candidate)
B47 80faf701a2b4657cefade0a08d05e5006b589295/tree19302be6dbd41265ff4a5da3a4f210072e45f174, [47424378542/job145360925621](https://github.com/Prysline/akimono/actions/runs/47424378542/job/145360925621) raw exact checkout, 6/6 fail/skip/cancel/todo0, original Perl detail and parent differential; normal owner contract rejects duplicate/missing target (raw Perl last-row identity and missing alias not approved). Exact 11 source/test pins checked in B47 and F153 trees, 5 same/6 absent, no differences; add six missing source/probe/test blobs and two exact B docs, no prior file overwritten. Original source read-only private detail summary, bars, race/retirement/cooldown, wrong town/owner/sex and absent vs ambiguous identity tests retained. No formal dragon endpoint, auth/session, source clock, mutation or publication; requires D authenticated committed common source and verified actor/ID before player UI. F exact dedicated 11-pin/6-test job and full CI pending. B45 raw 47423641905/job145358362668 4/4 all zero, but closure 14 paths = 3 exact same, 6 absent, 5 different (army personnel, army view, palace mission, command draws, solo sort); do not overwrite F career/guards or copy dispatcher without dependency closure. Preserve prior F141 army pins; mature B45 intake requires precise B42-44 and F/D adapter integration. F153 run47492173759 in progress on initial refresh. D155 whole lineage/replay/CAS/save/verified object and D164/170 still outstanding; no global authority or deployment/pin changes.


## F155 — source sweep whole-page attendant and actual operation controls (candidate)
Original recovered archive exact SHA256 7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0 CRC clean, sweep.html 592c9f46a5695a5ced4a731afe2ee1459a147e9de30e4f7a0e44268f04d0e37d read. Source centered 48px cleaner portrait/advice and one quantity/custom hours form; use exact approved existing image/kao/kaosweep.png (manifest SHA256 5cda57aac3a6db4c2fcb782dde692408c621b39c61c6b0fffefa33bf395ce1d5) only when native capability and actual authenticated sweep DTO. Clear on identity/unknown; no new asset route. Preserve original server options, availability, garbage/estimated time, existing exact requestedHours/expectedRevision form/CAS/receipt; no local sweep formula, new operation, fake eligibility or auto-submit. Browser asserts initial/real post-discard read, source portrait decode, actual options/advice, visible form only if offered, no POST/revision side effects and new desktop/mobile captures. Existing actual HTTP positive sweep remains independent; new read-only captures are not positive browser mutation evidence. Mobile password label alignment adjusted from F153 actual screenshot. No E platform change.
F152 native artifact15907209099 actual download 8651854 bytes SHA256 5fac5c32be9cb59f3bdd7bc782b7d9c005177bedf12a58ec247810f9ce073aaa CRC clean, 87 PNG decoded, 18 new three-mode desktop/mobile street-products/street-shops/survey screenshots viewed; source compact tables/icons visible, narrow survey needs local horizontal scroll, duplicated page launch headings and broader frame fidelity remain. F153 actual native145587167364 HTTP3/3 three modes F81 1/1, Perl145587167350 2829/2829; artifact15921052096 downloaded 9544154 bytes SHA256 ad279b753e5645c60cf25027d5eb800a318250f1e91a8b2b579f1b218fcf27c4 CRC clean, 99 PNG decoded, 12 new balance/procedures viewed. Actual source balance layout is paired; mobile stacks, incomplete owner values absent, raw popularity/garbage not fake bars. Procedure portrait-free unsupported labels still no action. New screenshots are controlled, not full visual/ordinary-player acceptance. F153 Node ongoing at refresh, F154 dedicated source and F155 own CI require exact raw.


## F156 — B53 WIS and street menu source closure (candidate, not player wiring)

B53 `89f6993987290dcbabede615bb3a8d9f9242ffd1` / `e39bbd9e9ed024341beeb83efa274484744609b1`, raw [47492326968/job145587645015](https://github.com/Prysline/akimono/actions/runs/47492326968/job/145587645015) 9/9, zero fail/cancel/skip/todo. B54 `c110f391c8210727cc25e62fa2f65c3ff40c126f` / `e0da0b837fe53f7ecd4d4be3aa6d254b5e5430f9` and F155 exact nontruncated trees compared: 12 source/test pins, 4 same, 8 absent, 0 divergent; eight exact blobs and B manifest selected, plus F-specific exact-pin CI retaining all nine tests. Existing sources unchanged. Original ordered active shop list/self selection, single unread mailbox overwrite, source 60/72 limits, read-then-delete (even empty), unknown vs confirmed absent, scoped actor/revision/world/street/mtime, structured text (never raw HTML); no IO/auth/CAS/publisher in this closure. F has source producers/tests only; no new endpoint, owner admission, message submission, receipt or visual completion. D must verify current owner and committed subdata/clock, publish overwrite/unlink with recovery and return success only after actual publication. E platform/common authority unchanged. Street menu activity/board time source is not permission to fabricate data or open disabled features. F exact CI not yet executed at commit creation. D155 lineage/replay/CAS/save closure, B45 divergence and B47 owner wiring remain outstanding. F155 raw Node 1899/1900 (skip1, fail/cancel/todo0), Perl 88 files/2829 PASS, native HTTP3/3 and F81 1/1, B47 6/6; offline D80/D101 each 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT. F152 P3 #66 historical red remains under investigation. No formal merge, deployment, migration or re-signing.


## F157 — D155 complete safety source adaptation (candidate)

D140 `ca7d68bb003ae6dcb87fdc1f4fd325e35bc78531` → D155 `2dfbf690c2b90f0f661a9e21b3ef968b36d596e2` / `029ac199503d6f410100cef5b4840830f529350d`, 15 commits. Raw [47412294401/job145318739177](https://github.com/Prysline/akimono/actions/runs/47412294401/job/145318739177) 1634/1634 Node and 88 files/2829 Perl, zero Node non-pass. Actual merge `305918a0f5575c2a121ab5582f8854d748c35436` same tree and official+D155 parents. Reconstructed every modified source/test patch against exact D140/D155 files, then applied to F156; 16 existing source files + new owner-read-scope + 2 tests, 12 exact D blobs / 7 adapted F blobs. Nine nonmatching hunks were reconciled against F code, preserving F career, wholesale, A49 balance/showcase, ownerArtwork/ownerInformation, market survey and F70/F81 test paths. Nine key common dependencies exact. No frozen source, missing B postal/dwarf dependency or second core authority; the B postal/dwarf added sources/tests already match D155. See `f157-d155-lineage-intake.json` for exact predecessor/source/selected blob pins.

Complete D155 registration lineage, multi-shop replay/retained authenticated prefix, exact verified object and generation stage, disk clock split, read scope, password and login command contract enter one candidate commit. Multi-owner public registration, commerce, login and repass remain denied at D155 publisher boundary; no activation, no trusted managed startup opt-in, no new HTTP, no change to time/RNG/economics. F keeps F156 WIS source-only. Dedicated exact 28-pin workflow executes both complete registration suites, requires D146/D152 and F70 and zero non-pass; native F81 and full Node/Perl retained. Candidate not certified until exact F157 CI. D164/D168/D169/D170 and D96 migrations remain separate; no formal merge, public deployment, re-sign or migration pins. F153 raw Node1894/1894 all zero; F154 raw Node1900/1900 all zero, Perl2829, native HTTP3/3 and F81 1/1, B47 6/6. F155 Node skip was P4 bounded cow mortality experiment, still pending; F152 #66 historical red retained, no budget change.


### F158 — 圖書館原版整頁（施工候選）
- 原設計 ZIP SHA-256 `7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0`，直接實讀 `library.html` / `library-guide.html`：48px 館員圖、相鄰兩行說明、八章垂直索引、章節內返回及左對齊 PRE。維持既有 `/api/account/library`、真實章節與文字，不帶入預覽 offline.js / 假資料，不新增操作或權威。
- Native Chromium 既有八章文字、資產 bytes、revision / POST 不變斷言保留，新增桌機／手機索引幾何、圖解碼、章節返回位置與截圖。新 F158 CI、實際截圖目視待回讀，不宣告視覺驗收。街景真實人口／發展／NPC／共同資料仍須核心接線。


### F159：拒絕登入後的明確安全復原提示
C169 原始 47532495240/job145712574625 舊密碼 401 後第二次 fill 因表單隱藏/disabled 逾時。F157/F158 mutate 的明確拒絕分支刻意 mode=unknown、revision=null、hideOwner，保留原安全保護；既有 account-refresh 可重新讀取 status/commerce，只有真 guest 確認才重新啟用登入。F159 只補 OWNER_LOGIN_DENIED 提示指引；native F66 原十 POST 證據保留，追加真錯密碼 401、無狀態變更/秘密清除、顯式 refresh 無 POST、真正確密碼登入與資產保持、登出。新候選原始 CI 待核；不是 C169 重啟案例已通過，仍需 C/D 核對及獨立重驗。

### F160：B52/B53/B55 經 D172 來源選收
D172 exact e2fef417f65c26d43ef3ebd45e1d118522074c0f tree 08468e725aa87ca22077855fd4e84b75ae2d5578 原始 run47532295426/job145711964116 source 31/31＋street list 3/3，全非 pass 0；F159 actual tree 51 pins：15 same、35 absent、1 divergent（與 D 原 c85c71f… 完全一致，僅增加同一 paginate export）。F160 增量選收缺件與窄 alias、精確 manifest 及同一 focused job，F 自身 CI 待核。公會/街道選單、命令表單、明細、掲示板/WIS 來源可用；不增加正式 HTTP、共同資料 publisher 或 owner scope，不選 D171 V3 或 D96 遷移，不能將受控 source 視為已完成遊戲功能。


### F161：訪客圖書館整頁排他與 F158 實物核對
F158 artifact15937859417 實下載13258638 bytes、SHA256 3028288ca8f8dd05d077e0d415e278647136bae37a61de760ce218ac7f0ae428，CRC clean，128 entries/123 PNG 全解碼。目視三模式 desktop/mobile library index/chapter 共12張：館員、垂直索引及正文可見，但首頁 logo/登入/TOP/其他入口堆疊於圖書館上方，偏離原稿獨立頁。實讀原 ZIP library.html、library-guide.html、library-guide-advanced.html、library-rules.html（原 ZIP 無獨立 library PNG）。F161 native guestPage=library 排他隱藏首頁與市場、保留頂部首頁/註冊導覽及既有安全狀態；離開清除 public library panel 並取消舊 request，返回呈現既有真資料。保留八章正文、真 GET、原斷言、零 POST/revision 變更；新增桌手機排他及首頁返回斷言。歷史窄配對及遊戲規則/資料權威不變。新 CI/截圖待核，不宣告視覺驗收。

### F162：公開新聞及排名獨立頁
原稿 log.html/log-public.html/log-market.html/log-shop.html 的獨立整頁構圖；native guestPage=news 排除首頁、登入、TOP、其他共享區域，新聞/入賞/排名/爵位/首頁榜單仍走原有真 GET/DTO，離開失效舊 request 並清除新聞 DOM。保留首頁詳細入口、返回首頁、公開/私人範圍、原搜尋/資料/安全文字/交易斷言。增加 native 桌手機排他、爵位截圖、首頁返回及 revision 不變回歸；歷史非 native 配對不要求排他。僅 UI 呈現，不新增資料或遊戲規則。原稿完整分類視覺仍需後續核對；F162 CI 待核。


### F163：B56/B57 公告板成熟來源選收
B57 exact 1c99f59bec2a5ac7f0c59ae54a906588b8c6f291 tree 1afee017a35a496a5050c11bb65cd8e3ba7d9d9b, 原始 47670109525/job146147012936 15/15，fail/cancel/skip/todo 全0。17 pins，F162 13 same/4 absent/0 divergent；精確選收B56/B57兩個source effect與兩個測試、原manifest，F專項保持同17pins和15/15要求。此為源效果與safe scoped row DTO，非正式公告板HTTP/共同權威/提交，不向玩家顯示虛構資料；D/E真共同版本、鎖、CAS/history/recovery與F原稿真接線仍缺。F163自身CI待核。


### F164：E3.7.14 成熟開店版本介面與平台閉包
E14 994e6a8c48a51555af0386bafe75dde30efb3ccd/tree b0fed1b29f892b3adbaf8c6bbb961ff73f70120e；原始 V3 Push146147383859/PR146147401664 各2/2（D173 exact 歷史配對）、unit146147383577 79/79、full146147402831 1893/1893 + 2935 Perl PASS。F163 六路徑5 exact predecessor/1 absent、14 platform module 11同3更新，選收 E 唯一權威。既有 F128 job 更新來源 pins，保留79+2+1全部原斷言與F129 HTTPS；另加固定D173的歷史overlay專項，不冒充F native V3。新POST registration-revision 僅真master scope下讀取現有開店所需revision，不是admission/receipt/owner session；不啟用F V3，不換runtime/migration pin、不更改平台UI。D176/WIS實際核心與F相容閉包、E最新配對及正式接線仍待選收。F164 CI待核。


### F165：P 原稿全域樣式與首頁工程 UI 清理
實讀原 ZIP index.html、theme.css、home.png；截圖示範角色下拉與 HTML 真名稱／密碼表單不同，正式保留原帳號真登入，不造角色、倒數或容量。native 普通按鈕 #4D5B42／#f2eadd、輸入 #f0eadf、連結、focus、字級及手機；正常首頁移除常駐refresh/一般技術提示、重複新聞/圖書館/市場/商店街/行情/領主按鈕；原排名詳細置表格上方同列。真公開功能改由頂部街道文字入口至獨立公開資訊頁，風景本身仍未有完整真權威，不以假地圖代替；離頁失效真讀取請求。保留 fail-closed、未知結果及讀取失敗顯式恢復、真交易及權限，非native歷史配對保留。原 F66 實際瀏覽器定位器改正式導航，增加樣式/首頁排他/恢復可見性斷言，不減原真資料及交易斷言。新 CI／桌機手機實物待核，非64頁完成。


### F167：正式 UI 與原職業時間重讀契約
F81 controlled 的健康登入時間推進改用真原生 page.reload（不是工程恢復按鈕），保留原 source PLUS、revision4、商品78正價購買、後續職業／資產／原始POST各斷言，追加健康狀態不顯示refresh與重讀無POST。F166專項錯密碼使用原登入長度限制內的合法錯誤密碼，仍必須 HTTP401 OWNER_LOGIN_DENIED。無產品安全／遊戲規則更動，兩套新原始CI待核。


### F168：F167 原始紅燈與 F51 等價修正（共同制度 v1.1）
F167 exact feabe16283ec813f9f1907bb86fd7ecb3563bf89 / a7438d584e2dc2782d3e7e57fa21e00ecd5546a6，full47686973530 Node146200586620 1945/1946 fail1，F51 隔離 renderer 擷取未包含新增 requestAccountRecovery helper。F168 只修測試擷取真 helper 與真 recovery state、保留既有 malformed/denied/presets/custom-only 斷言並追加錯誤顯示恢復、正常拒絕不顯示。未變產品規則。F167 focused47686973532/job146200586595 raw1/1；native146200586925 HTTP3/3、三真 Chromium 模式含10POST/錯密碼復原、F81 1/1；source47686973472/job146200586690 31+3 全零；E14/D173歷史配對47686973600/job146200586699 2/2 全零；D80/D101 146200586878/146200587353 0/1 D96 UNREVIEWED_ACCOUNT_ENTRYPOINT保留。F167 artifact16002969768、16003317608 已確認 metadata 存在，實物仍待讀；不以metadata升格。F168新CI待核。


### F169–F170 delivery increment (2026-12-08)

F169 exact HEAD 749f91d231ef1b16fffd5be929f52da9741e4e15 / tree 2e323331a19ae372593d88882eb26da618d0d856: native shelf/owner presentation implemented; original-focused native artifact 16046397771 visually reviewed; Node 1946/1946, Perl 88 files/2829 PASS; native HTTP 3/3 and F81 controlled 1/1; D80/D101 D96 remain red. F170 native navigation/presentation only, existing authenticated target and mutation authority preserved, focused assertions added, candidate original CI and screenshots not yet obtained. R5 UI partial; no changes to D/E intake, gameplay, save, migration pins, independent acceptance or formal release. R0–R7 and outstanding nine-layer scope remain open; PR #28 carries exact recovery evidence.


### F171 original stock/sweep increment (2026-12-08)

F170 native exact artifact 16080521494 (SHA-256 b47e730b79d25d29e933ec7c147bfaed840985681649d0092e3907ee191b9243), 16 PNG decoded; owner mobile five categories and closed desktop directly reviewed, focused 1/1, Perl 2829 PASS, native HTTP 3/3 + F81 1/1, source 31+3 and historical pair 2/2. F171 native stock-empty/stock/sweep presentation: omit empty storage section only in native, retain sale filter and real rows/actions, source empty text, focus-restoring category selection and named focusable table regions, late native capability warehouse repaint, source cleaning attendant/form labels while retaining true availability/options and existing CAS. New exact browser coverage/screenshots pending. No 64-page or R0–R7 closure claim.


### F172 exact regression repair (2026-12-08)

F170 Node 1946/1946 all nonpass zero. F171 native original UI 1/1, HTTP 3/3 + F81 1/1, Perl 2829 PASS, source 31+3 and historical pair 2/2; full Node 1943/1946 (2 failures and one bounded cow mortality skip), F71 last group 28/30. Both failures are the isolated F45/F132 renderer harness lacking DOM dataset support, not a native browser failure. F172 preserves the existing assertions, extends the minimal DOM fixture and adds a real native renderer branch test of storage, empty filter, blocked view and focus restoration; no product rule/implementation change. New exact CI pending. Independent rare-event acceptance remains open.

### F173 D176 WIS native core candidate (2026-12-08)
F172 exact Node 1947/1947 (all nonpass zero), F45/F132/F172 recovered, F71 focused last group 31/31, Perl 88 files/2829 PASS, native HTTP 3/3 + F81 1/1, focused native original home 1/1. D80/D101 D96 remain 0/1 each. F173 selects D176 source projector and signed history/disk/lifecycle/HTTP closure in the F branch, with exact native test and dedicated Actions job. See f173-d176-wis-intake.json. Not yet tested on F; broader D171 views, D177.1 discard, D178 buy, E pairing and player UI remain pending; no formal baseline merge or independent acceptance.

### F174 D177.1/D178 managed multi-commerce intake (2026-12-08)
F173 exact native WIS 1/1, Node 1948/1948 all nonpass zero, Perl 88/2829 PASS, native HTTP 3/3 and F81 1/1, original home 1/1, HTTPS 1/1, E historical pairing and unit evidence only. D80/D101 D96 remain red. F174 adds scoped authenticated owner commerce prerequisite, multi-owner discard and positive-only wholesale via existing publisher, signed history and disk; narrow capabilities, other multi mutations remain gated. Exact D171/D177.1/D178 native tests, D177.1 WIS file corruption extensions, focused GitHub Actions and manifest f174-d178-multi-commerce-intake.json. New F exact CI pending; not UI, formal merge, independent acceptance or actual E20 pair.

### F175 D179/D182 core intake (2026-12-09)
F174 exact native multi-commerce 6/6, WIS 1/1, Perl 88/2829, native HTTP 3/3 + F81 1/1, home 1/1. Full Node canceled at the 20-minute job ceiling after 919 reported passes; no final statistics. D96 historical migration denials remain. F175 selects D179 reviewed zero-price wholesale and D182 scoped multi-owner sweep, same publisher/history/disk, 9 core paths with F adaptations, exact native tests and source contracts; manifest f175-d182-zero-sweep-intake.json. Node job ceiling 40 minutes only; no test budget or gameplay change. F175 CI pending, no formal merge or player acceptance.

### F176 D183 showcase core intake (2026-12-09)
F175 exact Node 1954/1954, Perl 88/2829, zero/sweep 3/3, commerce 6/6, WIS 1/1, HTTP 3/3 + F81 1/1 and HTTPS 1/1; D96 historical migration denials remain. F176 selects D183 clocked multi-owner showcase with same authority and historical single-owner wire, exact native and source log differential; manifest f176-d183-showcase-intake.json. New CI pending. No UI, formal merge or real-player acceptance claim.

### F177 D184 first gift core intake (2026-12-09)
F176 exact Node 1955/1955, Perl 88/2829, showcase 4/4, zero/sweep 3/3, commerce 6/6, WIS 1/1, HTTP 3/3 + F81 1/1 and HTTPS 1/1; D96 historical migration denials remain. F177 selects D184 clocked first gift #79/0 only in managed V3 2–12 shops, same authority and exact native test; manifest f177-d184-first-gift-intake.json. New CI pending; D185 variants, UI and formal merge not claimed.

### F178 D185 gift variants core intake (2026-12-10)
F177 exact Node 1956/1956, Perl 88/2829, first gift 1/1, showcase 4/4, zero/sweep 3/3, commerce 6/6, WIS 1/1, native HTTP 3/3 + F81 1/1 and HTTPS 1/1; D96 historical migration denials remain. F178 selects only D185 reviewed #79 USE 1–4 in managed 2–12 owner scope with the existing authority and exact source/native tests; manifest f178-d185-gift-variants-intake.json. USE 2 positive is controlled Perl only; lawful native ten-voucher acquisition not proven. New CI pending; no formal merge or player acceptance.

### F179 trusted multi-owner commerce UI (2026-12-10)
F178 exact Node 1957/1957, Perl 88/2829, gift variants 4/4, first gift 1/1, showcase 4/4, zero/sweep 3/3, commerce 6/6, WIS 1/1, native HTTP 3/3 + F81 1/1, HTTPS 1/1; D96 two migration denials remain. F179 validates observedAtSeconds against DTlasttime and uses it for owner clock/balance. Independent narrow capability gates on buy/discard/sweep/showcase/gift map/gift variants, same-response revision and connected form checks, no generic multi USE or peer mutation. Scoped wholesale read uses existing reviewed actor and clock, exact row matching. New adapter tests/CI pending; no claim of browser, real player or formal merge. WIS player form/menu, mobile clipping, E/F assembly and original inventory/nine layers remain open.

### F180 WIS player form/send and C178 mobile summary candidate (2026-12-10)
F179 CI still queued on intake; no positive result inferred. Original approved wis.html/menu.html and frozen inc-menu.cgi/pinned-wis.cgi reviewed. F180 uses explicit authenticated WIS form read, source recipient order, original help/warnings and exact send command with suppressMenu receipt; no automatic mailbox consumption or invented activity list. Menu consume + original LoginMember 120-second/order/cap behavior remains pending. Narrow responsive summary wraps all authenticated cells in source order; new mobile geometry assertions in existing native Chromium suite, no existing assertions removed. New WIS adapter tests pending, real WIS browser/send/menu acceptance remains open. No formal merge, no full UI claim; original 64 pages/C shop/nine layers remain.

## F181｜回歸閉包修復與交付優先校正
F179 exact 1956/1959，F180 exact 1957/1961（fail3/skip1），相同 F51/F55/F63 renderer harness missing allowsCommerceMutation；保留歷史原始證據。F181 接入實際 helper/currentCommerce 及 same-response/revision/connected fixture，保留原有原版與回歸斷言並補未審旗標／舊 view 拒絕；只改測試及現行玩家指引、合併責任，無 runtime/原版/遷移變更。F180 WIS 2/2、多人 client 2/2、Perl 88/2829、native HTTP3/3+F81 1/1 原始核證；不是 WIS menu/LoginMember 或真人驗收。F181 CI 尚待核證，成熟正式閉包優先，不直接合併歷史 PR。

## F182｜E30 成熟來源身分一致性選收
Exact E30 source/test blobs selected from verified E29-compatible predecessor; see [F182 intake](f182-e30-source-identity-intake.md). Reuse initial local identity, confirm every OtherDir member, reject observed drift/disappearance, no retry or substitute. Current F unit count 79→81; existing native V2/master and fixed D173 overlay assertions retained, source pins advanced only for this explicit successor, historical results and migration pins unchanged. No global CAS or formal platform activation. Standalone source closure is independent of full player assembly; formal delivery only via normal PR and necessary CI.

## F183｜成熟正式合併及原始回歸核證（2026-12-10）
PR #30 正常 merge、正式 HEAD `5326944a31b8ed8d5efe10a12494d4064d4747cb` / tree `76893392ac1d29c1e3e1d80cdaa9aca38d7af5a9`, exact parents historical formal `08fdd3b31ff130e66d0337360430fda3d73fdc8d` and delivery `f2bad9a021efed76472599a9b0e095707d727bb8`. [Actual CI](https://github.com/Prysline/akimono/actions/runs/48467489577/job/148883109935) checked out synthetic `74796c02f489a22f7141b9740c1f295585d01371`, identical tree and parents, Node 1337/1337 all four nonpass zero, eight identity tests ok83–90, Perl85/2456 PASS. Full existing required workflow success, normal PR clean and exact-head merge; three new paths +280/-0; exact three blobs match F182. No active platform, account runtime, migration or deployment added. Formal source-only closure, not player-version completion. Full formal/F182 trees: 897 F-only added blobs, 65 differing, zero formal-only; no whole formal branch merge into F or other workstream mutation needed. Future delivery uses new formal base, preserves historical pins.
F181 exact Node [1961/1961](https://github.com/Prysline/akimono/actions/runs/48466564225/job/148879972112) and F182 exact [1963/1963](https://github.com/Prysline/akimono/actions/runs/48467306467/job/148882495741) four nonpass zero; F51/F55/F63 recovered, E30 new cases pass. [F182 E pair](https://github.com/Prysline/akimono/actions/runs/48467306467/job/148882495713) 81/81+V2 2/2+master 1/1; historical D96 two reds retained, F180 cow no-hit skip not rewritten. Ordinary CLI natural time defect C188 remains D-authority dependency, no new clock or private port activation. Next priority: actual player closure assembly and independent normal PR deliveries, not endless standalone source PRs. D187–189 request publication needs narrow compatibility, E33 controlled pairing not public player wiring. Full original coverage/C shop layers and player acceptance remain distinct. [F183 merge receipt](https://github.com/Prysline/akimono/pull/28#issuecomment-7579861703).

## F184｜D186–D187 私有簽署來源檔案觀測選收
依相容差分接收同存檔目錄、既有簽署世代及來源 play tax header、fresh explicit absence-only coverage；legacy unknown，實體空檔亦不等同 absent。七核心檔案保留 F 職業、批發、WIS、店主資訊，選取原 D169/D187 兩個受控測試、不覆蓋 F registration suite。見 [F184 intake](f184-d187-local-scope-intake.md)。尚未取得新 F CI，不開 startup/HTTP/request mutation 或另造權威。D188/D189、E33 待依賴收束，普通玩家自然時間及 #25/三書製作缺口仍未完成。

## F185/F186｜依賴所原生正證及 WIS 明確選單入口
F185 exact 60784f6c0f19601d44a6fd27690337e50af018a4 / tree350440c9a34a9ae6d10ba44a564f5cbc8f2721fc [native request/E33](https://github.com/Prysline/akimono/actions/runs/48563153547/job/149210628320) D188/D189 2/2 and E33 1/1, all four nonpass zero; F184 Node 1965/1965, D187 2/2; F185 D187 2/2 and Perl88/2829. Historical D96 remains. F186 adds explicit reviewed menu mailbox receipt adapter and player button on the existing D176 POST, present text, confirmed absence same revision, owner/expectedRevision validation, no background consume, no auto retry, no second authority. Manual menu read is a limited compatible UI intake, not the complete original page-render menu boundary or LoginMember. Native controlled V3 browser and unit tests pending. Ordinary CLI, natural time, three book production, dairy, full 64 pages/C shop, E master and R0–R7/nine layers remain open. No formal merge/deploy.

## F187｜F185/F186 全量正證、頭像一覽原稿還原與 D190 選收
F185 exact Node1967/1967；F186 exact Node1969/1969、Perl88/2829、WIS client2/2 + V3 browser1/1、D188/D189 2/2+E33 1/1 四非pass零。兩批各24success2歷史D96failure。F187 source icon.html 25 exact ZIP images / numeric five-by-five, source new.html choice wording; inline read-only Web gallery, close/focus/escape/mobile and native screenshot tests, no registration command or random icon expansion. D190 B71 exact 19 pins (10 existing,9 added) and original scoped11 tests selected, no runtime hookup/global authority. C192 independent exact F184 ordinary training kit acquisition and restart 1/1; 4 USE denied not training production. Ordinary natural time, production, full WIS/LoginMember, request HTTP, global common, all 64 pages/full C shop and E master integration remain open. F187 new CI pending; no formal merge or deploy.

## F188｜原版製作名單正式帳號介面入口
F187 Node1977/1977 Perl88/2829, B71 11/11, original home incl 25 portraits1/1, WIS3/3 and request/E33 3/3 raw exact; 24success2 historical D96. C194.1 independent exact F186 2/2 ordinary WIS404 (not completion) and controlled managed overwrite/reopen/consume once. F188 actual native account staff.html guest/owner footer and historical credits, no API or mutation, no credentials in source URLs; original attribution and source skin + ZIP title historical distinction, same approved guide. Existing F166 native tests extended without lowering. New CI pending. Natural time/production/full WIS/request/global common and full original UI/E remain open.


### F189 — error.html confirmed rejection presentation (candidate)
Approved ZIP SHA256 `7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0`; directly read `error.html` SHA256 `15812e1a17fea6c6f789738115d0c4b8b74da8a1ec4b2cb8095d24e75957b553`. Source centered ●錯誤報告 and message; restore heading only on confirmed server rejection, retain actual localized safe response and explicit refresh; do not copy example shelf error, sample clock or menu when identity is unknown. Unknown outcome/no-resend, secret clearing, fail-closed state, revision and existing API unchanged. Existing F166 real rejected login regression extended for error heading, actual text, mobile containment, explicit recovery, no extra POST and removal after recovery. New exact CI and visual artifact review pending; no full visual/ordinary player acceptance claim. PR31 source closure formally merged separately, not a race player runtime.


### F190 — original sc.html and main-full.html compact shelf navigation; actual error screenshot cleanup (candidate)
ZIP SHA256 `7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0`, sc.html `7f04ae7285e79c101f135f39947a0b289d965928bfd968e8d2196e65038f47c7`, main-full.html `36e64ba61d0709926db1294c56f3a4e34203ddbcc07cf7a4e653986555ae55a5`; frozen inc-sc.cgi `2e328443f3f83bd862f56a540e1357b31917651d`. Existing compact shelf now links positive-stock items only when same-response reviewed warehouse detail exists; reuse actual item page/forms, return to originating shop/shelf and focus. No credential query, new API, price/stock authority, mock data, or change to existing remove command. Existing full-owner shelf rendering remains separate. Browser test retains all F166–F189 assertions and adds actual starter voucher listing/removal through native HTTP, source price/stock/asset, read-only detail and return, desktop/mobile screenshots. F189 artifact 16561716466 downloaded SHA256 `0cc765c8922a63dcc8d9499438743176b734e36a3847f0a4dabf7acd7f2fedc7` CRC clean, 26 PNG decoded; two login-denied screenshots viewed, duplicate marker, homepage logo and disabled market visually confirmed; cleanup hides only those presentation elements on confirmed denial and retains recovery. New F190 CI/artifact pending; not full source shelf/mobile visual or ordinary player acceptance.


### F191 — compact native shelf source mobile labels (candidate)
F190 exact browser 48861482124/job150253274075 1/1, actual listing/removal and read-only return. Downloaded artifact 16563386304 SHA256 `35a02ca4eff851d55225cf1a65b75e3c0e6f241527467a617af93e89274c0e85` CRC clean, 30 decoded PNG; inspected source shop/detail desktop/mobile and mobile denial. 390px listed shelf had stock/actions beyond horizontal scroll; F191 uses frozen inc-sc mobile per-cell labels (same data and action nodes), two-column narrow layout, empty shelf hides only empty cells, desktop table unchanged. Correct detail bottom return label to actual origin. Exact browser adds 320/390/640 geometry in shop and standalone shelf, standalone return/focus, actual mobile removal; no authority or source changes. New CI pending; two-column arrangement is responsive adaptation, not claim of byte-identical original HTML or full mobile visual acceptance.


### F192 — E P05 approved homepage exact closure into F HTTPS candidate
E44.1 `f16ea7e98bb648e6aeb0e314e2573369946a4bcc` tree `76887ae12e1da83c3b767926b9cb373fa98b4c88` exact P05 asset and actual D111/E/F overlay browser 1/1 + 1/1 four zero, run48866377301/job150270687839 raw64519. E artifact16565891949 SHA256 d814ab1aac1f1a54ea281fd791c21fb8c0f2c6baadf938d6cf2351f864dd9b8a CRC clean four PNG decoded; authenticated desktop/mobile viewed. Select 11 exact E-owned files only, no replacement of divergent E service/core/HTTP or DragonBalance code; existing F HTTPS map adds fixed seven P05 routes, retains old login/register/streets, direct logo and security boundaries. F129 home assertions updated only for approved replacement, existing TLS/CSRF/private registration/restart assertions retained. Dedicated exact-F P05 workflow reuses E test without overlay and runs asset contract; new CI pending. Original design attachment approval recorded by E, not independently obtained by F; placeholder map remains explicit, final hero/game intro/announcement/store owner entry pending. No deployment or formal merge claim.


### F194 — depleted compact shelf source cells (candidate)
C200 fixed F190 observed listed item #79 after legal gift USE/restart (warehouse row absent, source stock 0, no detail link, removal present) with four blank cells. Frozen `core-inc-sc.cgi` blob `2e328443f3f83bd862f56a540e1357b31917651d` renders compiled standard price, stock, current/prior sales for nonempty listings. Exact warehouse projection `54f25bc2149f90c0b70fe05c57fa32e231b89491` includes all 79 items in `marketItems`, filters visible rows by count/current sales/EXP. Preserve validated optional sales fields; compact owner shelf uses matching same-response all-item row only when warehouse is not blocked and filtered row absent; no guessed zeros, no detail or mutation permission from fallback. F166 adds actual starter voucher re-list/USE, both hosts four cells/desktop/mobile/no extra mutation and removal, keeping F190/F191 intact. C independent restart evidence separate; CI pending. PR32 attempt1 #66 budget red retained; same job rerun without changing RNG/budget/guard.


### F195 — exact original shelf scale and known-zero shop scene (candidate)
F194 raw browser 48954689992/job150569806308 and independent C204 48980128343/job150650775272 confirm numeric four-cell repair after real exhaustion and C true restart. C204 preserves a separate scale suffix mismatch: source `core-inc-sc.cgi` concatenates `$scale` for stock/current/prior sales. Existing F `sourceItemDetails` table compared with all 79 frozen ITEM scale declarations/default (exact pin 7a18185e98b32aee82ca1ce30d6f3c395157dbcb), zero mismatch. Apply to compact and full source shelf cells only, unknown remains blank, empty row unchanged; F55/F63 regression reads exact DSL scale and tests nonzero/zero. Actual F194 artifact16608842451 mobile scene still showed unknown-stock overlay after zero confirmed; fix scene lookup to reuse unblocked same-response complete owner item projection when filtered row absent; do not render depleted sprite or grant new detail/mutation. F166 regression checks 5枚, 0枚 x3, both hosts, no unknown overlay or sprite, retains prior tests. No D or E authority changes; new exact CI pending. PR32 merged source-only 38fe318e4c8d2c39d6311383a7bba79d1430185d, no runtime delivery claim.

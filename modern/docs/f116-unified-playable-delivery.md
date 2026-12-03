# F116 統一可玩版本交付清冊（2026-12-04 UTC+8）

依 P 最新管理方向：F 為唯一完整遊戲組裝及交付窗，D 保留唯一 GameCore、交易、身分、時間、保存及正式後端權威，E 保留唯一主帳號與多街平台權威。D 不必收回全部 F 前端或素材。F 無其他分支寫入及正式發布合併權。

## 固定版本與啟動

- 歷史有完整 exact CI 的有限可玩候選 F97: 9059d52d6d8f46de30059f632f59ea511579c82c/tree 0b275da4cb6f7688d1b6ae09b2361ab5d0e851ad，run 47164743897：Node1686/1686、Perl2829/2829、focused54/54、E配對1/1、D98 HTTP3/3、native HTTP3/3、三模式與career1/1。原始核證由 F106–109 保存7391111140，非本輪重跑；此舊候選不包含後續全部功能。
- 最新施工候選 F115: 3a77e785f6e50faef2faf08b66bef7ca1404a658/tree 1d036a39d50789bd0f6d72310593519e2ae1263f，run47200598554，尚無新通過結果。F116 僅本文件。不得把歷史可玩證據升格為 F115/F116 綠燈。
- 正式基線 08fdd3b31ff130e66d0337360430fda3d73fdc8d/tree9a6c0d5837042c276eda13f78394025016d332b5。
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
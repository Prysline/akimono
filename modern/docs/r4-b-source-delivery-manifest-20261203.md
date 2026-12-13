# B 窗來源移植交付清冊／收束候選 — 2026-12-03 UTC+8

## 固定版本與判定
- PR #18，唯一 B 分支 `work/r4-on-p3-baseline-20261125`。被盤點候選 HEAD `8c31736c2797ec0cd48e366280fc3df533f69bed`，tree `4fbfec198877d90acaad45e78136cebb3a7f592b`。本文件及 B-only CI 觸發補件不改任何 runtime、原版、測試內容。
- 正式 base `08fdd3b31ff130e66d0337360430fda3d73fdc8d` / tree `9a6c0d5837042c276eda13f78394025016d332b5`；D102 比對 `dbd4ac83ac80e6e814fe14f7e5ff8489f2103a4b` / tree `98dea54e59364076d10e037de6f57867942cc6f7`。三個 recursive Git trees 均未截斷。此為精確 blob 交付索引，不是整支 cherry-pick 指示、import 閉包已審證明或全功能完成率。D 欄 same 只證 bytes 相同，不證已接線；different 必須語義審閱；absent 不代表 D 沒有等效功能。
- 本次完整讀取 [最新交接](https://github.com/Prysline/akimono/pull/18#issuecomment-7355911508)、[前次交接](https://github.com/Prysline/akimono/pull/18#issuecomment-7352549082) 及此前兩份六優先記錄；既有來源 pin 清冊 [80 paths / 76 exact pins / 4 排除](r4-b-enabled-source-closeout-20261130.md) 保留。六範圍未發現需要重造既有核心的明確證據；此為收束候選、非最終 B 驗收，尚有三批原始 CI 缺證及既有適配邊界。正式整合、獨立玩家驗收分開。
- A56 [#22](https://github.com/Prysline/akimono/pull/22#issuecomment-7355976714) `884bf16195586382adfa1dcdf50ca600e8bf1b49`；C116 [#26](https://github.com/Prysline/akimono/pull/26#issuecomment-7355960069) `206c2fc70bd4c3e31ef6afcab357f032ed861be4`；D102 [#27](https://github.com/Prysline/akimono/pull/27#issuecomment-7356101406)；F [#28](https://github.com/Prysline/akimono/pull/28#issuecomment-7356110385) `116d6a560977034fc0408604db027c9108c0d95c`；E2.7 [#29](https://github.com/Prysline/akimono/pull/29#issuecomment-7356109338) `ae3429c2bed67647852ab1468a2a670dfa021f46`。他窗 HEAD 及最新交接摘要刷新，非本次全量 raw audit。D102 新 reserved-world 初始化、F 主導可玩候選試點，D 仍唯一正式審查/收錄及發布權威；B 不接管。

## 實際證據與缺證
本次重讀 full 46931402475/job143640753514、source 46931402371/job143640753982、R4 46931402695 全九 raw jobs。full/R4 actual merge `a222dd1e8a234a950f64180e29d341329e941b3e`，Git object parents base/c153864，tree `c7fa43ec53f6d09262c855234f6840c25d4d23bf`；source exact `c1538641627a82bd41bf5ed968f107f92fef95a4` 同 tree。JS1820/1820 (peer form 1123–1139)，Perl3273/3273 (98 files)，source50+17/67，R4 九組全過，JS fail/skip/cancel/todo=0。來源 pins 的舊日誌保留。舊 46915242804 #65/2 budget、46915660239 #66/3 B-41 debt reject 不消失，後者為真拒絕交 A/C/D 調查，不能歸類單純未命中。
| 新 commit | tree | 新增來源範圍 | CI |
|---|---|---|---|
| 2db8b7153c7860f299e6598841eec5979989dccb | 95d7fdf941e755cc2a0e2e7fcb262337b9016b99 | NeverR 5 oracle inputs | 無 run |
| ebd29ae6e5632f9b43d496aa2409a795aedb5edb | 2c70b4ebf0e22e7819a4234b1eb3a1dceffb440e | 宅配空選 3 inputs | 無 run |
| 8c31736c2797ec0cd48e366280fc3df533f69bed | 4fbfec198877d90acaad45e78136cebb3a7f592b | 郵局 delete wrapper 4 inputs | 無 run |

已按 commit (PR/all events) 及 branch 查 Actions，三個 head 均 0；最新 head check suite 只有 Vercel queued、check runs 0。未判定觸發失敗根因；B-only source workflow 原僅 PR event，本批加限 B push exact checkout，PR 原命令/斷言不變；共用 full/R4 workflows 不改、不替代。Node22.16.0/Perl5.40.1 可用，但本機 git ls-remote DNS 失敗，無完整 checkout、未執行新測試。三批 source/必要整合仍待新 CI，非確認缺陷或通過。

## 六優先功能包及交 D 依賴
| 功能包 | 選擇性收錄方向（下方 blob 清冊為準） | 必須保留的契約／未完成責任 |
|---|---|---|
| 1 外部 USE | original-r4-target-commerce-callbacks、reviewed-local-target-uses、reviewed-guild-advertise-no-guild-use、manual-commerce-events；見 [scope](r4-b-external-use-scope-20261202.md) | #62/1、#62/2、#65/0–2；完整同街 @DT 原序、合法 50 店、可信 guild 定義/actor/target、A 消耗/EXP、RNG/事件/副作用與 D 同次發布，不只傳 guild 成員。現有候選不可直接當完整 USE。 |
| 2 龍族 | dragon-* source/read/write/phase/producer/log/news；[dispatch](r4-dragon-dispatch-candidate-20261127.md)、[stale stable A](r4-dragon-stale-stable-policy-A-20261127.md) | 5 handlers/9 codes，strict NOW > clock、育成優先、雙 race 到期大賽優先、單 phase；初始化 JST 03/23/22、原 producer/pay consumer identity、共用 lock/replay/period。D 同一權威，F 原表單、C 正式玩家；禁止新增取消報名。 |
| 3 公會 | guild-*、guild ledger lifecycle、intelligence、board、peer purchase；[policy A](r4-guild-player-policy-A-20261127.md)、[ledger](r4-guild-ledger-lifecycle-candidate-20261126.md) | 共用定義、各街獨立帳本，空列與缺列不同、MakeGuildFile 舊 keys、native order/replay 未由 B 正式解決；可信角色/公會會員/名冊/treasury、負額生命週期；保留既有批准 A 政策及 raw 差異。 |
| 4 跨店交易、依賴所、宮殿 | guild-peer-purchase + buy-form（D same）；request-board + views；palace-mission；street-shop-list；[peer form](r4-guild-peer-buy-form-candidate-20261203.md)、[transport](r4-guild-peer-transport-candidate-20261202.md)、[palace](r4-palace-multishop-candidate-20261202.md)、[request](r4-request-board-candidate-20261127.md) | 買賣雙方與架位/庫存、原報價/稅/公會金庫、sendItemTime 1200 為未套基準，#24 3/4 再 peddle 1/2、peer 無 wholesale 再折半；表單和 submit gate 各自保留。依賴所三型四 command，嚴格 expiry、正常 ownership、現金/稅/收貨 cap。宮殿共享 DTtown.evt，六任務及扣物/爵位/下一任務，不擴舊 local ID1 入口。 |
| 5 住宅 | shared-house + views；[house](r4-shared-house-candidate-20261127.md) | 九正常 mode、結婚/撤回/拒絕/離婚、共同現金庫存、建屋/擴建、公私權限；原版正常 Reform→more，已讀 source 未見獨立外觀改裝 handler；不造價格或素材，核 approved A 與缺素材邊界。 |
| 6 郵局/宅配/交流 | letter-box, postal-views, dwarf-delivery/views, bulletin-boards, exchange-views, wis, street-menu；[NeverR](r4-owner-help-neverr-candidate-20261203.md)、[dwarf](r4-dwarf-empty-selection-candidate-20261203.md)、[postal](r4-postal-delete-wrapper-candidate-20261203.md)、[exchange](r4-exchange-views-candidate-20261130.md) | 同 revision 可信 common box/street/stable actor/time；countOriginalUnreadIncoming 不讀信、不得以未知當零；delete 必須明示 inbox/sent，inbox 同次標既讀及刪通知，不另外送 read；宅配空選須真可見表單，receive cash gate/DataWrite，拒絕/刪除不多寫。NoticeDwarf 原 common commit 早於 street tax reject 的非原子界線保留，不以 B 建 partial publisher。Wis 120s、原序、單筆覆寫消耗，掲示板 source paging/回覆/ACL。 |

已存在宮殿/軍隊/領主/稅務/叛亂及雙店/共同期末來源包另保留，見 [external files](r4-external-file-effects-contract.md)、[joint](r4-joint-candidate-publication-20261126.md)、[army](r4-army-town-file-persistence-contract.md)、[lord](r4-lord-independent-fiscal-integration.md)。共同文件/原生順序/鎖序、原子失敗與重啟、跨期/完整 EVENT 由 D 依實際 GameCore/WorldState/v2/HMAC/CAS/history/replay 形成完整閉包；sandbox journal/disk 只作原版及故障證據，禁止作第二權威。生命周期 source/directory 與 D same 不重抄；D 正式 auth/ACL/registration/account/ownership/HTTP，F 前端，C 獨立。disabled trade.cgi、MOVETOWN、manor 不新增；shop-c/market 由 A/D/F；BGM/credits/assets D/F 不虛構。來源已審/候選、必要整合、正式玩家驗證不可合併成一格。

## 精確檔案索引（相對正式 base）
462 新增/修改 blob，0 刪除 blob。含歷史共用差異、測試及 docs，非全部為 B 獨占或應收錄。所有 D different 及 shared runtime 必須逐檔語義合併，不覆蓋 D/A；D same 不重複複製。測試/原版 pins 選擇性依 import、oracle 實際閉包收錄，保留既有測試。索引以本次盤點 HEAD 為準，不含本清冊及觸發補件。

### Runtime/source candidates (104)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `modern/src/local-source-command-draws.mjs` | `6a16fa802ef4c29a3b9a712db8bf56917f93be07` | `e609be0da8d547c4e4796277d1971d06addb2901` | different |
| `modern/src/local-world-save-store.mjs` | `b4f90c3290c8579f7eb9a929daa63bb55a32879b` | `fb6953a97239a68904deb6003d62fba333969a90` | different |
| `modern/src/market-buy-core.mjs` | `af21f7989f17dc1d52fb3462b8284ac9e8e661dc` | `af21f7989f17dc1d52fb3462b8284ac9e8e661dc` | same |
| `modern/src/original-b41-playable-sale.mjs` | `92b652d3880639eb89bd314b07d8a17f74285c06` | `0245e6dbaf1425de0fec07b1bff18e919efe009a` | different |
| `modern/src/original-b57-support-event-callbacks.mjs` | `dd9217057526a242eaf1a6a6ebc2e70bb91c3afa` | `b1dff23061e6c5a390246e299dcfa04af54f5a02` | different |
| `modern/src/original-b58-loto-startfunc.mjs` | `f2fac903e33e2a20f52aa31a93f1c7ae5e867b3c` | `0d2d95326c5f64be796ca8c7624db47c79b4c513` | different |
| `modern/src/original-instant-event-callbacks.mjs` | `820a265456ade27ad693fe4a91fbe953059f6268` | `5c71f84d47b799c208842a8709ec91ab87de5b1c` | different |
| `modern/src/original-period-shop-ledger.mjs` | `7faa0083be7ab2a92b55dd483ae7e75226c91bdd` | `7faa0083be7ab2a92b55dd483ae7e75226c91bdd` | same |
| `modern/src/original-period-solo-chain.mjs` | `e5d7117bb82cb780d340d3e95a4334239c958c00` | `7912014c0101d07bb26551c01e5ded94ebbb9740` | different |
| `modern/src/original-period-solo-sort.mjs` | `979e39482d6e058f333c18a72febe36fe466c0b0` | `f492f0ca00b8acf63028afcfab02be61269259b5` | different |
| `modern/src/original-period-territory.mjs` | `814e1f792c452f5678dbede3a40d10129f1fe427` | `528291611e001e8cc79d5648b9ec9b2713973c97` | different |
| `modern/src/original-period-top-prize.mjs` | `cd769988502fe370f2353c002f2000ab4a6cd39d` | `5ab32a6a18e37ae5a6fda7e3ddf03fde4e4dbd64` | different |
| `modern/src/original-r4-army-conflict.mjs` | `1227a04a33db656a9c5085d9b07b3c16bfcbdb99` | — | absent |
| `modern/src/original-r4-army-files.mjs` | `c04fd7806b44ab8dfb802874558d7715022abe09` | — | absent |
| `modern/src/original-r4-army-personnel.mjs` | `08cfe6d4b8fcabee6f3646d4c8162e458730edb0` | — | absent |
| `modern/src/original-r4-army-view.mjs` | `c199a72de1b91296172f4411af2a10de4b207b0c` | — | absent |
| `modern/src/original-r4-b50-period-disk.mjs` | `4a7222fdd17d86c35437928a7dd212be2ae3430d` | `94ed86f2e3ccb2673b25009d0d19539f1c8eb999` | different |
| `modern/src/original-r4-bulletin-boards.mjs` | `accaff9f7cbcbe9e45703e6fdf807e503473e6ca` | — | absent |
| `modern/src/original-r4-buy-form.mjs` | `efa97e8f495a9cdccc0a391377dd3246c0b1ad9c` | `efa97e8f495a9cdccc0a391377dd3246c0b1ad9c` | same |
| `modern/src/original-r4-cross-period-candidate.mjs` | `6bd846d67b44cc3bd2bd60ded9085e63ca9487a2` | `155e164a827e717b4be7a8b6ce5ec21b9087e8f7` | different |
| `modern/src/original-r4-cross-period-disk.mjs` | `1ef659a661a3c85c2935f28ce8d91c2aa8dd6f9d` | `f489e4c70b656d6a6e5ec7a332f2daca5dbd5898` | different |
| `modern/src/original-r4-dragon-dispatch.mjs` | `e5faaccac504e620881c9d0e070ceed9bc6fda0d` | — | absent |
| `modern/src/original-r4-dragon-entry.mjs` | `14d3273125e691c1a5a0f080b1e92879945bcf6d` | — | absent |
| `modern/src/original-r4-dragon-facility-producer.mjs` | `7867a4ee79ab080a39b086d06bfefccc07933979` | — | absent |
| `modern/src/original-r4-dragon-log-rotation.mjs` | `80441e3ffcf434b047b3531f2088b4666af38c61` | `80441e3ffcf434b047b3531f2088b4666af38c61` | same |
| `modern/src/original-r4-dragon-news.mjs` | `3909efbfa1442f1d2a51e4254c0c8105ee26b1b5` | — | absent |
| `modern/src/original-r4-dragon-owner-detail-view.mjs` | `653b56e0fbf549ccd47db9b183d3e7b59407517b` | — | absent |
| `modern/src/original-r4-dragon-owner-facility-view.mjs` | `b18ae15b174d61717bc0b9d6b7b43ad1eb44f6ef` | `b18ae15b174d61717bc0b9d6b7b43ad1eb44f6ef` | same |
| `modern/src/original-r4-dragon-parent.mjs` | `7eda89e008d30b38b316cfcf4fcef3245231cfd1` | — | absent |
| `modern/src/original-r4-dragon-public-view.mjs` | `8c2d7f84b17ec3b46ef5715909ca82f126ae4707` | `59e9c915621c55410067e717d7569add8d472147` | different |
| `modern/src/original-r4-dragon-purchase.mjs` | `845311da634fbd3df751cbb8a2b64ca26b4cccb4` | — | absent |
| `modern/src/original-r4-dragon-race-closure.mjs` | `84e2a26d8d72cde3656f532a2dc86575fb724f8b` | — | absent |
| `modern/src/original-r4-dragon-race-finish.mjs` | `ea70936b3453897f8f01b732b3899eabd0e41bd0` | — | absent |
| `modern/src/original-r4-dragon-race-progress.mjs` | `85042bcd9d02a101db048883d9ae6978a658ef9c` | — | absent |
| `modern/src/original-r4-dragon-ranch-producer.mjs` | `22d6e1ba10a1970f9b5836d2e9cbc3526414c7d8` | — | absent |
| `modern/src/original-r4-dragon-training.mjs` | `68493d1581f2c98425c8c575040289abad2ce1ce` | — | absent |
| `modern/src/original-r4-dwarf-delivery.mjs` | `2ee34d50ab6e1192f5b8373535aa7effffec67e7` | — | absent |
| `modern/src/original-r4-dwarf-views.mjs` | `47bfef064de21c28c146116e7deeb23fb1981c5b` | — | absent |
| `modern/src/original-r4-exchange-views.mjs` | `cc595063c221d030fae37dcdef95625fbdd18b48` | — | absent |
| `modern/src/original-r4-external-cross-period-candidate.mjs` | `baef5576269c45e40e8ae912f66d89aaa52edacd` | — | absent |
| `modern/src/original-r4-external-time-trace.mjs` | `7bd9ab4fac182c03f294dd79a9dd9f97dfca82fe` | — | absent |
| `modern/src/original-r4-guild-command-forms.mjs` | `4bc64838b8b847b613ed80e59d5fad686afc3a32` | — | absent |
| `modern/src/original-r4-guild-commands.mjs` | `c8ea03338d47dd80ec52cb37ab6dc5d6e075cff0` | — | absent |
| `modern/src/original-r4-guild-detail-view.mjs` | `3a966100cc7e509df38242669376782a55fff093` | — | absent |
| `modern/src/original-r4-guild-entry.mjs` | `a8bade3588f10c535a92f715e3342ccc045b47a1` | — | absent |
| `modern/src/original-r4-guild-establishment.mjs` | `82a705f7dbfe54fa166dcab87cde24b48d01f5cc` | — | absent |
| `modern/src/original-r4-guild-hall-view.mjs` | `97097d5c128485ab05db6c639583be9043242f5b` | — | absent |
| `modern/src/original-r4-guild-intelligence.mjs` | `5b84e4ff1bb4a625c0215ba5b5142f64faf633d0` | — | absent |
| `modern/src/original-r4-guild-ledger-lifecycle.mjs` | `7723f526100bb1eb82a79d94d5cf21e50e8b5621` | — | absent |
| `modern/src/original-r4-guild-member-forms.mjs` | `14e1796bf003b2da2c76d92088721851c105fb2a` | — | absent |
| `modern/src/original-r4-guild-office-forms.mjs` | `5e704270d749439b016d7672a45609aa0dbf4564` | — | absent |
| `modern/src/original-r4-guild-peer-purchase.mjs` | `f042d1261f397bc50ac3500be16d498d01a2b814` | — | absent |
| `modern/src/original-r4-guild-personnel.mjs` | `60c2b2cc90f19f30cf14b84ba91a2f6d5dbb73bc` | — | absent |
| `modern/src/original-r4-guild-player-policy.mjs` | `b2aefd584cc05e755ccd9467ff4ab9ea925d6ffc` | — | absent |
| `modern/src/original-r4-independent-army.mjs` | `06beb8e46b9d0e2f0a37bb41778a8b1f80e1bfad` | — | absent |
| `modern/src/original-r4-independent-lord.mjs` | `a7651970267a3a9b49fbb96b6c499372782961d1` | — | absent |
| `modern/src/original-r4-independent-world-disk.mjs` | `1fd5e8806e1c0bdbfb4ce6eb2b792b48b087bb17` | `51fa15226ec44b5b7a1a2492beaa93e9163bc260` | different |
| `modern/src/original-r4-letter-box.mjs` | `09c73711c3ffd2961b7f6ec4473a2b7b1aad14db` | — | absent |
| `modern/src/original-r4-lifecycle-directory.mjs` | `01fe35842a9dd53aa122dc7ec36686110447eca2` | `01fe35842a9dd53aa122dc7ec36686110447eca2` | same |
| `modern/src/original-r4-lord-guard.mjs` | `f9ef01b5231acc437bf6e18122f64bccb1af5f41` | — | absent |
| `modern/src/original-r4-lord-inside.mjs` | `f4c362787da8fa3a92e5d5884950a25d6ddd5598` | — | absent |
| `modern/src/original-r4-lord-sale-tax.mjs` | `2eb1f1cc0555343b7c3e0dcecb3744cb0c626252` | `8d1deccf3414545ba02b139be36542c2f99479ff` | different |
| `modern/src/original-r4-lord-tax-policy.mjs` | `1c03cb2d1fe2700862adbdb0b9e86928520d9543` | — | absent |
| `modern/src/original-r4-lord-views.mjs` | `020437be0e9e466a24ff6bdd825d37fd85860c5d` | — | absent |
| `modern/src/original-r4-manual-commerce-events.mjs` | `6b84d38ae2772cfa5cc3439d0ee1cf64019e3cba` | `6b84d38ae2772cfa5cc3439d0ee1cf64019e3cba` | same |
| `modern/src/original-r4-multi-event-order-fixture.mjs` | `fb55e4b439d354400a04b18af4221fd8b1a29fb6` | `ebb557ebcc3452ec77e1057b580b566049d5fc97` | different |
| `modern/src/original-r4-normal-turn-candidate.mjs` | `3c0f4c639a00a919bac2981ca2b4c14c587fb41b` | `fa02584d46cfe47519dbf4dc97ee63c58e87b788` | different |
| `modern/src/original-r4-palace-mission.mjs` | `1f60d9eeda03caceb0c5b0c6510856f344c56d27` | — | absent |
| `modern/src/original-r4-period-log-disk.mjs` | `edfed6d7aa81f0380b55c7a186020974abc9554a` | `19d5a78c385330402bbb5f73b0d3438880da7ea9` | different |
| `modern/src/original-r4-period-play-file.mjs` | `ea80a81ee0c682a4854e08c513909d91522843af` | `15a818fcfd4572d30837884946e3b64e0711db75` | different |
| `modern/src/original-r4-perl-hash-replay.mjs` | `944ff3193355247173aad54eaede607ea0425a24` | `37b6d6646c3c20b3dddcb9f1e91e550b08a77534` | different |
| `modern/src/original-r4-postal-views.mjs` | `8fd9dd30d06a35639bdad2e610e315b438b119a0` | — | absent |
| `modern/src/original-r4-pre-event-item-overlay.mjs` | `7fdcd744de72dad4369c925a98421e1cefe950cc` | `2e1875bb059ec75a3158e95b079fa3a703bbda20` | different |
| `modern/src/original-r4-rebel-now.mjs` | `e295ec7a2079f84fb6b9af4c52ce36322c5345fe` | `7136d883a00b49e43ab6756252b58f2d06f09b8b` | different |
| `modern/src/original-r4-rebel-ordinary-context.mjs` | `f56e86e74496b70977352011bd37de854846611a` | — | absent |
| `modern/src/original-r4-rebel-period-trigger.mjs` | `2dca0f81f01ef5f7560df1c0ea5e926022c56330` | `37759a35429d92e41d5898ad2a54993cf01bdfb7` | different |
| `modern/src/original-r4-request-board-views.mjs` | `9a387aded5466cfe16bb3614055ce061ec757f41` | — | absent |
| `modern/src/original-r4-request-board.mjs` | `84c3ec56edfc9977324154cc3fc3bbb9eb2ec127` | — | absent |
| `modern/src/original-r4-reviewed-world-time.mjs` | `7ac84fb4de7facfd41e842979b8898dc657df56f` | `97ca631e5fedb6e30231df05103e56485002e5c3` | different |
| `modern/src/original-r4-shared-house-views.mjs` | `67dcd801ce5d754c0478d001aea320b8d84a48e3` | — | absent |
| `modern/src/original-r4-shared-house.mjs` | `d03bd470fdb392a20eaca5e25cef4632f12ca148` | — | absent |
| `modern/src/original-r4-shop-lifecycle-source.mjs` | `ffe9191fc0b0ebb69e886cab5eae7501646b62ea` | `ffe9191fc0b0ebb69e886cab5eae7501646b62ea` | same |
| `modern/src/original-r4-street-menu.mjs` | `d86b5987fafac606dd03333c1e102332dbd8537c` | — | absent |
| `modern/src/original-r4-street-shop-list.mjs` | `ef45263fa9129021c6fdc20f678dafc702618b93` | `c85c71f16eba60e63804ed5d770ba6b4858f60b7` | different |
| `modern/src/original-r4-target-commerce-callbacks.mjs` | `84c6024f9c02158fdf5c1cb5f680ddfc8ea62acb` | — | absent |
| `modern/src/original-r4-territory-mixed-rebel-slice.mjs` | `a2f9409f67d32bd211787fbf9a21c2d51ef92dc4` | — | absent |
| `modern/src/original-r4-town-scenery.mjs` | `537874b71195662724f103607a7f3ec2bfa53e76` | `537874b71195662724f103607a7f3ec2bfa53e76` | same |
| `modern/src/original-r4-use-exp-hash-replay.mjs` | `76478a4ce0fbbc5058df38d37ffd24774d93f5fb` | `a036a0ff40a36c3e4ce0090255ec2b9a224ea5e4` | different |
| `modern/src/original-r4-wis.mjs` | `18be457bc822187422962a2126a0f880732d423c` | — | absent |
| `modern/src/r4-independent-period-disk-store.mjs` | `0e16c865e02b94f47f9d6ced3fd3c798cc621dfa` | `eee2b72f3e07540bef405355e022701242875d21` | different |
| `modern/src/r4-joint-candidate-journal.mjs` | `66ae8b3ca53d87aefb4a85ace0ead43499e76f1a` | — | absent |
| `modern/src/r4-joint-source-projection.mjs` | `2d3dc733ce143d7bc271067a30e3cbbd536723ec` | — | absent |
| `modern/src/r4-time-command-draws.mjs` | `c0e656c6a3721445ae97b3994a54598dd349ca83` | `5a4763f168635e2083670159a96c2bdcd030292f` | different |
| `modern/src/reviewed-guild-advertise-no-guild-use.mjs` | `4a286e6e0cf7fe571abfb3c62eef791e331de20a` | — | absent |
| `modern/src/reviewed-history-checkpoint-store.mjs` | `c7e8beef22e384ba16b4a2dc64442d27d7880c48` | `9ac8c4cadc840b62ba49bfdf41769cc72790d42e` | different |
| `modern/src/reviewed-local-target-uses.mjs` | `6b207d4169a96a4f1dd41c4e1c483303a3b91807` | — | absent |
| `modern/src/reviewed-normal-commerce-items.mjs` | `bef0fe3f3aa57df70a577a0f0bc0ce8f729c7ae0` | `bef0fe3f3aa57df70a577a0f0bc0ce8f729c7ae0` | same |
| `modern/src/reviewed-ordinary-command-policy.mjs` | `d1aa9de069f8b83975c5908e59cbb1ed936e2276` | `665e35778f0012d2bb74c4e9bbe777a3b0d9c04d` | different |
| `modern/src/reviewed-world-time-history.mjs` | `201c309ea10e9f3a73f2ea22140edf79b8ba7138` | `b0d2e6cb6ac1fba6a242fbd93dadff55875adb78` | different |
| `modern/src/shared-natural-sale-core.mjs` | `e1a1517640fc2ed7617241872d5c2e0a7ce819ff` | `31947b5b43361de07fd60413d021409b01336266` | different |
| `modern/src/shared-use-experience.mjs` | `32eb3de19a05bb6371f6f3105b8e1855efaee5c4` | `86c89ed1fd372e6030c1150918415e3b46c806e2` | different |
| `modern/src/shared-use-item-core.mjs` | `3f647864304313acaba75c6212240d46c46915df` | `6f9c45ea141f31474fe5942a0eb3cf209037c719` | different |
| `modern/src/standard-street-market-buy-registry.mjs` | `9d277441dad820aeb53d8fcb67a97ba91fc058c9` | `9d277441dad820aeb53d8fcb67a97ba91fc058c9` | same |
| `modern/src/standard-street-module.mjs` | `2cd1ff44e5467ce48917c766239b779178544954` | `849c7216a03e4c6a9335b9e671d56e4d59fdac13` | different |

### Node tests and support (114)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `modern/tests/acceptance/r4-genuine-rebel-closed-loop.test.mjs` | `a43383fc828710fe5c3d812926ecb015e91f3840` | — | absent |
| `modern/tests/acceptance/r4-genuine-ring-inventory.test.mjs` | `e2289f3efddf07a0c15c9c9bcf516366ce21c82e` | — | absent |
| `modern/tests/b44-period-ledger.test.mjs` | `b51536666bfbd39b09465aaabfa5c1be69f092b0` | `b51536666bfbd39b09465aaabfa5c1be69f092b0` | same |
| `modern/tests/b50-period-same-state-chain.test.mjs` | `758ec36314eda6798493765c976aca48229e1d6d` | `08e089855a7e2ec39c27fca56fe25ddc7bfa7e3e` | different |
| `modern/tests/genuine-market-plan.test.mjs` | `e7e25beb76bdeb86aa8e79a80af581710115aedf` | — | absent |
| `modern/tests/local-original-ui-layout.test.mjs` | `d80da8536c775d73221f1f661245b59936535ad9` | `dcb2e85018ad00ca687863de97e83a94e3623fc3` | different |
| `modern/tests/market-buy-core.test.mjs` | `8b4b080b29e62f48d458fefaf84142455d4cda63` | `b285ae0d3f58798e926f2c2a81d09361a0f58080` | different |
| `modern/tests/p3-v2-high-forge-66.test.mjs` | `9653c0a29e1ab4ef5ccd4e5ca53df48b321e0976` | `ae6f58c0a212c544504128d6c9c5172b6d8ea932` | different |
| `modern/tests/p4-dairy-death-and-save-security.test.mjs` | `113ec1a3f11e02bc88adba785c04bc63c7e9d5e1` | `18dd2835d4c96e7065c5cae267aeed8fdb37730d` | different |
| `modern/tests/r2-declarative-use-effects.test.mjs` | `87b314bbf80572445d7064c2b55eb4875723378a` | `4eca57d066fd6ce9da8689fe7aa2ae58326f1037` | different |
| `modern/tests/r2-self-advertisement-source.test.mjs` | `4bc1f452edc69f34f338e92798067f5ae93335eb` | `05997d2b25a28bfd28950a96d21ca8578dc5c3be` | different |
| `modern/tests/r3-shared-natural-sale.test.mjs` | `2a4066ae727905dbd2daea153ef0fac2efc73220` | `2e88e7bdc4c85336d5dfef2a5f6c2b63102452b2` | different |
| `modern/tests/r4-army-conflict-source.test.mjs` | `73085c2a358272cd61c08fd8871a79cdb060c275` | — | absent |
| `modern/tests/r4-army-independent-runtime.test.mjs` | `d2b95dcdbbe75d12dc3b4d076ec952c289243bb6` | — | absent |
| `modern/tests/r4-army-personnel-source.test.mjs` | `152dd2febe1dddc109babcfca2c6b39dc74c5074` | — | absent |
| `modern/tests/r4-army-view-source.test.mjs` | `5dc329f5d98e83ddfd02ae85c1d01132f3ec8b89` | — | absent |
| `modern/tests/r4-b-enabled-source-closeout.test.mjs` | `49248db9bef2c628e3f55f6e17d6d6d913253a18` | — | absent |
| `modern/tests/r4-bulletin-boards-source.test.mjs` | `d0bc9dabef7c17b5edba12e800acf148c5d4c628` | — | absent |
| `modern/tests/r4-commerce-use-log-source.test.mjs` | `4c66f4504a957e5e49cf8b5f42e1c6c7d98f5ce0` | — | absent |
| `modern/tests/r4-conflict-log-source.test.mjs` | `2b87a3773ae6f97f6b4e5e982bcbc3cc53f081ea` | — | absent |
| `modern/tests/r4-dragon-dispatch-source.test.mjs` | `665a4dca487436d7d670fae46caee0459c1a5ba5` | — | absent |
| `modern/tests/r4-dragon-entry-source.test.mjs` | `8c12c7cccc737bf6547f0ed3b954ad4c2b01929f` | — | absent |
| `modern/tests/r4-dragon-facility-producer-source.test.mjs` | `04693f77e21a332bc99c6168e7e6db880b711bee` | — | absent |
| `modern/tests/r4-dragon-log-rotation-source.test.mjs` | `dd606de28eb1d81667cd03a0ddf42beea4cc02cc` | `dd606de28eb1d81667cd03a0ddf42beea4cc02cc` | same |
| `modern/tests/r4-dragon-news-source.test.mjs` | `4c2a58d08d24ce1b107cf8f0926bda02b71da59a` | — | absent |
| `modern/tests/r4-dragon-owner-detail-source.test.mjs` | `ada7266aa6bc2429acbac26e3613ff96254f17a3` | — | absent |
| `modern/tests/r4-dragon-owner-facility-source.test.mjs` | `239a5a4156d4074ee3fe47cd79fb5d89fd08df40` | `239a5a4156d4074ee3fe47cd79fb5d89fd08df40` | same |
| `modern/tests/r4-dragon-owner-jockey-source.test.mjs` | `61e67f8f05e13cd63c9a6f882a34506326531363` | — | absent |
| `modern/tests/r4-dragon-parent-source.test.mjs` | `a55c49cdb77f827b8423e8f6f4aee34db494fddd` | — | absent |
| `modern/tests/r4-dragon-public-view-source.test.mjs` | `60ed12793a2b548749872243b812c8461a9fdb95` | `60ed12793a2b548749872243b812c8461a9fdb95` | same |
| `modern/tests/r4-dragon-purchase-candidate.test.mjs` | `ce95eb0e9446c44083f9331ffcb73c5817901497` | — | absent |
| `modern/tests/r4-dragon-purchase-source.test.mjs` | `dda2faccc41fd5ef1b83744e0d9eefe5f18e0736` | — | absent |
| `modern/tests/r4-dragon-race-closure-source.test.mjs` | `c7116f8f5097d81a065330875c1d48bdbbdbc220` | — | absent |
| `modern/tests/r4-dragon-race-finish-source.test.mjs` | `5448026ae66af0949ced0a9b519897f00d18ff15` | — | absent |
| `modern/tests/r4-dragon-race-progress-source.test.mjs` | `8f9eaa01bcb93650b28c92477e2e1078e45b2a43` | — | absent |
| `modern/tests/r4-dragon-ranch-producer-source.test.mjs` | `99f21cf46e03847bfa4060426a01460777bac8e8` | — | absent |
| `modern/tests/r4-dragon-training-approved-A.test.mjs` | `058cf9fca0766471cc31ac5592a115862abdd00e` | — | absent |
| `modern/tests/r4-dragon-training-candidate.test.mjs` | `ba2bc1cff2b7ebf1b88d35e03ced41d00235d5f0` | — | absent |
| `modern/tests/r4-dragon-training-source.test.mjs` | `a7148f43767a986e8a635871143dfe085b934961` | — | absent |
| `modern/tests/r4-dragon-write-dispatch-source.test.mjs` | `51fe4be98629bb4afc44fcdf069db78fa29830ba` | — | absent |
| `modern/tests/r4-dwarf-delivery-source.test.mjs` | `e4088f145d8cbbeaa9e4dd9e325a61add8a63903` | — | absent |
| `modern/tests/r4-dwarf-views-source.test.mjs` | `97ced3ba5166ceea03a19dd80b98944dd1804768` | — | absent |
| `modern/tests/r4-exchange-views-source.test.mjs` | `b14c54792664e526dacc2c653b69d79ba43e4c3d` | — | absent |
| `modern/tests/r4-genuine-mission-recipe.test.mjs` | `e03891746abaf5e76874fcbde514ef9f6503430e` | — | absent |
| `modern/tests/r4-guild-command-forms-source.test.mjs` | `313836f970b95a4915ee978f23d0e6b9a6e4d36a` | — | absent |
| `modern/tests/r4-guild-commands-source.test.mjs` | `788a336941e9f99995014436797819e9edd6dc44` | — | absent |
| `modern/tests/r4-guild-detail-view-source.test.mjs` | `90982e442aae3e64941afc5aaec48e4da6d5e669` | — | absent |
| `modern/tests/r4-guild-entry-source.test.mjs` | `c2f3b9e51bb5e1d67ec3fc2e3dcca3e6e3e10285` | — | absent |
| `modern/tests/r4-guild-establishment-source.test.mjs` | `f296d8c272a43328e29bea555ab34a0b41945b14` | — | absent |
| `modern/tests/r4-guild-hall-view-source.test.mjs` | `4e08fea7d4949cdec83a5a6ec6f4e8648def7e07` | — | absent |
| `modern/tests/r4-guild-intelligence-source.test.mjs` | `f64029277e77bc56ac9f69672757540afd5da4fd` | — | absent |
| `modern/tests/r4-guild-ledger-lifecycle-source.test.mjs` | `c058f2eeee2a89c4309e03d5159abacbb8336367` | — | absent |
| `modern/tests/r4-guild-member-forms-source.test.mjs` | `fcafdfed12f8858e8be798393c2bd8a10b2a7566` | — | absent |
| `modern/tests/r4-guild-office-forms-source.test.mjs` | `0dcb6da6f6f06d6e47f8a2eeb984c58a358e1860` | — | absent |
| `modern/tests/r4-guild-peer-buy-form-source.test.mjs` | `fe82e57c451c14a49ad694b6e016f7e9297193a7` | — | absent |
| `modern/tests/r4-guild-peer-buy-source.test.mjs` | `12d7abfe741ffb42e8d8299e3883339c0ec0fdb3` | — | absent |
| `modern/tests/r4-guild-personnel-source.test.mjs` | `11cb093c67b2531b71ec3628d62d3dfed9a2a450` | — | absent |
| `modern/tests/r4-guild-player-policy.test.mjs` | `16bfca9bbc42d827afe04c2c3c9bf8ac74064c17` | — | absent |
| `modern/tests/r4-joint-candidate-publication.test.mjs` | `ce13e49cfbacd7e6ec3876fa6af51e3253c3417d` | — | absent |
| `modern/tests/r4-letter-box-source.test.mjs` | `e015781d59a88787790aa13770111c39487c1a2b` | — | absent |
| `modern/tests/r4-lifecycle-directory-candidate.test.mjs` | `3ca3adecfd3ac60a6a0ff41f014af5bba8cc8538` | `3ca3adecfd3ac60a6a0ff41f014af5bba8cc8538` | same |
| `modern/tests/r4-lifecycle-directory-lookup-source.test.mjs` | `b76dd76a6745b99969238ff6db0afa25a910b69f` | `b76dd76a6745b99969238ff6db0afa25a910b69f` | same |
| `modern/tests/r4-lord-fiscal-runtime.test.mjs` | `d0c91f94e97aa32b7910a050a31f17e8d6ae6648` | — | absent |
| `modern/tests/r4-lord-guard-source.test.mjs` | `dabf9dd2f97811af18077510381509aad29b7a18` | — | absent |
| `modern/tests/r4-lord-inside-source.test.mjs` | `bd208befcbb8d52ce369f8bbbbbde85b52ca6668` | — | absent |
| `modern/tests/r4-lord-sale-tax-source.test.mjs` | `d3ceb9d4773f8cb8339ea40a7efba93e30e5525d` | — | absent |
| `modern/tests/r4-lord-tax-policy-wire.test.mjs` | `e10a70323cfd03dd643878d381cc0dd426fe10a2` | — | absent |
| `modern/tests/r4-lord-views-source.test.mjs` | `94caf570d40dde64d970cf374c77f379369403ef` | — | absent |
| `modern/tests/r4-mixed-rebel-now-gate.test.mjs` | `615dd394df795232618844f34668b650b44dfbdd` | `6267c7db8e324ad0a6a8a58c0756c9085afb1384` | different |
| `modern/tests/r4-multi-event-order.test.mjs` | `49f24c14d6f5d5236117a1b4bffb2ff552b7cbb2` | `165f48cca58736cf4c85d8c4d7c589ee9f3b1edd` | different |
| `modern/tests/r4-normal-commerce-audit.test.mjs` | `221279ec327a4b1115903cce51ab906dbb851f53` | — | absent |
| `modern/tests/r4-normal-commerce-extra-items-http.test.mjs` | `3c99d0d08603ad9fa906459a269940e3ba7bac1a` | — | absent |
| `modern/tests/r4-normal-commerce-high-point-http.test.mjs` | `43eb0b70be7fb0cbcf734c191c5da9f697a45942` | — | absent |
| `modern/tests/r4-normal-commerce-items.test.mjs` | `ea63d3cf58a38c3a9cc03535456ead0a7c266d9f` | `e4a7dbb896d9d2e500f09b7aee378f8f70371bcc` | different |
| `modern/tests/r4-normal-commerce-live-http.test.mjs` | `c7470f42ba94f421899613f3d2d43c1e2e41b277` | — | absent |
| `modern/tests/r4-normal-commerce-local-target-http.test.mjs` | `5a3426cd58209c4b6d2f256390a55a4ffcca518b` | — | absent |
| `modern/tests/r4-normal-commerce-multi-shelf-event.test.mjs` | `66476d02be93ced10d1e58e94467a3dd02d7b6fb` | — | absent |
| `modern/tests/r4-normal-commerce-no-guild-http.test.mjs` | `8f5c0053e8b5659b84a280099a53de4abc38b257` | — | absent |
| `modern/tests/r4-normal-commerce-prize-party-http.test.mjs` | `fbdf0ccda987afddd228ed7bc118815de864ca39` | — | absent |
| `modern/tests/r4-normal-commerce-wood-iron-packages-http.test.mjs` | `0469738116fd8a795925b2527c555fe9f7f9a388` | — | absent |
| `modern/tests/r4-p3-pre-event-overlay.test.mjs` | `95d9b8a9e7205cc4025c9db7fd8325550eab3e26` | `5c1e9528d05cf36e257a9432592481f8573bab3f` | different |
| `modern/tests/r4-palace-genuine-staff-acquisition.test.mjs` | `db56c70d1cf4152a489ef62f655979aa79988eb3` | — | absent |
| `modern/tests/r4-palace-mission-source.test.mjs` | `9a9dde8a84ca89a1659216d859f4c98b2158b040` | — | absent |
| `modern/tests/r4-palace-multishop-source.test.mjs` | `0cf1b80508d4d4fa0cc126ac009e9380f3eee9d6` | — | absent |
| `modern/tests/r4-palace-source-point.test.mjs` | `bd6cfafa57d4fec5b857338b136bc8c9d0048f73` | — | absent |
| `modern/tests/r4-perl-hash-replay.test.mjs` | `366c60603acbe95386a4e280878f45545e1adb96` | `aa4ec4740619345a910e59ea5e1ba78a80890965` | different |
| `modern/tests/r4-postal-views-source.test.mjs` | `c130078d546b52a22a55261c234984eff931c5da` | — | absent |
| `modern/tests/r4-rebel-reviewed-runtime.test.mjs` | `6464efe2a951a3b42c46a771b77f68a82e116c26` | — | absent |
| `modern/tests/r4-request-board-source.test.mjs` | `6ec166c701ab5b1e168757076dc7989e17f5ec1b` | — | absent |
| `modern/tests/r4-request-board-views-source.test.mjs` | `4b39380fe0524e859af928a9ac0d2d4937bf51cb` | — | absent |
| `modern/tests/r4-shared-house-source.test.mjs` | `82205778e3bc41824ce5b078c6bdd8aaf8644f9e` | — | absent |
| `modern/tests/r4-shared-house-views-source.test.mjs` | `b6c3c2cec6248e9dd87881a146496db7e82685c0` | — | absent |
| `modern/tests/r4-shop-lifecycle-candidate.test.mjs` | `bae068a81459dae1493e3cf357c56551db887dc2` | `bae068a81459dae1493e3cf357c56551db887dc2` | same |
| `modern/tests/r4-source-external-joint.test.mjs` | `81888f1c1f0f35565b85ca5d8b95cd554d2b8e28` | — | absent |
| `modern/tests/r4-source-rebel-army-disk.test.mjs` | `53cb86287746867685b7fc4d64cefe2fca918ade` | — | absent |
| `modern/tests/r4-source-rebel-now.test.mjs` | `73f4a506b12c24708e6eda188b43dbeb03d87ddc` | `56827b22d970dc39353f3dc089e4c406e0050cd3` | different |
| `modern/tests/r4-source-two-shop-play.test.mjs` | `95f60a170b448425b2aa56831de782edf6c21182` | `266f41cfe201c67b71a16ee74b6c89beab574b50` | different |
| `modern/tests/r4-street-menu-source.test.mjs` | `b917d96a920753f02a9d019c1d16c767d4723576` | — | absent |
| `modern/tests/r4-street-shop-list-source.test.mjs` | `45ad654e32f1659493fa40042a39a53b102a90fa` | `45ad654e32f1659493fa40042a39a53b102a90fa` | same |
| `modern/tests/r4-target-commerce-callback-source.test.mjs` | `831582b4e435d2b723c341ae1fc5ec24543dd77b` | — | absent |
| `modern/tests/r4-territory-conflict-source.test.mjs` | `63020633fecf13832fa57150687ad998cdfcbf16` | — | absent |
| `modern/tests/r4-town-scenery-source.test.mjs` | `2e9b29585314df2dba435d0170993b7a38f9785b` | `2e9b29585314df2dba435d0170993b7a38f9785b` | same |
| `modern/tests/r4-use-exp-hash-replay.test.mjs` | `e346e649263efc3dabf2bdae47f1c7045a9c501d` | `b76e405f836ae192e3e626289196bbc891f9d68e` | different |
| `modern/tests/r4-wis-source.test.mjs` | `2023e6668af33d7836f7a821011dbf993f0ac29f` | — | absent |
| `modern/tests/support/genuine-market-plan.mjs` | `bc7d22d01aa5af0be2e3a11257a020873ffd4a13` | — | absent |
| `modern/tests/support/p3-genuine-v2-player.mjs` | `a7c20398b3ee93bd3747ec09b928b4bd1610f6d5` | `eb5bdac75042b1325971673a0128f6a7022eaec7` | different |
| `modern/tests/support/p3-high-forge.mjs` | `12a6f5cfad45518dd6eeaf65c86c8f04f0923aea` | `187b03899bd092dfa2935d13a81dedf10d103c87` | different |
| `modern/tests/support/r4-genuine-mission-recipe.mjs` | `80f157e9a0257c185df033238b2c1900f8226500` | — | absent |
| `modern/tests/support/r4-joint-candidate-sources.mjs` | `a98264fc574530d47300eaacc03244a01a362164` | — | absent |
| `modern/tests/support/r4-joint-candidate-worker.mjs` | `0a985df79d197583ab4320bf31ce5cb5748b1f67` | — | absent |
| `modern/tests/support/r4-lord-browser.mjs` | `0e78cfc6100b80b8869fcdc2e1a8326edffd1873` | — | absent |
| `modern/tests/support/r4-lord-guard-candidate.mjs` | `241df0de33698b987e499b7e58e8efdecd6af6cf` | — | absent |
| `modern/tests/support/r4-lord-inside-candidate.mjs` | `fd704a7fb24fdecfba459033f58b77a2c82a78e2` | — | absent |
| `modern/tests/support/r4-lord-tax-policy-candidate.mjs` | `268da92a940072f7f22c75f1671a8bfd4c46a0fb` | — | absent |

### Perl source pins and oracle/support (151)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `modern/tests/original-perl/OriginalNormalCommerceItemHarness.pm` | `9ec68185f9c873cdef440c9f26a081a4166760f1` | `9ec68185f9c873cdef440c9f26a081a4166760f1` | same |
| `modern/tests/original-perl/OriginalR4CrossPeriodDiskHarness.pm` | `8bb7f8117859025d218d23a4c8e02691f93656ef` | `f87890944dacfe26aef3e7321993600c2fdbb620` | different |
| `modern/tests/original-perl/OriginalR4PreEventHarness.pm` | `3b1fc467415420418e71b8ab772c7ce6d8aa8a15` | `8dac0fb2bf9869fd82e58d2d74e883652d9a9686` | different |
| `modern/tests/original-perl/OriginalSparseAllPlusHarness.pm` | `5a6f2b364764fcb27b14b4cb33da43e0cc2b6bb1` | `5a6f2b364764fcb27b14b4cb33da43e0cc2b6bb1` | same |
| `modern/tests/original-perl/core-buy-view.cgi` | `79ec6f92d873883dddc5e6442dcb4694638515d2` | `79ec6f92d873883dddc5e6442dcb4694638515d2` | same |
| `modern/tests/original-perl/original-b44-period-ledger-probe.pl` | `b27c4432356574abb74ec052b4519b382592c384` | `b27c4432356574abb74ec052b4519b382592c384` | same |
| `modern/tests/original-perl/original-b50-period-chain-probe.pl` | `4c6ff90bc43ac7877536ce4856a9614edf62cb9e` | `f069ead5a3857f578c2ed2682ede26ce83536b82` | different |
| `modern/tests/original-perl/original-b55-instant-event-callback-probe.pl` | `e2ac75c6b6b1851f3f9a9bc13778d3fa1067d556` | `8c6676d015543e259e4f05117d1e062dd0a71e34` | different |
| `modern/tests/original-perl/original-b57-support-event-probe.pl` | `853dd3ac4d6f9a148558120e01fe25dfdea52daa` | `df54790978348c5f7854bd25c93fdf3df3cd4a8f` | different |
| `modern/tests/original-perl/original-normal-commerce-item-compiler.pl` | `e8523654c0d16653ed7ec07f4d9fa05a0e6bf3e3` | `e8523654c0d16653ed7ec07f4d9fa05a0e6bf3e3` | same |
| `modern/tests/original-perl/original-normal-commerce-natural-probe.pl` | `1b6d637ba3582643cfb9fdbba359870871a00f4d` | `1b6d637ba3582643cfb9fdbba359870871a00f4d` | same |
| `modern/tests/original-perl/original-r2-self-advertise-use-probe.pl` | `f5c646adf8248dd53d54abd192820162313ecf64` | `54d068e215f1990f640327f8a48472ff26b0e63e` | different |
| `modern/tests/original-perl/original-r3-multi-shelf-sale-probe.pl` | `378a3b471349e6b9efd9d75c4982753c37c86680` | `9ae305a161daf712ab5c18b6f89ad7627bd41d34` | different |
| `modern/tests/original-perl/original-r4-army-conflict-probe.pl` | `953ae24c12a2bc2fa80a289a2d65159685820c6a` | — | absent |
| `modern/tests/original-perl/original-r4-army-personnel-probe.pl` | `243b2ab6569fd92ea5241dce9cd07e1a26d441db` | — | absent |
| `modern/tests/original-perl/original-r4-army-view-probe.pl` | `d43c164f8d9af866cc4775c31cbc365bb73aec8e` | — | absent |
| `modern/tests/original-perl/original-r4-command-source.t` | `97e8d8ad563add2432c4bfcf3de1c44e46b23141` | — | absent |
| `modern/tests/original-perl/original-r4-conflict-log-probe.pl` | `d0102495d5b41b805d5ebb054f7b186f5da2c4ec` | — | absent |
| `modern/tests/original-perl/original-r4-data-write-files-probe.pl` | `889bdfc642894d1099fb042ac6354c59c1085c66` | `3fca2abf642909d4a9bf0fe552599c623b8514d3` | different |
| `modern/tests/original-perl/original-r4-dragon-log-rotation-failure.t` | `a9de4b72b7dbcb2c1361d13ab586b676d8b2f26d` | `a9de4b72b7dbcb2c1361d13ab586b676d8b2f26d` | same |
| `modern/tests/original-perl/original-r4-dragon-news-probe.pl` | `cf25390fcc6de5ae8c799c0d71896cc7ea43e2d6` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-owner-detail-probe.pl` | `89002acae03fa7f50e1ecd7943713ab3a5340032` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-owner-facility-probe.pl` | `6dd298695f17c88347cae5896f23cf4aafa1fb85` | `6dd298695f17c88347cae5896f23cf4aafa1fb85` | same |
| `modern/tests/original-perl/original-r4-dragon-owner-jockey-probe.pl` | `45d78f30703340fdc2d423f302c0f817870258d9` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-pay-producer.t` | `f876609fa2fae95744ce03e62ee0be1113959b31` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-pay-race.t` | `49f8f2db4db590fcdb6e354093cfeb7285f66bd1` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-payout-failure.t` | `6f4a963ff511a95596db87a6d17b25f3e3e4d942` | — | absent |
| `modern/tests/original-perl/original-r4-dragon-public-view-probe.pl` | `30bda499335d210187cc91d83d4245606cbbe358` | `30bda499335d210187cc91d83d4245606cbbe358` | same |
| `modern/tests/original-perl/original-r4-dwarf-views-probe.pl` | `6f2ed4a063a8b64bbc46186573d465ab82e3326e` | — | absent |
| `modern/tests/original-perl/original-r4-exchange-views-probe.pl` | `d30369e194eed6dc025bdcb0e01ba63f2f85083b` | — | absent |
| `modern/tests/original-perl/original-r4-external-joint-probe.pl` | `c0dbe4c77b970249d5d50c0e7d0b11208c6f8365` | — | absent |
| `modern/tests/original-perl/original-r4-external-joint.t` | `c05a2434734445c7d386ea6a3d93b66dd3d314b0` | — | absent |
| `modern/tests/original-perl/original-r4-guild-command-forms-probe.pl` | `843a11d687088fbd16fa5af49e800a15623f43ee` | — | absent |
| `modern/tests/original-perl/original-r4-guild-detail-probe.pl` | `c6e0ae0caa1064d3c2d669c0fd96513686388dee` | — | absent |
| `modern/tests/original-perl/original-r4-guild-establishment.t` | `cf05813f7ba58f29063504a8f154cd6b8e8e04f2` | — | absent |
| `modern/tests/original-perl/original-r4-guild-hall-probe.pl` | `6339c4014502135d469fb5349451185d51ac64a7` | — | absent |
| `modern/tests/original-perl/original-r4-guild-intelligence-probe.pl` | `f0c353dd5cccce15c2c9db5f0d54225ab74fbe99` | — | absent |
| `modern/tests/original-perl/original-r4-guild-member-forms-probe.pl` | `003354d320cd7b0fd5fb4a18e8e2100521c13ec4` | — | absent |
| `modern/tests/original-perl/original-r4-guild-office-forms-probe.pl` | `15545d4996117cd8b393dbd0ef96ace8bf2845b4` | — | absent |
| `modern/tests/original-perl/original-r4-guild-peer-buy-probe.pl` | `d2b9c5bccba5a76bdba8d7281d1686524de4621a` | — | absent |
| `modern/tests/original-perl/original-r4-guild-peer-buy.t` | `4dfdc9e6b22a1d33d1ed87938fbe4f1870665b9f` | — | absent |
| `modern/tests/original-perl/original-r4-guild-trade-edge.t` | `e9e769bda1d9db487b556848df9f4bbf3aad38d8` | — | absent |
| `modern/tests/original-perl/original-r4-lord-guard-probe.pl` | `569bc0ab9d4dfda44a582529eae0a2517266a7e2` | — | absent |
| `modern/tests/original-perl/original-r4-lord-inside-probe.pl` | `6ae8a68392a3dac5330cfc5aa4e41d64f6cada51` | — | absent |
| `modern/tests/original-perl/original-r4-lord-sale-tax-probe.pl` | `62f36639904054abc370e43db82b05376790bb75` | `62f36639904054abc370e43db82b05376790bb75` | same |
| `modern/tests/original-perl/original-r4-lord-tax-policy-probe.pl` | `b0c234c486b4ae462ce1a59ca5e71ec3669bc1a3` | — | absent |
| `modern/tests/original-perl/original-r4-lord-views-probe.pl` | `1ccf891382bd4749f4f8f62d73d182ca6a703cbd` | — | absent |
| `modern/tests/original-perl/original-r4-manual-event-source-probe.pl` | `9848c85ec9936ba54b89bd002b0ac116bc2879d1` | `9848c85ec9936ba54b89bd002b0ac116bc2879d1` | same |
| `modern/tests/original-perl/original-r4-mixed-support-gate-probe.pl` | `67d14e93107ed6bfe954b1287177ef7efc003e61` | `288675edb63fbd014335bbb2bfbb09988b2c29eb` | different |
| `modern/tests/original-perl/original-r4-p3-pre-event-overlay-probe.pl` | `6c62fcb29e82923cb3e07fd46b47d30594471318` | `e21213fa1b453bf542c294b44f46f51ef59a2e3d` | different |
| `modern/tests/original-perl/original-r4-palace-guild-membership.t` | `6cf32eebf3326598228bded88670c78ddeee6a0a` | — | absent |
| `modern/tests/original-perl/original-r4-palace-multishop-probe.pl` | `c03693a30a68605df4037c87a41d311203acff7f` | — | absent |
| `modern/tests/original-perl/original-r4-postal-views-probe.pl` | `3fb309b1da38c35394c4e40c772e4e911d5c17f5` | — | absent |
| `modern/tests/original-perl/original-r4-rebel-army-disk-probe.pl` | `ca956603e2e27e16d5f4cb394210f8b344e76b53` | — | absent |
| `modern/tests/original-perl/original-r4-rebel-army-disk.t` | `8e3e5e09492415dde7314b87d57f35d923535584` | — | absent |
| `modern/tests/original-perl/original-r4-rebel-now-probe.pl` | `8b6d96a93e2a220641ba38bc41ca1fc5dffbd580` | `8005e94578bcf1e10c93f49c3a1987bc46e4c252` | different |
| `modern/tests/original-perl/original-r4-rebel-now.t` | `bd821762b41b842f11a0120a78039b3b72b1a071` | `8e1ea651a06a70b153c51bb85ecd2daae17e9247` | different |
| `modern/tests/original-perl/original-r4-request-board-views-probe.pl` | `f8eef265347de30e6ec4cd54c103cde36f194d27` | — | absent |
| `modern/tests/original-perl/original-r4-shared-house-views-probe.pl` | `db626d98ab9b97c6228b63ddec5034f360318aa8` | — | absent |
| `modern/tests/original-perl/original-r4-shop-lifecycle-wrapper.t` | `26f8a26cb2ded128098d6269f0eff8af744ed4ff` | `4a4eb3af70d5d9bd9a0300209201d759594a719e` | different |
| `modern/tests/original-perl/original-r4-street-menu-probe.pl` | `5078ac161d33452197641cc2fba8f7b1a782f717` | — | absent |
| `modern/tests/original-perl/original-r4-street-shop-list-probe.pl` | `cde6af7d93f5dd86a84e3ac53db56613bae8d2d7` | `cde6af7d93f5dd86a84e3ac53db56613bae8d2d7` | same |
| `modern/tests/original-perl/original-r4-target-commerce-callback-probe.pl` | `3b40dc36c9794a96d2e6d3fffd41f3ebc3dd7c8e` | — | absent |
| `modern/tests/original-perl/original-r4-territory-conflict-probe.pl` | `41fba1dbe601fc2bd3a7785a4d1a81e97b96424a` | — | absent |
| `modern/tests/original-perl/original-r4-town-scenery-probe.pl` | `f7e1587b879357cd366f343ca2c73746a07387a7` | `f7e1587b879357cd366f343ca2c73746a07387a7` | same |
| `modern/tests/original-perl/original-r4-two-shop-identity.t` | `c371da59d3d911057ca0ea5c70005e6d5a02f89f` | `e15f9ee1ec8ff8202beabd26f02fa33f8f007142` | different |
| `modern/tests/original-perl/original-r4-use-exp-hash-probe.pl` | `aaa7258e222d56b8ac326936fcce11c139baf167` | `aaa7258e222d56b8ac326936fcce11c139baf167` | same |
| `modern/tests/original-perl/p5-book-work-market-oracle.pl` | `cf8138cf804cb9cea562ff0e2ead7684e6647017` | `cf8138cf804cb9cea562ff0e2ead7684e6647017` | same |
| `modern/tests/original-perl/pinned-army-s.cgi` | `6f457b78f530e37aa0ff4074358a57797f5087e2` | — | absent |
| `modern/tests/original-perl/pinned-army-view.cgi` | `ed89b1213ec236eb224dac048314be4073c30566` | — | absent |
| `modern/tests/original-perl/pinned-army.cgi` | `cd29bcbfe52bac84794c4c79426bd559d7616d85` | `cd29bcbfe52bac84794c4c79426bd559d7616d85` | same |
| `modern/tests/original-perl/pinned-bride.cgi` | `18aa0de78bd75eb3c34c2b83139db457af045624` | — | absent |
| `modern/tests/original-perl/pinned-colock.cgi` | `99ff12db08135879e1a570cef1424f6dd5bec151` | `99ff12db08135879e1a570cef1424f6dd5bec151` | same |
| `modern/tests/original-perl/pinned-dragon-detail.cgi` | `9a551012de3a3f380288010fe402a14e6ce096c0` | — | absent |
| `modern/tests/original-perl/pinned-dragon-info.cgi` | `5c63865d741f4118659f42590a59ffcc76b9bdec` | — | absent |
| `modern/tests/original-perl/pinned-dragon-jock.cgi` | `c44c99613f637b704bac7b9dd71907bc330536c1` | — | absent |
| `modern/tests/original-perl/pinned-dragon-pr.cgi` | `6dd166a653715e3aa24bb303dff399b0299012b1` | — | absent |
| `modern/tests/original-perl/pinned-dragon-ranch.cgi` | `9880bcc094ff347f4f12b42076c62ac461a59a08` | `9880bcc094ff347f4f12b42076c62ac461a59a08` | same |
| `modern/tests/original-perl/pinned-dragon-rd.cgi` | `9694f6c4d704382c56f66e3e9ecb09fc44a3c119` | `9694f6c4d704382c56f66e3e9ecb09fc44a3c119` | same |
| `modern/tests/original-perl/pinned-dragon-stable.cgi` | `bcc6f2fd82cb16c5c67c8b20f1b89365f8ec96d7` | `bcc6f2fd82cb16c5c67c8b20f1b89365f8ec96d7` | same |
| `modern/tests/original-perl/pinned-drlog.cgi` | `e60cda027c87de25585ee59bf64a4cb24b9d1476` | `e60cda027c87de25585ee59bf64a4cb24b9d1476` | same |
| `modern/tests/original-perl/pinned-drreada.cgi` | `01110533ae1a223f687f13b02f0aaeebd30c3155` | `01110533ae1a223f687f13b02f0aaeebd30c3155` | same |
| `modern/tests/original-perl/pinned-drreadb.cgi` | `1b13a1a855490c80c88b0fa117676c68b6440753` | `1b13a1a855490c80c88b0fa117676c68b6440753` | same |
| `modern/tests/original-perl/pinned-drreadc.cgi` | `f363bcdab6022581976b6b99dd5e095b51f5f238` | `f363bcdab6022581976b6b99dd5e095b51f5f238` | same |
| `modern/tests/original-perl/pinned-drwrite.cgi` | `0abc25f24ea6bd06576d5d1ba31eeb82419a2fee` | `0abc25f24ea6bd06576d5d1ba31eeb82419a2fee` | same |
| `modern/tests/original-perl/pinned-dwarf.cgi` | `fb5bf73f2064647eb6df8759e33aaae4909bb4c9` | — | absent |
| `modern/tests/original-perl/pinned-gd-b.cgi` | `712cacab0ce4accdff2f6fc6ff4b5cb71f1678c5` | — | absent |
| `modern/tests/original-perl/pinned-gd-bbs.cgi` | `976e620a6370d752d98502d64eeb11273e4a1ada` | — | absent |
| `modern/tests/original-perl/pinned-gd-e.cgi` | `5580c540934d04316ea4f37f9ea80aa213f2d628` | — | absent |
| `modern/tests/original-perl/pinned-gd-f.cgi` | `4b3b8e2cb117e98aa82449c7943bb498c7ca1590` | — | absent |
| `modern/tests/original-perl/pinned-gd-i.cgi` | `168849940254c5e4939a3bef0f7af84c24a5c9ee` | — | absent |
| `modern/tests/original-perl/pinned-gd-m.cgi` | `b18dd3166709e270e5cb2d525ce404bca80551ca` | `b18dd3166709e270e5cb2d525ce404bca80551ca` | same |
| `modern/tests/original-perl/pinned-gd-o.cgi` | `f3ef00c7c518f9c59d571867303674673db7b889` | — | absent |
| `modern/tests/original-perl/pinned-gd-s.cgi` | `2b743fdab85b897ba6a621f100df656f884ab29b` | — | absent |
| `modern/tests/original-perl/pinned-gd.cgi` | `8eea04ea3109a3751186c505e70561dec099c1ff` | — | absent |
| `modern/tests/original-perl/pinned-hometown.cgi` | `cb1fa718d210d7fae5ef8ee01f9bdc29d276f251` | — | absent |
| `modern/tests/original-perl/pinned-inc-dec.cgi` | `af3f9ef6bd7123d9667675843b68678c181cabee` | — | absent |
| `modern/tests/original-perl/pinned-inc-dr-edit1.cgi` | `e1b7319efb20ff56b5a2a04783906ca3b649bf2e` | — | absent |
| `modern/tests/original-perl/pinned-inc-dr-edit2-entry.cgi` | `5ddfbd3e330b0f2c6c97122a273588b5e6d3323b` | — | absent |
| `modern/tests/original-perl/pinned-inc-dr-edit2.cgi` | `4085a0743b1a8e59d2d1eb0da62ca5af222f9f75` | — | absent |
| `modern/tests/original-perl/pinned-inc-dragon.cgi` | `76bb00f247733630cbcc374a82f693638f653b71` | `76bb00f247733630cbcc374a82f693638f653b71` | same |
| `modern/tests/original-perl/pinned-inc-dras-dredit.cgi` | `3d995cc43a0c55c35903595ed2eb57805ece1578` | — | absent |
| `modern/tests/original-perl/pinned-inc-dras-jkedit.cgi` | `15bdb1c3c6d039cb6de6dbbfdc04bd02b1fe91da` | — | absent |
| `modern/tests/original-perl/pinned-inc-dras-predit.cgi` | `4030330b0a2faf4d45158dbee22df62c91870ca7` | — | absent |
| `modern/tests/original-perl/pinned-inc-dras-rcedit.cgi` | `f6a3c3097bcd32cce74d0405c285c521c399668b` | — | absent |
| `modern/tests/original-perl/pinned-inc-dras-stedit.cgi` | `be75e7b69096f1819cf15137b15bd62837e2f484` | — | absent |
| `modern/tests/original-perl/pinned-inc-dwarf-edit.cgi` | `1903e3099c9973bb645e0e2ab2bc1aebbff83ca7` | — | absent |
| `modern/tests/original-perl/pinned-inc-dwarf-form.cgi` | `713fb99d8fa7dd934c2dd47517c5547a37d3010b` | — | absent |
| `modern/tests/original-perl/pinned-inc-dwarf.cgi` | `8e8326b53a02805edca2043b0113af3c27837575` | — | absent |
| `modern/tests/original-perl/pinned-inc-gd-bbs.cgi` | `739f18dc9ca645d3f53da9555496b71c5e95575a` | — | absent |
| `modern/tests/original-perl/pinned-inc-gd-entry.cgi` | `f28cdcc1778534cbf1c84195df7ab749519be5a6` | `f28cdcc1778534cbf1c84195df7ab749519be5a6` | same |
| `modern/tests/original-perl/pinned-inc-gd.cgi` | `fc29abc74d79ee282b86a05a5fa56d9ffd35aa2c` | — | absent |
| `modern/tests/original-perl/pinned-inc-guild-cmd.cgi` | `da98ed860da73f6e4d8853d9dd3971e4c016ed0f` | — | absent |
| `modern/tests/original-perl/pinned-inc-html-bride-edit.cgi` | `faed450880743d798c878377fc99ba8755b93fde` | — | absent |
| `modern/tests/original-perl/pinned-inc-html-bride-list.cgi` | `6ad71d5e55f771841fb9d5a6bf0e48bd338f34a5` | — | absent |
| `modern/tests/original-perl/pinned-inc-html-bride.cgi` | `ceafe188e2a833f7285582b5562f3df801fb8217` | — | absent |
| `modern/tests/original-perl/pinned-inc-letter-edit.cgi` | `a0ac79de67a027fc915bba2d1af9cd7031c76c45` | — | absent |
| `modern/tests/original-perl/pinned-inc-letter-form.cgi` | `7293ab673685b0fa9545f43fb2924fb84ebebc9a` | — | absent |
| `modern/tests/original-perl/pinned-inc-letter.cgi` | `89a5f523c47d9a4c6659a91ebf310dfac662af07` | — | absent |
| `modern/tests/original-perl/pinned-inc-req.cgi` | `29de51b7b519fcfcfbd0810a3c180e7357374d34` | — | absent |
| `modern/tests/original-perl/pinned-inc-treebbs-all.cgi` | `bcc70d4e7e3ec88c3906622b0a481845fce96e10` | — | absent |
| `modern/tests/original-perl/pinned-inc-treebbs-edit.cgi` | `406b388c0c2f9a45b2d68dfbdfbe0a660dc9603c` | — | absent |
| `modern/tests/original-perl/pinned-inc-treebbs-list.cgi` | `be119c36717ea8dbc620444970029dd4f27b1d58` | — | absent |
| `modern/tests/original-perl/pinned-inc-treebbs-view.cgi` | `5b76a9fed1ea370c8873ca7747580e8cf5266563` | — | absent |
| `modern/tests/original-perl/pinned-inc-treebbs.cgi` | `6fa25ce01d7ada4f9b7135780c52bcd67733d90b` | — | absent |
| `modern/tests/original-perl/pinned-ip.cgi` | `2624e31edd1966c9535b9dd43dbce003d8ffa9a7` | `2624e31edd1966c9535b9dd43dbce003d8ffa9a7` | same |
| `modern/tests/original-perl/pinned-letter.cgi` | `85f616d09a3bf5a76e36169152eff4245e626565` | — | absent |
| `modern/tests/original-perl/pinned-login.cgi` | `1e5963c52a4ca82d75922b5a1ca3b3db14fef436` | `1e5963c52a4ca82d75922b5a1ca3b3db14fef436` | same |
| `modern/tests/original-perl/pinned-lord-f.cgi` | `b96734f54267645c080c86d32aca5e778023b50b` | — | absent |
| `modern/tests/original-perl/pinned-lord-public.cgi` | `e830d66e520801bd0d75f778a93e17786e7c9fe1` | — | absent |
| `modern/tests/original-perl/pinned-lord-s.cgi` | `8754dabf130a521aa243fc0568910d5f52523362` | — | absent |
| `modern/tests/original-perl/pinned-membership-user.cgi` | `8e817c535d4cd17e68d65f0e2f67846a344b5094` | `8e817c535d4cd17e68d65f0e2f67846a344b5094` | same |
| `modern/tests/original-perl/pinned-name.cgi` | `ae3b3a862fc78b8775795ed88d5d1911861b3d80` | `ae3b3a862fc78b8775795ed88d5d1911861b3d80` | same |
| `modern/tests/original-perl/pinned-other.cgi` | `2463a62fb4cac2364a7c8c7f8f0823d619396157` | `2463a62fb4cac2364a7c8c7f8f0823d619396157` | same |
| `modern/tests/original-perl/pinned-palace-s.cgi` | `f3a918d6fcffd435e478dce53b812a89c1429ef2` | — | absent |
| `modern/tests/original-perl/pinned-palace.cgi` | `e197a6f05c6d155e3a38aadebf92682a4b20b565` | — | absent |
| `modern/tests/original-perl/pinned-plug-letter.cgi` | `53c33a03bfa8023b259ddb822d6ae238c6e1fee4` | — | absent |
| `modern/tests/original-perl/pinned-req-f.cgi` | `a89dddc8cde614bfc08092327f6f251f287b6d8b` | — | absent |
| `modern/tests/original-perl/pinned-req-l.cgi` | `b4f509eb0066f03b1b3132f802c4a72cd53ec051` | — | absent |
| `modern/tests/original-perl/pinned-req-s.cgi` | `e2fb94dd67755b274d1706de6e2f28087dc121cb` | — | absent |
| `modern/tests/original-perl/pinned-req.cgi` | `dc0f5308e49bfab09e2dc70efed26070ded7d390` | — | absent |
| `modern/tests/original-perl/pinned-shop-a.cgi` | `31bddddcfacfd91f7d778c3341b8b7f63d1aa6eb` | `31bddddcfacfd91f7d778c3341b8b7f63d1aa6eb` | same |
| `modern/tests/original-perl/pinned-shop-b.cgi` | `82ee6a3794393608dd99a761f1cbe3b5d99bca33` | `82ee6a3794393608dd99a761f1cbe3b5d99bca33` | same |
| `modern/tests/original-perl/pinned-slime-l.cgi` | `a1f615108e614196255097c03aff13ea0f09081f` | `a1f615108e614196255097c03aff13ea0f09081f` | same |
| `modern/tests/original-perl/pinned-slime-s.cgi` | `458c594aebb933486531c6234e846cae9e98e29f` | — | absent |
| `modern/tests/original-perl/pinned-slime.cgi` | `2eccc7ccc5bc493596b51542509c0244795abdd0` | — | absent |
| `modern/tests/original-perl/pinned-street-shop-page.cgi` | `aa8b04dcec124276cb5b4eeeba650137b4449779` | `aa8b04dcec124276cb5b4eeeba650137b4449779` | same |
| `modern/tests/original-perl/pinned-time.cgi` | `e164091d4dc6de084bb4770e0b9b4bf6005d9f3f` | `e164091d4dc6de084bb4770e0b9b4bf6005d9f3f` | same |
| `modern/tests/original-perl/pinned-town-scenery.cgi` | `07cf4cf8fe3b3c9ada166d0f75bdf76c884b8244` | `07cf4cf8fe3b3c9ada166d0f75bdf76c884b8244` | same |
| `modern/tests/original-perl/pinned-treebbs.cgi` | `aec953b1c482972d8c524999f3d3043bb87dcb4b` | — | absent |
| `modern/tests/original-perl/pinned-wis.cgi` | `9cf103e681229dd765c04465a41aa4975d9d7fac` | — | absent |

### Documentation (87)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `modern/docs/r4-army-conflict-command-candidate.md` | `b87454e5b17f4e8c40238dfe79769437b0a473a7` | — | absent |
| `modern/docs/r4-army-personnel-candidate.md` | `b7b12bfdcf3e410661c16c4a68dcf7e3349cd603` | — | absent |
| `modern/docs/r4-army-town-file-persistence-contract.md` | `999fe770784b42e372946874b98843977d3e5ea6` | — | absent |
| `modern/docs/r4-b-enabled-source-closeout-20261130.md` | `4c6ac169e540ed5b57d08756b24e4f3b1f06a6c9` | — | absent |
| `modern/docs/r4-b-external-use-scope-20261202.md` | `4812307d4ceffda49d9802ec66a0970e077621e6` | — | absent |
| `modern/docs/r4-b50-conflict-period-prefix.md` | `f122f1e53be8dcb1a1579d4940b37f8d327f036c` | — | absent |
| `modern/docs/r4-bulletin-boards-candidate-20261127.md` | `93e4e5eec44e9b84c794f54dada453d6abe73ac8` | — | absent |
| `modern/docs/r4-conflict-full-pre-event-prefix.md` | `d88d05079b24daf91090daf06fb5acbab6e244ef` | — | absent |
| `modern/docs/r4-dragon-dispatch-candidate-20261127.md` | `b21d29688163b18ab0237a7b527dd7879b7a8113` | — | absent |
| `modern/docs/r4-dragon-entry-candidate-20261127.md` | `4ad36cb1ef17328944f2deec67e9525db489cd99` | — | absent |
| `modern/docs/r4-dragon-facility-producer-candidate-20261127.md` | `c063e7daca90b49efa07871ad90ee093e5fbac98` | — | absent |
| `modern/docs/r4-dragon-log-rotation-candidate-20261127.md` | `9c56eba5beb1c4152030702d9625df217d55c8fa` | `9c56eba5beb1c4152030702d9625df217d55c8fa` | same |
| `modern/docs/r4-dragon-news-candidate-20261128.md` | `c7b2811830965fb3387513ee2ae91be90610009a` | — | absent |
| `modern/docs/r4-dragon-owner-detail-view-candidate-20261128.md` | `cd8052f6f64090c4c9c5e726e8786b8b72c2f822` | — | absent |
| `modern/docs/r4-dragon-owner-facility-view-candidate-20261128.md` | `362f5571721e64b6c5ee96f7e1512942667605b9` | `362f5571721e64b6c5ee96f7e1512942667605b9` | same |
| `modern/docs/r4-dragon-owner-page-source-contract-20261128.md` | `1e92951034a378983000b2ca5bb42c63e2527a8b` | `1e92951034a378983000b2ca5bb42c63e2527a8b` | same |
| `modern/docs/r4-dragon-parent-candidate-20261127.md` | `4402dfbbcc087f76b340597362b6c49daba733b7` | — | absent |
| `modern/docs/r4-dragon-pay-producer-contract.md` | `6aac6e3077d1e1604376d01196ea589366713a10` | — | absent |
| `modern/docs/r4-dragon-pay-race-20261126.md` | `253519d8fc00c09c258f6942e195d1e2b270b7e4` | — | absent |
| `modern/docs/r4-dragon-public-view-candidate-20261128.md` | `d67f024a71896702eac6080d470ab5754a2f4ecf` | `d67f024a71896702eac6080d470ab5754a2f4ecf` | same |
| `modern/docs/r4-dragon-purchase-candidate-20261127.md` | `b06d1a6375e242872cd9cdf170604b91240e53cb` | — | absent |
| `modern/docs/r4-dragon-race-closure-candidate-20261127.md` | `c80a938e827f643128d5a8fe21b170e7c104fe5f` | — | absent |
| `modern/docs/r4-dragon-race-finish-candidate-20261127.md` | `93b48bbd0deb53cb94836c62ebbdf606ec0b9d37` | — | absent |
| `modern/docs/r4-dragon-race-progress-candidate-20261127.md` | `b0097b11ac3921619ed6fab4be3039c8f3e190c8` | — | absent |
| `modern/docs/r4-dragon-ranch-producer-candidate-20261127.md` | `9544162bb91f212699bb97a5116a01091313b83f` | — | absent |
| `modern/docs/r4-dragon-stale-stable-policy-A-20261127.md` | `9451acfbeaeba1a2f7f4dfbd9af131a2fa71a8e3` | — | absent |
| `modern/docs/r4-dragon-training-candidate-20261127.md` | `1ca0c212c559afcfec9a2bad1959ee2887b6ee4c` | — | absent |
| `modern/docs/r4-dwarf-delivery-candidate-20261127.md` | `4dd547539e4a38edfd930e23cf14350017294dcc` | — | absent |
| `modern/docs/r4-dwarf-empty-selection-candidate-20261203.md` | `d4200d32383e48962ae836fda4b6f2fe99a9c831` | — | absent |
| `modern/docs/r4-dwarf-views-candidate-20261130.md` | `34142fa43ff9e211029811e4d8ce60b3b76f7b0d` | — | absent |
| `modern/docs/r4-exchange-views-candidate-20261130.md` | `7f56821e1cbe1f37970075f616c2138b173c52e3` | — | absent |
| `modern/docs/r4-external-cross-period-candidate.md` | `2906e1ddb10d67deebedc6dd4ee27967352e74f2` | — | absent |
| `modern/docs/r4-external-event-hash-lineage.md` | `1627b6657b83fc910f4792d2eb84a310392f33ba` | — | absent |
| `modern/docs/r4-external-file-effects-contract.md` | `72fa9276c70f7320f9e0472f917cfb8e6e806e88` | — | absent |
| `modern/docs/r4-guild-command-forms-candidate-20261129.md` | `b31b1e324346a85be1767e24084c1a05ec5b9e7e` | — | absent |
| `modern/docs/r4-guild-commands-candidate-20261127.md` | `1d61930ddb648f07b4ab2182abf77069b6ff740a` | — | absent |
| `modern/docs/r4-guild-detail-view-candidate-20261129.md` | `8a797aec26e7ee8d34ecef40126f88bc108f08ec` | — | absent |
| `modern/docs/r4-guild-dragon-transaction-research-20261125.md` | `3d6ed0fce853cf883270be994f99325332869d33` | — | absent |
| `modern/docs/r4-guild-entry-candidate-20261126.md` | `df2be72992ccf55eff11da4108ce4fdabb2f79fa` | — | absent |
| `modern/docs/r4-guild-establishment-candidate-20261126.md` | `f3fe74804f9206e856effd499c5ef2658eeed8a5` | — | absent |
| `modern/docs/r4-guild-file-persistence-contract.md` | `f6e12ccc664c7a8d574350f1aab2d10adfd98860` | — | absent |
| `modern/docs/r4-guild-hall-view-candidate-20261128.md` | `53b4397d5fdbdc3a367da1de29dc160648571603` | — | absent |
| `modern/docs/r4-guild-intelligence-candidate-20261128.md` | `87b325a7482ec755225e33212fdf70671a6bd878` | — | absent |
| `modern/docs/r4-guild-ledger-lifecycle-candidate-20261126.md` | `430fdfa2c6c85f572e6cf4a51e28d1a6a47530d2` | — | absent |
| `modern/docs/r4-guild-member-forms-candidate-20261130.md` | `5fc3f0959983844edc4a49fd2b776796ee8e73af` | — | absent |
| `modern/docs/r4-guild-office-forms-candidate-20261129.md` | `e2cdb59918abe3e585a9e9aca192db40051a5cb2` | — | absent |
| `modern/docs/r4-guild-peer-buy-form-candidate-20261203.md` | `aa3e35661ae2e69738389475fa5c108c358885d0` | — | absent |
| `modern/docs/r4-guild-peer-dragon-failure-research.md` | `dd1735a7a3201d7fe1efb621f9b056c7d667bb74` | — | absent |
| `modern/docs/r4-guild-peer-purchase-candidate-20261126.md` | `95d45f796c651b0c4451db1fa3e4e53d148f14f1` | — | absent |
| `modern/docs/r4-guild-peer-transport-candidate-20261202.md` | `ea7413accec824d572660d17f5825f8c5075df63` | — | absent |
| `modern/docs/r4-guild-personnel-candidate-20261126.md` | `9172f1b64e5eac385b40e1451f12a6041f7ad361` | — | absent |
| `modern/docs/r4-guild-player-policy-A-20261127.md` | `9c6f3fac1919bb09529d57a622ae0b40f5540217` | — | absent |
| `modern/docs/r4-independent-army-integration.md` | `e63cdd541a278438e6484dc9c925786f02113dfe` | — | absent |
| `modern/docs/r4-joint-candidate-publication-20261126.md` | `58c2e942fb684dcfecfb41f061e969ebbf282a3a` | — | absent |
| `modern/docs/r4-letter-box-candidate-20261127.md` | `f5d9815a12c92905b9b7020c83761b4f7e7cb452` | — | absent |
| `modern/docs/r4-lord-independent-fiscal-integration.md` | `ef9041763f687fd7e9785e1202b00bbea8a0d4b8` | — | absent |
| `modern/docs/r4-lord-inside-candidate.md` | `bf4c470bc2be006f2cb05c8d314d5b79ff4ac9c4` | — | absent |
| `modern/docs/r4-lord-live-slice-tax-candidate.md` | `6e5812e55389f1338b20abd2573dfb2f1b82fa93` | — | absent |
| `modern/docs/r4-lord-sale-tax-candidate.md` | `e96d1e461490c41557abd3607b19e5a10dfd69cd` | — | absent |
| `modern/docs/r4-lord-tax-policy-wire.md` | `e1611c4365fbcbc0205512b4344a9c17bb0ca38e` | — | absent |
| `modern/docs/r4-lord-views-candidate-20261130.md` | `ed132f87d57c998362ad3d640437ebf0ca5dc4b0` | — | absent |
| `modern/docs/r4-mixed-rebel-shared-rng.md` | `5ad5691027481b5cbbd22d57de4312d0b80988ea` | — | absent |
| `modern/docs/r4-normal-commerce-completeness-audit.md` | `29458f94944b9c7c9cbdb95c8bdbe11be6404910` | — | absent |
| `modern/docs/r4-original-army-lord-guild-commands.md` | `8632fab57b847149473bb7b28441c9d4d709e906` | — | absent |
| `modern/docs/r4-original-guild-establishment.md` | `ebcab74dd2f352c1d6ed9c54330852d75c7c9803` | — | absent |
| `modern/docs/r4-original-palace-guild-membership.md` | `3b39919dd6d56728973a473b7a0bb06580e031d7` | — | absent |
| `modern/docs/r4-owner-help-neverr-candidate-20261203.md` | `ecb1b7ae194adddc61f959eac6a6ec35d2a60b62` | — | absent |
| `modern/docs/r4-palace-multishop-candidate-20261202.md` | `cdce40a63680cd855708bc7598c907ec04a88ae2` | — | absent |
| `modern/docs/r4-postal-delete-wrapper-candidate-20261203.md` | `383889e34e0eb6ccc6a62c4b1edbcb90078b2027` | — | absent |
| `modern/docs/r4-postal-views-candidate-20261130.md` | `e45a0540c35dcd69f654c512ba9e80af886269da` | — | absent |
| `modern/docs/r4-request-board-candidate-20261127.md` | `325d9edeb177632d4b3a09b6c3da1d191d6814f4` | — | absent |
| `modern/docs/r4-request-board-views-candidate-20261130.md` | `c6e63438901401f9b1d8ab95e8ff704a1909d130` | — | absent |
| `modern/docs/r4-shared-house-candidate-20261127.md` | `9b7088fadf7d2ee8fa6ad0da498ea33eeb64e795` | — | absent |
| `modern/docs/r4-shared-house-views-candidate-20261130.md` | `d0db29f1687d15064b5ff5cae4badf8093d50639` | — | absent |
| `modern/docs/r4-shop-lifecycle-directory-candidate-20261127.md` | `5c2d152daae9df576ce68028ffe51e69df8e08ee` | `19b3761e8985baf6bcefd323b0cd78882b122070` | different |
| `modern/docs/r4-shop-lifecycle-external-source-20261127.md` | `e8d3ae779bd19c14bacedc3e7b901891eaca7d3d` | `11b9cd7bee481f692b06bf819bffbbe19575af12` | different |
| `modern/docs/r4-shop-lifecycle-source-candidate-20261127.md` | `bf9d5c5ee520f0ed6a75d55393763331e5d271fd` | `bf9d5c5ee520f0ed6a75d55393763331e5d271fd` | same |
| `modern/docs/r4-street-menu-candidate-20261128.md` | `44df762a6ac4000a8edf373080acae1e23294547` | — | absent |
| `modern/docs/r4-street-shop-list-candidate-20261128.md` | `69fdf40f5f806413a02b3545205c019062708cd2` | `69fdf40f5f806413a02b3545205c019062708cd2` | same |
| `modern/docs/r4-territory-conflict-period-source.md` | `87d811ca0e45ad99caf01a543268ee6abecf658f` | — | absent |
| `modern/docs/r4-territory-mixed-rebel-slice.md` | `06ff56d20c3a5bf5a784023a072d3f1dace37d57` | — | absent |
| `modern/docs/r4-town-scenery-candidate-20261128.md` | `0076e8a93511817098748789beca605420e51c2b` | `0076e8a93511817098748789beca605420e51c2b` | same |
| `modern/docs/r4-two-shop-identity-source-boundary-20261126.md` | `989d86b4b11e893f3b298959eb6e83da07a18cfb` | `989d86b4b11e893f3b298959eb6e83da07a18cfb` | same |
| `modern/docs/r4-unified-baseline-intake-20261125.md` | `fbf0bea92630730e235452bd4e0111d3044df8b2` | — | absent |
| `modern/docs/r4-unified-baseline-source-adapters-20261125.md` | `ab6a005f7720f6f4882ba00924ebc356c95c44e4` | — | absent |
| `modern/docs/r4-wis-candidate-20261127.md` | `fdf77a12fb115af92f8f1298dae8fd01010c9796` | — | absent |
| `modern/docs/r4-zero-army-riot-source.md` | `2ef98ae2543a8cabea994c93bc0033f099783a7b` | — | absent |

### CI configuration (2)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `.github/workflows/b-controlled-source-views-20261130.yml` | `2760345588ad95ed2a4dfb473262ecb394d83994` | — | absent |
| `.github/workflows/verify-r4-genuine-rebel.yml` | `4f99e4c677bd5f47981f27f141bc17a429141495` | — | absent |

### Other paths (including shared runtime/fixtures) (4)

| Path | B blob | D102 blob (— absent) | Relation |
|---|---|---|---|
| `modern/local-ui/app.js` | `4b02534cc7f45edd09c25990d6b471a7e78a1eec` | `83bef0d147d8a0ff75152d3613887cb518442259` | different |
| `modern/local-ui/index.html` | `0b81d3d1dc79f5e755a09df73f2cfb58d4e9f833` | `b6b6711a17237a82f7d6902968acb88143e59771` | different |
| `modern/scripts/audit-normal-commerce.mjs` | `492026b89bf8031a0ce2fe0ae9e61da1e0eebf2f` | — | absent |
| `modern/scripts/dev-local.mjs` | `ec769a783e70a2c3a9b9d6ca3b222ba786384752` | `93f2c359e5e5bd119bb321f2941f17d1068136ac` | different |


## 下一步／收束門檻
先核 B exact source push 及 full/R4 最新原始 CI；真缺陷只修 B 所有範圍，禁止降斷言。若新三批未證，不宣告 B 收束完成；無新增來源缺漏則不重造已有候選。交 D 依上述功能包逐批收錄，保留全部歷史證據；獨立正式玩家未完成不阻擋無關移植。回滾以正常 revert，不 reset/force，PR 不合併。

# A55 — ReadLog Unicode 字面值搜尋差分及新聞分頁補證

父 A54 397ddef2149ebf1edc44a0cf3f7163b759885b7a / tree 04870e2f886b5b0c830fbd9d50a0ea1177f60751。本批僅 A 正常經營新聞呈現／查詢，不改原版、交易、RNG、時鐘、權限、持久層或其他窗。

實讀 A54 交接 7350755835、A50–54 五份文件及 commits/tree，五批 tree/parent 與交接吻合。#22/#25 head/base、正式基線 08fdd3b31ff130e66d0337360430fda3d73fdc8d 已重核。A50–54 runs 46914975360 / 46915580211 / 46916003010 / 46916550890 / 46916932823，jobs 143580349492 / 143582499049 / 143584023495 / 143586013388 / 143587405230，查詢均 in_progress、checkout step success，原始 log 兩次均 404 BlobNotFound；actual checkout/tree、JS/Perl totals 及新測試結果仍待證，非已確認失敗。A53 歷史 fixture 紅燈不得預先宣稱。

真正差分：frozen plug/log.cgi / pinned-log.cgi blob 0f9143c49d1552233f27754e3937e1cdc2740f0a 的 ReadLog 使用 UTF-8 rows 上 /\Q$keyword\E/oi；原 JS toLowerCase().includes() 漏匹配 Straße/STRASSE、Σ/ς、ﬃ/ffi，誤匹配 İ/i。修 shared-source-news-query.mjs：逐 codepoint fold、完整 expansion 邊界、Cherokee/Greek/full-fold 例外、ASCII 快路徑。保留 literal、target case-sensitive、Perl false '0'、模式、排序、授權已篩 rows、頁碼及 DTO。無 HTML 執行或新權威。普通 Unicode mapping 仍使用 JS runtime，特殊表從本機 Perl 5.40.1 / Unicode 15.0.0 的 fc 差分導出；Node22.16.0 Unicode16.0。新 Unicode 版本映射不宣稱全碼位跨版本一致。這是實作技術選擇，非改原版玩法。

本機非完整 checkout（git ls-remote DNS 失敗）。已將原版 pinned-log.cgi、core-page.cgi (aa8b04dcec124276cb5b4eeeba650137b4449779)、A54 helper 107695ba5167300f8845ecf8482bdd40e928a711 以 git hash-object 證明 exact。使用實際 Perl ReadLog、隔離臨時 log0/log1（含非授權 peer row）及 Node helper，372 組 Unicode 對照舊版 258 差異、修正版 372/372；另實際 GetPage/GetPageControl 192/192。提交版本 helper d36eb9ea9f86e639127d92bc27d3e144fa557b68 與新測試 0baeffb04daaa122eff7c6120427878167474c09 本機 node --test 2/2，fail/skip/cancel/todo 0（23 搜尋＋192 分頁案例），遠端 blob 與本機一致。不是 full Node/Perl 或正式玩家驗收。另 A53 整合差分測試擴大 47 rows、正負/超界頁、topic 忽略 query、exact page tuple/nav/total 及完整 HTML row，舊斷言保留；此完整 DTO test 僅語法解析、待 CI，不能借前述 2/2 稱其通過。

D 最新 c0fc6626e92bb6b2c329cd245e5066722bb79b48 (D101 7350622308)，F 最新 7f31e569d88c4ad933dedf8a417b4b18dd0e92e0 (F61 7350810261) 已實讀交接。D 仍需權威同街 log/actor/stock/receipt、B/D 真 NeverR，F 接實際 DTO；共享 helper 的選擇性收錄需確認 D/F 靜態提供及其獨立測試，不修改 D/F 分支。A50–54 未接正式多人 HTTP 與玩家驗收不得升格；D/C/F 各自工作不等待 A 的 CI。下一步核證 A50–55 原始 CI（尤其 A53/A54/A55），真失敗修當前 HEAD；未發現其他獨立 A 來源缺口前不另造批次。

A55.1 同批補正：擴充後 topic 斷言要求十筆，原 fixture 私有字串 SECRET_PEER 不含 case-sensitive 店名 Peer。實跑 exact pinned-log.cgi 的 ReadLog(102,0,'','Peer')，舊 fixture 0 真列、補 Peer 字面值後 16 真列，故保留十筆斷言並修 fixture（非 runtime 缺陷、A55 raw CI 尚無結果）。未回退或 force；A55 與 A55.1 歷史均保留。

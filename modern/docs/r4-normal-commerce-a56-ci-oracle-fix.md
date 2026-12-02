# A56 — A50 oracle 轉義修正與 A50–A55.1 exact CI 核證
父 A55.1 79892f75dd5d5023ff0c16d15b78dc46452c1ea8 / d0b9b2b3fbde88b84cc87ef1bdeedadf18da40b2。#25 固定 base ddd2f441ed5b36b8dcb94deaa193764eab7f2d21。六批均實讀完整 raw Node TAP，核對 checkout commit / 雙親及 tree；cancel/skip/todo 均 0，Node failure 後既有 pins/全量 Perl 步驟均未執行。保留歷史紅燈：

| 批次 | run/job | 實際 checkout | exact tree | JS |
|---|---|---|---|---|
| A50 |46914975360/143580349492|cf5a0ca45a47045f81629a1074271d55d29112fc|6db63aa92c12fcb1c825d4524c0e2b3427da150e|1621/1622|
| A51 |46915580211/143582499049|fcf97e2fabfd8dc0f26a448699b1c6b70822920d|f91c8d4576e4a371c2480fd5e855c9cfff89ff56|1623/1624|
| A52 |46916003010/143584023495|501143486ac352d239573eff1be080d0892019b0|8978a1100d7713bb67d96cd6326cceae41edb704|1624/1625|
| A53 |46916550890/143586013388|0e8cb8acaf7b65f876483ffb6a13d5662262e550|f44ff1e00c8de270ad529f17a3db89086a5a73f9|1624/1626|
| A54 |46916932823/143587405230|e7d1cb8aa21838ec1f58706ac85994e8af9121d4|04870e2f886b5b0c830fbd9d50a0ea1177f60751|1626/1627|
| A55.1 |46932227907/143643737051|ff3d6bd10382ea8fb21c3fd59b44207402db1656|d0b9b2b3fbde88b84cc87ef1bdeedadf18da40b2|1628/1629|

A53 historical failure exact mobile page=1 (line51); A54 raw ok1175, A55.1 ok1177，A54 修復已核證。A55.1 raw ok1153/1154 Unicode/分頁、ok1164 A52、ok1178 A54、ok1191/1192 A51；唯一 not ok1187 A50。A55 無獨立 run，不用 A55.1 冒稱 A55 exact。

A50 原版 core-item-submit.cgi bf895cb9c4672fe984cc9be352d52a856d3ac4e3 以 l("残%1",$DT->{item}[$no-1]) 顯示後態；frozen inc-locale.cgi 64ab4bc6cda3df970bcc0e9d066a1aeb41a81ac0 及 custom/inc-locale.cgi 07bb5811272d6243ba1c8f5317a44fe234f7ad36 均使用 Locale::Maketext::Lexicon gettext。CI actual (JS) 剩下100/2，expected (Perl oracle) 剩下%1。實讀測試 c3268de21668039b9e67ed35f87857b43fe0262d：JS 單引號字串內單反斜線 d 在送 Perl 前被吃掉，實際 pattern %(d+) 不匹配。以 V8 解析 exact 行核證，替換為 %([1-9]) 不受轉義影響。實際本機 Node22.16.0 + Perl5.40.1 小型 l adapter 對照 4/4（100、2、0、三參數中文訊息）；舊 adapter 四組未替換。非執行完整 CGI 或 Lexicon：本機缺 Lexicon、GitHub DNS 不通，無完整 checkout。保留完整 HTML 等值、私密資料、source drift、拒絕與前後態斷言；增加未替換 placeholder、100/2/0 後態數量檢查，修正後測試 blob 214c368af72a9b29d5bafe0a61c92277e6f84282。runtime 未改，不改原版數值、RNG、權限、資料權威。完整 A50 測試待真 CI。

新增 A 專屬 push focused workflow 僅限唯一工作分支，固定 github.sha checkout + tree log + 原版 fixture pins，實跑 A50–55 六檔完整現有測試；不是 full CI 的替代、未改 verify-modernization.yml，不收入 D 正式整合，不合併 #25。目的是避免等每次約一小時 full job 才發現 focused oracle 問題。原 full job 仍需核證。新 workflow 與測試均未宣告通過。

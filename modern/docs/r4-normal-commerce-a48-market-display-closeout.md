# A48 — A44–A47 原始 CI 核證及 shop-c 顯示契約補齊（2026-12-02）

四批 #25 固定 base ddd2f441ed5b36b8dcb94deaa193764eab7f2d21 的原始日誌已讀取，實際 checkout/tree 與各 A head tree 相同：

| 批次 | run / job | checkout | tree | JS | Perl |
|---|---|---|---|---|---|---|
| A44 | 46695719403 / 142815022082 | ad4d18a0ba5c10ac016ce0b9b120270f98de66d7 | 74af5aecc8f40dd372b4b907c5c3d726d88d9fce | 1612/1612 | 2778/2778 |
| A45 | 46697557640 / 142821681164 | 1f7af2293ea0472251a9ead5df47e94814146c06 | c3bdc5be1711929f3f14a7228fc6beff4db23795 | 1613/1613 | 2778/2778 |
| A46 | 46698310902 / 142824412532 | 6d08ffbc1bcc46647410d37e35c00adfcd4bbaec | 46ebf4cecc61fd96051abad7e0e0f71d3fec8d00 | 1615/1615 | 2778/2778 |
| A47 | 46698797077 / 142826181756 | c1295bdcfe809c36b34e7f955e1c8999c1462d71 | 3f4a6389a646f0e67107e6c02b65837229d23dd5 | 1617/1617 | 2778/2778 |

皆 fail/skip/cancel/todo 0，Perl 94 檔。A44–A47 來源候選必要既有差分核證完成；A48 新測試另計，非正式玩家驗收。

A48 補 shop-c 顯示契約：原版 plug/market.cgi 1aca77e9b373c25e53e445d64c101a7cc2246825、shop-c.cgi 2cfdc8acbae1b2259cbf966d8e490b6a6329355f、plug/page.cgi aa8b04dcec124276cb5b4eeeba650137b4449779、plug/img.cgi 052f580fdc420c630bb907187d4e2e1382f0c669、inc-func.cgi e7a8add7b0291901e71fe797783b664dff1568a0。沿用已 pin fixture。公開 DTO 新增 graphDisplay（原圖示固定資產名、width/height、文字 segments；手機/noimage 原文字含空白）、pageLink（shop-c, t=3；原版頁控不保留 tp/itn）。共用既有 balance/graph，不改經濟公式。F 可用結構資料渲染、不注入 HTML；負寬僅原版 raw graph 0–9，實際瀏覽器安全顯示由 F 負責。

新增實際 shop-c handler 及 GetMarketStatusGraph oracle，檢查兩種表單選項、商品欄、金額、圖示、分頁、空街、guest/owner、桌面/手機。僅隔離 DataRead、CheckUserPass、OutSkin、controlled compiled ITEM 與語系輸入；不是正式 auth/素材或玩家驗收。

剩餘入口掃描：inc-item-show.cgi 040665122724efadf530bd935ac448c680ec44bd；sc.cgi e94ab61410cc52fad2128f9aa85caa8b24c7302b；inc-sc.cgi 2e328443f3f83bd862f56a540e1357b31917651d。sc 是手機入口 wrapper，inc-sc 實際架位/稅/庫存/銷量/下架，A 既有 r4-normal-commerce-showcase-entry/source 測試及 sc-s log；A local-ui 有架位與原價回填，F 最新 0cc0267dad54541d5efcab71103ea4a9621e3c1f 文件 F41 已承接原版 50–120 選項、自訂價與停止陳列。D 最新 adf5f439721d207ae7e48415521120ac7de3fadd frontend contract 有 POST /api/showcase。此入口不重寫 UI 或交易，F/D 正式整合另計；多人 owner balance / shelf tax 的城市稅、公會費等資料來源仍需核對。未完成所有剩餘入口掃描，不宣告 A 全功能結案。A48 新 CI 待核證，未取得完整本機 checkout。

# A50 USE 原版結果顯示契約與 A48/A49 原始 CI 核證

A48 run46794216245/job143164147748 actual f604bee9ff0a9f5fe735feeffa5201ac774dbff3 / tree a2c6b78fd5fe59823e8c22f0da55fb620e9182b1；JS1619/1619、Perl2778/2778。A49 run46794736728/job143165911619 actual 6bc1015869da83f7e2a00a5996c7091646da3a92 / tree f4b091edcf2ecf20e5fec24a515e14c166db6f9e；JS1621/1621、Perl2778/2778。均94 Perl files，fail/skip/cancel/todo0，actual tree 與 head 一致。兩批新增原版 handler 差分皆通過。

實讀 item.cgi 9b4db56d6702d6b3475af0331fdcf1a27ed8d3c8、item-m.cgi 7ec2c01829c20e78feec53a1ed410ad7254b21c7、item-s.cgi bf895cb9c4672fe984cc9be352d52a856d3ac4e3、inc-item.cgi bb0244748088be0c5f1d24de7f9f7f05225278cb、item-t.cgi ded6d1efc44003b000e4f76562c6eb4ddcda4b29、plug/use.cgi 1bf4537cc41e344c144d840d43175c4c232765bb。原有 original-r4-use-form/disclosure 116 USE 表單、最大回數、拒絕順序與揭露已有原版差分，不重作。item-t 單店丟棄已實作，公會補助/全街批發依 B/D。

真正缺口：既有 local-ui renderUseResult 未完整呈現每筆取得/消耗後的最終持有量、超量丟棄訊息及原版結果順序。新增 original-r4-use-result.mjs，固定來源與 locale，供 D 在同一已提交 receipt + owner 後態取得原版有序文字與 rows；保留0量取得列與重複 ITEM、結果成功/失敗由 additem 列存在判定、原文溢出訊息只在成功區、實際費用時間、零次無法執行。GetItemUseTime 原版使用 result.expold；既有 receipt.useTimeSeconds 是交易前使用時間。不改 receipt schema、歷史、核心、授權、RNG、規則或 F UI。不可用後續 GET 不同 revision 的庫存代替提交後態，不把零次顯示當作新允許提交。測試執行 item-s 原版結果區塊、原版時間/金額 helper，使用受控結果（非執行真 USE）；新增 CI 待核證。D/F 接線獨立。

D 最新 b286bccdb8ebbdacf24f4ffe7d6700987c5e6d0a；F 0cc0267dad54541d5efcab71103ea4a9621e3c1f；B 6e237fb9253e742cb463680c7a094c352cb0b135（查詢時點）。不修改其他窗。

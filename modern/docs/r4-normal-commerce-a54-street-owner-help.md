# A54 — 認證店主小幫手及郵件優先分支

實讀 inc-main.cgi 5cd020011f6676ec4a8a202ab1bb28b90515ce8d、plug/letter.cgi 53c33a03bfa8023b259ddb822d6ae238c6e1fee4、locale zh_TW a512f6887cee214e66828769a382ad2b18bcd5b3。原版 ReadLetter NeverR 只計同街、同收件人、未讀 mode1 且未逾 172800 秒（等於期限仍有效），HelpMessage 優先郵件，再新店、髒污、空架、正常。既有獨立 owner help/scene 只 id1 且 mailSupported:false。新增街道認證 helper/scene，與舊 API 共用原規則，必須由 B/D 提供真 NeverR；不讀或標記郵件、不開新郵件權威、不假定缺少 count 就等於0。新增 mailbox/dwarf 固定來源路徑及連結資料，F 使用實際素材與 D 授權，不直接授權操作。新增原版 ReadLetter+HelpMessage 受控差分，包含跨街、錯收件人、逾期、邊界、系統通知、已讀、寄出及分支優先。來源 fixture exact blob core-letter-read.cgi。舊獨立 owner help/scene 契約不變。

A53.1 同批修正：新 oracle 的 page source 與 pg 數值不得使用同一 JSON key，topic 原版無翻頁（pageMax/prev/next=0），保留其他斷言。A53 此前 CI 尚未核證，不冒稱紅燈修復；A54 整合含修正。A54 CI 待證。

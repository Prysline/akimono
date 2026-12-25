# D91 原版請求入口與鎖內時間切片（候選）

- D84 checkout c85b378e9390d0f7c91db954c7b27e93cb21fd12 tree c446e917b3251f2c543c4cc8a22919415b14e9f8: JS1501/1501 Perl2829/2829. D85 checkout b93b71ba6a2f6c046b129f54f47cc5ca69d94f6d tree d218eec9fb2233b44ff6068827f4fb6368644d88: JS1508/1508 Perl2829/2829. D88 exact b01cd8160674d01908dad30e9f667129d7eb707b focused 14/14 + 13/13. D86/87/89/90 未取得完成 raw，D82/83 歷史紅燈保留。
- 原版 index/main/item 在 DataRead 前直接 Turn；action.cgi 先 GetQuery 再 dispatch；stock/balance/sweep/sweep-s/buy/buy-s/item-m/item-s/sc-s/new 無直接 Turn。只涵蓋 13 個 exact pinned route，不宣稱所有間接 callback 或其他 CGI 已審，不映射現代 HTTP 路由。
- inc-turn Lock→DataRead→ReadGuild→ReadGuildData→clock partition；以 D90 mtime gate 決定是否進入，再用獨立鎖內 play 首行 DTlasttime 與同一次 NOW_TIME 重用 existing 36h planner。保留 raw 0 tail 與 effective positive slices；不以 60 分鐘切段。clock regression/超過現有128 boundary guard 保留拒絕，尚非原版負時間回復或任意長間隔支援。
- 3 項新測試覆蓋來源 pins、13 routes、9 native Perl partitions、精確零尾、多期、mtime 與 locked timestamp 不相等、未知入口/來源漂移/偽造 token。Focused 擴充 D91 名稱篩選，不取代 full；CI 待核證。
- 純候選不提供 HTTP 時間輸入、鎖、事件或 CAS publication。C101 指紋相容問題仍保留：src bytes 改變會影響現有 runtime fingerprint，不放寬 HMAC、不代簽或覆寫歷史存檔；須另做受驗證遷移。正式帳號時間、合法 #13 與事件/存檔重播未完成。

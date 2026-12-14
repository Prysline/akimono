# A46 原版爵位榜／店主資訊

凍結 Core 738d71a2985fd088f2ca90f25145706392ee2365：inc-html-ranking-2.cgi d2228182c15278cb73b68617261ae3ba618fdc46；inc-html-ownerinfo.cgi cd05f0a0a65c1d8be7e242d4d92754123ce72b1a。新增相同 blob oracle fixture。

- 爵位榜：沿用 DataRead 原順序，同級保留原順序；0 不列；按原門檻顯示六級（空級仍列），高到低。共用 balance 的 config parser 與 level helper，不改門檻。
- 店主列：原版非訪客且桌面才顯示；使用已認證 actor 所屬店鋪，不接受公開 ownerId。名次來自既有 DataRead 順序，點數沿用 GetDTPoint helper，金額格式與原版時間格式共用 A 既有投影；不新增交易、session、保存或 clock 權威。
- A45 公開 DTO 收斂：僅首架代表商品公開售價；不輸出各架售價或原始創業秒數。
- D/F：reviewOriginalNewsInformation(sources) 接收 A45 sources 加 dignitySource、ownerInfoSource；describeOriginalNewsDignity({reviewed,shops}) 可公開；describeOriginalNewsOwnerInfo({reviewed,shops,ownerId,nowSeconds,guest,mobile}) 僅 D 在認證及街道 ACL 之後呼叫，F 消費 DTO。首頁榜單沿用 A45。
- 測試：原始 Perl handler 比對新增於 r4-normal-commerce-news-ranking.test.mjs；未取得 CI 結果前不宣告通過，C 正式玩家驗收獨立。

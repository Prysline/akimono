# A47 多人市價調查來源候選

- 凍結 shop-c.cgi 2cfdc8acbae1b2259cbf966d8e490b6a6329355f；plug/market.cgi 1aca77e9b373c25e53e445d64c101a7cc2246825。沿用既存 source fixture，GetPage、編譯器排序及 locale pin。
- 同街 DataRead 順序聚合：同商品每架重複計入該店存量；跨店累計加權價；最低價 0 的 Perl false 特例；全部店鋪今／前期銷售數均計入，但只列當下有庫存的陳列集合。原平均價 0 三欄均空白或手機 0。共用 calculateSourceMarketStatus、originalMarketBalance、originalMarketGraph；單店倉庫改用同一架聚合 helper。
- shop-c 商品選項按原編譯器順序與 tp 過濾，店鋪選項排除自己；表格不因 tp 改變，桌面 25／手機 5。B 的 shop-a、shop-b 照原分工，不複製搜尋／購買實作。
- D/F：reviewOriginalMarketSurvey(sources)；describeOriginalMarketSurvey({reviewed,shops,normalCommerce,overlay,population,viewerId,mobile,page,tp,itn,senditem})。D 提供可信單街 active DT、有效 EVENT overlay 與人口，viewerId 由 actor 解析（訪客 null）。公開 DTO 無全 WorldState、店鋪私有庫存或憑證。F 接既有 shop-a、shop-b 導航及視圖。
- 新增實際 GetMarketStatus Perl oracle 與選項、分頁、不變性測試；shop-c 全 HTML oracle 尚未完成，CI 待核證，不宣告正式 runtime 已整合。

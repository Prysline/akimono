# A44 — 新聞入賞榜（來源候選，2026-12-02）

原版 Core 738d71a2985fd088f2ca90f25145706392ee2365：log.cgi d499068d1e8df00abbab71e7bcdbb0b1290daaf2、inc-html-ranking-3.cgi 1803e4a17be304c20fd0776b13b79c36d489a1fc、inc-func.cgi e7a8add7b0291901e71fe797783b664dff1568a0、plug/detail.cgi 9a83d26fb29edee4032958f1e6de837a250f3384、plug/custom.cgi 93d7f77df648df0c46e5dca4763afd3d2c48654b、locale/zh_TW.po a512f6887cee214e66828769a382ad2b18bcd5b3；標準街 _config.cgi 87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0。新原版 pin 僅新增精確 fixture，不改 upstream 或既有 pin。

DataRead() 保留資料檔順序，log.cgi t=3 未執行 SortDT。依序穩定降冪 rankingcount、taxyesterday、money、整陣列 reverse、costyesterday、trush、rank、整陣列 reverse。不是每輪重新從初始店序排序、不是新增 ID tie-break。空街安全回傳零列，不仿造虛假玩家。合法 sparse numeric 欄位空值按原版 0；拒絕非安全整數、非 active 或重複 ID。原版 GetRankMessage 與 GetCleanMessage 的數值與桌面 bar／手機文字保留，原版標準街貨幣格式及 Core zh_TW labels 保留。

D/F 接線提案：reviewOriginalNewsAwards({newsSource,awardSource,readSource,detailSource,customSource,configSource,localeSource})，describeOriginalNewsAwards({reviewed,shops,mobile})。shops 必須是 D 同街已確認的 active DataRead 順序，不是 caller 自行提供的跨街集合或已重排榜單；DTO {source,title,mobile,rows}，rows 僅 key,label,metric,metricLabel,shopId,ownerName,shopName,icon,comment,value,display。display.kind=count/money/clean/rank，text 原版文字，clean/rank 有 percent 與 bar（mobile null）；desktop bar 為 source filled/empty。F 以文字節點及白名單素材渲染，不能注入原版 HTML。D 唯一正式 auth/public DTO/HTTP 發布權威；本批沒有路由、正式帳號、存檔或 UI 修改，訪客與玩家的 t=3 source projection 同一組。無跨街合併。

測試為受控原版 Perl HTML 差分，執行精確 ranking-3、真正 GetMoneyString/GetTagImgKao/GetCleanMessage/GetRankMessage，locale 查表及 table globals 隔離；涵蓋一店、多店、全同值、跨輪 tie、反轉、signed cash、空欄、desktop/mobile、不變性、秘密欄位不外洩、空街和拒絕。非正式玩家。未取得完整本機 checkout；新 CI 待查。A43 原始 CI 已重核 JS1610/1610、Perl2778/2778，actual 5f02dbe6459f526bef5198ec0a02e5819049c05b/tree 428084eba95dd38fe7500a7b9563a99cb323faa0。

狀態：來源已審／正常入口 log t=3／八個子榜候選實作／新差分與完整 CI 待證／D/F 尚未正式接入／C 尚未獨立驗收。下一批順位、爵位、首頁、店主資訊；多人市價與其餘 USE 分列。禁止把本次候選當成全新聞或多人環境完成。

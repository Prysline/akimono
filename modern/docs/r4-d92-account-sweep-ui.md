# D92 F39 正式帳號掃除介面選擇性整合

- 來源 F39 12e74758434aeb8acd8d6c5d2428a6afd1e3ad2e，HTML blob 20ea8dce14dec6159d912e3cc57ed9bec6c84878 原樣，client/UI 保留 D85 強制 source ownerClock 與精確秒數 label，不以 sweep 整小時或 shop.time 取代。F39 掃除時數只是操作選項；後端實際上限、receipt、CAS 不變。額外拒絕異店 receipt。
- 保留 F37/D85 既有測試，F39 fixtures 補必須的 D85 source ownerClock。新增真正同源 served client→account HTTP 測試，註冊/登入→合法 gift→discard #79 五張產生垃圾→掃除→舊 revision 拒絕、登出拒絕；Node cookie bridge 非瀏覽器，未執行完整測試，CI 待核證。
- 無新增原版平衡、保存格式、時間 command 或外部權威；D91 runtime fingerprint 變動仍須處理 C101 歷史相容，D92 僅 UI/test/workflow/docs。F40/F41 另批整合。

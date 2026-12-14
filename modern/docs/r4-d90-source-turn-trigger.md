# D90 原版 CGI Turn 更新准入（純來源候選）
- 凍結 inc-func.cgi Turn: stat(lasttime)[9]，不存在或 0 直接返回，NOW_TIME - mtime > UPDATE_TIME 才 RequireFile('inc-turn.cgi')。
- 標準街 _config.cgi UPDATE_TIME = 60*5，300 秒整不觸發、301 秒觸發。
- 原版 NOW_TIME=time()；inc-turn.cgi 鎖後 DataRead 的 play 首行 DTlasttime 是結算起點。write.cgi DataWrite 以 DTlasttime 更新 lasttime 的 mtime，不是任意當前系統時間。不可混用兩者或對玩家開放指定分鐘數。
- 新模組核對三個原版 blob SHA，純 gate 只表示是否需進入原版更新，不產生交易/時間推進/CAS/RNG/存檔。Perl probe 執行原版 Turn 本體，以真臨時檔 stat/utime 覆蓋缺檔、0、未來、相等、299/300/301 秒及長間隔。
- 仍需區分請求 NOW_TIME 與已結算 DTlasttime，核對原版入口與鎖內重新讀取，完成跨多期、精確秒數、事件／存檔重播。既有 minutes 命令不可直接轉為真帳號 HTTP。未宣告 CI 通過。

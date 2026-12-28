# 《商人物語》新版

把原版的 Perl CGI 遊戲移植成 Node.js 程式。目前是本機試玩版，還沒有公開營運。玩家用一個主帳號登入，可以在標準街、烏龍麵街和海商街各開一家店。

## 試玩

需要 Node.js 22 以上與 Perl。在 `modern` 目錄執行：

```sh
npm run play
```

用瀏覽器開啟畫面顯示的網址，從首頁登記主帳號、選街、開店。瀏覽器會警告一次憑證，因為它是在本機自製的。按 Ctrl+C 結束，再執行同一行指令就會接續存檔。

超過 7 天沒有登入的店鋪會閉店，停機期間也算在內。

## 備份與還原

先按 Ctrl+C 關閉試玩，再執行：

```sh
npm run play:backup                         # 備份目前的存檔
npm run play:restore                        # 列出所有備份
npm run play:restore -- --from 備份名稱     # 還原指定的一份
```

## 管理者

先在頁面登記主帳號，關閉伺服器，再指定它為管理者重新啟動。登入後，選街頁會出現「管理室」。

```sh
npm run play -- --admin 主帳號
```

## 其他文件

- [本機試玩詳細說明](docs/local-play.md)：存檔位置、時間推進、備份、管理室與閉店規則
- [和原版不同的地方](docs/original-behavior-issues.md)
- [各街道的原始規則檔](streets/README.md)
- [舊的啟動方式](docs/legacy-start-commands.md)與[逐階段開發紀錄](docs/development-history.md)：只供查閱，不是目前狀態

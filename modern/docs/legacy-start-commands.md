# 舊的啟動方式

[返回 modern 說明](../README.md)

> 這些是平台完成前的啟動方式，只供查閱與開發比對。要試玩請用 `npm run play`。以下是 2026-12-28 從 `modern/README.md` 原文移來的內容，「現行」「最新」指當時的情況。

## 現行玩家啟動指引（F180 候選，非公開發布）

現行玩家帳號入口是 `dev:account`；下文 `dev:local` 是歷史單店來源／差分比較入口，不是現行帳號或多人平台。先核對目前 checkout 是否含 `dev:account`（正式基線尚未收錄本 F 候選），使用完整 repository、Node.js 22+ 與原生 Perl，並確認環境檢查通過。以下為本候選程式的 CLI 契約，不代表已完成全功能、真人驗收或正式發布。

在 Bash（Linux／macOS／適用的 Windows Bash）中，首次啟動：

```sh
cd modern
npm run check:env
export AKIMONO_SAVE_DIR="$(mktemp -d)"
printf '請保存此私人存檔目錄：%s\n' "$AKIMONO_SAVE_DIR"
export AKIMONO_PORT=4173
npm run dev:account
```

開啟終端輸出的 `AKIMONO_ACCOUNT_READY` loopback 網址。在街道首頁登記店主、登入，透過已開放的真倉庫／市場／USE／陳列等功能經營。成功交易由帳號伺服器提交至已簽署的雙世代存檔；不要使用歷史入口的 reset 或另造存檔。使用 Ctrl+C 正常停止，下一次於**相同 checkout、Node/Perl 環境、review flags 及相同私人目錄**重啟：

```sh
cd modern
export AKIMONO_SAVE_DIR="/首次保存的絕對路徑"
export AKIMONO_PORT=4173
npm run dev:account
```

上述路徑是佔位符，必須替換成第一次列出的實際目錄。登入原店主續玩；不要再執行 mktemp 或將舊版／正式資料直接交給不同 runtime。備份完整目錄（含簽署資料及雙世代），不修改 key、proof、遷移 pin；相容性拒絕時保留原件並使用相容原版 runtime，不繞過拒絕。埠衝突可設 0 並讀實際輸出。預設 CLI 僅 loopback、單店帳號入口，不等於 E 主帳號選街或受控 managed V3 多店。OWNER_INFORMATION、USE_RESULT、CAREER_CHANGE 的既有 review flags 預設不啟用，只有已審模式才個別啟用，重啟保持一致。不得啟用 fixture RNG、legacy memory-only 或關閉 reviewed normal time。多人平台的正式玩家組裝仍待完成。

交付狀態以 [F 九層交付清冊](f116-unified-playable-delivery.md) 和 [PR #28 最新保存](https://github.com/Prysline/akimono/pull/28) 為準。F 唯一成熟版本正式程式正常 PR 合併責任，不等於公開部署；歷史紅燈與獨立驗收仍保留。

## 2026-11-27｜歷史 runtime 環境前置檢查（D 整合候選；非現行玩家入口）

**Node.js 22+ 與原生 Perl 都是目前本機新版的執行需求。** 即使不跑 Oracle，checkpoint 指紋與 EVENT hash/replay 仍須 Perl；不需要部署原 CGI server。Windows 建議由 [Strawberry Perl](https://strawberryperl.com/) 安裝，重新開啟 PowerShell，確認 Get-Command perl -All、where.exe perl、perl -v；Linux Debian/Ubuntu 可安裝 perl、git，使用 Node 22+。

在 modern/：
    npm run check:env
    npm run dev:local

開啟 http://127.0.0.1:4173。若需差分測試，npm run check:env -- --oracle、npm test；原版 Perl 測試另於 tests/original-perl 執行 prove -v *.t。npm run audit:runtime-deps 為不執行 Perl 的唯讀依賴清冊。dev:local 會先檢查原生 Perl Config/JSON::PP/固定 seed hash，缺少時明確拒絕啟動，無跳過 checkpoint 的模式。

**既有存檔注意：** Node/Perl 版本、架構與程式/source fingerprint 可能不相容；本次環境程式變更也會改 runtime fingerprint。先保留完整原存檔目錄與原版執行環境，新候選使用新目錄，不刪 key 或改 proof。Windows 實機全量相容性尚待驗證。詳細見 [執行環境依賴稽核](runtime-environment-audit.md)，包括安裝、錯誤診斷、Hash/RNG/歷史及長期 Perl 限縮策略。本工作不阻擋其他移植，不改原版規則、不強制移除 Perl。

> **2026-11-25｜現行基線同步：** P3 A–E 已通過並由 PR #17 正式合入 migration；下文 2026-11-23 及更早里程碑、未實作判定和 CI 數字均為歷史記錄，不是現行操作指令。 [最新基線、驗收與接續指引](current-baseline-status.md)。
>
> **下方為歷史內容，保留原始來源及當時紀錄。**


**2026-11-23｜R3 共用自然販售／時間里程碑受控來源範圍完成。** 已驗證標準街六種商品 (#10、#40～#44)、1–200% 來源定價、GetSaleTax、原版 ITEM 回呼、59 PLUS 與時間片；24 基準＋24 價格＋24 完整前 EVENT 時序 Perl 差分，以及真 HTTP、CAS、存檔／重啟均已通過。`projectR3PreEventTurn` 不覆寫 EVENT 期間資料，R4 接續處理原版 EVENT／SortDT／36h；舊玩家 B-41 在未執行 EVENT 後將其狀態保持未知，不能宣稱可無限制連續販售。完整狀態見 [R3 退出清冊](r3-exit-audit.md)。

**R3 退出驗收判定（2026-11-23）：** 來源六商品共用原價／百分比價格、需求、GetSaleTax、自然販售、ITEM 回呼及 59 PLUS 的 24+24+24 組真 Perl 差分與真 HTTP/CAS/重啟已成立，但完整 R3 尚未結案：正式時間仍有 EVENT 未知狀態，無法宣稱六種劍可無限制連續經營。**完整客觀通過／阻塞矩陣見 [R3 退出驗收清冊](r3-exit-audit.md)**。R4 的 EVENT／SortDT／36h 不以固定 fixture 代替，R0／R1 全量與所有 USE 均未完成。

**2026-11-23｜R3 六商品販售原版定價／稅額擴充：** 共用 `projectSharedNaturalSale` 從「固定原價」擴充到來源 `sc-s.cgi` 的 1～200% 定價；同一個來源支援的 #10、#40～#44 共用販售需求、價格懲罰、供需、售量、人氣與 `item.cgi::GetSaleTax` 超價附加稅，賣出總額與扣稅後入帳分開，`taxtoday` 更新。`shared-showcase-price.mjs`、來源審閱、`POST /api/showcase`、繁中 UI 與 B-43 兩代存檔接受合法來源百分比，拒絕任意造價和 201%／多餘欄位；原價 `priceOverride` 只保留測試相容。新增原版 Perl 6 商品 × 4 比例 24 組差分、原版直接「自然販售 → ITEM FUNCTURN/FUNCSALE → 59 PLUS」6×2×2 整合探針、標記稅額與需求原始碼 drift，以及真 HTTP 150% 稅額→保存→重啟。**完整 R3 退出仍須以最後同 SHA CI、EVENT 前置語義與合法連續經營驗收確認；EVENT 全生命週期與 36h 期末屬 R4，不可把未知事件當作無事件。**

**2026-11-23｜R3 ITEM 回呼分派與一分鐘抽樣（受控新增，整體未結案）：** 已在來源自然販售與 59 PLUS 之間加入依原版 `inc-turn.cgi` 審閱的 ITEM FUNCTURN／FUNCSALE 階段：標準街唯一 #70 回呼即使沒有持有者，60 秒仍會消耗一筆 rand(1)；並於 FUNCSALE 後清除 `_sale_count_` 暫存。原版 Perl 直接分派探針 `original-r3-item-callback-stage-probe.pl` 與 Node 差分已新增，真 HTTP 一分鐘／存檔重啟測試亦已補上；其他來源回呼或 #70 真持有仍拒絕。EVENT 17-key hash 順序、SortDT／36 小時結算、全部 USE／多商店尚未完成，R3 不宣告結案。


**2026-11-23 市場貨架修正／R3 續驗：** 已依凍結原版 `whole.cgi::GetWholeStore` 將一般市場清單改為只顯示 `wholesale>0` 商品，原版 79 ITEM Registry 另供倉庫名稱查詢；缺貨品不再佔據市場貨架，原本的 `market-buy` 報價、上限、CAS、PLUS 不變。R2-C 新增直接執行原版 `GetWholeStore()` 的 HTTP 貨架與排序差分，R3 真時間＋PLUS、重啟後在售貨架與庫存同步回歸；本修正不代表 EVENT／FUNCTURN／FUNCSALE 或 36h 結算完成。

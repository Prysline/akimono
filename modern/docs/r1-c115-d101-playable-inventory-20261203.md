# C115 fixed D101 playable inventory and raw evidence (2026-12-03 UTC+8)

D101 c0fc6626e92bb6b2c329cd245e5066722bb79b48 / 3bbd3b1c9701281ee9654aae795fa5b6a8a9a5f8; actual full merge ba1af2e91eac5aec2feef4f46f0af911e4e24e54 same tree. Official baseline unchanged. C114 60a7d3837234c35d5124463c1ac7f86a1f425dfe / 12f6058d9830b9974ebacf124d714870fd71b92b. No production changes.

## Raw evidence refreshed
- C112 repaired migration run46931058639/job143639474585 actual C114 merge47e97a8, D80 721bf5b5 and D99 b286bccd, 1/1 zero fail/skip; exact fresh history only, not C101/C105. C114 full46931058341/job143639471913 1350/1350+2456/2456.
- C113 run46931058531/job143639473753: A49 2/2 F61 4/4 independent 1/2; shelf passed, fiscal expected null got balance with garbage50000. C fixture created dto.ownerClock and dto.balance.clock from same reference; structuredClone preserves alias, so one label mutation changes both and cannot demonstrate mismatched clock. JSON wire clone separates aliases before mutation; all five negative assertions retained. Candidate correction awaits raw CI; if further red investigate separately.
- C114 run46931058580/job143639474235: A51 2/2 B31/31 independent2/2, 158 row pairs, transport [1200,900,600,450,675]. Controlled source, no live authority.
- D100 full46915131132/job143580915033 1536/1536+2829/2829; D99 full46914452335/job143578448562 1534/1535, P5 real purchases must exceed all non-work funds, historical red retained. D101 stable46 EVENT13 offline1, full1536/1537+2829, P4 natural cow skip1.
- A55.1 79892f75dd5d5023ff0c16d15b78dc46452c1ea8/d0b9b2b3fbde88b84cc87ef1bdeedadf18da40b2 full46932227907/job143643737051 1628/1629; A50 actual remaining 100/2 vs Perl %1 remains, source locale/oracle diagnosis belongs A.
- B c1538641627a82bd41bf5ed968f107f92fef95a4/c7fa43ec53f6d09262c855234f6840c25d4d23bf full46931402475/job143640753514 1820/1820+3273/3273; focused46931402371/job143640753982 17/17 peer buy form. Earlier B P3 debt refusal and #65/2 prerequisite reds remain historical.
- E2.7 ae3429c2bed67647852ab1468a2a670dfa021f46/cdd191ae79a87b05768cf8494a366a32329dd719 exact46928816167/job143631271718 58/58 including actual FIFO; full46928816012/job143631272061 D101+E2.7 1595/1595+2829/2829.
- F65 cb8f09204fd946fe9cbb042fe368f2978bd6a467/f995ef355b317dd23f6f2998efd64f28891bf209 run46929330212 Node143633188175 1562/1565 0fail3skip, Perl143633188024 2829/2829, browser143633188192 HTTP3/3 and actual D98+F65 overlay commerce. Not native D101. Historical F56–61 reds preserved.

## D101 native entry matrix
Evidence D101 full job143583232204 cases975–981, actual source scripts dev-local-account.mjs, r4-account-http.mjs, account-entry HTML/JS. No playable-integration-status.md found in fixed tree. Native process loopback; explicit private AKIMONO_SAVE_DIR, no fixture/legacy mode. New independent C115 browser is pending, not a pass.

|Feature|Source candidate|Native backend|Native UI|Operation evidence / remaining|
|---|---|---|---|---|
|Registration/login/logout/password|yes|yes|yes|real D101 process HTTP; old session/credential denial and restart|
|Initial shop, money, owner clock|yes|yes|yes|real HTTP, source label; live Turn not enabled|
|Market, positive purchase, warehouse|yes|yes|yes|real D101 HTTP, lawful purchase #9|
|Gift #79 / resize #63|yes|yes|yes|real D101 HTTP, 1→2 shelves; no assertion all USE|
|Discard/sweep|yes|yes|yes|real HTTP legal garbage, 10000 removed/1320s|
|List/reprice/remove|yes|yes|yes|native Chromium pending; D98+F65 temporary evidence separate|
|Book #13 work|yes|limited|conditional|unowned denial real HTTP, positive controlled only; legal acquisition pending|
|Gathering/crafting and remaining USE|candidates|unconfirmed|limited|not independently verified|
|Balance|yes|partial|partial|basic DTO, A49 richer DTO not live|
|Natural sale, EVENT, period close|yes|controlled|not complete|formal startup does not enable sourceTurn; no natural cycle claim|
|Save/restart/continued trade|yes|yes|yes|real D101 save/restart; new native browser continued trade pending|
|Town/news/rank/dignity/library/price|A/B candidates|not established except partial prices|not established except partial prices|not live verified|
|Peer/request/palace/lord/guild/dragon/army|B candidates|not connected to native account HTTP|not native entry|source/DTO only|
|House/marriage/joint warehouse|B candidates|not connected|not native entry|source/DTO only|
|Post/parcel/board/wis/active players|B/F candidates|not connected|not native entry|source/DTO only|
|Master account/street creation/selection/multi-owner/multi-street settlement|E/B/D candidates|not connected|not native entry|E process isolation distinct; no full platform authority|

C115 reuses proven C99 normal browser flow with actual served D101 static bytes only, no intercept or F checkout, adds legal repricing, lawful garbage and sweep, restart + continued purchase. Source clock label verified but no injected time, no manufactured natural events. Separate isolated private world, real RNG, no player data. No human acceptance claim; run pending. Existing C99 and all other tests untouched. No local full checkout. C101/C105 historical reds, P4 no-hit, P3 debt, P5 budget and #65/2 bounded failure retained. Only affected functional gaps block related delivery.

## C116 exact source economic and save assertions
Retain all C115 browser assertions. Read pinned custom/inc-item-data.cgi #79 price10000, sc-s.cgi UseTime and int(price/100*per), D73 reviewed 600s. Require exact 10000→11000→0 shelf price, unchanged cash and #79 inventory, +600s per edit/remove, purchase debit/time before and after restart, both slot generation integers and monotonic continued generation. Print only stage/route/revision/result code and generation, not private wire. C115 and C116 pending, no browser pass claim. Strengthen existing workflow, not duplicate tests. A50 frozen core-item-submit.cgi lines101/123 actually call l("残%1",stock); custom/inc-locale.cgi delegates Locale::Maketext. A test uses a substitute l; container Perl5.40.1 lacks Locale::Maketext::Lexicon, so real locale differential not run here. Do not declare oracle root cause established.


## C117 raw follow-up (2026-12-03 UTC+8)
- C115 native run46949814402/job143707619737: actual audit checkout 4e4e65751f375dacb23cae6f624d59ea3ec0ece9/tree98181acec7170867c08716f18456b8401495a35d; D101 exact SHA/tree as above. Failed before boot, ENOENT assets/manifest.json at line26.
- C116 native run46949929451/job143708009697: actual audit checkout ff1794500998cbc4977aa4fa1963d70f76d8a591/tree127ef2c4391d3bb9614a5cb94b17ac0fc802c8e0; D101 exact SHA/tree, Node v22.23.5, same ENOENT. Both red; zero new player operations. Fixed D101 static handler and repository asset directory contain only allowed files (logo, 25 icons and UI files), not manifest. C test read an unused nonexistent file outside try/finally. C117 removes that erroneous read, retains explicit HTTP 404 for /assets/manifest.json, every prior assertion unchanged, and adds explicit target label. No runtime correction. Retry via existing C-only workflow, no historical red erased.
- C113 corrected run46949929997/job143708012475: actual C116 merge ff1794500998cbc4977aa4fa1963d70f76d8a591/tree127ef2c4391d3bb9614a5cb94b17ac0fc802c8e0, exact A49 8702e90a245783b3c8618add40f9217e199e57cb/f4b091edcf2ecf20e5fec24a515e14c166db6f9e, F61 7f31e569d88c4ad933dedf8a417b4b18dd0e92e0/be4e3303cdcc25eb9c7bdd5dcdde179031bc7993. Node22.23.5, A 2/2 F 4/4 independent 2/2, zero fail/skip/cancel/todo. Corrected JSON wire clone proves controlled fiscal and shelf source/renderer differential, not native live balance. Earlier C113 red retained.
- A56 exact focused run46949767998/job143707456440: actual 884bf16195586382adfa1dcdf50ca600e8bf1b49/tree2b0d624c2582d8d64022e07b7386dbd1cf3ac59a, Node22.23.5 8/8 zero fail/skip/cancel/todo, A50 now passes. Full A56 not yet listed in queried runs. A55.1 historical red remains. B latest 8c31736c2797ec0cd48e366280fc3df533f69bed/4fbfec198877d90acaad45e78136cebb3a7f592b no run located. E2.7 unchanged. F66 116d6a560977034fc0408604db027c9108c0d95c/e613fd10b873568beaeecaa6d16976bdf5ae77d6 same-tree integration candidate, run46950591009 queued at query; not native D101 or passed.
- D102 dbd4ac83ac80e6e814fe14f7e5ff8489f2103a4b/98dea54e59364076d10e037de6f57867942cc6f7, D101 direct child; six changed paths, no UI or HTTP route module changed. Read r4-d102-reserved-account-world.md: server-private factory for E, exact runtime pin, locked authenticated reload, no owner binding/second shop/scheduler or public initialization; existing account routes and time mode unchanged. D102 raw CI not yet located. D102 fresh-pair migration distinct, no arbitrary historical compatibility. Reuse the SAME C native test as two independent exact checkout matrix entries D102 and D101, fail-fast false, separate artifacts, no overlay or interception; prior test assertions identical. No new player pass until actual raw logs. D101 matrix above unchanged except explicit red test harness status (list/reprice/remove and continued browser trade pending). Natural replenishment/work/sale/settlement, external world, master account, multiplayer and multistreet live public entry remain unproven; private reserved-world API does not qualify. No new manufactured time/assets. C101/C105, P3/P5, P4 and all prior historical evidence retained.
- C115 full run46949813771/job143707617136 in progress at query; C116 full run not yet located. Additional historical C workflows reporting failure are not converted to pass; this batch did not diagnose all of those raw jobs.
